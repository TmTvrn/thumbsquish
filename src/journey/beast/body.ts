/**
 * The body of the one with the eye, after the character sheet (art/thumbsquish/creature/E1.png): one skin, from the tail to the neck, the arms and the lips.
 * It is said as a distance (`skin`: how far a point is from it), meshed once, and every point of it is then told what it is:
 *   flow   where it lies in the bands of clay, and how far along them: colours, folds and wrinkles all follow it (hide.ts)
 *   mask   how much it is knuckle, belly, moss, inside of the mouth
 *   more   its worked-in shadow, how thin it is, whether it is a coral knob, how wet
 *   and which bones move it (rig.ts).
 * As built its arms are spread, so that nothing grows together that has to come apart; `HOME` in rig.ts puts them under it.
 * It faces right, its middle at 0, the ground at 0, its mouth open. Nothing in here moves.
 */
// @ts-nocheck
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, smooth as smooth01 } from '../../core/math';
import { dice, fbm, noise } from '../sculpt';
import { painted, seen } from './maps';
import { creaseAt } from './hide';

/** What moves it. Two of each limb: [0] is on the side of +z. */
export const BONES = [
  'hips',
  'chest',
  'jaw',
  'snout',
  'neck',
  'arm0',
  'arm1',
  'fist0',
  'fist1',
  'nub0',
  'nub1',
  'tail',
  'belly',
] as const;
const bone = Object.fromEntries(BONES.map((n, i) => [n, i]));
/** Where things are at rest: what the rig turns them about. */
export const AT = {
  waist: [-0.6, 0.9],
  shoulder: [0.3, 1.36, 0.92],
  fist: [1.25, 0.48, 1.66],
  hinge: [0.82, 1.5],
  brow: [0.8, 2.0],
  neck: [1.05, 2.45],
  /** where the stalk comes out of it */ crown: [1.13, 2.78],
  nub: [-1.25, 0.36, 0.74],
  tail: [-1.55, 0.35],
};
/** How far the arms were spread to build it (rig.ts, HOME): so far in they belong. */
export const SPREAD = 0.56;

const ell = (x, y, z, rx, ry, rz) => {
    const a = x / rx,
      b = y / ry,
      c = z / rz,
      k = Math.sqrt(a * a + b * b + c * c),
      l = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
    return l < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / l;
  },
  /** a stick that gets thinner */ cone = (x, y, z, ax, ay, az, bx, by, bz, r, s) => {
    const ex = bx - ax,
      ey = by - ay,
      ez = bz - az,
      px = x - ax,
      py = y - ay,
      pz = z - az,
      t = Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez)));
    return Math.sqrt((px - ex * t) ** 2 + (py - ey * t) ** 2 + (pz - ez * t) ** 2) - (r + (s - r) * t);
  },
  melt = (a, b, k) => {
    const h = Math.max(0, k - Math.abs(a - b)) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  },
  cut = (a, b, k) => -melt(-a, b, k);

/** The corners of its mouth: how far ahead of its middle, how high. */
const BACK = 0.72,
  LOW = 1.42;
/** The line of its mouth, once round: a = 0 is the middle of the upper lip, a quarter on is the corner on the side of +z. It is the biggest thing on its face, and it is sad: one wide arch above, the corners low and far back in its cheeks, and a lower lip that hangs out in front and sags to both sides. */
export function mouth(a: number): [number, number, number] {
  const s = Math.sin(a),
    v = Math.cos(a),
    side = Math.sign(s) * Math.abs(s) ** 0.7,
    front = v > 0 ? 1.74 : 1.74 + 0.24 * Math.min(1, -v * 2.2),
    droop = 0.045 * Math.sin(2 * a + 0.6); // no two halves alike
  return [
    BACK + (front - BACK) * Math.max(0, 1 - Math.abs(side) ** 2.5) ** 0.6,
    LOW + (v > 0 ? 0.88 * v ** 1.05 : -0.5 * Math.sqrt(-v) + 0.3 * v * v) + droop,
    1.06 * side,
  ];
}
const LIPS = Array.from({ length: 56 }, (_, i) => mouth((i / 56) * Math.PI * 2));
/** [how far from the line of the lips, how far round it (0..1)] */
const lips = (x, y, z) => {
  let best = 1e9,
    at = 0;
  for (let i = 0; i < LIPS.length; i++) {
    const a = LIPS[i],
      b = LIPS[(i + 1) % LIPS.length],
      ex = b[0] - a[0],
      ey = b[1] - a[1],
      ez = b[2] - a[2],
      px = x - a[0],
      py = y - a[1],
      pz = z - a[2],
      t = Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez))),
      d = (px - ex * t) ** 2 + (py - ey * t) ** 2 + (pz - ez * t) ** 2;
    if (d < best) {
      best = d;
      at = i + t;
    }
  }
  return [Math.sqrt(best), at / LIPS.length];
};
/** The hollow of the mouth. */
const hollow = (x, y, z) => ell(x - 1.2, y - 1.6 + 0.08 * (x - 1.2) + 0.28 * z * z, z, 1.02, 0.62, 1.02);

