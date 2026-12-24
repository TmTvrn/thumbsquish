import { step } from '../../src/rules';
import { noInput } from '../../src/core/input';
import type { World } from '../../src/core/world';
import * as feet from '../../src/journey/places/feet/level';
/** Waits before each foot until it has just gone up. */
export const solve = (w: World) => {
  const h = w.hero;
  for (let k = 0; k < 40 * 120 && h.shell === 'feet'; k++) {
    const i = feet.FEET.findIndex((f) => h.u < f.u + f.half + 0.3),
      F = feet.FEET[i],
      p = F ? feet.step(w, i) : 0,
      isAtIt = F && h.u > F.u - F.half - 0.75 && h.u < F.u - F.half - 0.1;
    step(w, { ...noInput(), x: isAtIt && !(p > 3.1 && p < 3.9) ? 0 : 1 });
    w.events = [];
  }
  return h.shell !== 'feet';
};
