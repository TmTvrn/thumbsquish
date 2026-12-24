import type { World } from '../../src/core/world';
import { callAll, go, to, walkOut } from './hands';
/** One wound-up throw into the dish pulls the plug, and he calls the pinch back. */
export const solve = (w: World) => {
  to(w, 0.5);
  go(w, 0.6, { throw: true, y: 1 });
  go(w, 2);
  callAll(w);
  return walkOut(w);
};
