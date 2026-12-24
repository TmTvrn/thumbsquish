/** Up each rock, across the long bare stretch while it pants, and a big bounce up to the crack. */
import { step } from '../../src/rules';
import { noInput } from '../../src/core/input';
import type { World } from '../../src/core/world';
import { PANT, beastOf } from '../../src/journey/beast/rules';
import { CAP, CLIFF, ROCKS } from '../../src/journey/places/chase/level';

/** To the right: a jump held before every rock and onto the cap, and held on until it has thrown him up. `wait`: keep still. */
export function dash(w: World, wait: (w: World) => boolean = () => false, secs = 60, see?: () => void) {
  const h = w.hero,
    id = h.shell;
  let jump = 0;
  for (let k = 0; k < secs * 120 && h.shell === id; k++) {
    const isWaiting = wait(w);
    if (!jump && h.on && !isWaiting && ROCKS.some((r) => r.u0 - h.u > 0 && r.u0 - h.u < 1.5 && h.y < r.top - 0.3))
      jump = 70;
    // onto the cap, and held until it has thrown him up
    const toCap = CAP.u - h.u,
      held = h.u > CAP.u - 3 && h.y < CLIFF.top + 0.3 && (toCap < 2.6 || !h.on);
    // walked up onto it, he hops: down on it again, it throws him
    const hop = h.on === 'chasecap' && k % 30 < 4;
    step(w, {
      ...noInput(),
      x: isWaiting ? 0 : 1,
      jump: h.on === 'chasecap' ? hop : jump > 0 || held || (!h.on && h.u > CAP.u - 1 && h.y < 2),
    });
    if (jump) jump--;
    w.events = [];
    see?.();
  }
  return h.shell !== id;
}
/** At the last rock before the long stretch: not off it until the thing is out of breath. */
export const waitForPant = (w: World) => {
  const h = w.hero,
    b = beastOf(w, 'chase'),
    atEdge = (r: (typeof ROCKS)[number]) => h.u > r.u1 - 0.8 && h.u < r.u1 && h.y > 1.2;
  return (atEdge(ROCKS[0]) || atEdge(ROCKS[2])) && !(b.s === PANT && b.t < 1);
};
export const solve = (w: World) => dash(w, waitForPant);
