/** Through the Old Root: the slow one, the wood it eats, and the inside of the root round them. */
// @ts-nocheck
import { Color } from 'three/webgpu';
import { bend, hollow, limb, MINE, put } from '../../wax/clay';
import { bitten, ember, gallery, room } from '../../wax/bitten';
import { drawFalls } from '../../wax/drops';
import { cord } from '../../wax/land';
import { gather } from '../../wax/scenery';
import { drawSlow } from '../../wax/slow-one';
import { known } from '../../wax/wood';
import { step } from '../../worlds/field';
import { greyAny } from '../grey-any';
import { ID, level, PIT, WOOD, Y } from './level';

/** Tunnels from long ago, high in the wall behind him: [x, y, how wide]. */
const OLD = [
  [[-11, 3.6, 0.5], [-6, 4.3, 0.6], [-2, 3.5, 0.55], [2, 4.2, 0.5], [6, 4.6, 0.4]],
  [[15.5, 3.4, 0.7], [18.5, 4.1, 0.8], [21.8, 3.1, 0.75], [25.6, 3.9, 0.95], [29.5, 3, 0.7], [34.5, 4, 0.8], [38, 3.3, 0.6], [39.4, 2.2, 0.5]],
  [[15.6, 14.4, 0.6], [19, 15.2, 0.7], [23, 13.7, 0.7], [27.4, 15, 0.8], [33.2, 14.4, 1], [38, 15.2, 0.7], [41, 14.6, 0.6]],
]; // prettier-ignore
/** One room for every piece of wood it can eat: [x0, y0, x1, y1]. As it eats, they come to light. */
const ROOMS = Object.values(
  WOOD.reduce((all, b) => {
    const k = b.id.replace(/[\d.-]+$/, ''),
      q = (all[k] ??= [99, 99, -99, -99]);
    all[k] = [Math.min(q[0], b.u0), Math.min(q[1], b.y0), Math.max(q[2], b.u1), Math.max(q[3], b.y1)];
    return all;
  }, {}),
);
known(WOOD);
/** Below, in the wood, and at the top, where the evening is. */
const C = (a, b) => [new Color(a), new Color(b), new Color()],
  KEY = C('#ffc48c', '#ffd0a0'),
  UP = C('#80604f', '#cdb09c'),
  DOWN = C('#4a2016', '#70443c'),
  FOG = C('#7a4a34', '#c39680');
let out = 0;
export const gnaw = greyAny(level, {
  hour: 'red',
  camera: { back: 20, up: 1.7, stop: [-10, 58, -1.4, 25] },
  // the light of a cellar: one warm lamp from the left, and what glows in the wood
  look: (l) => ({
    ...l,
    key: { dir: [-0.5, 0.62, 0.62], color: '#ffc48c', power: 3.1 },
    rim: { dir: [0.5, 0.2, -0.7], color: '#ff8f3a', power: 3.4 },
    sky: { up: '#80604f', down: '#4a2016', power: 1.05, hero: 1.4 },
    env: { ...l.env, up: '#6b5044', mid: '#8a5432', down: '#331510', power: 0.42 },
    fog: { ...l.fog, color: '#7a4a34' },
    back: '#7a4a34',
    vignette: 0.6,
  }),
  relight(w, l) {
    const t = step(17.4, 19, w.hero.y);
    out += (t - out) * (Math.abs(t - out) > 0.9 ? 1 : 0.04);
    for (const q of [KEY, UP, DOWN, FOG]) q[2].lerpColors(q[0], q[1], out);
    l.key.color = KEY[2];
    l.key.power = 3.1 + 1.2 * out;
    l.sky.up = UP[2];
    l.sky.down = DOWN[2];
    l.sky.power = 1.05 + 0.15 * out;
    l.env.power = 0.42 + 0.2 * out;
    l.fog.color = FOG[2];
    l.vignette = 0.6 - 0.18 * out;
  },
  more(_, root, w) {
    const slow = drawSlow(root, ID),
      falls = drawFalls(root, w, 'gnaw');
    hollow(root, null, [-16, 61, -9, Y.top - 0.6], -4, false, () => 0.75);
    // the grain of the old root itself: thick pale cords far in, that cross behind the tunnels
    gather(
      root,
      [
        [[-14, 0.6, -3.2, 0.5], [-8, 1.9, -3, 0.55], [-1, 1.3, -3.1, 0.5], [6, 2.4, -3.1, 0.45], [13, 1.4, -3.3, 0.4]],
        [[14, -8, -3, 0.9], [18, -3, -2.9, 0.75], [23, 0.2, -3, 0.65], [29, 0.9, -3, 0.6], [35, -0.6, -3.1, 0.6], [40, -5, -3.3, 0.8]],
        [[20, -9, -3.4, 0.8], [25.4, -4.8, -2.9, 0.7], [32, -3.4, -3, 0.6], [38, -5.6, -3.2, 0.7]],
        [[14, 9.6, -3.2, 0.6], [20, 12.2, -3.1, 0.6], [27, 12.3, -3, 0.55], [34, 11.6, -3.1, 0.6], [42, 13, -3.3, 0.6]],
        [[24, 18, -3.2, 0.6], [27, 14, -3.4, 0.5], [31, 11, -3.3, 0.5], [36, 8.5, -3.2, 0.6], [41, 5.5, -3.3, 0.7]],
        [[44, -6, -3.2, 0.6], [49, -1, -3, 0.5], [51.8, 5, -3.1, 0.5], [49.5, 10, -3.2, 0.5], [45, 14, -3.2, 0.6]],
      ].map((P) => [cord(P, { sides: 12, every: 0.35 }), P[2][0]]),
      MINE.root(),
    ); // prettier-ignore
    for (const P of OLD) {
      const xs = P.map((p) => p[0]),
        ys = P.map((p) => p[1]);
      put(bitten(gallery(P), [Math.min(...xs) - 1.6, Math.min(...ys) - 1.6, Math.max(...xs) + 1.6, Math.max(...ys) + 1.6], -2.1, 0.62), ember(), root); // prettier-ignore
    }
    for (const [x0, y0, x1, top] of ROOMS) {
      const y1 = Math.min(top, 18.3);
      put(bitten(room(x0 + 0.45, y0 - 0.5, x1 - 0.45, y1 - 0.2), [x0, y0 - 0.1, x1, y1 + 0.35], -1.95, 0.62), ember(), root); // prettier-ignore
    }
    // the thin root it creeps along over the dark
    put(limb(bend([[PIT[0] - 1, -0.45, -1.2, 0.3], [22, -0.3, -0.8, 0.2], [27, -0.22, -0.6, 0.17], [31, -0.28, -0.8, 0.2], [PIT[1] + 1, -0.45, -1.2, 0.3]]), 0.11), MINE.bark(), root); // prettier-ignore
    return (w, f) => {
      slow(w, f);
      falls(w, f);
    };
  },
});