/** Its two fists look outwards a little, so that the furrows between the fingers show from the side. */
const FC = Math.cos(0.5),
  FS = Math.sin(0.5);
/** One fist, seen from its middle; u is ahead of it, w to the side. */
function knuckle(x, y, z) {
  const u = x * FC + z * FS,
    w = -x * FS + z * FC,
    lump = 1 + 0.05 * Math.sin(u * 3 + 1) * Math.sin(w * 4);
  let d = ell(u, y, w, 0.67 * lump, 0.5, 0.64);
  // three fat fingers: furrows from the ground over the front and up
  if (d < 0.5 && d > -0.5)
    for (const [at, deep] of [
      [-0.22, 0.25],
      [0.21, 0.22],
    ])
      d +=
        deep *
        Math.exp(-(((w - at * (1 + 0.2 * u) - 0.04 * Math.sin(y * 5)) / 0.07) ** 2)) *
        clamp((u + 0.12) * 2.2, 0, 1) *
        clamp(1.05 - y * 1.5, 0, 1);
  return d;
}

const part = { trunk: 0, arm: 0, fist: 0, nub: 0, side: 1 };
/** How far a point is from its skin (negative: inside). Leaves in `part` how far it is from each piece. */
function skin(x: number, y: number, z: number): number {
  // lopsided: one shoulder is higher, and the hump leans
  const s = z < 0 ? -1 : 1,
    y0 = y,
    x0 = x;
  y -= 0.07 * z * clamp(y - 0.8, 0, 1);
  z -= 0.07 * Math.sin(y * 1.7);
  const a = Math.abs(z);
  // a heavy pear: the rump, the great belly just off the ground, the high shoulders, the head that is one with them
  let d = ell(x + 0.85, y - 0.64, z, 0.95, 0.68, 1.06);
  d = melt(d, ell(x + 0.42, y - 0.92, z, 1.24, 0.9, 1.16), 0.3);
  d = melt(d, ell(x - 0.08, y - 1.42, z, 1.06, 1.12, 1.14), 0.4);
  d = melt(d, ell(x - 0.76, y - 1.84, z, 0.98, 0.82, 1.14), 0.35); // the head
  d = melt(d, cone(x, y, z, 0.86, 2.0, 0, 1.12, 2.6, 0, 0.88, 0.47), 0.3); // and over the lip straight up into the neck
  d = melt(d, cone(x, y, z, 1.12, 2.6, 0, 1.16, 3.1, 0, 0.47, 0.12), 0.16);
  d = melt(d, ell(x - 0.96, y - 1.06, z, 1.02, 0.36, 1.06), 0.12); // the lower jaw
  d = melt(d, ell(x - 0.72, y - 0.78, z, 1.0, 0.78, 0.94), 0.12); // the belly
  d = melt(d, cone(x, y, z, -1.4, 0.32, 0.05, -2.02, 0.17, -0.05, 0.3, 0.16), 0.25);
  part.trunk = d;
  const arm = melt(
      // sacks that hang from the shoulders
      cone(x, y, a, 0.02, 1.26, 0.88, 0.6, 0.93, 1.42, 0.55, 0.5),
      cone(x, y, a, 0.6, 0.93, 1.42, 1.1, 0.66, 1.64, 0.5, 0.52),
      0.12,
    ),
    fist = knuckle(x0 - 1.25, y0 - 0.48, Math.abs(z) - 1.66),
    nub = melt(
      cone(x, y, a, -1.2, 0.42, 0.74, -1.36, 0.25, 1.02, 0.28, 0.2),
      ell(x + 1.4, y - 0.18, a - 1.1, 0.24, 0.19, 0.22),
      0.05,
    );
  part.arm = arm;
  part.fist = fist;
  part.nub = nub;
  part.side = s;
  d = melt(d, arm, 0.16);
  d = melt(d, fist, 0.07);
  d = melt(d, nub, 0.1);
  if (x > 0.3 && y > 0.7 && y < 2.7) {
    d = cut(d, hollow(x, y, z), 0.1);
    const [q, r] = lips(x, y, z),
      low = 0.5 - 0.5 * Math.cos(r * Math.PI * 2);
    // the lips are a fold of the same skin, grown out of it above, a heavier roll below
    d = melt(d, q - (0.125 + 0.05 * low + 0.012 * Math.sin(r * 47) + 0.01 * Math.sin(r * 90 + 1)), 0.13 - 0.05 * low);
  }
  return d;
}

const E = 0.012;
/** Which way is out. */
function out(x, y, z, o) {
  const a = skin(x + E, y - E, z - E),
    b = skin(x - E, y - E, z + E),
    c = skin(x - E, y + E, z - E),
    d = skin(x + E, y + E, z + E),
    nx = a - b - c + d,
    ny = -a - b + c + d,
    nz = -a + b - c + d,
    l = Math.hypot(nx, ny, nz) || 1;
  o[0] = nx / l;
  o[1] = ny / l;
  o[2] = nz / l;
  o[3] = (a + b + c + d) / 4;
}

