/** Runs over the crust, cracks off the white before the step, waits for the tide, up the stack, and lets himself set for the long slide. */
import type { World } from '../../src/core/world';
import { tideAt } from '../../src/journey/salt/white';
import { DEEP, HIGH, TIDE } from '../../src/journey/places/flats/level';
import { go, to, walkOut } from './hands';

/** Runs to u, however far that is; back again if he has slid past it. */
export const far = (w: World, u: number, secs = 30) => {
  const h = w.hero;
  for (let k = 0; k < secs * 120; k++) {
    if (Math.abs(h.u - u) < 0.06 || h.mode === 'lost') return true;
    go(w, 1 / 120, { x: Math.sign(u - h.u) });
  }
  return false;
};
/** A jump towards x, held, until he stands on this. */
export const hop = (w: World, x: number, on: string, secs = 1.6) => {
  go(w, 0.02, { x }); // the button has to be let go before it counts again
  return go(w, secs, { x, jump: true }, () => w.hero.on === on && w.hero.vy === 0);
};
/** A held jump that comes down here: he brakes in the air, as a person does. */
export const leap = (w: World, u: number, on: string, secs = 1.6) => {
  const h = w.hero;
  go(w, 0.02);
  for (let k = 0; k < secs * 120; k++) {
    const d = u - h.u - h.vx * 0.1;
    go(w, 1 / 120, { x: Math.abs(d) < 0.12 ? 0 : Math.sign(d), jump: true });
    if (h.on === on && h.vy === 0) return true;
  }
  return false;
};
/** Up over the first crusts, and down the shaft. */
export const upAndDown = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 6 && h.y < DEEP - 0.1; n++) {
    go(w, 3, {}, () => h.on !== null);
    if (h.u > 27) break;
    go(w, 6, { x: 1 }, () => h.u > 10.2);
    if (h.u < 14.2) leap(w, 12.4, 'fl_a1');
    far(w, 16.2);
    if (leap(w, 18, 'fl_b0') && leap(w, 20.7, 'fl_b1') && leap(w, 23.4, 'fl_b2')) leap(w, 26, 'fl_tower');
  }
  go(w, 9, { x: 1 }, () => h.u > 32);
  return h.u > 32;
};
export const solve = (w: World) => {
  const h = w.hero;
  if (!upAndDown(w)) return false;
  far(w, 38);
  go(w, 0.25, { squash: true });
  go(w, 0.15);
  hop(w, 1, 'fl_step', 2);
  to(w, 45.4);
  const calm = () => tideAt(TIDE, w.t) === 0 && tideAt(TIDE, w.t + 3.4) === 0,
    over = (stone: string) => {
      go(w, 9, {}, calm);
      // a hop over each crack
      for (let k = 0; k < 6 * 120 && h.on !== stone && h.mode !== 'lost'; k++)
        go(w, 1 / 120, { x: 1, jump: k % 90 < 30 });
    };
  over('fl_stone4');
  to(w, 54.6);
  over('fl_bank');
  for (const [u, x, on] of [
    [63, 64.7, 'fl_e0'],
    [65.4, 67.4, 'fl_e1'],
    [67, 65.2, 'fl_e2'],
    [64.9, 67.6, 'fl_e3'],
    [68.2, 71, 'fl_look'],
  ] as const) {
    if (h.y > HIGH - 0.1) break;
    to(w, u);
    leap(w, x, on);
  }
  if (h.y < HIGH - 0.1) return false;
  go(w, 3, { x: 1 }, () => h.set > 0);
  return walkOut(w);
};
