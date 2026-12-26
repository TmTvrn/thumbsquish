/**
 * The land of the second level, made of three things only, and everything in it is one of them:
 *   cord(points)     a root: a long tube with soft grooves that wind round it. Thick and pale ones lie on the edges of the ground and go down over its ends (rooted()), enormous ones are the horizon (arches(), hills())
 *   honey            wax that has run: spill() over the edge of the ground, pourOver() down the bank behind the ridges. Thin where it begins, fat where it ends
 *   hollows          round holes with a thick lip and light in them: windows(); somebody may look out of them: peepers()
 * And what is only air: shafts() of light.
 */
// @ts-nocheck
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { softNoise } from '../materials/noise';
import { rgb } from '../materials/living';
import { dice, join } from '../sculpt';
import { bumps, heaps, heightOn, melt, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { ball, bend, lid, MINE } from './clay';
const { attribute, float, positionWorld, smoothstep, time, uv, varying, vec3 } = TSL as any;

const [NIGHT, PLUM, WINE, DRIFT, SILVER, BONE, MOSS] = colours('#24131a', '#56303a', '#6d3b40', '#80685b', '#ac9682', '#c9b49b', '#6d6a33'); // prettier-ignore
const [BURNT, AMBER, HONEY, CREAM] = colours('#7c3d14', '#b06a28', '#cf9244', '#e6bb78');

/** A net of rows and columns: P its points, C its colours; keep(i): is this point there; whole(a, b): is there anything half way between these two. */
export function sheet(
  P,
  C,
  rows: number,
  cols: number,
  round = false,
  keep?: (i: number) => boolean,
  whole?: (a: number, d: number) => boolean,
) {
  const I = [];
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - (round ? 0 : 1); j++) {
      const a = i * cols + j,
        b = i * cols + ((j + 1) % cols),
        c = a + cols,
        d = b + cols;
      if (keep && !(keep(a) && keep(b) && keep(c) && keep(d))) continue;
      if (whole && !(whole(a, d) && whole(b, c))) continue;
      if (round) I.push(a, b, c, c, b, d);
      else I.push(a, c, b, c, d, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setIndex(new BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
  g.computeVertexNormals();
  g.setAttribute('skin', new BufferAttribute(new Float32Array(C), 4));
  return g;
}
/** The colour of a root: c -1 in a groove .. 1 on its back; up: how much it looks to the sky */
export const rootPaint = (o, x, y, z, c: number, up: number) => {
  lay(o, DRIFT, SILVER, step(-0.7, 0.5, c + 0.5 * bumps(x * 0.9, y * 0.9, z)));
  over(o, BONE, 0.7 * step(0.2, 0.9, up) * step(-0.2, 0.7, c));
  over(o, PLUM, 0.75 * step(-0.55, -1, c));
  over(o, NIGHT, 0.6 * step(-0.1, -0.9, up));
  over(o, MOSS, 0.4 * step(0.35, 0.6, heaps(x * 0.7 + 9, y * 0.7, z)) * step(0.1, 0.7, up));
};
interface CordLook {
  sides?: number;
  /** a ring of corners so often */ every?: number;
  /** so many grooves wind round it; how deep; how fast they turn */ grooves?: number;
  deep?: number;
  turn?: number;
  paint?: typeof rootPaint;
  /** its ends are not drawn out to a point */ blunt?: boolean;
  /** ... but the far one is round */ tip?: boolean;
}
/** A root through these points: [x, y, z, r]. */
export function cord(points: number[][], o: CordLook = {}) {
  const { sides = 11, every = 0.3, grooves = 5, deep = 0.1, turn = 0.5, paint = rootPaint, blunt, tip } = o,
    way = bend(points, 6),
    Q = [];
  // even steps along it
  let left = 0,
    long = 0;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1],
      b = way[i],
      L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (L < 1e-5) continue;
    while (left <= L) {
      const t = left / L;
      Q.push([...a.map((v, k) => v + (b[k] - v) * t), long + left, (b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L]); // prettier-ignore
      left += every;
    }
    left -= L;
    long += L;
  }
  const P = [],
    C = [],
    G = [],
    c = { r: 0, g: 0, b: 0, mix: 0 },
    seed = points[0][0] * 1.7 + points[0][1];
  for (const [x, y, z, r, s, tx, ty, tz] of Q) {
    // one side looks at us, whatever way it goes
    let nx = -tx * tz,
      ny = -ty * tz,
      nz = 1 - tz * tz;
    const l = Math.hypot(nx, ny, nz) || 1;
    ((nx /= l), (ny /= l), (nz /= l));
    const bx = ty * nz - tz * ny,
      by = tz * nx - tx * nz,
      bz = tx * ny - ty * nx,
      end = tip
        ? Math.sqrt(Math.min(1, 0.01 + (long - s) / r))
        : blunt
          ? 1
          : Math.sqrt(Math.min(1, 0.02 + Math.min(s, long - s) / (r * 2.2))),
      fat = r * end * (1 + 0.14 * bumps(s * 0.45, seed, 1));
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2 + Math.PI,
        wind = a * grooves + s * turn * (0.6 / Math.max(0.3, r)) + 1.2 * bumps(s * 0.3, seed, 3),
        g = Math.cos(wind),
        q = fat * (1 + deep * (Math.abs(g) ** 0.7 * Math.sign(g) - 0.3)),
        u = Math.cos(a) * q,
        v = Math.sin(a) * q,
        X = x + nx * u + bx * v,
        Y = y + ny * u + by * v,
        Z = z + nz * u + bz * v;
      P.push(X, Y, Z);
      G.push(s + seed * 3, a * r, 0);
      paint(c, X, Y, Z, g, Math.cos(a) * ny + Math.sin(a) * by);
      // darker where it lies on the wall
      const near = 0.45 + 0.55 * step(-0.8, 0.3, Math.cos(a) * nz + Math.sin(a) * bz);
      C.push(c.r * near, c.g * near, c.b * near, c.mix ?? 0);
    }
  }
  const g = sheet(P, C, Q.length, sides, true);
  g.setAttribute('grain', new BufferAttribute(new Float32Array(G), 3));
  return g;
}

// ---- the ground he walks on
export interface Top {
  u0: number;
  u1: number;
  y(u: number): number;
  /** does it end in a drop there */ dropL: boolean;
  dropR: boolean;
  /** how much clay is under it: in its middle, and at u */ deep: number;
  at(u: number): number;
}
/** Every stretch of ground with air above it, found from the rules. */
export function tops({ level, free, lo, hi }, least = 1.6): Top[] {
  const out: Top[] = [],
    all = [
      ...level.shell.blocks.map((b) => ({ ...b, path: [[b.u0, b.y1], [b.u1, b.y1]] })), // prettier-ignore
      ...level.shell.ledges,
    ].filter((q) => !q.group && !q.look && !q.brittle && (q.clay ?? 'firm') === 'firm' && q.id !== 'left' && q.id !== 'right'); // prettier-ignore
  for (const q of all) {
    const p = q.path,
      y = (u) => heightOn(p, u),
      a = p[0][0],
      b = p[p.length - 1][0],
      ok = (u) =>
        free(u, y(u) - 0.45) < -0.3 &&
        free(u, y(u) + 0.35) > 0.2 &&
        !out.some((t) => t.u0 < u && t.u1 > u && Math.abs(t.y(u) - y(u)) < 0.2);
    let from = null;
    for (let u = a + 0.2; u < b + 0.4; u += 0.4) {
      const is = u < b && ok(u);
      if (is && from === null) from = u;
      if (is || from === null) continue;
      let u0 = from < a + 0.3 ? a : from,
        u1 = u >= b ? b : u - 0.4;
      // (the land goes on where the place ends)
      if (u0 < lo + 4.5) u0 = lo - 9;
      if (u1 > hi - 4.5) u1 = hi + 9;
      from = null;
      if (u1 - u0 < least) continue;
      const at = (u) => {
          let q = 0;
          while (q < 8 && free(u, y(u) - q - 0.5) < 0) q += 0.5;
          return q;
        },
        deep = at((u0 + u1) / 2);
      out.push({
        u0,
        u1,
        y,
        deep,
        at,
        dropL: free(u0 - 0.7, y(u0) - 0.8) > 0.3,
        dropR: free(u1 + 0.7, y(u1) - 0.8) > 0.3,
      });
    }
  }
  return out;
}
/** The face of the ground toward us: from its top (s = 0) round its edge and down. [y below the top, z, slope y, slope z] */
const EDGE = 1.35,
  ROUND = 0.6,
  ARC = (ROUND * Math.PI) / 2;
const faceOf = (s: number) => {
  if (s < 0) return [0, EDGE - ROUND + s, 1, 0];
  if (s < ARC) {
    const a = s / ROUND;
    return [ROUND * (Math.cos(a) - 1), EDGE - ROUND + ROUND * Math.sin(a), Math.cos(a), Math.sin(a)];
  }
  return [-ROUND - (s - ARC), EDGE, 0, 1];
};
/** The root on the edge: how far below the top its middle lies, how far toward us, how thick. */
const LIP = { down: 0.4, z: 1.14, r: 0.4 };
/**
 * Pale roots along the edges of the ground, as in the painting: a thick one IS the edge, a thinner one winds round it, others leave it in long bends and sink into the dark wood, and where the ground ends they all go down. Returns [geometry, u].
 */
export function rooted(
  all: Top[],
  seed: number,
  ways: number[][][],
  push: (x: number, y: number, z: number) => number,
): [BufferGeometry, number][] {
  const d = dice(seed + 7),
    out: [BufferGeometry, number][] = [],
    // where the clay under it swells it lies further out
    lie = (P) => {
      for (const p of P) p[2] += 0.9 * Math.max(0, push(p[0], p[1], EDGE));
      ways.push(P);
      return P;
    };
  for (const t of all) {
    const W = t.u1 - t.u0,
      deep = Math.min(t.deep, 7.5);
    if (deep < 0.9 || W < 1.8) continue;
    const small = Math.min(1, 0.45 + deep * 0.12),
      r = LIP.r * small,
      k = d() * 9,
      drop = deep - 0.4,
      sway = (y) => 0.75 * bumps(y * 0.42, k, 3),
      // where the edge is
      at = (u) => [u, t.y(u) - LIP.down * small - 0.05 - 0.05 * bumps(u * 0.4, k, 1), LIP.z + LIP.r - r + 0.05 * bumps(u * 0.5, k, 4), r * (1 + 0.13 * bumps(u * 0.35, k, 7))], // prettier-ignore
      // and over its end, down
      over_ = (side, z, R, o = 0) => {
        const u = side < 0 ? t.u0 + 0.36 + o : t.u1 - 0.36 - o,
          y = t.y(u);
        return [0.95, 2.2, 3.8, 5.6, 7.6]
          .filter((q) => q < drop + 1)
          .map((q) => [u - side * (sway(q) * step(0.9, 3, q) + 0.1 * q * step(2, 8, q)), y - q, z, R * (1 + 0.06 * q)]);
      },
      way = (o, R, shift) => {
        const P = [];
        if (t.dropL && drop > 1.4 && !shift) P.push(...over_(-1, LIP.z - 0.02 + shift, R, o).reverse());
        else P.push([t.u0 + (t.dropL ? 0.7 : -0.5), t.y(t.u0) - 0.6, 0.6, R]);
        for (let u = t.u0 + 0.95 + o; u < t.u1 - 0.9 - o; u += 1.15) P.push(shift ? wound(u) : at(u));
        if (t.dropR && drop > 1.4 && !shift) P.push(...over_(1, LIP.z - 0.02 + shift, R, o));
        else P.push([t.u1 - (t.dropR ? 0.7 : -0.5), t.y(t.u1) - 0.6, 0.6, R]);
        return lie(P);
      },
      wound = (u) => {
        const [x, y, z] = at(u),
          a = u * 0.62 + k;
        return [x, y - 0.3 * small - 0.27 * small * Math.cos(a), z + 0.06 + 0.24 * Math.sin(a), r * 0.62];
      };
    out.push(...long(way(0, r, 0), { sides: 14, every: 0.27 }));
    if (deep > 1.8) out.push(...long(way(0.55, r * 0.66, 0.12), { sides: 11, every: 0.27, grooves: 3 }));
    // those that leave it
    if (deep < 2.4 || W < 3.4) continue;
    const dir = d() > 0.4 ? 1 : -1;
    for (let u = t.u0 + 1.2 + 2.4 * d(); u < t.u1 - 1.2; u += 3 + 4 * d()) {
      const room = (dir > 0 ? t.u1 - u : u - t.u0) - 0.6,
        steep = room < 3.5 || d() < (deep > 5 ? 0.45 : 0.15),
        far = steep ? Math.min(room, 1.1 + 1.6 * d()) : Math.min(5 + 6 * d(), room),
        R = r * (0.6 + 0.55 * d()),
        here = Math.min(drop, t.at(Math.max(t.u0 + 0.1, Math.min(t.u1 - 0.1, u + dir * far))) - 0.5, t.at(u) - 0.5),
        // (some long, some short: they are not legs)
        low = steep ? here * (here > 4 ? 0.45 + (here > 6.6 ? 1.1 : 0.55) * d() : 1) : Math.min(here, 1.8 + 3.4 * d()),
        y = t.y(u) - LIP.down * small - 0.08,
        // it lies along the edge a while, inside the thick one, before it goes
        P = [[u - dir * 1.5, y + 0.02, 0.7, R * 0.6], [u - dir * 0.7, y - 0.03, 1.12, R]]; // prettier-ignore
      for (const q of steep ? [0.06, 0.2, 0.45, 0.7, 1] : [0.12, 0.3, 0.5, 0.72, 0.88, 1]) {
        const s = steep ? q : q ** 1.9 * (1.5 - 0.5 * q);
        P.push([u + dir * far * (steep ? q ** 0.6 : q) + (steep ? sway(q * 6) * q : 0), y - low * s + (steep ? 0 : 0.35 * Math.sin(q * 5 + k) * q), 1.26 + 0.1 * Math.sin(q * Math.PI) - 1.25 * step(steep ? 0.8 : 0.6, 1, q), R * (1.12 - 0.75 * step(0.5, 1, q))]); // prettier-ignore
      }
      if (low < 1.2) continue;
      lie(P);
      out.push([cord(P, { grooves: 4, every: 0.27 }), u + (dir * far) / 2]);
    }
  }
  return out;
}
/** One that is longer than a picture is made in pieces that fit, so that what is out of the picture need not be drawn. */
const long = (P, o): [BufferGeometry, number][] => [[cord(P, o), (P[0][0] + P[P.length - 1][0]) / 2]];

/** How far a point lies outside a run of wax, on the flat: tongues that hang from one line. x along the edge, s down over it. */
interface Tongue {
  x: number;
  long: number;
  r: number;
  drift: number;
}
const tongueAt = (all: Tongue[], x: number, s: number, soft: number) => {
  let q = 99;
  for (const t of all) {
    const v = Math.min(1, Math.max(0, s / t.long)),
      // wide where it begins, thin, and a drop at its end
      r = t.r * (1.25 - 0.65 * step(0, 0.7, v) + 0.32 * step(0.72, 0.97, v)),
      end = Math.min(t.long - r, Math.max(0, s));
    q = melt(q, Math.hypot(x - t.x - t.drift * v, s - end) - r, soft);
  }
  return q;
};
const [BODY, THIN, SETTLED, PALEWAX] = colours('#a5661f', '#dc9b42', '#b57c36', '#e6b766');
const waxPaint = (o, x, y, thick: number, dark: number) => {
  // the light comes through where it is thin
  const thin = step(0.3, 0.08, thick + 0.05 * bumps(x * 1.7, y * 0.8, 2));
  lay(o, BODY, THIN, thin);
  over(o, BURNT, dark);
  o.mix = thin * (1 - dark);
};
const oldWax = (o, x, y, thick: number) => {
  const thin = step(0.2, 0.05, thick);
  lay(o, SETTLED, PALEWAX, step(-0.6, 0.5, bumps(x * 1.1, y * 0.7, 4) + 1.4 * (thick - 0.12) * 4));
  o.mix = thin;
};
/** How far roots stand out over the face of the ground at a point of it: wax that comes to one runs over it. */
export const riding = (ways: number[][][], u0: number, u1: number) => {
  const all = [];
  for (const P of ways)
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1],
        b = P[i];
      if (Math.max(a[0], b[0]) > u0 - 0.6 && Math.min(a[0], b[0]) < u1 + 0.6) all.push([a, b]);
    }
  return (x: number, y: number) => {
    let out = 0;
    for (const [a, b] of all) {
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy))),
        r = (a[3] + (b[3] - a[3]) * t) * 1.12,
        d = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t) / (r * 1.35);
      if (d < 1) out = Math.max(out, a[2] + (b[2] - a[2]) * t - EDGE + r * Math.sqrt(1 - d * d));
    }
    return out;
  };
};
/** The outline of a run of wax, drawn clean: a corner of the net that lies just outside is moved onto it. Returns [x, s, how far inside]. */
const snap = (at: (x: number, s: number) => number, x: number, s: number, cell: number, to: number[]) => {
  let q = at(x, s);
  const near = q < cell * 1.3;
  if (q > -cell * 0.3 && near)
    for (let k = 0; k < 2; k++) {
      const e = 0.01,
        gx = (at(x + e, s) - q) / e,
        gy = (at(x, s + e) - q) / e,
        l = Math.max(0.5, gx * gx + gy * gy),
        m = Math.min(1, (cell * 0.8) / Math.max(1e-6, (Math.abs(q) * Math.hypot(gx, gy)) / l));
      x -= (m * gx * q) / l;
      s -= (m * gy * q) / l;
      q = at(x, s);
    }
  to[0] = x;
  to[1] = s;
  to[2] = q;
  return near && q < cell * 0.25;
};
/** Wax that has run over the edge of the ground at u, y, long ago. `wide` it is there, and at most so long. push: how the clay under it swells. */
export function spill(
  u: number,
  y: number,
  wide: number,
  long: number,
  seed: number,
  push,
  over_ = (x: number, y: number) => 0,
) {
  const d = dice(seed + 31),
    n = Math.max(2, Math.round(wide / 0.62)),
    side = d() > 0.5 ? 1 : -1,
    all: Tongue[] = [];
  for (let k = 0; k < n; k++) {
    // the longest at one side, the others shorter and shorter, but never quite
    const q = (k + 0.5) / n,
      f = side > 0 ? q : 1 - q;
    all.push({ x: (q - 0.5) * wide + 0.16 * (d() - 0.5), long: 0.75 + (long - 0.75) * Math.max(0.05, (1 - f) ** 1.3 * (0.75 + 0.5 * d()) + 0.25 * (d() - 0.35)), r: 0.17 + 0.11 * d(), drift: 0.35 * (d() - 0.5) }); // prettier-ignore
  }
  const CELL = 0.085,
    cols = Math.ceil((wide + 1.6) / CELL),
    s0 = -0.75,
    rows = Math.ceil((long + 1 - s0) / CELL),
    P = [],
    C = [],
    In = [],
    S = [],
    o = { r: 0, g: 0, b: 0, mix: 0 };
  const At = [0, 0, 0],
    out = (x, s) => {
      // the puddle on top it comes from
      const pool = (Math.hypot(x / (wide / 2 - 0.12), Math.max(0, -s - 0.02 + 0.18 * bumps(x * 1.3, seed, 1)) / 0.6) - 1) * Math.min(0.55, wide / 2), // prettier-ignore
        cover = s < 0.35 ? pool : 9;
      return melt(tongueAt(all, x, s, 0.2), cover, 0.35);
    };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      In.push(snap(out, (j - (cols - 1) / 2) * CELL, s0 + i * CELL, CELL, At));
      S.push(At[0], At[1]);
      const [x, s, q] = At,
        k = Math.min(1, Math.max(0, -q / 0.24)),
        [dy, z, ny, nz] = faceOf(s),
        X = u + x,
        thick = q < 0 ? (0.15 + 0.12 * step(0.2, 1.6, s)) * Math.sqrt(1 - (1 - k) ** 2) + 0.03 * k * bumps(x * 2.2, s * 0.7, seed) : 0, // prettier-ignore
        under = s < 0.05 ? 0 : Math.max(0, push(X, y + dy, z) * 0.95, over_(X, y + dy)) * step(0.05, 0.5, s),
        h = thick + under - 0.02;
      P.push(X, y + dy + ny * h, z + nz * h);
      oldWax(o, X, y + dy, thick);
      C.push(o.r, o.g, o.b, o.mix);
    }
  return sheet(
    P,
    C,
    rows,
    cols,
    false,
    (i) => In[i],
    (a, b) => out((S[a * 2] + S[b * 2]) / 2, (S[a * 2 + 1] + S[b * 2 + 1]) / 2) < 0.02,
  );
}
/** The wax he pulls ridges out of: it comes over a bank behind the way and runs down in tongues; at his feet it is old and dark, so that he stands out before it. */
export function pourOver(b, y0: number, top: (u: number) => number, face: (u: number, y: number) => number) {
  const d = dice(Math.round(b.u0 * 13 + b.y0)),
    W = b.u1 - b.u0,
    all: Tongue[] = [],
    H = b.y1 - y0;
  for (let u = 0.45; u < W - 0.2; u += 0.8 + 0.85 * d()) all.push({ x: u, long: Math.max(1, H * (d() < 0.4 ? 0.45 + 0.35 * d() : 0.85 + 0.4 * d())) + 0.7, r: 0.3 + 0.34 * d(), drift: 0.4 * (d() - 0.5) }); // prettier-ignore
  const CELL = Math.min(0.17, 0.1 + H * 0.02),
    cols = Math.ceil((W + 1.2) / CELL) + 1,
    rows = Math.ceil((H + 1.9) / CELL),
    P = [],
    C = [],
    In = [],
    S = [],
    o = { r: 0, g: 0, b: 0, mix: 0 };
  const At = [0, 0, 0],
    out = (x, s) =>
      melt(tongueAt(all, x, s, 0.14), Math.max(-x + 0.25 * bumps(s * 0.7, 1, W) - 0.05, x - W + 0.25 * bumps(s * 0.7, 5, W) - 0.05, s - H * 0.46 - 0.14 * H * bumps(x * 0.45, 2, W), -0.75 - s), 0.5); // prettier-ignore
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const near = snap(out, -0.6 + j * CELL, -0.8 + i * CELL, CELL, At);
      S.push(At[0], At[1]);
      const [x, s, q] = At,
        u = b.u0 + x,
        T = top(u),
        Y = s < 0 ? T - 0.05 * s * s : T - s * (1 - 0.35 * step(0.7, 0, s)),
        z = s < 0 ? face(u, T) - 0.4 + s : face(u, Y) - 0.4 * step(0.8, 0, s) ** 2,
        k = Math.min(1, Math.max(0, -q / 0.34)),
        fold = 0.09 * bumps(x * 1.5, s * 0.16, W) + 0.04 * bumps(x * 3.4, s * 0.3, W),
        thick = q < 0 ? (0.33 + fold) * Math.sqrt(1 - (1 - k) ** 2) - 0.02 : -0.02,
        down = step(0.4, 1.6, s);
      // the foot stops at the floor
      const Yf = Math.max(y0 - 0.05, Y);
      P.push(u, Yf + thick * (1 - down), z + thick * (0.35 + 0.65 * down) + (Y < y0 + 0.35 ? 0.12 : 0));
      const low = step(y0 + 3.1, y0 + 0.5, Yf);
      waxPaint(o, u, Y, thick - 0.05 * low, 0.45 * low);
      C.push(o.r, o.g, o.b, o.mix);
      In.push(Y > y0 - 0.3 && near);
    }
  return sheet(
    P,
    C,
    rows,
    cols,
    false,
    (i) => In[i],
    (a, b) => out((S[a * 2] + S[b * 2]) / 2, (S[a * 2 + 1] + S[b * 2 + 1]) / 2) < 0.02,
  );
}

