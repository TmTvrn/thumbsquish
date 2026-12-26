/**
 * The great comb of the last place: cells upon cells of old wax, six-sided, thumbed, some full and shut, some with light behind them, some run over; the one cell that has come down (his cup); and the last hole.
 */
// @ts-nocheck
import * as TSL from 'three/tsl';
import { bumps, heaps, melt, step, type Field } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { made, MINE, put, rod } from './clay';
const { attribute, varying } = TSL as any;

const [OLD] = colours('#8a4a1c');
const [CREAM, PALE, HONEY, AMBER, GLOW, BROWN, DARK, SHUT, EVENING] = colours(
  '#f6dda4', '#e2b86c', '#cf8a35', '#94491a', '#ffb052', '#4a2413', '#1e0f0c', '#e6a654', '#ff8a2e'); // prettier-ignore
/** From one cell to the next. */
const P = 2.3,
  HIGH = P * 0.866;
/** The middle of the cell a point lies in, how far it is from the cell's wall, and a number of the cell's own, 0..1. */
const cell = (x: number, y: number, o) => {
  let best = 99;
  const r0 = Math.round(y / HIGH);
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const off = (((r % 2) + 2) % 2) * 0.5,
      k = Math.round(x / P - off),
      cx = (k + off) * P,
      cy = r * HIGH,
      dx = Math.abs(x - cx),
      dy = Math.abs(y - cy),
      d = Math.max(dx, dx * 0.5 + dy * 0.866);
    if (d < best) {
      best = d;
      const n = Math.sin(k * 127.1 + r * 311.7) * 43758.5453;
      o.own = n - Math.floor(n);
    }
  }
  o.wall = P / 2 - best;
  return o;
};
const lit = () => {
  const m = skin(
    { layer: 'jelly', size: 2.6, rough: 0.42, bump: 0.9, own: 0.12, contrast: 0.45 },
    { layer: 'jelly', size: 2.6, rough: 0.42 },
    { coat: 0.3 },
  );
  // the second number of the skin says how much light comes through here
  const s = varying(attribute('skin', 'vec4'));
  m.emissiveNode = s.rgb.mul(s.w.mul(s.w)).mul(1.5);
  return m;
};
let LIT = null;
/** Cells whose own number is above this have no floor. */
const OPEN = 0.68;
/** The comb itself. u0..u1, y0..y1: what it covers, z: its rims. */
export function comb(root, [u0, u1, y0, y1]: number[], z0: number) {
  LIT ??= lit();
  const o = { own: 0, wall: 0 },
    at = (x, y) => cell(x + 0.13 * bumps(x * 0.7, y * 0.7, 3) - u0, y + 0.13 * bumps(x * 0.7, y * 0.7, 8) - y0, o),
    /** how the clay lies here: how far back from the rims */ back = (x, y) => {
      at(x, y);
      const shut = o.own < 0.24,
        deep = shut ? 0.16 : o.own < 0.45 || o.own > OPEN ? 0.55 : 0.95,
        w = o.wall,
        hole = deep * step(0.15, shut ? 0.36 : 0.46, w);
      // a shut one is a cushion
      return hole - (shut ? 0.3 * step(0.3, 1.1, w) : 0) - 0.1 * step(0.2, 0.05, w);
    },
    swell = (x, y) => 0.55 * bumps(x * 0.13, y * 0.13, 5) + 0.05 * heaps(x * 1.4, y * 1.4, 2),
    /** its outer edge is ragged: cells that were never finished */ edge = (x, y) => {
      const X = (x - (u0 + u1) / 2) / ((u1 - u0) / 2),
        Y = (y - y0) / (y1 - y0);
      return (
        (Math.hypot(Math.max(0, Math.abs(X) - 0.55) / 0.45, Math.max(0, Y - 0.6) / 0.4) - 1) * 3 +
        0.7 * bumps(x * 0.6, y * 0.6, 1)
      );
    },
    f: Field = (x, y, z) => {
      const e = edge(x, y);
      if (e > 2) return 1;
      const s = z0 + swell(x, y) - back(x, y); // (this asks whose cell it is, too)
      const d = Math.max((z - s) * 0.42, e * 0.6, z0 - 1.5 - z);
      // some have no floor any more: one sees the evening through them
      return o.own > OPEN ? Math.max(d, (o.wall - 0.27) * 0.9) : d;
    },
    paint = (x, y, z, nx, ny, nz, q) => {
      at(x, y);
      const deep = step(0.1, 0.9, z0 + swell(x, y) - z),
        rim = step(0.36, 0.14, o.wall),
        shut = o.own < 0.24;
      lay(q, HONEY, PALE, step(-0.4, 0.4, bumps(x, y, z)));
      over(q, CREAM, rim * step(0.4, 0, deep));
      if (shut) over(q, SHUT, 0.75 * (1 - rim));
      else over(q, o.own > 0.56 ? GLOW : o.own < 0.45 ? AMBER : BROWN, deep * (1 - rim));
      q.mix =
        o.own > 0.56 ? 0.95 * deep * (0.55 + 0.45 * step(0.3, 1, o.wall)) : shut ? 0.35 * (1 - rim) : 0.12 * (1 - deep);
      // old and brown lower down, behind him: the light is above his head
      const low = step(12.5, 8, y);
      over(q, OLD, 0.62 * low);
      q.mix *= 1 - 0.75 * low;
    },
    CELL = 0.25,
    g = (v) => Math.floor(v / CELL) * CELL;
  for (let x = u0; x < u1; x += 7) {
    const m = put(made(f, [[g(x) - CELL, y0, z0 - 1.95], [g(Math.min(u1, x + 7)) + CELL, y1 + 1, z0 + 0.95]], CELL, paint, 0.55), LIT, root); // prettier-ignore
    m.castShadow = false;
  }
}
const six = (x, y) => Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(y) * 0.866);
/** The cell that has come down: a low six-sided cup, full of warm wax. Its middle at 0, the ground at 0. */
export function cup(root, at) {
  const f: Field = (x, y, z) => {
      const r = six(x, z * 1.35) + 0.05 * bumps(x * 2, y * 2, z * 2),
        high = 0.44 + 0.07 * bumps(x * 1.4, 3, z * 1.4) - 0.07 * step(0.4, 1, z),
        a = Math.abs(r - 1.4 + 0.1 * y) - 0.2,
        b = Math.max(y - high, -0.3 - y);
      let d = Math.hypot(Math.max(a + 0.12, 0), Math.max(b + 0.12, 0)) + Math.min(Math.max(a, b) + 0.12, 0) - 0.12;
      for (const [p, l, k] of [[-0.9, 0.28, 1.12], [0.35, 0.02, 1.2], [1.0, 0.2, 1.05]]) d = melt(d, rod(x, y, z, [p, 0.34, k - 0.05], [p, l, k + 0.03], 0.1, 0.12), 0.14); // prettier-ignore
      return d;
    },
    paint = (x, y, z, nx, ny, nz, o) => {
      lay(o, HONEY, PALE, step(0, 0.35, y + 0.1 * bumps(x * 2, y, z * 2)));
      over(o, CREAM, step(0.3, 0.8, ny));
      o.mix = 0;
    },
    full: Field = (x, y, z) =>
      Math.max(six(x, z * 1.35) - 1.36, y - 0.14 - 0.05 * bumps(x * 1.7, 2, z * 1.7) - 0.1 * step(1.0, 1.3, six(x, z * 1.35)), -0.2 - y); // prettier-ignore
  put(made(f, [[-1.9, -0.4, -1.5], [1.9, 0.75, 1.6]], 0.08, paint), MINE.pale(), root, at); // prettier-ignore
  put(
    made(
      full,
      [
        [-1.6, -0.3, -1.3],
        [1.6, 0.4, 1.3],
      ],
      0.11,
      (x, y, z, nx, ny, nz, o) => {
        // prettier-ignore
        lay(o, AMBER, HONEY, step(-0.4, 0.6, bumps(x * 1.3, y, z * 1.6)));
        o.mix = 0;
      },
    ),
    MINE.amber(),
    root,
    at,
  );
}
/** The last hole: a cell one can see into, with the evening at its far end. */
export function hole(root, at) {
  LIT ??= lit();
  const f: Field = (x, y, z) => {
      const wob = 0.07 * bumps(x * 1.6, y * 1.6, z * 1.6),
        r = six(x, y),
        rim = Math.hypot(r - 1.32, (z + 0.1) * 0.8) - 0.26,
        d = Math.max(r - 1.55 + 0.06 * z, z + 0.05, -2.2 - z);
      return Math.max(melt(d, rim, 0.12) + wob, Math.min(1.16 - r, z + 1.9));
    },
    paint = (x, y, z, nx, ny, nz, o) => {
      const deep = step(-0.1, -1.6, z);
      lay(o, HONEY, PALE, step(-0.5, 0.4, bumps(x, y, z * 2)));
      over(o, CREAM, 0.8 * step(-0.35, 0.05, z));
      const inside = step(1.32, 1.2, six(x, y));
      over(o, BROWN, inside * step(0, -0.7, z));
      over(o, DARK, inside * deep);
      // at its end the evening comes in
      const far = inside * step(-1.35, -1.85, z);
      over(o, EVENING, far);
      o.mix = Math.max(0.1 * (1 - inside), 0.8 * far, 0.35 * inside * step(-0.9, -1.7, z));
    };
  put(made(f, [[-2, -1.95, -2.4], [2.1, 1.95, 0.5]], 0.12, paint), LIT, root, at); // prettier-ignore
}
/** The cleft that a leaf comes up out of. */
export function cleft(root, at) {
  const f: Field = (x, y, z) => {
      const a = Math.atan2(z / 0.7, x),
        r = Math.hypot(x, z / 0.7),
        n = 0.1 * Math.sin(a * 5) + 0.06 * Math.sin(a * 11 + 2);
      return Math.min(melt(Math.hypot((r - 1 - n) * 0.8, y + 0.02) - 0.13 - 0.05 * Math.sin(a * 9), 9, 0.1), Math.max(r - 1, Math.abs(y + 0.03) - 0.045)); // prettier-ignore
    },
    paint = (x, y, z, nx, ny, nz, o) => {
      const r = Math.hypot(x, z / 0.7);
      lay(o, BROWN, PALE, 0.6 * step(0, 0.12, y + 0.05 * bumps(x * 5, y, z * 5)));
      over(o, DARK, step(0.98, 0.86, r));
      o.mix = 0;
    };
  put(made(f, [[-1.35, -0.25, -1], [1.35, 0.3, 1]], 0.07, paint, 0.3), MINE.bark(), root, at); // prettier-ignore
}
