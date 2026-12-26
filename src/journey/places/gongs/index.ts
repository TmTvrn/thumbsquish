/** The Gongs: copper leaves that ring, and the shells that hear them. */
// @ts-nocheck
import { cleft } from '../../wax/cells';
import { bend, limb, MINE, put } from '../../wax/clay';
import { drawLeaves } from '../../wax/leaves';
import { drawShells } from '../../wax/sleepers';
import { twine } from '../../worlds/world';
import { greyAny } from '../grey-any';
import { B2, DISH, level, NOOK, ROPE_LEAF, SHELLS, SOFT } from './level';

/** Where the root of each shell stands. The great one lies on the ground. */
const FEET = {
  gongs1: [6.9, 0],
  gongs2a: [19.2, NOOK.y],
  gongs2b: [23.8, NOOK.y],
  gongs2c: [26.2, NOOK.y],
  gongsn: [28.6, NOOK.y],
  gongs3a: [45.6, SOFT],
  gongs3b: [48.7, SOFT],
  gongs3c: [47.2, SOFT],
  gongs3d: [43.2, B2.y],
};
const BEAM = B2.y + 9;
export const gongs = greyAny(level, {
  hour: 'red',
  camera: { back: 23, up: 1.8 },
  more(_, root, w) {
    const leaves = drawLeaves(root, w, 'gongs', (id) => (id === 'gongsd' ? 1 : 18)),
      shells = drawShells(root, SHELLS, (s) => FEET[s.id] ?? null),
      mid = (DISH[0] + DISH[1]) / 2;
    // the bent root that the rope between dish and leaf runs over, and the cleft the leaf comes up out of
    put(limb(bend([[24, BEAM + 9, -6, 0.9], [31, BEAM + 2.2, -3.2, 0.65], [mid, BEAM, -1.2, 0.5], [ROPE_LEAF.u, BEAM - 0.1, -1.1, 0.5], [47, BEAM + 3, -3, 0.7], [50, BEAM + 9, -5, 0.9]]), 0.2), MINE.bark(), root); // prettier-ignore
    put(twine([mid, BEAM + 0.5, -0.8], [ROPE_LEAF.u, BEAM + 0.42, -0.7]), MINE.rope(), root);
    cleft(root, [ROPE_LEAF.u, B2.y, 0.1]);
    return (w, f) => {
      leaves(w, f);
      shells(w, f);
    };
  },
});
