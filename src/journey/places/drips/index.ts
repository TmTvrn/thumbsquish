/** The Drips: the inside of a hollow trunk, wax that falls in it, and the biggest drop of all outside. */
// @ts-nocheck
import { bend, hollow, limb, made, MINE, put, rod } from '../../wax/clay';
import { bigDrop, drawDrops, drawFalls } from '../../wax/drops';
import { Color } from 'three/webgpu';
import { cord, glowing, shafts, windows } from '../../wax/land';
import { gather } from '../../wax/scenery';
import { bumps, step } from '../../worlds/field';
import { amber } from '../../worlds/wax-surface';
import { greyAny } from '../grey-any';
import { BIG, bigNow, level, RIM } from './level';

/** The root the big one hangs from, and how long its neck is. */
const FROM = 38.6,
  NECK = FROM - BIG.y;
/** Light at the foot of the trunk, at its top, and outside. */
const inside = [new Color('#ff9a4e'), new Color('#ffd49a')],
  OUT = { key: new Color('#ffcf9a'), up: new Color('#cdb09c'), down: new Color('#70443c'), fog: new Color('#c39680') },
  IN = { up: new Color('#8a6450'), down: new Color('#2a1416'), fog: new Color('#4a2a22') },
  C = { key: new Color(), up: new Color(), down: new Color(), fog: new Color() };
/** 0 inside the trunk .. 1 out in the evening; as slowly as an eye gets used to it. */
let out = 0;
/** Holes in the trunk that the evening comes in by, never one where he stands. */
const HOLES = [
  { x: 5.6, y: 7.1, z: -2.3, w: 1.25, h: 0.95, lean: 0.25, light: ['#d9733a', '#ffcf8c', 1.15] },
  { x: -6.2, y: 16.7, z: -2.2, w: 1.5, h: 1.25, lean: -0.2, light: ['#e0803e', '#ffd99c', 1.25] },
  { x: 5.4, y: 24.6, z: -4.4, w: 0.1, h: 0.1, bars: 0 },
].slice(0, 2);
export const drips = greyAny(level, {
  hour: 'late',
  camera: { back: 23, up: 1.8, stop: [-10, 28, 2.2, 30] },
  relight(w, l) {
    const h = w.hero,
      t = step(8.6, 12.5, h.u),
      high = step(0, 25, h.y);
    out += (t - out) * (Math.abs(t - out) > 0.9 ? 1 : 0.04);
    // from above, warm; the higher he comes, the more of it
    C.key.lerpColors(inside[0], inside[1], high).lerp(OUT.key, out);
    C.up.lerpColors(IN.up, OUT.up, Math.max(out, 0.35 * high));
    C.down.lerpColors(IN.down, OUT.down, out);
    C.fog.lerpColors(IN.fog, OUT.fog, Math.max(out, 0.2 * high));
    l.key.color = C.key;
    l.key.dir[0] = -0.3 - 0.32 * out;
    l.key.dir[1] = 0.86 - 0.24 * out;
    l.key.dir[2] = 0.46;
    l.key.power = 2.9 + 1.5 * high * (1 - out) + 1.4 * out;
    l.sky.up = C.up;
    l.sky.down = C.down;
    l.sky.power = 0.72 + 0.35 * high * (1 - out) + 0.5 * out;
    l.sky.hero = 1.5 - 0.25 * out;
    l.env.power = 0.36 + 0.26 * out;
    l.rim.power = 3 - 0.8 * out;
    l.fog.color = C.fog;
    l.vignette = 0.62 - 0.2 * out;
  },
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
    hollow(root, null, [-15.5, RIM.u0 + 0.4, -2, 45], -3, true, (x, y) => 0.7 + 1.2 * step(2, 30, y) ** 1.4);
    const [lips, lights] = windows(HOLES);
    gather(root, lips.map((g) => [g, 0]), MINE.root()); // prettier-ignore
    gather(root, lights.map((g) => [g, 0]), glowing(), 15, false); // prettier-ignore
    // pale roots that come down its inside, thicker and thicker
    gather(root, [
      cord([[-8.6, 33, -2.6, 0.35], [-7.9, 24, -2.3, 0.45], [-8.8, 14, -2.4, 0.6], [-8.1, 6, -2.2, 0.7], [-8.9, -1.5, -1.9, 0.95]], { sides: 13 }),
      cord([[3.4, 34, -2.7, 0.3], [2.9, 27, -2.5, 0.35], [3.5, 17, -2.55, 0.45], [2.7, 9, -2.5, 0.5], [3.1, -1, -2.2, 0.75]], { sides: 12 }),
      cord([[7.7, 33, -2.7, 0.3], [8.3, 25, -2.5, 0.3], [7.4, 15, -2.6, 0.42], [8.4, 4, -2.4, 0.6], [8, -1, -2.2, 0.7]], { sides: 12 }),
    ].map((g) => [g, 0]), MINE.root()); // prettier-ignore
    // light falls in from the top, and a little by each hole
    root.add(
      shafts(
        [
          { from: [3, 33], to: [-6, 9], wide: 4.5, z: -1.75 },
          { from: [6.5, 33], to: [1.5, 12], wide: 2.6, z: -1.7 },
          { from: [-5.6, 17.2], to: [-1.6, 9.5], wide: 2.8, z: -1.65 },
          { from: [5.3, 7.4], to: [2.4, -0.4], wide: 2.5, z: -1.1 },
        ],
        '#ff9c4c',
        0.17,
      ),
    );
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