// ---- far off
export interface Row {
  z: number;
  /** how high its hills go, how wide they are; how high its valleys lie */ high: number;
  wide: number;
  base: number;
  seed: number;
}
const crest = (r: Row, x: number) => {
  const a = (x + r.seed * 7.3) / r.wide,
    k = Math.floor(a),
    m = 0.6 + 0.4 * bumps(k * 3.1, r.seed, 2) + 0.4;
  return r.base + r.high * m * Math.abs(Math.sin(a * Math.PI)) ** 0.75 + 0.5 * bumps(x * 0.11, r.seed, 6);
};
const [FARDARK, FARPLUM, FARDRIFT, FARLIGHT] = colours('#3f2730', '#6d4a4c', '#94776b', '#bfa28c');
/** A row of hills that are great roots lying over each other. rise(x): how much higher the whole land lies there. Returns geometry a stretch at a time, and how high it is. */
export function hills(r: Row, x0: number, x1: number, rise: (x: number) => number) {
  const out = [],
    o = { r: 0, g: 0, b: 0, mix: 0 },
    CELL = 0.5 + -r.z * 0.012,
    LONG = 34,
    DOWN = 13;
  for (let a = x0; a < x1; a += LONG) {
    const cols = Math.round(LONG / CELL) + 1,
      rows = Math.round((DOWN * 1.35) / (CELL * 0.62)),
      P = [],
      C = [];
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const x = a + (LONG * j) / (cols - 1),
          s = (i / (rows - 1)) * DOWN * 1.35,
          top = crest(r, x) + rise(x),
          // it comes over its top toward us, and goes down
          R = 2.6,
          f = Math.min(1, s / (R * 1.57)),
          y = top - (f < 1 ? R * (1 - Math.cos((f * Math.PI) / 2)) : R + s - R * 1.57),
          z = r.z + (f < 1 ? R * Math.sin((f * Math.PI) / 2) : R + (s - R * 1.57) * 0.22),
          // great strands along it, that cross where two hills meet
          w = s * 0.62 + 1.1 * bumps(x * 0.07, s * 0.1, r.seed) + 0.5 * bumps(x * 0.2, s * 0.2, r.seed + 4),
          v = Math.abs((((w % 1) + 1) % 1) - 0.5) * 2,
          back = 1 - v * v,
          fine = bumps(x * 0.35, w * 4, r.seed);
        P.push(x, y + 0.35 * back * (1 - f), z + 0.75 * back * f);
        lay(o, FARDARK, FARPLUM, step(0, 0.5, back));
        over(o, FARDRIFT, step(0.35, 0.95, back + 0.15 * fine));
        over(o, FARLIGHT, step(0.75, 0.1, f) * step(0.3, 0.9, back));
        const k = 1 - 0.45 * step(3, 12, s);
        C.push(o.r * k, o.g * k, o.b * k, 0);
      }
    out.push(sheet(P, C, rows, cols));
  }
  return { list: out, at: (x) => crest(r, x) + rise(x) };
}
const farRoot = (o, x, y, z, c, up) => {
  lay(o, FARPLUM, FARDRIFT, step(-0.8, 0.4, c));
  over(o, FARLIGHT, 0.8 * step(0, 0.8, up) * step(-0.3, 0.6, c));
  over(o, FARDARK, 0.6 * step(-0.1, -0.9, up));
  o.mix = 0;
};
/** Enormous roots that rise out of the land and go down again. [x0, x1, height, z, thickness, foot] */
export const arches = (all: number[][]) =>
  all.map(([a, b, h, z, r, foot = -6]) => {
    const n = 13,
      P = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n,
          k = (1 - Math.abs(2 * t - 1) ** 2.6) ** 0.8; // (round at its top, never a gable)
        return [a + (b - a) * t + 1.6 * r * bumps(t * 3, a, 1) * k, foot + (h - foot) * k + r * 0.6 * bumps(t * 4, a, 5), z + 1.5 * bumps(t * 2.4, a, 9), r * (1.25 - 0.45 * k)]; // prettier-ignore
      });
    return cord(P, {
      sides: 14,
      every: 0.5 + r * 0.35,
      grooves: 6,
      deep: 0.16,
      turn: 0.35,
      paint: farRoot,
      blunt: true,
    });
  });

