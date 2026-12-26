/** Up the hill, over the sleeper, past the foot, and sits down. */
import type { World } from '../../src/core/world';
import { homeOf } from '../../src/journey/level/cup';
import { CUP, footOf, FOOT, PUTS } from '../../src/journey/places/dawn/level';
import { callAll, go, to } from './hands';

export const solve = (w: World) => {
  const h = w.hero;
  const on = (u: number) => {
    let still = 0,
      last = h.u;
    for (let k = 0; k < 40 * 120 && h.u < u && homeOf(w) === 0 && !(footOf(w) > 0 && u < FOOT + 1); k++) {
      still = Math.abs(h.u - last) < 0.012 ? still + 1 : 0;
      last = h.u;
      go(w, 1 / 120, { x: 1, jump: still > 20 });
      if (still > 70) still = 0;
    }
  };
  on(23);
  go(w, 0.6);
  go(w, 0.05, { throw: true });
  go(w, 1.5);
  callAll(w);
  on(FOOT + 0.1);
  go(w, 9, {}, () => footOf(w) > PUTS + 0.5);
  on(CUP.u - 0.5);
  to(w, CUP.u);
  go(w, 4, {}, () => homeOf(w) >= 1);
  return homeOf(w) >= 1;
};
