/**
 * What the one with the eye is made of, wherever it is seen: its hide, its one great eye with two lids, and the stalk that carries it.
 * The cave shows only this much of it (../places/cave/eye.ts); draw.ts has the rest.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshPhysicalNodeMaterial, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp } from '../../core/math';
import { fbm } from '../sculpt';
import { LAYERS, MEAN } from '../materials/textures';
import { tri } from '../materials/matter';
import { bumpy } from '../materials/fine-relief';
const {
  acos,
  attribute,
  clamp: clampn,
  dot,
  exp,
  float,
  mix,
  normalLocal,
  normalView,
  normalize,
  positionLocal,
  pow,
  smoothstep,
  uniform,
  vec2,
  vec3,
} = TSL as any;
const R = 1.0,
  DEG = Math.PI / 180;
const lin = (h) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};
/** A thick cap of clay over the ball: out, round its rolled edge, and back inside. */
export function cap(seed: number, thick = 0.27) {
  const nx = 72,
    rows = [],
    P = [],
    I = [],
    TH = 70 * DEG;
  for (let i = 0; i <= 40; i++) rows.push([(TH * i) / 40, 1]);
  for (let i = 1; i <= 8; i++) rows.push([TH, 1 - i / 8, i / 8]);
  for (let i = 1; i <= 5; i++) rows.push([TH * (1 - i / 6), 0]);
  for (const [th, k, roll] of rows)
    for (let j = 0; j <= nx; j++) {
      const a = (j / nx) * Math.PI * 2,
        x = Math.sin(a),
        z = Math.cos(a),
        b = roll === undefined ? 0 : Math.sin(roll * Math.PI) * 0.085,
        n = fbm(x * Math.sin(th) * 1.6 + seed, Math.cos(th) * 1.6, z * Math.sin(th) * 1.6, 3),
        fat = 1 + 0.3 * Math.exp(-(((th - TH) / 0.35) ** 2)),
        t = th + b + 0.05 * fbm(x * 1.4 + seed, 2, z * 1.4, 2) * (th / TH),
        r =
          R *
          (1.02 +
            thick *
              k *
              fat *
              (1 + 0.6 * n) *
              (1 - 0.42 * Math.exp(-(((th - 0.62 * TH - 0.16 * fbm(x * 1.2 + seed, 1, z * 1.2, 2)) / 0.07) ** 2))) +
            (k > 0.5 ? 0.012 * Math.min(1, th * 3) * fbm(x * 6 + seed, th * 5, z * 6, 2) : 0));
      P.push(Math.sin(t) * x * r, Math.cos(t) * r, Math.sin(t) * z * r);
    }
  const w = nx + 1;
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < nx; j++) {
      const a = i * w + j;
      I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < rows.length; i++) {
    const a = i * w,
      b = a + nx,
      v = new Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}
/** `rest`: the clay is stuck to the shape as it was before it was stretched (the geometry's `rest`). `lit`: a place's own light, added to its glow (see eyeball). */
export function flesh(tint = '#78404c', size = 1.7, rest = false, lit = null) {
  const m = new MeshPhysicalNodeMaterial(),
    p = rest ? attribute('rest', 'vec3') : positionLocal,
    t = tri(p.div(size), normalLocal, float(LAYERS.indexOf('oxblood'))).toVar(),
    M = MEAN.oxblood.map((v) => v ** 2.2 + 0.02),
    c = lin(tint)
      .mul(mix(vec3(1), t.rgb.add(0.02).div(vec3(...M)), 0.6))
      .mul(mix(float(0.6), float(1.1), smoothstep(0.15, 0.6, t.a)))
      .toVar(),
    N = bumpy(p.div(size), normalLocal, float(LAYERS.indexOf('oxblood')), 0.03, positionLocal).toVar(),
    N2 = bumpy(p.div(0.55), normalLocal, float(LAYERS.indexOf('ochre')), 0.05, positionLocal).toVar(),
    t2 = tri(p.div(0.55), normalLocal, float(LAYERS.indexOf('ochre'))).toVar();
  m.colorNode = c.mul(mix(float(0.45), float(1), smoothstep(0.18, 0.42, t2.a)));
  m.normalNode = normalize(N.add(N2));
  m.clearcoatNormalNode = N2;
  m.roughnessNode = clampn(float(0.68).add(t.a.sub(0.5).mul(0.3)), 0.2, 1);
  m.clearcoatNode = smoothstep(0.4, 0.62, t2.a)
    .mul(smoothstep(0.25, 0.5, t.a))
    .mul(0.85);
  m.clearcoatRoughness = 0.22; // it shines in crumbs, not in a sheet
  if (lit) m.emissiveNode = lit.sunOn(c, N, 0.35);
  return m;
}
/** The ball's clay, looking along z, and how wide its pupil is.
 * `lit`: light that a place makes itself (the cave: light.ts), as sunOn(colour, normal, wrap) and the colour of the sun that gets past it. */
