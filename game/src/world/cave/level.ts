/** Inside the rock as the rules see it. What you see sits exactly on it: rock.ts takes its floors from here, and the roof here is the drawn one (draw.ts). */
import type { Shell, ThingDef } from '../../types';
import { land } from '../area';
/** A smooth line through these points that never overshoots them (x must grow). */
const through = (p: [number, number][]) => {
  const n = p.length,
    d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])),
    m = p.map((_, i) =>
      i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1] + m[0] * (x - p[0][0]);
    if (x >= p[n - 1][0]) return p[n - 1][1] + m[n - 1] * (x - p[n - 1][0]);
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0],
      t = (x - p[i][0]) / h,
      a = t * t,
      b = a * t;
    return (
      (2 * b - 3 * a + 1) * p[i][1] +
      (b - 2 * a + t) * h * m[i] +
      (3 * a - 2 * b) * p[i + 1][1] +
      (b - a) * h * m[i + 1]
    );
  };
};
export const floors = {
  way: through([
    [-8.1, -0.16],
    [-7.2, -0.08],
    [-5.6, 0.02],
    [-3, 0.03],
    [0, 0],
    [1.7, -0.02],
    [2.25, -0.09],
    [2.7, -0.38],
    [3.3, -0.74],
    [3.9, -0.93],
    [4.6, -0.98],
    [6.1, -0.98],
    [6.9, -0.95],
  ]),
  up: through([
    [1, 2.16],
    [1.25, 2.31],
    [1.6, 2.41],
    [2.3, 2.5],
    [3.4, 2.6],
    [5, 2.73],
    [6.9, 2.83],
    [10.1, 2.9],
  ]),
  low: through([
    [-3.9, -2.95],
    [-3.4, -2.68],
    [-2.6, -2.54],
    [-1, -2.5],
    [0.6, -2.51],
    [1.4, -2.66],
    [1.9, -2.95],
  ]),
};
const line = (f: (x: number) => number, a: number, b: number): [number, number][] => {
  const n = Math.round((b - a) / 0.2);
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = a + ((b - a) * i) / n;
    return [x, f(x)];
  });
};
const L = (id: string, path: [number, number][], more = {}) => ({ id, path, depth: 2, clay: 'wet' as const, ...more }),
  B = (id: string, u0: number, u1: number, y0: number, y1: number) => ({
    id,
    u0,
    u1,
    y0,
    y1,
    depth: 2,
    clay: 'firm' as const,
  });
/** The roof of the long passage, left to right: [x, y]. The same line as `wayRoof` in draw.ts. */
export const roof: [number, number][] = [
  [-6.6, 2.1],
  [-5.6, 2.13],
  [-4.75, 1.98],
  [-4.3, 1.75],
  [-3.85, 1.49],
  [-3.3, 1.32],
  [-2.3, 1.22],
  [-1.3, 1.33],
  [0.1, 1.33],
  [1, 1.29],
  [2.4, 1.18],
  [3, 0.95],
  [3.6, 0.63],
  [4.2, 0.45],
  [4.9, 0.54],
  [5.55, 0.82],
  [6.1, 0.92],
  [6.6, 0.7],
];
export const shell: Shell = land('cave', {
  floor: -5,
  ledges: [
    L('way', line(floors.way, -7.2, 6.9)),
    L('up', line(floors.up, 1.4, 8.6)),
    L('low', line(floors.low, -3.5, 1.5)),
  ],
  blocks: [
    B('left', -9, -6.3, -2, 9),
    B('right', 6.75, 9, -2, 2.1),
    B('up', 8.3, 10.5, 2.1, 9),
    ...roof.slice(1).map(([x, y], i) => B(`roof${i}`, roof[i][0], x, (y + roof[i][1]) / 2, 2.0)),
  ],
});
export const things: ThingDef[] = [{ id: 'check-cave', kind: 'check', shell: 'cave', u: -2.6, y: 0 }];
/** Where he comes in (through the crack, out of the light), and the way on to the shore. `out` is close enough to the end wall that he reaches it with his mass jammed in front of him; the drawn holes (rock.ts, `pits`) lie deeper in, so they stand further out to look right. */
export const from = { u: -4.9, y: 0.02 },
  out = { u: 5.7, y: -0.98 };
