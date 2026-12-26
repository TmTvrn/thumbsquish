/** Drawn in grey from its rules, until its scenery is made. */
// @ts-nocheck
import { drawDrops, drawFalls } from '../../wax/grey';
import { greyAny } from '../grey-any';
import { FAR, kit } from '../grey-blocks';
import { BIG, bigNow, level, RIM } from './level';

export const drips = greyAny(level, {
  hour: 'late',
  camera: { back: 23, up: 1.8, stop: [-10, 28, 2.2, 34] },
  more(K, root, w) {
    const drops = drawDrops(kit, root, w, 'drips'),
      falls = drawFalls(kit, root, w, 'drips'),
      // the wall of the trunk behind him
      back = K.slab(0.3, [[-9.6, 44], [RIM.u0, 44], [RIM.u0, -2], [-9.6, -2]], -2.4, -3, [], { sharp: true }), // prettier-ignore
      // the big one, and what it hangs from
      big = K.boulder('#d99a3f', BIG.u, BIG.y - 1.5, 0, [BIG.half, 1.6, 1.8], 3, 0.04),
      neck = K.boulder('#d99a3f', BIG.u, BIG.y + 4, -1.6, [0.3, 5.5, 0.3], 5, 0.05);
    K.tube(FAR, [[RIM.u0, RIM.y - 1, -2.4], [12, 37, -2.4], [BIG.u, 39, -1.6], [19, 38, -2]], 0.7); // prettier-ignore
    back.castShadow = false;
    return (w, f) => {
      drops(w, f);
      falls(w);
      const now = bigNow(w),
        G = w.groups.dripsbig,
        cushion = w.things.find((t) => t.def.id === 'dripscushion'),
        on = now === 3 ? cushion.on : 0,
        top = now === 3 ? BIG.lands : BIG.y + G.dy,
        shiver = now === 1 ? 0.06 * (f.beat % 2 ? 1 : -1) : 0,
        long = now === 2 ? 1.2 : now === 3 ? 0.55 : 1;
      big.scale.set(BIG.half * (now === 3 ? 1.12 : now === 2 ? 0.92 : 1), 1.6 * long * (1 - 0.35 * on), 1.8);
      big.position.set(BIG.u + shiver, top - big.scale.y * 0.94, 0);
      neck.visible = now < 2;
      neck.scale.x = now === 1 ? 0.14 : 0.3;
    };
  },
});
