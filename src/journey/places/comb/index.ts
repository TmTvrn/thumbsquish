/** The Comb: leaves, shells and drops once more, the slow one under the greatest leaf, and what it wants: the comb itself. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { comb as cells, cup, hole } from '../../wax/cells';
import { bend, limb, MINE, put } from '../../wax/clay';
import { drawDrops, drawFalls, flying, hung, puddle } from '../../wax/drops';
import { drawLeaves } from '../../wax/leaves';
import { drawShells } from '../../wax/sleepers';
import { lobes } from '../../wax/lobes';
import { drawSlow } from '../../wax/slow-one';
import { greyAny } from '../grey-any';
import { DEN, HALL, roundOf, SHELLS as HIGH, waxAt } from './boss';
import { CUP, level, out, SHELLS } from './level';

const FEET = {
  combs1: [13.6, -11],
  combs2: [16.7, -11],
  combsl1: [47.9, HALL.y],
  combsl2: [50.2, HALL.y],
  combsr1: [58.1, HALL.y],
  combsr2: [55.8, HALL.y],
};
/** A root that comes down out of the haze to let its wax run at u, y, and goes up again. */
const spout = (u, y) =>
  limb(bend([[u - 7, y + 11, -7, 1.3], [u - 3, y + 3.4, -3.6, 0.9], [u, y + 1, -1.1, 0.6], [u + 3, y + 2.8, -3, 0.75], [u + 6, y + 10, -6, 1.2]]), 0.26); // prettier-ignore
/** Comb that hangs down out of the light and stands up out of the haze: [u, y, z, half its width, half its height]. Between them the sun goes down. */
const LOBES = [
  [-11, 11.5, -9, 5.5, 6.5], [0, 14.5, -14, 6, 7.5], [11, 13, -10, 5.6, 6.4], [22, 17.5, -13, 6, 7.5], [33.5, 17, -10, 5.6, 7], [45, 19, -15, 7, 8.5], [55, 17.5, -10, 5, 6.5], [66, 18.5, -14, 6, 8],
  [-5, -5, -13, 7.5, 6.8], [10, -4.6, -18, 8, 8], [24, -3.4, -12, 6, 6.5], [38, -4, -16, 8, 9], [52, -4, -19, 9, 9.5], [66, -3, -14, 7, 8],
  [-14, 19, -24, 9, 12], [8, 21, -27, 9, 12], [29, 23, -25, 9, 13], [55, 25, -27, 10, 14], [80, 27, -24, 10, 12],
  [0, -6, -31, 13, 13], [28, -5, -33, 14, 14], [58, -5, -31, 14, 15], [92, -2, -30, 12, 15],
]; // prettier-ignore
export const comb = greyAny(level, {
  hour: 'dusk',
  camera: { back: 21, up: 1.8, stop: [-10, 91, -1.4, 25] },
  // the last sun, low behind the comb: everything has a burning edge
  look: (l) => ({
    ...l,
    key: { dir: [0.5, 0.55, 0.6], color: '#ffc27a', power: 3.3 },
    rim: { dir: [0.35, 0.3, -0.85], color: '#ffa63e', power: 4.6 },
    sky: { up: '#d9a468', down: '#6d3417', power: 0.98, hero: 1.6 },
    env: { ...l.env, up: '#c99455', mid: '#e0a050', down: '#4e2412', power: 0.65 },
    fog: { ...l.fog, color: '#b87034' },
    back: '#b87034',
    bloom: { power: 0.36, from: 0.95 },
  }),
  relight(w, l) {
    l.fog.near -= 2;
    l.fog.far -= 14;
  },
  more(_, root, w) {
    lobes(root, LOBES);
    const slow = drawSlow(root, DEN.id, roundOf),
      leaves = drawLeaves(root, w, 'comb'),
      falls = drawFalls(root, w, 'comb'),
      drops = drawDrops(root, w, 'comb', ['combdrop']),
      shells = drawShells(root, SHELLS, (s) => FEET[s.id]),
      // up in the dark for two rounds; then they come down
      loft = new Group(),
      high = drawShells(loft, HIGH, (s) => FEET[s.id]),
      warm = put(hung(), MINE.amber(), root),
      down = put(flying(), MINE.amber(), root);
    root.add(loft);
    loft.position.y = 14;
    cells(root, [70.5, 95, 2.6 - 4 * 1.15 * 0.866, 23], -3.6);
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
      high(w, f);
      loft.position.y = Math.max(roundOf(w) >= 2 ? 0 : 14, loft.position.y - 0.12);
      loft.visible = loft.position.y < 13;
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
