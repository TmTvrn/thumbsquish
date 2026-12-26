/** Through the Old Root: the slow one, the wood it eats, and the inside of the root round them. */
// @ts-nocheck
import { bend, hollow, limb, MINE, put } from '../../wax/clay';
import { drawFalls } from '../../wax/drops';
import { drawSlow } from '../../wax/slow-one';
import { greyAny } from '../grey-any';
import { ID, level, PIT, Y } from './level';

export const gnaw = greyAny(level, {
  hour: 'red',
  camera: { back: 20, up: 1.7, stop: [-10, 58, -1.4, 25] },
  more(_, root, w) {
    const slow = drawSlow(root, ID),
      falls = drawFalls(root, w, 'gnaw');
    hollow(root, null, [-16, 61, -9, Y.top - 0.6], -2.9);
    // the thin root it creeps along over the dark
    put(limb(bend([[PIT[0] - 1, -0.45, -1.2, 0.3], [22, -0.3, -0.8, 0.2], [27, -0.22, -0.6, 0.17], [31, -0.28, -0.8, 0.2], [PIT[1] + 1, -0.45, -1.2, 0.3]]), 0.11), MINE.bark(), root); // prettier-ignore
    return (w, f) => {
      slow(w, f);
      falls(w, f);
    };
  },
});
