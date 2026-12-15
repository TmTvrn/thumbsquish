/**
 * src/render/ui/callouts.ts — the action-callout channel: every sim 'callout'
 * that is not a screen banner ("DOUBLE!", "TRIPLE SQUISH!", "JEWEL BONUS!",
 * "TRAPPED!", "EXTRA!" …).
 *
 * Rules (readability first, Pac-Man CE DX style):
 * - ONE headline at a time. It lands fully formed (whole word, opaque, bright
 *   fill, thick ink outline, hard ink shadow on a soft dark halo) and is
 *   legible on the first frames: a short scale punch, never a glyph-by-glyph
 *   build-up.
 * - A chain escalation (DOUBLE! → TRIPLE SQUISH!) replaces the live one in
 *   place with a new punch. Any other callout queues for its own beat: the
 *   live one gets a minimum read time, then hands over.
 * - Placement: near the action but never on the world-space score popups
 *   (tracked from 'points'), Clawd, a screen banner band or another callout;
 *   always clamped inside the arena.
 *
 * Owner: ui agent. Pooled views (no per-frame allocation).
 */

import { Container, Graphics, Sprite, type Text, TextStyle } from 'pixi.js';
import { FIELD_X, FIELD_Y } from '../../sim/constants';
import type { CalloutTone } from '../../sim/events';
import { lerpPos } from '../../sim/grid';
import type { RenderContext } from '../context';
import { mixHex, softBandTexture } from './draw';
import type { Sparks } from './sparks';
import { ARENA, type TextKit, UI, clamp, clamp01, damp, easeInCubic, easeOutBack, textStyle, vgrad } from './theme';

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface CalloutReq {
  text: string;
  sub: string;
  tone: CalloutTone;
  color: number;
  dur: number;
  /** Arena px (sim coordinates). */
  pos?: { x: number; y: number };
}

interface View {
  root: Container;
  halo: Sprite;
  ring: Graphics;
  /** Comic impact burst behind an impact word (KA-BOOM!). */
  plate: Graphics;
  impact: boolean;
  head: Text;
  subRoot: Container;
  subBg: Graphics;
  sub: Text;
  on: boolean;
  t: number;
  dur: number;
  out: number;
  /** Starts leaving at this t. */
  outAt: number;
  req: CalloutReq | null;
  /** Fit scale (long lines shrink to the arena). */
  k: number;
  w: number;
  up: number;
  down: number;
  ty: number;
  tx: number;
  punch: number;
  /** Seconds since the last (re)punch. */
  pt: number;
  family: string;
}

interface Popup {
  r: Rect;
  life: number;
}

const TONE_COLOR: Record<CalloutTone, number> = {
  info: 0x9fe8ff,
  good: 0xffd166,
  great: 0xffd166,
  danger: 0xff6a55,
  power: 0xd59bff,
};

/** Gold / amber callouts get a hand-tuned vivid gold ramp. */
const warm = (c: number): boolean => {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return r > 220 && g > 150 && b < 140;
};

const TONE_SIZE: Record<CalloutTone, number> = {
  info: 44,
  good: 48,
  great: 56,
  danger: 50,
  power: 48,
};

/** Impact words (big dynamite) land as a comic burst: slam, jitter, jagged plate. */
const isImpact = (r: CalloutReq): boolean => /^KA-?BOOM/i.test(r.text);
const IMPACT_SIZE = 80;

/** A live callout keeps the stage at least this long before a queued one takes over. */
const MIN_READ = 0.75;
const overlapArea = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
};

export interface Callouts {
  /** Show (or queue) one callout. */
  show(req: CalloutReq): void;
  /** Re-place (or retire) live callouts that sit inside a new banner band. */
  avoid(band: Rect): void;
  /** Every callout leaves now; returns the freshest one still readable (for the tally badge). */
  retireAll(out?: number): CalloutReq | null;
  /** Seconds the current headline has been readable (-1 = none live). */
  liveFor(): number;
  update(dt: number): void;
  clear(): void;
  readonly root: Container;
}