/** A net laid over the zero of a distance: one point for every cell that the skin runs through. */
function net(cell: number, lo: number[], hi: number[]) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell / 4) * 4 + 1),
    [nx, ny, nz] = n,
    D = new Float32Array(nx * ny * nz).fill(9),
    K = 4;
  // looked at from afar first: most of the room is empty
  const asked = new Uint8Array(D.length),
    ask = (i, j, k) => {
      const q = i + nx * (j + ny * k);
      if (!asked[q]) {
        asked[q] = 1;
        D[q] = skin(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
      }
      return D[q];
    };
  const reach = cell * K * 1.05;
  for (let k = 0; k < nz - 1; k += K)
    for (let j = 0; j < ny - 1; j += K)
      for (let i = 0; i < nx - 1; i += K) {
        const mid = ask(i + K / 2, j + K / 2, k + K / 2);
        if (Math.abs(mid) > reach) {
          // deep inside or far off: only its sign is ever asked for
          for (let c = 0; c <= K; c++)
            for (let b = 0; b <= K; b++)
              for (let a = 0; a <= K; a++) {
                const q = i + a + nx * (j + b + ny * (k + c));
                if (!asked[q]) D[q] = mid;
              }
          continue;
        }
        for (let c = 0; c <= K; c++) for (let b = 0; b <= K; b++) for (let a = 0; a <= K; a++) ask(i + a, j + b, k + c);
      }
  const id = new Int32Array(D.length).fill(-1),
    P = [],
    I = [],
    step = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const q = i + nx * (j + ny * k);
        let m = 0;
        for (let c = 0; c < 8; c++)
          if (D[q + (c & 1) + ((c >> 1) & 1) * nx + ((c >> 2) & 1) * nx * ny] < 0) m |= 1 << c;
        if (m === 0 || m === 255) continue;
        let x = 0,
          y = 0,
          z = 0,
          t = 0;
        for (let c = 0; c < 8; c++)
          for (let e = 0; e < 3; e++) {
            if (c & (1 << e)) continue;
            const f = c | (1 << e);
            if (!(m & (1 << c)) === !(m & (1 << f))) continue;
            const a = D[q + (c & 1) + ((c >> 1) & 1) * nx + ((c >> 2) & 1) * nx * ny],
              b = D[q + (f & 1) + ((f >> 1) & 1) * nx + ((f >> 2) & 1) * nx * ny],
              g = a / (a - b);
            x += (c & 1) + (e === 0 ? g : 0);
            y += ((c >> 1) & 1) + (e === 1 ? g : 0);
            z += ((c >> 2) & 1) + (e === 2 ? g : 0);
            t++;
          }
        id[q] = P.length / 3;
        P.push(lo[0] + (i + x / t) * cell, lo[1] + (j + y / t) * cell, lo[2] + (k + z / t) * cell);
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const q = i + nx * (j + ny * k),
          inside = D[q] < 0;
        for (let e = 0; e < 3; e++) {
          if (inside === D[q + step[e]] < 0) continue;
          const u = step[(e + 1) % 3],
            v = step[(e + 2) % 3],
            a = id[q - u - v],
            b = id[q - v],
            c = id[q],
            d = id[q - u];
          if (a < 0 || b < 0 || c < 0 || d < 0) continue;
          if (inside) I.push(a, b, c, a, c, d);
          else I.push(a, c, b, a, d, c);
        }
      }
  return [new Float32Array(P), I] as const;
}

/** Where on it the moss sits, and the coral: [x, y, z, how big]. */
const MOSS = [
    [-0.2, 2.2, 0.6, 0.3],
    [-0.95, 1.45, 0.72, 0.3],
    [-1.15, 0.42, 1.0, 0.4],
    [-0.35, 0.36, 1.05, 0.42],
    [0.78, 1.42, 1.78, 0.24],
    [-0.6, 1.85, -0.75, 0.32],
    [-1.1, 0.55, -0.98, 0.42],
    [0.75, 1.4, -1.8, 0.26],
    [-1.6, 0.6, 0.1, 0.28],
    [1.28, 0.98, 0.5, 0.2],
  ],
  CORAL = [
    [-0.42, 0.9, 1, 0.11],
    [-0.58, 1.04, 1, 0.1],
    [-0.3, 0.74, 1, 0.09],
    [-0.5, 0.7, 1, 0.075],
    [-1.5, 0.75, 0.6, 0.1],
    [-0.1, 2.4, -0.8, 0.1],
    [-0.28, 2.2, -0.9, 0.09],
    [-0.65, 0.85, -1, 0.11],
    [-0.8, 1.0, -1, 0.09],
    [-0.7, 0.68, -1, 0.08],
    [-1.5, 0.78, -0.6, 0.09],
  ],
  /** flat round warts */ WARTS = [
    [-0.75, 1.32, 1, 0.1],
    [-0.12, 1.12, 1, 0.07],
    [-1.05, 1.0, 1, 0.07],
    [-0.45, 1.5, -1, 0.1],
    [-1.05, 1.1, -1, 0.08],
  ];

