/** The top of the sleeper: its brow in folds, its three closed eyes behind, the hump, the hole at the end, crumbs, lanterns, a moon, far ridges and clouds. After level/a4/crown-2.jpg, in the stone and the night of L10. */
// @ts-nocheck
import { BufferAttribute, RingGeometry } from 'three/webgpu';
import { boulder, dice, join, noise, slab, strand } from '../../sculpt';
import { eye, weather } from '../climb/giant';
import { stone } from '../canyon/shapes';
import { wave } from '../rope/land';
import * as level from './level';

/** L10's sky, some hours later and higher up: the warm light is only left low down. */
export const MOON_NIGHT = {
  up: 0.14,
  grid: [
    '141b38 121934 101630 0e142c 0d1329 0c1126 0b1023',
    '1a2140 18203d 151d39 131a34 111830 0f152c 0e1429',
    '242a4a 212846 1d2542 1a213c 171e37 141b33 131930',
    '353656 2f3352 2a2f4d 252b48 202743 1c233d 1a2039',
    '4f4863 453f5e 3b3a58 33354f 2c304d 262c48 232843',
    '6f5a69 60506a 504862 443f5a 3a3a56 323550 2d314b',
    '86686a 755d69 63516a 544962 47415c 3d3b56 363750',
    '3a3b58 383a57 353855 323553 2f3350 2c304d 2a2e4a',
  ],
  lit: '#7a6a80',
  shade: '#232a48',
  warm: '#a98fa0',
  sun: [0.35, 0.72, 0.03],
  sunColor: '#aab6d0',
};
/** The moon, close up here: a ball of pale clay with thumb prints and a soft luminous halo melting into the midnight sky. */
export function moon(r) {
  const d = dice(5),
    dents = Array.from({ length: 26 }, () => {
      const a = d() * 6.283,
        q = Math.sqrt(d()) * 0.95;
      return [Math.cos(a) * q, Math.sin(a) * q, 0.07 + 0.2 * d() ** 2];
    }),
    g = boulder([r, r, r * 0.6], { seed: 3, rough: 0.012, scale: 0.6, detail: 64 }),
    skyR = 0.008,
    skyG = 0.013,
    skyB = 0.043;
  const disc = clean(
    tone(g, (x, y) => {
      const X = x / r,
        Y = y / r,
        rr = Math.hypot(X, Y);
      let s = 0.8 + 0.1 * noise(X * 2.2, Y * 2.2, 3) + 0.05 * noise(X * 9, Y * 9, 1);
      for (const [cx, cy, q] of dents) {
        const u = (X - cx) / q,
          v = (Y - cy) / q,
          l = Math.hypot(u, v);
        if (l < 1.25)
          s +=
            (l < 1 ? -0.13 + 0.16 * (v * 0.7 - u * 0.4) * -l : 0.1 * (v * 0.6 - u * 0.4)) * Math.min(1, (1.25 - l) * 4);
      }
      s *= 0.5 + 0.55 * Math.min(1, Math.max(0, 0.75 - 0.42 * X + 0.42 * Y));
      // soften the outer limb so the moon melts gently into its luminous halo
      const limb = Math.max(0, Math.min(1, (rr - 0.82) / 0.19)),
        f = limb * limb * (3 - 2 * limb),
        mr = s * 0.62,
        mg = s * 0.55,
        mb = s * 0.47;
      return [mr + (0.24 - mr) * f * 0.65, mg + (0.25 - mg) * f * 0.65, mb + (0.34 - mb) * f * 0.65];
    }),
  );
  // soft concentric moonlight halo fading seamlessly into the midnight sky (+0 draws)
  const halo = new RingGeometry(r * 0.92, r * 1.68, 64, 8);
  halo.translate(0, 0, -0.35);
  const haloMesh = clean(
    tone(halo, (x, y) => {
      const t = Math.max(0, Math.min(1, (Math.hypot(x, y) - r * 0.92) / (r * 0.76))),
        glow = (1 - t) * (1 - t) * (1 - t * 0.4);
      return [skyR + 0.18 * glow, skyG + 0.19 * glow, skyB + 0.25 * glow];
    }),
  );
  return join([disc, haloMesh]);
}
/** Its three closed eyes, pushed deeper behind the brow so they read as colossal and distant: [x, y, how big, tilt of the lid, z]. */
export const LIDS = [
  [-7.8, 1.7, 2.85, -0.2, -11.5],
  [6.1, 3.3, 3.85, 0.04, -14.8],
  [19.2, 1.9, 2.95, 0.22, -11.8],
];
/** Cool indigo-blue night-haze recession over vertex colours so the colossal shut eyes sit behind the foreground brow. */
const nightHaze = (g) => {
  const C = g.attributes.color;
  if (!C) return g;
  for (let i = 0; i < C.count; i++) {
    const r = C.getX(i),
      gr = C.getY(i),
      b = C.getZ(i);
    C.setXYZ(i, r * 0.46 + 0.14, gr * 0.5 + 0.18, b * 0.62 + 0.3);
  }
  return g;
};
export const lids = () =>
  LIDS.map(([x, y, r, tilt]) => {
    const stalk = strand(
      [
        [0, -r - 3.4, -0.6],
        [0, -r * 0.9, -0.3],
        [0, -r * 0.4, 0],
      ],
      (t) => r * (0.72 - 0.16 * t) + 0.09 * Math.sin(t * 20),
      { sides: 24, step: 0.24, bark: 0.02, seed: 2 },
    );
    return join([
      nightHaze(clean(eye([0, 0, r, tilt, 0], 56))),
      nightHaze(clean(tone(stalk, (X, Y, Z, ny) => weather(X + x, Y, Z, ny, 0.8)))),
    ]);
  });