export function createCallouts(ctx: RenderContext, kit: TextKit, opts: { bands: () => Rect[]; sparks: Sparks }): Callouts {
  const root = new Container({ label: 'ui.callouts' });
  const styles = new Map<string, TextStyle>();
  const views: View[] = [];
  const queue: Array<{ req: CalloutReq; wait: number }> = [];
  const popups: Popup[] = [];
  let time = 0;

  function headStyle(color: number, size: number, impact = false): TextStyle {
    const key = `${color}|${size}|${impact ? 'i' : ''}`;
    let st = styles.get(key);
    if (!st && impact) {
      // White-hot crown into amber, a heavy scorched outline and a hard drop.
      const o = textStyle({
        size,
        fill: vgrad([
          [0, 0xffffff],
          [0.32, 0xfff3a6],
          [0.68, color],
          [1, 0xff6a1c],
        ]),
        stroke: 0x2a0802,
        strokeW: Math.round(size * 0.2),
        spacing: 2,
      });
      o.dropShadow = { color: 0x2a0802, alpha: 0.95, blur: 1, distance: Math.max(4, size * 0.1), angle: Math.PI / 2 };
      st = new TextStyle(o);
      styles.set(key, st);
    }
    if (!st) {
      const o = textStyle({
        size,
        // Bright all the way down (no dark khaki foot): a near-white crown into
        // a saturated body, then a thick ink outline and a hard ink drop.
        fill: vgrad(
          warm(color)
            ? [
                [0, 0xfffbe8],
                [0.45, 0xffd94a],
                [1, 0xffa01c],
              ]
            : [
                [0, mixHex(color, 0xffffff, 0.7)],
                [0.5, mixHex(color, 0xffffff, 0.15)],
                [1, color],
              ],
        ),
        strokeW: Math.max(7, Math.round(size * 0.2)),
        spacing: 1,
      });
      o.dropShadow = { color: UI.inkDeep, alpha: 0.9, blur: 1.5, distance: Math.max(3, size * 0.09), angle: Math.PI / 2 };
      st = new TextStyle(o);
      styles.set(key, st);
    }
    return st;
  }

  for (let i = 0; i < 3; i++) {
    const r = new Container();
    r.visible = false;
    const halo = new Sprite(softBandTexture());
    halo.anchor.set(0.5);
    halo.tint = UI.inkDeep;
    const ring = new Graphics();
    ring.circle(0, 0, 50).stroke({ width: 5, color: 0xffffff });
    ring.visible = false;
    const plate = new Graphics();
    plate.visible = false;
    const head = kit.make(' ', { size: 48 });
    head.anchor.set(0.5, 0.55);
    const subRoot = new Container();
    const subBg = new Graphics();
    const sub = kit.make(' ', { size: 16, weight: '600', strokeW: 4 });
    subRoot.addChild(subBg, sub);
    r.addChild(halo, ring, plate, head, subRoot);
    root.addChild(r);
    views.push({ root: r, halo, ring, plate, impact: false, head, subRoot, subBg, sub, on: false, t: 0, dur: 1, out: 0.2, outAt: 1, req: null, k: 1, w: 0, up: 0, down: 0, ty: 0, tx: 0, punch: 1, pt: 0, family: '' });
  }

  // Track the world-space score popups (fx draws them; we only keep clear).
  // fx floats each one up from just above its pos and stacks crowded ones in a
  // staircase or beside each other, so the zone is generous.
  ctx.events.on('points', (e) => {
    if (e.quiet) return;
    const x = FIELD_X + e.pos.x;
    const y = FIELD_Y + e.pos.y;
    const big = e.points >= 1000;
    const half = big ? 115 : 100;
    popups.push({ r: { x0: x - half, x1: x + half, y0: y - 135, y1: y + 52 }, life: big ? 1.5 : 1.0 + Math.min(e.chain, 5) * 0.08 });
    if (popups.length > 24) popups.shift();
  });

  const current = (): View | null => {
    let best: View | null = null;
    for (const v of views) if (v.on && v.t < v.outAt && (!best || v.t < best.t)) best = v;
    return best;
  };

  function familyOf(r: CalloutReq): string {
    if (/in one push/i.test(r.sub)) return 'squish';
    if (/in one blast/i.test(r.sub)) return 'boom';
    return r.text;
  }

  function leave(v: View, out: number): void {
    if (!v.on) return;
    if (v.t >= v.outAt) return;
    v.out = Math.min(v.out, out);
    v.outAt = v.t;
    v.dur = v.t + v.out;
  }

  /** A jagged comic burst (bright rim, dark scorched core) sized to the word. */
  function drawPlate(g: Graphics, rx: number, ry: number, seed: number): void {
    g.clear();
    const n = 18;
    const pts = (k: number, inner: number, wob: number): number[] => {
      const out: number[] = [];
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const j = 0.92 + 0.16 * Math.abs(Math.sin(seed * 3.1 + i * 2.37));
        const r = (i % 2 === 0 ? 1 : inner) * (i % 2 === 0 ? j : 1 + (j - 1) * wob);
        out.push(Math.cos(a) * rx * r * k, Math.sin(a) * ry * r * k);
      }
      return out;
    };
    g.poly(pts(1, 0.74, 0.5)).fill({ color: 0xffb21f }).stroke({ width: 6, color: 0x2a0802, join: 'round' });
    g.poly(pts(0.86, 0.8, 0.3)).fill({ color: 0xff5a1f });
    g.ellipse(0, 0, rx * 0.66, ry * 0.6).fill({ color: 0x8e1608 });
    g.ellipse(0, -ry * 0.12, rx * 0.5, ry * 0.32).fill({ color: 0xc42a10, alpha: 0.7 });
  }

  function fill(v: View, req: CalloutReq): void {
    const color = req.color || TONE_COLOR[req.tone] || UI.gold;
    let size = TONE_SIZE[req.tone] ?? 48;
    // Chains escalate in size: DOUBLE! < TRIPLE SQUISH! < FISH FRY! …
    const m = /^(\d+) /.exec(req.sub);
    if (m) size = Math.min(64, 44 + Number(m[1]) * 4);
    const impact = isImpact(req);
    if (impact) size = IMPACT_SIZE;
    v.impact = impact;
    v.head.style = headStyle(color, size, impact);
    v.head.text = req.text;
    v.req = req;
    v.family = familyOf(req);
    const hw = v.head.width;
    const hh = size * 1.05;
    if (impact) {
      const rx = hw / 2 + 58;
      const ry = hh / 2 + 44;
      drawPlate(v.plate, rx, ry, req.text.length + (req.pos ? req.pos.x * 0.01 : 0));
      v.plate.visible = true;
      if (req.sub) {
        v.sub.text = req.sub;
        const subW = v.sub.width + 30;
        const g = v.subBg;
        g.clear();
        g.roundRect(-subW / 2, -14, subW, 28, 14).fill({ color: UI.inkDeep, alpha: 0.95 }).stroke({ width: 2.5, color: 0xffb21f, alpha: 1 });
        v.subRoot.y = ry - 4;
        v.subRoot.visible = true;
      } else {
        v.subRoot.visible = false;
      }
      // Spikes reach ~1.1 rx and the plate overshoots a little as it lands.
      v.w = rx * 2 * 1.2;
      v.up = ry * 1.15;
      v.down = req.sub ? ry + 14 : ry * 1.15;
      v.k = Math.min(1, (ARENA.w - 48) / Math.max(1, v.w));
      v.halo.width = rx * 2 + 80;
      v.halo.height = ry * 2 + 60;
      v.halo.y = 0;
      v.ring.tint = 0xffd27a;
      return;
    }
    v.plate.visible = false;
    let subW = 0;
    if (req.sub) {
      v.sub.text = req.sub;
      subW = v.sub.width + 30;
      const g = v.subBg;
      g.clear();
      g.roundRect(-subW / 2, -14, subW, 28, 14).fill({ color: UI.inkDeep, alpha: 0.9 }).stroke({ width: 2, color, alpha: 0.95 });
      v.subRoot.y = size * 0.55 + 14;
      v.subRoot.visible = true;
    } else {
      v.subRoot.visible = false;
    }
    v.w = Math.max(hw, subW);
    v.up = hh * 0.55;
    v.down = req.sub ? v.subRoot.y + 15 : hh * 0.5;
    v.k = Math.min(1, (ARENA.w - 48) / Math.max(1, v.w));
    v.halo.width = hw + 110;
    v.halo.height = hh * 2.1 + (req.sub ? 26 : 0);
    v.halo.y = req.sub ? 10 : 0;
    v.ring.tint = color;
  }

  const playerAt = { x: 0, y: 0 };

  /** Best spot for v near its action (or the upper third), clear of everything that matters. */
  function place(v: View, glide: boolean, prefer?: { x: number; y: number }, extra?: Rect): void {
    const req = v.req!;
    const k = v.k;
    const half = (v.w * k) / 2 + 8;
    const up = v.up * k + 4;
    const down = v.down * k + 4;
    const xMin = ARENA.x + half + 10;
    const xMax = ARENA.x + ARENA.w - half - 10;
    const yMin = ARENA.y + up + 10;
    const yMax = ARENA.y + ARENA.h - down - 10;
    const s = ctx.getState();
    const avoid: Array<{ r: Rect; w: number }> = [];
    if (s.player.state !== 'dead') {
      lerpPos(s.player, ctx.time.alpha, playerAt);
      const px = FIELD_X + playerAt.x;
      const py = FIELD_Y + playerAt.y;
      avoid.push({ r: { x0: px - 50, x1: px + 50, y0: py - 52, y1: py + 42 }, w: 3 });
    }
    for (const p of popups) avoid.push({ r: p.r, w: 2 });
    for (const b of opts.bands()) avoid.push({ r: b, w: 4 });
    if (extra) avoid.push({ r: extra, w: 6 });
    for (const o of views) {
      if (o === v || !o.on || o.t >= o.outAt) continue;
      const ok = o.k;
      avoid.push({ r: { x0: o.tx - (o.w * ok) / 2 - 8, x1: o.tx + (o.w * ok) / 2 + 8, y0: o.ty - o.up * ok, y1: o.ty + o.down * ok }, w: 4 });
    }
    let ax: number;
    let ay: number;
    let ys: number[];
    if (req.pos) {
      ax = FIELD_X + req.pos.x;
      ay = FIELD_Y + req.pos.y;
      ys = [ay - 96 - down, ay + 62 + up, ay - 156 - down, ay + 122 + up, ay - 216 - down, ay + 182 + up, ARENA.y + 70 + up, ARENA.y + ARENA.h - 70 - down];
    } else {
      // Upper third by default, lower third when that is busy.
      ax = ARENA.cx;
      ay = ARENA.y + 120;
      ys = [ay, ay + 60, ARENA.y + ARENA.h - 130, ARENA.y + ARENA.h - 190, ay + 140];
    }
    const xs = [ax, ax - 170, ax + 170, ax - 340, ax + 340, ARENA.cx];
    let best = Infinity;
    let bx = clamp(ax, xMin, xMax);
    let by = clamp(ys[0], yMin, yMax);
    for (const y0 of ys) {
      const y = clamp(y0, yMin, yMax);
      for (const x0 of xs) {
        const x = clamp(x0, xMin, xMax);
        const r: Rect = { x0: x - half, x1: x + half, y0: y - up, y1: y + down };
        let hit = 0;
        for (const a of avoid) hit += overlapArea(r, a.r) * a.w;
        const score = hit * 50 + (prefer ? Math.hypot(x - prefer.x, y - prefer.y) : Math.hypot(x - ax, (y - ay) * 0.8));
        if (score < best) {
          best = score;
          bx = x;
          by = y;
        }
      }
    }
    v.tx = bx;
    v.ty = by;
    if (!glide) v.root.position.set(bx, by);
  }

  /** Does Clawd (interpolated, as drawn) overlap the callout's target box? */
  function playerHits(v: View): boolean {
    const s = ctx.getState();
    if (s.player.state === 'dead') return false;
    lerpPos(s.player, ctx.time.alpha, playerAt);
    const px = FIELD_X + playerAt.x;
    const py = FIELD_Y + playerAt.y;
    const half = (v.w * v.k) / 2;
    return px + 44 > v.tx - half && px - 44 < v.tx + half && py + 38 > v.ty - v.up * v.k && py - 48 < v.ty + v.down * v.k;
  }

  function start(req: CalloutReq): void {
    const v = views.find((o) => !o.on) ?? views.reduce((a, b) => (a.t > b.t ? a : b));
    fill(v, req);
    v.on = true;
    v.t = 0;
    v.pt = 0;
    v.punch = v.impact ? 2.4 : 1.6;
    v.out = 0.2;
    v.dur = Math.max(1.0, req.dur);
    v.outAt = v.dur - v.out;
    v.root.visible = true;
    v.root.alpha = 1;
    v.root.scale.set(v.k * v.punch);
    // Draw above whatever is leaving.
    root.addChild(v.root);
    place(v, false);
    burst(v, color(req), req.tone === 'great' ? 1 : 0.6);
    if (v.impact) impactBurst(v);
  }

  /** Embers and stars blown out radially from behind the burst plate. */
  function impactBurst(v: View): void {
    const low = ctx.getApp().quality === 'low';
    opts.sparks.emit(v.tx, v.ty, { count: low ? 10 : 26, color: [0xffb21f, 0xff5a1f, 0xfff3a6, 0xffffff], shape: 'star', speed: [260, 620], life: [0.35, 0.7], size: [0.7, 1.4], drag: 3, radius: 40 });
    opts.sparks.emit(v.tx, v.ty, { count: low ? 8 : 20, color: [0xff7a1f, 0xffd27a], shape: 'dot', speed: [200, 520], life: [0.3, 0.6], size: [0.5, 1.0], drag: 2.5, radius: 50 });
  }

  const color = (r: CalloutReq): number => r.color || TONE_COLOR[r.tone] || UI.gold;

  /** Star flecks fly out sideways from behind the headline (never across it). */
  function burst(v: View, c: number, k: number): void {
    const low = ctx.getApp().quality === 'low';
    const n = Math.round((low ? 5 : 10) * k);
    const half = (v.w * v.k) / 2;
    for (const sgn of [-1, 1]) {
      opts.sparks.emit(v.tx + sgn * (half - 10), v.ty, { count: n, color: [c, 0xffffff, mixHex(c, 0xffffff, 0.5)], shape: 'star', speed: [140, 340], angle: sgn < 0 ? Math.PI : 0, spread: 1.3, life: [0.3, 0.6], size: [0.5, 1.0], drag: 3 });
    }
  }

  function show(req: CalloutReq): void {
    const cur = current();
    if (!cur) {
      if (queue.length === 0) start(req);
      else queue.push({ req, wait: 0 });
      return;
    }
    // Chain escalation: the new line takes the live one's place with a fresh punch.
    if (familyOf(req) === cur.family && (cur.family === 'squish' || cur.family === 'boom' || cur.req?.text === req.text)) {
      const stay = { x: cur.tx, y: cur.ty };
      fill(cur, req);
      cur.t = Math.min(cur.t, 0.2);
      cur.pt = 0;
      cur.punch = 1.4;
      cur.out = 0.2;
      cur.dur = cur.t + Math.max(1.0, req.dur);
      cur.outAt = cur.dur - cur.out;
      // Prefer the spot it already holds (it reads as an upgrade), unless the
      // new popups or the bigger line no longer fit there.
      place(cur, true, stay);
      burst(cur, color(req), 1);
      return;
    }
    if (queue.length >= 3) queue.shift();
    queue.push({ req, wait: 0 });
  }

  function avoid(band: Rect): void {
    for (const v of views) {
      if (!v.on || v.t >= v.outAt) continue;
      const r: Rect = { x0: v.tx - (v.w * v.k) / 2, x1: v.tx + (v.w * v.k) / 2, y0: v.ty - v.up * v.k, y1: v.ty + v.down * v.k };
      if (overlapArea(r, band) <= 0) continue;
      place(v, true, undefined, band);
      const r2: Rect = { x0: v.tx - (v.w * v.k) / 2, x1: v.tx + (v.w * v.k) / 2, y0: v.ty - v.up * v.k, y1: v.ty + v.down * v.k };
      if (overlapArea(r2, band) > 0) leave(v, 0.12);
    }
  }

  function retireAll(out = 0.15): CalloutReq | null {
    queue.length = 0;
    let fresh: View | null = null;
    for (const v of views) {
      if (!v.on) continue;
      if (v.t < v.outAt && (!fresh || v.t < fresh.t)) fresh = v;
      leave(v, out);
    }
    return fresh?.req ?? null;
  }

  function liveFor(): number {
    const c = current();
    return c ? c.t : -1;
  }

  function update(dt: number): void {
    time += dt;
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].life -= dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }
    // Hand the stage to the next queued callout once the live one had its read.
    if (queue.length) {
      for (const q of queue) q.wait += dt;
      while (queue.length && queue[0].wait > 2.2) queue.shift();
      const cur = current();
      if (!cur) {
        const q = queue.shift();
        if (q) start(q.req);
      } else if (cur.t >= MIN_READ) {
        leave(cur, 0.14);
      }
    }
    for (const v of views) {
      if (!v.on) continue;
      v.t += dt;
      v.pt += dt;
      if (v.t >= v.dur) {
        v.on = false;
        v.root.visible = false;
        continue;
      }
      const leaving = v.t >= v.outAt;
      // Clawd swam into a live callout: it glides out of his way (the hero stays readable).
      if (!leaving && dt > 0 && playerHits(v)) place(v, true, { x: v.tx, y: v.ty });
      const o = leaving ? easeInCubic(clamp01((v.t - v.outAt) / Math.max(0.01, v.out))) : 0;
      // Punch: full size and fully opaque from the first frames.
      const pk = clamp01(v.pt / (v.impact ? 0.11 : 0.16));
      const punch = 1 + (v.punch - 1) * (1 - easeOutBack(pk, v.impact ? 2.2 : 1.4));
      const breathe = 1 + 0.018 * Math.sin(time * 6);
      v.root.scale.set(v.k * punch * breathe * (1 + o * 0.12));
      if (v.impact) {
        // Impact: the plate bursts out a beat behind the word, both shudder.
        const jk = 1 - clamp01(v.pt / 0.45);
        const jx = Math.sin(time * 71) * 5 * jk;
        const jy = Math.cos(time * 63) * 4 * jk;
        const bk = clamp01((v.pt - 0.02) / 0.2);
        v.plate.scale.set((0.35 + 0.65 * easeOutBack(bk, 1.8)) * (1 + 0.03 * Math.sin(time * 17)));
        v.plate.rotation = -0.05 + Math.sin(time * 2.2) * 0.03;
        v.plate.position.set(jx * 0.6, jy * 0.6);
        v.head.x = jx;
      } else {
        v.head.x = 0;
      }
      // Opaque from the first frames (a re-punch keeps full opacity).
      const fresh = v.t - v.pt < 1e-6;
      v.root.alpha = (fresh ? clamp01(v.pt / 0.03) : 1) * (1 - o);
      v.root.x = damp(v.root.x, v.tx, 18, dt);
      v.root.y = damp(v.root.y, v.ty, 18, dt);
      v.head.y = Math.sin(time * 4.5) * 1.5 - o * 10 + (v.impact ? Math.cos(time * 63) * 4 * (1 - clamp01(v.pt / 0.45)) : 0);
      v.head.rotation = v.impact ? -0.06 + Math.sin(time * 3.1) * 0.015 : Math.sin(time * 3.1) * 0.012;
      v.halo.alpha = v.impact ? 0.5 : 0.62;
      // Shock ring behind the word on each punch.
      const rk = clamp01(v.pt / 0.32);
      v.ring.visible = rk < 1;
      if (v.ring.visible) {
        v.ring.scale.set((0.6 + rk * 2.6) * Math.max(1, (v.w / 160) * 0.6), 0.6 + rk * 1.4);
        v.ring.alpha = (1 - rk) * 0.75;
      }
    }
  }

  function clear(): void {
    queue.length = 0;
    popups.length = 0;
    for (const v of views) {
      v.on = false;
      v.root.visible = false;
    }
  }

  return { show, avoid, retireAll, liveFor, update, clear, root };
}