/** What a point is, by where it lies. Fills flow, mask, bones. */
function told(x, y, z, n, o) {
  skin(x, y, z);
  const { trunk, arm, fist, nub, side } = part,
    a = Math.abs(z),
    isFist = smooth01(0.22, -0.04, fist) * smooth01(0.02, 0.2, trunk + 0.25),
    isNub = smooth01(0.1, 0.0, nub) * smooth01(-0.02, 0.1, trunk),
    isArm = smooth01(0.16, -0.1, arm - trunk) * (1 - isFist),
    [q, r] = x > 0 && y > 0.5 && y < 3 ? lips(x, y, z) : [9, 0],
    maw = x > 0.4 ? smooth01(0.05, -0.05, hollow(x, y, z) - 0.02) * smooth01(0.12, 0.2, q) : 0,
    isNeck = smooth01(2.3, 2.8, y) * smooth01(0.1, 0.5, x),
    belly =
      smooth01(0.1, -0.1, ell(x - 1.02, y - 0.7, z, 0.95, 0.7, 0.86)) *
      (1 - isFist) *
      (1 - isArm) *
      smooth01(0.1, 0.6, x + 0.2);
  // ---- the bands. Along the flank they run from the tail up to the neck, and wander; there they stand up and go into the stalk. Round the arms they are rolls, round the mouth they follow the lips.
  // f counts across them: 0 at the belly, 1.4 where the ochre one is, 2 on the ridge
  const wander =
      0.1 * Math.sin(x * 3.1 + 0.6 + 0.5 * y) +
      0.045 * Math.sin(x * 6.3 + 2 + z) +
      0.13 * fbm(x * 0.8 + 3, y * 0.8, z * 0.8, 2),
    flank = -0.64 * x + 0.77 * y + wander + 0.08 * Math.tanh(z * 3),
    along = 0.77 * x + 0.64 * y,
    ring =
      0.75 +
      0.85 * ((x - 0.2) * 0.62 - (y - 1.34) * 0.4 + (a - 0.9) * 0.45) +
      0.05 * fbm(x * 1.3, y * 1.3, z * 1.3 + 7, 2),
    around = Math.atan2(a - 1.3, x - 0.6 + (y - 1.2) * 0.7) * 0.55,
    girth = 0.36 + 0.5 * clamp((2.75 - y) / 0.75, 0, 1) ** 1.3,
    neck = 1.22 - (0.36 * (x - 1.06 - 0.05 * Math.sin(y * 5))) / girth + 0.07 * Math.sin(z * 6 + y * 2),
    wA = isArm + isFist,
    wN = smooth01(2.1, 2.7, y) * smooth01(-0.1, 0.55, x) * (1 - wA) * 1.4,
    wL = smooth01(0.62, 0.2, q) * (1 - wA) * 1.7,
    wF = Math.max(0.02, 1 - wA) * (1 - 0.75 * Math.min(1, wN)),
    sum = wA + wN + wL + wF,
    // over the upper lip runs the ochre one; down the cheeks it is lost in the plum
    lipf = 1.14 + (q - 0.15) * 1.0 - 0.55 * smooth01(0.1, 0.3, Math.min(r, 1 - r));
  o.band = (0.5 * (flank * wF + ring * wA + neck * wN + lipf * wL)) / sum;
  // the colours do not follow the rolls on to the arms: in the fold at the shoulder the count jumps, and they would tear
  o.hue = (0.5 * (flank * wF + neck * wN + lipf * wL)) / (sum - wA);
  o.along = (along * wF + around * wA + y * wN + r * 5 * wL) / sum;
  o.lip = smooth01(0.27, 0.17, q);
  // where rolls meet bands there is a fold, not a crush of lines
  const meet = 4 * (wA / sum) * (1 - wA / sum),
    fold = 4 * (wL / sum) * (1 - wL / sum);
  o.strata =
    (1 - belly) * (1 - isFist) * (1 - maw) * (1 - isNub) * (1 - 0.9 * smooth01(0.3, 0.9, meet)) * (1 - 0.35 * fold);
  // how far the colours go by the bands. On the arms they are patches
  o.tone = (1 - belly) * (1 - isFist) * (1 - maw) * (1 - isNub) * clamp(1 - wA * 1.4, 0, 1);
  // a crease runs round behind the lips, and a soft roll behind that
  o.pout =
    (wL / 1.7) *
    (1 - maw) *
    (-0.075 * Math.exp(-(((q - 0.27) / 0.05) ** 2)) + 0.035 * Math.exp(-(((q - 0.42) / 0.09) ** 2)));
  o.rose = Math.max(isFist, isNub, 0.55 * o.lip * (1 - maw));
  o.belly = belly;
  o.maw = maw;
  let moss = 0;
  for (const [mx, my, mz, mr] of MOSS) moss = Math.max(moss, 1 - Math.hypot(x - mx, y - my, (z - mz) * 0.8) / mr);
  o.moss = clamp(moss * 1.6, 0, 1) * (1 - maw) * (1 - o.lip);
  // ---- its bones
  const W = o.W.fill(0),
    i = side > 0 ? 0 : 1,
    mid = LOW + 0.04 * (x - 0.7),
    front = smooth01(0.5, 1.05, x),
    free = 1 - isFist - isArm;
  W[bone.fist0 + i] = isFist;
  W[bone.arm0 + i] = isArm;
  W[bone.nub0 + i] = isNub * 1.5;
  W[bone.tail] = smooth01(-1.5, -2.0, x) * 2 * free;
  W[bone.jaw] = free * front * smooth01(mid + 0.07, mid - 0.13, y) * smooth01(0.6, 1.05, y) * 3;
  W[bone.snout] = free * smooth01(0.75, 1.25, x) * smooth01(mid - 0.07, mid + 0.13, y) * (1 - isNeck) * 2;
  W[bone.neck] = smooth01(2.3, 2.85, y) * smooth01(0.0, 0.5, x) * 3;
  W[bone.belly] = belly * 1.2 * smooth01(1.05, 0.8, y);
  const c = smooth01(-0.8, 0.45, x + 0.25 * (y - 1.2));
  W[bone.chest] = Math.max(0.001, free) * c;
  W[bone.hips] = Math.max(0.001, free) * (1 - c);
}

