/**
 * src/render/ui/hud.ts — the two side panels: frames in `layers.panels`,
 * readouts in `layers.hud`.
 *
 *   left :  SCORE + best · the depth gauge (the whole dive, and where Clawd is
 *           in it) · fish left
 *   right:  TIME BONUS · LIVES · MULTIPLIER · the EXTRA letters · a power-up
 *           timer while one runs
 *
 * Only what matters right now: nothing here says "none", repeats a number or
 * explains itself. The numbers are the sim's own in every frame.
 *
 * Owner: ui agent.
 */

import { Container, Graphics, type Text } from 'pixi.js';
import type { AppView } from '../../app/types';
import { BONUS_BEEP_BELOW, CAPTURE_TIME, ENEMY_KINDS, EXTRA_COLORS, EXTRA_LETTERS, INVINCIBLE_TIME, PANEL_LEFT, PANEL_RIGHT, ROUND_COUNT } from '../../sim/constants';
import type { EnemyKind, GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { fmtDepth } from './announce';
import { fishPortrait } from '../actors/fish';
import { clawdContext, glass } from './draw';
import { Spring, type TextKit, UI, clamp01, damp, fmt, mix, setText, vgrad } from './theme';

const L = PANEL_LEFT;
const R = PANEL_RIGHT;
const LX = L.x + L.w / 2;
const RX = R.x + R.w / 2;
const INNER = L.w - 28;

/** The depth gauge: a tube of water from the surface to Rock Bottom. */
const TUBE = { x: L.x + 40, y: 206, h: 316, w: 14 };
const tick = (i: number) => TUBE.y + 14 + ((TUBE.h - 28) * i) / (ROUND_COUNT - 1);

export interface Hud {
  update(dt: number, s: Readonly<GameState>, app: AppView): void;
  reset(): void;
}

/** Shrink a text to fit `w` without ever growing it. */
function fit(t: Text, w: number, k = 1): void {
  t.scale.set(1);
  t.scale.set(Math.min(1, w / Math.max(1, t.width)) * k);
}

export function createHud(ctx: RenderContext, kit: TextKit): Hud {
  const frames = new Graphics({ label: 'ui.panelFrames' });
  glass(frames, L.x, L.y, L.w, L.h, { r: 22, seed: 3 });
  glass(frames, R.x, R.y, R.w, R.h, { r: 22, seed: 11 });
  const rule = (x: number, y: number) => frames.rect(x + 18, y, L.w - 36, 1.5).fill({ color: UI.rim, alpha: 0.2 });
  rule(L.x, 176);
  rule(L.x, 552);
  for (const y of [176, 296, 468]) rule(R.x, y);
  ctx.layers.panels.addChild(frames);

  const root = new Container({ label: 'ui.readouts' });
  ctx.layers.hud.addChild(root);
  const label = (s: string, x: number, y: number): Text => {
    const t = kit.label(s, 13, 0xa9dbe4);
    t.position.set(x, y);
    root.addChild(t);
    return t;
  };
  const num = (size: number, x: number, y: number): Text => {
    const t = kit.make('0', { size, strokeW: Math.round(size * 0.15) });
    t.position.set(x, y);
    root.addChild(t);
    return t;
  };

  // ------------------------------------------------------------ left
  label('SCORE', LX, 62);
  const score = num(36, LX, 96);
  const best = kit.make('', { size: 15, weight: '600', fill: UI.muted, stroke: null, shadow: false });
  best.position.set(LX, 138);
  root.addChild(best);

  const tube = new Graphics();
  tube.roundRect(TUBE.x - TUBE.w / 2 - 3, TUBE.y - 3, TUBE.w + 6, TUBE.h + 6, TUBE.w / 2 + 3).fill({ color: UI.inkDeep, alpha: 0.75 });
  tube.roundRect(TUBE.x - TUBE.w / 2, TUBE.y, TUBE.w, TUBE.h, TUBE.w / 2).fill(vgrad([[0, 0x9ff2ee], [0.3, 0x3f9fd4], [0.62, 0x4a3f94], [0.85, 0x0f4350], [1, 0x061a24]]));
  root.addChild(tube);
  const ticks = new Graphics();
  root.addChild(ticks);
  const bottomLbl = kit.make('Rock\nBottom', { size: 14, weight: '600', fill: UI.muted, stroke: null, shadow: false, align: 'left', lineHeight: 15, anchor: [0, 0.5] });
  bottomLbl.position.set(TUBE.x + 26, tick(ROUND_COUNT - 1) - 2);
  root.addChild(bottomLbl);
  const diver = new Container();
  const diverG = new Graphics(clawdContext());
  diverG.scale.set(0.62);
  const depth = kit.make('', { size: 25, strokeW: 5, anchor: [0, 0.5] });
  depth.position.set(24, -7);
  const roundTxt = kit.make('', { size: 14, weight: '600', fill: 0xc9edf3, stroke: null, shadow: false, anchor: [0, 0.5] });
  roundTxt.position.set(25, 14);
  diver.addChild(diverG, depth, roundTxt);
  root.addChild(diver);

  interface Kind {
    kind: EnemyKind;
    c: Container;
    count: Text;
    pop: Spring;
    n: number;
  }
  const kinds: Kind[] = ENEMY_KINDS.map((kind) => {
    const c = new Container();
    const icon = fishPortrait(kind);
    icon.scale.set(0.66);
    icon.x = -16;
    const count = kit.make('', { size: 21, strokeW: 4, anchor: [0, 0.5] });
    count.x = 8;
    c.addChild(icon, count);
    root.addChild(c);
    return { kind, c, count, pop: new Spring(1, 1, 380, 15), n: -1 };
  });

  // ------------------------------------------------------------ right
  const bonusLbl = label('TIME BONUS', RX, 62);
  const bonus = num(34, RX, 96);
  const bar = new Graphics();
  root.addChild(bar);
  label('LIVES', RX, 208);
  const lives = Array.from({ length: 5 }, () => {
    const g = new Graphics(clawdContext());
    g.y = 250;
    root.addChild(g);
    return g;
  });
  const livesMore = num(20, RX + 42, 250);
  label('MULTIPLIER', RX, 332);
  const mult = num(74, RX, 398);
  label('LETTERS', RX, 504);
  const letters = EXTRA_LETTERS.map((ch, i) => {
    const c = new Container();
    c.position.set(RX + (i - 2) * 27, 542);
    const disc = new Graphics().circle(0, 0, 12.5).fill({ color: 0xffffff });
    const t = kit.make(ch, { size: 16, strokeW: 3, shadow: false });
    c.addChild(disc, t);
    root.addChild(c);
    return { c, disc, t, pop: new Spring(1, 1, 320, 12), on: false };
  });
  const power = new Container();
  power.y = 610;
  const powerLbl = kit.make('', { size: 17, strokeW: 4 });
  powerLbl.x = RX;
  const powerBar = new Graphics();
  powerBar.y = 22;
  power.addChild(powerLbl, powerBar);
  power.alpha = 0;
  root.addChild(power);

  // ------------------------------------------------------------ state
  const scorePop = new Spring(1, 1, 420, 16);
  const multPop = new Spring(1, 1, 300, 11);
  const livesPop = new Spring(1, 1, 320, 12);
  let time = 0;
  let lastScore = 0;
  let lastMult = 1;
  let lastLives = -1;
  let ticksFor = -1;
  let diverY = tick(0);
  let powerV = 0;
  let powerColor: number = UI.gold;

  const spring = (sp: Spring, dt: number) => Math.max(0.6, Math.min(1.5, sp.step(dt)));

  function drawTicks(at: number): void {
    if (at === ticksFor) return;
    ticksFor = at;
    ticks.clear();
    for (let i = 0; i < ROUND_COUNT; i++) {
      const y = tick(i);
      if (i < at) ticks.circle(TUBE.x, y, 3.2).fill({ color: 0xffffff, alpha: 0.95 });
      else ticks.circle(TUBE.x, y, 2.6).fill({ color: 0xffffff, alpha: 0.4 });
    }
  }

  return {
    reset() {
      lastScore = 0;
      lastLives = -1;
      diverY = tick(0) - 26;
      for (const k of kinds) k.n = -1;
    },
    update(dt, s, app) {
      time += dt;

      // Score and best.
      if (s.score > lastScore) scorePop.kick(Math.min(5, 1.2 + (s.score - lastScore) / 400));
      lastScore = s.score;
      setText(score, fmt(s.score));
      fit(score, INNER, spring(scorePop, dt));
      const beat1 = app.hiScore > 0 && s.score > app.hiScore;
      setText(best, app.hiScore <= 0 ? '' : beat1 ? 'new best!' : `best ${fmt(app.hiScore)}`);
      best.tint = beat1 ? UI.gold : 0xffffff;

      // Depth gauge: Clawd sinks to this round's mark.
      const at = (((s.round || 1) - 1) % ROUND_COUNT + ROUND_COUNT) % ROUND_COUNT;
      drawTicks(at);
      diverY = damp(diverY, tick(at), 3.2, dt);
      diver.position.set(TUBE.x, diverY);
      diverG.y = Math.sin(time * 2) * 1.2;
      setText(depth, fmtDepth(s.round || 1));
      setText(roundTxt, `round ${s.round || 1}`);
      depth.scale.set(Math.min(1, 98 / Math.max(1, depth.width / depth.scale.x)));
      bottomLbl.alpha = at === ROUND_COUNT - 1 ? 0 : 0.75;

      // Fish left: one icon and count per kind in this round, in a 2 × 2 grid.
      const live = kinds.filter((k) => s.roster.some((r) => r.kind === k.kind) || k.n >= 0 || s.enemiesLeft.byKind[k.kind] > 0);
      const rows = Math.ceil(live.length / 2);
      for (const k of kinds) k.c.visible = false;
      live.forEach((k, i) => {
        const n = s.enemiesLeft.byKind[k.kind];
        if (k.n >= 0 && n < k.n) k.pop.kick(4);
        k.n = n;
        k.c.visible = true;
        const lone = live.length % 2 === 1 && i === live.length - 1;
        k.c.position.set(lone ? LX : LX + (i % 2 ? 36 : -36), 621 + (Math.floor(i / 2) - (rows - 1) / 2) * 52);
        setText(k.count, String(n));
        k.c.alpha = damp(k.c.alpha, n > 0 ? 1 : 0.28, 8, dt);
        k.c.scale.set(spring(k.pop, dt));
      });

      // Time bonus: number + draining bar; red and beating when it is nearly gone.
      const low = s.phase === 'play' && s.bonus < BONUS_BEEP_BELOW;
      const beat = low || s.hurry ? 0.5 + 0.5 * Math.sin(time * 10) : 0;
      setText(bonus, s.hurry ? 'HURRY!' : fmt(s.bonus));
      bonus.tint = low || s.hurry ? mix(UI.danger, 0xffd2c4, beat) : 0xffffff;
      fit(bonus, INNER, 1 + 0.05 * beat);
      bonusLbl.tint = s.hurry ? UI.danger : 0xffffff;
      const f = clamp01(s.bonusStart > 0 ? s.bonus / s.bonusStart : 0);
      bar.clear();
      bar.roundRect(R.x + 24, 134, L.w - 48, 8, 4).fill({ color: UI.inkDeep, alpha: 0.7 });
      if (f > 0) bar.roundRect(R.x + 24, 134, Math.max(8, (L.w - 48) * f), 8, 4).fill({ color: low ? UI.danger : UI.gold });

      // Lives.
      if (s.lives !== lastLives) {
        if (lastLives >= 0) livesPop.kick(5);
        lastLives = s.lives;
      }
      const many = s.lives > 5;
      const nShow = many ? 1 : Math.max(0, s.lives);
      const lk = nShow > 3 ? 0.46 : 0.64;
      const step = nShow > 3 ? 27 : 42;
      const lp = spring(livesPop, dt);
      lives.forEach((g, i) => {
        g.visible = i < nShow;
        g.x = many ? RX - 20 : RX + (i - (nShow - 1) / 2) * step;
        g.scale.set(lk * lp);
      });
      livesMore.visible = many;
      setText(livesMore, `× ${s.lives}`);
      livesMore.x = RX + 26;

      // Multiplier: quiet at ×1, gold and proud above.
      if (s.mult !== lastMult) {
        multPop.kick(s.mult > lastMult ? 9 : -4);
        lastMult = s.mult;
      }
      setText(mult, `×${s.mult}`);
      mult.tint = s.mult > 1 ? UI.gold : 0x9fc6cf;
      mult.alpha = s.mult > 1 ? 1 : 0.7;
      mult.scale.set((s.mult > 1 ? 1 : 0.8) * spring(multPop, dt));

      // EXTRA letters.
      letters.forEach((l, i) => {
        const on = s.extra[i];
        if (on !== l.on) {
          l.on = on;
          if (on) l.pop.kick(9);
        }
        l.disc.tint = on ? EXTRA_COLORS[i] : UI.inkDeep;
        l.disc.alpha = on ? 1 : 0.55;
        l.t.alpha = on ? 1 : 0.4;
        l.c.scale.set(spring(l.pop, dt));
      });

      // The running power-up, if any.
      let v = 0;
      if (app.mode !== 'over' && s.phase === 'play') {
        if (s.player.invincible > 0) {
          v = s.player.invincible / INVINCIBLE_TIME;
          powerColor = UI.gold;
          setText(powerLbl, 'Invincible');
        } else if (s.captureLeft > 0) {
          v = s.captureLeft / (s.captureTotal || CAPTURE_TIME);
          powerColor = 0x9feeff;
          setText(powerLbl, 'Fish frozen');
        }
      }
      if (v > 0) powerV = v;
      power.alpha = damp(power.alpha, v > 0 ? 1 : 0, 10, dt);
      power.visible = power.alpha > 0.02;
      if (power.visible) {
        powerLbl.tint = powerColor;
        powerBar.clear();
        powerBar.roundRect(R.x + 24, 0, L.w - 48, 8, 4).fill({ color: UI.inkDeep, alpha: 0.7 });
        powerBar.roundRect(R.x + 24, 0, Math.max(8, (L.w - 48) * powerV), 8, 4).fill({ color: powerColor });
      }
    },
  };
}
