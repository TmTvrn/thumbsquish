/** One foot of the big ones, after L9b but like no animal's: a leg of knotted, wrapped clay on a broad soft pad, lopsided, with three stones for toes. Its sole is caked with what it has trodden on.
 * The sole is at y 0, the middle over (0, 0); 1.5 is half its width. */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { boulder, fbm, join, noise } from '../../sculpt';
import { skin, tone } from '../canyon/shapes';
import { facing, rgb } from '../../materials/living';
import { matter, relief } from '../../materials/matter';
import { softNoise } from '../../materials/noise';
const { abs, float, mix, normalWorld, positionLocal, pow, smoothstep } = TSL as any;
const { sin, cos, PI, exp, max, min, floor } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** From the middle of the sole outward and up: [how wide, how high, which clay]. Each wrap hangs over the one below. */
const PAD = [
  [0.001, 0.05, 0],
  [0.8, 0.03, 0],
  [1.32, 0.0, 0],
  [1.5, 0.05, 0],
  [1.52, 0.14, 0.4],
  [1.6, 0.22, 1],
  [1.62, 0.4, 1],
  [1.5, 0.62, 1],
  [1.34, 0.74, 1.4],
  [1.45, 0.67, 2],
  [1.5, 0.76, 2],
  [1.34, 1.05, 2],
  [1.08, 1.34, 2],
  [0.92, 1.46, 2.4],
  [1.03, 1.38, 3],
  [1.08, 1.48, 3],
  [0.92, 1.8, 3],
  [0.74, 2.12, 3],
  [0.66, 2.24, 3.4],
  [0.75, 2.16, 4],
  [0.78, 2.26, 4],
];
/** the middle of the leg at a height */
const mid = (y) => [
  0.42 * exp(-(((y - 3.4) / 1.5) ** 2)) -
    0.34 * exp(-(((y - 5.9) / 1.4) ** 2)) +
    0.16 * smooth(0, 1.6, y) +
    0.5 * smooth(7, 13, y),
  -0.62 * smooth(0.5, 3.2, y) - 0.7 * smooth(3, 13, y),
];
const wide = (y) =>
  0.6 + 0.34 * exp(-(((y - 3.45) / 0.62) ** 2)) + 0.36 * exp(-(((y - 6.0) / 0.75) ** 2)) + 0.3 * smooth(7, 13, y);
