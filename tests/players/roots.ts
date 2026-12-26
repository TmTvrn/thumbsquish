import type { World } from '../../src/core/world';
import { CAP, GAP, JUMP1, JUMP2, SHELF, TRUNK } from '../../src/journey/places/roots/level';
import { walkOut } from './hands';
import { flyTo, go, leap, pull, to } from './pulling';

/** Up the bank, over the gap, to and fro up the hollow root, down the slide, and off the cap. */
export const solve = (w: World) => {
  const h = w.hero;
  to(w, 0.8);
  pull(w, 14.4);
  to(w, 15.8);
  pull(w, GAP[1], (q) => q.hero.u > GAP[0] - 0.25);
  leap(w, 1);
  to(w, 36.8);
  pull(w, TRUNK - 0.7);
  pull(w, SHELF.u1 - 0.8);
  go(w, 2, {}, () => !!h.on);
  to(w, 37);
  go(w, 0.3);
  pull(w, TRUNK + 0.6);
  leap(w, 1, 'rootstrunk');
  to(w, 52);
  go(w, 2.7);
  to(w, 55.6);
  pull(w, JUMP1[0] - 0.25);
  leap(w, 1);
  pull(w, JUMP2[0] - 0.25);
  leap(w, 1);
  for (let n = 0; n < 4 && h.on !== 'rootsend'; n++) {
    to(w, 89.8);
    pull(w, 96.5);
    flyTo(w, CAP.u);
    go(w, 2, { jump: true, x: 1 }, () => h.on === 'rootsend');
  }
  return walkOut(w);
};
