import { step } from '../../src/rules';
import { noInput } from '../../src/core/input';
import type { World } from '../../src/core/world';
import * as feet from '../../src/journey/places/feet/level';
/** Goes right, waiting before each foot until it has just gone up; stops on the fat end of the bladder until it has thrown him. `enough`: looks on after each step, and may stop it. */
export const solve = (w: World, enough: (w: World) => boolean | void = () => false) => {
  const h = w.hero;
  for (let k = 0; k < 90 * 120 && h.shell === 'feet'; k++) {
    let x = 1;
    feet.FEET.forEach((F, i) => {
      const p = feet.step(w, i),
        d = F.u - F.half - h.u;
      // it may set off while the foot is on its way up: then it has the whole of the rest of the march to get across
      if (Math.abs(h.y - (F.y ?? 0)) < 1 && d > 0.1 && d < 0.75 && !(p > 2.6 && p < 3.9)) x = 0;
    });
    const onBulb = Math.abs(h.u - feet.BULB.u) < 0.35 && h.y < 1;
    if (onBulb) x = 0;
    step(w, { ...noInput(), x });
    w.events = [];
    if (enough(w)) break;
  }
  return h.shell !== 'feet';
};
