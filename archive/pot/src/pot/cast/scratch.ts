/**
 * A line scratched into clay with a point, and the brushed dark slip it is scratched through.
 * A drawing is a list of strokes in units (x to the right, y up). ink() makes it ready once; after that it is only laid down.
 * Every drawing we can see is in one mesh (a Book, one draw); each has its own Plate in it, and only what changed is laid down again.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshStandardNodeMaterial,
  Vector4,
  type Object3D,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { wallR } from '../../core/geometry';
import { clamp } from '../../core/math';
import type { Shell } from '../../core/level';
import { detail, frostAt } from '../../render/clay';
import { relief } from '../view/map';
import { gap, type Bar } from './walls';
const {
  atan,
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  clamp: tclamp,
  cos: tcos,
  float,
  int,
  length,
  max: tmax,
  mix: tmix,
  modelViewMatrix,
  modelWorldMatrix,
  normalize,
  positionGeometry,
  positionLocal,
  sin: tsin,
  smoothstep,
  texture,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any; // shading sums, untyped on purpose

/** p: x, y, x, y ... already smooth enough to join with straight lines. w: how wide the point is, in units. */
export interface Stroke {
  p: number[];
  w: number;
  /** how hard it was pressed, 0..1 */ d?: number;
  /** when it is drawn, 0..1 */ o?: number;
  /** which way the ends thin out: both (default), none, start, end */ e?: 0 | 1 | 2 | 3;
}
export type Drawing = Stroke[];

const TABLE = Float32Array.from({ length: 4096 }, (_, i) => {
  const s = Math.sin(i * 127.1 + 3.3) * 43758.5453;
  return s - Math.floor(s);
});
const hash = (x: number, y = 0) => TABLE[(Math.floor(x) * 57 + Math.floor(y * 131.7)) & 4095];
export const noise = (x: number, y = 0) => {
  const i = Math.floor(x),
    f = x - i,
    u = f * f * (3 - 2 * f);
  return hash(i, y) * (1 - u) + hash(i + 1, y) * u;
};

/** A smooth line through a few points (centripetal enough for hands). `close` joins the ends. */
export function curve(q: number[], step = 0.036, close = false): number[] {
  const n = q.length / 2,
    out: number[] = [],
    P = (i: number): [number, number] => {
      const k = close ? ((i % n) + n) % n : clamp(i, 0, n - 1);
      return [q[k * 2], q[k * 2 + 1]];
    };
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const a = P(i - 1),
      b = P(i),
      c = P(i + 1),
      d = P(i + 2),
      L = Math.hypot(c[0] - b[0], c[1] - b[1]),
      m = Math.max(1, Math.min(14, Math.max(L > 0.03 ? 3 : 1, Math.ceil(L / step))));
    for (let k = 0; k < m; k++) {
      const t = k / m,
        t2 = t * t,
        t3 = t2 * t;
      for (const j of [0, 1])
        out.push(
          0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3),
        );
    }
  }
  out.push(...P(close ? 0 : n - 1));
  return out;
}
export const line = (...q: number[]): number[] => {
  const out: number[] = [];
  for (let i = 0; i + 3 < q.length; i += 2) {
    const [x, y, X, Y] = q.slice(i, i + 4),
      m = Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / 0.08));
    for (let k = 0; k < m; k++) out.push(x + ((X - x) * k) / m, y + ((Y - y) * k) / m);
  }
  out.push(q[q.length - 2], q[q.length - 1]);
  return out;
};
/** Part of an ellipse, from angle a to b. */
export const arc = (x: number, y: number, rx: number, ry = rx, a = 0, b = Math.PI * 2 + 0.25, turn = 0): number[] => {
  const n = Math.max(6, Math.ceil((Math.abs(b - a) * Math.max(rx, ry)) / 0.035)),
    c = Math.cos(turn),
    s = Math.sin(turn),
    out: number[] = [];
  for (let i = 0; i <= Math.min(n, 40); i++) {
    const t = a + ((b - a) * i) / Math.min(n, 40),
      X = Math.cos(t) * rx,
      Y = Math.sin(t) * ry;
    out.push(x + X * c - Y * s, y + X * s + Y * c);
  }
  return out;
};
/** Move, scale and flip a finished drawing. */
export const put = (d: Drawing, x: number, y: number, k = 1, flip = 1, o0 = 0, o1 = 1): Drawing =>
  d.map((s) => ({
    ...s,
    w: s.w * (0.4 + 0.6 * k),
    o: o0 + (o1 - o0) * (s.o ?? 0),
    p: s.p.map((v, i) => (i & 1 ? y + v * k : x + v * k * flip)),
  }));