/** Lanterns that have grown up here: [x, y, z, how high, seed] */
export const GROW = [
  [-8.2, 0, -1.7, 1.5, 4],
  [-3.4, 0, -2.6, 1.0, 2],
  [6.3, 0, -3.1, 0.9, 7],
  [15.4, 0, -2.9, 1.3, 1],
  [20.4, 0, -1.5, 1.0, 5],
  [-10.6, 0, 1.0, 0.8, 3],
];

/** Give a geometry vertex colours from (x, y, z, ny) -> [r, g, b] or grey scalar. */
export function tone(g, fn) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const q = fn(P.getX(i), P.getY(i), P.getZ(i), N ? N.getY(i) : 0),
      [r, gr, b] = Array.isArray(q) ? q : [q, q, q];
    c[i * 3] = r;
    c[i * 3 + 1] = gr;
    c[i * 3 + 2] = b;
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

/** Strip extra attributes and ensure an index buffer so join() never fails on mismatched geometries. */
export const clean = (g) => {
  for (const k of Object.keys(g.attributes))
    if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
};

/** The top of its head: worn flat where one walks, a shallow hollow under the stone, and in front the brow in deep folds. */
export function ground() {
  const FOLDS = [
      [-1.25, 0.34],
      [-2.75, 0.42],
      [-4.4, 0.5],
    ],
    fold = (x, y) =>
      Math.max(
        ...FOLDS.map(([m, w], i) => {
          const q = (y - m - 0.3 * Math.sin(x * 0.33 + i * 1.7) - 0.12 * Math.sin(x * 0.9 + i)) / w;
          return Math.exp(-q * q);
        }),
      );
  const g = slab({
    edge: [
      [-24, 0],
      [32, 0],
      [35, -2.2],
      [32, -7.2],
      [-22, -7.2],
      [-26, -2.2],
    ],
    sharp: true,
    front: 1.65,
    back: -5.2,
    round: 0.36,
    cell: 0.24,
    dents: 0.08,
    dent: 0.85,
    heave: 0.14,
    wave: 3.4,
    seed: 17,
    carve: (x, y, z) => {
      // shallow impact hollow on the top under the hanging stone
      if (y > -0.18 && Math.abs(z) < 1.2) {
        const d = Math.hypot((x - level.STONE.u) / 1.75, (z + 0.1) / 1.15);
        if (d < 1) return -0.11 * (1 - d * d) * (1 - d * d);
      }
      if (z > 0.7 && y < -0.3) return -0.42 * fold(x, y) + 0.12;
      return 0;
    },
  });
  return clean(
    tone(g, (x, y, z, ny) => {
      const k = z > 0.7 && y < -0.3 ? 1 - 0.6 * fold(x, y) : 1;
      // trodden pale on top
      return weather(x, y, z, Math.min(ny, 0.5), k).map((v) => v * (ny > 0.7 ? 1.12 : 0.92));
    }),
  );
}

