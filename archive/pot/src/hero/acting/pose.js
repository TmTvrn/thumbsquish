// The pose vocabulary: a neutral pose, hand placements, and mouth shapes, all authored in his rest-pose space.
import { I, VR, VF, VU, add, mul, sub, dot, unit, ARMS, REF_YAW, DEG, lipTop, lipBot } from '../body/skeleton.js';
import { qFrame, LU } from '../body/rig.js';

const v = (x, y, z) => add(add(mul(VR, x), mul(VU, y)), mul(VF, z)); // a direction as the reference camera sees it: right, up, near
/** A hand: palm at reference pixel (x, y), z near; fingers point along d, the palm faces n (both in view directions). */
export const hand = (k, x, y, z, d, n) => {
  const D = unit(v(...d)),
    N0 = v(...n),
    N = unit(sub(N0, mul(D, dot(N0, D))));
  return { p: I(x, y, z), q: qFrame(ARMS[k].dir, ARMS[k].palm, D, N) };
};

const top0 = LU.map(lipTop),
  bot0 = LU.map(lipBot);
const lip = (top, bot, xl = 0, xr = 0, zt = 0, zb = 0) => ({ top, bot, xl, xr, zt, zb });
export const MOUTH = {
  fret: lip(top0, bot0),
  catch: lip(
    [2.1, 2.3, 2.42, 2.42, 2.36, 2.24, 2.02],
    [2.05, 2.08, 2.06, 2.08, 2.05, 2.0, 1.95],
    -0.14,
    -0.12,
    0.03,
    0.05,
  ), // a held breath
  press: lip(
    [1.9, 2.1, 2.25, 2.2, 2.29, 2.15, 1.86],
    [1.84, 2.03, 2.17, 2.13, 2.21, 2.07, 1.8],
    -0.1,
    -0.08,
    0.05,
    0.06,
  ), // lips pressed, wavering
  bite: lip([1.96, 2.12, 2.2, 2.16, 2.2, 2.12, 1.92], [1.9, 2.05, 2.13, 2.1, 2.13, 2.05, 1.86], -0.26, -0.24, 0.1, 0.1),
  scream: lip(
    [2.26, 2.56, 2.7, 2.72, 2.64, 2.48, 2.14],
    [1.8, 1.34, 1.17, 1.25, 1.12, 1.2, 1.62],
    -0.24,
    -0.2,
    0.08,
    0.1,
  ),
  cavern: lip([2.3, 2.66, 2.86, 2.9, 2.82, 2.6, 2.2], [1.7, 1.2, 1.0, 0.98, 1.0, 1.14, 1.56], -0.12, -0.08, 0.06, 0.12), // everything he has
  peep: lip([2.12, 2.18, 2.25, 2.27, 2.24, 2.17, 2.1], [2.08, 2.04, 2.0, 1.98, 2.0, 2.04, 2.06], -0.42, -0.4, 0.1, 0.1), // no sound comes out
  flat: lip(
    [2.1, 2.15, 2.2, 2.22, 2.2, 2.16, 2.1],
    [2.05, 2.08, 2.1, 2.12, 2.1, 2.08, 2.04],
    -0.06,
    -0.04,
    -0.06,
    -0.08,
  ),
  smirk: lip(
    [2.1, 2.15, 2.2, 2.22, 2.23, 2.25, 2.3],
    [2.05, 2.08, 2.1, 2.11, 2.11, 2.14, 2.25],
    -0.06,
    0.02,
    0.02,
    0.03,
  ), // caught out
  clamp: lip(
    [2.06, 2.13, 2.18, 2.19, 2.18, 2.14, 2.05],
    [2.05, 2.12, 2.17, 2.18, 2.17, 2.13, 2.04],
    -0.05,
    -0.04,
    -0.02,
    -0.02,
  ), // shut as hard as it goes
  seal: lip(
    [2.1, 2.19, 2.25, 2.27, 2.24, 2.19, 2.07],
    [2.09, 2.18, 2.24, 2.26, 2.23, 2.18, 2.06],
    -0.34,
    -0.32,
    0.16,
    0.16,
  ), // cheeks full
  miffed: lip(
    [1.94, 2.16, 2.27, 2.28, 2.22, 2.1, 1.86],
    [1.88, 2.09, 2.2, 2.21, 2.14, 2.02, 1.8],
    -0.12,
    -0.1,
    0.05,
    0.05,
  ),
  oh: lip([2.18, 2.3, 2.4, 2.43, 2.38, 2.28, 2.12], [2.12, 2.02, 1.93, 1.9, 1.94, 2.02, 2.04], -0.34, -0.32, 0.1, 0.1),
  gasp: lip(
    [2.22, 2.4, 2.52, 2.55, 2.5, 2.38, 2.14],
    [2.14, 1.96, 1.82, 1.78, 1.82, 1.94, 2.04],
    -0.24,
    -0.22,
    0.06,
    0.06,
  ),
  puff: lip(
    [2.12, 2.2, 2.29, 2.31, 2.28, 2.2, 2.08],
    [2.08, 2.06, 2.05, 2.04, 2.05, 2.06, 2.03],
    -0.46,
    -0.44,
    0.2,
    0.2,
  ), // blowing it all out
  sag: lip(
    [2.12, 2.2, 2.25, 2.24, 2.22, 2.2, 2.12],
    [2.07, 2.08, 2.07, 2.05, 2.05, 2.07, 2.06],
    -0.05,
    0.0,
    0.03,
    0.08,
  ),
  smile: lip(
    [2.46, 2.36, 2.25, 2.3, 2.2, 2.27, 2.41],
    [2.4, 2.04, 1.85, 1.86, 1.81, 1.98, 2.34],
    0.05,
    0.08,
    0.04,
    0.06,
  ), // hopeful, not steady
  ow: lip(
    [2.02, 2.46, 2.66, 2.62, 2.52, 2.32, 1.96],
    [1.92, 1.62, 1.48, 1.54, 1.56, 1.72, 1.88],
    -0.26,
    -0.2,
    0.08,
    0.1,
  ), // stung, startled wince
  sly: lip(
    [2.08, 2.18, 2.26, 2.3, 2.36, 2.44, 2.54],
    [2.02, 2.0, 1.96, 1.98, 2.04, 2.16, 2.42],
    -0.02,
    0.14,
    0.04,
    0.05,
  ), // wide mischievous grin pulled up on one side
  puppy: lip(
    [1.82, 2.1, 2.26, 2.32, 2.26, 2.08, 1.78],
    [1.76, 1.92, 2.02, 2.06, 2.02, 1.9, 1.72],
    -0.18,
    -0.18,
    0.06,
    0.09,
  ), // trembling downturned sad frown
  poker: lip(
    [2.14, 2.14, 2.14, 2.14, 2.14, 2.14, 2.14],
    [2.11, 2.11, 2.11, 2.11, 2.11, 2.11, 2.11],
    0.04,
    0.04,
    -0.06,
    -0.06,
  ), // dead-flat straight horizontal "uh oh" line
};
export const base = () => ({
  yaw: -REF_YAW,
  x: 0,
  y: 0,
  z: 0,
  lean: 0,
  side: 0,
  twist: 0,
  sy: 1,
  belly: 0,
  chest: 0,
  bow: 0,
  taper: 0,
  gulp: 0,
  gulpAt: 1,
  eyeK: 1,
  roll: 0,
  slope: 0,
  pivot: 1.4,
  str: 0,
  strA: 0,
  stalk: [0, 1, 2].map(() => ({ fx: 0, fz: 0, len: 1, fat: 1, hang: 0 })),
  eye: [
    [20, 11],
    [17, 4],
    [-19, 13],
  ].map(([y, p]) => ({
    yaw: y * DEG,
    pitch: p * DEG,
    cy: 0,
    cp: 0,
    cr: 0,
    up: 82,
    lo: 82,
    tilt: 0,
    s: 1,
    size: 1,
    pupil: 0,
    ball: 1,
  })),
  arm: [
    {
      ...hand(0, 188, 466, 1.85, [0.96, 0.25, 0.1], [0, -0.1, -1]),
      raise: -0.05,
      out: 0.3,
      h0: 0.92,
      h1: 0.77,
      wr: 1.2,
      fat: 1.05,
      hug: 0,
      az: -0.05,
      pin: 0,
      w: [-1.2, 0.3, 1.2],
      wq: [0, 0, 0, 1],
    },
    {
      ...hand(1, 266, 469, 1.78, [-0.96, 0.25, 0.1], [0, -0.1, -1]),
      raise: -1.32,
      out: 0.6,
      h0: 0.51,
      h1: 0.94,
      wr: 1.2,
      fat: 1.05,
      hug: 0,
      az: 0.35,
      pin: 0,
      w: [1.2, 0.3, 1.2],
      wq: [0, 0, 0, 1],
    },
  ],
  fingers: [
    [1.0, 1.05, 1.1],
    [1.0, 1.05, 1.1],
  ],
  spread: [-0.52, -0.52],
  curl: 1,
  wag: 0,
  tailUp: 0,
  tailWave: 0,
  stiff: 0,
  tailLen: 1,
  tongue: { up: 0, curl: 0, side: 0, len: 1, fat: 1, ws: 0, wc: 0 },
  mouth: structuredClone(MOUTH.fret),
  tooth: [
    { z: 0, rx: 0, rz: 0 },
    { z: 0, rx: 0, rz: 0 },
  ],
});