/** Give strokes their turn in the drawing-out, one after the other by length. */
export const inTurn = (d: Drawing): Drawing => {
  const L = d.map((s) => {
      let l = 0.05;
      for (let i = 2; i < s.p.length; i += 2) l += Math.hypot(s.p[i] - s.p[i - 2], s.p[i + 1] - s.p[i - 1]);
      return l;
    }),
    all = L.reduce((a, b) => a + b, 0);
  let t = 0;
  return d.map((s, i) => {
    const o = t / all;
    t += L[i];
    return { ...s, o };
  });
};

/** Travelling drawings slide smoothly from beat to beat without being laid down again: by how much, for each of a few at a time. 0 stands still. */
export const SLIDE = Array.from({ length: 8 }, () => new Vector4());
const slides: any = uniformArray(SLIDE as any);

/** Lets a thing win from whatever is less than `by` in front of it, without moving it. */
export function nearer(m: MeshStandardNodeMaterial, by: number) {
  const view: any = modelViewMatrix.mul(vec4(positionLocal, 1)),
    near = view.xyz.mul(float(1).sub(float(by).div(view.xyz.length()))),
    c0: any = cameraProjectionMatrix.mul(view),
    c1: any = cameraProjectionMatrix.mul(vec4(near, 1));
  m.vertexNode = vec4(c0.xy, c1.z.div(c1.w).mul(c0.w), c0.w);
}
/** One material for everything scratched, brushed or pressed into the wall. */
let mat: MeshStandardNodeMaterial | null = null;
function scratchMaterial(): MeshStandardNodeMaterial {
  if (mat) return mat;
  const m = (mat = new MeshStandardNodeMaterial()),
    map = detail();
  // mark: across the line -1..1, how far along in units, how deep, what it is (0 slip, 1 scratch)
  // pen: which way is across the line, how far along the wall, how fresh. wall: how it leans, which side of it we see (0: flat), which slide moves it
  const mark: any = varying(attribute('mark', 'vec4')),
    pen: any = attribute('pen', 'vec4'),
    wall: any = attribute('wall', 'vec3'),
    v = mark.x,
    s = mark.y,
    depth = mark.z,
    fresh = varying(pen.w) as any;
  const go: any = slides.element(int(wall.z)).x,
    P0: any = positionGeometry,
    flat = wall.y.abs().lessThan(0.5),
    sn = tsin(go),
    cs = tcos(go),
    round = vec3(P0.x.mul(cs).add(P0.z.mul(sn)), P0.y, P0.z.mul(cs).sub(P0.x.mul(sn))),
    P: any = flat.select(vec3(P0.x.add(go), P0.y, P0.z), round).toVar(),
    rr = length(P.xz).max(0.01),
    q = P.x.div(rr),
    c = P.z.div(rr),
    k = wall.y;
  const nrm: any = flat.select(vec3(0, 0, 1), normalize(vec3(q.mul(k), wall.x.negate().mul(k), c.mul(k)))),
    side: any = varying(
      flat.select(vec3(pen.x, pen.y, 0), vec3(pen.x.mul(c).mul(k), pen.y, pen.x.mul(q).mul(k).negate())),
    );
  m.positionNode = P;
  const at = varying(vec2(pen.z, P0.y)) as any,
    g1: any = texture(map, at.div(2.3)).toVar(),
    g2: any = texture(map, at.mul(1.7)).toVar(),
    isLine = smoothstep(0.5, 0.6, mark.w).toVar();
  // --- the slip: brushed on in long strokes, a little streaky, and it stops short of whatever is in its way (v: how far it still is to where the paint ends)
  const streak: any = texture(map, at.mul(vec3(0.05, 1.3, 0).xy))
      .w.sub(0.5)
      .mul(2.2)
      .toVar(),
    left = v.add(streak.mul(0.05)).add(g1.z.sub(0.5).mul(0.07)),
    slipA = smoothstep(0.0, 0.11, left)
      .mul(tclamp(streak.mul(0.25).add(0.96), 0.6, 1))
      .mul(depth);
  const slip = vec3(0.058, 0.026, 0.017).mul(streak.mul(0.35).add(g1.z.mul(0.3)).add(0.85));
  // --- the scratch: a groove with torn edges, light clay in it, and the slip pushed up in a burr on both sides
  const a = v.abs(),
    torn = g2.z
      .sub(0.5)
      .mul(0.55)
      .add(tsin(s.mul(61)).mul(0.03)),
    edge = float(0.5).add(torn.mul(0.35)),
    core = float(1)
      .sub(smoothstep(edge.sub(0.12), edge.add(0.06), a))
      .toVar(),
    skip = smoothstep(0.5, 0.75, g2.z.add(depth.mul(0.2)).add(0.1)).oneMinus();
  const burr = smoothstep(edge, edge.add(0.12), a)
    .mul(float(1).sub(smoothstep(0.72, 0.98, a)))
    .toVar();
  const light = tmix(vec3(0.5, 0.29, 0.17), vec3(0.86, 0.66, 0.46), depth.mul(0.75).add(fresh.mul(0.25))).mul(
    g2.z.mul(0.5).add(0.74),
  );
  const lineCol = tmix(slip.mul(1.5).add(vec3(0.02, 0.011, 0.007)), light, core),
    lineA = tmax(core.mul(tclamp(skip.oneMinus().add(depth).sub(0.3), 0.3, 1)), burr.mul(0.92)).mul(
      smoothstep(0, 0.12, depth),
    );
  m.colorNode = vec4(tmix(slip, lineCol, isLine), 1);
  // Finial's glaze runs over it like over everything else: over the slip at once, into the scratches a little later. What it leaves when it goes is a thin milky skin
  const on: any = varying(P),
    turn: any = varying(wall.y),
    an: any = (atan as any)(on.x, on.z),
    ice: any = turn
      .greaterThan(0)
      .select(frostAt(1, an, on.y), frostAt(-1, an, on.y))
      .mul(turn.abs().greaterThan(0.5).select(1, 0))
      .toVar(),
    sunk = tmix(
      ice.x,
      smoothstep(0.75, 1, ice.x)
        .mul(smoothstep(0.5, 0, ice.w))
        .mul(0.88),
      isLine,
    );
  m.opacityNode = tmix(slipA, lineA, isLine).mul(sunk.oneMinus());
  const slope = v
      .sign()
      .mul(burr.mul(1.1).sub(core.mul(smoothstep(0.1, 0.5, a)).mul(1.5)))
      .mul(isLine)
      .mul(depth.mul(0.6).add(0.5)),
    grain = side
      .mul(g1.x.sub(0.5))
      .mul(0.5)
      .add(vec3(0, 1, 0).mul(g1.y.sub(0.5)).mul(0.5));
  m.normalNode = normalize(
    cameraViewMatrix.transformDirection(
      (modelWorldMatrix as any).transformDirection(normalize((varying(nrm) as any).add(side.mul(slope)).sub(grain))),
    ),
  );
  m.roughnessNode = tmix(float(0.62).sub(streak.mul(0.1)), tmix(float(0.42), float(0.9), core), isLine);
  m.metalnessNode = float(0);
  nearer(m, 0.34); // it lies on the wall, but the wall is lumpy: draw it a hand's breadth nearer than it is, so no chunk can swallow it
  m.transparent = true;
  m.depthWrite = false;
  m.side = DoubleSide;
  m.envMapIntensity = 0.6;
  return m;
}

