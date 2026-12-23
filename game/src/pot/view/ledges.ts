/**
 * src/pot/view/ledges.ts: everything he can stand on. Clay flanges squeezed out of the wall by a hand, and tools left sticking in it.
 * All of them that are near each other are one mesh; what a ledge is doing (its clay, moving, cracking, gone) lives in a small table on the graphics card.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshStandardNodeMaterial,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import {
  TAU,
  clamp,
  clayOf,
  damp,
  mix,
  smooth,
  wrap,
  type Block,
  type Clay,
  type Frame,
  type Ledge,
  type Shell,
  type World,
} from '../../types';
import { WALK, wallR as wallOf } from '../../geom';
import { isGone, strain } from '../../sim';
import { GLAZE, WELL, dress, weave } from '../../view/clay';
import { ENV } from '../../view/stage';
import { holesOf, mapOf, reliefOf, type WallMap } from './map';
import { noise, ring, rng, seedOf } from '../../view/pot/util';
import { REF, wallSkin } from './wall';
const {
  Fn,
  attribute,
  cos,
  cross,
  float,
  frontFacing,
  int,
  mix: tmix,
  normalize,
  sin,
  smoothstep,
  texture,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any; // node types are more trouble than help here

const wallR = (s: Shell, y: number) => (s.flat ? 0 : wallOf(s, y));
/** One point of a swept shape. r: out from the axis. off: how far that is from the wall. at: place on its skin. */
export interface Pt {
  a: number;
  r: number;
  y: number;
  off: number;
  u: number;
  v: number;
  root: number;
  occ: number;
  ground: number;
  c: ArrayLike<number> | null;
  /** how sure we are that it is not clay: between, the edge is torn finely */ cw: number;
  rough: number;
  metal: number;
}
export class Build {
  pos: number[] = [];
  nor: number[] = [];
  lk: number[] = [];
  pl: number[] = [];
  thing: number[] = [];
  hard: number[] = [];
  idx: number[] = [];
  grids: { id: number; n: number; k: number; base: number; tube: boolean }[] = [];
  constructor(public s: Shell) {}
  private p: Pt = {
    a: 0,
    r: 0,
    y: 0,
    off: 0,
    u: 0,
    v: 0,
    root: 0,
    occ: 1,
    ground: 0,
    c: null,
    cw: 1,
    rough: 0.7,
    metal: 0,
  };
  /** A net of n+1 by k points. loop: the first and last column are the same place. tube: the first and last row are. */
  grid(id: number, n: number, k: number, f: (p: Pt, i: number, j: number) => void, loop = false, tube = false) {
    const s = this.s,
      base = this.pos.length / 3;
    this.grids.push({ id, n, k, base, tube });
    const X = new Float32Array((n + 1) * k * 3),
      root: number[] = [],
      p = this.p;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < k; j++) {
        p.root = 0;
        p.occ = 1;
        p.ground = 0;
        p.c = null;
        p.cw = 1;
        p.rough = 0.7;
        p.metal = 0;
        f(p, i, j);
        const o = (i * k + j) * 3;
        if (s.flat) {
          X[o] = s.flat.x + p.a;
          X[o + 2] = s.flat.z + p.r;
        } else {
          X[o] = p.r * Math.sin(p.a);
          X[o + 2] = p.r * Math.cos(p.a);
        }
        X[o + 1] = p.y;
        this.pos.push(X[o], X[o + 1], X[o + 2]);
        this.lk.push(id, p.root, p.occ, p.ground);
        this.pl.push(p.a, p.y, p.u, p.v);
        this.hard.push(p.off, p.rough, p.metal);
        const c = p.c;
        if (c) this.thing.push(c[0] * p.cw, c[1] * p.cw, c[2] * p.cw, p.cw);
        else this.thing.push(0, 0, 0, 0);
        root.push(p.root);
      }
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < k; j++) {
        const i0 = i > 0 ? i - 1 : loop ? n - 1 : 0,
          i1 = i < n ? i + 1 : loop ? 1 : n,
          j0 = j > 0 ? j - 1 : tube ? k - 2 : 0,
          j1 = j < k - 1 ? j + 1 : tube ? 1 : k - 1,
          A = (i0 * k + j) * 3,
          B = (i1 * k + j) * 3,
          C = (i * k + j0) * 3,
          D = (i * k + j1) * 3,
          ax = X[B] - X[A],
          ay = X[B + 1] - X[A + 1],
          az = X[B + 2] - X[A + 2],
          bx = X[D] - X[C],
          by = X[D + 1] - X[C + 1],
          bz = X[D + 2] - X[C + 2];
        let x = by * az - bz * ay,
          y = bz * ax - bx * az,
          z = bx * ay - by * ax;
        const l = Math.hypot(x, y, z) || 1,
          sg = s.side;
        x /= l;
        y /= l;
        z /= l;
        const w = smooth(0.4, 1, root[i * k + j]);
        if (w > 0 && !s.flat) {
          const a = this.pl[(base + i * k + j) * 4];
          x += (Math.sin(a) * sg - x) * w;
          y += -y * w;
          z += (Math.cos(a) * sg - z) * w;
        }
        this.nor.push(x, y, z);
        if (i < n && j < k - 1) {
          const q = base + i * k + j;
          this.idx.push(q, q + 1, q + k, q + 1, q + k + 1, q + k);
        }
      }
  }
  geometry() {
    const g = new BufferGeometry(),
      at = (n: string, a: number[], k: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(a), k));
    at('position', this.pos, 3);
    at('normal', this.nor, 3);
    at('lk', this.lk, 4);
    at('pl', this.pl, 4);
    at('hard', this.hard, 3);
    g.setAttribute(
      'thing',
      new BufferAttribute(
        Uint8Array.from(this.thing, (v) => Math.round(clamp(v, 0, 1) * 255)),
        4,
        true,
      ),
    );
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- shapes
const WOOD = [0.42, 0.235, 0.105],
  PALEWOOD = [0.58, 0.39, 0.2],
  STEEL = [0.55, 0.55, 0.56],
  RED = [0.33, 0.035, 0.025],
  INK = [0.03, 0.025, 0.03],
  COBALT = [0.025, 0.06, 0.26],
  BRISTLE = [0.33, 0.22, 0.12],
  TWINE = [0.5, 0.38, 0.22];
interface Along {
  n: number;
  loop: boolean;
  u(i: number): number;
  y(i: number): number;
  arc(i: number): number;
  /** from the nearest end */ end(i: number): number;
  len: number;
  R: number;
}
function along(s: Shell, path: [number, number][], step: number, ext: number): Along {
  const p = path,
    u0 = p[0][0],
    u1 = p[p.length - 1][0],
    loop = Math.abs(u1 - u0 - TAU) < 1e-3,
    R = s.flat ? 1 : wallR(s, (p[0][1] + p[p.length - 1][1]) / 2) + s.side * 0.5,
    e = loop ? 0 : ext / R,
    len = (u1 - u0 + 2 * e) * R,
    n = Math.max(6, Math.ceil(len / step));
  const u = (i: number) => u0 - e + ((u1 - u0 + 2 * e) * i) / n,
    y = (i: number) => {
      const x = clamp(u(i), u0, u1);
      let k = 1;
      while (k < p.length - 1 && p[k][0] < x) k++;
      return mix(p[k - 1][1], p[k][1], clamp((x - p[k - 1][0]) / Math.max(1e-6, p[k][0] - p[k - 1][0]), 0, 1));
    };
  return {
    n,
    loop,
    u,
    y,
    arc: (i) => (len * i) / n,
    end: (i) => (loop ? 1e3 : (len * Math.min(i, n - i)) / n),
    len,
    R,
  };
}

