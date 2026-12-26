/**
 * Clay by distance. What the rules call solid (ledges, blocks) becomes one body: each point of space knows how far it is from the clay, the shapes melt into each other,
 * the look of the country is pressed into that number (worlds/<name>.ts), and a net is laid where it is nought (surface nets).
 * Where he walks, the clay ends exactly where the rules say; in front, behind and below, it may do what it likes.
 */
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import type { Block, Ledge } from '../../core/level';

/** How deep under the clay's face a point lies, seen from the side: below 0 is inside. */
export type Flat = (u: number, y: number) => number;
export interface Solid {
  id: string;
  at: Flat;
  /** its corners */ u0: number;
  u1: number;
  y0: number;
  y1: number;
  /** how far it comes toward us, and goes back */ front: number;
  back: number;
}

// ---- noise: quick, smooth, -1..1, one bump a unit
const TABLE = new Float32Array(4096);
for (let i = 0, a = 1234567; i < 4096; i++) {
  a = (Math.imul(a, 1664525) + 1013904223) | 0;
  TABLE[i] = ((a >>> 8) / 0xffffff) * 2 - 1;
}
const corner = (x: number, y: number, z: number) =>
  TABLE[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095];
export function bumps(x: number, y: number, z: number): number {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z),
    s = (t: number) => t * t * (3 - 2 * t),
    a = s(x - X),
    b = s(y - Y),
    c = s(z - Z),
    line = (j: number, k: number) => {
      const p = corner(X, Y + j, Z + k);
      return p + (corner(X + 1, Y + j, Z + k) - p) * a;
    },
    p = line(0, 0),
    q = line(0, 1),
    n = p + (line(1, 0) - p) * b,
    f = q + (line(1, 1) - q) * b;
  return n + (f - n) * c;
}
export const heaps = (x: number, y: number, z: number) =>
  0.62 * bumps(x, y, z) + 0.28 * bumps(2.1 * x + 7, 2.1 * y, 2.1 * z) + 0.1 * bumps(4.3 * x, 4.3 * y + 3, 4.3 * z);
export const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Two bodies melt together over a width of k. */
export const melt = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

const box = (qx: number, qy: number) => Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
export const heightOn = (path: [number, number][], u: number) => {
  if (u <= path[0][0]) return path[0][1];
  for (let i = 1; i < path.length; i++)
    if (u <= path[i][0]) {
      const [a, b] = [path[i - 1], path[i]];
      return a[1] + ((b[1] - a[1]) * (u - a[0])) / Math.max(1e-6, b[0] - a[0]);
    }
  return path[path.length - 1][1];
};
export function solidOfBlock(b: Block, o: { deep?: number; front?: number; back?: number } = {}): Solid {
  const y0 = o.deep !== undefined ? Math.min(b.y0, o.deep) : b.y0;
  return {
    id: b.id,
    u0: b.u0,
    u1: b.u1,
    y0,
    y1: b.y1,
    front: o.front ?? 1.35,
    back: o.back ?? -3.2,
    at: (u, y) => box(Math.max(b.u0 - u, u - b.u1), Math.max(y - b.y1, y0 - y)),
  };
}
/** The ground under a ledge, down to `to`. */
export function solidOfLedge(l: Ledge, to: (u: number) => number, o: { front?: number; back?: number } = {}): Solid {
  const p = l.path as [number, number][],
    u0 = p[0][0],
    u1 = p[p.length - 1][0];
  let y0 = 1e9,
    y1 = -1e9;
  for (const [u, y] of p) {
    y0 = Math.min(y0, to(u));
    y1 = Math.max(y1, y);
  }
  for (let i = 0; i <= 8; i++) y0 = Math.min(y0, to(u0 + ((u1 - u0) * i) / 8));
  return {
    id: l.id,
    u0,
    u1,
    y0,
    y1,
    front: o.front ?? 1.35,
    back: o.back ?? -3.2,
    at: (u, y) => box(Math.max(u0 - u, u - u1), Math.max(y - heightOn(p, u), to(u) - y)),
  };
}
/** Where two solids only touch, a piece laid over the joint makes them one: nothing may split there. */
export function joints(all: Solid[]): Solid[] {
  const out: Solid[] = [],
    E = 0.12,
    W = 1.4;
  for (let i = 0; i < all.length; i++)
    for (let j = 0; j < all.length; j++) {
      if (i === j) continue;
      const a = all[i],
        b = all[j],
        front = Math.min(a.front, b.front),
        back = Math.max(a.back, b.back);
      const put = (u0: number, u1: number, y0: number, y1: number) => {
        if (u1 - u0 > 0.05 && y1 - y0 > 0.05)
          out.push({
            id: '', u0, u1, y0, y1, front, back,
            at: (u, y) => Math.max(box(Math.max(u0 - u, u - u1), Math.max(y - y1, y0 - y)), -9),
          }); // prettier-ignore
      };
      if (Math.abs(a.u1 - b.u0) < E) {
        const top = Math.min(a.at(a.u1 - 0.05, a.y1) < 0.3 ? a.y1 : a.y0, b.y1),
          low = Math.max(a.y0, b.y0);
        // a path's end may lie lower than its highest point
        let y1 = top;
        while (y1 > low && (a.at(a.u1 - 0.04, y1 - 0.02) > 0 || b.at(b.u0 + 0.04, y1 - 0.02) > 0)) y1 -= 0.05;
        put(Math.max(a.u0, a.u1 - W), Math.min(b.u1, b.u0 + W), low, y1);
      }
      if (Math.abs(a.y1 - b.y0) < E && a.at((Math.max(a.u0, b.u0) + Math.min(a.u1, b.u1)) / 2, a.y1 - 0.1) < 0)
        put(Math.max(a.u0, b.u0), Math.min(a.u1, b.u1), Math.max(a.y0, a.y1 - W), Math.min(b.y1, b.y0 + W));
    }
  // a joint's own ends must not stand out over the lower of the two
  return out;
}

