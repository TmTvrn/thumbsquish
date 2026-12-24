import type { World } from '../../src/core/world';
import { CAPS } from '../../src/journey/places/climb/level';
import { go, to, walkOut } from './hands';
/** Three big bounces. */
export const solve = (w: World) => {
  const h = w.hero,
    hop = (cap: number, x: number, land: string) => {
      const c = CAPS[cap];
      for (let n = 0; n < 12 && h.on !== land; n++) {
        to(w, c.u - x * 1.5);
        go(w, 0.5, { x, jump: true }, () => h.y > c.y + 0.3 && Math.abs(h.u - c.u) < 0.5);
        go(w, 1.2, { jump: true }, () => h.vy > 6);
        go(w, 1.6, { jump: true, x }, () => h.on === land);
      }
    };
  hop(0, 1, 't1');
  hop(1, -1, 't2');
  go(w, 4, { x: -1 }, () => h.u < -2.8);
  hop(2, 1, 't4');
  return walkOut(w);
};
