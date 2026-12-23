/**
 * What he pulls out of wet wall. Every ridge has its own strip of clay, cut into columns that stand still on the pot;
 * while it grows, only the columns near its ends are worked again. Its ends are round, it swells up under his feet, and it sinks back when it slumps.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mix, smooth, wrap } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { Ledge, Shell } from '../../core/level';
import type { World } from '../../core/world';
import { wallR } from '../../core/geometry';
import { dress } from '../../render/clay';
import { ENV } from './stage';
import { holesOf, reliefOf, type WallMap } from './map';
import { noise } from '../../core/noise';
import { REF, wallSkin } from './wall';
const {
  Fn,
  attribute,
  cos,
  cross,
  exp,
  float,
  mix: tmix,
  normalize,
  sin,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;

const K = 14,
  MAX = 420,
  SUB = 0.03,
  OVER = 0.3; // points across; columns a ridge can have; radians between them; how far its round end goes past the last point (units)
/** [out, up, how much it belongs to the wall, shade]: from the wall above, over the ridge, down into the groove a finger ploughs below it. */
const SEC: [number, number, number, number][] = [
  [-0.03, 0.46, 1, 1],
  [0.04, 0.2, 0.6, 0.95],
  [0.13, 0.05, 0.2, 0.9],
  [0.3, 0, 0, 0.96],
  [0.58, 0, 0, 1],
  [0.82, 0.02, 0, 1],
  [0.96, -0.04, 0, 1],
  [1.0, -0.2, 0, 1],
  [0.92, -0.38, 0, 0.9],
  [0.66, -0.54, 0, 0.75],
  [0.32, -0.68, 0.1, 0.6],
  [0.06, -0.86, 0.4, 0.5],
  [0.03, -1.08, 0.6, 0.75],
  [-0.03, -1.45, 1, 1],
];
interface Slot {
  mesh: Mesh;
  id: string;
  lo: number;
  hi: number;
  a: number;
  b: number;
  anchor: number;
  at: BufferAttribute[];
  pos: Float32Array;
  nor: Float32Array;
  inf: Float32Array;
  born: Float32Array;
  seen: number;
}
const yAt = (p: [number, number][], u: number) => {
  let i = 0,
    j = p.length - 1;
  if (u <= p[0][0]) return p[0][1];
  if (u >= p[j][0]) return p[j][1];
  while (j - i > 1) {
    const k = (i + j) >> 1;
    if (p[k][0] <= u) i = k;
    else j = k;
  }
  return mix(p[i][1], p[j][1], (u - p[i][0]) / Math.max(1e-6, p[j][0] - p[i][0]));
};