let made = null;
/** The whole body, made once however many places it is seen in: { skin, shade, teeth, ms: how long it took }. */
export function sculpt() {
  if (made) return made;
  const t0 = performance.now(),
    [P, I] = net(0.071, [-2.55, -0.12, -2.5], [2.4, 3.6, 2.5]),
    N = P.length / 3,
    flow = new Float32Array(N * 4),
    hue = new Float32Array(N),
    /** which way is out, and how much of a roll there is */ out3 = new Float32Array(N * 3),
    swell = new Float32Array(N),
    mask = new Float32Array(N * 4),
    more = new Float32Array(N * 4),
    sI = new Uint8Array(N * 4),
    sW = new Float32Array(N * 4),
    n = [0, 0, 0, 0],
    o: any = { W: new Float32Array(BONES.length) };
  for (let i = 0; i < N; i++) {
    let x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2];
    for (let k = 0; k < 2; k++) {
      out(x, y, z, n);
      const d = clamp(n[3], -0.03, 0.03);
      x -= n[0] * d;
      y -= n[1] * d;
      z -= n[2] * d;
    }
    // ---- shadow: how much room there is in front of it
    let shut = 0;
    for (const [far, k] of [
      [0.07, 2.4],
      [0.18, 1.5],
      [0.4, 0.75],
      [0.75, 0.35],
    ])
      shut += Math.max(0, far - skin(x + n[0] * far, y + n[1] * far, z + n[2] * far)) * k;
    told(x, y, z, n, o);
    // where the arms hang once they are in, it is dark
    const a = Math.abs(z),
      under =
        (1 - Math.min(1, o.W[bone.arm0] + o.W[bone.arm1] + o.W[bone.fist0] + o.W[bone.fist1])) *
        smooth01(
          0.34,
          -0.12,
          Math.min(
            cone(x, y, a, 0.5, 1.0, 1.05, 1.1, 0.72, 1.64 - SPREAD, 0.5, 0.5),
            ell(x - 1.25, y - 0.48, a - 1.66 + SPREAD, 0.66, 0.5, 0.62),
          ),
        );
    // ---- thumbs have been over all of it
    const inside = 1 - o.maw,
      seam = creaseAt(o.band),
      sag = 0.014 * o.belly * Math.sin(y * 21 + 2.5 * noise(x * 2, y, z * 2)),
      thumbs = 0.05 * fbm(x * 1.7 + 5, y * 1.7, z * 1.7, 3) + 0.018 * fbm(x * 5, y * 5 + 3, z * 5, 2),
      crumbs = o.moss > 0.05 ? 0.075 * o.moss * (0.75 + 0.8 * noise(x * 9, y * 9, z * 9)) : 0,
      h = (o.pout + sag) * inside + thumbs + crumbs;
    out3.set([n[0], n[1], n[2]], i * 3);
    swell[i] = o.strata * inside * (1 - 0.8 * o.lip);
    P[i * 3] = x + n[0] * h;
    P[i * 3 + 1] = Math.max(-0.02, y + n[1] * h);
    P[i * 3 + 2] = z + n[2] * h;
    flow.set([o.band, o.along, o.strata, o.tone], i * 4);
    hue[i] = o.hue;
    mask.set([o.rose, o.belly, o.moss, o.maw], i * 4);
    more.set([clamp(1 - shut, 0.06, 1) * (1 - 0.72 * under), o.lip, 0, 1 - seam], i * 4);
    bones(o.W, sI, sW, i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  // each point asks its neighbours where in the bands it is, or their edges run in zigzags from close by
  for (let pass = 0; pass < 7; pass++) {
    const sum = new Float32Array(N),
      tones = new Float32Array(N),
      hues = new Float32Array(N),
      many = new Float32Array(N);
    for (let t = 0; t < I.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = I[t + k],
          b = I[t + ((k + 1) % 3)];
        sum[a] += flow[b * 4];
        tones[a] += flow[b * 4 + 3];
        hues[a] += hue[b];
        many[a]++;
      }
    for (let i = 0; i < N; i++) {
      if (!many[i]) continue;
      flow[i * 4] += (sum[i] / many[i] - flow[i * 4]) * 0.6;
      flow[i * 4 + 3] += (tones[i] / many[i] - flow[i * 4 + 3]) * 0.6;
      hue[i] += (hues[i] / many[i] - hue[i]) * 0.6;
    }
  }
  // ---- the bands are rolls of clay laid side by side: each swells between its seams. Where they are crowded finer than the points lie, there would be a zip instead
  const steep = new Float32Array(N);
  for (let t = 0; t < I.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = I[t + k];
      steep[a] = Math.max(steep[a], Math.abs(flow[a * 4] - flow[I[t + ((k + 1) % 3)] * 4]));
    }
  let lift = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const seam = creaseAt(flow[i * 4]);
    lift[i] =
      swell[i] *
      smooth01(0.065, 0.03, steep[i]) *
      (0.13 * (seam * seam * (3 - 2 * seam) - 0.5) + 0.008 * Math.sin(flow[i * 4] * 60));
    more[i * 4 + 3] = 1 - seam;
  }
  lift = evened(evened(lift, I), I);
  for (let i = 0; i < N; i++) {
    const h = lift[i];
    for (let c = 0; c < 3; c++) P[i * 3 + c] += out3[i * 3 + c] * h;
    P[i * 3 + 1] = Math.max(-0.02, P[i * 3 + 1]);
  }
  g.setAttribute('flow', new BufferAttribute(flow, 4));
  g.setAttribute('hue', new BufferAttribute(hue, 1));
  g.setAttribute('mask', new BufferAttribute(mask, 4));
  g.setAttribute('more', new BufferAttribute(more, 4));
  g.setAttribute('skinIndex', new BufferAttribute(sI, 4));
  g.setAttribute('skinWeight', new BufferAttribute(sW, 4));
  g.setIndex(I);
  g.computeVertexNormals();
  const whole = mergeGeometries([g, ...growths(g), cheeks()]);
  if (painted('body')) whole.setAttribute('seen', new BufferAttribute(seen(whole), 4));
  made = {
    spit: spit(),
    skin: whole,
    shade: rough(o),
    teeth: teeth(),
    ms: performance.now() - t0,
  };
  return made;
}
/** Half of what each point has, and half of what its neighbours have. */
function evened(v: Float32Array, I: number[]) {
  const sum = new Float32Array(v.length),
    many = new Float32Array(v.length);
  for (let t = 0; t < I.length; t += 3)
    for (let k = 0; k < 3; k++) {
      sum[I[t + k]] += v[I[t + ((k + 1) % 3)]];
      many[I[t + k]]++;
    }
  return v.map((x, i) => (many[i] ? 0.5 * x + (0.5 * sum[i]) / many[i] : x));
}
/** The same body out of far fewer points: only its shadow is thrown by this one. */
function rough(o) {
  const [P, I] = net(0.22, [-2.6, -0.12, -2.5], [2.4, 3.6, 2.5]),
    N = P.length / 3,
    sI = new Uint8Array(N * 4),
    sW = new Float32Array(N * 4),
    n = [0, 0, 0, 0],
    g = new BufferGeometry();
  for (let i = 0; i < N; i++) {
    told(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], n, o);
    bones(o.W, sI, sW, i);
  }
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('skinIndex', new BufferAttribute(sI, 4));
  g.setAttribute('skinWeight', new BufferAttribute(sW, 4));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** The inside of its cheeks: a dark sheet from lip to lip all round, seen only from within. Its mouth goes so far round its face that one would look in on this side and out into the sky on the other. */