/** The default: a flange a hand squeezed out of the wall. Thumbs on top, fingers below, then smeared into the wall. */
export function flange(b: Build, id: number, l: Ledge, map: WallMap | null) {
  const s = b.s,
    A = along(s, l.path, 0.14, 0.34),
    r = rng(seedOf(l.id)),
    sd = Math.floor(r() * 1000),
    D = l.depth,
    th = 0.34 + 0.2 * r(),
    beat = 0.52 + 0.16 * r(),
    up = 0.3 + 0.25 * r(),
    K = 17,
    around = Math.max(3, Math.round(A.R * TAU)),
    nz = (u: number, f: number, y: number, k: number) => ring(u, Math.max(3, Math.round(around * f)), y, sd + k) - 0.5,
    side = s.side,
    onRim = !!s.top && l.path[0][1] > s.top[0] - 0.2,
    rel = (a: number, y: number) => (map ? reliefOf(map, a, y) : 0);
  b.grid(
    id,
    A.n,
    K,
    (p, i, j) => {
      const u = A.u(i),
        y0 = A.y(i),
        arc = A.arc(i),
        q = clamp(A.end(i) / 0.78, 0, 1),
        e = Math.sqrt(1 - (1 - q) ** 2),
        a = u * side,
        slow = nz(u, 0.28, 0, 1),
        mid = nz(u, 0.8, 0, 2),
        quick = nz(u, 1.9, 0, 3);
      // squeezes: a row of thumb dents near the lip, none quite like the next
      const t = (arc + 0.35 * mid) / beat,
        c = Math.floor(t),
        f = t - c - 0.5,
        pinch = Math.exp(-f * f * 14) * smooth(0.25, 0.75, noise(c * 1.7, sd)),
        out = Math.max(0.02, D * e * (1 + 0.2 * slow + 0.1 * mid) - 0.05 + 0.045 * quick - 0.05 * pinch),
        thick = th * (0.4 + 0.6 * e) * (1 + 0.5 * slow + 0.35 * mid) - 0.07 * pinch;
      const drag = 0.5 - 0.5 * Math.cos((arc / (beat * 1.25) + 0.7 * mid) * TAU),
        L =
          (0.85 + 0.3 * drag * (0.3 + noise(c * 2.3 + 5, sd)) + 0.7 * slow + 0.25 * mid) *
            (0.4 + 0.6 * e) *
            (side < 0 ? 0.6 : 1) +
          thick,
        Lr =
          0.62 +
          0.13 * Math.sin(u * 5 + 1) +
          0.7 *
            Math.pow(0.5 + 0.5 * Math.cos(u * 13 + 1.7 * Math.sin(u * 4)), 4) *
            (0.45 + 0.55 * Math.sin(u * 3 + 2) ** 2) +
          th,
        U = (up + 0.18 * mid + 0.12 * smooth(0.2, 0.9, drag) * noise(c * 3.1, sd + 3)) * (0.5 + 0.5 * e);
      let o = 0,
        v = 0,
        root = 0,
        occ = 1,
        gr = 0;
      switch (j) {
        case 0:
          o = -0.035;
          v = U;
          root = 1;
          break;
        case 1:
          o = 0.02;
          v = U * 0.5;
          root = 0.82;
          occ = 0.86;
          break;
        case 2:
          o = 0.08;
          v = U * 0.2;
          root = 0.45;
          occ = 0.76;
          break;
        case 3:
          o = 0.18;
          v = 0.035;
          root = 0.12;
          occ = 0.8;
          gr = 0.5;
          break;
        case 4:
          o = Math.min(0.36, out * 0.6);
          v = 0;
          occ = 0.93;
          gr = 1;
          break;
        case 5:
          o = out * 0.56;
          v = 0.0;
          gr = 1;
          break;
        case 6:
          o = out * 0.76;
          v = 0.012 - 0.045 * pinch;
          gr = 1;
          break;
        case 7:
          o = out * 0.9;
          v = 0.012 - 0.03 * pinch;
          gr = 1;
          break;
        case 8:
          o = out * 0.97;
          v = -0.035;
          gr = 0.7;
          break;
        case 9:
          o = out;
          v = -0.04 - thick * 0.42;
          break;
        case 10:
          o = out * 0.975;
          v = -0.05 - thick * 0.8;
          occ = 0.92;
          break;
        case 11:
          o = out * 0.89;
          v = -0.06 - thick * 1.08;
          occ = 0.82;
          break;
        case 12:
          o = out * 0.68;
          v = -0.08 - thick * 1.24;
          occ = 0.7;
          break;
        case 13:
          o = out * 0.42;
          v = -0.13 - thick * 1.42;
          occ = 0.62;
          root = 0.1;
          break;
        case 14:
          o = Math.min(0.24, out * 0.24) + 0.02;
          v = mix(-0.2 - thick * 1.6, -L, 0.25);
          occ = 0.66;
          root = 0.35;
          break;
        case 15:
          o = 0.055 * e + 0.01;
          v = mix(-0.2 - thick * 1.6, -L, 0.64);
          root = 0.75;
          occ = 0.85;
          break;
        default:
          o = -0.03;
          v = -L;
          root = 1;
      }
      if (j > 0 && j < 4) o = Math.min(o, out * 0.17 * j); // at the very ends it all closes into a tip
      if (onRim && j < 4) {
        o = [-0.3, -0.18, -0.02, 0.16][j];
        v = [0.02, 0.05, 0.035, 0.01][j];
        root = 0;
        occ = 1;
        gr = 1;
      }
      if (onRim && j > 13) {
        v = j === 14 ? mix(-0.2 - thick * 1.6, -Lr, 0.35) : j === 15 ? -Lr + 0.09 : -Lr - 0.03;
        o = j === 14 ? 0.2 : j === 15 ? 0.15 : -0.03;
        root = j === 16 ? 0.4 : 0;
      } /* the rim has run a little and stopped: a few fat drops, each with a round end */
      if (j > 3 && j < 13) {
        o += (j > 7 ? 0.055 : 0.02) * nz(u, 2.6, j * 0.7, 4);
        v += gr ? 0.035 * nz(u, 1.5, j * 0.6, 5) : 0.09 * nz(u, 1.7, j * 0.55, 6);
      }
      if (!onRim) o = Math.max(o, -0.035);
      if (side < 0)
        p.metal = Math.max(
          j > 3 && j < 10 ? smooth(0.5, 0.06, A.end(i)) : 0,
          j > 6 && j < 9 ? 0.4 : 0,
        ); /* the moon catches the lip, and most of all the two ends of it: he must see where it stops */
      p.a = a;
      p.y = y0 + v;
      const w = wallR(s, p.y);
      p.r = (s.flat ? 0 : w) + side * (rel(a, p.y) * smooth(0.9, 0.1, o) + o);
      p.off = o;
      p.root = root;
      p.occ = occ;
      p.ground = gr;
      p.u = a * REF;
      p.v = y0 + U - ((U + (onRim ? Lr : L)) * j) / (K - 1);
    },
    A.loop,
  );
}

