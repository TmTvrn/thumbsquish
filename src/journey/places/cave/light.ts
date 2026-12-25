/**
 * The sun that comes in past the eye. One formula says how bright it is at any place; the clay, the shaft in the air, the dust and he himself all ask it,
 * so when the eye shifts and `open` goes to 0 everything goes dark together. The clay adds it to its own glow (no extra lamp, no extra shadow map); he and his mass throw round shadows in it.
 */
// @ts-nocheck
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Vector2,
  Vector3,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { dice, join, noise } from '../../sculpt';
import { softNoise } from '../../materials/noise';
import { at } from './draw';
import { floors, out } from './level';
const {
  Fn,
  abs,
  cameraViewMatrix,
  dot,
  exp,
  float,
  fract,
  instancedBufferAttribute,
  length,
  max,
  mix,
  normalize,
  positionGeometry,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} = TSL as any;
const [sx, sy] = at(206, 392, -1.7);
/** Where it comes in, and which way it leans. */
export const SOURCE = new Vector3(sx, sy, -1.7),
  LEAN = new Vector3(0.96, -0.28, 0).normalize();
export const U = {
  open: uniform(1),
  hero: uniform(new Vector4(0, 0.5, 0, 0.3)),
  mass: uniform(new Vector4(99, 0, 0, 0.5)),
  t: uniform(0),
  sun: uniform(new Color(1, 0.36, 0.085)),
  power: uniform(1),
  /** Which way the shaft goes, and how far: while it looks at him, the light is on him (index.ts). */
  lean: uniform(new Vector2(0.96, -0.28)),
  reach: uniform(2.5),
};
U.lean.value.set(LEAN.x, LEAN.y);
const S = vec3(SOURCE.x, SOURCE.y, SOURCE.z),
  D = U.lean;
/** 0..1ish at a place (a node). The same as `beamAt`. */
export const beam = Fn(([p]) => {
  const q = p.xy.sub(S.xy),
    t = dot(q, D),
    a = dot(q, vec2(D.y.negate(), D.x)).div(t.max(0).add(1.1)),
    band = (lo, hi, e) => smoothstep(lo - e, lo + e, a).mul(smoothstep(hi - e, hi + e, a).oneMinus()),
    body = band(-0.045, 0.085, 0.016)
      .add(band(-0.155, -0.085, 0.014).mul(0.5))
      .add(band(-0.33, -0.21, 0.02).mul(0.3))
      .add(exp(pow(a.add(0.08).div(0.22), 2).negate()).mul(0.12)),
    rays = sin(a.mul(47).add(1)).mul(0.1).add(1);
  return body
    .mul(rays)
    .mul(smoothstep(-0.2, 0.7, t))
    .mul(exp(t.max(0).div(U.reach.negate())).mul(1.5));
});
export function beamAt(x, y) {
  const qx = x - SOURCE.x,
    qy = y - SOURCE.y,
    d = U.lean.value,
    t = qx * d.x + qy * d.y,
    a = (-qx * d.y + qy * d.x) / (Math.max(0, t) + 1.1),
    s = Math.min(1, Math.max(0, (t + 0.2) / 0.9));
  return (
    (Math.exp(-(((a - 0.02) / 0.075) ** 2)) +
      0.5 * Math.exp(-(((a + 0.12) / 0.045) ** 2)) +
      0.3 * Math.exp(-(((a + 0.27) / 0.07) ** 2)) +
      0.12 * Math.exp(-(((a + 0.08) / 0.22) ** 2))) *
    s *
    s *
    (3 - 2 * s) *
    1.5 *
    Math.exp(-Math.max(0, t) / U.reach.value)
  );
}
const shadow = (p, L, c) => {
  const v = c.xyz.sub(p),
    k = dot(v, L),
    d = length(v.sub(L.mul(k)));
  return mix(float(1), smoothstep(c.w.mul(0.62), c.w.mul(1.25), d), smoothstep(0, 0.15, k));
};
/** What this light adds to a surface: albedo and view normal as nodes; wet: how much it shines back. */
export const sunOn = (albedo, N, wet = 0.5) => {
  const p = positionWorld,
    to = S.add(vec3(0, 0, 0.5)).sub(p),
    d = length(to),
    L = to.div(d),
    l = normalize(cameraViewMatrix.mul(vec4(L, 0)).xyz),
    V = normalize(positionView.negate()),
    near = float(1).div(d.mul(d).mul(0.55).add(0.35)),
    all = beam(p)
      .mul(1.15)
      .add(near.mul(0.95))
      .mul(shadow(p, L, U.hero))
      .mul(shadow(p, L, U.mass))
      .mul(U.open)
      .mul(U.power),
    nl = dot(N, l).mul(0.72).add(0.28).max(0),
    h = normalize(l.add(V)),
    sh = pow(dot(N, h).max(0), 44).mul(wet);
  return U.sun.mul(all).mul(
    mix(albedo, vec3(dot(albedo, vec3(0.333))), 0.35)
      .mul(nl)
      .mul(5.5)
      .add(vec3(1.3, 1.25, 1.6).mul(sh).mul(2.4)),
  );
};