const CLAY = [
  [1.0, 0.62, 0.36], // the trodden crust
  [0.86, 0.5, 0.47],
  [1.05, 0.64, 0.56],
  [0.76, 0.42, 0.42],
  [0.98, 0.6, 0.53],
];
export function leg(seed: number, o: { cols?: number; tall?: number } = {}) {
  const N = o.cols ?? 38,
    tall = o.tall ?? 13,
    K = PAD.length - 1,
    padRows = Math.round(K * 1.4),
    up = Math.round((tall - 2.26) * 3.8),
    all = padRows + up;
  const g = skin(
    N,
    all,
    (u, t) => {
      const j = t * all,
        a = u * 2 * PI;
      let r, y, band;
      if (j <= padRows) {
        const k = (j / padRows) * K,
          i = min(K - 1, floor(k)),
          f = k - i,
          [A, B] = [PAD[i], PAD[i + 1]];
        r = A[0] + (B[0] - A[0]) * f;
        y = A[1] + (B[1] - A[1]) * f;
        band = A[2] + (B[2] - A[2]) * f;
        // the wraps hang in slow scallops, each its own
        const w = floor(band + 0.5);
        if (w > 1) y += (0.1 * sin(a * (2 + w) + seed * 2 + w) + 0.05 * sin(a * 7 + w * 3)) * (w > 3 ? 0.5 : 1);
        if (w === 0) r *= 1 + 0.05 * noise(cos(a) * 6, sin(a) * 6, seed + 3) * smooth(0.9, 1.5, r);
        r *= 1 + 0.09 * cos(a - 0.4) * smooth(0.6, 1.5, r); // fuller on one side
      } else {
        y = 2.26 + ((j - padRows) / up) * (tall - 2.26);
        // wound with a strip of clay: a step at every turn
        const q = (y * 1.25 + a / (2 * PI) + 0.12 * sin(a * 2 + y) + 8) % 1;
        r =
          wide(y) * (1 + 0.1 * (1 - q) ** 2) * (1 + 0.05 * sin(a * 2 + y * 0.7 + seed)) +
          0.12 * exp(-(((y - 2.26) / 0.4) ** 2));
        band = 4 + 0.95 * q + 10 * (floor(y * 1.25) % 3);
      }
      const [mx, mz] = mid(y),
        flat = 0.87 + 0.13 * smooth(1, 2.4, y);
      return [mx + cos(a) * r, y, mz + sin(a) * r * flat, band];
    },
    {
      shut: true,
      flip: true,
      push: (x, y, z, b) =>
        0.045 * fbm(x * 2.3, y * 2.3, z * 2.3 + seed) + (b < 0.5 && y < 0.1 ? 0.035 * noise(x * 5, z * 5, seed) : 0),
    },
  );
  return tone(g, (x, y, z, ny, b) => {
    const w = min(4, floor((b % 10) + 0.5)),
      n = 0.92 + 0.22 * fbm(x * 1.6, y * 1.6, z * 1.6),
      q = b % 10;
    let s = n;
    if (b < 5 && y < 2.4) s *= 1 - 0.55 * exp(-(((q % 1 < 0.2 || q % 1 > 0.6 ? 9 : (q % 1) - 0.4) / 0.12) ** 2)); // dark under each wrap
    if (y >= 2.4) s *= 0.72 + 0.38 * smooth(0, 0.3, q - 4) * (1 - 0.4 * smooth(0.75, 0.95, q - 4));
    const dirt = smooth(0.95, 0.1, y + 0.5 * fbm(x * 2, y * 2, z * 2 + 3)), // what has been thrown up over it
      c = CLAY[w],
      turn = b >= 10 && b < 20 ? [0.8, 0.68, 0.72] : b >= 20 ? [1.05, 1.02, 0.95] : [1, 1, 1];
    return c.map((v, i) => (v * turn[i] * (1 - 0.6 * dirt) + CLAY[0][i] * 0.6 * dirt) * s);
  });
}
/** Three stones for toes, no two alike, set into the pad. */
export function toes(seed: number, detail = 16) {
  return join(
    [
      [-1.1, 0.4, 0.68, 0.4, 0.36, 0.36],
      [-0.2, 0.45, 1.16, 0.55, 0.43, 0.44],
      [0.9, 0.38, 0.92, 0.46, 0.35, 0.38],
    ].map(([x, y, z, a, b, c], i) => {
      const g = boulder([a, b, c], { seed: seed + i * 3, rough: 0.09, scale: 1.1, detail });
      g.rotateZ(0.25 * sin(seed + i * 2));
      g.translate(x, y, z);
      return tone(g, (X, Y, Z) => {
        const n = fbm(X * 3.4, Y * 3.4, Z * 3.4),
          crack = 1 - 0.6 * exp(-((noise(X * 2.8 + seed, Y * 2.8, Z * 2.8) / 0.065) ** 2)),
          low = smooth(0.36, 0.04, Y),
          s = (0.94 + 0.24 * n) * crack * (1 - 0.36 * low);
        return [1.14 * s, 0.88 * s, 0.72 * s];
      });
    }),
  );
}
export const hide = () => {
  const m = matter({
    layer: 'brick',
    tint: '#85707f',
    size: 1.9,
    by: 'local',
    bump: 2.35,
    rough: 0.82,
    cavity: 0.9,
    contrast: 1.22,
    vertexColors: true,
  });
  // subtle warm low-sunlit rim along the left & lower leg edges to sell their colossal weight (L9b)
  const graze = pow(float(1).sub(facing()), 2.3),
    sunSide = smoothstep(0.15, 0.88, normalWorld.x.negate()),
    lower = smoothstep(0.0, 5.5, positionLocal.y).oneMinus().mul(0.55).add(0.45);
  m.emissiveNode = rgb('#d87842').mul(graze.mul(sunSide).mul(lower).mul(0.26));
  return m;
};
export const nail = () => {
  const m = matter({
    layer: 'ochre',
    tint: '#9c867c',
    size: 0.95,
    by: 'local',
    bump: 2.5,
    rough: 0.9,
    cavity: 0.94,
    contrast: 1.24,
    vertexColors: true,
  });
  // organic dry clay crack veins (low-frequency so they never alias at distance, matching L9b)
  const c1 = abs(softNoise(positionLocal.mul(2.8).add(1.7))),
    c2 = abs(softNoise(positionLocal.mul(5.4).add(5.3))),
    crack = smoothstep(0.0, 0.14, c1)
      .oneMinus()
      .mul(0.72)
      .add(smoothstep(0.0, 0.11, c2).oneMinus().mul(0.32))
      .clamp(0, 1),
    // warm red-dust grit caked along the lower half & hollows of each toe pad
    grit = softNoise(positionLocal.mul(3.4).add(3.1)).mul(0.5).add(0.5),
    dust = smoothstep(0.06, 0.52, positionLocal.y).oneMinus().mul(grit.mul(0.55).add(0.45)).clamp(0, 1);
  m.colorNode = mix(m.colorNode, rgb('#4d2b1e'), crack.mul(0.48));
  m.colorNode = mix(m.colorNode, rgb('#a85534'), dust.mul(0.48));
  m.normalNode = relief(crack.mul(-0.012), m.normalNode);
  // warm sunlit rim along the left sunlit edge of the pads
  const rim = pow(float(1).sub(facing()), 2.2).mul(smoothstep(0.1, 0.85, normalWorld.x.negate()));
  m.emissiveNode = rgb('#e2864a').mul(rim.mul(0.2));
  return m;
};