/** Light in a hole: bright in its middle and at its foot. */
let GLOW = null;
export const glowing = () => {
  if (GLOW) return GLOW;
  GLOW = new MeshBasicNodeMaterial();
  GLOW.colorNode = varying(attribute('skin', 'vec4')).rgb.mul(
    softNoise(positionWorld.mul(vec3(0.7, 1.6, 0.7)))
      .mul(0.22)
      .add(1),
  );
  return GLOW;
};
export interface Hole {
  x: number;
  y: number;
  z: number;
  /** half its width and height */ w: number;
  h: number;
  /** leaning, in radians */ lean?: number;
  /** how thick its lip */ lip?: number;
  /** its light: from, to, how strong. none: dark in there */ light?: [string, string, number];
  /** its lip is of the far land */ far?: boolean;
  /** how many thin roots cross it (2) */ bars?: number;
}
/** Holes with a thick lip, light in them. Returns [lips, lights], each to be joined. */
export function windows(all: Hole[]) {
  const lips = [],
    lights = [];
  for (const q of all) {
    const { x, y, z, w, h, lean = 0, light = ['#e87a30', '#ffc47a', 1.1] } = q,
      lip = q.lip ?? Math.min(w, h) * (q.far ? 0.24 : 0.3),
      c = Math.cos(lean),
      s = Math.sin(lean),
      N = 18,
      ring = (a, k) => {
        const m = 1 + 0.26 * bumps(Math.cos(a) * 1.4 + x, Math.sin(a) * 1.4, y),
          X = Math.cos(a) * w * m * k,
          // like an eye: a little pointed at both ends
          Y = Math.sin(a) * h * m * k * (1 - 0.25 * Math.abs(Math.cos(a)) ** 3);
        return [x + X * c - Y * s, y + X * s + Y * c];
      },
      loop = Array.from({ length: N + 2 }, (_, i) => {
        const a = ((i % N) / N) * Math.PI * 2 + 2.2;
        return [...ring(a, 1.06), z, lip * (1 + 0.3 * bumps(Math.cos(a) * 2, Math.sin(a) * 2, x))];
      });
    lips.push(cord(loop, { sides: 9, every: Math.max(0.12, lip * 0.7), grooves: 3, deep: 0.12, blunt: true, paint: q.far ? farRoot : rootPaint })); // prettier-ignore
    // thin roots across it
    for (let k = 0; k < (q.bars ?? (q.far ? 1 : 2)); k++) {
      const a = 1.2 + k * 1.1 + 0.6 * bumps(x, k * 3.3, 1),
        [X0, Y0] = ring(a, 1.1),
        [X1, Y1] = ring(a + Math.PI - 0.5 + 0.9 * bumps(x, k * 2.1, 8), 1.1),
        bow = 0.25 * h * bumps(x, k, 5);
      lips.push(cord([[X0, Y0, z, lip * 0.8], [(X0 + X1) / 2 + bow, (Y0 + Y1) / 2 + bow, z, lip * 0.42], [X1, Y1, z, lip * 0.85]], { sides: 8, every: Math.max(0.12, lip), grooves: 3, blunt: true, paint: q.far ? farRoot : rootPaint })); // prettier-ignore
    }
    const [A, B] = colours(light[0], light[1]),
      P = [],
      C = [],
      rows = 7;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < N; j++) {
        const k = i / (rows - 1),
          a = (j / N) * Math.PI * 2,
          [X, Y] = ring(a, k * 1.05),
          // lighter below and in the middle: the sun is low
          t = Math.min(1, Math.max(0, 0.75 - 0.5 * k - 0.35 * Math.sin(a) * k));
        P.push(X, Y, z - lip * 0.5 - 0.2 * lip * (1 - k));
        for (let n = 0; n < 3; n++) C.push((A[n] + (B[n] - A[n]) * t) * light[2] * (1 - 0.35 * k ** 3));
        C.push(0);
      }
    lights.push(sheet(P, C, rows, N, true));
  }
  // (seen from us the lights lie the wrong way round)
  for (const g of lights) flip(g);
  return [lips, lights];
}
const flip = (g) => {
  const I = g.index.array;
  for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
};
/** Light that falls in: from [x, y] down to [x1, y1], `wide` there. One mesh for all; it only adds. */
export function shafts(
  all: { from: number[]; to: number[]; wide: number; z: number }[],
  colour: string,
  power: number,
) {
  const m = new MeshBasicNodeMaterial();
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.fog = false;
  m.side = DoubleSide;
  const q = uv(),
    side = smoothstep(0, 0.42, q.x).mul(smoothstep(1, 0.58, q.x)),
    smoke = softNoise(vec3(q.x.mul(5), q.y.mul(1.2).add(time.mul(0.05)), positionWorld.z))
      .mul(0.35)
      .add(0.75);
  m.colorNode = rgb(colour)
    .mul(side)
    .mul(smoke)
    .mul(smoothstep(0, 0.9, q.y))
    .mul(smoothstep(1, 0.93, q.y))
    .mul(power);
  const list = all.map(({ from, to, wide, z }) => {
    const g = new PlaneGeometry(1, 1, 1, 8),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i),
        k = wide * (0.45 + 0.55 * t);
      p.setXYZ(i, from[0] + (to[0] - from[0]) * t + p.getX(i) * k, from[1] + (to[1] - from[1]) * t, z);
    }
    return g;
  });
  const mesh = new Mesh(join(list), m);
  mesh.renderOrder = 5;
  return mesh;
}
/**
 * Somebody who looks out of a hole: one, two or three eyes and nothing else. They follow him, blink one after the other, and are gone when he comes too near.
 * { x, y, z, r, n (how many), near: how close he may come }
 */
