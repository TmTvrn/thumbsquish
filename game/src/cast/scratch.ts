/**
 * src/cast/scratch.ts: a line scratched into clay with a point, and the brushed dark slip it is scratched through.
 * A drawing is a list of strokes in units (x to the right, y up). A Plate turns drawings into one mesh lying on the wall.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardNodeMaterial, type Object3D } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { wallR } from '../geom';
import { clamp, type Shell } from '../types';
import { detail } from '../view/clay';
import * as Pot from '../view/pot';
const { attribute, cameraProjectionMatrix, cameraViewMatrix, clamp: tclamp, float, max: tmax, mix: tmix, modelViewMatrix, modelWorldMatrix, normalize, positionGeometry, sin: tsin, smoothstep, texture, varying, vec3, vec4 } = TSL as any; // shading sums, untyped on purpose

/** p: x, y, x, y ... already smooth enough to join with straight lines. w: how wide the point is, in units. */
export interface Stroke { p: number[]; w: number; /** how hard it was pressed, 0..1 */ d?: number; /** when it is drawn, 0..1 */ o?: number; /** which way the ends thin out: both (default), none, start, end */ e?: 0 | 1 | 2 | 3 }
export type Drawing = Stroke[];

const TABLE = Float32Array.from({ length: 4096 }, (_, i) => { const s = Math.sin(i * 127.1 + 3.3) * 43758.5453; return s - Math.floor(s); });
const hash = (x: number, y = 0) => TABLE[(Math.floor(x) * 57 + Math.floor(y * 131.7)) & 4095];
export const noise = (x: number, y = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, y) * (1 - u) + hash(i + 1, y) * u; };

/** A smooth line through a few points (centripetal enough for hands). `close` joins the ends. */
export function curve(q: number[], step = 0.036, close = false): number[] {
  const n = q.length / 2, out: number[] = [], P = (i: number): [number, number] => { const k = close ? ((i % n) + n) % n : clamp(i, 0, n - 1); return [q[k * 2], q[k * 2 + 1]]; };
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]), m = Math.max(1, Math.min(14, Math.max(L > 0.03 ? 3 : 1, Math.ceil(L / step))));
    for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; for (const j of [0, 1]) out.push(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)); }
  }
  out.push(...P(close ? 0 : n - 1)); return out;
}
export const line = (...q: number[]): number[] => { const out: number[] = []; for (let i = 0; i + 3 < q.length; i += 2) { const [x, y, X, Y] = q.slice(i, i + 4), m = Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / 0.08)); for (let k = 0; k < m; k++) out.push(x + ((X - x) * k) / m, y + ((Y - y) * k) / m); } out.push(q[q.length - 2], q[q.length - 1]); return out; };
/** Part of an ellipse, from angle a to b. */
export const arc = (x: number, y: number, rx: number, ry = rx, a = 0, b = Math.PI * 2 + 0.25, turn = 0): number[] => { const n = Math.max(6, Math.ceil((Math.abs(b - a) * Math.max(rx, ry)) / 0.035)), c = Math.cos(turn), s = Math.sin(turn), out: number[] = []; for (let i = 0; i <= Math.min(n, 40); i++) { const t = a + ((b - a) * i) / Math.min(n, 40), X = Math.cos(t) * rx, Y = Math.sin(t) * ry; out.push(x + X * c - Y * s, y + X * s + Y * c); } return out; };
/** Move, scale and flip a finished drawing. */
export const put = (d: Drawing, x: number, y: number, k = 1, flip = 1, o0 = 0, o1 = 1): Drawing => d.map((s) => ({ ...s, w: s.w * (0.4 + 0.6 * k), o: o0 + (o1 - o0) * (s.o ?? 0), p: s.p.map((v, i) => (i & 1 ? y + v * k : x + v * k * flip)) }));
/** Give strokes their turn in the drawing-out, one after the other by length. */
export const inTurn = (d: Drawing): Drawing => { const L = d.map((s) => { let l = 0.05; for (let i = 2; i < s.p.length; i += 2) l += Math.hypot(s.p[i] - s.p[i - 2], s.p[i + 1] - s.p[i - 1]); return l; }), all = L.reduce((a, b) => a + b, 0); let t = 0; return d.map((s, i) => { const o = t / all; t += L[i]; return { ...s, o }; }); };