export class Ridges {
  slots: Slot[] = [];
  private clock = uniform(0);
  private mat: MeshStandardNodeMaterial;
  private idx: BufferAttribute;
  private beat = 0;
  constructor(
    private s: Shell,
    private map: WallMap,
    private add: (m: Mesh) => void,
  ) {
    const ix = new Uint32Array((MAX - 1) * (K - 1) * 6);
    for (let c = 0, o = 0; c < MAX - 1; c++)
      for (let j = 0; j < K - 1; j++) {
        const q = c * K + j;
        ix.set([q, q + 1, q + K, q + 1, q + K + 1, q + K], o);
        o += 6;
      }
    this.idx = new BufferAttribute(ix, 1);
    const m = (this.mat = new MeshStandardNodeMaterial()),
      P = attribute('position', 'vec3'),
      I = attribute('inf', 'vec4'),
      B = attribute('born', 'vec2'),
      vI = varying(vec4(), 'gI'),
      vN = varying(vec3(), 'gN'),
      age = varying(float(), 'gA'),
      full = uniform(1).onObjectUpdate((f: any) => f.object?.userData.full ?? 1);
    m.side = DoubleSide;
    m.positionNode = Fn(() => {
      const t = this.clock.sub(B.x).max(0).toVar(),
        up = float(1)
          .sub(exp(t.mul(-10)).mul(cos(t.mul(13))))
          .clamp(0, 1.1)
          .mul(full)
          .toVar(),
        a = I.x,
        rad = vec3(sin(a), 0, cos(a));
      vI.assign(I);
      vN.assign(attribute('normal', 'vec3'));
      age.assign(t);
      return P.sub(rad.mul(B.y.mul(float(1).sub(up)).mul(s.side))).sub(vec3(0, float(1).sub(up).mul(B.y).mul(0.3), 0));
    })();
    const N = normalize(vN),
      T = vec3(cos(vI.x), 0, sin(vI.x).negate()),
      k = wallSkin(map, vI.x, vI.y, vI.y),
      root = vI.z,
      fresh = exp(age.mul(-0.09)).mul(0.45).add(0.5);
    dress(m, {
      N,
      T,
      B: cross(N, T).mul(s.side),
      at: vec2(vI.x.mul(REF), vI.y),
      frost: { side: s.side, a: vI.x, y: vI.y },
      slope: k.slope.mul(root.mul(0.6).add(0.4)),
      cav: k.cav.mul(root.mul(0.6).add(0.3)),
      tone: k.tone,
      occ: vI.w.mul(tmix(float(1), k.occ, root)),
      state: vec4(tmix(fresh, k.wet, root.mul(root)), k.dry.mul(root), 0, 0),
      ground: root.oneMinus().mul(N.y.max(0)).mul(2.6),
      env: s.side < 0 ? ENV.well : undefined,
    });
    this.make();
  }
  /** An empty one. The first is made at the start, so that its shader is ready before he ever pulls. */
  private make(): Slot {
    const g = new BufferGeometry(),
      at: BufferAttribute[] = [],
      add = (n: string, k: number) => {
        const a = new Float32Array(MAX * K * k),
          b = new BufferAttribute(a, k);
        b.setUsage(DynamicDrawUsage);
        g.setAttribute(n, b);
        at.push(b);
        return a;
      },
      pos = add('position', 3),
      nor = add('normal', 3),
      inf = add('inf', 4),
      born = add('born', 2);
    g.setIndex(this.idx);
    const mesh = new Mesh(g, this.mat);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    const q: Slot = { mesh, id: '', lo: 0, hi: 0, a: 0, b: 0, anchor: 0, at, pos, nor, inf, born, seen: 0 };
    this.slots.push(q);
    this.add(mesh);
    return q;
  }
  private slot(l: Ledge): Slot {
    let q = this.slots.find((x) => x.id === l.id);
    if (q) return q;
    q = this.slots.find((x) => !x.id);
    if (!q) q = this.make();
    q.id = l.id;
    q.anchor = l.path[l.path.length >> 1][0] - (MAX / 2) * SUB;
    q.lo = 1;
    q.hi = 0;
    return q;
  }
  /** Doorways. A ridge that comes past one lies down in the sill of it, and only rises again beside it. */
  private holes: { u: number; y: number }[] | null = null;
  private sill(u: number, y: number): [number, number] {
    let k = 0,
      to = y;
    for (const h of this.holes ?? []) {
      const dy = y - h.y;
      if (dy < -0.9 || dy > 1.9) continue;
      const near = smooth(1.75, 1.05, Math.abs(wrap(u - h.u)) * wallR(this.s, h.y)) * smooth(0.95, 0.4, dy);
      /* only as far as he does not notice that he walks a little above it */ if (near > k) {
        k = near;
        to = Math.min(y, h.y - 0.12);
      }
    }
    return [k, to];
  }
  private column(q: Slot, c: number, u: number, y: number, depth: number, end: number, t: number, fresh: boolean) {
    const s = this.s,
      [k0, sill] = this.sill(u, y);
    if (k0 > 0) {
      y = mix(y, sill, k0);
      end *= 1 - 0.72 * k0;
    }
    const n1 = noise(u * 5.1, y * 0.7) - 0.5,
      n2 = noise(u * 13, y) - 0.5,
      a = u * s.side;
    for (let j = 0; j < K; j++) {
      const S = SEC[j],
        fall = 0.07 * n2 * (j > 5 && j < 11 ? 1 : 0.15),
        o =
          j === 0 || j === K - 1
            ? -0.03
            : S[0] * depth * end * (1 + 0.26 * n1 * (j > 4 && j < 10 ? 1 : 0.2)) + (j > 6 ? fall * end : 0),
        v =
          S[1] * (1 + 0.35 * n1 * (j > 9 || j === 0 ? 1 : 0)) * (j > 5 ? 0.45 + 0.55 * end : 1) +
          (j > 5 && j < 10 ? fall : 0),
        yy = y + v,
        r = wallR(s, yy) + s.side * (o + reliefOf(this.map, a, yy)),
        i = c * K + j;
      q.pos[i * 3] = r * Math.sin(a);
      q.pos[i * 3 + 1] = yy;
      q.pos[i * 3 + 2] = r * Math.cos(a);
      q.inf[i * 4] = a;
      q.inf[i * 4 + 1] = yy;
      q.inf[i * 4 + 2] = S[2];
      q.inf[i * 4 + 3] = S[3];
      if (fresh) q.born[i * 2] = t;
      q.born[i * 2 + 1] = Math.max(0, o);
    }
  }
  private normals(q: Slot, c: number) {
    const X = q.pos,
      p = Math.max(q.lo, c - 1),
      n = Math.min(q.hi, c + 1);
    for (let j = 0; j < K; j++) {
      const A = (p * K + j) * 3,
        B = (n * K + j) * 3,
        C = (c * K + Math.max(0, j - 1)) * 3,
        D = (c * K + Math.min(K - 1, j + 1)) * 3,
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
        w = smooth(0.4, 1, SEC[j][2]),
        a = q.inf[(c * K + j) * 4],
        sd = this.s.side,
        o = (c * K + j) * 3;
      x /= l;
      y /= l;
      z /= l;
      q.nor[o] = mix(x, Math.sin(a) * sd, w);
      q.nor[o + 1] = mix(y, 0, w);
      q.nor[o + 2] = mix(z, Math.cos(a) * sd, w);
    }
  }
  private work(q: Slot, l: Ledge, c0: number, c1: number, oldLo: number, oldHi: number, t: number) {
    if (c1 < c0) return;
    const p = l.path,
      R = wallR(this.s, p[0][1]),
      e = OVER / R;
    for (let c = c0; c <= c1; c++) {
      const u = q.anchor + c * SUB,
        d = Math.min(1, Math.max(0, (Math.min(u - q.a + e, q.b + e - u) * R) / 0.62));
      this.column(q, c, u, yAt(p, u), 0.95, Math.sqrt(1 - (1 - d) ** 2), t, c < oldLo || c > oldHi);
    }
    for (let c = Math.max(q.lo, c0 - 1); c <= Math.min(q.hi, c1 + 1); c++) this.normals(q, c);
    const f = Math.max(q.lo, c0 - 1),
      n = Math.min(q.hi, c1 + 1) - f + 1;
    for (const b of q.at) {
      b.addUpdateRange(f * K * b.itemSize, n * K * b.itemSize);
      b.needsUpdate = true;
    }
  }
  update(w: World, f: Frame) {
    this.clock.value = f.t;
    this.beat++;
    const here = f.cam.shell === this.s.id,
      reach = f.cam.view * 0.72 + 1.5;
    this.holes ??= holesOf(w.level, this.s);
    if (here)
      for (const l of w.ridges) {
        const q = this.slot(l),
          p = l.path,
          a = p[0][0],
          b = p[p.length - 1][0];
        q.seen = this.beat;
        q.mesh.userData.full = l.depth / 0.95;
        if (q.hi < q.lo || a !== q.a || b !== q.b) {
          const e = OVER / wallR(this.s, p[0][1]),
            first = q.hi < q.lo,
            olo = q.lo,
            ohi = q.hi,
            grewA = a !== q.a,
            grewB = b !== q.b,
            lo = Math.max(0, Math.floor((a - e - q.anchor) / SUB)),
            hi = Math.min(MAX - 1, Math.ceil((b + e - q.anchor) / SUB)),
            tail = 11;
          q.a = a;
          q.b = b;
          q.lo = lo;
          q.hi = hi;
          if (first) this.work(q, l, lo, hi, 1, 0, f.t);
          else {
            if (grewA) this.work(q, l, lo, Math.min(hi, olo + tail), olo, ohi, f.t);
            if (grewB) this.work(q, l, Math.max(lo, ohi - tail), hi, olo, ohi, f.t);
          }
          q.mesh.geometry.setDrawRange(lo * (K - 1) * 6, (hi - lo) * (K - 1) * 6);
        }
        q.mesh.visible =
          Math.min(p[0][1], p[p.length - 1][1]) < f.cam.y + reach &&
          Math.max(p[0][1], p[p.length - 1][1]) > f.cam.y - reach;
      }
    for (const q of this.slots)
      if (q.seen !== this.beat) {
        q.mesh.visible = false;
        if (here) q.id = '';
      }
  }
}
