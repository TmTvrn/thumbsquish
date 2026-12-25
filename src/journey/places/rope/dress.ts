/** What grows and lies about at the rope lift: knobbly plants, moss, stones and crumbs. */
// @ts-nocheck
import { drifters, moss, sprouts } from '../../life';
import { dice, join, noise, spots } from '../../sculpt';
import { AT } from '../canyon/clay';
import { stone, tone } from '../canyon/shapes';
import * as level from './level';
const { UP, CREST, BANK: J, LIP } = level;
export const GROW = [
  { x: -9.3, y: 0, z: -1.7, h: 1.6, seed: 2 },
  { x: -3.75, y: 0, z: -1.7, h: 1.45, seed: 4 },
  { x: -5.3, y: 4.3, z: -1.35, h: 0.8, seed: 6 },
  { x: 8.3, y: UP + 0.06, z: -1.7, h: 1.4, seed: 5 },
  { x: 11.7, y: UP + 0.06, z: -2.0, h: 1.0, seed: 3 },
  { x: 24.6, y: J, z: -1.8, h: 1.4, seed: 5 },
  { x: 22.4, y: J, z: -2.3, h: 0.9, seed: 8 },
  { x: 33.9, y: CREST, z: -1.9, h: 1.2, seed: 2 },
  { x: 8.8, y: -0.8, z: 6.4, h: 1.9, seed: 7 }, // close to the lens
  { x: 27.4, y: J - 3.0, z: 6.2, h: 1.7, seed: 4 },
];
const LIE = [
  [-8.5, 0, -2.2, 0.3],
  [-7.9, 0, -1.7, 0.16],
  [-1.0, 0, -2.4, 0.2],
  [7.3, UP, -2.3, 0.26],
  [9.9, UP, -1.5, 0.2],
  [10.4, UP, -1.9, 0.32],
  [12.3, UP, -1.5, 0.13],
  [23.4, J, -1.7, 0.26],
  [25.7, J, -2.2, 0.2],
  [35.0, CREST, -1.6, 0.18],
  // sunk into the faces of the banks
  [-6.5, -0.9, 1.6, 0.13],
  [0.2, -0.75, 1.6, 0.11],
  [6.6, 1.5, 1.6, 0.15],
  [8.9, 0.9, 1.6, 0.12],
  [6.2, -0.4, 1.6, 0.14],
  [11.4, 2.1, 1.6, 0.17],
  [24.2, J - 1.9, 1.6, 0.15],
  [29.3, J - 3.0, 1.5, 0.16],
  [36.6, CREST - 1.6, 1.6, 0.16],
];
/** Whatever stands on the ground and darkens it: [x, z, how wide]. */
export const FEET = [
  ...GROW.filter((g) => g.z > -3 && g.z < 0).map((g) => [g.x, g.z, 0.3 + 0.1 * g.h]),
  ...LIE.filter((q) => q[2] < 0).map(([x, , z, r]) => [x, z, r * 1.5]),
  [-6.3, -2.5, 0.9],
  [9.75, -2.5, 0.9],
];
const tops = [
  [-14, 1.6, 0],
  [5.6, LIP - 0.5, UP + 0.05],
  [22, 26, J],
  [27, 32, J - 1.3],
  [33, 38, CREST],
];
export function stones() {
  const d = dice(21),
    big = [],
    small = [],
    lay = (r, p, seed) => {
      const g = stone(r, seed, r > 0.12 ? 22 : r > 0.05 ? 11 : 6);
      g.translate(...p);
      const c = [
        [1.35, 1.0, 0.86],
        [0.86, 0.66, 0.62],
        [1.1, 1.02, 1.0],
        [1.5, 0.9, 0.62],
      ][seed % 4];
      (r < 0.07 ? small : big).push(
        tone(g, (x, y) => {
          const s = 0.5 + 0.5 * Math.min(1, Math.max(0, (y - p[1] + r * 0.6) / r));
          return c.map((v) => v * s);
        }),
      );
    };
  LIE.forEach(([x, y, z, r], i) => lay(r, [x, z < 0 ? y + r * 0.45 : y, z], i));
  tops.forEach(([a, b, y], k) => {
    for (let i = 0; i < (b - a) * 9; i++) {
      const back = i % 3 === 0,
        r = back ? 0.03 + 0.07 * d() ** 2 : 0.012 + 0.024 * d() ** 2.5;
      lay(
        r,
        [a + d() * (b - a), y + r * 0.3, back ? -1.2 - d() * 1.2 : i % 2 ? 0.35 + d() * 0.95 : -1.2 + d() * 1.4],
        i + k,
      );
    }
  });
  return [join(big), join(small)];
}
/** ground: [lead, pit, top, overthere, hollow, crest, floor], as land.ts makes them. */
export function dress(ground, hill, shoulder, rocks, lump) {
  const patch = (list) => (s) => {
      let v = 0;
      for (const [x, z, rx, rz] of list) v = Math.max(v, 1 - Math.hypot((s.p.x - x) / rx, (s.p.z - z) / rz));
      return s.n.y > 0.75 && v > 0.12 * noise(s.p.x * 5, s.p.z * 5) + 0.15;
    },
    mossy = [
      ...spots(
        ground[0],
        3600,
        patch([
          [-6.3, -2.0, 1.7, 0.9],
          [-3.6, -1.9, 1.5, 0.6],
          [-2.4, 0.7, 0.9, 0.2],
          [-5.2, 0.8, 0.8, 0.22],
          [0.4, -1.8, 1.2, 0.5],
          [0.6, 0.55, 0.45, 0.14],
          [-9.6, -1.9, 1.6, 0.6],
          [-13, -1.6, 2, 0.7],
        ]),
        3,
      ),
      ...spots(
        ground[2],
        2600,
        patch([
          [6.6, -1.9, 0.9, 0.5],
          [8.8, -1.9, 1.7, 0.7],
          [10.6, -1.7, 1.3, 0.5],
          [12, 0.7, 0.6, 0.2],
          [7.4, 0.95, 0.5, 0.16],
        ]),
        4,
      ),
      ...spots(
        ground[3],
        1300,
        patch([
          [22.7, -1.9, 1.2, 0.6],
          [24.9, -1.8, 1.4, 0.6],
          [24, 0.9, 0.5, 0.16],
        ]),
        5,
      ),
      ...spots(
        ground[5],
        1300,
        patch([
          [33.8, -1.8, 1.1, 0.5],
          [35.2, -1.5, 0.9, 0.4],
          [39, -1.6, 2, 0.6],
        ]),
        6,
      ),
      ...spots(lump, 420, (s) => s.n.y > 0.8 && noise(s.p.x * 2.2, s.p.z * 2.2, 3) > -0.4, 7),
    ],
    high = [
      ...spots(rocks[0], 420, (s) => s.n.y > 0.55 && s.p.y > 2.6 && noise(s.p.x * 1.2, s.p.z * 1.2, 4) > -0.15, 8),
      ...spots(rocks[1], 480, (s) => s.n.y > 0.5 && noise(s.p.x * 0.9, s.p.z, 5) > -0.1, 9),
      ...spots(shoulder, 260, (s) => s.n.y > 0.72 && noise(s.p.x, s.p.z, 6) > 0, 10),
    ],
    greens = [
      moss(
        mossy.filter((_, i) => i % 7),
        { size: [0.11, 0.22], seed: 1 },
      ),
      moss(high, { size: [0.13, 0.26], seed: 4 }),
      // the wave of land behind wears it along its crest, as in the painting
      moss(
        spots(hill, 1500, (s) => s.band < AT.hill + 0.1 && s.p.x > -16 && s.p.x < 46 && s.n.y > 0.2, 11),
        { size: [0.1, 0.19], seed: 2 },
      ),
    ],
    plants = sprouts(GROW, 'berry', { detail: 18 }),
    seeds = drifters(
      [
        { x: -2.2, y: 3.6, z: -2.6, s: 1 },
        { x: 6.4, y: 6.6, z: -3, s: 0.9 },
        { x: 10.6, y: UP + 0.3, z: -0.5, s: 0.85, perch: true },
        { x: 18.4, y: 9, z: -2.4, s: 1 },
        { x: 25.4, y: J + 0.2, z: -0.5, s: 0.85, perch: true },
        { x: 30.8, y: CREST + 0.6, z: -2.2, s: 0.9 },
      ],
      'seed',
    );
  for (const g of greens)
    g.root.traverse((q) => {
      q.castShadow = false;
    });
  return [plants, seeds, ...greens];
}