/** One material for everything scratched, brushed or pressed into the wall. */
let mat: MeshStandardNodeMaterial | null = null;
export function scratchMaterial(): MeshStandardNodeMaterial {
  if (mat) return mat; const m = (mat = new MeshStandardNodeMaterial()), map = detail();
  // mark: across the line -1..1, how far along in units, how deep, what it is (0 slip, 1 scratch, 2 thumb press). pen: when it is drawn, how fresh, spare
  const mark: any = varying(attribute('mark', 'vec4')), side: any = varying(attribute('side', 'vec3')), nrm: any = attribute('normal', 'vec3'), p: any = varying(positionGeometry), v = mark.x, s = mark.y, depth = mark.z, fresh = varying(attribute('fresh', 'float')) as any;
  const uv = attribute('at', 'vec2') as any, at = varying(uv) as any, g1: any = texture(map, at.div(2.3)).toVar(), g2: any = texture(map, at.mul(1.7)).toVar(), isLine = smoothstep(0.5, 0.6, mark.w).toVar();
  // --- the slip: brushed on in long strokes, thin and streaky where the brush ran dry (v: 0 middle .. 1 edge, s: 0 middle .. 1 end, both 1 = the end of the paint)
  const streak: any = texture(map, at.mul(vec3(0.05, 1.3, 0).xy)).w.sub(0.5).mul(2.2).toVar(), rag = streak.mul(0.26).add(g1.z.sub(0.5).mul(0.2)), left = float(1).sub(tmax(v.abs().add(rag.mul(0.5)), s.abs().add(rag))), slipA = smoothstep(0.0, 0.1, left).mul(tclamp(streak.mul(0.25).add(0.96), 0.6, 1)).mul(depth);
  const slip = vec3(0.058, 0.026, 0.017).mul(streak.mul(0.35).add(g1.z.mul(0.3)).add(0.85));
  // --- the scratch: a groove with torn edges, light clay in it, and the slip pushed up in a burr on both sides
  const a = v.abs(), torn = g2.z.sub(0.5).mul(0.55).add(tsin(s.mul(61)).mul(0.03)), edge = float(0.5).add(torn.mul(0.35)), core = float(1).sub(smoothstep(edge.sub(0.12), edge.add(0.06), a)).toVar(), skip = smoothstep(0.5, 0.75, g2.z.add(depth.mul(0.2)).add(0.1)).oneMinus();
  const burr = smoothstep(edge, edge.add(0.12), a).mul(float(1).sub(smoothstep(0.72, 0.98, a))).toVar();
  const light = tmix(vec3(0.5, 0.29, 0.17), vec3(0.86, 0.66, 0.46), depth.mul(0.75).add(fresh.mul(0.25))).mul(g2.z.mul(0.5).add(0.74));
  const lineCol = tmix(slip.mul(1.5).add(vec3(0.02, 0.011, 0.007)), light, core), lineA = tmax(core.mul(tclamp(skip.oneMinus().add(depth).sub(0.3), 0.3, 1)), burr.mul(0.92)).mul(smoothstep(0, 0.12, depth));
  m.colorNode = vec4(tmix(slip, lineCol, isLine), 1); m.opacityNode = tmix(slipA, lineA, isLine);
  const slope = v.sign().mul(burr.mul(1.1).sub(core.mul(smoothstep(0.1, 0.5, a)).mul(1.5))).mul(isLine).mul(depth.mul(0.6).add(0.5)), grain = side.mul(g1.x.sub(0.5)).mul(0.5).add(vec3(0, 1, 0).mul(g1.y.sub(0.5)).mul(0.5));
  m.normalNode = normalize(cameraViewMatrix.transformDirection((modelWorldMatrix as any).transformDirection(normalize((varying(nrm) as any).add(side.mul(slope)).sub(grain)))));
  m.roughnessNode = tmix(float(0.62).sub(streak.mul(0.1)), tmix(float(0.42), float(0.9), core), isLine); m.metalnessNode = float(0);
  // it lies on the wall, but the wall is lumpy: draw it a hand's breadth nearer than it is, so no lump can swallow it
  const view: any = modelViewMatrix.mul(vec4(positionGeometry, 1)), near = view.xyz.mul(float(1).sub(float(0.34).div(view.xyz.length()))), c0: any = cameraProjectionMatrix.mul(view), c1: any = cameraProjectionMatrix.mul(vec4(near, 1));
  m.vertexNode = vec4(c0.xy, c1.z.div(c1.w).mul(c0.w), c0.w); void p;
  m.transparent = true; m.depthWrite = false; m.side = DoubleSide; m.envMapIntensity = 0.6; return m;
}