/** A drawing made ready: every point with its direction and how far along its line it is. Five numbers a point: x, y, tx, ty, l. */
export interface Ink {
  n: number;
  from: Int32Array;
  p: Float32Array;
  w: Float32Array;
  d: Float32Array;
  o: Float32Array;
  e: Uint8Array;
}
const BUF = new Float32Array(0);
/** k scales it, about (x, y) = (0, 0). */
export function ink(D: Drawing, k = 1): Ink {
  D = D.filter((s) => s.p.length >= 4);
  const n = D.length,
    from = new Int32Array(n + 1),
    kept: number[] = [],
    I: Ink = {
      n,
      from,
      p: BUF,
      w: new Float32Array(n),
      d: new Float32Array(n),
      o: new Float32Array(n),
      e: new Uint8Array(n),
    };
  D.forEach((s, i) => {
    const q = s.p,
      m = q.length / 2;
    I.w[i] = s.w * (k === 1 ? 1 : 0.4 + 0.6 * k);
    I.d[i] = s.d ?? 1;
    I.o[i] = s.o ?? 0;
    I.e[i] = s.e ?? 0;
    let L = 0;
    for (let j = 1; j < m; j++) L += Math.hypot(q[j * 2] - q[j * 2 - 2], q[j * 2 + 1] - q[j * 2 - 1]) * k;
    // where it runs straight, fewer points will do; its ends, where it thins out, keep all of theirs
    let l = 0,
      last = -9,
      lx = 0,
      ly = 0;
    for (let j = 0; j < m; j++) {
      const a = Math.max(0, j - 1),
        b = Math.min(m - 1, j + 1),
        dx = q[b * 2] - q[a * 2],
        dy = q[b * 2 + 1] - q[a * 2 + 1],
        tl = Math.hypot(dx, dy) || 1,
        tx = dx / tl,
        ty = dy / tl;
      if (j) l += Math.hypot(q[j * 2] - q[j * 2 - 2], q[j * 2 + 1] - q[j * 2 - 1]) * k;
      if (j && j < m - 1 && l - last < (l < 0.1 || L - l < 0.1 ? 0.024 : tx * lx + ty * ly > 0.985 ? 0.13 : 0.03))
        continue;
      last = l;
      lx = tx;
      ly = ty;
      kept.push(q[j * 2] * k, q[j * 2 + 1] * k, tx, ty, l);
    }
    from[i + 1] = kept.length / 5;
  });
  I.p = new Float32Array(kept);
  return I;
}

