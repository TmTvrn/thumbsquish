import type { World } from '../../src/core/world';
import { callAll, go, to, walkOut } from './hands';
/** Onto the lift, four pinches up ahead, up after them. */
export const solve = (w: World) => {
  to(w, 2.95);
  go(w, 0.6);
  for (let n = 0; n < 4; n++) {
    go(w, 0.75, { throw: true, y: 1 });
    go(w, 1);
  }
  go(w, 2.5);
  go(w, 5, { x: 1 }, () => w.hero.u > 6.2);
  callAll(w);
  return walkOut(w);
};