const relief: (a: number, y: number) => number = (Pot as any).relief ?? (() => 0);
const GX = 420, GY = 60, GY0 = 20;
/** A patch of wall to draw on: strokes and slip given in units from (u, y). */
export class Plate {
  mesh: Mesh; private n = 0; private k = 0; private pos: Float32Array; private nor: Float32Array; private mark: Float32Array; private side: Float32Array; private at: Float32Array; private fresh: Float32Array; private idx: Uint32Array; private keepN = 0; private keepK = 0; private R: number; private lean: number;
  constructor(parent: Object3D, private s: Shell, private u: number, private y: number, public max = 6000) {
    this.pos = new Float32Array(max * 3); this.nor = new Float32Array(max * 3); this.mark = new Float32Array(max * 4); this.side = new Float32Array(max * 3); this.at = new Float32Array(max * 2); this.fresh = new Float32Array(max); this.idx = new Uint32Array(max * 3); this.R = s.flat ? 1 : wallR(s, y); this.lean = s.flat ? 0 : (wallR(s, y + 1.2) - wallR(s, y - 0.2)) / 1.4;
    const g = new BufferGeometry(), add = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new BufferAttribute(a, k).setUsage(DynamicDrawUsage)); add('position', this.pos, 3); add('normal', this.nor, 3); add('mark', this.mark, 4); add('side', this.side, 3); add('at', this.at, 2); add('fresh', this.fresh, 1); g.setIndex(new BufferAttribute(this.idx, 1).setUsage(DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.mesh = new Mesh(g, scratchMaterial()); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; parent.add(this.mesh);
  }
  /** How far out the lumpy wall is at (x, y), remembered in a grid of tenths: asking it afresh for every point of every line is too slow. */
  private grid = new Float32Array(GX * GY).fill(NaN);
  private lump(i: number, j: number) { const k = clamp(j, 0, GY - 1) * GX + clamp(i, 0, GX - 1); let r = this.grid[k]; if (r !== r) { const s = this.s, Y = this.y + (j - GY0) * 0.1, a = (this.u + this.ang((i - GX / 2) * 0.1)) * s.side; r = this.grid[k] = wallR(s, Y) + relief(a, Y) * (s.side > 0 ? 1 : 0.8) + s.side * 0.01; } return r; }
  private wall(x: number, y: number) { const X = x * 10 + GX / 2, Y = y * 10 + GY0, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j; return (this.lump(i, j) * (1 - f) + this.lump(i + 1, j) * f) * (1 - g) + (this.lump(i, j + 1) * (1 - f) + this.lump(i + 1, j + 1) * f) * g; }
  /** Units along the wall to radians. */
  ang(x: number) { return this.s.flat ? x : x / this.R; }
  private vert(x: number, y: number, sx: number, sy: number, v: number, along: number, depth: number, kind: number, fresh: number) {
    const i = this.n++, s = this.s, u = this.u + this.ang(x), Y = this.y + y, a = u * s.side, r = s.flat ? 0.01 : this.wall(x, y);
    // the wall's own directions here: right, up, out
    const c = s.flat ? 1 : Math.cos(a), q = s.flat ? 0 : Math.sin(a), k = s.flat ? 1 : s.side, dr = s.flat ? 0 : this.lean, nl = Math.hypot(1, dr);
    if (s.flat) { this.pos[i * 3] = s.flat.x + u; this.pos[i * 3 + 2] = s.flat.z + r; } else { this.pos[i * 3] = r * q; this.pos[i * 3 + 2] = r * c; } this.pos[i * 3 + 1] = Y;
    this.nor[i * 3] = (q * k) / nl; this.nor[i * 3 + 1] = (-dr * k) / nl; this.nor[i * 3 + 2] = (c * k) / nl; this.side[i * 3] = sx * c * k; this.side[i * 3 + 1] = sy; this.side[i * 3 + 2] = -sx * q * k;
    this.mark[i * 4] = v; this.mark[i * 4 + 1] = along; this.mark[i * 4 + 2] = depth; this.mark[i * 4 + 3] = kind; this.at[i * 2] = this.u * 7 + x; this.at[i * 2 + 1] = Y; this.fresh[i] = fresh; return i;
  }
  /** Brush dark slip over a stretch `w` wide and `h` high around the middle (x, y). */
  slip(x: number, y: number, w: number, h: number, a = 1) {
    const nx = Math.max(2, Math.ceil(w / 0.3)), ny = Math.max(2, Math.ceil(h / 0.4)), at = this.n; if (at + (nx + 1) * (ny + 1) > this.max) return;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const e = (2 * i) / nx - 1, f = (2 * j) / ny - 1; this.vert(x + (e * w) / 2, y + (f * h) / 2, 1, 0, Math.max(0, 1 - ((1 - Math.abs(f)) * h) / 0.9), Math.max(0, 1 - ((1 - Math.abs(e)) * w) / 1.6), a, 0, 0); if (i < nx && j < ny) { const q = at + j * (nx + 1) + i; this.quad(q, q + 1, q + nx + 1, q + nx + 2); } }
  }
  private quad(a: number, b: number, c: number, d: number) { this.idx.set([a, b, c, b, d, c], this.k); this.k += 6; }
  /** Everything so far stays; clear() goes back to here. */
  keep() { this.keepN = this.n; this.keepK = this.k; }
  clear() { this.n = this.keepN; this.k = this.keepK; }
  /** shown: how much of it has been drawn, 0..1. boil: which redrawing this is (0: at rest). depth: 0..1. */
  draw(d: Drawing, x = 0, y = 0, o: { boil?: number; depth?: number; shown?: number; fresh?: number; only?: (x: number) => number } = {}) {
    const boil = o.boil ?? 0, shown = o.shown ?? 1, D = o.depth ?? 1;
    d.forEach((s, si) => {
      const n = s.p.length / 2; if (n < 2 || this.n + n * 2 > this.max) return; let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(s.p[i * 2] - s.p[i * 2 - 2], s.p[i * 2 + 1] - s.p[i * 2 - 1]);
      const o0 = s.o ?? 0, len = shown >= 1 ? L : clamp((shown - o0) * 9, 0, 1) * L; if (len <= 0.001) return; // each line takes a ninth of the whole time
      const seed = si * 7.31 + boil * 3.17, W = s.w * 2.1, jit = 0.012 + (boil ? 0.006 : 0); let l = 0, prev = -1, end = s.e ?? 0;
      for (let i = 0; i < n; i++) {
        const px = s.p[i * 2], py = s.p[i * 2 + 1]; if (i) l += Math.hypot(px - s.p[i * 2 - 2], py - s.p[i * 2 - 1]); if (l > len + 0.09) break;
        const j = Math.min(n - 1, i + 1), k = Math.max(0, i - 1); let tx = s.p[j * 2] - s.p[k * 2], ty = s.p[j * 2 + 1] - s.p[k * 2 + 1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const off = (noise(l * 3.1 + seed, si) - 0.5) * 2.2 * jit + (noise(l * 9 + seed, si + 40) - 0.5) * jit, thin = (e: number) => Math.sqrt(clamp(e / Math.min(0.16, L * 0.4), 0.02, 1)), a = end === 1 || end === 3 ? 1 : thin(l), b = end === 1 || end === 2 ? 1 : thin(L - l), hw = W * (0.78 + 0.44 * noise(l * 2.3 + seed, si + 9)) * (0.35 + 0.65 * Math.min(a, b));
        const X = x + px - ty * off, Y = y + py + tx * off, fade = (o.only ? o.only(X) : 1) * (s.d ?? 1) * D * (l > len ? 0 : 1), q = this.vert(X - ty * hw, Y + tx * hw, -ty, tx, 1, l, fade, 1, o.fresh ?? 0); this.vert(X + ty * hw, Y - tx * hw, -ty, tx, -1, l, fade, 1, o.fresh ?? 0);
        if (prev >= 0) this.quad(prev, prev + 1, q, q + 1); prev = q;
      }
    });
    return this;
  }
  done() { const g = this.mesh.geometry; for (const k in g.attributes) { const a = g.attributes[k] as BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } g.index!.clearUpdateRanges(); g.index!.addUpdateRange(0, this.k); g.index!.needsUpdate = true; g.setDrawRange(0, this.k); return this; }
}