function cheeks() {
  const K = 24,
    R = 5,
    N = (K + 1) * (R + 1),
    P = new Float32Array(N * 3),
    flow = new Float32Array(N * 4),
    mask = new Float32Array(N * 4),
    more = new Float32Array(N * 4),
    sI = new Uint8Array(N * 4),
    sW = new Float32Array(N * 4),
    I = [],
    g = new BufferGeometry();
  for (let i = 0; i <= K; i++) {
    // the first and the last column lie behind the corners
    const a = (clamp((i - 1) / (K - 2), 0, 1) - 0.5) * Math.PI,
      on = i === 0 || i === K,
      hi = mouth(a),
      lo = mouth(Math.PI - a);
    for (let j = 0; j <= R; j++) {
      const t = j / R,
        k = i * (R + 1) + j,
        p = [0, 1, 2].map((c) => hi[c] + (lo[c] - hi[c]) * t);
      // along the middle of the lips, and a little into both
      P.set(
        [
          p[0] + (on ? -0.65 : 0.02),
          p[1] + (on ? 1.1 : 0.2 + 0.3 * Math.sin(a) ** 4) * (0.5 - t),
          p[2] * (on ? 0.86 : 1.01),
        ],
        k * 3,
      );
      mask[k * 4 + 3] = 1;
      more[k * 4] = 0.2;
      sI.set([bone.snout, bone.jaw, 0, 0], k * 4);
      sW.set([1 - t, t, 0, 0], k * 4);
      if (i < K && j < R) I.push(k, k + 1, k + R + 1, k + 1, k + R + 2, k + R + 1);
    }
  }
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('flow', new BufferAttribute(flow, 4));
  g.setAttribute('hue', new BufferAttribute(new Float32Array(N), 1));
  g.setAttribute('mask', new BufferAttribute(mask, 4));
  g.setAttribute('more', new BufferAttribute(more, 4));
  g.setAttribute('skinIndex', new BufferAttribute(sI, 4));
  g.setAttribute('skinWeight', new BufferAttribute(sW, 4));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** The four bones that count most. */
function bones(W, sI, sW, i) {
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    let b = 0;
    for (let j = 1; j < W.length; j++) if (W[j] > W[b]) b = j;
    sI[i * 4 + k] = b;
    sW[i * 4 + k] = W[b];
    sum += W[b];
    W[b] = -1;
  }
  for (let k = 0; k < 4; k++) sW[i * 4 + k] = Math.max(0, sW[i * 4 + k]) / sum;
}

