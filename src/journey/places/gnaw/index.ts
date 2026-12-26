/** Drawn in grey from its rules, until its scenery is made. */
// @ts-nocheck
import { drawFalls } from '../../wax/grey';
import { drawSlow } from '../../wax/slow-grey';
import { greyAny } from '../grey-any';
import { DARK, kit } from '../grey-blocks';
import { ID, level, PIT, Y } from './level';

export const gnaw = greyAny(level, {
  hour: 'red',
  camera: { back: 20, up: 1.7, stop: [-10, 58, -1.4, 25] },
  more(K, root, w) {
    const slow = drawSlow(kit, root, ID),
      falls = drawFalls(kit, root, w, 'gnaw');
    // the inside of the old root, behind everything
    const back = K.slab(0.24, [[-10, Y.top], [61, Y.top], [61, -9], [-10, -9]], -2.6, -3, [], { sharp: true }); // prettier-ignore
    back.castShadow = false;
    // the thin root it creeps along over the dark
    K.tube(DARK, [[PIT[0] - 1, -0.35, -1.5], [23, -0.5, -1.7], [28, -0.3, -1.6], [PIT[1] + 1, -0.4, -1.5]], 0.2); // prettier-ignore
    return (w, f) => {
      slow(w, f);
      falls(w);
    };
  },
});