export function eyeball(lit = null) {
  const pupil = uniform(1),
    m = new MeshPhysicalNodeMaterial(),
    t = tri(positionLocal.div(1.9), normalLocal, float(LAYERS.indexOf('eye'))).toVar(),
    t2 = tri(positionLocal.div(0.62), normalLocal, float(LAYERS.indexOf('eye'))).toVar(),
    M = MEAN.eye.map((v) => v ** 2.2 + 0.02);
  const ang = acos(clampn(normalize(positionLocal).z, -1, 1)),
    ragged = t2.a.sub(0.5).mul(0.075).add(t.a.sub(0.5).mul(0.1)),
    a = ang.add(ragged).sub(pupil.mul(0.36)).toVar(),
    hole = smoothstep(0.008, -0.012, a),
    ring = exp(pow(a.div(0.025), 2).negate()),
    clayC = lin('#ffdcb8')
      .mul(1.25)
      .mul(
        mix(
          vec3(1),
          t.rgb
            .add(0.02)
            .div(vec3(...M))
            .pow(vec3(1.7)),
          1,
        ),
      )
      .mul(
        mix(
          vec3(1),
          t2.rgb
            .add(0.02)
            .div(vec3(...M))
            .pow(vec3(1.6)),
          0.8,
        ),
      )
      .mul(mix(float(0.5), float(1.08), smoothstep(0.2, 0.6, t2.a)))
      .mul(float(1).sub(ring.mul(0.4)))
      .mul(float(1).sub(exp(a.max(0).div(-0.09)).mul(0.16)));
  const blackC = mix(lin('#0a0504'), lin('#3a1a0c'), smoothstep(-0.13, -0.01, a).mul(0.55)),
    c = mix(clayC, blackC, hole).toVar(),
    N = normalize(
      mix(bumpy(positionLocal.div(1.1), normalLocal, float(LAYERS.indexOf('eye')), 0.05), normalView, hole.mul(0.96)),
    ).toVar();
  m.colorNode = c;
  m.normalNode = N;
  m.roughnessNode = mix(float(0.5), float(0.16), hole);
  m.clearcoatNode = mix(float(0.2), float(1), hole);
  m.clearcoatNormalNode = N;
  m.clearcoatRoughness = 0.3;
  const glint = (x, y, z, k) => smoothstep(k, k + 0.007, dot(normalView, normalize(vec3(x, y, z)))); // the wet spots stay where the light is, however it turns
  const place = lit
    ? lit.sunOn(c.mul(0.35), N, 0.2).add(
        c
          .mul(lit.sun)
          .mul(pow(float(1).sub(normalView.z.max(0)), 2.5))
          .mul(normalView.x.max(0))
          .mul(1.6),
      )
    : vec3(0);
  m.emissiveNode = place
    .add(
      vec3(1, 0.86, 0.66)
        .mul(
          glint(0.3, 0.2, 0.93, 0.992)
            .mul(0.5)
            .add(glint(0.62, -0.24, 0.74, 0.9985).mul(0.18)),
        )
        .mul(hole.mul(0.8).add(0.2)),
    )
    .add(
      (() => {
        const v = normalize(positionLocal).xy.div(pupil.mul(0.36)),
          at = (x, y, r) => exp(pow(v.sub(vec2(x, y)).length().div(r), 2).negate());
        return vec3(0.1, 0.11, 0.15)
          .mul(at(-0.5, 0.42, 0.28))
          .add(
            vec3(0.5, 0.17, 0.03)
              .mul(smoothstep(0.55, 0.85, v.length()))
              .mul(at(0.5, -0.65, 0.4)),
          )
          .mul(hole);
      })(),
    ); // a pale patch of sky in it, and an amber edge below
  return { material: m, pupil };
}
/** The stalk: a thick wrinkled tube from outside to the back of the ball. Pushed together it is fat and full of folds, pulled out it is thin and smooth. */
export function stalk(skin) {
  const N = 110,
    M = 32,
    n = (N + 1) * (M + 1),
    pos = new Float32Array(n * 3),
    rest = new Float32Array(n * 3),
    I = [];
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      rest.set([(i / N) * 4.2, Math.cos(a) * 0.42, Math.sin(a) * 0.42], (i * (M + 1) + j) * 3);
      if (i < N && j < M) {
        const q = i * (M + 1) + j;
        I.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1);
      }
    }
  const g = new BufferGeometry(),
    P = new BufferAttribute(pos, 3);
  g.setAttribute('position', P);
  g.setAttribute('rest', new BufferAttribute(rest, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const mesh = new Mesh(g, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const p = new Vector3(),
    q = new Vector3(),
    dir = new Vector3(),
    side = new Vector3(),
    up = new Vector3(),
    mix3 = (o, a, b, c, d, t) => {
      const s = 1 - t;
      return o
        .copy(a)
        .multiplyScalar(s * s * s)
        .addScaledVector(b, 3 * s * s * t)
        .addScaledVector(c, 3 * s * t * t)
        .addScaledVector(d, t * t * t);
    },
    B = new Vector3(),
    C = new Vector3();
  return {
    mesh,
    /** From A to the back of the ball. bend: how it hangs through (-) or humps up (+); shiver: ripples running along it; lead: 0 leaves flat, 1/3 straight at it. */
    lay(A, end, bend, shiver, beat, lead = 0, fat = 1) {
      const long = Math.hypot(end.x - A.x, end.y - A.y),
        tight = clamp((long - 2.4) / 3, 0, 1);
      B.set(A.x + (end.x - A.x) * 0.42, A.y + (end.y - A.y) * lead + bend * 0.9, A.z + 0.4);
      C.set(end.x - (end.x - A.x) * 0.3, end.y - (end.y - A.y) * lead + bend * 0.7, end.z - 0.15);
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        mix3(p, A, B, C, end, t);
        mix3(q, A, B, C, end, Math.min(1, t + 0.01));
        mix3(dir, A, B, C, end, Math.max(0, t - 0.01));
        dir.subVectors(q, dir).normalize();
        side.set(0, 0, 1).addScaledVector(dir, -dir.z).normalize();
        up.crossVectors(side, dir);
        const fold = (1 - 0.75 * tight) * 0.075 * Math.sin(t * 58 + 0.8 * Math.sin(t * 13)),
          run = shiver * 0.05 * Math.sin(t * 24 - beat * 2.1),
          r =
            (0.52 - 0.17 * tight) * (1 - 0.22 * Math.sin(Math.PI * t) * tight) +
            fold +
            run +
            0.16 * Math.exp(-((1 - t) * 9));
        for (let j = 0; j <= M; j++) {
          const a = (j / M) * Math.PI * 2,
            k = r * fat * (1 + 0.05 * Math.sin(a * 3 + i * 0.4)),
            o = (i * (M + 1) + j) * 3;
          pos[o] = p.x + (up.x * Math.cos(a) + side.x * Math.sin(a)) * k;
          pos[o + 1] = p.y + (up.y * Math.cos(a) + side.y * Math.sin(a)) * k;
          pos[o + 2] = p.z + (up.z * Math.cos(a) + side.z * Math.sin(a)) * k;
        }
      }
      P.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