type Sec = (i: number, j: number) => [number, number];
/** A solid thing lying along the wall: closed all round, with closed ends. sec: [out from the wall, up] for each point round it. */
function solid(
  b: Build,
  id: number,
  A: Along,
  k: number,
  sec: Sec,
  skin: (p: Pt, i: number, j: number, o: number, v: number) => void,
  straight = 0,
) {
  const s = b.s,
    n = A.n + 2,
    um = A.u(A.n / 2);
  b.grid(
    id,
    n,
    k + 1,
    (p, ii, jj) => {
      const i = clamp(ii - 1, 0, A.n),
        j = jj % k,
        cap = ii === 0 || ii === n;
      let [o, v] = sec(i, j);
      if (cap) {
        let mo = 0,
          mv = 0;
        for (let q = 0; q < k; q++) {
          const c = sec(i, q);
          mo += c[0] / k;
          mv += c[1] / k;
        }
        o = mix(o, mo, 0.96);
        v = mix(v, mv, 0.96);
      }
      const u = A.u(i),
        y0 = A.y(i);
      p.a = u * s.side;
      p.y = y0 + v;
      const w = s.flat ? 0 : wallR(s, y0),
        chord = straight
          ? w *
            (Math.cos(clamp((A.u(A.n) - A.u(0)) / 2, 0, 0.7)) / Math.max(0.5, Math.cos(clamp(u - um, -0.7, 0.7))) - 1) *
            straight
          : 0;
      p.r = w + s.side * o + chord * s.side;
      p.off = o;
      p.u = A.arc(i);
      p.v = jj * 0.12;
      p.ground = v > -0.06 && o > 0.1 ? 0.5 : 0;
      skin(p, i, j, o, v);
    },
    false,
    true,
  );
}
const slab = (d0: number, d1: number, h: number, r: number): [number, number][] => [
  [d0, 0],
  [mix(d0, d1, 0.5), 0],
  [d1 - r, 0],
  [d1 - r * 0.3, -r * 0.3],
  [d1, -r],
  [d1, -h + r],
  [d1 - r * 0.3, -h + r * 0.3],
  [d1 - r, -h],
  [mix(d0, d1, 0.5), -h],
  [d0, -h],
];
/** Two or three fistfuls of clay that hold a tool to the wall. */
function lumps(b: Build, id: number, A: Along, map: WallMap | null, out: number, under: number, at: number[]) {
  const s = b.s;
  if (s.id === 'out' && A.y(0) < 1.2) return;
  /* it lies on the pan and needs no holding */ at.forEach((t, n) => {
    const u = mix(A.u(0), A.u(A.n), t),
      y = A.y(Math.round(t * A.n)),
      sd = Math.floor(noise(u * 9, n) * 900),
      w = 0.42 + 0.16 * noise(n * 3, sd);
    b.grid(id, 10, 9, (p, i, j) => {
      const x = (i / 10) * 2 - 1,
        c = Math.sqrt(Math.max(0, 1 - x * x)),
        k = j / 8,
        a = (u + (x * w * (1 - 0.35 * k)) / A.R) * s.side,
        v = under + 0.03 - k * (0.95 + 0.4 * noise(x * 2, sd)) * (0.5 + 0.5 * c),
        o = (out * Math.pow(1 - k, 0.8) + 0.06) * c * (0.85 + 0.35 * noise(i * 0.6, j * 0.5 + sd)) - 0.03;
      p.a = a;
      p.y = y + v;
      p.r = wallR(s, p.y) + s.side * (o + (map ? reliefOf(map, a, p.y) : 0));
      p.off = o;
      p.u = a * REF;
      p.v = p.y;
      p.root = smooth(0.16, 0, o);
      p.occ = 0.62 + 0.3 * k;
    });
  });
}

