/** The ground before the sleeper, the way out of the rock, what grows in its folds, and what lies far off in the dusk. */
// @ts-nocheck
import { moss, sprouts } from '../../life';
import { boulder, dice, join, noise, spots } from '../../sculpt';
import { AT, clays } from '../canyon/clay';
import { stone } from '../canyon/shapes';
import { hollow, ledge, wave } from '../rope/land';
import { contact } from '../../materials/contact';
import { lampLight } from './clay';
import { pathOf, tone } from './giant';
export const near = () => {
  const m = clays(
    [
      { to: 0.085, layer: 'ochre', tint: '#a89a90', size: 2.3, rough: 0.5 },
      { to: 0.7, layer: 'shorestone', tint: '#6a6664', size: 2.3, rough: 0.55 },
      { to: 1.8, layer: 'brick', tint: '#59504e', size: 2.3, rough: 0.66 },
      { to: 19, layer: 'oxblood', tint: '#443e42', size: 2.3, rough: 0.72 },
      { to: AT.rock + 0.75, layer: 'brick', tint: '#6e5054', size: 2.3, rough: 0.62 },
      { to: AT.rock + 1.35, layer: 'ochre', tint: '#80685c', size: 2.3, rough: 0.55 },
      { to: AT.rock + 19, layer: 'brick', tint: '#5a464e', size: 2.3, rough: 0.62 },
    ],
    { pits: 1, seam: 0.7, top: '#8b7c78', under: contact },
  );
  m.emissiveNode = m.colorNode.mul(lampLight()).mul(2.2);
  return m;
};
export const far = () =>
  clays(
    [
      { to: AT.hill + 0.6, layer: 'brick', tint: '#565c68', size: 9, rough: 0.85 },
      { to: AT.hill + 1.5, layer: 'oxblood', tint: '#494860', size: 9, rough: 0.85 },
      { to: AT.hill + 19, layer: 'brick', tint: '#3e4058', size: 9, rough: 0.85 },
    ],
    { far: true, seam: 0.6 },
  );
export const GROW = [
  { x: 3.1, y: 0, z: -0.6, h: 0.9, seed: 5 },
  { x: 8.7, y: 2.8, z: -1.9, h: 0.9, seed: 4 },
  { x: 7.9, y: 2.8, z: -2.2, h: 0.7, seed: 2 },
  { x: 4.4, y: 5.65, z: -1.9, h: 0.8, seed: 6 },
  { x: -1.6, y: 10.55, z: -1.8, h: 0.95, seed: 3 },
  { x: 10.2, y: 17.2, z: -1.7, h: 1.0, seed: 2 },
];
export const ground = () =>
  ledge(
    pathOf('foot').concat([[40, 0]]),
    -34,
    42,
    -5,
    3,
    GROW.slice(0, 1).map((g) => [g.x, g.z, 0.45]),
    { cell: 0.17, back: -17 },
  );
export const mouth = () =>
  hollow(
    [
      [-9.6, -0.4],
      [-9.2, 1.7],
      [-7.2, 3.0],
      [-5.0, 2.7],
      [-3.9, 1.3],
      [-3.8, -0.4],
    ],
    [
      [-6.6, -0.3],
      [-6.6, 1.3],
      [-5.7, 2.0],
      [-4.8, 1.5],
      [-4.6, 0.7],
      [-4.7, -0.3],
    ],
    [-5.65, 0.8, 0.95],
    -0.95,
    -2.6,
    3,
  );
