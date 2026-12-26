/** The Drips: the inside of a hollow trunk, wax that falls in it, and the biggest drop of all outside. */
// @ts-nocheck
import { bend, hollow, limb, made, MINE, put, rod } from '../../wax/clay';
import { bigDrop, drawDrops, drawFalls } from '../../wax/drops';
import { bumps } from '../../worlds/field';
import { amber } from '../../worlds/wax';
import { greyAny } from '../grey-any';
import { BIG, bigNow, level, RIM } from './level';

/** The root the big one hangs from, and how long its neck is. */
const FROM = 38.6,
  NECK = FROM - BIG.y;
export const drips = greyAny(level, {
  hour: 'late',
  camera: { back: 23, up: 1.8, stop: [-10, 28, 2.2, 30] },
  more(_, root, w) {
    const drops = drawDrops(root, w, 'drips', ['dripsc3', 'dripsd4']),
      falls = drawFalls(root, w, 'drips'),
      big = put(bigDrop(), MINE.amber(), root),
      neck = put(
        made(
          (x, y, z) => {
            const t = y / NECK;
            return (rod(x, y, z, [0, -0.4, 0], [0.1, NECK, 0], 0.18, 0.18) - 0.5 * Math.exp(-t * 9) - 0.45 * Math.exp((t - 1) * 8) - 0.05 * bumps(x, y * 0.6, 1)) * 0.8; // prettier-ignore
          },
          [[-1.1, -0.6, -1.1], [1.1, NECK + 0.4, 1.1]], // prettier-ignore
          0.2,
          amber,
        ),
        MINE.amber(),
        root,
      );
    hollow(root, null, [-15.5, RIM.u0 + 0.4, -2, 45], -3, true);
    // roots over it all: the one the big drop hangs from, and the one the upper fall comes out of
    put(limb(bend([[RIM.u0 + 0.5, RIM.y - 1, -2.4, 0.9], [11.5, 35, -2.2, 0.8], [BIG.u, FROM + 0.3, -1.2, 0.75], [21, 38, -2.6, 0.7], [30, 41, -5, 0.9]]), 0.26), MINE.bark(), root); // prettier-ignore
    put(limb(bend([[-10, 36, -3, 0.8], [-3, 31.5, -2, 0.7], [1.2, 30.4, -1.1, 0.62], [5, 32.5, -2, 0.6], [10, 37, -3, 0.7]]), 0.24), MINE.bark(), root); // prettier-ignore
    let shown = 0;
    return (w, f) => {
      drops(w, f);
      falls(w, f);
      const now = bigNow(w),
        G = w.groups.dripsbig,
        cushion = w.things.find((t) => t.def.id === 'dripscushion'),
        on = now === 3 ? cushion.on : 0,
        top = now === 3 ? BIG.lands : BIG.y + G.dy,
        side = f.beat % 2 ? 1 : -1;
      if (now !== 3) shown = f.beat;
      const since = f.beat - shown,
        // it lands: flat, up again, and lies there wobbling a little
        lies = now === 3 ? (since < 2 ? 0.5 : since < 4 ? 1.12 : since < 6 ? 0.92 : 1) : 1,
        breath = now === 0 ? 0.012 * Math.sin(f.beat * 0.35) : 0,
        long =
          now === 1 ? 1.06 + 0.02 * side : now === 2 ? 1.18 : now === 3 ? 0.66 * lies * (1 - 0.35 * on) : 1 + breath,
        wide = now === 3 ? 1.12 + 0.12 * on + 0.3 * (1 - lies) : now === 2 ? 0.92 : 1 - breath;
      big.scale.set(BIG.half * wide, BIG.half * long, BIG.half * wide * 0.92);
      big.position.set(BIG.u + (now === 1 ? 0.05 * side : 0), top, 0);
      neck.visible = now < 2;
      const thin = now === 1 ? 0.55 : 1;
      neck.scale.set(thin, (FROM - top) / NECK, thin);
      neck.position.set(BIG.u, top - 0.5, -1.15);
    };
  },
});
