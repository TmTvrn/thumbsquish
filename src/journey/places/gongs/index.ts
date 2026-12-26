/** The Gongs: copper leaves that ring, and the shells that hear them. */
// @ts-nocheck
import { cleft } from '../../wax/cells';
import { bend, limb, MINE, put } from '../../wax/clay';
import { grove } from '../../wax/coral';
import { drawLeaves } from '../../wax/leaves';
import { drawMark } from '../../wax/mark';
import { drawShells } from '../../wax/sleepers';
import { twine } from '../../worlds/world';
import { greyAny } from '../grey-any';
import { B1, B2, DISH, level, NOOK, ROPE_LEAF, SHELLS, SOFT } from './level';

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
/** The grove: [which, u, y, z, how big, turned]. Big ones behind the way, enormous ones in the haze, and never one right behind a shell. */
const GROVE = [
  [0, -6.4, -1.4, -5.4, 1.25, 0.3], [1, 0.6, -1.6, -6.6, 1.15, 0.6], [2, -3.1, -1.4, -5.2, 0.7, 0], [3, 12.2, 0.8, -5.6, 1.2, -0.3],
  [4, 17.8, -2, -6, 1.3, 0.8], [5, 29.6, -2.2, -7, 1.6, 0.2], [0, 34, 1.4, -5.2, 0.9, 2.8], [2, 39.6, 1.6, -5.6, 1.1, 0.5],
  [3, 51.6, 5.4, -5.4, 1.15, 0.4], [1, 57.8, 6, -7.4, 1.7, -0.5], [4, 63.6, 6.4, -5.6, 1, 2], [0, 72.6, 6, -5.8, 1.3, 0.2], [5, 81.2, 13.4, -6.4, 1.1, 0.4], [2, 87, 14, -5.4, 0.8, 0],
  [0, 8, -4, -17, 3.4, 0.2], [1, 22, -5, -21, 4.2, 0.5], [3, 38, -3, -18, 3.6, -0.2], [4, 50, 0, -24, 4.4, 0.4], [0, 66, 3, -20, 3.7, 0.9], [5, 80, 5, -23, 4, 0], [3, 95, 9, -18, 3.3, 0.3],
  [3, -6, -5, -30, 5.6, 0], [0, 31, -4, -34, 6.6, 0.3], [2, 14, -4, -31, 5.4, 0.3], [0, 74, 2, -36, 7, -0.3], [4, 58, 0, -36, 6, 0], [3, 100, 7, -34, 6, 0.3],
]; // prettier-ignore
export const gongs = greyAny(level, {
  hour: 'red',
  camera: { back: 23, up: 1.8 },
  // dusk: the light comes low from the right, rose; what lies in the shade is lit by a green sky
  look: (l) => ({
    ...l,
    key: { dir: [0.62, 0.5, 0.52], color: '#ffb48a', power: 4.3 },
    rim: { dir: [-0.7, 0.4, -0.6], color: '#9fd6c8', power: 1.7 },
    sky: { up: '#a9b9b4', down: '#6b3a3e', power: 1.15, hero: 1.25 },
    env: { ...l.env, up: '#a3b3ac', mid: '#c98f7c', down: '#4a242a', power: 0.62 },
    fog: { ...l.fog, color: '#b98a84' },
    back: '#b98a84',
  }),
  relight(w, l) {
    l.fog.near -= 6;
    l.fog.far -= 38;
  },
  more(_, root, w) {
    grove(root, GROVE);
    const leaves = drawLeaves(root, w, 'gongs', (id) => (id === 'gongsd' ? 1 : 18)),
      shells = drawShells(root, SHELLS, (s) => FEET[s.id] ?? null),
      // until he stands on the first bank
      mark = drawMark(root, 'ring', { u: -0.6, y: -1, w: 5 }, (w) => w.hero.u < 8 && w.hero.y < B1.y - 0.2),
      mid = (DISH[0] + DISH[1]) / 2;
    // the bent root that the rope between dish and leaf runs over, and the cleft the leaf comes up out of
    put(limb(bend([[24, BEAM + 9, -6, 0.9], [31, BEAM + 2.2, -3.2, 0.65], [mid, BEAM, -1.2, 0.5], [ROPE_LEAF.u, BEAM - 0.1, -1.1, 0.5], [47, BEAM + 3, -3, 0.7], [50, BEAM + 9, -5, 0.9]]), 0.2), MINE.bark(), root); // prettier-ignore
    put(twine([mid, BEAM + 0.5, -0.8], [ROPE_LEAF.u, BEAM + 0.42, -0.7]), MINE.rope(), root);
    cleft(root, [ROPE_LEAF.u, B2.y, 0.1]);
    return (w, f) => {
      leaves(w, f);
      mark(w, f);
      shells(w, f);
    };
  },
});
