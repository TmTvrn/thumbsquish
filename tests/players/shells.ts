/** Sets on the mound and slides through the wind, off the step and through the floor, into the pearl, bursts up three rungs, down the long curl, and the last lap in one go. */
import type { World } from '../../src/core/world';
import { TOP } from '../../src/journey/places/shells/level';
import { go, to, walkOut } from './hands';
import { far, hop } from './flats';

/** Stands still here until he has set. */
export const setAt = (w: World, u: number, secs = 3) => {
  far(w, u);
  return go(w, secs, {}, () => w.hero.set > 0);
};
/** Runs on until he has set. */
export const setRunning = (w: World, x: number, secs = 4) => go(w, secs, { x }, () => w.hero.set > 0);
export const solve = (w: World) => {
  const h = w.hero;
  far(w, 4.1);
  hop(w, 1, 'sh_mound');
  go(w, 1.3);
  setRunning(w, 1);
  go(w, 6, { x: 1 }, () => h.u > 20.5);
  // two steps, and off the second
  far(w, 22.7);
  hop(w, 1, 'sh_step1');
  far(w, 25.6);
  hop(w, 1, 'sh_step2');
  to(w, 28.2);
  go(w, 0.6);
  setRunning(w, 1);
  go(w, 4, { x: 1 }, () => h.on === 'sh_low');
  go(w, 3, {}, () => !h.set);
  // the pearl: he leans on it until he sets, and off it goes
  setRunning(w, 1, 6);
  go(w, 5, {}, () => (w.flags.sh_drop ?? 0) > 0 && !h.set);
  go(w, 0.6);
  // the rungs
  for (const [u, x, on] of [
    [55.6, 0, 'sh_rung1'],
    [53.9, 0, 'sh_rung2'],
    [54, 0, 'sh_top'],
  ] as const) {
    setAt(w, u);
    go(w, 2, { jump: true, x }, () => h.on === on);
    go(w, 1.2);
  }
  if (h.y < TOP - 0.1) return false;
  // the curl, all the way
  setRunning(w, 1, 5);
  go(w, 12, { x: 0 }, () => h.on === 'sh_bank');
  go(w, 3, {}, () => !h.set);
  far(w, 100.2);
  go(w, 0.5);
  setRunning(w, 1);
  go(w, 4, { x: 1 }, () => h.u > 114.2);
  // did not get through it: sets here again, and shoves off
  for (let n = 0; n < 4 && h.u < 113; n++) {
    far(w, 110.2, 3);
    go(w, 4, {}, () => h.set > 0);
    go(w, 2, { x: 1 }, () => h.u > 114.2);
  }
  go(w, 2, { x: 1, jump: true }, () => h.on === 'sh_exit');
  return walkOut(w);
};