function tool(b: Build, id: number, l: Ledge, map: WallMap | null): boolean {
  const s = b.s,
    D = l.depth,
    r = rng(seedOf(l.id)),
    sd = r() * 100;
  if ((l.look as string) === 'none') return true; // only there to stand on: something else is drawn there
  switch (l.look) {
    case 'rib': {
      // a potter's wooden rib, pushed edgeways into the wall
      const A = along(s, l.path, 0.13, 0.22),
        H = 0.24;
      solid(
        b,
        id,
        A,
        10,
        (i, j) => {
          const x = (A.arc(i) / A.len) * 2 - 1,
            e = Math.pow(Math.max(0.02, 1 - Math.pow(Math.abs(x), 3.2)), 0.55),
            d = D * 1.12 * e * (1 - 0.1 * x),
            q = slab(-0.3, Math.max(0.1, d), H * (0.75 + 0.25 * e), 0.09)[j];
          return [q[0], q[1] + 0.012 * noise(i * 0.7, j)];
        },
        (p, i, j, o, v) => {
          const g = noise(o * 9 + sd, p.u * 0.7) * 0.5 + noise(o * 31, p.u * 0.9 + sd) * 0.3 + 0.55,
            wear = v > -0.1 && o > D * 0.7 ? 1.18 : 1;
          p.c = WOOD.map((c) => c * g * wear * 1.25);
          p.rough = 0.48;
          p.occ = o < 0.12 ? 0.5 : v < -0.12 ? 0.75 : 1;
        },
        0.6,
      );
      root(b, id, A, map, H, D);
      return true;
    }
    case 'shelf': {
      const flat = !!s.flat; // the end of a worn board, on fistfuls of clay
      const A = along(s, l.path, 0.2, 0.18),
        H = 0.27;
      solid(
        b,
        id,
        A,
        10,
        (_i, j) => slab(-0.15, D * 1.05, H, 0.05)[j],
        (p, i, j, o, v) => {
          const pl = Math.floor(o / 0.52),
            g = 0.62 + 0.5 * noise(o * 14 + sd, p.u * 0.35) + 0.25 * noise(o * 40, p.u * 0.6 + sd) - 0.12 * pl;
          p.c = PALEWOOD.map((c) => c * g);
          p.rough = 0.72;
          p.occ = o < 0.1 ? 0.55 : v < -0.15 ? 0.7 : 1;
        },
        0.5,
      );
      if (!flat) lumps(b, id, A, map, D * 0.7, -H, A.len > 4 ? [0.15, 0.5, 0.85] : [0.2, 0.8]);
      return true;
    }
    case 'ruler': {
      // a wooden rule, bent round the wall and pinned with clay
      const A = along(s, l.path, 0.05, 0.12),
        H = 0.09;
      solid(
        b,
        id,
        A,
        10,
        (_i, j) => slab(0.02, D, H, 0.03)[j],
        (p, i, j, o) => {
          const m = i % 4 === 0,
            long = i % 20 === 0,
            tick = m && o > D * (long ? 0.55 : i % 20 === 12 ? 0.75 : 0.86) - 0.04 && j < 4,
            g = 0.95 + 0.2 * noise(o * 12, p.u * 0.5);
          p.c = tick ? INK : o > D * 0.97 ? STEEL : [0.6 * g, 0.38 * g, 0.12 * g];
          p.rough = 0.38;
        },
      );
      lumps(b, id, A, map, D * 0.55, -H, A.len > 4 ? [0.12, 0.5, 0.88] : [0.18, 0.82]);
      return true;
    }
    case 'brush':
    case 'needle': {
      // a big brush lying along the wall: hair, ferrule, lacquered handle
      const A = along(s, l.path, 0.12, 0.35),
        flip = r() < 0.5,
        len = A.len,
        R0 = clamp(D * 0.24, 0.17, 0.3),
        prof = (x: number) => {
          const hair = 0.24;
          return x < hair
            ? R0 * 1.25 * Math.sqrt(Math.max(0.003, Math.sin(Math.min(1, (x / hair) * 0.62 + 0.03) * Math.PI * 0.72)))
            : x < 0.38
              ? R0 * 1.02
              : R0 * (0.78 + 0.32 * Math.sin((x - 0.38) * 3.4) - 0.55 * smooth(0.6, 1, x));
        };
      solid(
        b,
        id,
        A,
        12,
        (i, j) => {
          const x = (flip ? len - A.arc(i) : A.arc(i)) / len,
            q = prof(x) * (1 + (x < 0.24 ? 0.09 * (noise(j * 2.1, i * 0.12) - 0.5) : 0)),
            w = (j / 12) * TAU;
          return [WALK + 0.02 + q * 1.15 * Math.sin(w), -q + q * Math.cos(w)];
        },
        (p, i, j) => {
          const x = (flip ? len - A.arc(i) : A.arc(i)) / len,
            g = 0.7 + 0.6 * noise(j * 1.7, i * 0.05);
          if (x < 0.15 + 0.05 * noise(j, sd)) {
            p.c = COBALT.map((c) => c * g);
            p.rough = 0.35;
          } else if (x < 0.24) {
            p.c = BRISTLE.map((c) => c * g);
            p.rough = 0.8;
          } else if (x < 0.38) {
            const band = Math.abs(((((x - 0.24) / 0.14) * 5) % 1) - 0.5) < 0.16 ? 0.6 : 1;
            p.c = STEEL.map((c) => c * band);
            p.rough = 0.28;
            p.metal = 0.9;
          } else {
            p.c = x > 0.93 ? WOOD : RED;
            p.rough = 0.25;
          }
        },
        0.25,
      );
      lumps(b, id, A, map, WALK + 0.12, -R0 * 1.5, [flip ? 0.2 : 0.8, flip ? 0.55 : 0.45]);
      return true;
    }
    case 'string': {
      // three-ply twine, its ends pushed into the clay
      const A = along(s, l.path, 0.09, 0.5),
        K = 8;
      solid(
        b,
        id,
        A,
        K,
        (i, j) => {
          const w = (j / K) * TAU,
            e = smooth(0, 0.5, A.end(i)),
            q = 0.1 * (1 + 0.28 * Math.abs(Math.cos(w * 1.5 + A.arc(i) * 7)));
          return [mix(-0.12, WALK, e) + q * Math.sin(w), -0.1 + q * Math.cos(w)];
        },
        (p, i, j) => {
          const g = 0.65 + 0.55 * Math.abs(Math.cos((j / K) * TAU * 1.5 + A.arc(i) * 7));
          p.c = TWINE.map((c) => c * g);
          p.rough = 0.9;
          p.ground = 0;
        },
      );
      lumps(b, id, A, map, 0.3, 0.1, [0.03, 0.97]);
      return true;
    }
    case 'shard': {
      // a piece of a broken plate: glaze above, raw break along the edge
      const A = along(s, l.path, 0.1, 0.15),
        H = 0.17,
        gl = [GLAZE.celadon, GLAZE.cobalt, GLAZE.honey][Math.floor(r() * 3)];
      solid(
        b,
        id,
        A,
        10,
        (i, j) => {
          const x = A.arc(i) / A.len,
            k = 5,
            t = x * k,
            c = Math.floor(t),
            jag = mix(noise(c * 5.1, sd), noise((c + 1) * 5.1, sd), t - c),
            e = Math.min(1, A.end(i) / 0.35),
            d = D * (0.82 + 0.36 * jag) * (0.55 + 0.45 * e),
            q = slab(-0.15, d, H, 0.035)[j];
          return q;
        },
        (p, i, j, o, v) => {
          const top = j < 3;
          p.c = top ? gl : j < 7 ? [0.6, 0.27, 0.12] : gl.map((c) => c * 0.8);
          p.rough = top || j > 6 ? 0.12 : 0.9;
          if (top && Math.abs(o - D * 0.62) < 0.1) p.c = [0.75, 0.74, 0.68];
          p.occ = o < 0.1 ? 0.6 : 1;
          void v;
        },
        0.4,
      );
      lumps(b, id, A, map, D * 0.35, -H, [0.3, 0.72]);
      return true;
    }
    case 'pan': {
      // the wheel head: a turned metal plate under a skin of slip
      const A = along(s, l.path, 0.2, 0),
        K = 15,
        rings = Math.max(2, D);
      b.grid(
        id,
        A.n,
        K,
        (p, i, j) => {
          const u = A.u(i),
            a = u * s.side,
            y = A.y(i),
            w = wallR(s, y),
            T = [
              [-0.2, 0.1],
              [0.03, 0.06],
              [0.16, 0.012],
              [0.3, 0],
              [0.42 * rings, 0],
              [0.46 * rings, -0.02],
              [0.5 * rings, 0],
              [0.76 * rings, 0],
              [0.8 * rings, -0.02],
              [0.84 * rings, 0],
              [rings - 0.07, 0],
              [rings, -0.06],
              [rings, -0.3],
              [rings - 0.08, -0.36],
              [rings * 0.5, -0.38],
            ][j],
            n1 = ring(a, 40, T[0] * 1.3, 11),
            n2 = ring(a, 14, T[0] * 0.8, 12),
            cl = n1 * 0.5 + n2 * 0.5 + 0.22 * smooth(1.1, 0.1, T[0]),
            clayey = smooth(0.42, 0.6, cl);
          p.a = a;
          p.r = w + s.side * T[0];
          p.y = y + T[1] + (j < 11 ? 0.02 * clayey : 0);
          p.off = T[0];
          p.u = a * REF;
          p.v = -T[0] + (j > 10 ? T[1] : 0);
          p.occ = j < 2 ? 0.6 : j < 3 ? 0.8 : j > 12 ? 0.4 : 1;
          p.ground = j < 11 && j > 2 ? 0.5 : 0;
          {
            const g = 0.75 + 0.5 * n1;
            p.cw = clamp(0.5 + ((l.clay !== 'wet' ? 0.51 : j > 11 ? 0.8 : 0.47) - cl) * 5, 0.004, 1);
            p.c = [0.34 * g, 0.32 * g, 0.3 * g];
            p.rough = 0.36;
            p.metal = 0.75;
          }
        },
        A.loop,
      );
      return true;
    }
    case 'handle': {
      // a pulled strap that leaves the wall, arches past it and comes back in: ribbed along its length, thumbed on at both ends
      const A = along(s, l.path, 0.16, 0.5),
        K = 18,
        sd2 = seedOf(l.id) % 900,
        H = 0.5;
      b.grid(
        id,
        A.n,
        K + 1,
        (p, i, jj) => {
          const j = jj % K,
            w = (j / K) * TAU,
            t = A.arc(i) / A.len,
            free = smooth(0.02, 0.3, Math.min(t, 1 - t)),
            gap = 0.3 * free - 0.14,
            tip = clamp(A.end(i) / 0.85, 0, 1),
            shut = Math.max(0.03, Math.sqrt(1 - (1 - tip) ** 2)),
            wide = (D * 1.08 - gap + 0.3 * (1 - smooth(0, 0.16, Math.min(t, 1 - t)))) * shut,
            c = Math.cos(w),
            n = Math.sin(w),
            sq = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.6),
            x = 0.5 + 0.5 * sq(n),
            rib = 0.05 * Math.cos(x * TAU * 3) * (c > 0 ? 0.6 : 1),
            H1 = H * (0.25 + 0.75 * shut) * (1 + 0.5 * (1 - free)) * (0.92 + 0.16 * noise(A.arc(i) * 0.7, sd2)),
            u = A.u(i),
            a = u * s.side;
          p.a = a;
          p.y =
            A.y(i) -
            H1 / 2 +
            (H1 / 2) * sq(c) +
            (Math.abs(c) > 0.3 ? rib : 0) +
            0.04 * (noise(A.arc(i) * 1.6, j * 0.5 + sd2) - 0.5);
          p.off = gap + wide * x;
          p.r = wallR(s, p.y) + s.side * p.off;
          p.u = a * REF;
          p.v = A.y(i) - (j <= K / 2 ? j : K - j) * 0.13;
          p.ground = c > 0.5 ? 1 : 0;
          p.occ = x < 0.12 ? 0.5 : c < -0.4 ? 0.65 : 1;
        },
        false,
        true,
      );
      return true;
    }
    case 'sponge': {
      const A = along(s, l.path, 0.16, 0.2);
      solid(
        b,
        id,
        A,
        14,
        (i, j) => {
          const w = (j / 14) * TAU,
            e = Math.sqrt(1 - (1 - Math.min(1, A.end(i) / 0.4)) ** 2) * 0.95 + 0.05,
            H = 0.62 * e,
            c = Math.cos(w),
            n = Math.sin(w),
            q = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
          return [
            D * 0.5 + D * 0.52 * e * q(n) + 0.05 * (noise(i * 1.3, j * 1.1) - 0.5),
            Math.min(0.01, -H * 0.5 + H * 0.5 * q(c)) + 0.05 * (noise(i * 1.1 + 9, j) - 0.5),
          ];
        },
        (p, i, j) => {
          const g = 0.7 + 0.5 * noise(i * 1.9, j * 1.7);
          p.c = [0.72 * g, 0.45 * g, 0.13 * g];
          p.rough = 1;
        },
      );
      return true;
    }
  }
  return false;
}
/** Clay pushed up along a thing that was stuck into the wall. */
function root(b: Build, id: number, A: Along, map: WallMap | null, H: number, _D: number) {
  const s = b.s;
  b.grid(id, A.n, 7, (p, i, j) => {
    const u = A.u(i),
      a = u * s.side,
      e = smooth(0, 0.3, A.end(i)),
      n = noise(A.arc(i) * 2.1, 3),
      t = [
        [-0.03, 0.3],
        [0.06, 0.12],
        [0.13, 0.03],
        [0.16, -H * 0.5],
        [0.13, -H - 0.05],
        [0.06, -H - 0.2],
        [-0.03, -H - 0.42],
      ][j];
    p.a = a;
    p.y = A.y(i) + t[1] * (0.7 + 0.6 * n);
    p.off = t[0] * e * (0.7 + 0.7 * n);
    p.r = wallR(s, p.y) + s.side * (p.off - 0.01 + (map ? reliefOf(map, a, p.y) : 0));
    p.u = a * REF;
    p.v = p.y;
    p.root = Math.abs(j - 3) / 3;
    p.occ = 0.8;
  });
}

