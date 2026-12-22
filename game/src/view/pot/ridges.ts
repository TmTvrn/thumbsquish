/** src/view/pot/ridges.ts: what he pulls out of wet wall. One mesh for all of them; each new step adds a few points at the end, nothing else is touched. */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mix, smooth, type Frame, type Ledge, type Shell, type World } from '../../types';
import { wallR } from '../../geom';
import { dress } from '../clay';
import { reliefOf, type WallMap } from './map';
import { noise } from './util';
import { REF, wallSkin } from './wall';
const { Fn, attribute, cos, cross, exp, float, mix: tmix, normalize, sin, uniform, varying, vec3, vec4 } = TSL as any;

const K = 13, MAX = 1500, SUB = 0.03; // points across; columns kept in all; radians between columns
interface Row { l: Ledge; dir: 1 | -1; u: number; n: number; first: number; cols: number[]; still: number }
/** [out, up, how much it belongs to the wall, shade] from the wall above, over the ridge, down into the finger's groove below it. */
const SEC: [number, number, number, number][] = [[-0.03, 0.42, 1, 1], [0.05, 0.13, 0.5, 0.85], [0.17, 0.02, 0.1, 0.9], [0.5, 0, 0, 1], [0.78, 0.015, 0, 1], [0.94, -0.05, 0, 1], [1.0, -0.2, 0, 1], [0.9, -0.36, 0, 0.9], [0.62, -0.5, 0, 0.72], [0.3, -0.62, 0.1, 0.55], [0.06, -0.78, 0.4, 0.5], [0.035, -1.0, 0.6, 0.75], [-0.03, -1.3, 1, 1]];
export class Ridges {
  mesh: Mesh; private rows = new Map<string, Row>(); private next = 0; private pos = new Float32Array(MAX * K * 3); private nor = new Float32Array(MAX * K * 3); private inf = new Float32Array(MAX * K * 4); private born = new Float32Array(MAX * K * 2); private idx = new Uint32Array(MAX * (K - 1) * 6); private at: BufferAttribute[] = []; private ix: BufferAttribute; private clock = uniform(0); private lo = 1e9; private hi = -1;
  constructor(private s: Shell, private map: WallMap) {
    const g = new BufferGeometry(), add = (n: string, a: Float32Array, k: number) => { const b = new BufferAttribute(a, k); b.setUsage(DynamicDrawUsage); g.setAttribute(n, b); this.at.push(b); }; add('position', this.pos, 3); add('normal', this.nor, 3); add('inf', this.inf, 4); add('born', this.born, 2); this.ix = new BufferAttribute(this.idx, 1); this.ix.setUsage(DynamicDrawUsage); g.setIndex(this.ix); g.setDrawRange(0, 0);
    const m = new MeshStandardNodeMaterial(), P: any = attribute('position', 'vec3'), I: any = attribute('inf', 'vec4'), B: any = attribute('born', 'vec2'), vI: any = varying(vec4(), 'gI'), vN: any = varying(vec3(), 'gN'), vP: any = varying(vec3(), 'gP'), age: any = varying(float(), 'gA'); m.side = DoubleSide;
    // it swells up under his feet, overshoots a little and settles
    m.positionNode = Fn(() => { const t = this.clock.sub(B.x).max(0).toVar(), up = float(1).sub(exp(t.mul(-9)).mul(cos(t.mul(13)))).clamp(0, 1.12), a = I.x, rad = vec3(sin(a), 0, cos(a)); vI.assign(I); vN.assign(attribute('normal', 'vec3')); vP.assign(P); age.assign(t); return P.sub(rad.mul(B.y.mul(float(1).sub(up)).mul(s.side))).sub(vec3(0, float(1).sub(up).mul(B.y).mul(0.25), 0)); })();
    const N = normalize(vN), T = vec3(cos(vI.x), 0, sin(vI.x).negate()), k = wallSkin(map, vI.x, vI.y, vI.y), root = vI.z, fresh = exp(age.mul(-0.09)).mul(0.45).add(0.55);
    dress(m, { N, T, B: cross(N, T).mul(s.side), at: TSL.vec2(vI.x.mul(REF) as any, vI.y as any), slope: k.slope.mul(root.mul(0.6).add(0.4)), cav: k.cav.mul(root.mul(0.6).add(0.3)), tone: k.tone, occ: vI.w.mul(tmix(float(1), k.occ, root)), state: vec4(tmix(fresh, k.wet, root.mul(root)), k.dry.mul(root), 0, 0), ground: root.oneMinus().mul(N.y.max(0)) });
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false;
  }
  private column(c: number, u: number, y: number, depth: number, end: number, t: number) {
    const s = this.s, n1 = noise(u * 5.1, y * 0.7) - 0.5, n2 = noise(u * 13, y) - 0.5, a = u * s.side; for (let j = 0; j < K; j++) { const q = SEC[j], fall = 0.06 * n2 * (j > 4 && j < 10 ? 1 : 0.2), o = j === 0 || j === K - 1 ? -0.03 : q[0] * depth * end * (1 + 0.24 * n1 * (j > 3 && j < 9 ? 1 : 0.2)) + (j > 5 ? fall : 0), v = q[1] * (1 + 0.3 * n1 * (j > 8 ? 1 : 0)) * (j > 4 ? 0.55 + 0.45 * end : 1) + (j > 4 && j < 9 ? fall : 0), yy = y + v, r = wallR(s, yy) + s.side * (o + reliefOf(this.map, a, yy)), i = c * K + j; this.pos[i * 3] = r * Math.sin(a); this.pos[i * 3 + 1] = yy; this.pos[i * 3 + 2] = r * Math.cos(a); this.inf[i * 4] = a; this.inf[i * 4 + 1] = yy; this.inf[i * 4 + 2] = q[2]; this.inf[i * 4 + 3] = q[3]; this.born[i * 2] = t; this.born[i * 2 + 1] = Math.max(0, o); }
  }
  private normals(c: number, before: number, after: number, dir: number) {
    const X = this.pos; for (let j = 0; j < K; j++) { const A = (before * K + j) * 3, B = (after * K + j) * 3, C = (c * K + Math.max(0, j - 1)) * 3, D = (c * K + Math.min(K - 1, j + 1)) * 3, ax = (X[B] - X[A]) * dir, ay = (X[B + 1] - X[A + 1]) * dir, az = (X[B + 2] - X[A + 2]) * dir, bx = X[D] - X[C], by = X[D + 1] - X[C + 1], bz = X[D + 2] - X[C + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const l = Math.hypot(x, y, z) || 1, w = smooth(0.4, 1, SEC[j][2]), a = this.inf[(c * K + j) * 4], sd = this.s.side, o = (c * K + j) * 3; x /= l; y /= l; z /= l; this.nor[o] = mix(x, Math.sin(a) * sd, w); this.nor[o + 1] = mix(y, 0, w); this.nor[o + 2] = mix(z, Math.cos(a) * sd, w); }
  }
  private link(c0: number, c1: number, dir: number) { const at = c1 * (K - 1) * 6; for (let j = 0; j < K - 1; j++) { const q = c0 * K + j, p = c1 * K + j, o = at + j * 6, I = this.idx; if (dir > 0) { I[o] = q; I[o + 1] = q + 1; I[o + 2] = p; I[o + 3] = q + 1; I[o + 4] = p + 1; I[o + 5] = p; } else { I[o] = p; I[o + 1] = p + 1; I[o + 2] = q; I[o + 3] = p + 1; I[o + 4] = q + 1; I[o + 5] = q; } } }
  update(w: World, f: Frame) {
    this.clock.value = f.t; this.lo = 1e9; this.hi = -1; this.mesh.visible = w.ridges.length > 0 && f.cam.shell === this.s.id; let far = 0;
    for (const l of w.ridges) {
      const p = l.path; let r = this.rows.get(l.id); if (!r) { if (this.next + 4 > MAX) continue; const dir: 1 | -1 = w.hero.vx >= 0 ? 1 : -1; r = { l, dir, u: dir > 0 ? p[0][0] - 0.1 : p[p.length - 1][0] + 0.1, n: 0, first: this.next, cols: [], still: 0 }; this.rows.set(l.id, r); }
      const tip = r.dir > 0 ? p[p.length - 1] : p[0]; while (this.next < MAX && (tip[0] + r.dir * 0.05 - r.u) * r.dir > 0) {
        let y = 0; const u = r.u; if (r.dir > 0) { let i = p.length - 1; while (i > 1 && p[i - 1][0] > u) i--; y = i ? mix(p[i - 1][1], p[i][1], Math.min(1, Math.max(0, (u - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0])))) : p[0][1]; } else { let i = 1; while (i < p.length - 1 && p[i][0] < u) i++; y = mix(p[i - 1][1], p[i][1], Math.min(1, Math.max(0, (u - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0])))); }
        const c = this.next++, k = r.cols.length, end = Math.sqrt(1 - (1 - Math.min(1, (k * SUB * 4.5) / 0.6)) ** 2); this.column(c, u, y, l.depth, end, f.t); if (k) { this.link(r.cols[k - 1], c, r.dir); this.normals(c, r.cols[k - 1], c, r.dir); this.normals(r.cols[k - 1], r.cols[Math.max(0, k - 2)], c, r.dir); } else { this.link(c, c, r.dir); this.normals(c, c, c, r.dir); } r.cols.push(c); this.lo = Math.min(this.lo, k ? r.cols[k - 1] : c); this.hi = Math.max(this.hi, c); r.u += r.dir * SUB; r.still = 0;
      }
      // he has stopped: the finger lifts, and the end rounds off into the wall
      if (r.still >= 0 && r.cols.length > 2 && w.hero.on !== l.id && ++r.still > 2) { r.still = -1e9; const wide = 0.4 / wallR(this.s, tip[1]); for (let i = 1; i <= 6 && this.next < MAX; i++) { const c = this.next++, k = r.cols.length, e = Math.sqrt(Math.max(0, 1 - (i / 6) ** 2)); this.column(c, tip[0] + r.dir * (0.05 + (i / 6) * wide), tip[1], l.depth, e, f.t); this.link(r.cols[k - 1], c, r.dir); this.normals(c, r.cols[k - 1], c, r.dir); this.normals(r.cols[k - 1], r.cols[Math.max(0, k - 2)], c, r.dir); r.cols.push(c); this.lo = Math.min(this.lo, r.cols[k - 1]); this.hi = Math.max(this.hi, c); } }
      far = this.next;
    }
    if (this.hi >= 0) { for (const b of this.at) { b.clearUpdateRanges(); b.addUpdateRange(this.lo * K * b.itemSize, (this.hi - this.lo + 1) * K * b.itemSize); b.needsUpdate = true; } this.ix.clearUpdateRanges(); this.ix.addUpdateRange(this.lo * (K - 1) * 6, (this.hi - this.lo + 1) * (K - 1) * 6); this.ix.needsUpdate = true; this.mesh.geometry.setDrawRange(0, far * (K - 1) * 6); }
  }
}
