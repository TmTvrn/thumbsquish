/**
 * src/hero/pieces.ts: many small pieces of clay in one draw. Every piece has its own placement (a 3 x 4 matrix), colour and shape.
 * Lumps, crumbs, drops and puffs are all one ball, pushed about: that is how you would make them.
 */
// @ts-nocheck
import { DoubleSide, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, abs, atan, attribute, clamp, cross, dot, exp, float, length, min, mix, normalize, positionGeometry, sin, smoothstep, texture, transformNormalToView, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { detail } from '../view/clay';

/** Where each corner of a ball goes. shape: x how splatted (0 ball .. 1 pressed on, z being out of the surface), y how deep the thumb went in, z a number of its own, w how much it sags to one side. */
const pushed = Fn(([p, s]) => {
  const a = atan(p.y, p.x), lobe = sin(a.mul(3).add(s.z.mul(9))).mul(0.13).add(sin(a.mul(5).add(s.z.mul(23))).mul(0.07)), wob = sin(p.x.mul(3.1).add(s.z.mul(31))).add(sin(p.y.mul(3.7).add(s.z.mul(17)))).add(sin(p.z.mul(4.3).add(s.z.mul(5)))).add(sin(p.x.mul(7.7).add(p.y.mul(5.9)).add(s.z.mul(50))).mul(0.6)).mul(0.05);
  const wide = mix(float(1), lobe.add(1.12), s.x), top = p.z.greaterThan(0).select(p.z, p.z.mul(mix(float(1), float(0.3), s.x))), q = vec3(p.xy.mul(wide), top).mul(wob.add(1)).toVar();
  const d = vec2(p.x, p.y.sub(0.12).mul(0.8)), r2 = dot(d, d), up = smoothstep(0, 0.5, p.z); q.z.subAssign(s.y.mul(up).mul(exp(r2.mul(-7)).mul(0.62).sub(exp(r2.sub(0.42).mul(r2.sub(0.42)).mul(-16)).mul(0.13)))); q.y.subAssign(s.w.mul(p.z.add(0.4).max(0)).mul(0.6)); return q;
});

export function createPieces(max_, { round = 1, rough = 0.72, bump = 0.4, cast = true, spots = false } = {}) {
  const ball = new IcosahedronGeometry(1, round), g = new InstancedBufferGeometry(); g.setAttribute('position', ball.getAttribute('position')); g.setAttribute('normal', ball.getAttribute('normal'));
  const names = ['iR0', 'iR1', 'iR2', 'iCol', 'iShape'], A = names.map((n) => { const a = new InstancedBufferAttribute(new Float32Array(max_ * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; }); g.instanceCount = 0;
  const m = new MeshStandardNodeMaterial(), vN = varyingProperty('vec3', 'vPieceN'), vP = varyingProperty('vec3', 'vPieceP'), vB = varyingProperty('vec3', 'vPieceB'), col = attribute('iCol', 'vec4');
  m.positionNode = Fn(() => {
    const p = positionGeometry, s = attribute('iShape', 'vec4'), t = normalize(cross(p, abs(p.y).lessThan(0.9).select(vec3(0, 1, 0), vec3(1, 0, 0)))), b = cross(p, t), E = 0.09, rows = ['iR0', 'iR1', 'iR2'].map((n) => attribute(n, 'vec4')), put = (q) => vec3(dot(rows[0], vec4(q, 1)), dot(rows[1], vec4(q, 1)), dot(rows[2], vec4(q, 1)));
    const at = pushed(p, s).toVar(), w = put(at).toVar(), u = put(pushed(normalize(p.add(t.mul(E))), s)), v = put(pushed(normalize(p.add(b.mul(E))), s)); vN.assign(normalize(cross(u.sub(w), v.sub(w)).add(1e-9))); vP.assign(at.add(s.z)); vB.assign(p); return w;
  })();
  const tx = texture(detail(), vP.xy.mul(0.33)), slope = tx.xy.mul(2).sub(1), n = normalize(vN); m.normalNode = transformNormalToView(normalize(n.sub(vec3(slope.x, slope.y, slope.x.negate()).mul(bump))));
  let c = col.xyz.mul(tx.z.sub(0.5).mul(0.6).add(1)).mul(tx.w.sub(0.5).mul(0.16).add(1));
  if (spots) { const o = attribute('iShape', 'vec4').z, at = (a, b, k) => length(normalize(vB).sub(normalize(vec3(sin(o.mul(a)), sin(o.mul(b).add(1)), 0.55)))).sub(k).add(sin(vB.x.mul(9).add(vB.y.mul(7))).mul(0.03)), d = min(at(37, 91, 0.36), at(71, 23, 0.2)); c = mix(c, vec3(0.3, 0.075, 0.34), smoothstep(0.02, -0.02, d)); c = c.mul(exp(d.div(0.035).pow2().negate()).mul(0.35).oneMinus()); } // the odd purple patch: he is all through them
  m.colorNode = vec4(c, 1); m.roughnessNode = clamp(float(rough).sub(col.w.mul(0.55)), 0.12, 1); m.side = DoubleSide;
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = true; let n_ = 0;
  return {
    mesh, begin() { n_ = 0; },
    /** A piece at p with axes X, Y, Z (already scaled: long axes make long pieces). */
    add(p, X, Y, Z, colour, gloss = 0, splat = 0, dent = 0, own = 0, sag = 0) {
      if (n_ >= max_) return; const o = n_++ * 4; for (let r = 0; r < 3; r++) { const a = A[r].array; a[o] = X[r]; a[o + 1] = Y[r]; a[o + 2] = Z[r]; a[o + 3] = p[r]; }
      A[3].array.set([colour[0], colour[1], colour[2], gloss], o); A[4].array.set([splat, dent, own, sag], o);
    },
    end() { g.instanceCount = n_; mesh.visible = n_ > 0; for (const a of A) a.needsUpdate = true; },
  };
}
export const LIME = [0.5, 0.68, 0.006];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Axes for a ball of size r pulled long along d by e^k, its volume kept. */
export const along = (d, r, k) => { const Y = norm(d), X = norm(cr(Y, Math.abs(Y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), Z = cr(X, Y), a = r * Math.exp(k), b = r * Math.exp(-k / 2); return [X.map((v) => v * b), Y.map((v) => v * a), Z.map((v) => v * b)]; };
