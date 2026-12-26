/** Flat under the roof, springs, and comes down hard on every stone that has a twin. */
import type { World } from '../../src/core/world';
import { CAP, CELLAR, CLIFF, DECK, HALL, PIT_CAP, TOP, driven } from '../../src/journey/places/steps/level';
import { go, to, walkOut } from './hands';
import { leap } from './flats';

/** Up in the air over where he is, and down with all his weight. */
export const slam = (w: World, x = 0) => {
  go(w, 0.05);
  go(w, 0.34, { jump: true, x });
  go(w, 1.5, { squash: true }, () => w.hero.on !== null);
  go(w, 0.12);
};
/** Presses himself flat and lets go with a jump. */
export const spring = (w: World, x: number, y: number, secs = 1.4) => {
  go(w, 0.3, { squash: true });
  go(w, 0.02);
  return go(w, secs, { jump: true, x }, () => w.hero.on !== null && w.hero.y > y - 0.1);
};
/** Off a cap, holding jump, and down on what stands at u. */
const offCap = (w: World, cap: number, u: number, isDown: () => boolean) => {
  const h = w.hero;
  to(w, cap - 2.2);
  go(w, 0.3);
  // up, and down on the middle of it
  let t = 0;
  for (; t < 180 && !(t > 40 && h.mode === 'flat'); t++) {
    const d = cap - h.u - h.vx * 0.12;
    go(w, 1 / 120, { jump: true, x: Math.abs(d) < 0.1 ? 0 : Math.sign(d) });
  }
  for (let k = 0; k < 2.4 * 120 && !isDown(); k++) {
    const d = u - h.u - h.vx * 0.12,
      high = h.vy < 2 && Math.abs(u - h.u) < 0.6 && h.y > HALL + 1;
    go(w, 1 / 120, { jump: !high, x: Math.abs(d) < 0.1 ? 0 : Math.sign(d), squash: high && cap === CAP });
  }
};
export const solve = (w: World) => {
  const h = w.hero;
  go(w, 12, { x: 1, squash: true }, () => h.u > 7.6);
  for (let n = 0; n < 5 && h.y < DECK - 0.1; n++) {
    to(w, 7.9);
    spring(w, 1, DECK);
  }
  if (h.y < DECK - 0.1) return false;
  for (let n = 0; n < 8 && driven(w, 'one') < 1; n++) {
    if (h.on !== 'st_a1') {
      to(w, 11.3);
      leap(w, 13, 'st_a1');
    }
    slam(w);
  }
  for (let n = 0; n < 5 && h.y < CLIFF - 0.1; n++) {
    to(w, 16.2);
    if (leap(w, 18, 'st_b1')) leap(w, 20.2, 'st_cliff');
  }
  if (h.y < CLIFF - 0.1) return false;
  for (let n = 0; n < 8 && h.on !== 'st_lid'; n++) {
    if (h.y < CLIFF - 0.5) {
      if (h.on === 'st_b2') to(w, 28.8);
      go(w, 6, { x: Math.sign(PIT_CAP - h.u), jump: h.y > 4.5 }, () => h.u < 27.9 && h.y > 7);
      go(w, 2, { x: -1, jump: true }, () => h.on === 'st_cliff');
      continue;
    }
    to(w, 21.7);
    leap(w, 23.5, 'st_a2');
    for (let k = 0; k < 3 && driven(w, 'two') < 0.99; k++) slam(w);
    to(w, 26.6);
    if (leap(w, 30.2, 'st_b2')) leap(w, 34.4, 'st_lid');
  }
  if ((h.on as string) !== 'st_lid') return false;
  to(w, 39);
  for (let n = 0; n < 12 && driven(w, 'three') < 1; n++) slam(w);
  go(w, 1);
  to(w, 45);
  leap(w, 47, 'st_b3');
  for (let n = 0; n < 4 && h.y < HALL - 0.1; n++) {
    leap(w, 49.4, 'st_hall');
    if (h.y < CELLAR + 0.5) {
      to(w, 45);
      leap(w, 47, 'st_b3');
    }
  }
  for (let n = 0; n < 12 && h.y < TOP - 0.1; n++) {
    if (h.u > 57) to(w, 57);
    if (driven(w, 'four') < 0.99) offCap(w, CAP, 55.4, () => h.on !== null && h.u > 53.9);
    go(w, 0.1);
    if (driven(w, 'four') < 0.8 || (h.on as string) !== 'st_a4') continue;
    leap(w, 59.6, 'st_b4');
    to(w, 60);
    spring(w, 1, TOP);
  }
  return h.y > TOP - 0.2 && walkOut(w);
};