/** Coral knobs, warts, crumbs of moss: small lumps that belong to the skin and move with the nearest bit of it. */
function growths(g: BufferGeometry) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    list = [],
    d = dice(12),
    near = (x, y, z) => {
      let b = 0,
        e = 1e9;
      for (let i = 0; i < P.count; i++) {
        const q = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2;
        if (q < e) {
          e = q;
          b = i;
        }
      }
      return b;
    },
    /** at vertex i: a lump r wide, h out of the skin */ put = (i, r, h, flat, mask, more, detail) => {
      const s = mergeVertices(
          detail
            ? new SphereGeometry(1, detail, Math.round(detail * 0.7)).deleteAttribute('uv')
            : new IcosahedronGeometry(1, 0).deleteAttribute('uv'),
        ),
        n = s.attributes.position.count,
        q = new Vector3(N.getX(i), N.getY(i), N.getZ(i)),
        p = s.attributes.position,
        v = new Vector3(),
        k = d() * 9;
      s.deleteAttribute('normal');
      for (let j = 0; j < n; j++) {
        v.fromBufferAttribute(p, j).multiplyScalar(
          r * (1 + 0.16 * noise(p.getX(j) * 2 + k, p.getY(j) * 2, p.getZ(j) * 2)),
        );
        v.addScaledVector(q, -v.dot(q) * flat);
        p.setXYZ(j, P.getX(i) + q.x * h + v.x, P.getY(i) + q.y * h + v.y, P.getZ(i) + q.z * h + v.z);
      }
      const all = (name, size, Type = Float32Array) => {
        const a = new Type(n * size),
          from = g.attributes[name];
        for (let j = 0; j < n; j++) for (let c = 0; c < size; c++) a[j * size + c] = from.array[i * size + c];
        s.setAttribute(name, new BufferAttribute(a, size));
        return a;
      };
      all('hue', 1);
      const f = all('flow', 4),
        m = all('mask', 4),
        o = all('more', 4);
      all('skinIndex', 4, Uint8Array);
      all('skinWeight', 4);
      for (let j = 0; j < n; j++) {
        f[j * 4 + 2] = f[j * 4 + 3] = 0;
        m.set(mask, j * 4);
        const up =
          ((p.getX(j) - P.getX(i)) * q.x + (p.getY(j) - P.getY(i)) * q.y + (p.getZ(j) - P.getZ(i)) * q.z) / (h + r);
        o.set([(0.35 + 0.65 * clamp(up, 0, 1)) * more[0], more[1], more[2], more[3]], j * 4);
      }
      s.computeVertexNormals();
      list.push(s);
    };
  for (const [x, y, z, r] of CORAL) {
    const i = near(x, y, z * 1.3);
    put(i, r * 0.42, r * 0.5, -1.2, [0, 0, 0, 0], [0.7, 0, 0.6, 0], 9);
    put(i, r, r * 1.75, 0.2, [0, 0, 0, 0], [1, 0, 1, 0], 20);
  }
  for (const [x, y, z, r] of WARTS) put(near(x, y, z * 1.3), r, 0.0, 0.45, [0.6, 0, 0, 0], [1, 0, 0, 0], 20);
  return list;
}