function block(b: Build, id: number, l: Block, map: WallMap | null) {
  const s = b.s,
    H = l.y1 - l.y0,
    A = along(
      s,
      [
        [l.u0, l.y1],
        [l.u1, l.y1],
      ],
      0.16,
      0,
    ),
    sd = seedOf(l.id) % 997,
    D = l.depth,
    c0 = Math.min(0.16, H * 0.3, D * 0.3),
    wood = l.look === 'shelf' || l.look === 'rib' || l.look === 'ruler',
    N = Math.max(2, Math.round(H / 0.3)),
    K = 6 + N + 5;
  // where another one just like it goes on, there is no end: a ring made of two halves shows no gap
  const joins = (u: number) =>
      s.blocks.some(
        (o) =>
          o !== l &&
          !o.group &&
          !l.group &&
          o.clay === l.clay &&
          Math.abs(o.y1 - l.y1) < 0.01 &&
          Math.abs(o.y0 - l.y0) < 0.01 &&
          o.depth === l.depth &&
          (Math.abs(wrap(o.u0 - u)) < 1e-3 || Math.abs(wrap(o.u1 - u)) < 1e-3),
      ),
    at0 = joins(l.u0),
    at1 = joins(l.u1);
  b.grid(id, A.n + 2, K, (p, ii, j) => {
    const i = clamp(ii - 1, 0, A.n),
      on = i < A.n / 2 ? at0 : at1,
      cap = !on && (ii === 0 || ii === A.n + 2),
      near = on ? 1 : Math.min(1, A.end(i) / 0.16),
      rough = on ? smooth(0, 0.6, A.end(i)) : 1,
      in1 = (1 - Math.sqrt(1 - (1 - near) ** 2)) * 0.14,
      u = A.u(i),
      a = u * s.side;
    let o: number,
      v: number,
      gr = 0,
      rt = 0;
    if (j === 0) {
      o = -0.03;
      v = 0.12;
      rt = 1;
    } else if (j === 1) {
      o = 0.1;
      v = 0.01;
      gr = 0.7;
      rt = 0.3;
    } else if (j === 2) {
      o = D * 0.55;
      v = 0;
      gr = 1;
    } else if (j === 3) {
      o = D - c0;
      v = 0;
      gr = 1;
    } else if (j === 4) {
      o = D - c0 * 0.3;
      v = -c0 * 0.3;
      gr = 0.4;
    } else if (j < 5 + N) {
      o = D;
      v = -c0 - ((H - 2 * c0) * (j - 5)) / (N - 1 || 1);
    } else if (j === 5 + N) {
      o = D - c0 * 0.3;
      v = -H + c0 * 0.3;
    } else if (j === 6 + N) {
      o = D - c0;
      v = -H;
    } else if (j === 7 + N) {
      o = D * 0.5;
      v = -H;
    } else if (j === 8 + N) {
      o = 0.1;
      v = -H - 0.03;
      rt = 0.4;
    } else {
      o = -0.03;
      v = -H - 0.2;
      rt = 1;
    }
    if (cap) {
      o = Math.max(-0.05, o * 0.02 - 0.05);
    } else if (!rt) {
      o -= in1 + 0.1 * (noise(A.arc(i) * 1.4, j * 0.5 + sd) - 0.5) * (wood ? 0.1 : rough);
      if (v < 0) v += 0.05 * (noise(A.arc(i) * 1.7 + 9, j * 0.6 + sd) - 0.5) * (wood ? 0 : rough);
      if (v > -0.1) v -= in1 * 0.5;
    }
    p.a = a;
    p.y = l.y1 + v;
    p.r = wallR(s, p.y) + s.side * (o + (map ? reliefOf(map, a, p.y) * smooth(0.9, 0.1, o) : 0));
    p.off = o;
    p.u = a * REF;
    p.v = l.y1 - j * 0.2;
    p.root = rt;
    p.ground = gr;
    p.occ = o < 0.15 ? 0.75 : v < -H + 0.1 ? 0.6 : 1;
    if (wood) {
      const g = 0.7 + 0.5 * noise(p.y * 8, A.arc(i) * 0.5);
      p.c = WOOD.map((c) => c * g);
      p.rough = 0.6;
    }
  });
}
/** Clay rolled round the mouth of a hole. */
function mouth(b: Build, id: number, u: number, y: number, map: WallMap | null) {
  const s = b.s,
    N = 40,
    K = 9,
    a0 = u * s.side,
    sd = Math.floor(u * 50 + y * 7),
    R = wallR(s, y);
  b.grid(
    id,
    N,
    K,
    (p, i, j) => {
      const w = (i / N) * TAU * s.side,
        c = Math.cos(w),
        n = Math.sin(w),
        W = noise(c * 1.6 + 9, n * 1.6 + sd),
        t = [
          [0.8, -1.2],
          [0.86, -0.5],
          [0.89, -0.12],
          [0.95, 0.1],
          [1.05, 0.17 + 0.1 * W],
          [1.17, 0.13 + 0.06 * W],
          [1.28, 0.05],
          [1.4, 0.0],
          [1.52, -0.04],
        ][j],
        q = t[0] * (0.95 + 0.14 * W),
        a = a0 + (c * q) / R;
      p.a = a;
      p.y = y + 0.42 + n * q * 1.04;
      p.r = wallR(s, p.y) + s.side * (t[1] + (j > 5 && map ? reliefOf(map, a, p.y) * smooth(5, 7, j) : 0));
      p.off = 0;
      p.u = a * REF;
      p.v = p.y + (j < 5 ? (5 - j) * 0.15 : 0);
      p.root = smooth(5, 7, j);
      p.occ = [0.05, 0.2, 0.55, 0.9, 1, 1, 1, 1, 1][j];
    },
    true,
  );
}

