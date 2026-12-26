/** Drawn in grey from its rules, until its scenery is made. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { drawLeaves, drawShells } from '../../wax/grey';
import { drawMark } from '../../wax/mark';
import { chewing, openOf, yawns } from '../../wax/shells';
import { greyAny } from '../grey-any';
import { FAR, kit } from '../grey-blocks';
import { B1, B2, DISH, DISH_Y, level, ROPE_LEAF, SHELLS } from './level';

const BEAM = B2.y + 9;
export const gongs = greyAny(level, {
  hour: 'red',
  camera: { back: 23, up: 1.8 },
  more(K, root, w) {
    const leaves = drawLeaves(kit, root, w, 'gongs', (id) => (id === 'gongsd' ? 1 : 9)),
      shells = drawShells(kit, root, SHELLS, ['gongs3d', 'gongsgreat']),
      dish = new Group(),
      D = kit(dish),
      // until he stands on the first bank
      mark = drawMark(root, 'ring', { u: -0.6, y: -1, w: 5 }, (w) => w.hero.u < 8 && w.hero.y < B1.y - 0.2),
      mid = (DISH[0] + DISH[1]) / 2;
    root.add(dish);
    // the dish on its rope, the two bent roots the rope runs over, and the cleft the leaf comes up out of
    for (const x of [DISH[0] + 0.1, DISH[1] - 0.1])
      D.rope([[x, DISH_Y, -0.5], [mid, DISH_Y + 2.2, -0.5]], 0.045); // prettier-ignore
    D.rope([[mid, DISH_Y + 2.2, -0.5], [mid, BEAM + 2, -0.5]], 0.045); // prettier-ignore
    K.rope([[mid, BEAM, -0.5], [ROPE_LEAF.u, BEAM, -0.3]], 0.045); // prettier-ignore
    for (const x of [mid, ROPE_LEAF.u]) K.wheel(x, BEAM - 0.2, -0.5, 0.35);
    K.tube(FAR, [[33, BEAM - 2, -3], [37, BEAM + 0.6, -1.6], [43, BEAM + 0.5, -1.6], [48, BEAM + 4, -3]], 0.5); // prettier-ignore
    K.boulder(0.04, ROPE_LEAF.u, B2.y - 0.02, 0.2, [0.95, 0.06, 0.75], 4, 0.1);
    return (w, f) => {
      leaves(w, f);
      mark(w, f);
      shells((id) => openOf(w, id), (id) => yawns(w, id), (id) => chewing(w, id), f); // prettier-ignore
      dish.position.y = w.groups.gongsdish.dy;
    };
  },
});