/** The hot stretch of floor right below the crack: gone by the time it reaches him. */
export const hot = (p) =>
  U.sun
    .mul(exp(p.x.add(5.75).max(0).div(-1.15)))
    .mul(smoothstep(-7, -6.1, p.x))
    .mul(smoothstep(-0.6, -0.3, p.y))
    .mul(U.open)
    .mul(shadow(p, vec3(-0.85, 0.52, -0.1), U.hero))
    .mul(shadow(p, vec3(-0.85, 0.52, -0.1), U.mass));
/** Where the wet ledge throws the daylight straight back: a fifth of the picture, then it is over. */
export const glare = (p) =>
  U.sun
    .mul(smoothstep(-6.1, -3.7, p.x).oneMinus())
    .mul(smoothstep(-0.6, -0.3, p.y))
    .mul(U.open)
    .mul(shadow(p, vec3(-0.85, 0.52, -0.1), U.hero))
    .mul(shadow(p, vec3(-0.85, 0.52, -0.1), U.mass));
/** Warm haze low beside the crack, behind what grows there. */
export const haze = (p) => U.sun.mul(exp(length(p.xy.sub(vec2(-6.5, 0.5)).mul(vec2(0.75, 1))).div(-0.75))).mul(U.open);
/** The night outside the way out: a little cold light that spills over what lies before it. */
const C = vec3(out.u + 2.3, floors.way(out.u) + 0.7, -1.2);
export const coolOn = (albedo, N) => {
  const to = C.sub(positionWorld),
    d = length(to),
    l = normalize(cameraViewMatrix.mul(vec4(to.div(d), 0)).xyz);
  return vec3(0.16, 0.42, 0.75)
    .mul(albedo.add(0.02))
    .mul(dot(N, l).mul(0.7).add(0.3).max(0))
    .mul(float(11).div(d.mul(d).mul(2.2).add(0.35)));
};
/** The shaft you see: soft sheets one behind the other, added to the picture. Nothing to sort: they only ever add. The nearest is faint, so he stands IN it. */
export function shaft() {
  const m = new MeshBasicNodeMaterial();
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.fog = false;
  m.side = DoubleSide;
  const p = positionWorld,
    k = beam(p.add(vec3(0, p.z.mul(0.08), 0))),
    smoke = softNoise(vec3(p.x.mul(0.8).sub(U.t.mul(0.05)), p.y.mul(1.7).add(U.t.mul(0.03)), p.z.mul(2)))
      .mul(0.3)
      .add(0.85),
    glow = exp(length(p.xy.sub(S.xy)).div(-0.45)).mul(0.5),
    front = smoothstep(0.3, 0.6, p.z),
    soft = smoothstep(-0.05, 0.35, p.y)
      .mul(smoothstep(0.6, 2.4, p.x).oneMinus())
      .mul(smoothstep(-6.6, -6.1, p.x)); // it thins out just above the floor, so no sheet shows where it stops
  m.colorNode = vec4(
    U.sun
      .mul(k.mul(smoke).add(glow.mul(float(1).sub(front.mul(0.7)))))
      .mul(U.open)
      .mul(U.power)
      .mul(mix(float(0.42), float(0.035), front))
      .mul(soft),
    1,
  );
  const sheet = (z) => {
      const g = new PlaneGeometry(9, 2.9, 1, 1);
      g.translate(-2.1, 1.05, z);
      return g;
    },
    mesh = new Mesh(join([-1.75, -1.25, -0.85, 0.7].map(sheet)), m);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}
/** Dust: slow specks, seen only where the light is. */
export function dust(n = 130) {
  const d = dice(9),
    g = new PlaneGeometry(1, 1),
    m = new MeshBasicNodeMaterial(),
    a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([-6.2 + 7 * d(), 2.1 * d(), -1.6 + 2.1 * d(), d()], i * 4);
  const A = instancedBufferAttribute(new InstancedBufferAttribute(a, 4));
  const T = U.t,
    s = A.w,
    c = vec3(
      A.x.add(sin(T.mul(0.21).add(s.mul(40))).mul(0.3)),
      fract(A.y.div(2.2).sub(T.mul(s.mul(0.012).add(0.006)))).mul(2.2),
      A.z.add(sin(T.mul(0.17).add(s.mul(70))).mul(0.15)),
    ),
    size = s.mul(s).mul(0.024).add(0.011);
  m.positionNode = c.add(positionGeometry.mul(size));
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.fog = false;
  const r = length(uv().sub(0.5)).mul(2);
  const k = TSL.varying(
    beam(c)
      .add(exp(length(c.xy.sub(S.xy)).div(-0.7)).mul(0.5))
      .mul(
        sin(T.mul(1.3).add(s.mul(90)))
          .mul(0.4)
          .add(0.6),
      ),
  );
  m.colorNode = vec4(U.sun.add(0.15).mul(k).mul(U.open).mul(float(1).sub(r).max(0)).mul(2.6), 1);
  const M = new InstancedMesh(g, m, n),
    I = new Matrix4();
  for (let i = 0; i < n; i++) M.setMatrixAt(i, I);
  M.frustumCulled = false;
  M.renderOrder = 6;
  return M;
}