export type Field = (x: number, y: number, z: number) => number;
export interface Net {
  P: number[];
  I: number[];
}
/**
 * A net round everything where f is below 0, inside a box. near(x, y): a quick answer from the side view, how far the clay is at least; columns that are far from it are not looked at.
 */
export function net(
  f: Field,
  [x0, y0, z0]: number[],
  [x1, y1, z1]: number[],
  cell: number,
  near?: (x: number, y: number) => number,
): Net {
  if (x1 - x0 < cell || y1 - y0 < cell || z1 - z0 < cell) return { P: [], I: [] };
  const X = Math.ceil((x1 - x0) / cell) + 1,
    Y = Math.ceil((y1 - y0) / cell) + 1,
    Z = Math.ceil((z1 - z0) / cell) + 1,
    v = new Float32Array(X * Y * Z).fill(1),
    P: number[] = [],
    I: number[] = [],
    at = new Int32Array(X * Y * Z).fill(-1);
  for (let j = 0; j < Y; j++)
    for (let i = 0; i < X; i++) {
      const x = x0 + i * cell,
        y = y0 + j * cell;
      if (near && near(x, y) > 1.2 + cell * 2) continue;
      for (let k = 0; k < Z; k++) v[i + X * (j + Y * k)] = f(x, y, z0 + k * cell);
    }
  const c = new Float32Array(8);
  for (let k = 0; k < Z - 1; k++)
    for (let j = 0; j < Y - 1; j++)
      for (let i = 0; i < X - 1; i++) {
        const o = i + X * (j + Y * k);
        let m = 0;
        for (let q = 0; q < 8; q++) {
          c[q] = v[o + (q & 1) + X * (((q >> 1) & 1) + Y * (q >> 2))];
          if (c[q] < 0) m |= 1 << q;
        }
        if (m === 0 || m === 255) continue;
        let sx = 0,
          sy = 0,
          sz = 0,
          n = 0;
        for (let q = 0; q < 8; q++)
          for (let b = 1; b < 8; b <<= 1) {
            if (q & b) continue;
            const r = q | b;
            if (c[q] < 0 === c[r] < 0) continue;
            const t = c[q] / (c[q] - c[r]);
            sx += (q & 1) + (b === 1 ? t : 0);
            sy += ((q >> 1) & 1) + (b === 2 ? t : 0);
            sz += (q >> 2) + (b === 4 ? t : 0);
            n++;
          }
        at[o] = P.length / 3;
        P.push(x0 + (i + sx / n) * cell, y0 + (j + sy / n) * cell, z0 + (k + sz / n) * cell);
      }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => {
    if (a < 0 || b < 0 || d < 0 || e < 0) return;
    if (flip) I.push(a, d, b, b, d, e);
    else I.push(a, b, d, b, e, d);
  };
  for (let k = 1; k < Z - 1; k++)
    for (let j = 1; j < Y - 1; j++)
      for (let i = 1; i < X - 1; i++) {
        const o = i + X * (j + Y * k),
          s = v[o] < 0;
        if (s !== v[o + 1] < 0) quad(at[o - X - X * Y], at[o - X * Y], at[o - X], at[o], !s);
        if (s !== v[o + X] < 0) quad(at[o - 1 - X * Y], at[o - X * Y], at[o - 1], at[o], s);
        if (s !== v[o + X * Y] < 0) quad(at[o - 1 - X], at[o - X], at[o - 1], at[o], !s);
      }
  return { P, I };
}
/** What a point of the skin is told by its country. */
export interface Touch {
  /** colour (linear), multiplied by nothing else but the picture's grain */ r: number;
  g: number;
  b: number;
  /** 0: the first material, 1: the second */ mix: number;
  /** which band of layered rock this is, going on from one to the next (skin.ts, `bands`), and how much the colour above lies over it. Both or neither, for everything of that material */ band?: number;
  cover?: number;
}
/** The net as a mesh: its slopes from the field itself (finer than the net), worked-in shadow, and the country's colours. */
export function skinned(
  n: Net,
  f: Field,
  paint: (x: number, y: number, z: number, nx: number, ny: number, nz: number, o: Touch) => void,
  shadow = 1,
): BufferGeometry {
  const count = n.P.length / 3,
    N = new Float32Array(n.P.length),
    C = new Float32Array(count * 4),
    o: Touch = { r: 1, g: 1, b: 1, mix: 0 },
    e = 0.035;
  let S: Float32Array | null = null;
  for (let i = 0; i < count; i++) {
    let x = n.P[3 * i],
      y = n.P[3 * i + 1],
      z = n.P[3 * i + 2];
    const d = f(x, y, z);
    let nx = f(x + e, y, z) - d,
      ny = f(x, y + e, z) - d,
      nz = f(x, y, z + e) - d;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    // once more onto the surface itself: the net alone is rounder than the clay
    const g = Math.max(-0.12, Math.min(0.12, (d * e) / l));
    x = n.P[3 * i] = x - nx * g;
    y = n.P[3 * i + 1] = y - ny * g;
    z = n.P[3 * i + 2] = z - nz * g;
    N.set([nx, ny, nz], 3 * i);
    let dark = 1;
    if (shadow)
      for (const [far, much] of [
        [0.25, 0.4],
        [0.8, 0.45],
        [2, 0.35],
      ])
        // prettier-ignore
        dark *= 1 - much * shadow * (1 - Math.min(1, Math.max(0, f(x + nx * far, y + ny * far, z + nz * far) / far)));
    paint(x, y, z, nx, ny, nz, o);
    C.set([o.r * dark, o.g * dark, o.b * dark, o.mix], 4 * i);
    if (o.band !== undefined) (S ??= new Float32Array(count * 3)).set([o.band, o.cover ?? 0, dark], 3 * i);
  }
  if (n.P.some((v) => !Number.isFinite(v))) console.error('NaN in a net', new Error().stack);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n.P), 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('skin', new BufferAttribute(C, 4));
  if (S) g.setAttribute('band', new BufferAttribute(S, 3));
  g.setIndex(
    count > 65535 ? new BufferAttribute(new Uint32Array(n.I), 1) : new BufferAttribute(new Uint16Array(n.I), 1),
  );
  return g;
}
