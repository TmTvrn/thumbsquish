/**
 * Little things that hang in the air. They are carried by their own slow circles, bob on twos, and keep away from him.
 * seed (L1): a small clay turnip with a round head, two ear-like wings and a parasol of fine white hairs.     glow (L4): an amber bead with a spark in it and four clear wings.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LAYERS } from '../materials/textures';
import { tri } from '../materials/matter';
import { dice, join, boulder, v3 } from '../sculpt';
import { bell, facing, hide, ray, rgb, sight, upward } from '../materials/living';
const {
  attribute,
  clamp,
  float,
  instance,
  mix,
  normalGeometry,
  positionGeometry,
  pow,
  smoothstep,
  varying,
  vec3,
  vec4,
  modelWorldMatrix,
} = TSL as any;
const bare = (g) => {
  for (const k of ['uv', 'band']) g.deleteAttribute(k);
  return g;
};
/** Fine hairs from one point, opening like a parasol: each a thin strip, twice bent. */
function hairs(n: number, seed: number) {
  const d = dice(seed),
    P = [],
    N = [],
    S = [],
    I = [];
  for (let i = 0; i < n; i++) {
    const t = Math.sqrt((i + 0.5) / n),
      a = i * 2.39996 + d(),
      th = t * 1.3 + (d() - 0.5) * 0.16,
      l = 0.3 * (0.74 + 0.36 * d()),
      dir = v3(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)),
      out = v3(Math.cos(a), 0, Math.sin(a)),
      b = P.length / 3;
    for (let k = 0; k < 4; k++) {
      const q = k / 3,
        p = dir
          .clone()
          .multiplyScalar(l * q)
          .addScaledVector(out, 0.075 * q * q * t)
          .add(v3(0, 0.02 * q * (1 - q), 0)),
        w = 0.008 * (1 - q * 0.62),
        s = v3(0, 0, 1).cross(dir).normalize();
      for (const m of [-1, 1]) {
        P.push(p.x + s.x * w * m, p.y + s.y * w * m, p.z + s.z * w * m);
        N.push(dir.x * 0.6, dir.y * 0.6 + 0.3, 0.7);
        S.push(q);
      }
      if (k) {
        const c = b + k * 2;
        I.push(c - 2, c - 1, c, c, c - 1, c + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('shade', new BufferAttribute(new Float32Array(S), 1));
  g.setIndex(I);
  return g;
}
/** A clear wing: a long leaf from the origin along +x, slightly cupped. `leaf`: along 0..1, across -1..1 */
function wing() {
  const P = [],
    L = [],
    I = [],
    n = 10,
    m = 4;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const t = i / n,
        u = (j / m) * 2 - 1,
        w =
          0.074 *
          (t < 0.64
            ? 0.14 + 0.86 * Math.sin((t / 0.64) * 1.5708) ** 1.6
            : Math.sqrt(Math.max(0.0004, 1 - ((t - 0.64) / 0.362) ** 2)));
      P.push(t * 0.3, u * w, 0.03 * (1 - u * u) * Math.sin(t * 3));
      L.push(t, u);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      I.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('leaf', new BufferAttribute(new Float32Array(L), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** perch: it sits there instead of hanging in the air, goes up out of his way and comes back down to sit. */
export function drifters(
  at: { x: number; y: number; z: number; s: number; perch?: boolean }[],
  skin: 'seed' | 'glow',
  /** another country's colours for a seed: its body, its wings */ tints: [string, string] = ['#b8664c', '#c07a5c'],
) {
  const root = new Group(),
    n = Math.max(1, at.length),
    clay = skin === 'seed',
    inst = (g, m, k = 1) => {
      const q = new InstancedMesh(g, m, n * k);
      q.count = at.length * k;
      q.frustumCulled = false;
      q.castShadow = q.receiveShadow = clay;
      root.add(q);
      return q;
    };
  let body, tuft, wings, lit;
  if (clay) {
    const pot = boulder([0.185, 0.17, 0.175], { seed: 5, rough: 0.05, detail: 34 }),
      P = pot.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      if (y > 0.055) P.setY(i, 0.055 + (y - 0.055) * 0.28);
      else if (Math.hypot(P.getX(i), P.getZ(i)) < 0.03) P.setY(i, y - 0.026);
    }
    pot.computeVertexNormals();
    const top = boulder([0.118, 0.108, 0.115], { seed: 8, rough: 0.05, detail: 22 }).translate(0.004, 0.158, 0);
    body = inst(
      join([bare(pot), bare(top)]),
      hide({
        layer: 'berry',
        tint: tints[0],
        size: 0.9,
        bump: 1.4,
        rough: 0.72,
        contrast: 1.6,
        then: (c) => {
          const y = positionGeometry.y,
            fold = smoothstep(0, 0.035, y.sub(0.068).abs()).oneMinus().mul(0.5);
          return c.mul(mix(float(0.62), float(1.08), smoothstep(-0.18, 0.06, y))).mul(float(1).sub(fold));
        },
      }),
    );
    const ear = boulder([0.062, 0.036, 0.055], { seed: 3, rough: 0.14, detail: 14 }).translate(0.022, 0.012, 0.01);
    wings = inst(
      bare(ear),
      hide({ layer: 'berry', tint: tints[1], size: 0.9, bump: 1.2, rough: 0.72, contrast: 1.5 }),
      2,
    );
    const h = new MeshStandardNodeMaterial(),
      t = varying(attribute('shade', 'float'));
    h.side = DoubleSide;
    h.roughness = 0.9;
    h.colorNode = mix(rgb('#d9b08c'), rgb('#fff3e2'), smoothstep(0, 0.35, t));
    h.emissiveNode = rgb('#ffe2c4').mul(0.2);
    tuft = inst(hairs(62, 3), h);
    tuft.castShadow = false;
  } else {
    const g = bare(boulder([0.165, 0.128, 0.14], { seed: 5, rough: 0.05, detail: 28 }));
    lit = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('own', lit);
    const own = varying(attribute('own', 'vec4')),
      m = new MeshPhysicalNodeMaterial(),
      D = sight(),
      c = varying(modelWorldMatrix.mul(vec4(attribute('own', 'vec4').xyz, 1)).xyz),
      f = facing(),
      edge = pow(float(1).sub(f), 2.2),
      q = tri(positionGeometry.mul(2.6), normalGeometry, float(LAYERS.indexOf('jelly'))),
      size = TSL.attribute('big', 'float');
    g.setAttribute('big', new InstancedBufferAttribute(new Float32Array(at.map((p) => p.s)), 1));
    const k = varying(size),
      d1 = ray(c.add(vec3(k.mul(0.025), k.mul(-0.06), 0)), D);
    m.colorNode = rgb('#b0683c').mul(0.55);
    m.roughness = 0.14;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.05;
    m.metalness = 0;
    m.emissiveNode = rgb('#ff8a2c')
      .mul(
        bell(d1, k.mul(0.032))
          .mul(3.2)
          .add(bell(d1, k.mul(0.085)).mul(0.85))
          .add(0.1),
      )
      .mul(q.a.mul(0.8).add(0.6))
      .mul(own.w)
      .add(rgb('#ffb98c').mul(edge).mul(0.55));
    body = inst(g, m);
    body.castShadow = false;
    const w = new MeshPhysicalNodeMaterial(),
      l = varying(attribute('leaf', 'vec2')),
      t = l.x,
      u = l.y,
      rim = smoothstep(0.72, 0.97, u.abs()).max(smoothstep(0.93, 0.99, t)),
      vein = smoothstep(0.02, 0.09, u.abs())
        .oneMinus()
        .max(
          smoothstep(0.03, 0.14, u.abs().mul(2.2).add(t.mul(5)).fract().sub(0.5).abs())
            .oneMinus()
            .mul(0.45),
        ),
      line = clamp(rim.add(vein.mul(0.55)), 0, 1);
    w.side = DoubleSide;
    w.transparent = true;
    w.depthWrite = false;
    w.roughness = 0.2;
    w.metalness = 0;
    w.colorNode = rgb('#aab4cc');
    w.emissiveNode = rgb('#aebbe0')
      .mul(line.mul(0.8).add(0.1))
      .add(
        rgb('#ff9a50')
          .mul(pow(float(1).sub(t), 4))
          .mul(0.6),
      );
    w.opacityNode = line.mul(0.6).add(0.3);
    wings = inst(wing(), w, 4);
    wings.castShadow = false;
    wings.renderOrder = 2;
  }
  const S = at.map((p, i) => {
      const d = dice(i * 7 + 3);
      return {
        p,
        t: d() * 40,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        tilt: 0,
        turn: d() * 6,
        fear: 0,
        w: 0.75 + 0.5 * d(),
        f: d() * 9,
        open: 1,
      };
    }),
    M = new Matrix4(),
    W = new Matrix4(),
    Q = new Quaternion(),
    T = new Quaternion(),
    A = v3(0, 0),
    C = v3(0, 0),
    one = v3(1, 1, 1),
    X = v3(1, 0),
    Y = v3(0, 1),
    Z = v3(0, 0, 1);
  let beat = -1;
  const draw = () => {
    S.forEach((s, i) => {
      const k = s.p.s,
        flap = Math.sin(s.t * (clay ? 2.4 * s.w + s.fear * 9 : 33)) * (clay ? 0.1 + 0.4 * s.fear : 0.42);
      A.set(s.p.x + s.x, s.p.y + s.y, s.p.z + s.z);
      Q.setFromAxisAngle(Z, s.tilt).multiply(T.setFromAxisAngle(Y, (clay ? 0.28 : 0.45) * Math.sin(s.turn)));
      M.compose(A, Q, C.set(k, k, k));
      body.setMatrixAt(i, M);
      if (clay) {
        for (const e of [0, 1])
          wings.setMatrixAt(
            i * 2 + e,
            W.compose(
              C.set(e ? 0.15 : -0.15, 0.05, 0),
              T.setFromAxisAngle(Y, e ? 0 : Math.PI).multiply(new Quaternion().setFromAxisAngle(Z, 0.1 + flap)),
              one,
            ).premultiply(M),
          );
        tuft.setMatrixAt(
          i,
          W.compose(
            C.set(0.004, 0.255, 0),
            T.setFromAxisAngle(Z, -s.tilt * 0.9),
            C.clone().set(s.open, 2 - s.open, s.open),
          ).premultiply(M),
        );
      } else {
        [
          [0.45, 0.95, 0.35],
          [Math.PI - 0.12, 0.8, 0.3],
          [1.25, 0.8, -0.35],
          [2.2, 0.62, -0.4],
        ].forEach(([a, l, y], e) => {
          const b = a + (a > 1.57 ? -1 : 1) * flap * (e < 2 ? 1 : 0.7);
          wings.setMatrixAt(
            i * 4 + e,
            W.compose(
              C.set(Math.cos(a) * 0.035, 0.112, (e < 2 ? 1 : -1) * 0.02),
              T.setFromAxisAngle(Z, b).multiply(new Quaternion().setFromAxisAngle(X, y * (a > 1.57 ? -1 : 1))),
              C.clone().set(l, l, l),
            ).premultiply(M),
          );
        });
        const fl =
          0.86 + 0.12 * Math.sin(s.t * 2.3 * s.w) + 0.1 * Math.sin(s.t * 7.1 + i) * Math.sin(s.t * 1.7) + 0.7 * s.fear;
        lit.setXYZW(i, A.x, A.y, A.z, fl);
      }
    });
    for (const m of [body, tuft, wings]) if (m) m.instanceMatrix.needsUpdate = true;
    if (lit) lit.needsUpdate = true;
  };
  draw();
  return {
    root,
    update(w, f) {
      if (f.beat === beat || !at.length) return;
      const gone = beat < 0 ? 1 : Math.min(3, f.beat - beat),
        dt = gone / 12;
      beat = f.beat;
      const H = w.hero;
      for (const s of S) {
        s.t += dt;
        const t = s.t * s.w,
          px = s.p.x + s.x,
          py = s.p.y + s.y,
          dx = px - H.u,
          dy = py - (H.y + 0.6),
          D = Math.hypot(dx, dy, s.p.z + s.z) || 1,
          k = Math.max(0, 1 - D / 2.4),
          loose = s.p.perch ? 0.05 : 1,
          hx = loose * (0.3 * Math.sin(t * 0.31 + s.f) + 0.08 * Math.sin(t * 0.9)),
          hy = loose * (0.15 * Math.sin(t * 0.43 + s.f * 2) + 0.055 * Math.sin(t * 2.1));
        s.fear += ((k > 0.05 ? Math.min(1, k * 2.5) : 0) - s.fear) * Math.min(1, dt * (k > 0.05 ? 7 : 0.9));
        s.vx += ((hx - s.x) * 1.3 - s.vx * 1.7 + (dx / D) * k * 13) * dt;
        s.vy += ((hy - s.y) * 1.6 - s.vy * 1.8 + Math.max(0.35, dy / D) * k * 11) * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z = loose * 0.16 * Math.sin(t * 0.37 + s.f * 3);
        if (s.p.perch && s.y < 0) {
          s.y = 0;
          s.vy = Math.max(0, s.vy);
        }
        s.tilt +=
          (Math.max(-0.5, Math.min(0.5, -s.vx * 0.55)) + 0.05 * Math.sin(t * 1.3) - s.tilt) * Math.min(1, dt * 5);
        s.turn += dt * 0.5 * s.w;
        s.open = Math.max(0.72, Math.min(1.15, 1 - s.vy * 0.3 + 0.03 * Math.sin(t * 2.1)));
      }
      draw();
    },
  };
}
