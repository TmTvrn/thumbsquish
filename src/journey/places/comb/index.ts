/** The Comb: leaves, shells and drops once more, the slow one under the greatest leaf, and what it wants: the comb itself. */
// @ts-nocheck
import { comb as cells, cup, hole } from '../../wax/cells';
import { bend, limb, MINE, put } from '../../wax/clay';
import { drawDrops, drawFalls, flying, hung, puddle } from '../../wax/drops';
import { drawLeaves } from '../../wax/leaves';
import { drawShells } from '../../wax/sleepers';
import { drawSlow } from '../../wax/slow-one';
import { greyAny } from '../grey-any';
import { DEN, HALL, roundOf, SHELLS as HIGH, waxAt } from './boss';
import { CUP, level, out, SHELLS } from './level';

const FEET = {
  combs1: [13.6, -6],
  combs2: [16.7, -6],
  combsl1: [47.9, HALL.y],
  combsl2: [50.2, HALL.y],
  combsr1: [58.1, HALL.y],
  combsr2: [55.8, HALL.y],
};
/** A root that comes down out of the haze to let its wax run at u, y, and goes up again. */
const spout = (u, y) =>
  limb(bend([[u - 7, y + 11, -7, 1.3], [u - 3, y + 3.4, -3.6, 0.9], [u, y + 1, -1.1, 0.6], [u + 3, y + 2.8, -3, 0.75], [u + 6, y + 10, -6, 1.2]]), 0.26); // prettier-ignore
export const comb = greyAny(level, {
  hour: 'dusk',
  camera: { back: 21, up: 1.8, stop: [-10, 91, -1.4, 25] },
  more(_, root, w) {
    const slow = drawSlow(root, DEN.id, roundOf),
      leaves = drawLeaves(root, w, 'comb'),
      falls = drawFalls(root, w, 'comb'),
      drops = drawDrops(root, w, 'comb', ['combdrop']),
      shells = drawShells(root, [...SHELLS, ...HIGH], (s) => FEET[s.id]),
      warm = put(hung(), MINE.amber(), root),
      down = put(flying(), MINE.amber(), root);
    cells(root, [70.5, 95, 2.6, 23], -3.6);
    cup(root, [CUP.u, CUP.y, -0.1]);
    hole(root, [out.u + 0.5, CUP.y + 1.25, -1.35]);
    // where the warm wax has dripped for ages
    put(puddle(), MINE.pale(), root, [HALL.at, HALL.y - 0.02, 0.15]).scale.set(2.7, 0.3, 1.15);
    for (const [u, y] of [[28.4, 14], [44.4, 15], [61.6, 15]]) put(spout(u, y), MINE.bark(), root); // prettier-ignore
    return (w, f) => {
      slow(w, f);
      leaves(w, f);
      falls(w, f);
      drops(w, f);
      shells(w, f);
      const g = waxAt(w),
        side = f.beat % 2 ? 1 : -1,
        s = 1.02 * (0.2 + 0.8 * g.size),
        gone = g.now === 0 && roundOf(w) >= 3,
        long = g.now === 1 ? 1.2 + 0.06 * side : 1 + 0.025 * Math.sin(f.beat * 0.5);
      // (behind him: he is always seen)
      warm.visible = !gone && g.now !== 2;
      down.visible = !gone && g.now === 2;
      warm.position.set(HALL.at + (g.now === 1 ? 0.08 * side : 0), g.y - (g.now === 1 ? 0.15 : 0), -1);
      warm.scale.set(s * (g.now === 1 ? 0.94 : 1), s * long, s);
      down.position.set(HALL.at, g.y, -1);
      down.scale.set(1, 1.35, 1);
    };
  },
});