/** Blunt, five of them, no two alike, with gaps, and all in the lower jaw: [how far round the mouth (0.5 is the middle below), wide, high, lean, set in]. */
const TEETH = [
  [0.355, 0.42, 0.42, 0.04, 0.17],
  [0.42, 0.17, 0.16, -0.05, 0.16],
  [0.49, 0.32, 0.44, 0.05, 0.17],
  [0.565, 0.16, 0.2, 0.0, 0.16],
  [0.635, 0.25, 0.56, -0.08, 0.17],
];
function teeth() {
  const list = TEETH.map(([r, w, h, lean, inn], k) => {
    const a = r * Math.PI * 2,
      [x, y, z] = mouth(a),
      [x1, , z1] = mouth(a + 0.05),
      face = Math.atan2(-(z1 - z), x1 - x) * 1,
      b = mergeVertices(new BoxGeometry(1, 1, 1, 5, 5, 4).deleteAttribute('uv').deleteAttribute('normal')),
      p = b.attributes.position,
      n = p.count,
      c = Math.cos(face),
      s = Math.sin(face),
      len = Math.hypot(x - 0.9, z) || 1,
      cx = x - ((x - 0.9) / len) * inn,
      cz = z - (z / len) * inn;
    const ao = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let u = p.getX(i) * 2,
        v = p.getY(i) * 2,
        t = p.getZ(i) * 2;
      // a box that has been rolled between the fingers: round edges, narrower at the top
      const l = (Math.abs(u) ** 5 + Math.abs(v) ** 5 + Math.abs(t) ** 5) ** 0.2 || 1;
      u /= l;
      v /= l;
      t /= l;
      const top = (v + 1) / 2,
        thin = 1 - 0.24 * top,
        q = 1 + 0.09 * noise(u * 1.3 + k * 5, v * 1.3, t * 1.3);
      u = u * w * 0.5 * thin * q + lean * top * h;
      t = t * w * 0.42 * thin * q;
      const up = top * (h * 0.85 + 0.2) - 0.1;
      ao[i] = 0.35 + 0.65 * Math.min(1, top * 1.7);
      p.setXYZ(i, cx + u * c + t * s, y + up, cz - u * s + t * c);
    }
    b.computeVertexNormals();
    const sI = new Uint8Array(n * 4),
      sW = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      sI[i * 4] = bone.jaw;
      sW[i * 4] = 1;
    }
    b.setAttribute('ao', new BufferAttribute(ao, 1));
    b.setAttribute('skinIndex', new BufferAttribute(sI, 4));
    b.setAttribute('skinWeight', new BufferAttribute(sW, 4));
    return b;
  });
  return mergeGeometries(list);
}

/** Strings of spit that hang from the upper lip: [how far round the mouth, how long, how thick]. */
function spit() {
  return mergeGeometries(
    [
      [0.02, 0.44, 0.046],
      [0.07, 0.17, 0.042],
      [0.15, 0.32, 0.056],
      [0.94, 0.2, 0.042],
      [0.88, 0.4, 0.05],
      [0.84, 0.18, 0.042],
    ].map(([r, long, fat]) => {
      const [x, y, z] = mouth(r * Math.PI * 2),
        len = Math.hypot(x - 0.9, z) || 1,
        b = mergeVertices(new CylinderGeometry(1, 1, 2, 10, 26).deleteAttribute('uv').deleteAttribute('normal')),
        p = b.attributes.position,
        n = p.count;
      for (let i = 0; i < n; i++) {
        // a drop at the lower end, a thread above it, wide again where it lets go of the lip
        const t = (1 - p.getY(i)) / 2,
          k =
            fat *
            (0.45 + 1.4 * Math.exp(-(((t - 0.86) / 0.12) ** 2)) + 1.1 * Math.exp(-((t / 0.16) ** 2))) *
            Math.sqrt(1 - (2 * t - 1) ** 2 * 0.998),
          l = Math.hypot(p.getX(i), p.getZ(i)) || 1;
        p.setXYZ(
          i,
          x - ((x - 0.9) / len) * 0.06 + (p.getX(i) / l) * k,
          y - 0.12 - t * long,
          z - (z / len) * 0.06 + (p.getZ(i) / l) * k,
        );
      }
      b.computeVertexNormals();
      const sI = new Uint8Array(n * 4),
        sW = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        sI[i * 4] = bone.snout;
        sW[i * 4] = 1;
      }
      b.setAttribute('skinIndex', new BufferAttribute(sI, 4));
      b.setAttribute('skinWeight', new BufferAttribute(sW, 4));
      return b;
    }),
  );
}
