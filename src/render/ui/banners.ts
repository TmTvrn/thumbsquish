/**
 * src/render/ui/banners.ts — screen banners and every sim 'callout':
 * ROUND n + name intro (a distinct FINAL ROUND treatment for the finale),
 * READY? / GO!, HURRY UP!, ROUND CLEAR! with its celebration and the animated
 * bonus tally panel. Action callouts ("DOUBLE!", "JEWEL BONUS!" …) go through
 * the one-at-a-time channel in callouts.ts; "xN MULTIPLIER" is the hud's
 * badge by the multiplier ring.
 *
 * Layers (back to front): confetti (masked to the arena) · star sparks ·
 * ribbons · tally panel · callouts. Particles never cross a headline: they
 * live behind the text they celebrate.
 *
 * Owner: ui agent. Lives in `layers.hud` (screen space, above post).
 */

import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { AppView } from '../../app/types';
import { BIOME_NAMES, FIELD_X, FIELD_Y, ROUND_COUNT } from '../../sim/constants';
import type { CalloutTone } from '../../sim/events';
import { lerpPos } from '../../sim/grid';
import type { BiomeId, GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { type Rect, createCallouts } from './callouts';
import { glass, mixHex, pill, softBandTexture, softDiscTexture } from './draw';
import { Sparks } from './sparks';
import {
  ARENA,
  Spring,
  type TextKit,
  UI,
  clamp01,
  damp,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  fmt,
  mix,
  setText,
  textStyle,
  vgrad,
} from './theme';

type Kind = 'ribbon' | 'go' | 'round';

interface Glyph {
  t: Text;
  x: number;
  y: number;
}

interface Banner {
  kind: Kind;
  root: Container;
  glyphs: Glyph[];
  glyphRoot: Container;
  sub: Container | null;
  ribbon: Container | null;
  extra: Container | null;
  /** Slow sunburst behind the headline (round clear, finale). */
  rays: Container | null;
  t: number;
  dur: number;
  /** Seconds the exit takes. */
  out: number;
  color: number;
  tone: CalloutTone | 'flow';
  shake: number;
  rainbow: boolean;
  /** Sticky banners stay until released (round clear). */
  sticky: boolean;
  /** Mid-play banners ghost while Clawd swims behind them. */
  dodge: boolean;
  /** Current ghosting of the band / the words (1 = solid). */
  ghost: number;
  textGhost: number;
  text: string;
  /** The screen band it covers (y0..y1; x defaults to the arena). */
  band: Band | null;
}

/** Screen area a centre banner claims (x defaults to the full arena width). */
interface Band {
  y0: number;
  y1: number;
  x0?: number;
  x1?: number;
}

/** Centre banners sit on the upper third of the arena so Clawd's start cell stays visible. */
const LINE_Y = ARENA.y + 214;

const BIOME_TINT: Record<BiomeId, number> = {
  shallows: 0x8ff0ff,
  reef: 0xff9ec0,
  wreck: 0xd8b68a,
  abyss: 0xa59bff,
};

const CONFETTI = [0xff5d73, 0xffa142, 0xffe04f, 0x5ee07a, 0x54b6ff, 0xd59bff, 0xffffff];
const FINALE = 0xff6fcf;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const isFinale = (round: number) => (((round - 1) % ROUND_COUNT) + ROUND_COUNT) % ROUND_COUNT === ROUND_COUNT - 1;
const toRect = (b: Band): Rect => ({ x0: b.x0 ?? ARENA.x, x1: b.x1 ?? ARENA.x + ARENA.w, y0: b.y0, y1: b.y1 });

/** Round-clear layouts: banner band and tally panel centres (stage y). Picked away from Clawd. */
const CLEAR_LAYOUTS: Array<{ band: number; tally: number }> = [
  { band: ARENA.y + 120, tally: ARENA.y + 352 },
  { band: ARENA.y + 96, tally: ARENA.y + 548 },
  { band: ARENA.y + 532, tally: ARENA.y + 300 },
];
const clearBandRect = (y: number): Rect => ({ x0: ARENA.x, x1: ARENA.x + ARENA.w, y0: y - 58, y1: y + 90 });
const tallyRect = (y: number): Rect => ({ x0: ARENA.cx - 236, x1: ARENA.cx + 236, y0: y - 98, y1: y + 98 });

export interface Banners {
  update(dt: number, s: Readonly<GameState>, app: AppView): void;
  reset(): void;
}

export function createBanners(ctx: RenderContext, kit: TextKit): Banners {
  const root = new Container({ label: 'ui.banners' });
  ctx.layers.hud.addChild(root);
  const back = new Container();
  // Confetti stays inside the arena (never over the side panels' readouts).
  const confetti = new Sparks();
  const confettiMask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  confetti.root.mask = confettiMask;
  const sparks = new Sparks();
  const bands = (): Rect[] => liveBands().map(toRect);
  const callouts = createCallouts(ctx, kit, { bands, sparks });
  root.addChild(confettiMask, confetti.root, sparks.root, back);

  const live: Banner[] = [];
  const recent = new Map<string, number>();
  const playerAt = { x: 0, y: 0 };
  let time = 0;
  let pendingHurry = false;
  let readyShown = false;
  let introRound = -1;
  let fade = 1;
  const low = () => ctx.getApp().quality === 'low';

  // ------------------------------------------------------------ builders

  function glyphRow(text: string, size: number, color: number, parent: Container, opts: { top?: number; bottom?: number; spacing?: number } = {}): { glyphs: Glyph[]; width: number } {
    const top = opts.top ?? mixHex(color, 0xffffff, 0.65);
    const bottom = opts.bottom ?? mixHex(color, 0x000000, 0.18);
    // vgrad() memoises: banners come and go all game long on a few colour sets.
    const fill = vgrad([
      [0, top],
      [0.55, color],
      [1, bottom],
    ]);
    const style = textStyle({
      size,
      fill,
      strokeW: Math.max(4, Math.round(size * 0.14)),
    });
    const glyphs: Glyph[] = [];
    let x = 0;
    const spacing = opts.spacing ?? size * 0.02;
    const widths: number[] = [];
    for (const ch of text) {
      if (ch === ' ') {
        widths.push(size * 0.28);
        glyphs.push({ t: null as unknown as Text, x: 0, y: 0 });
        continue;
      }
      const t = new Text({ text: ch, style, resolution: kit.res });
      t.anchor.set(0.5, 0.55);
      widths.push(Math.max(size * 0.2, t.width - size * 0.13) + spacing);
      glyphs.push({ t, x: 0, y: 0 });
    }
    const total = widths.reduce((a, b) => a + b, 0);
    x = -total / 2;
    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      g.x = x + widths[i] / 2;
      x += widths[i];
      if (g.t) parent.addChild(g.t);
    }
    return { glyphs: glyphs.filter((g) => g.t), width: total };
  }

  function ribbonGraphics(color: number, h: number, w = ARENA.w - 40): Container {
    const c = new Container();
    const band = new Sprite(softBandTexture());
    band.anchor.set(0.5);
    band.width = w;
    band.height = h;
    band.tint = UI.inkDeep;
    band.alpha = 0.72;
    const g = new Graphics();
    const lw = w - 120;
    for (const sy of [-1, 1]) {
      const y = sy * (h / 2 - h * 0.17);
      const line = new Sprite(softBandTexture());
      line.anchor.set(0.5);
      line.width = lw;
      line.height = 7;
      line.tint = color;
      line.y = y;
      c.addChild(line);
      g.poly([0, y - 6, 6, y, 0, y + 6, -6, y]).fill({ color, alpha: 0.95 });
      g.poly([0, y - 6, 6, y, 0, y + 6, -6, y]).stroke({ width: 1.5, color: UI.ink, alpha: 0.6 });
    }
    c.addChildAt(band, 0);
    c.addChild(g);
    return c;
  }

  /** A sunburst (n rays) in `color`, drawn once; the banner spins and fades it. */
  function rays(color: number, n: number, r: number, alpha: number, width = 0.07): Graphics {
    const g = new Graphics();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.poly([0, 0, Math.cos(a - width) * r, Math.sin(a - width) * r, Math.cos(a + width) * r, Math.sin(a + width) * r]).fill({ color, alpha });
    }
    return g;
  }

  function make(
    kind: Kind,
    text: string,
    opts: Omit<Partial<Banner>, 'sub'> & { size: number; color: number; sub?: string; y?: number; x?: number; top?: number; bottom?: number; line?: number },
  ): Banner {
    const r = new Container();
    r.position.set(opts.x ?? ARENA.cx, opts.y ?? LINE_Y);
    const glyphRoot = new Container();
    let ribbon: Container | null = null;
    if (kind === 'ribbon' || kind === 'round') {
      ribbon = ribbonGraphics(opts.line ?? opts.color, kind === 'round' ? 230 : opts.size * 2.3 + (opts.sub ? 34 : 0));
      ribbon.y = kind === 'round' ? 22 : opts.sub ? 16 : 0;
      r.addChild(ribbon);
    }
    r.addChild(glyphRoot);
    const row = glyphRow(text, opts.size, opts.color, glyphRoot, { top: opts.top, bottom: opts.bottom });
    let sub: Container | null = null;
    if (opts.sub) {
      sub = new Container();
      const st = kit.make(opts.sub, { size: 20, weight: '600', strokeW: 5 });
      sub.addChild(st);
      sub.y = opts.size * 0.62 + 10;
      r.addChild(sub);
    }
    // A centre banner waits for the one it replaces to finish leaving, so two
    // headlines never cross-fade on top of each other.
    let wait = 0;
    if (kind !== 'go') {
      for (const o of live) wait = Math.max(wait, o.dur - o.t);
      wait = Math.min(0.24, wait * 0.8);
    }
    const b: Banner = {
      kind,
      root: r,
      glyphs: row.glyphs,
      glyphRoot,
      sub,
      ribbon,
      extra: null,
      rays: null,
      t: -wait,
      dur: opts.dur ?? 1.6,
      out: opts.out ?? 0.25,
      color: opts.color,
      tone: opts.tone ?? 'info',
      shake: opts.shake ?? 0,
      rainbow: opts.rainbow ?? false,
      sticky: opts.sticky ?? false,
      dodge: opts.dodge ?? false,
      ghost: 1,
      textGhost: 1,
      text,
      band: opts.band ?? null,
    };
    back.addChild(r);
    live.push(b);
    return b;
  }

  /** Send a banner out now (quick exit), unless it is already leaving. */
  function retire(b: Banner, out = 0.2): void {
    b.sticky = false;
    if (b.t < 0) {
      b.dur = b.t; // never shown: drop it
      return;
    }
    if (b.t >= b.dur - b.out) return;
    b.out = Math.min(b.out, out);
    b.dur = b.t + b.out;
  }

  /** Screen band covered by a centre ribbon of `size` (with or without a sub line) at y. */
  function ribbonBand(y: number, size: number, sub: boolean): Band {
    const h = size * 2.3 + (sub ? 34 : 0);
    const cy = y + (sub ? 16 : 0);
    return { y0: cy - h / 2, y1: cy + h / 2 };
  }

  /** Centre banners are exclusive: a new one sends the previous ones out; callouts in its band move. */
  function retireCentre(band: Band): void {
    for (const b of live) retire(b);
    callouts.avoid(toRect(band));
  }

  function liveBands(): Band[] {
    const out: Band[] = [];
    for (const b of live) if (b.band && b.t < b.dur - b.out) out.push(b.band);
    if (tallyOn && tallyOutT < 0) out.push({ y0: tally.y - 120, y1: tally.y + 96, x0: ARENA.cx - 250, x1: ARENA.cx + 250 });
    return out;
  }

  function seen(text: string): boolean {
    const k = norm(text);
    const at = recent.get(k);
    recent.set(k, time);
    return at !== undefined && time - at < 1.2;
  }

  function biomeChip(text: string, tint: number, y: number): Container {
    const chip = new Container();
    const label = kit.label(text, 13, mixHex(tint, 0xffffff, 0.4));
    const w = label.width + 64;
    const g = new Graphics();
    g.roundRect(-w / 2, -13, w, 26, 13).fill({ color: UI.inkDeep, alpha: 0.72 }).stroke({ width: 1.5, color: tint, alpha: 0.8 });
    g.circle(-w / 2 + 16, 0, 3.5).fill({ color: tint });
    g.circle(w / 2 - 16, 0, 3.5).fill({ color: tint });
    chip.addChild(g, label);
    chip.y = y;
    return chip;
  }

  function showRound(round: number, name: string, biome: BiomeId): void {
    const y = LINE_Y - 56;
    const band = { y0: y + 22 - 115, y1: y + 22 + 115 };
    retireCentre(band);
    seen(`ROUND ${round}`);
    const tint = BIOME_TINT[biome] ?? 0x8ff0ff;
    if (isFinale(round)) {
      showFinale(round, name, biome, y, band);
      return;
    }
    const b = make('round', `ROUND ${round}`, { size: 84, color: 0x9fe8ff, dur: 1.55, out: 0.28, tone: 'flow', y, band });
    const extra = new Container();
    const nm = glyphRow(name.toUpperCase(), 36, UI.gold, extra, { top: 0xfff3c4, bottom: 0xf0a030 }).glyphs;
    for (const g of nm) b.glyphs.push({ t: g.t, x: g.x, y: 62 });
    for (const g of nm) {
      g.t.removeFromParent();
      b.glyphRoot.addChild(g.t);
    }
    const chip = biomeChip(BIOME_NAMES[biome].toUpperCase(), tint, 112);
    b.root.addChild(chip);
    b.extra = chip;
  }

  /** The finale gets its own intro: hotter colour, bigger type, a sunburst, a sub-line. */
  function showFinale(round: number, name: string, _biome: BiomeId, y: number, band: Band): void {
    const b = make('round', 'FINAL ROUND', { size: 94, color: FINALE, top: 0xffffff, bottom: 0xe2479f, line: UI.gold, dur: 1.75, out: 0.28, tone: 'flow', y, band });
    const sun = rays(FINALE, 18, 460, 0.11, 0.06);
    const sun2 = rays(UI.gold, 18, 380, 0.08, 0.035);
    sun2.rotation = Math.PI / 18;
    const sunRoot = new Container();
    sunRoot.addChild(sun, sun2);
    sunRoot.y = 10;
    b.root.addChildAt(sunRoot, 0);
    b.rays = sunRoot;
    const extra = new Container();
    const nm = glyphRow(name.toUpperCase(), 40, UI.gold, extra, { top: 0xfff6d6, bottom: 0xf09a2a }).glyphs;
    for (const g of nm) b.glyphs.push({ t: g.t, x: g.x, y: 68 });
    for (const g of nm) {
      g.t.removeFromParent();
      b.glyphRoot.addChild(g.t);
    }
    const chip = biomeChip(`ROUND ${round} · THE DEEPEST DIVE`, 0xc9a6ff, 120);
    b.root.addChild(chip);
    b.extra = chip;
    const n = low() ? 16 : 36;
    sparks.emit(ARENA.cx, y, { count: n, color: [FINALE, UI.gold, 0xffffff, 0xc9a6ff], shape: 'star', speed: [200, 520], life: [0.6, 1.1], size: [0.6, 1.3], drag: 2.4 });
  }

  function showReady(): void {
    const band = ribbonBand(LINE_Y, 72, false);
    retireCentre(band);
    const fin = isFinale(ctx.getState().round);
    make('ribbon', 'READY?', { size: 72, color: fin ? FINALE : 0x9fe8ff, top: fin ? 0xffffff : undefined, dur: 0.95, out: 0.15, tone: 'flow', band });
  }

  function showGo(): void {
    // GO! slams in on the same frame: whatever headline is up (READY?) vanishes
    // instead of ghosting behind the new glyphs; only its ribbon band fades.
    for (const b of live) {
      b.glyphRoot.visible = false;
      if (b.sub) b.sub.visible = false;
      if (b.extra) b.extra.visible = false;
      retire(b, 0.08);
    }
    // GO! claims only its glyphs (the rays are decoration).
    const band = { y0: LINE_Y - 86, y1: LINE_Y + 86, x0: ARENA.cx - 190, x1: ARENA.cx + 190 };
    retireCentre(band);
    const b = make('go', 'GO!', { size: 140, color: UI.gold, dur: 0.85, out: 0.3, tone: 'flow', band });
    const r = rays(0xfff1b8, 14, 420, 0.16);
    b.root.addChildAt(r, 0);
    b.extra = r;
    sparks.emit(ARENA.cx, LINE_Y, { count: 26, color: [UI.gold, 0xffffff, 0xffa142], shape: 'star', speed: [220, 520], life: [0.4, 0.8], size: [0.6, 1.3], drag: 3 });
  }

  function showHurry(sub: string): void {
    // Mid-play: the ribbon takes the first of three rows that leaves Clawd in view.
    const y = rowClearOfPlayer([LINE_Y, ARENA.y + 470, ARENA.y + 110], 76, true);
    const band = ribbonBand(y, 76, true);
    retireCentre(band);
    make('ribbon', 'HURRY UP!', { size: 76, color: UI.danger, top: 0xffe2dc, sub, dur: 1.9, tone: 'danger', shake: 1, band, y, dodge: true });
  }

  /** First banner row (centre y) whose band does not cover Clawd (else the least covering). */
  function rowClearOfPlayer(ys: number[], size: number, sub: boolean): number {
    const s = ctx.getState();
    lerpPos(s.player, ctx.time.alpha, playerAt);
    const py = FIELD_Y + playerAt.y;
    let best = ys[0];
    let bestHit = Infinity;
    for (const y of ys) {
      const b = ribbonBand(y, size, sub);
      // The soft band's outer fifth barely darkens: only its core counts.
      const pad = (b.y1 - b.y0) * 0.12;
      const hit = Math.max(0, Math.min(b.y1 - pad, py + 40) - Math.max(b.y0 + pad, py - 46));
      if (hit < bestHit) {
        bestHit = hit;
        best = y;
      }
      if (hit === 0) break;
    }
    return best;
  }

  // ------------------------------------------------------------ round clear

  /** Pick the round-clear layout whose band and panel stay off Clawd. */
  function clearLayout(): { band: number; tally: number } {
    const s = ctx.getState();
    lerpPos(s.player, ctx.time.alpha, playerAt);
    const px = FIELD_X + playerAt.x;
    const py = FIELD_Y + playerAt.y;
    const pr: Rect = { x0: px - 44, x1: px + 44, y0: py - 48, y1: py + 40 };
    const hit = (a: Rect) => {
      const w = Math.min(a.x1, pr.x1) - Math.max(a.x0, pr.x0);
      const h = Math.min(a.y1, pr.y1) - Math.max(a.y0, pr.y0);
      return w > 0 && h > 0 ? w * h : 0;
    };
    let best = CLEAR_LAYOUTS[0];
    let bestHit = Infinity;
    for (const L of CLEAR_LAYOUTS) {
      const h = hit(clearBandRect(L.band)) + hit(tallyRect(L.tally));
      if (h < bestHit) {
        bestHit = h;
        best = L;
      }
      if (h === 0) break;
    }
    return best;
  }

  let clearT = -1;
  let clearBandY = 0;
  let showerT = 0;
  let showerRate = 0;
  let showerUntil = 0;
  let twinkleT = 0;

  /** Paper cannons from both arena sides at height y, aimed up and inward. */
  function cannons(y: number, k: number): void {
    const n = Math.round((low() ? 14 : 38) * k);
    const m = Math.round((low() ? 3 : 9) * k);
    for (const sgn of [1, -1]) {
      const x = sgn > 0 ? ARENA.x + 14 : ARENA.x + ARENA.w - 14;
      const angle = sgn > 0 ? -1.0 : -Math.PI + 1.0;
      confetti.emit(x, y, { count: n, color: CONFETTI, shape: 'confetti', speed: [480, 880], angle, spread: 0.7, life: [1.6, 2.6], size: [0.8, 1.35], gravity: 820, drag: 1.5 });
      confetti.emit(x, y, { count: m, color: CONFETTI, shape: 'streamer', speed: [420, 760], angle, spread: 0.5, life: [1.8, 2.6], size: [0.9, 1.3], gravity: 700, drag: 1.4 });
    }
  }

  /** Confetti drizzle from the arena top for `secs` at `rate` pieces per second. */
  function shower(rate: number, secs: number): void {
    showerRate = Math.max(showerRate, low() ? rate * 0.4 : rate);
    showerUntil = Math.max(showerUntil, time + secs);
  }

  function showClear(round: number): CalloutReqLike | null {
    const L = clearLayout();
    const y = L.band;
    const band = { y0: y - 58, y1: y + 90 };
    retireCentre(band);
    // The tally panel takes the stage: the action callout bows out (it rides
    // on the panel as a badge, so the squish that ended the round keeps its moment).
    const fresh = callouts.retireAll();
    const b = make('ribbon', 'ROUND CLEAR!', { size: 74, color: 0x7dffc6, top: 0xf2fff9, sub: `Round ${round} complete`, dur: 99, out: 0.3, tone: 'good', sticky: true, y, band });
    const sun = rays(0xfff6c8, 16, 470, 0.2, 0.05);
    sun.y = 6;
    b.root.addChildAt(sun, 0);
    b.rays = sun;
    tally.y = L.tally;
    clearBandY = y;
    clearT = 0;
    // Celebration: stars behind the headline, paper cannons from both sides,
    // then a confetti drizzle while the tally runs.
    sparks.emit(ARENA.cx, y, { count: low() ? 14 : 34, color: [0x7dffc6, 0xffffff, UI.gold], shape: 'star', speed: [220, 520], life: [0.5, 1.0], size: [0.6, 1.3], drag: 2.4 });
    cannons(y + 30, 1);
    shower(34, 3.4);
    return fresh;
  }

  type CalloutReqLike = { text: string; color: number; tone: CalloutTone };

  /** roundClear waits for the live action callout to have its read (max 0.6 s). */
  let pendingClear: { round: number; bonus: number; mult: number; wait: number } | null = null;

  function doClear(round: number, bonus: number, mult: number): void {
    const fresh = showClear(round);
    openTally(bonus, mult);
    if (fresh) showBadge(fresh.text, fresh.color || UI.gold);
  }

  // ------------------------------------------------------------ tally panel

  const tally = new Container({ label: 'ui.tally' });
  tally.position.set(ARENA.cx, ARENA.y + 400);
  tally.visible = false;
  root.addChild(tally);
  // Jackpot rays behind the panel.
  const tallyRays = new Container();
  {
    const a = rays(UI.gold, 20, 420, 0.34, 0.06);
    const b2 = rays(0xffffff, 20, 320, 0.2, 0.03);
    b2.rotation = Math.PI / 20;
    tallyRays.addChild(a, b2);
  }
  tallyRays.visible = false;
  tally.addChild(tallyRays);
  const rimGlow = new Graphics();
  rimGlow.roundRect(-238, -100, 476, 200, 32).stroke({ width: 8, color: 0xffffff, alpha: 0.9 });
  rimGlow.roundRect(-246, -108, 492, 216, 40).stroke({ width: 6, color: 0xffffff, alpha: 0.35 });
  rimGlow.alpha = 0;
  tally.addChild(rimGlow);
  {
    const g = new Graphics();
    // Opaque-ish backing so the board (and Clawd) don't ghost through the glass.
    g.roundRect(-230, -92, 460, 184, 26).fill({ color: UI.inkDeep, alpha: 0.6 });
    glass(g, -230, -92, 460, 184, { r: 26, seed: 5, top: 0x217d95, bottom: 0x062330 });
    tally.addChild(g);
  }
  const tGlow = new Sprite(softDiscTexture());
  tGlow.anchor.set(0.5);
  tGlow.tint = UI.gold;
  tGlow.width = 300;
  tGlow.height = 120;
  tGlow.alpha = 0;
  tGlow.position.set(-70, -8);
  const tLabel = kit.label('TIME BONUS', 14, UI.label);
  tLabel.position.set(-70, -55);
  const tValue = kit.make('0', { size: 60, strokeW: 8, fill: vgrad([[0, 0xfff6cf], [0.55, UI.gold], [1, 0xf09a2a]]) });
  tValue.position.set(-70, -8);
  const multChip = new Container();
  {
    const g = new Graphics();
    pill(g, -50, -26, 100, 52, 0xff8a3a, 1, UI.ink);
    multChip.addChild(g);
  }
  const tMult = kit.make('×1', { size: 36, strokeW: 6 });
  multChip.addChild(tMult);
  multChip.position.set(140, -14);
  const chipRing = new Graphics();
  chipRing.circle(0, 0, 40).stroke({ width: 5, color: 0xffffff });
  chipRing.tint = 0xffa142;
  chipRing.visible = false;
  chipRing.position.copyFrom(multChip.position);
  const tAdded = kit.make('+0', { size: 26, strokeW: 5 });
  tAdded.position.set(0, 52);
  const tBar = new Graphics();
  const tStamp = kit.make('', { size: 64, strokeW: 9, fill: vgrad([[0, 0xffffff], [0.5, 0x9ff7cf], [1, 0x2fc488]]) });
  tStamp.position.set(0, -10);
  tStamp.visible = false;
  // The jackpot stamps in gold (and bigger).
  const tStampGold = kit.make('', { size: 70, strokeW: 10, fill: vgrad([[0, 0xffffff], [0.45, 0xffe27a], [1, 0xffa01c]]) });
  tStampGold.position.set(0, -10);
  tStampGold.visible = false;
  tally.addChild(tGlow, tLabel, tValue, chipRing, multChip, tAdded, tBar, tStamp, tStampGold);
  const badge = new Container();
  badge.y = -97;
  badge.visible = false;
  tally.addChild(badge);
  // Sparks that belong on top of the panel (they only fly outward, off the text).
  const tallySparks = new Sparks();
  root.addChild(tallySparks.root);
  root.addChild(callouts.root);

  let badgeT = -1;
  let badgeOn = false;
  let badgeColor: number = UI.gold;
  /** Stamp a callout on the tally's top edge (it lands once the panel is up). */
  function showBadge(text: string, color: number): void {
    badge.removeChildren().forEach((c) => c.destroy({ children: true }));
    const t = kit.make(text, { size: 24, strokeW: 5 });
    const w = t.width + 48;
    const g = new Graphics();
    pill(g, -w / 2, -21, w, 42, color === UI.gold || !color ? UI.gold : color, 1, UI.ink);
    badge.addChild(g, t);
    badge.visible = true;
    badge.scale.set(0);
    badgeOn = true;
    badgeColor = color || UI.gold;
    // Wait for the panel's entrance (it pops in 0.55 s after round clear).
    badgeT = Math.min(-1e-4, tallyT - 0.75);
  }

  let tallyOn = false;
  let tallyT = 0;
  let tallyOutT = -1;
  let tallyTotal = 0;
  let tallyLeft = 0;
  let tallyMult = 1;
  let tallyDoneT = -1;
  let tallyTier = 0;
  let lastLeft = -1;
  let chipT = -1;
  let tallyStarted = false;
  const tickBump = { v: 0 };
  const panelBump = new Spring(1, 1, 260, 11);

  function openTally(bonus: number, mult: number): void {
    tallyOn = true;
    tallyT = 0;
    tallyOutT = -1;
    tallyTotal = bonus;
    tallyLeft = bonus;
    tallyMult = mult;
    tallyDoneT = -1;
    tallyTier = 0;
    lastLeft = -1;
    chipT = -1;
    tallyStarted = false;
    tStamp.visible = false;
    tStampGold.visible = false;
    badge.visible = false;
    badgeOn = false;
    badgeT = -1;
    tallyRays.visible = false;
    rimGlow.alpha = 0;
    tValue.visible = tLabel.visible = true;
    multChip.visible = false;
    chipRing.visible = false;
    panelBump.snap(1);
    tally.visible = true;
  }

  function closeTally(): void {
    if (tallyOn && tallyOutT < 0) tallyOutT = 0;
  }

  /** Stars that burst outward from the panel's left and right edges (never across its text). */
  function panelEdgeBurst(n: number, colors: number[]): void {
    for (const sgn of [-1, 1]) {
      tallySparks.emit(ARENA.cx + sgn * 236, tally.y, { count: n, color: colors, shape: 'star', speed: [160, 420], angle: sgn < 0 ? Math.PI : 0, spread: 1.6, life: [0.45, 0.9], size: [0.6, 1.3], drag: 2.4, radius: 30 });
    }
  }

  // ------------------------------------------------------------ events
  ctx.events.on('roundIntro', (e) => {
    closeTally();
    pendingClear = null;
    for (const b of live) b.sticky = false;
    introRound = e.round;
    readyShown = false;
    showRound(e.round, e.name, e.biome);
  });
  ctx.events.on('roundGo', () => {
    readyShown = true;
    showGo();
  });
  ctx.events.on('hurryStart', () => {
    pendingHurry = true;
  });
  ctx.events.on('roundClear', (e) => {
    const lf = callouts.liveFor();
    const wait = lf >= 0 ? Math.min(0.6, Math.max(0, 0.8 - lf)) : 0;
    if (wait > 0.02) pendingClear = { round: e.round, bonus: e.bonus, mult: e.mult, wait };
    else doClear(e.round, e.bonus, e.mult);
  });
  ctx.events.on('tallyTick', (e) => {
    tallyLeft = e.left;
    tickBump.v = 1;
  });
  ctx.events.on('tallyDone', (e) => {
    tallyDoneT = 0;
    tallyLeft = 0;
    // Celebrations scale with the cash-out: sparkle → confetti pop → jackpot.
    tallyTier = e.big ? 2 : tallyMult > 1 || e.total >= 3000 ? 1 : 0;
    tStamp.visible = tallyTier < 2;
    tStampGold.visible = tallyTier >= 2;
    setText(tallyTier >= 2 ? tStampGold : tStamp, `+${fmt(e.total)}`);
    panelBump.kick(4 + tallyTier * 5);
    panelEdgeBurst(low() ? 6 : 12 + tallyTier * 8, [UI.gold, 0xffffff, 0x7dffc6]);
    if (tallyTier >= 1) {
      tallyRays.visible = true;
      for (const sgn of [-1, 1]) {
        confetti.emit(ARENA.cx + sgn * 220, tally.y - 90, { count: low() ? 12 : 30, color: CONFETTI, shape: 'confetti', speed: [300, 620], angle: -Math.PI / 2 + sgn * 0.5, spread: 0.9, life: [1.2, 2.0], size: [0.8, 1.3], gravity: 640, drag: 1.6 });
      }
    }
    if (tallyTier >= 2) {
      cannons(clearBandY + 20, 1.3);
      shower(46, 2.6);
    }
  });
  ctx.events.on('callout', (e) => {
    if (/HURRY/i.test(e.text)) {
      pendingHurry = false;
      if (seen(e.text)) return;
      showHurry(e.sub || 'no more eggs will hatch');
      return;
    }
    if (/ROUND\s*CLEAR/i.test(e.text) && live.some((b) => b.sticky)) return;
    // The multiplier step is the hud's badge by the multiplier ring (its own slot).
    if (/^x\d+\s+MULTIPLIER/i.test(e.text)) return;
    if (seen(e.text)) return;
    if (tallyOn && tallyOutT < 0) {
      // Round clear is up: callouts become a badge on the tally panel's top edge.
      showBadge(e.text, e.color || UI.gold);
      return;
    }
    callouts.show({ text: e.text, sub: e.sub, tone: e.tone, color: e.color, dur: e.duration, pos: e.pos });
  });

  function clearAll(): void {
    for (const b of live) b.root.destroy({ children: true });
    live.length = 0;
    sparks.clear();
    confetti.clear();
    tallySparks.clear();
    callouts.clear();
    tally.visible = false;
    tallyOn = false;
    pendingHurry = false;
    pendingClear = null;
    showerUntil = 0;
    showerRate = 0;
    clearT = -1;
    recent.clear();
  }

  // ------------------------------------------------------------ update

  function update(rawDt: number, s: Readonly<GameState>, app: AppView): void {
    const frozen = ctx.time.paused || ctx.time.held;
    const dt = frozen ? 0 : rawDt;
    time += dt;
    root.visible = app.mode === 'play' || app.mode === 'pause';
    // Banners step aside while the pause menu is up (they are frozen anyway).
    fade = damp(fade, app.mode === 'pause' ? 0 : 1, 14, rawDt);
    root.alpha = fade;
    if (app.mode === 'title') {
      if (live.length || tallyOn) clearAll();
      return;
    }

    if (pendingHurry) {
      pendingHurry = false;
      if (!seen('HURRY UP!')) showHurry('no more eggs will hatch');
    }
    if (s.phase === 'intro' && !readyShown && s.round === introRound && s.timers.intro > 0 && s.timers.intro <= 0.8) {
      readyShown = true;
      showReady();
    }
    if (pendingClear) {
      if (s.phase !== 'clear' && !app.gallery) pendingClear = null;
      else {
        pendingClear.wait -= dt;
        if (pendingClear.wait <= 0) {
          const p = pendingClear;
          pendingClear = null;
          doClear(p.round, p.bonus, p.mult);
        }
      }
    }
    if (tallyOn && s.phase !== 'clear' && s.phase !== 'idle' && !app.gallery) closeTally();
    for (const b of live) if (b.sticky && s.phase !== 'clear' && !app.gallery) b.sticky = false;

    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      b.t += dt;
      if (b.sticky) b.dur = Math.max(b.dur, b.t + b.out + 0.1);
      if (b.t >= b.dur) {
        b.root.destroy({ children: true });
        live.splice(i, 1);
        continue;
      }
      animate(b, dt);
      if (b.dodge && b.band) {
        // Clawd swam behind it: the dark band clears away from him, and the
        // words ghost too if he is right under them. The hero stays readable.
        lerpPos(s.player, ctx.time.alpha, playerAt);
        const px = FIELD_X + playerAt.x;
        const py = FIELD_Y + playerAt.y;
        const pad = (b.band.y1 - b.band.y0) * 0.12;
        const inBand = py + 40 > b.band.y0 + pad && py - 46 < b.band.y1 - pad;
        let half = 0;
        for (const g of b.glyphs) half = Math.max(half, Math.abs(g.x));
        const underText = inBand && Math.abs(px - b.root.x) < half + 10;
        b.ghost = damp(b.ghost, inBand ? 0 : 1, 12, dt);
        b.textGhost = damp(b.textGhost, underText ? 0 : 1, 12, dt);
        if (b.ribbon) b.ribbon.alpha *= 0.2 + 0.8 * b.ghost;
        b.glyphRoot.alpha = 0.3 + 0.7 * b.textGhost;
        if (b.sub) b.sub.alpha *= 0.3 + 0.7 * b.textGhost;
      }
    }

    // Round-clear celebration: a second cannon volley, then the drizzle.
    if (clearT >= 0) {
      const before = clearT;
      clearT += dt;
      if (before < 0.34 && clearT >= 0.34) cannons(clearBandY + 10, 0.7);
      // Another volley as the bonus count gets going.
      if (before < 1.45 && clearT >= 1.45) cannons(clearBandY - 20, 0.8);
      // Twinkles ride the band's two rules (no text there) and the tally
      // panel's corners, all through the clear.
      if (clearT < 4.4 && dt > 0) {
        twinkleT += dt * (low() ? 5 : 14);
        while (twinkleT >= 1) {
          twinkleT -= 1;
          const r = Math.random();
          if (r < 0.6) {
            const top = Math.random() < 0.5;
            tallySparks.emit(ARENA.x + 70 + Math.random() * (ARENA.w - 140), clearBandY + (top ? -51 : 83), { count: 1, color: [0xffffff, 0x9fffd6, UI.gold], shape: 'star', speed: [10, 40], life: [0.4, 0.8], size: [0.6, 1.2], drag: 2 });
          } else if (tallyOn && tally.scale.x > 0.5) {
            const sx = Math.random() < 0.5 ? -1 : 1;
            const sy = Math.random() < 0.5 ? -1 : 1;
            tallySparks.emit(ARENA.cx + sx * 226, tally.y + sy * 88, { count: 1, color: [UI.gold, 0xffffff], shape: 'star', speed: [40, 120], angle: Math.atan2(sy, sx), spread: 0.8, life: [0.4, 0.8], size: [0.6, 1.1], drag: 2 });
          }
        }
      }
      if (clearT > 6) clearT = -1;
    }
    if (time < showerUntil && dt > 0) {
      showerT += dt * showerRate;
      while (showerT >= 1) {
        showerT -= 1;
        const r = Math.random();
        confetti.emit(ARENA.x + 20 + r * (ARENA.w - 40), ARENA.y - 8, { count: 1, color: CONFETTI, shape: r < 0.2 ? 'streamer' : 'confetti', speed: [80, 180], angle: Math.PI / 2, spread: 0.9, life: [2.6, 3.6], size: [0.95, 1.5], gravity: 90, drag: 0.6 });
      }
    } else {
      showerT = 0;
      if (time >= showerUntil) showerRate = 0;
    }

    if (tallyOn) updateTally(dt, s);

    callouts.update(dt);
    sparks.update(dt);
    confetti.update(dt);
    tallySparks.update(dt);
  }

  function updateTally(dt: number, s: Readonly<GameState>): void {
    tallyT += dt;
    if (s.tally.active) {
      tallyLeft = s.tally.left;
      tallyTotal = Math.max(tallyTotal, s.tally.total);
      tallyMult = s.tally.mult;
      if (!tallyStarted) {
        tallyStarted = true;
        if (tallyMult > 1) chipT = 0;
      }
    }
    if (tallyDoneT === 0 && chipT < 0 && tallyMult > 1) chipT = 0;
    const delay = 0.55;
    const k = tallyT - delay;
    let sc = k <= 0 ? 0 : easeOutBack(k / 0.4);
    let alpha = clamp01(k / 0.15);
    if (tallyOutT >= 0) {
      tallyOutT += dt;
      const o = clamp01(tallyOutT / 0.3);
      sc *= 1 - easeInCubic(o) * 0.3;
      alpha *= 1 - o;
      if (o >= 1) {
        tallyOn = false;
        tally.visible = false;
      }
    }
    tally.scale.set(sc * panelBump.step(dt));
    tally.alpha = alpha;
    if (tallyLeft !== lastLeft) {
      lastLeft = tallyLeft;
      setText(tValue, fmt(tallyLeft));
      setText(tAdded, `SCORE  +${fmt((tallyTotal - tallyLeft) * tallyMult)}`);
      // Drain bar: what is left of the time bonus.
      const f = tallyTotal > 0 ? clamp01(tallyLeft / tallyTotal) : 0;
      tBar.clear();
      tBar.roundRect(-190, 76, 380, 8, 4).fill({ color: 0x010b12, alpha: 0.8 });
      if (f > 0) {
        tBar.roundRect(-189, 77, Math.max(6, 378 * f), 6, 3).fill({ color: UI.gold });
        tBar.roundRect(-188, 77.5, Math.max(4, 376 * f), 2, 1).fill({ color: 0xffffff, alpha: 0.55 });
      }
    }
    setText(tMult, `×${tallyMult}`);
    // No multiplier: no chip, the value takes the centre.
    const solo = tallyMult <= 1;
    tValue.x = tLabel.x = tGlow.x = solo ? 0 : -70;
    // Glow pulse on every tally tick.
    tickBump.v = Math.max(0, tickBump.v - dt * 7);
    const counting = s.tally.active;
    const pulse = counting ? 0.5 + 0.5 * Math.sin(time * 16) : 0;
    tGlow.alpha = (0.18 + 0.5 * tickBump.v + 0.12 * pulse) * (tallyDoneT >= 0 ? 1 - clamp01(tallyDoneT / 0.2) : 1);
    tGlow.scale.set((300 / 256) * (1 + 0.18 * tickBump.v), (120 / 256) * (1 + 0.18 * tickBump.v));
    tValue.scale.set(1 + tickBump.v * 0.07);
    tValue.tint = mix(0xffffff, 0xfff0b0, tickBump.v);
    if (badgeOn) {
      const before = badgeT;
      badgeT += dt;
      if (before < 0 && badgeT >= 0) {
        tallySparks.emit(ARENA.cx, tally.y - 110, { count: 18, color: [badgeColor, 0xffffff], shape: 'star', speed: [140, 360], angle: -Math.PI / 2, spread: 2.4, life: [0.4, 0.9], size: [0.5, 1.2], drag: 2.6 });
      }
      badge.scale.set(easeOutBack(clamp01(badgeT / 0.35), 2.6));
      badge.rotation = -0.03 + Math.sin(time * 4) * 0.02;
    }
    // The multiplier chip stamps in when the count starts.
    if (chipT >= 0) {
      const before = chipT;
      chipT += dt;
      multChip.visible = !solo;
      const ck = clamp01(chipT / 0.14);
      const stamp = 2.7 - 1.7 * easeOutCubic(ck);
      const idle = ck >= 1 ? 1 + 0.04 * Math.sin(time * 6) : 1;
      multChip.scale.set(stamp * idle);
      multChip.alpha = clamp01(chipT / 0.05);
      multChip.rotation = ck < 1 ? -0.35 * (1 - ck) - 0.06 : -0.06 + Math.sin(time * 3) * 0.05;
      if (before < 0.14 && chipT >= 0.14) {
        tallySparks.emit(ARENA.cx + 190, tally.y - 14, { count: low() ? 8 : 18, color: [0xffa142, UI.gold, 0xffffff], shape: 'star', speed: [180, 420], angle: 0, spread: 2.2, life: [0.4, 0.8], size: [0.6, 1.2], drag: 2.6 });
        panelBump.kick(3);
      }
      const rk = clamp01((chipT - 0.12) / 0.35);
      chipRing.visible = chipT >= 0.12 && rk < 1;
      chipRing.scale.set(0.9 + rk * 1.8);
      chipRing.alpha = 1 - rk;
    } else {
      multChip.visible = false;
    }
    if (tallyDoneT >= 0) {
      tallyDoneT += dt;
      const d = tallyDoneT;
      const fadeOld = clamp01(d / 0.15);
      tValue.alpha = tLabel.alpha = 1 - fadeOld;
      multChip.alpha *= 1 - fadeOld;
      tBar.alpha = 1 - fadeOld;
      const st = tallyTier >= 2 ? tStampGold : tStamp;
      st.scale.set(d < 0.12 ? 2.2 - (d / 0.12) * 1.2 : 1 + Math.sin(time * 5) * 0.03 * (1 + tallyTier));
      st.alpha = clamp01(d / 0.08);
      st.rotation = -0.04;
      setText(tAdded, tallyMult > 1 ? `TIME BONUS × ${tallyMult}` : 'TIME BONUS');
      tAdded.tint = tallyTier >= 1 ? mix(UI.gold, 0xffffff, 0.5 + 0.5 * Math.sin(time * 10)) : 0xffffff;
      if (tallyRays.visible) {
        tallyRays.rotation += dt * (0.25 + 0.2 * tallyTier);
        tallyRays.alpha = clamp01(d / 0.25) * (tallyTier >= 2 ? 1 : 0.75);
        tallyRays.scale.set(0.7 + 0.3 * easeOutBack(clamp01(d / 0.4)));
      }
      rimGlow.tint = tallyTier >= 2 ? UI.gold : 0x7dffc6;
      rimGlow.alpha = (tallyTier >= 2 ? 0.55 + 0.35 * Math.sin(time * 9) : 0.4 * (1 - clamp01(d / 0.8))) * clamp01(d / 0.1);
    } else {
      tValue.alpha = tLabel.alpha = 1;
      tBar.alpha = 1;
      tAdded.tint = 0xffffff;
    }
  }

  function animate(b: Banner, dt: number): void {
    const t = b.t;
    const outK = clamp01((t - (b.dur - b.out)) / b.out);
    const out = easeInCubic(outK);
    if (b.kind === 'go') {
      const inK = clamp01(t / 0.16);
      const s = t < 0.16 ? 2.4 - 1.4 * easeOutCubic(inK) : 1 + 0.04 * Math.sin(t * 20) * (1 - clamp01((t - 0.16) / 0.3));
      b.glyphRoot.scale.set(s * (1 + out * 0.5));
      b.glyphRoot.alpha = clamp01(t / 0.06) * (1 - out);
      for (const g of b.glyphs) {
        g.t.position.set(g.x, g.y);
      }
      if (b.extra) {
        b.extra.rotation = t * 0.6;
        b.extra.alpha = (1 - clamp01(t / b.dur)) * clamp01(t / 0.08);
        b.extra.scale.set(0.6 + easeOutExpo(t / 0.5) * 0.6);
      }
      return;
    }
    // Quick stamp-in: every glyph lands opaque within ~0.4 s, so no still
    // frame catches a half-built headline for long.
    const stagger = 0.018;
    const n = b.glyphs.length;
    for (let i = 0; i < n; i++) {
      const g = b.glyphs[i];
      const lt = t - i * stagger;
      const inK = clamp01(lt / 0.2);
      const s = lt <= 0 ? 0 : 1.5 - 0.5 * easeOutBack(inK, 1.6);
      const drop = (1 - easeOutCubic(inK)) * -18;
      const bob = Math.sin(time * 5 + i * 0.55) * 3;
      let jx = 0;
      let jy = 0;
      if (b.shake > 0) {
        jx = Math.sin(time * 61 + i * 7.3) * 2.2 * b.shake;
        jy = Math.cos(time * 53 + i * 3.1) * 2.2 * b.shake;
      }
      g.t.position.set(g.x + jx, g.y + drop + bob + jy - out * 18);
      g.t.scale.set(s * (1 + out * 0.25));
      g.t.rotation = Math.sin(time * 4 + i) * 0.045;
      g.t.alpha = clamp01(lt / 0.04) * (1 - out);
      if (b.rainbow) g.t.tint = hsv((time * 0.6 + i * 0.09) % 1, 0.35, 1);
    }
    if (b.sub) {
      const k = clamp01((t - 0.12) / 0.2);
      b.sub.alpha = k * (1 - out);
      b.sub.scale.set(0.9 + 0.1 * easeOutCubic(k));
    }
    if (b.ribbon) {
      const k = easeOutExpo(clamp01(t / 0.35));
      b.ribbon.scale.set(k, 1 - out);
      b.ribbon.alpha = clamp01(t / 0.12) * (1 - out);
    }
    if (b.rays) {
      b.rays.rotation += dt * 0.22;
      b.rays.alpha = clamp01(t / 0.3) * (1 - out);
      b.rays.scale.set(0.5 + 0.5 * easeOutBack(clamp01(t / 0.5), 1.4));
    }
    if (b.extra && b.kind === 'round') {
      const k = clamp01((t - 0.3) / 0.25);
      b.extra.alpha = k * (1 - out);
      b.extra.scale.set(0.8 + 0.2 * easeOutBack(k));
    }
  }

  function reset(): void {
    clearAll();
    introRound = -1;
    readyShown = false;
  }

  return { update, reset };
}

function hsv(h: number, s: number, v: number): number {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    default: r = v; g = p; b = q;
  }
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}
