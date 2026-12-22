/**
 * src/world/life/moss.ts: soft dusty-teal cushions of tiny fronds. One mesh for a whole place.
 * A cushion is a low dome with a rosette of small flat pieces on it; the shader cuts each piece into a lobed leaf with a knobbly edge. 53 triangles, so 1500 of them are 80,000.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LAYERS, MEAN } from '../tex';
import { tri } from '../matter';
import { dice, noise, type SpotOn } from '../sculpt';
import { rgb } from './skin';
const { attribute, clamp, dot, float, fwidth, length, mix, normalViewGeometry, normalWorldGeometry, positionGeometry, positionLocal, smoothstep, uniform, varying, vec2, vec3 } = TSL as any;
const FRONDS = 16, v = (x, y, z) => new Vector3(x, y, z);

/** One cushion, radius 1, about 0.8 high. `leaf`: across -1..1, along 0..1, and 0 for the dome or 1 + a random number for a frond. */
function cushion(seed: number) {
  const d = dice(seed), P = [], N = [], L = [], I = [], put = (p, n, l) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); L.push(...l); return P.length / 3 - 1; }, out = (th, a) => v(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)), on = (n, k = 1) => v(n.x * 0.8 * k, n.y * 0.46 * k, n.z * 0.8 * k);
  const top = put(v(0, 0.5, 0), v(0, 1, 0), [0, 1, 0]), rows = [0.85, 1.75].map((th, r) => Array.from({ length: 7 }, (_, i) => { const n = out(th, ((i + r * 0.5) / 7) * 6.283); return put(on(n), n.clone().add(v(0, 0.25, 0)).normalize(), [0, 1 - r, 0]); }));
  for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; I.push(top, rows[0][j], rows[0][i], rows[0][i], rows[0][j], rows[1][i], rows[0][j], rows[1][j], rows[1][i]); }
  for (let i = 0; i < FRONDS; i++) {
    const t = (i + 0.5) / FRONDS, th = 0.12 + 1.45 * Math.sqrt(t), a = i * 2.39996 + d() * 0.7, n = out(th, a), side = v(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(n, (d() - 0.5) * 1.1), lie = 0.55 + 0.6 * d(), dir = n.clone().multiplyScalar(1 - lie * 0.5).addScaledVector(v(0, 1, 0), 0.15).addScaledVector(side.clone().cross(n), (d() < 0.5 ? -1 : 1) * lie).normalize();
    const base = on(n, 0.8).addScaledVector(dir, -0.14), w = 0.4 + 0.14 * d(), h = 0.52 + 0.26 * d(), k = 1 + d() * 0.98, soft = (p) => p.clone().normalize().lerp(n, 0.5).add(v(0, 0.2, 0)).normalize(), q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => { const p = base.clone().addScaledVector(side, x * w).addScaledVector(dir, y * h); return put(p, soft(p), [x, y, k]); }); I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('leaf', new BufferAttribute(new Float32Array(L), 3)); g.setIndex(I); return g;
}
/** Colours: the gaps, the body, the tips, and what it turns to where it is old and sunny. */
export interface MossLook { deep?: string; mid?: string; tip?: string; old?: string }
function material(o: MossLook, him) {
  const m = new MeshStandardNodeMaterial(), leaf = varying(attribute('leaf', 'vec3')), own = varying(attribute('own', 'vec4')), x = leaf.x, y = leaf.y, kind = leaf.z, frond = kind.greaterThan(0.5), k = kind.sub(1).mul(6.283);
  // a lobed leaf whose edge is all little knobs, each knob a light tip with a gap beside it
  const p = vec2(x.mul(0.72), y), w = (f, a) => k.mul(f).sin().mul(a), q = p.add(vec2(p.y.mul(9).add(k).sin().mul(0.035), p.x.mul(11).add(k.mul(2)).sin().mul(0.035))).mul(7.4), hex = vec2(q.x, q.y.mul(0.577)), d1 = hex.fract().sub(0.5).mul(vec2(1, 1.732)).length(), d2 = hex.add(0.5).fract().sub(0.5).mul(vec2(1, 1.732)).length(), knob = d1.min(d2).toVar();
  const lobe = p.x.atan(p.y.add(0.12)).mul(3.2).add(k).sin().mul(0.11), rim = length(p.sub(vec2(0, 0.4)).mul(vec2(0.95, 1.05))).sub(lobe.add(0.42)).toVar(), sd = rim.add(knob.sub(0.34).mul(smoothstep(-0.34, 0.02, rim)).mul(0.62)).toVar();
  // too far away to see fingers: a plain leaf in the middle colour, so nothing sparkles
  const px = fwidth(p).length().toVar(), far = smoothstep(0.1, 0.26, px).toVar(), shape = mix(sd, rim, far), along = smoothstep(-0.5, 0, rim).mul(0.55).add(smoothstep(0.6, 0.05, knob).mul(0.36).mul(float(1).sub(far)).add(far.mul(0.2))), t = tri(positionLocal.mul(0.8), normalWorldGeometry, float(LAYERS.indexOf('moss'))).toVar(), mean = MEAN.moss.map((q) => q ** 2.2), r = dot(t.rgb.div(vec3(...mean)), vec3(0.333)).toVar();
  const lit = frond.select(along, smoothstep(0.3, 0.75, t.a).mul(0.4)).mul(float(0.55).add(own.y.mul(0.45))).toVar(), high = clamp(positionGeometry.y.mul(1.3), 0, 1), age = clamp(own.z.add(own.x.sub(0.5).mul(0.5)).add(k.sin().mul(0.12)), 0, 1);
  const mid = mix(rgb(o.mid ?? '#42686b'), rgb(o.old ?? '#8a8552'), age.mul(0.75)), tip = mix(rgb(o.tip ?? '#8ea392'), rgb('#b9ab78'), age.mul(0.7)); let c = mix(rgb(o.deep ?? '#182c2d'), mid, smoothstep(0, 0.45, lit.add(high.mul(0.12)))); c = mix(c, tip, smoothstep(0.42, 1, lit)); c = c.mul(mix(float(1), r, 0.6)).mul(mix(float(0.55), float(1.08), high)).mul(own.x.mul(0.3).add(0.85));
  m.colorNode = c; m.roughness = 0.95; m.metalness = 0; m.side = DoubleSide; m.normalNode = normalViewGeometry;
  const soft = px.mul(0.8).max(0.001); m.opacityNode = frond.select(clamp(float(0.5).sub(shape.div(soft)), 0, 1), 1); m.alphaTest = 0.5; m.alphaToCoverage = true;
  // it lies down where he stands and leans away from him
  const away = positionLocal.sub(him), near = smoothstep(0.75, 0.1, length(away.mul(vec3(1, 0.8, 0.8)))).mul(clamp(positionGeometry.y.add(0.1), 0, 1)); m.positionNode = positionLocal.add(vec3(away.x.sign().mul(0.07), -0.06, 0).mul(near)); return m;
}
/** The mesh alone, not yet placed: big ones wear it too. at: [matrix, thickness 0..1, age 0..1] */
export function mossMesh(at: [Matrix4, number, number][], o: MossLook & { seed?: number } = {}, him = uniform(new Vector3(0, -999, 0))) {
  const g = cushion(o.seed ?? 1), d = dice((o.seed ?? 1) + 40), own = new Float32Array(Math.max(1, at.length) * 4), M = new InstancedMesh(g, material(o, him), Math.max(1, at.length)); at.forEach(([m, thick, age], i) => { M.setMatrixAt(i, m); own.set([d(), thick, age, 0], i * 4); }); g.setAttribute('own', new InstancedBufferAttribute(own, 4)); M.count = at.length; M.frustumCulled = false; M.castShadow = M.receiveShadow = true; return M;
}
/** How a cushion sits: its foot sunk a little, leaning up from a wall, turned any way. */
export function sit(p: Vector3, n: Vector3, r: number, d: () => number, up = 0.22) { const Q = new Quaternion().setFromUnitVectors(v(0, 1, 0), n.clone().addScaledVector(v(0, 1, 0), up).normalize()), T = new Quaternion().setFromAxisAngle(v(0, 1, 0), d() * 6.283); return new Matrix4().compose(p.clone().addScaledVector(n, -0.12 * r), Q.multiply(T), v(r * (0.85 + 0.3 * d()), r * (0.8 + 0.45 * d()), r * (0.85 + 0.3 * d()))); }

