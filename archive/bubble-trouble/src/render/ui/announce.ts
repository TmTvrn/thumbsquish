/**
 * src/render/ui/announce.ts — everything the game says out loud. Two voices:
 *
 *   ribbon  a clean strip across the arena for the round's own beats: the
 *           intro, HURRY UP!, and the round clear with its bonus count.
 *   shout   one short line that pops where the action is (chains, power-ups).
 *
 * One of each at most, ever: a new one replaces the old. Neither covers Clawd.
 *
 * Owner: ui agent. Lives in `layers.hud` (screen space, clipped to the arena).
 */

import { Container, Graphics } from 'pixi.js';
import { depthForRound, FIELD_X, FIELD_Y, ROUND_COUNT } from '../../sim/constants';
import type { GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { ARENA, type TextKit, UI, clamp, clamp01, damp, easeInCubic, easeOutBack, easeOutCubic, fmt, setText } from './theme';

/** Callouts the HUD already tells better, or that the ribbon says instead. */
const SILENT = /MULTIPLIER$|^HURRY/;

export const fmtDepth = (round: number): string => `${depthForRound(round).toLocaleString('en-US')} m`;

export interface Announcer {
  update(dt: number, s: Readonly<GameState>, visible: boolean): void;
  reset(): void;
}

export function createAnnouncer(ctx: RenderContext, kit: TextKit): Announcer {
  const root = new Container({ label: 'ui.announce' });
  const mask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  root.mask = mask;
  ctx.layers.hud.addChild(mask, root);

  // ------------------------------------------------------------ ribbon
  const ribbon = new Container();
  ribbon.x = ARENA.cx;
  ribbon.visible = false;
  const strip = new Graphics();
  const kicker = kit.make('', { size: 20, weight: '600', strokeW: 4, shadow: false, spacing: 3 });
  const head = kit.make('', { size: 64, strokeW: 9 });
  const foot = kit.make('', { size: 26, weight: '600', strokeW: 5, shadow: false });
  ribbon.addChild(strip, kicker, head, foot);
  root.addChild(ribbon);
  const rb = { on: false, t: 0, dur: 0, h: 0, sticky: false };

  /** The row (of three) for a strip `h` tall that keeps clearest of Clawd. */
  function rowFor(h: number, rows: number[]): number {
    const p = ctx.getState().player;
    const py = FIELD_Y + p.pos.y;
    let best = rows[0];
    let bestGap = -1;
    for (const y of rows) {
      const gap = Math.min(40, Math.max(0, Math.abs(py - y) - h / 2 - 30));
      if (gap > bestGap) {
        bestGap = gap;
        best = y;
      }
    }
    return best;
  }

  function showRibbon(o: { h: number; rows: number[]; color: number; head: string; size: number; kicker?: string; foot?: string; dur: number; sticky?: boolean }): void {
    rb.on = true;
    rb.t = 0;
    rb.dur = o.dur;
    rb.h = o.h;
    rb.sticky = !!o.sticky;
    ribbon.y = rowFor(o.h, o.rows);
    strip.clear();
    strip.rect(-ARENA.w / 2, -o.h / 2, ARENA.w, o.h).fill({ color: UI.inkDeep, alpha: 0.8 });
    strip.rect(-ARENA.w / 2, -o.h / 2, ARENA.w, 3).fill({ color: o.color });
    strip.rect(-ARENA.w / 2, o.h / 2 - 3, ARENA.w, 3).fill({ color: o.color });
    head.style.fontSize = o.size;
    setText(head, o.head);
    head.tint = o.color;
    setText(kicker, o.kicker ?? '');
    kicker.tint = UI.foam;
    setText(foot, o.foot ?? '');
    foot.tint = UI.gold;
    const k = o.kicker ? 1 : 0;
    const f = o.foot !== undefined ? 1 : 0;
    head.y = (k - f) * 15;
    kicker.y = head.y - o.size * 0.5 - 14;
    foot.y = head.y + o.size * 0.5 + 16;
  }

  // ------------------------------------------------------------ shout
  const shout = new Container();
  shout.visible = false;
  const word = kit.make('', { size: 50, strokeW: 9 });
  const under = kit.make('', { size: 20, weight: '600', strokeW: 5, shadow: false });
  shout.addChild(word, under);
  root.addChild(shout);
  const sh = { on: false, t: 0, dur: 0, tilt: 0 };

  function say(text: string, sub: string, color: number, dur: number, pos: { x: number; y: number }, size: number, anchored = false): void {
    word.style.fontSize = size;
    setText(word, text);
    word.tint = color;
    setText(under, sub);
    under.y = size * 0.5 + 14;
    const w = Math.max(word.width, under.width) / 2 + 14;
    const top = size * 0.6 + 8;
    const bottom = (sub ? 46 : 14) + size * 0.4;
    const px = FIELD_X + pos.x;
    const py = FIELD_Y + pos.y;
    shout.x = clamp(px, ARENA.x + w, ARENA.x + ARENA.w - w);
    // Above the action and its score popup; below when there is no room.
    const above = py - (anchored ? 146 : 60) - bottom;
    shout.y = above - top >= ARENA.y ? above : py + 44 + top;
    // Never over Clawd.
    const c = ctx.getState().player.pos;
    const cx = FIELD_X + c.x;
    const cy = FIELD_Y + c.y;
    if (Math.abs(cx - shout.x) < w + 26 && cy > shout.y - top - 26 && cy < shout.y + bottom + 26) {
      const up = cy - 34 - bottom;
      const down = cy + 34 + top;
      shout.y = up - top >= ARENA.y ? up : down;
    }
    sh.on = true;
    sh.t = 0;
    sh.dur = dur;
    sh.tilt = shout.x > ARENA.cx ? 0.035 : -0.035;
  }

  // ------------------------------------------------------------ events
  const clear = { on: false, total: 0, mult: 1, rock: false };

  ctx.events.on('roundIntro', (e) => {
    clear.on = false;
    sh.on = false;
    showRibbon({ h: 132, rows: [ARENA.y + 170], color: 0xbdf3ff, head: e.name, size: 62, kicker: `${e.round > ROUND_COUNT ? `DIVE ${Math.ceil(e.round / ROUND_COUNT)}  ·  ` : ''}ROUND ${e.round}  ·  ${fmtDepth(e.round)}`, dur: 1.55 });
  });
  ctx.events.on('roundGo', () => {
    rb.dur = Math.min(rb.dur, rb.t + 0.12);
    say('GO!', '', UI.gold, 0.6, { x: ARENA.w / 2, y: 290 }, 84);
  });
  ctx.events.on('hurryStart', () => {
    showRibbon({ h: 64, rows: [ARENA.y + 34, ARENA.y + ARENA.h - 34], color: UI.danger, head: 'HURRY UP!', size: 38, dur: 1.1 });
  });
  ctx.events.on('callout', (e) => {
    if (SILENT.test(e.text)) return;
    const big = e.tone === 'great';
    say(e.text, e.sub, e.color, Math.min(1.5, e.duration), e.pos ?? ctx.getState().player.pos, big ? 54 : 42, !!e.pos);
  });
  ctx.events.on('roundClear', (e) => {
    clear.on = true;
    clear.total = e.bonus;
    clear.mult = e.mult;
    clear.rock = e.round % ROUND_COUNT === 0;
    const rows = [ARENA.y + 190, ARENA.y + ARENA.h - 190];
    if (clear.rock) showRibbon({ h: 156, rows, color: UI.gold, head: 'ROCK BOTTOM!', size: 80, foot: '', dur: 99, sticky: true });
    else showRibbon({ h: 140, rows, color: UI.good, head: 'Round clear', size: 66, foot: '', dur: 99, sticky: true });
    // The last squish gets its moment first.
    rb.t = clear.rock ? -0.55 : -0.4;
  });

  // ------------------------------------------------------------ update
  return {
    reset() {
      rb.on = sh.on = clear.on = false;
      ribbon.visible = shout.visible = false;
    },
    update(dt, s, visible) {
      root.visible = visible;
      if (!visible || ctx.time.paused || ctx.time.held) return;

      if (rb.on) {
        rb.t += dt;
        if (rb.sticky && s.phase !== 'clear') {
          rb.sticky = false;
          rb.dur = rb.t;
        }
        const t = rb.t;
        const out = clamp01((t - rb.dur) / 0.18);
        if (out >= 1) rb.on = false;
        const open = easeOutCubic(clamp01(t / 0.2)) * (1 - easeInCubic(out));
        ribbon.visible = rb.on && t > 0;
        // One voice at a time.
        if (ribbon.visible && rb.sticky && sh.on) sh.dur = Math.min(sh.dur, sh.t);
        strip.scale.y = open;
        const slide = (delay: number) => {
          const k = clamp01((t - delay) / 0.28);
          return { x: (1 - easeOutCubic(k)) * -70, a: clamp01(k * 2) * (1 - out) };
        };
        const h = slide(0.06);
        head.x = h.x;
        head.alpha = h.a;
        const k = slide(0.12);
        kicker.x = k.x;
        kicker.alpha = k.a * 0.9;
        if (clear.on) {
          // The bonus pours into the score, one honest line: left × multiplier, then the sum.
          const sum = clear.total * clear.mult;
          const done = s.tally.left <= 0 && (s.tally.active || s.phaseT > 1.4);
          const by = clear.mult > 1 ? `  × ${clear.mult}` : '';
          setText(foot, clear.total <= 0 ? 'no time bonus' : done ? `Time bonus  +${fmt(sum)}` : `Time bonus  ${fmt(s.tally.left)}${by}`);
          foot.tint = clear.total <= 0 ? UI.muted : done ? UI.gold : UI.foam;
          const target = done && clear.total > 0 ? 1.12 : 1;
          foot.scale.set(damp(foot.scale.x, target, 14, dt));
        } else foot.scale.set(1);
        foot.alpha = slide(0.3).a;
      } else ribbon.visible = false;

      if (sh.on) {
        sh.t += dt;
        const k = clamp01(sh.t / 0.16);
        const out = clamp01((sh.t - sh.dur) / 0.16);
        if (out >= 1) sh.on = false;
        shout.visible = sh.on;
        shout.scale.set((0.55 + 0.45 * easeOutBack(k, 2.6)) * (1 - 0.15 * out));
        shout.rotation = sh.tilt * k;
        shout.alpha = clamp01(k * 3) * (1 - out);
      } else shout.visible = false;
    },
  };
}