/** How a hand shakes, worked out once: -0.5..0.5, fifty steps to a unit. */
const SHAKE = Float32Array.from(
  { length: 4096 },
  (_, i) => (noise(i * 0.0625, 3) - 0.5) * 0.75 + (noise(i * 0.1875, 7) - 0.5) * 0.35,
);
const CELL = 0.12;
/** One mesh for every drawing in the same room. */
export class Book {
  mesh: Mesh;
  plates: Plate[] = [];
  dirty = true;
  private max: number;
  private n = 0;
  private at: [Float32Array, Float32Array, Float32Array, Float32Array];
  private idx: Uint32Array;
  private attrs: BufferAttribute[] = [];
  private ia!: BufferAttribute;
  constructor(parent: Object3D, max = 32000) {
    this.max = max;
    this.at = [
      new Float32Array(max * 3),
      new Float32Array(max * 4),
      new Float32Array(max * 4),
      new Float32Array(max * 3),
    ];
    this.idx = new Uint32Array(max * 3);
    const g = new BufferGeometry();
    ['position', 'mark', 'pen', 'wall'].forEach((name, i) => {
      const a = new BufferAttribute(this.at[i], [3, 4, 4, 3][i]).setUsage(DynamicDrawUsage);
      this.attrs.push(a);
      g.setAttribute(name, a);
    });
    g.setIndex((this.ia = new BufferAttribute(this.idx, 1).setUsage(DynamicDrawUsage)));
    g.setDrawRange(0, 0);
    this.mesh = new Mesh(g, scratchMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  /** Puts together what can be seen: slip first, then what is scratched into it, and then the same for whatever was brushed on later. Does nothing if nothing changed. */
  bind() {
    if (!this.dirty) return;
    this.dirty = false;
    let n = 0,
      k = 0;
    const [P, M, E, W] = this.at;
    for (const p of this.plates) {
      p.base = -1;
      if (!p.on || !p.n || n + p.n > this.max) continue;
      p.base = n;
      P.set(p.pos.subarray(0, p.n * 3), n * 3);
      M.set(p.mark.subarray(0, p.n * 4), n * 4);
      E.set(p.pen.subarray(0, p.n * 4), n * 4);
      W.set(p.wall.subarray(0, p.n * 3), n * 3);
      n += p.n;
    }
    for (let layer = 0; layer < 4; layer++)
      for (const p of this.plates)
        if (p.base >= 0 && p.over === layer >= 2) {
          const q = p.idx,
            to = this.idx,
            base = p.base;
          for (let i = layer & 1 ? p.under : 0, e = layer & 1 ? p.k : p.under; i < e; i++) to[k++] = q[i] + base;
        }
    for (const a of this.attrs) this.sent(a, n * a.itemSize);
    this.sent(this.ia, k);
    this.mesh.geometry.setDrawRange(0, k);
    this.mesh.visible = k > 0;
    this.n = n;
  }
  private sent(a: BufferAttribute, n: number) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n);
    a.needsUpdate = true;
  }
  get size() {
    return this.n;
  }
}
/** A patch of wall to draw on: strokes and slip given in units from (u, y). */
export class Plate {
  n = 0;
  k = 0;
  base = -1;
  on = false;
  /** where the lower layer ends */ under = 0;
  /** its slip covers whatever others have drawn there */ over = false;
  /** what is in the way here: nothing is drawn on it */ bars: Bar[] = [];
  /** which slide moves what is drawn now */ slot = 0;
  pos = new Float32Array(0);
  mark = this.pos;
  pen = this.pos;
  wall = this.pos;
  idx = new Uint32Array(0);
  private room = 0;
  private keepN = 0;
  private keepK = 0;
  private R: number;
  private lean: number;
  private grid: Float32Array | null = null;
  private gaps: Float32Array | null = null;
  private gx: number;
  private gy: number;
  private y0: number;
  /** wide, tall: how far from (u, y) anything will ever be drawn: half the width, and the height above. */
  constructor(
    private book: Book,
    private s: Shell,
    private u: number,
    private y: number,
    wide: number,
    tall: number,
  ) {
    this.R = s.flat ? 1 : wallR(s, y);
    this.lean = s.flat ? 0 : (wallR(s, y + 1.2) - wallR(s, y - 0.2)) / 1.4;
    this.gx = Math.ceil((wide + 0.6) / CELL) * 2 + 1;
    this.y0 = -1.1;
    this.gy = Math.ceil((tall + 1.9) / CELL);
    book.plates.push(this);
  }
  show(on: boolean) {
    if (on !== this.on) {
      this.on = on;
      this.book.dirty = true;
    }
  }
  private need(n: number) {
    if (n <= this.room) return;
    const m = Math.ceil((n * 1.3) / 256) * 256,
      grow = (a: Float32Array, k: number) => {
        const b = new Float32Array(m * k);
        b.set(a);
        return b;
      };
    this.pos = grow(this.pos, 3);
    this.mark = grow(this.mark, 4);
    this.pen = grow(this.pen, 4);
    this.wall = grow(this.wall, 3);
    const i = new Uint32Array(m * 3);
    i.set(this.idx);
    this.idx = i;
    this.room = m;
  }
  /** How far out the lumpy wall is, remembered in a grid: asking it afresh for every point of every line is too slow. */
  private bump(i: number, j: number) {
    const g = (this.grid ??= new Float32Array(this.gx * this.gy).fill(NaN)),
      I = i < 0 ? 0 : i >= this.gx ? this.gx - 1 : i,
      J = j < 0 ? 0 : j >= this.gy ? this.gy - 1 : j,
      k = J * this.gx + I;
    let r = g[k];
    if (r !== r) {
      const s = this.s,
        Y = this.y + this.y0 + J * CELL,
        a = (this.u + ((I - (this.gx - 1) / 2) * CELL) / this.R) * s.side;
      r = g[k] = wallR(s, Y) + s.side * (relief(a, Y, s.id) + 0.01);
    }
    return r;
  }
  private vert(
    x: number,
    y: number,
    sx: number,
    sy: number,
    v: number,
    along: number,
    depth: number,
    kind: number,
    fresh: number,
  ) {
    const i = this.n++,
      s = this.s,
      Y = this.y + y,
      a3 = i * 3,
      a4 = i * 4;
    if (s.flat) {
      this.pos[a3] = s.flat.x + this.u + x;
      this.pos[a3 + 2] = s.flat.z + 0.01;
    } else {
      const X = x / CELL + (this.gx - 1) / 2,
        V = (y - this.y0) / CELL,
        I = Math.floor(X),
        J = Math.floor(V),
        f = X - I,
        g = V - J,
        r =
          (this.bump(I, J) * (1 - f) + this.bump(I + 1, J) * f) * (1 - g) +
          (this.bump(I, J + 1) * (1 - f) + this.bump(I + 1, J + 1) * f) * g,
        a = (this.u + x / this.R) * s.side;
      this.pos[a3] = r * Math.sin(a);
      this.pos[a3 + 2] = r * Math.cos(a);
    }
    this.pos[a3 + 1] = Y;
    this.mark[a4] = v;
    this.mark[a4 + 1] = along;
    this.mark[a4 + 2] = depth;
    this.mark[a4 + 3] = kind;
    this.pen[a4] = sx;
    this.pen[a4 + 1] = sy;
    this.pen[a4 + 2] = this.u * 7 + x;
    this.pen[a4 + 3] = fresh;
    this.wall[a3] = this.lean;
    this.wall[a3 + 1] = s.flat ? 0 : s.side;
    this.wall[a3 + 2] = this.slot;
    return i;
  }
  private quad(a: number, b: number, c: number, d: number) {
    const q = this.idx;
    let k = this.k;
    q[k++] = a;
    q[k++] = b;
    q[k++] = c;
    q[k++] = b;
    q[k++] = d;
    q[k++] = c;
    this.k = k;
  }
  private between(x: number, y: number) {
    const X = x / CELL + (this.gx - 1) / 2,
      V = (y - this.y0) / CELL,
      I = Math.floor(X),
      J = Math.floor(V),
      f = X - I,
      g = V - J;
    return (
      (this.bare(I, J) * (1 - f) + this.bare(I + 1, J) * f) * (1 - g) +
      (this.bare(I, J + 1) * (1 - f) + this.bare(I + 1, J + 1) * f) * g
    );
  }
  /** How far a corner of the grid is from what is in the way. */
  private bare(I: number, J: number) {
    const g = (this.gaps ??= new Float32Array(this.gx * this.gy).fill(NaN)),
      i = I < 0 ? 0 : I >= this.gx ? this.gx - 1 : I,
      j = J < 0 ? 0 : J >= this.gy ? this.gy - 1 : J,
      k = j * this.gx + i;
    let v = g[k];
    if (v !== v) v = g[k] = gap(this.bars, (i - (this.gx - 1) / 2) * CELL, this.y0 + j * CELL);
    return v;
  }
  /** Brush dark slip over a stretch `w` wide and `h` high around the middle (x, y). */
  slip(x: number, y: number, w: number, h: number, a = 1) {
    let cut = false;
    for (const b of this.bars)
      if (
        b.r
          ? Math.abs(b.x0 - x) < w / 2 + b.r && Math.abs(b.y0 - y) < h / 2 + b.r
          : b.x0 < x + w / 2 && b.x1 > x - w / 2 && b.y0 < y + h / 2 && b.y1 > y - h / 2
      )
        cut = true;
    const nx = Math.max(2, Math.ceil(w / (cut ? 0.17 : 0.34))),
      ny = Math.max(2, Math.ceil(h / (cut ? 0.17 : 0.34))),
      at = this.n,
      D: number[] = [];
    this.need(at + (nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const e = (2 * i) / nx - 1,
          f = (2 * j) / ny - 1,
          X = Math.max(0, 0.3 - ((1 - Math.abs(e)) * w) / 2),
          Y = Math.max(0, 0.3 - ((1 - Math.abs(f)) * h) / 2),
          px = x + (e * w) / 2,
          py = y + (f * h) / 2,
          d = Math.min(0.3 - Math.hypot(X, Y), cut ? gap(this.bars, px, py) : 9);
        D.push(d);
        this.vert(px, py, 1, 0, d, 0, a, 0, 0);
        if (i && j) {
          const n1 = nx + 1,
            q = (j - 1) * n1 + i - 1;
          if (Math.max(D[q], D[q + 1], D[q + n1], D[q + n1 + 1]) > -0.06)
            this.quad(at + q, at + q + 1, at + q + n1, at + q + n1 + 1);
        }
      }
    this.under = this.k;
    return this;
  }
  /** Everything so far stays; clear() goes back to here. */
  keep() {
    this.keepN = this.n;
    this.keepK = this.k;
    return this;
  }
  clear() {
    this.n = this.keepN;
    this.k = this.under = this.keepK;
    return this;
  }
  /** What was laid down since clear() is background: whatever comes next lies over it, and over its neighbours'. */
  back() {
    this.under = this.k;
  }
  /**
   * boil: which redrawing this is (0: at rest). depth, fresh, shown (how much of it has been drawn): 0..1. ends: lines fade out this far from the middle (0: they do not).
   */
  draw(I: Ink, x = 0, y = 0, boil = 0, depth = 1, fresh = 0, shown = 1, ends = 0) {
    const P = I.p;
    this.need(this.n + I.from[I.n] * 2);
    const cut = this.bars.length > 0,
      jit = (0.012 + (boil ? 0.006 : 0)) * 2.2,
      T = SHAKE,
      sh = this.s,
      flat = !!sh.flat,
      pos = this.pos,
      mark = this.mark,
      pen = this.pen,
      wall = this.wall,
      side = flat ? 0 : sh.side,
      hx = (this.gx - 1) / 2,
      u7 = this.u * 7;
    for (let si = 0; si < I.n; si++) {
      const a = I.from[si],
        b = I.from[si + 1],
        L = P[b * 5 - 1],
        len = shown >= 1 ? L : clamp((shown - I.o[si]) * 9, 0, 1) * L;
      if (len <= 0.001) continue; // each line takes a ninth of the whole time
      const seed = (si * 613 + boil * 1231) & 4095,
        W = I.w[si] * 2.1,
        e = I.e[si],
        D = I.d[si] * depth,
        soft = Math.min(0.16, L * 0.4),
        open0 = e === 1 || e === 3,
        open1 = e === 1 || e === 2;
      let prev = -1;
      for (let i = a, o = a * 5; i < b; i++, o += 5) {
        const tx = P[o + 2],
          ty = P[o + 3],
          l = P[o + 4];
        if (l > len + 0.09) break;
        let tip = 1;
        if (!open0 && l < soft) tip = Math.sqrt(Math.max(0.02, l / soft));
        if (!open1 && L - l < soft) tip = Math.min(tip, Math.sqrt(Math.max(0.02, (L - l) / soft)));
        const at = seed + ((l * 50) | 0),
          off = T[at & 4095] * jit,
          hw = W * (1 + 0.44 * T[(at + 1777) & 4095]) * (0.35 + 0.65 * tip),
          X = x + P[o] - ty * off,
          Y = y + P[o + 1] + tx * off,
          dx = ty * hw,
          dy = tx * hw,
          free = cut ? clamp(this.between(X, Y) / 0.12 + 0.2, 0, 1) : 1,
          f = l > len ? 0 : free * (ends ? D * clamp((ends + 0.35 - Math.abs(X)) / 0.45, 0, 1) : D),
          q = this.n;
        this.n += 2;
        let i3 = q * 3,
          i4 = q * 4;
        if (flat) {
          const px = sh.flat!.x + this.u + X,
            pz = sh.flat!.z + 0.01;
          pos[i3] = px - dx;
          pos[i3 + 2] = pz;
          pos[i3 + 3] = px + dx;
          pos[i3 + 5] = pz;
        } else {
          const gx = X / CELL + hx,
            gy = (Y - this.y0) / CELL,
            I0 = Math.floor(gx),
            J0 = Math.floor(gy),
            fx = gx - I0,
            fy = gy - J0,
            r =
              (this.bump(I0, J0) * (1 - fx) + this.bump(I0 + 1, J0) * fx) * (1 - fy) +
              (this.bump(I0, J0 + 1) * (1 - fx) + this.bump(I0 + 1, J0 + 1) * fx) * fy;
          const an = (this.u + X / this.R) * side,
            sn = Math.sin(an),
            cs = Math.cos(an),
            da = (dx / this.R) * side;
          pos[i3] = r * (sn - cs * da);
          pos[i3 + 2] = r * (cs + sn * da);
          pos[i3 + 3] = r * (sn + cs * da);
          pos[i3 + 5] = r * (cs - sn * da);
        }
        pos[i3 + 1] = this.y + Y + dy;
        pos[i3 + 4] = this.y + Y - dy;
        for (let j = 0, v = 1; j < 2; j++, v = -1, i3 += 3, i4 += 4) {
          mark[i4] = v;
          mark[i4 + 1] = l;
          mark[i4 + 2] = f;
          mark[i4 + 3] = 1;
          pen[i4] = -ty;
          pen[i4 + 1] = tx;
          pen[i4 + 2] = u7 + X - v * dx;
          pen[i4 + 3] = fresh;
          wall[i3] = this.lean;
          wall[i3 + 1] = side;
          wall[i3 + 2] = this.slot;
        }
        if (prev >= 0) this.quad(prev, prev + 1, q, q + 1);
        prev = q;
      }
    }
    return this;
  }
  done() {
    if (this.on) this.book.dirty = true;
    return this;
  }
}
