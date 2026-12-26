/**
 * Where something has chewed through the wood: a hollow of round bites, one beside the other, that still glows. bitten(q, box, z): q(x, y) is below 0 where it has been eaten; it lies in a wall at z and is deepest in its middle.
 * gallery(points) gives such a q for a tunnel that winds along [x, y, r].
 */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { bumps, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { sheet } from './land';
const { attribute, varying } = TSL as any;

const [EMBER, FIRE, STRAW, CHAR] = colours('#7a3416', '#d9853a', '#b98450', '#3a1a12');
const BITE = 0.95;
/** How deep the nearest bite is here, 0 on the ridges between bites .. 1 */
const bites = (x: number, y: number) => {
  const X = Math.floor(x / BITE),
    Y = Math.floor(y / BITE);
  let near = 9;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const a = X + i,
        b = Y + j,
        s = Math.sin(a * 127.1 + b * 311.7) * 43758.5,
        t = Math.sin(a * 269.5 + b * 183.3) * 43758.5;
      near = Math.min(
        near,
        Math.hypot(x / BITE - a - 0.2 - 0.6 * (s - Math.floor(s)), y / BITE - b - 0.2 - 0.6 * (t - Math.floor(t))),
      );
    }
  return Math.max(0, 1 - near * near * 3.1);
};
let M = null;
export const ember = () => {
  if (M) return M;
  M = skin(
    { layer: 'jelly', size: 2.2, rough: 0.7, bump: 0.7, own: 0.15, contrast: 0.5 },
    { layer: 'jelly', size: 2, rough: 0.5, bump: 0.5, own: 0.1, contrast: 0.4 },
  );
  const s = varying(attribute('skin', 'vec4'));
  M.emissiveNode = s.rgb.mul(s.w).mul(0.42);
  return M;
};
export function bitten(q: (x: number, y: number) => number, [x0, y0, x1, y1]: number[], z: number, bright = 1) {
  const CELL = 0.17,
    cols = Math.ceil((x1 - x0) / CELL) + 1,
    rows = Math.ceil((y1 - y0) / CELL) + 1,
    P = [],
    C = [],
    In = [],
    o = { r: 0, g: 0, b: 0, mix: 0 };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const x = x0 + j * CELL,
        y = y1 - i * CELL,
        e = q(x, y) + 0.16 * bumps(x * 1.3, y * 1.3, 3),
        b = bites(x, y),
        inn = step(0.05, -0.7, e),
        lip = Math.exp(-(((e - 0.06) / 0.16) ** 2));
      P.push(x, y, z - 0.6 * inn - 0.55 * b * step(0.1, -0.2, e) + 0.24 * lip - 3.4 * step(0.1, 0.42, e));
      lay(o, EMBER, FIRE, step(0.15, 0.95, b * 0.75 + 0.3 * inn));
      over(o, STRAW, 0.8 * step(0.4, 0.1, b));
      over(o, CHAR, 0.55 * step(0.25, 0.02, b));
      over(o, CHAR, step(-0.12, 0.22, e));
      C.push(o.r, o.g, o.b, bright * inn * (0.12 + 0.88 * b ** 1.3));
      In.push(e < 0.62);
    }
  return sheet(P, C, rows, cols, false, (i) => In[i]);
}
export const gallery = (points: number[][]) => (x: number, y: number) => {
  let d = 9;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, ar] = points[i - 1],
      [bx, by, br] = points[i],
      ux = bx - ax,
      uy = by - ay,
      t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)));
    d = Math.min(d, Math.hypot(x - ax - ux * t, y - ay - uy * t) - ar - (br - ar) * t);
  }
  return d;
};
/** A box with round corners, for bitten(). */
export const room = (x0: number, y0: number, x1: number, y1: number) => (x: number, y: number) => {
  const a = Math.max(x0 - x, x - x1) + 0.7,
    b = Math.max(y0 - y, y - y1) + 0.7;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.7;
};