/** The hump beside the stone: a swelling in its brow, three thick folds of hide pushed up over each other, worn flat where one stands. */
export function hump() {
  const { u0, u1, top } = level.HUMP,
    lines = [
      [0.98, 0.13],
      [0.46, 0.16],
      [0.02, 0.14],
    ],
    // how deep between two folds
    seam = (x, y, z) =>
      Math.max(
        ...lines.map(([m, w], i) => {
          const q = (y - m - 0.09 * Math.sin(x * 1.5 + i * 2.1 + z) - 0.05 * Math.sin(x * 3.7 + i)) / w;
          return Math.exp(-q * q);
        }),
      );
  const g = slab({
    edge: [
      [u0 - 0.95, -0.5],
      [u0 - 0.62, 0.12],
      [u0 - 0.3, 0.5],
      [u0 - 0.2, 0.95],
      [u0 - 0.04, 1.34],
      [u0 + 0.2, top],
      [(u0 + u1) / 2, top],
      [u1 - 0.2, top],
      [u1 + 0.05, 1.32],
      [u1 + 0.16, 0.95],
      [u1 + 0.36, 0.5],
      [u1 + 0.6, 0.1],
      [u1 + 0.95, -0.5],
    ],
    front: 1.12,
    back: -1.35,
    round: 0.46,
    cell: 0.1,
    dents: 0.05,
    dent: 0.6,
    heave: 0.08,
    wave: 1.7,
    seed: 29,
    carve: (x, y, z) => (y < top - 0.2 ? -0.2 * seam(x, y, z) + 0.05 : 0),
  });
  return clean(
    tone(g, (x, y, z, ny) => {
      const deep = y < top - 0.2 ? 1 - 0.6 * seam(x, y, z) : 1;
      return weather(x, y, z, Math.min(ny, 0.5), deep).map((v) => v * (ny > 0.72 ? 1.16 : 0.94));
    }),
  );
}

/** Arched moon-chalk clay cave mouth behind the fold gate (u = 22.2). */
export function mouthArch() {
  const pts = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [22.2 + Math.cos(a) * 1.85, Math.sin(a) * 2.25 - 0.1, -2.05];
  });
  const g = strand(pts, (t) => 0.42 + 0.05 * Math.sin(t * Math.PI * 5), {
    sides: 14,
    step: 0.15,
    bark: 0.06,
    seed: 11,
  });
  return clean(tone(g, (x, y, z, ny) => 0.9 + 0.12 * ny + 0.06 * noise(x * 2, y * 2, z * 2)));
}

/** Tiny sculpted moon-chalk pebbles and crumbs scattered along the sleeper's back. */
export function pebbles() {
  const d = dice(73),
    out = [];
  for (let i = 0; i < 65; i++) {
    const back = i % 3 === 0,
      r = back ? 0.05 + 0.1 * d() ** 2 : 0.018 + 0.036 * d() ** 2,
      s = stone(r, i + 11, r > 0.07 ? 8 : 5),
      x = -10 + d() * 32,
      z = back ? -1.4 - d() * 1.8 : i % 2 ? 0.55 + 0.5 * d() : -0.85 + d() * 1.1;
    // keep clear of the hump interior
    if (x > level.HUMP.u0 - 0.2 && x < level.HUMP.u1 + 0.2 && Math.abs(z) < 1.1) continue;
    s.translate(x, r * 0.34, z);
    out.push(clean(tone(s, () => 0.92 + 0.15 * d())));
  }
  return join(out);
}

/** Distant dark-indigo night ridges far below the sleeper's crown. */
export const farHills = () =>
  wave(-52, { seed: 11, size: 3.2, out: 8, cols: 72, rows: 14 }, [
    [-96, -12],
    [-54, -4],
    [-22, -9],
    [6, -3],
    [34, -8],
    [64, -2],
    [110, -9],
  ]);

/** Soft sculpted clay night clouds hovering behind the arena, as in crown-2.jpg. */
export function clouds() {
  const parts = [];
  for (const [x, y, z, s, seed] of [
    [-30, 9.5, -48, 3.8, 1],
    [12, 20.5, -54, 4.4, 5],
    [32, 12.5, -48, 3.4, 9],
  ]) {
    for (let i = 0; i < 3; i++) {
      const b = boulder([s * (i === 1 ? 1.15 : 0.85), s * (i === 1 ? 0.44 : 0.34), s * 0.48], {
        seed: seed + i * 3,
        rough: 0.08,
        scale: 0.5,
        detail: 14,
      });
      b.translate(x + (i - 1) * s * 0.95, y + (i === 1 ? s * 0.22 : 0), z);
      parts.push(b);
    }
  }
  return join(parts);
}
