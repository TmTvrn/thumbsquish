/** What the players of the felt country share. */
import type { World } from '../../src/core/world';
import { fluffOf, isRound } from '../../src/rules/hero/fluff';
import { go, to } from './hands';

/** Back and forth through the wool at u until he is round. */
export const roll = (w: World, u: number) => {
  for (let n = 0; n < 5 && fluffOf(w) < 1; n++) {
    to(w, u - 0.9);
    to(w, u + 0.9);
  }
  return isRound(w);
};
/** Walks to the edge at u, jumps, holds it, and steers until he stands on `on`. */
export const leap = (w: World, u: number, on: string, x = Math.sign(u - w.hero.u) || 1, secs = 14) => {
  to(w, u - x * 1.2);
  go(w, 2, { x }, () => (w.hero.u - u) * x > -0.12);
  go(w, 0.1, { x, jump: true });
  return go(w, secs, { x, jump: true }, () => w.hero.on === on);
};
/** Lands on a felt cushion at u, jump held, as often as it takes, and steers for `at` until he stands on `on`. */
export const bounce = (w: World, u: number, on: string, at: number, till = () => false) => {
  const h = w.hero,
    toward = (v: number, near = 0.25) => (Math.abs(v - h.u) > near ? Math.sign(v - h.u) : 0);
  for (let n = 0; n < 8 && h.on !== on && !till(); n++) {
    if (h.on) {
      to(w, u - (Math.sign(u - h.u) || 1) * 2);
      go(w, 0.1, { x: toward(u), jump: true });
    }
    let up = false;
    for (let k = 0; k < 9 * 120 && !(h.on && k > 20) && !till(); k++) {
      const was = h.vy;
      go(w, 1 / 120, { jump: true, x: up ? toward(at) : toward(u) });
      if (was <= 0 && h.vy > 5) up = true;
    }
  }
  return h.on === on;
};
/** Jumps off at u and comes down at `to`, short or far: he lets go of jump when he is over it. */
export const hopTo = (w: World, u: number, at: number) => {
  const x = Math.sign(at - u);
  go(w, 9, { x }, () => (w.hero.u - u) * x > -0.2);
  go(w, 0.1, { x, jump: true });
  go(w, 8, { x, jump: true }, () => (at - w.hero.u) * x < 0.3);
  return go(w, 4, {}, () => w.hero.on !== null);
};
