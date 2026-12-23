/**
 * src/render/ui/coach.ts — teaches the three verbs by doing: swim, push, pop.
 * A key cap floats by Clawd until the player has used it, then never again.
 * Shown only to players without a score yet, in a real game.
 *
 * Owner: ui agent. Lives in `layers.hud`.
 */

import { Container, type Text } from 'pixi.js';
import type { AppView } from '../../app/types';
import { FIELD_W, FIELD_X, FIELD_Y } from '../../sim/constants';
import { lerpPos } from '../../sim/grid';
import type { GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { arrowCap, keycap, touchIcon } from './draw';
import { type TextKit, clamp, damp } from './theme';

type Verb = 'swim' | 'push' | 'pop';
/** Times a verb must be used before its hint retires. */
const NEEDED: Record<Verb, number> = { swim: 1, push: 2, pop: 1 };

export function createCoach(ctx: RenderContext, kit: TextKit) {
  const root = new Container({ label: 'ui.coach' });
  root.alpha = 0;
  ctx.layers.hud.addChild(root);
  const used: Record<Verb, number> = { swim: 0, push: 0, pop: 0 };

  const make = (verb: Verb) => {
    const c = new Container();
    const keys = new Container();
    if (verb === 'swim') {
      for (const [i, x, y] of [[0, 0, -15], [3, -29, 14], [2, 0, 14], [1, 29, 14]]) {
        const cap = arrowCap(i, 26);
        cap.position.set(x, y);
        keys.addChild(cap);
      }
    } else keys.addChild(keycap(kit, 'SPACE', { h: 28, size: 14 }));
    const finger = touchIcon(verb === 'swim' ? 'pad' : 'push', 36);
    const label: Text = kit.make(verb, { size: 20, strokeW: 5, shadow: false });
    label.y = verb === 'swim' ? 44 : 30;
    c.addChild(keys, finger, label);
    c.visible = false;
    root.addChild(c);
    return { c, keys, finger };
  };
  const hints = { swim: make('swim'), push: make('push'), pop: make('pop') };
  let shown: Verb | null = null;
  let time = 0;
  const at = { x: 0, y: 0 };

  ctx.events.on('launch', (e) => {
    if (!e.byPlayer) return;
    used.swim++;
    used.push++;
  });
  ctx.events.on('pop', (e) => {
    if (e.byPlayer) used.pop++;
  });

  function wanted(s: Readonly<GameState>, app: AppView): Verb | null {
    const p = s.player;
    if (app.mode !== 'play' || app.card || app.botDriving || app.gallery || app.hiScore > 0 || s.phase !== 'play' || p.state !== 'alive') return null;
    if (p.moving) used.swim++;
    if (used.swim < NEEDED.swim) return 'swim';
    const a = p.target.action;
    if (a === 'push' && used.push < NEEDED.push) return 'push';
    if (a === 'pop' && used.push > 0 && used.pop < NEEDED.pop) return 'pop';
    return null;
  }

  return {
    update(dt: number, s: Readonly<GameState>, app: AppView): void {
      time += dt;
      const want = wanted(s, app);
      if (want && want !== shown && root.alpha < 0.05) shown = want;
      root.alpha = damp(root.alpha, want && want === shown ? 1 : 0, 14, dt);
      root.visible = root.alpha > 0.02;
      if (!root.visible || !shown) return;
      for (const v of ['swim', 'push', 'pop'] as const) {
        const h = hints[v];
        h.c.visible = v === shown;
        h.keys.visible = !app.touch;
        h.finger.visible = app.touch;
      }
      lerpPos(s.player, ctx.time.alpha, at);
      const below = at.y < 150;
      root.position.set(FIELD_X + clamp(at.x, 60, FIELD_W - 60), FIELD_Y + at.y + (below ? 62 : -84) + Math.sin(time * 4) * 3);
    },
  };
}