export const hills = () => [
  wave(-34, { seed: 4, size: 2.6, out: 7, cols: 110, rows: 18 }, [
    [-80, 3],
    [-52, 6],
    [-34, 2.4],
    [-20, 4.6],
    [-6, 1.6],
    [10, 2.2],
    [24, 5.4],
    [40, 2.6],
    [60, 6.4],
    [90, 3],
  ]),
  wave(-56, { seed: 9, size: 3, out: 9, cols: 80, rows: 16 }, [
    [-120, 6],
    [-80, 10],
    [-48, 5],
    [-20, 8],
    [10, 5],
    [40, 11],
    [70, 6],
    [120, 10],
  ]),
];
/** Rocks and pebbles on the ground, and crumbs on every terrace. */
export function stones() {
  const d = dice(41),
    out = [];
  const lay = (g, k) =>
    out.push(
      tone(g, (x, y, z, ny) => {
        const s = (0.62 + 0.38 * ny) * (0.9 + 0.25 * noise(x * 3, y * 3, z * 3)) * k,
          green = ny > 0.55 + 0.3 * noise(x * 2.3, z * 2.3, 5) ? 0.45 : 0;
        return [s * (1 - 0.3 * green), s, s * (1 - green)];
      }),
    );
  for (const [x, z, r, h] of [
    [-10.8, -2.6, 1.5, 1.05],
    [-2.9, -3.6, 0.95, 0.75],
    [13.4, -2.2, 0.8, 0.6],
    [15.4, -3.4, 1.4, 1.0],
    [-13.6, -4.6, 1.9, 1.5],
    [19.5, -5, 2.2, 1.7],
  ]) {
    const g = boulder([r, h, r * 0.8], { seed: x + 40, rough: 0.12, scale: 0.9, detail: 22 });
    g.translate(x, h * 0.35, z);
    lay(g, 1);
  }
  // the camera is low here: what is in front stays under his feet
  const g = boulder([1.9, 0.95, 0.9], { seed: 5, rough: 0.12, scale: 0.8, detail: 22 });
  g.translate(8.4, -1.2, 6);
  lay(g, 0.45);
  const crumbs = [
    [-14, 22, 0],
    ...['t1', 't2', 't4', 't5', 't6', 'brow', 'perch', 'bounce_bed', 'high_perch', 'ear'].map((id) => {
      const p = pathOf(id);
      return [p[0][0] + 0.3, p[p.length - 1][0] - 0.3, p[0][1]];
    }),
  ];
  crumbs.forEach(([a, b, y], k) => {
    for (let i = 0; i < (b - a) * 4; i++) {
      const back = i % 3 === 0,
        r = back ? 0.03 + 0.08 * d() ** 2 : 0.012 + 0.025 * d() ** 2,
        s = stone(r, i + k, r > 0.06 ? 9 : 5);
      s.translate(a + d() * (b - a), y + r * 0.35, back ? -1.4 - d() : i % 2 ? 0.5 + 0.4 * d() : -1 + d());
      lay(s, 1.3);
    }
  });
  return join(out);
}
/** ledges: the terraces as one piece; the sleeper's own body and arms. */
export function life(body, limbs, ledges, soil) {
  const at = [
      ...spots(
        body,
        3400,
        (s) => s.n.y > 0.3 && s.n.z > -0.4 && s.p.y > 1 && noise(s.p.x * 0.7, s.p.y * 0.7, 3) > -0.1,
        3,
      ),
      ...spots(limbs, 900, (s) => s.n.y > 0.45 && s.p.y > 1.5 && noise(s.p.x * 0.8, s.p.y * 0.8, 8) > -0.05, 5),
      ...spots(ledges, 1700, (s) => s.n.y > 0.75 && s.p.z < -1.25 && noise(s.p.x * 0.9, s.p.z * 0.9, 6) > -0.1, 6),
      ...spots(
        soil,
        1500,
        (s) =>
          s.n.y > 0.75 &&
          s.p.z < -1.6 &&
          s.p.z > -5 &&
          s.p.x > -16 &&
          s.p.x < 22 &&
          noise(s.p.x * 0.5, s.p.z * 0.8, 2) > 0.12,
        7,
      ),
    ],
    green = moss(at, { size: [0.15, 0.32], seed: 2 });
  green.root.traverse((q) => {
    q.castShadow = false;
  });
  return [green, sprouts(GROW, 'berry', { detail: 16, ball: ['#8a5a5c', '#7c5660'], stalk: '#5c4444' })];
}