export function moss(places: SpotOn[], o: { size?: [number, number]; seed?: number } & MossLook = {}) {
  const [a, b] = o.size ?? [0.07, 0.2], d = dice((o.seed ?? 1) + 7), list = places.length > 1500 ? places.filter((_, i) => i % Math.ceil(places.length / 1500) === 0) : places;
  // how many others are close by: the middle of a patch is thick, its edge is small
  const R = b * 2.4, cells = new Map(), key = (x, y, z) => `${Math.floor(x / R)},${Math.floor(y / R)},${Math.floor(z / R)}`; for (const s of list) { const k = key(s.p.x, s.p.y, s.p.z); cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]); }
  const crowd = list.map((s) => { let n = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const q of cells.get(key(s.p.x + i * R, s.p.y + j * R, s.p.z + k * R)) ?? []) n += Math.max(0, 1 - q.p.distanceTo(s.p) / R); return n; }), full = [...crowd].sort((x, y) => x - y)[Math.floor(crowd.length * 0.8)] || 1;
  const him = uniform(new Vector3(0, -999, 0)), root = mossMesh(list.map((s, i) => { const t = Math.min(1, crowd[i] / full), r = a + (b - a) * Math.min(1, t ** 1.3 * 0.7 + s.r * 0.35 * t + 0.05), age = 0.12 + 0.75 * noise(s.p.x * 0.8, s.p.y * 0.8, s.p.z * 0.8 + 5); return [sit(s.p, s.n, r, d), t, Math.max(0, age)]; }), o, him);
  let beat = -1; return { root, update(w, f) { if (f.beat === beat) return; beat = f.beat; him.value.set(w.hero.u, w.hero.y + 0.1, 0); root.parent && root.worldToLocal(him.value); } };
}
