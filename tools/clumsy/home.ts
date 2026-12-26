/** Clumsy players for the last place: nothing there wants anything from them, so all they can do is not find out what it is. */
import type { World } from '../../src/core/world';
import { homeOf } from '../../src/journey/level/cup';
import { CUP, footOf } from '../../src/journey/places/dawn/level';
import type { ClumsyHands } from './hands';

const dawn = (w: World, h: ClumsyHands) => {
  const q = w.hero;
  let last = q.u;
  while (homeOf(w) === 0 && !h.timedOut(w) && q.shell === 'dawn') {
    h.tick(w);
    // the foot has him: he waits
    if (q.mode === 'held') h.go(w, 9, {}, () => q.mode !== 'held');
    // some of them stop at the hollow, some run over it and come back
    if (Math.abs(q.u - CUP.u) < 3) h.to(w, CUP.u);
    else
      h.go(w, 0.5 + h.rng(), { x: Math.sign(CUP.u - q.u) }, () => Math.abs(q.u - CUP.u) < 0.8 || footOf(w) === 0.001);
    if (Math.abs(q.u - last) < 0.2) h.go(w, 0.6, { x: Math.sign(CUP.u - q.u), jump: true });
    if (h.rng() < 0.08) h.explore(w, 1.5, 'throw');
    last = q.u;
  }
  h.go(w, 5, {}, () => homeOf(w) >= 1);
  return homeOf(w) >= 1;
};
export const PLAYERS = { dawn };
