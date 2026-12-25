/** The top of the sleeper: moon-chalk ground with craters and thumbprints, background brow mounds, the carved hump, exit cave mouth, crumbs, far ridges, and soft clay clouds. */
// @ts-nocheck
import { BufferAttribute } from 'three/webgpu';
import { boulder, dice, join, noise, slab, strand } from '../../sculpt';
import { stone } from '../canyon/shapes';
import { wave } from '../rope/land';
import * as level from './level';

/** Deep midnight-indigo sky matching crown-2.jpg, with cool silver moonlight. */
export const MOON_NIGHT = {
  up: 0.14,
  grid: [
    '0a132c 0b1530 0c1734 0d1836 0c1734 0b1530 0a132c',
    '0d1734 0e1a3a 101d40 111f44 101d40 0e1a3a 0d1734',
    '101c3d 121f43 142249 15244d 142249 121f43 101c3d',
    '132145 15244b 172852 192b56 172852 15244b 132145',
    '16264e 182a54 1b2e5b 1d3160 1b2e5b 182a54 16264e',
    '1a2b56 1c2f5d 1f3464 213769 1f3464 1c2f5d 1a2b56',
    '1d305c 203463 23396a 253c70 23396a 203463 1d305c',
    '19294e 1b2c54 1d305a 1f3360 1d305a 1b2c54 19294e',
  ],
  lit: '#4e6392',
  shade: '#141e3c',
  warm: '#8ea8df',
  sun: [0.35, 0.72, 0.08],
  sunColor: '#c4d6f8',
};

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
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
};

/** Moon-chalk cliff top: flat clean walkable top at y = 0, cratered & thumb-pressed front cliff face, and shallow impact dent under the stone. */
export function ground() {
  const craters = [
    [-7.5, -2.1, 0.52],
    [-2.4, -1.6, 0.42],
    [1.8, -2.5, 0.62],
    [5.6, -1.5, 0.48],
    [9.2, -2.8, 0.58],
    [13.4, -1.8, 0.46],
    [17.2, -2.4, 0.54],
    [21.6, -1.7, 0.44],
  ];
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
      // hand-pressed craters along the front cliff face
      if (z > 0.9 && y < -0.5) {
        let dip = 0;
        for (const [cx, cy, r] of craters) {
          const d = Math.hypot(x - cx, y - cy) / r;
          if (d < 1) dip -= 0.16 * (1 - d * d);
          else if (d < 1.28) dip += 0.035 * Math.sin(((d - 1) / 0.28) * Math.PI);
        }
        return dip;
      }
      return 0;
    },
  });
  return clean(
    tone(g, (x, y, z, ny) => {
      const n = noise(x * 0.65, y * 0.65, z * 0.65),
        top = ny > 0.72 ? 1.04 : 0.88 + 0.12 * n,
        dip = y < -0.5 && z > 0.9 ? 0.96 : 1;
      return [top * dip, top * dip * 0.99, top * dip * 0.97];
    }),
  );
}

/** The giant sleeper's pale moon-chalk back mounds curving softly behind the arena. */
export function mounds() {
  const parts = [];
  for (const [x, y, z, sx, sy, sz, seed] of [
    [-13.5, -1.6, -5.2, 8.2, 3.2, 3.1, 3],
    [4.2, -2.0, -7.2, 13.2, 3.8, 4.1, 6],
    [20.2, -1.5, -5.6, 9.2, 3.4, 3.3, 9],
    [33.5, -3.8, -4.4, 8.0, 4.0, 3.2, 4],
  ]) {
    const b = boulder([sx, sy, sz], { seed, rough: 0.075, scale: 0.42, detail: 22 });
    b.translate(x, y, z);
    parts.push(
      clean(
        tone(b, (px, py, pz, ny) => {
          const s = 0.82 + 0.2 * Math.max(0, ny) + 0.08 * noise(px * 0.5, py * 0.5, pz * 0.5);
          return [s * 0.96, s * 0.97, s];
        }),
      ),
    );
  }
  return join(parts);
}

/** The hump beside the stone: an organic moon-chalk sleeper-ridge with flared base roots, thumb-pressed hollows, and a clean pale trodden top. */
export function hump() {
  const { HUMP } = level,
    mid = (HUMP.u0 + HUMP.u1) / 2,
    top = HUMP.top;
  // organic curved ridge profile: flared roots gripping the sleeper's back, pinched shoulders, flat trodden top matching HUMP collision
  const main = slab({
    edge: [
      [HUMP.u0 - 0.34, -0.35],
      [HUMP.u0 - 0.16, 0.28],
      [HUMP.u0 - 0.04, 0.88],
      [HUMP.u0 + 0.04, top - 0.04],
      [HUMP.u0 + 0.32, top],
      [mid, top + 0.02],
      [HUMP.u1 - 0.32, top],
      [HUMP.u1 - 0.04, top - 0.04],
      [HUMP.u1 + 0.05, 0.86],
      [HUMP.u1 + 0.18, 0.26],
      [HUMP.u1 + 0.36, -0.35],
    ],
    sharp: false,
    front: 0.98,
    back: -1.04,
    round: 0.28,
    cell: 0.12,
    dents: 0.07,
    dent: 0.55,
    heave: 0.06,
    wave: 1.7,
    seed: 29,
    carve: (x, y, z) => {
      // subtle thumb-pressed crater on the front face + organic pinch near the waist
      let d = 0;
      if (z > 0.45) {
        const c1 = Math.hypot(x - (mid - 0.32), y - 0.72) / 0.44,
          c2 = Math.hypot(x - (mid + 0.55), y - 0.52) / 0.34;
        if (c1 < 1) d -= 0.11 * (1 - c1 * c1);
        if (c2 < 1) d -= 0.08 * (1 - c2 * c2);
      }
      return d;
    },
  });
  // two nestled clay root-nodules anchoring the ridge into the sleeper's back
  const rootL = boulder([0.52, 0.34, 0.56], { seed: 33, rough: 0.12, detail: 12 }).translate(HUMP.u0 - 0.18, 0.16, 0.56);
  const rootR = boulder([0.48, 0.3, 0.52], { seed: 47, rough: 0.12, detail: 12 }).translate(HUMP.u1 + 0.16, 0.14, 0.48);
  return join(
    [main, rootL, rootR].map((g) =>
      clean(
        tone(g, (x, y, z, ny) => {
          const base = y < 0.35 ? 0.84 + 0.16 * Math.max(0, y / 0.35) : 1,
            s = (ny > 0.74 ? 1.07 : 0.91) * base + 0.07 * noise(x * 1.5, y * 1.5, z * 1.5);
          return [s, s, s * 0.98];
        }),
      ),
    ),
  );
}

/** Arched moon-chalk clay cave mouth behind the fold gate (u = 22.2). */
export function mouthArch() {
  const pts = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [22.2 + Math.cos(a) * 1.85, Math.sin(a) * 2.25 - 0.1, -2.05];
  });
  const g = strand(pts, (t) => 0.42 + 0.05 * Math.sin(t * Math.PI * 5), { sides: 14, step: 0.15, bark: 0.06, seed: 11 });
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
    [-20, 14.5, -48, 3.8, 1],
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
