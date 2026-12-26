import type { World } from '../../src/core/world';
import { breathOf, type Gust } from '../../src/journey/felt/rules';
import { BED, GUSTS, NOSE, STONE, T2, T3 } from '../../src/journey/places/gusts/level';
import { hopTo, roll } from './felt';
import { callAll, go, to, walkOut } from './hands';

/** Waits until this breath has just begun. */
export const begins = (w: World, g: Gust, late = 0.15) =>
  go(w, 9, {}, () => {
    const now = breathOf(g, w.t).power,
      soon = breathOf(g, w.t - late).power;
    return now > 0.5 && soon < 0.5;
  });
/** Behind him: what lies before him he would only pick up again. */
const throwOff = (w: World, left: number) => {
  go(w, 0.1, { x: -1 });
  for (let n = 0; n < 13 && w.hero.size > left; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.45);
  }
};
/** Floats over to there, against whatever wind, and comes down. */
const over = (w: World, at: number, secs = 14) => {
  const h = w.hero;
  for (let k = 0; k < secs * 120 && !h.on; k++) {
    const d = at - h.u;
    go(w, 1 / 120, { x: Math.abs(d) > 0.25 ? Math.sign(d) : 0, jump: Math.abs(d) > 1 });
  }
};
/** In a rising breath: jump held, over its middle, until he is this high; then over to `at`. */
export const rise = (w: World, g: Gust, high: number, at: number, on: string) => {
  const h = w.hero,
    mid = (g.u0 + g.u1) / 2;
  for (let n = 0; n < 5 && h.on !== on; n++) {
    to(w, mid);
    begins(w, g);
    go(w, 5, { jump: true }, () => h.y > high);
    over(w, at);
    go(w, 0.3);
  }
  return h.on === on;
};
/** Over the gap on the first breath. */
export const ride = (w: World) => {
  roll(w, -2.6);
  for (let n = 0; n < 4 && w.hero.u < 11.3; n++) {
    if (w.hero.y < -1) {
      roll(w, 8.6);
      to(w, 5.8);
      go(w, 0.7, { x: -1, jump: true });
      go(w, 0.4);
      go(w, 1.2, { x: -1, jump: true });
      go(w, 1, {}, () => w.hero.on !== null);
    }
    to(w, 0);
    begins(w, GUSTS.behind);
    hopTo(w, 3.3, 12.2);
  }
};
/** Against the wind: the wool off him, and past the wool that lies in it. */
export const against = (w: World) => {
  go(w, 0.6, { squash: true });
  go(w, 9, { x: 1 }, () => w.hero.u > 20.3);
  go(w, 0.9, { x: 1, jump: true });
  go(w, 0.5, { x: 1 });
  go(w, 0.6, { squash: true });
  return go(w, 9, { x: 1 }, () => w.hero.u > 29.4);
};
export const upFirst = (w: World) => {
  roll(w, 32);
  to(w, 32.8);
  throwOff(w, 7);
  rise(w, GUSTS.up, 6.6, 41, 'gu_t1');
  callAll(w);
  return w.hero.on === 'gu_t1';
};
export const acrossTwo = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 5 && h.on !== 'gu_t2'; n++) {
    if (h.on !== 'gu_net1') {
      roll(w, 43.6);
      to(w, 45);
      begins(w, GUSTS.one, 0.4);
      hopTo(w, 46, 52.8);
    }
    if (h.on !== 'gu_net1') continue;
    begins(w, GUSTS.two, 0.4);
    hopTo(w, 54.2, 62);
  }
  return h.y > T2 - 0.2;
};
export const chimney = (w: World) => {
  const h = w.hero;
  roll(w, 65.4);
  to(w, 66.4);
  throwOff(w, 6);
  for (let n = 0; n < 8 && h.on !== 'gu_t3'; n++) {
    to(w, 70);
    begins(w, GUSTS.chimney);
    go(w, 5, { jump: true, x: 0 }, () => h.y > 14 || h.vy < -0.2);
    go(w, 6, { x: 1, jump: true }, () => h.on !== null);
    go(w, 0.3);
  }
  callAll(w);
  return h.y > T3 - 0.1;
};
export const tickle = (w: World, steer = 1, till: (w: World) => boolean = () => false) => {
  roll(w, 77.4);
  to(w, (NOSE.u0 + NOSE.u1) / 2);
  go(w, 4, {}, () => w.hero.on === null);
  return go(w, 14, { x: steer, jump: true }, (q) => q.hero.on !== null || till(q));
};
/** Off the sneeze he flies for the stone, and lets go over it. */
export const toStone = (w: World) => {
  tickle(w, 1, () => true);
  over(w, STONE.u);
  return w.hero.on === 'gu_stone';
};
export const solve = (w: World) => {
  ride(w);
  against(w);
  upFirst(w);
  acrossTwo(w);
  chimney(w);
  const id = w.hero.shell,
    isOut = () => w.hero.shell !== id;
  tickle(w, 1, isOut);
  // (one long flight may end in the very way out)
  if (isOut() || go(w, 1, {}, isOut)) return true;
  if (w.hero.y < BED.y - 0.1) return false;
  callAll(w);
  return walkOut(w);
};