// ---------------------------------------------------------------- the table and the mesh
const STATE: Record<Clay, number> = { wet: 0, firm: -1, dry: 1, fired: 2, glazed: 3 };
interface Row {
  id: string;
  l: { id: string; clay: Clay; group?: string };
  y: number;
  st: Vector4;
  mv: Vector4;
  gl: Vector4;
  lean: Vector4;
  gone: number;
  home: number;
  white: boolean;
}
/** Inside, the near side of the pot is cut away with all that hangs on it. Where a ledge runs into that cut, we see what it is made of: solid clay, dragged by the wire. */
const SPAN = 1.74;
class Cuts {
  mesh: Mesh;
  private secs: {
    id: number;
    a0: number;
    a1: number;
    n: number;
    k: number;
    tube: boolean;
    a: Float32Array;
    r: Float32Array;
    y: Float32Array;
  }[] = [];
  private at: BufferAttribute;
  private skin: BufferAttribute;
  private last = 9;
  private static MAX = 2600;
  constructor(
    private s: Shell,
    map: WallMap,
    builds: Build[],
  ) {
    for (const b of builds)
      for (const g of b.grids) {
        // only what is swept along the wall has a section: every row of it at one angle
        const { n, k, base } = g;
        let ok = true;
        for (let i = 0; i <= n && ok; i += 3)
          for (let j = 1; j < k; j++)
            if (Math.abs(b.pl[(base + i * k + j) * 4] - b.pl[(base + i * k) * 4]) > 1e-5) {
              ok = false;
              break;
            }
        if (!ok) continue;
        const a = new Float32Array(n + 1),
          r = new Float32Array((n + 1) * k),
          y = new Float32Array((n + 1) * k);
        for (let i = 0; i <= n; i++) {
          a[i] = b.pl[(base + i * k) * 4];
          for (let j = 0; j < k; j++) {
            const o = (base + i * k + j) * 3;
            r[i * k + j] = Math.hypot(b.pos[o], b.pos[o + 2]);
            y[i * k + j] = b.pos[o + 1];
          }
        }
        this.secs.push({ id: g.id, a0: Math.min(a[0], a[n]), a1: Math.max(a[0], a[n]), n, k, tube: g.tube, a, r, y });
      }
    const g = new BufferGeometry();
    this.at = new BufferAttribute(new Float32Array(Cuts.MAX * 3), 3);
    this.skin = new BufferAttribute(new Float32Array(Cuts.MAX * 4), 4);
    this.at.setUsage(DynamicDrawUsage);
    this.skin.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.at);
    g.setAttribute('skin', this.skin); // skin: angle, height, which end of the cut, how deep in the clay
    const m = new MeshStandardNodeMaterial(),
      q: any = varying(attribute('skin', 'vec4')),
      P: any = varying(attribute('position', 'vec3')),
      T = normalize(vec3(cos(q.x), 0, sin(q.x).negate())),
      N = T.mul(q.z),
      r = P.xz.length();
    m.side = DoubleSide;
    void map;
    dress(m, {
      N,
      T: vec3(sin(q.x), 0, cos(q.x)),
      B: vec3(0, 1, 0),
      at: vec2(r, q.y.add(q.x.mul(3))),
      slope: vec2(
        sin(q.y.mul(21).add(sin(r.mul(5)).mul(1.4))).mul(0.16),
        sin(r.mul(11).add(sin(q.y.mul(6)))).mul(0.18),
      ),
      cav: sin(q.y.mul(21).add(sin(r.mul(5)).mul(1.4))).mul(0.3),
      tone: float(0.25),
      occ: smoothstep(-0.25, 0.3, q.w).mul(0.45).add(0.55),
      state: vec4(0.12, 0, 0, 0),
      env: ENV.well,
    });
    m.emissiveNode = (m.emissiveNode as any)
      .add(vec3(0.03, 0.042, 0.056))
      .add(vec3(0.05, 0.075, 0.1).mul(smoothstep(0.1, 0.0, q.w)));
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    g.setDrawRange(0, 0);
  }
  update(cam: number, rows: Row[], camY: number, reach: number) {
    let o = 0;
    const moving = rows.some((q) => q.mv.y !== 0 || q.mv.x !== 0 || (q.gone > 0 && q.gone < 1));
    if (!moving && Math.abs(cam - this.last) < 1e-5) return;
    this.last = cam;
    const P = this.at.array as Float32Array,
      S = this.skin.array as Float32Array;
    const put = (a: number, r: number, y: number, e: number, w: number) => {
      P[o * 3] = Math.sin(a) * r;
      P[o * 3 + 1] = y;
      P[o * 3 + 2] = Math.cos(a) * r;
      S[o * 4] = a;
      S[o * 4 + 1] = y;
      S[o * 4 + 2] = e;
      S[o * 4 + 3] = w;
      o++;
    };
    for (const c of this.secs) {
      const row = rows[c.id],
        mv = row.mv;
      if (row.gone > 0.02 || Math.abs(row.y + mv.y - camY) > reach + 3) continue;
      for (const e of [-1, 1])
        for (let turn = -1; turn <= 1; turn++) {
          const cut = cam + e * (SPAN + 0.002),
            th = cut - mv.x + turn * TAU;
          if (th <= c.a0 || th >= c.a1 || o + c.k * 6 > Cuts.MAX) continue;
          const dir = c.a[c.n] > c.a[0] ? 1 : -1;
          let i = 0,
            j = c.n;
          while (j - i > 1) {
            const m = (i + j) >> 1;
            if ((c.a[m] - th) * dir <= 0) i = m;
            else j = m;
          }
          const f = clamp((th - c.a[i]) / (c.a[j] - c.a[i] || 1), 0, 1),
            k = c.k,
            r = (q: number) => mix(c.r[i * k + q], c.r[j * k + q], f),
            y = (q: number) => mix(c.y[i * k + q], c.y[j * k + q], f),
            in1 = (yy: number) => wallR(this.s, yy) + 0.3;
          let mr = 0,
            my = 0;
          if (c.tube)
            for (let q = 0; q < k - 1; q++) {
              mr += r(q) / (k - 1);
              my += y(q) / (k - 1);
            }
          for (let q = 0; q < k - 1; q++) {
            const r0 = r(q) + mv.z,
              y0 = y(q),
              r1 = r(q + 1) + mv.z,
              y1 = y(q + 1),
              dy = mv.y;
            if (c.tube) {
              put(cut, r0, y0 + dy, e, 0);
              put(cut, r1, y1 + dy, e, 0);
              put(cut, mr + mv.z, my + dy, e, 0.2);
            } else {
              const w0 = Math.max(r0, in1(y0 + dy)),
                w1 = Math.max(r1, in1(y1 + dy));
              put(cut, r0, y0 + dy, e, 0);
              put(cut, r1, y1 + dy, e, 0);
              put(cut, w0, y0 + dy, e, w0 - r0);
              put(cut, r1, y1 + dy, e, 0);
              put(cut, w1, y1 + dy, e, w1 - r1);
              put(cut, w0, y0 + dy, e, w0 - r0);
            }
          }
        }
    }
    this.mesh.geometry.setDrawRange(0, o);
    this.at.needsUpdate = this.skin.needsUpdate = true;
  }
}
export class Ledges {
  rows: Row[] = [];
  meshes: { mesh: Mesh; lo: number; hi: number; moves: boolean; rim: boolean; a: number; half: number }[] = [];
  mat: MeshStandardNodeMaterial;
  private table: Vector4[] = [];
  private pours: { group: string; v: Vector4 }[] = [];
  private cuts: Cuts | null = null;
  constructor(
    public s: Shell,
    w: World,
  ) {
    const map = s.flat ? null : mapOf(s),
      all: { l: Ledge | Block; y: number; make(b: Build, id: number): void }[] = [];
    // glaze spilt over the rim is no ledge of its own: it is a skin on the rim's clay, with an edge that runs
    const rimL = s.ledges.find((l) => l.group === 'rim'),
      spilt = (l: Ledge) =>
        !!rimL && l !== rimL && l.clay === 'glazed' && !!l.group && Math.abs(l.path[0][1] - rimL.path[0][1]) < 0.3;
    for (const l of s.ledges)
      if (spilt(l)) {
        const a = l.path[0][0],
          b = l.path[l.path.length - 1][0];
        this.pours.push({
          group: l.group!,
          v: new Vector4(((a + b) / 2) * s.side, ((b - a) / 2) * wallR(s, l.path[0][1]), 0, 0),
        });
      }
    for (const l of s.ledges)
      if (!spilt(l))
        all.push({
          l,
          y: l.path.reduce((q, p) => q + p[1], 0) / l.path.length,
          make: (b, id) => {
            if (!tool(b, id, l, map)) flange(b, id, l, map);
          },
        });
    for (const l of s.blocks)
      if ((l.look as string) !== 'none') all.push({ l, y: (l.y0 + l.y1) / 2, make: (b, id) => block(b, id, l, map) });
    if (!s.flat)
      for (const q of holesOf(w.level, s))
        all.push({
          l: { id: `hole-${q.id}`, clay: s.clay } as any,
          y: q.y,
          make: (b, id) => mouth(b, id, q.u, q.y, map),
        });
    const chunks = new Map<string, Build>(),
      spans = new Map<string, [number, number]>();
    all.forEach((q, id) => {
      const st = new Vector4(0, 0, 0, 0),
        mv = new Vector4(0, 0, 0, 0),
        gl = new Vector4(...GLAZE[(['celadon', 'honey', 'cobalt'] as const)[seedOf(q.l.id) % 3]], 0);
      const isRim = q.l.group === 'rim' && this.pours.length > 0,
        lean = new Vector4(0, q.y, isRim ? 1 : 0, 0);
      if (isRim) gl.set(...GLAZE.white, 0);
      this.table.push(st, mv, gl, lean);
      this.rows.push({
        id: q.l.id,
        l: q.l,
        y: q.y,
        st,
        mv,
        gl,
        lean,
        gone: 0,
        home: s.flat ? 0 : wallR(s, q.y),
        white: false,
      });
      const c = STATE[clayOf(w, q.l)];
      if (c >= 0) st.setComponent(c, 1);
      const long = 'path' in q.l && q.l.path[q.l.path.length - 1][0] - q.l.path[0][0] > 2.4,
        um =
          'path' in q.l
            ? (q.l.path[0][0] + q.l.path[q.l.path.length - 1][0]) / 2
            : 'u0' in q.l
              ? (q.l.u0 + q.l.u1) / 2
              : 0,
        key = s.flat
          ? 'flat'
          : q.l.group
            ? q.l.group === 'rim'
              ? 'move-rim'
              : 'move'
            : long || q.l.id.startsWith('hole')
              ? `long${Math.floor(q.y / 9)}`
              : `${Math.floor(q.y / 9)}/${Math.floor((wrap(um) / TAU + 0.5) * 2.999)}`,
        b = chunks.get(key) ?? new Build(s),
        n0 = b.pos.length;
      chunks.set(key, b);
      q.make(b, id);
      const sp = spans.get(key) ?? [1e9, -1e9];
      for (let k = n0 + 1; k < b.pos.length; k += 3) {
        sp[0] = Math.min(sp[0], b.pos[k]);
        sp[1] = Math.max(sp[1], b.pos[k]);
      }
      spans.set(key, sp);
    });
    if (!this.table.length) for (let k = 0; k < 4; k++) this.table.push(new Vector4(0, 0, 0, 0));
    this.mat = ledgeMaterial(
      s,
      map,
      uniformArray(this.table as any),
      this.pours.length ? uniformArray(this.pours.map((p) => p.v) as any) : null,
      this.pours.length,
    );
    if (s.side < 0 && map) this.cuts = new Cuts(s, map, [...chunks.values()]);
    for (const [key, b] of chunks) {
      const mesh = new Mesh(b.geometry(), this.mat),
        sp = spans.get(key)!;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = !key.startsWith('move');
      if (mesh.frustumCulled) mesh.geometry.boundingSphere!.radius += 0.3;
      const third = /^-?\d+\/(\d)$/.exec(key);
      this.meshes.push({
        mesh,
        lo: sp[0],
        hi: sp[1],
        moves: key.startsWith('move'),
        rim: key === 'move-rim',
        a: third ? ((Number(third[1]) + 0.5) / 3 - 0.5) * TAU * s.side : 0,
        half: third ? TAU / 6 + 0.75 : 9,
      });
    }
  }
  /** Is anything that travels in the picture just now? The rim is a net of its own. */
  private near(w: World, f: Frame, rim: boolean) {
    for (const q of this.rows) {
      if (!q.l.group || (q.l.group === 'rim') !== rim) continue;
      const g = w.groups[q.l.group];
      if (Math.abs(q.y + (g?.dy ?? 0) - f.cam.y) < f.cam.view * 0.72 + 2.5) return true;
    }
    return false;
  }
  update(w: World, f: Frame) {
    const s = this.s,
      cam = f.cam,
      reach = cam.view * 0.72 + 1.5;
    for (const c of this.meshes)
      c.mesh.visible = c.moves
        ? this.near(w, f, c.rim)
        : !!s.flat ||
          (c.lo < cam.y + reach &&
            c.hi > cam.y - reach &&
            Math.abs(wrap(c.a - cam.a)) < c.half + (s.side > 0 ? 1.75 : 1.85));
    const up = w.groups.rim?.dy ?? 0;
    for (const p of this.pours) {
      const on = Math.abs((w.groups[p.group]?.dy ?? -200) - up) < 2 ? 1 : 0;
      p.v.z = damp(p.v.z, on, on ? 1.1 : 3, f.dt);
      if (!f.dt) p.v.z = on;
    }
    for (const q of this.rows) {
      const g = q.l.group ? w.groups[q.l.group] : undefined,
        now = clayOf(w, q.l),
        c = STATE[now],
        gone = isGone(w, q.id);
      if (w.clay[q.id] === 'glazed' && !q.white) {
        q.white = true;
        q.gl.set(...GLAZE.white, q.gl.w);
      }
      const v = q.st,
        slow = 1 - Math.exp(-f.dt * 1.6);
      v.x += ((c === 0 ? 1 : 0) - v.x) * slow;
      v.y += ((c === 1 ? 1 : 0) - v.y) * slow;
      v.z += ((c === 2 ? 1 : 0) - v.z) * slow;
      v.w += ((c === 3 ? 1.05 : 0) - v.w) * slow;
      q.gone = gone ? 1 : damp(q.gone, 0, 5, f.dt);
      const st = now === 'dry' ? strain(w, q.id) : 0;
      q.gl.w = damp(q.gl.w, gone ? 1 : st, st > q.gl.w ? 30 : 6, f.dt);
      const dy = g?.dy ?? 0;
      q.lean.x = dy && !s.flat ? wallR(s, q.y + dy) - wallR(s, q.y + dy - 1) - (q.home - wallR(s, q.y - 1)) : 0;
      /* where the wall slopes otherwise, the skirt still hugs it */ q.mv.set(
        (g?.du ?? 0) * s.side,
        dy - (st > 0 ? st * 0.05 + 0.018 * st * Math.sin(f.beat * 2.4) : 0),
        dy && !s.flat ? wallR(s, q.y + dy) - q.home : 0,
        smooth(0, 1, q.gone),
      );
    }
    this.cuts?.update(cam.a, this.rows, cam.y, reach);
  }
  /** A net for each cut face, or nothing. It hangs on the first of the ledge nets, so it comes and goes with the inside of the pot. */
  get extra(): Mesh | null {
    return this.cuts?.mesh ?? null;
  }
}
function ledgeMaterial(
  s: Shell,
  map: WallMap | null,
  table: any,
  pours: any = null,
  nPours = 0,
): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  m.side = DoubleSide;
  const side = s.side,
    lk: any = attribute('lk', 'vec4'),
    pl: any = attribute('pl', 'vec4'),
    hd: any = attribute('hard', 'vec3'),
    P: any = attribute('position', 'vec3'),
    N0: any = attribute('normal', 'vec3');
  const vN: any = varying(vec3(), 'lN'),
    vT: any = varying(vec3(), 'lT'),
    vA: any = varying(vec4(), 'lA'),
    vK: any = varying(vec4(), 'lK'),
    vS: any = varying(vec4(), 'lS'),
    vG: any = varying(vec4(), 'lG'),
    thing: any = varying(attribute('thing', 'vec4'), 'lC'),
    vH: any = varying(hd.yz, 'lH'),
    vR: any = varying(vec4(), 'lR');
  m.positionNode = Fn(() => {
    const i = int(lk.x.add(0.5)).mul(4).toVar(),
      le: any = table.element(i.add(3)).toVar(),
      mv: any = table.element(i.add(1)).toVar(),
      g: any = table.element(i.add(2)).toVar();
    vS.assign(table.element(i));
    vG.assign(g);
    vR.assign(vec4(le.zy, mv.xy));
    vK.assign(vec4(lk.yzw, mv.w));
    vA.assign(vec4(pl.x, pl.y, pl.zw));
    const c = cos(mv.x).toVar(),
      n = sin(mv.x).toVar(),
      turn = (v: any) => vec3(v.x.mul(c).add(v.z.mul(n)), v.y, v.z.mul(c).sub(v.x.mul(n))),
      rad = s.flat ? vec3(0, 0, 1) : vec3(sin(pl.x), 0, cos(pl.x)),
      pull = mv.z
        .add(P.y.sub(le.y).min(0).mul(le.x).mul(lk.y.mul(0.5).add(0.5)))
        .sub(hd.x.add(0.09).mul(mv.w).mul(side));
    const p: any = P.add(rad.mul(pull)).add(
      vec3(0, mv.y.mul(lk.y.mul(mv.w.lessThan(0.001).select(0, 1)).oneMinus()), 0),
    );
    vN.assign(turn(N0));
    vT.assign(turn(s.flat ? vec3(1, 0, 0) : vec3(cos(pl.x), 0, sin(pl.x).negate())));
    return turn(p);
  })();
  // inside, the near wall was cut away with everything that hung on it. Where we see into a ledge from behind its own skin, we are looking at the cut: solid raw clay
  const over: any = vA.x.sub(WELL.a),
    cut: any = side < 0 ? frontFacing.select(float(0), float(1)).toVar() : null,
    whole: any = cut ? cut.oneMinus() : float(1),
    T = normalize(vT),
    N: any = (cut ? normalize(tmix(normalize(vN), T.mul(sin(over).sign()), cut)) : normalize(vN)).toVar(),
    B = cut ? tmix(cross(N, T).mul(side), vec3(0, 1, 0), cut) : cross(N, T).mul(side),
    root = vK.x;
  if (side < 0) m.maskNode = cos(over).greaterThan(Math.cos(SPAN)); // the near wall is cut away, and what hangs on it
  if (map) {
    const a = vA.x,
      spill = (st: any) => {
        if (!pours) return st;
        let f: any = float(0);
        const R = 4.65,
          wv = weave(),
          n: any = texture(wv, vec2(a.mul(R / 6), 0.37)).w,
          n2: any = texture(wv, vec2(a.mul(R / 4), vA.y.mul(0.12))).w.sub(0.5),
          run = n.sub(0.4).max(0).mul(2.6).pow(1.6).mul(1.9).add(0.14),
          down = vR.y.sub(vA.y);
        for (let i = 0; i < nPours; i++) {
          const p: any = pours.element(i),
            d = a.sub(p.x),
            x = sin(d.mul(0.5))
              .abs()
              .mul(2 * R)
              .add(n2.mul(0.35));
          f = f.max(
            smoothstep(p.y.mul(p.z.mul(0.7).add(0.3)).add(0.3), p.y.mul(p.z.mul(0.7).add(0.3)).sub(0.3), x)
              .mul(smoothstep(0.18, -0.12, down.sub(run.mul(p.z)).add(n2.mul(0.25))))
              .mul(smoothstep(0, 0.25, p.z)),
          );
        }
        return vec4(st.xyz, st.w.max(f.mul(1.05).mul(vR.x)));
      },
      k = wallSkin(map, a, vA.y, vA.w.min(map.m0 + map.high)),
      far = root.mul(0.4).add(0.6),
      blend = root.mul(root);
    dress(m, {
      N,
      T,
      B,
      at: vA.zw,
      cloud: vec2(a.mul(REF), vA.y),
      slope: k.slope.mul(far),
      cav: k.cav.mul(far),
      tone: k.tone,
      occ: cut ? tmix(vK.y.mul(tmix(float(1), k.occ, root)), float(1), cut) : vK.y.mul(tmix(float(1), k.occ, root)),
      state: spill(tmix(vS, vec4(k.wet, k.dry, 0, 0), blend)),
      glow: side < 0 ? k.paint : undefined,
      frost: { side, a: a.add(vR.z), y: vA.y.add(vR.w) },
      glaze: vG.xyz,
      strain: vG.w.mul(root.oneMinus()),
      paint: s.id === 'out' ? k.paint.mul(root) : undefined,
      thing: cut ? thing.mul(whole) : thing,
      hard: vH,
      ground: vK.z.mul(whole),
      env: side < 0 ? ENV.well : undefined,
    });
    if (cut)
      m.emissiveNode = (m.emissiveNode as any)
        .add(vec3(0.1, 0.155, 0.21).mul(vH.y).mul(thing.w.oneMinus()).mul(whole))
        .add(vec3(0.02, 0.026, 0.034).mul(cut));
  } else
    dress(m, {
      N,
      T,
      B,
      at: vA.zw,
      slope: vec2(0),
      cav: float(0),
      tone: float(0),
      occ: vK.y,
      state: vS,
      glaze: vG.xyz,
      thing,
      hard: vH,
      ground: vK.z,
    });
  return m;
}