export function peepers(root: Group, all: { x: number; y: number; z: number; r: number; n: number; near?: number }[]) {
  const list = all.map((q, k) => {
    const g = new Group();
    root.add(g);
    const eyes = Array.from({ length: q.n }, (_, i) => {
      const e = new Group(),
        r = q.r * (i === 1 ? 1.2 : 0.95),
        b = new Mesh(ball(20), MINE.eye(k % 2 ? '#7a4a20' : '#4f7a72', k % 2 ? 0.5 : 0.36)),
        l = new Mesh(lid('slow', 1, 18), MINE.wet());
      e.position.set((i - (q.n - 1) / 2) * q.r * 2.15, i === 1 ? q.r * 0.35 : 0, 0);
      e.scale.setScalar(r);
      e.add(b, l);
      g.add(e);
      return { b, l, at: 11 + i * 3 + k * 7 };
    });
    return { ...q, near: q.near ?? 3, g, eyes, up: 1, gone: 0 };
  });
  let beat = -1;
  return (w: World, f: Frame) => {
    if (f.beat === beat) return;
    beat = f.beat;
    for (const q of list) {
      const dx = w.hero.u - q.x,
        dy = w.hero.y + 0.6 - q.y,
        far = Math.hypot(dx, dy);
      if (far > 22) continue;
      if (far < q.near) q.gone = 34;
      else if (q.gone > 0) q.gone--;
      // down at once, up again slowly: first a look, then all of it
      const want = q.gone > 12 ? 0 : q.gone > 0 ? 0.45 : 1;
      q.up += (want - q.up) * (want < q.up ? 0.75 : 0.3);
      q.g.position.set(q.x, q.y - (1 - q.up) * q.r * 2.9, q.z);
      q.g.visible = q.up > 0.04;
      const u = Math.max(-0.6, Math.min(0.6, dx / 9)),
        v = Math.max(-0.45, Math.min(0.45, -dy / 9));
      for (const [i, e] of q.eyes.entries()) {
        const t = (beat + e.at) % (47 + 9 * i),
          shut = t < 1 || t === 2 ? 0.7 : t === 1 ? 1.3 : q.gone > 0 ? 0.1 : -0.35;
        e.b.rotation.set(v, u, 0);
        e.l.rotation.x = shut;
      }
    }
  };
}
