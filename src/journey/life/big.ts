/**
 * One of the big ones. Heavy, slow, soft, and not looking where it steps.
 * Sculpted parts, no rig: body, head, four legs that are pulled and pressed between the hip and a foot that stays where it was put, and springs for whatever hangs on: the head on the body, the berries on the head.
 * It counts the ground it covers itself, by watching where `root` is: move root any way you like and the feet do not slide.
 */
// @ts-nocheck
import {
  BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  Vector4,
} from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';
import { LAYERS } from '../materials/textures';
import { tri } from '../materials/matter';
import { dice, fbm, boulder, noise, spots, v3 } from '../sculpt';
import { mossMesh, sit } from './moss';
import { bell, facing, hide, ray, rgb, sight, upward } from '../materials/living';
const {
  attribute,
  clamp,
  dot,
  float,
  instanceIndex,
  max,
  min,
  mix,
  modelWorldMatrix,
  modelWorldMatrixInverse,
  normalGeometry,
  normalWorld,
  normalize,
  positionGeometry,
  positionWorld,
  pow,
  smoothstep,
  uniform,
  uniformArray,
  varying,
  vec3,
  vec4,
} = TSL as any;

/** One whole round of steps moves it so far at size 1, and takes so many seconds. */
const STRIDE = 3,
  ROUND = 4.6,
  DOWN = 0.74,
  REACH = STRIDE * DOWN;
/** hind near, fore near, hind far, fore far: home of the foot x and z, where the hip is, how thick, when it steps */
const LEGS = [
  [-2.7, 2.05, 4.15, 1.24, 0],
  [1.85, 2.15, 4.15, 1.22, 0.27],
  [-2.1, -1.8, 4.1, 1.14, 0.5],
  [2.35, -1.75, 4.1, 1.12, 0.77],
];
const BODY = v3(0, 6.45, 0),
  NECK = v3(2.35, 7.75, 0.25),
  HEAD = v3(1.2, 0.42, 0.35),
  EYE = [v3(0.45, 0.33, 0.83).normalize(), v3(0.5, 0.33, -0.8).normalize()],
  HR = [1.92, 1.74, 1.78],
  ER = 0.5;
const ease = (t) => t * t * (3 - 2 * t),
  cl = (x, a, b) => Math.min(b, Math.max(a, x));
/** A ball pushed into a shape by f(direction) => point. */
const form = (n, f, shade) => {
  const g = mergeVertices(
      new SphereGeometry(1, n, Math.round(n * 0.62)).deleteAttribute('uv').deleteAttribute('normal'),
      1e-5,
    ),
    P = g.attributes.position,
    s = new Float32Array(P.count),
    p = v3(0, 0);
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    const u = p.clone(),
      q = f(u);
    P.setXYZ(i, q.x, q.y, q.z);
    s[i] = shade ? shade(q, u) : 1;
  }
  g.setAttribute('shade', new BufferAttribute(s, 1));
  g.computeVertexNormals();
  return g;
};

export interface BigOne {
  root: any;
  look: [number, number, number] | null;
  walk: number;
  update(w, f): void;
  /** One whole round of steps covers this much ground (own space, along +x: times root's scale) */ stride: number;
  /** how fast to move root while walk is 1, in own units a second: root.position.x += speed * walk * scale * dt */ speed: number;
  /** its body tipped back, in radians: 0.15 sits it deeper behind, for wading */ tilt: number;
  /** 0 wide awake .. 1 asleep. It blinks by itself */ sleepy: number;
  /** calls back with where a foot came down (world) and which: for dust, ripples, a shake of the camera */ onStep:
    ((at: any, leg: number) => void) | null;
}
export function bigOne(o: {
  skin: 'clay' | 'jelly';
  seed?: number;
  /** berries on its head (default: clay has them, jelly has not) */ berries?: boolean;
  /** how strongly it glows, jelly only (1) */ glow?: number;
  /** the colours of its body, its head and lids, and its legs, clay only */ tints?: [string, string, string];
}): BigOne {
  const clay = o.skin === 'clay',
    seed = o.seed ?? 1,
    sd = seed * 3.7,
    d = dice(seed + 90),
    root = new Group(),
    it = new Group();
  root.add(it);
  // ---- shapes
  const body = form(
    84,
    (u) => {
      // a sack: fuller behind and below, a fold where the haunch begins, a chest under the head
      const e = (x) => Math.sign(x) * Math.abs(x) ** 0.95,
        x = e(u.x),
        y = e(u.y),
        z = e(u.z),
        wide = 1 + 0.05 * Math.sin(x * 2 + 0.6);
      let k = 1 + 0.038 * noise(u.x * 1.3 + sd, u.y * 1.3, u.z * 1.3) + 0.032 * fbm(u.x * 3.4 + sd, u.y * 4, u.z * 4);
      k -= 0.055 * Math.exp(-(((u.x + 0.77 + 0.08 * u.y * u.y) / 0.05) ** 2)) * (1 - 0.6 * Math.max(0, u.y));
      k -= 0.02 * Math.exp(-(((u.x - 0.42 - 0.12 * u.y) / 0.07) ** 2)) * Math.max(0, u.z);
      return v3(x * 4.75 * k - 0.12, y * (y > 0 ? 3.2 : 3.45) * k * wide + 0.12 * x, z * 3.1 * k);
    },
    (q, u) => 1 - 0.3 * Math.exp(-(((u.x + 0.77 + 0.08 * u.y * u.y) / 0.045) ** 2)) * (1 - 0.5 * Math.max(0, u.y)),
  );
  const head = form(
    54,
    (u) => {
      const k = 1 + 0.05 * noise(u.x * 1.5 + sd + 9, u.y * 1.5, u.z * 1.5) + 0.02 * fbm(u.x * 5, u.y * 5 + sd, u.z * 5),
        jowl = 1 + 0.09 * Math.max(0, -u.y) * Math.max(0, u.x + 0.3),
        brow = EYE.reduce((m, e) => Math.max(m, Math.exp(-((u.distanceTo(v3(e.x, e.y + 0.3, e.z)) / 0.3) ** 2))), 0);
      return v3(u.x * HR[0] * k * jowl, u.y * HR[1] * k, u.z * HR[2] * k).multiplyScalar(1 + 0.045 * brow);
    },
    (q, u) =>
      1 - 0.32 * EYE.reduce((m, e) => Math.max(m, Math.exp(-((Math.max(0, u.distanceTo(e) - 0.24) / 0.07) ** 2))), 0),
  );
  // a leg of height 1: y 0 is the sole, 1 the hip; radius 1 before it is placed. Round on top, a soft wide foot
  const leg = form(
    30,
    (u) => {
      const y = u.y,
        a = Math.atan2(u.z, u.x),
        r = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(y) ** (y < 0 ? 9 : 3.2)))),
        t = (y + 1) / 2,
        k =
          1 +
          0.05 * noise(Math.cos(a) * 1.4 + sd, t * 2.5, Math.sin(a) * 1.4) +
          0.02 * fbm(Math.cos(a) * 3, t * 7 + sd, Math.sin(a) * 3);
      return v3(
        Math.cos(a) * r * k * (0.95 + 0.14 * (1 - t) ** 3),
        t * 1.27,
        Math.sin(a) * r * k * (0.95 + 0.14 * (1 - t) ** 3),
      );
    },
    (q) => 0.62 + 0.38 * Math.min(1, q.y * 3.2),
  );
  // ---- shadow they throw on each other, worked in: where the head and the near legs touch the body (world)
  const near = [new Vector4(), new Vector4(), new Vector4()],
    hugs = uniformArray(near, 'vec4'),
    P = positionWorld,
    N = normalWorld;
  const tuck = (list) => {
    let k = float(1);
    for (const i of list) {
      const q = hugs.element(i),
        v = q.xyz
          .sub(P)
          .mul(i ? vec3(1, 0.3, 1) : 1)
          .toVar(),
        l = v.length().toVar();
      k = k.mul(
        float(1).sub(
          smoothstep(q.w.mul(1.75), q.w.mul(0.92), l)
            .mul(0.62)
            .mul(clamp(dot(N, v.div(l)).add(0.75), 0, 1)),
        ),
      );
    }
    return k;
  };
  const low = (c) => {
    const y = N.y.toVar();
    return c.mul(mix(float(0.42), float(1), smoothstep(-0.85, 0.35, y)));
  };
  let mBody,
    mHead,
    mLeg,
    mLid,
    mEye,
    U = null;
  const eyeP = normalize(positionGeometry),
    gz = eyeP.z.clamp(-1, 1).acos().toVar();
  if (clay) {
    const mottled = (a, b) => (c, h) => low(c.mul(mix(rgb(a), rgb(b), smoothstep(-0.35, 0.8, N.y)))),
      skin = (tint, tone, more = {}) =>
        hide({
          layer: 'skin',
          tint,
          size: 4.4,
          bump: 0.8,
          rough: 0.84,
          contrast: 1.6,
          shade: true,
          then: tone,
          ...more,
        });
    mBody = skin(o.tints?.[0] ?? '#c57f50', (c, h) => mottled('#96849c', '#fff6ea')(c, h).mul(tuck([0, 1, 2])));
    mHead = skin(o.tints?.[1] ?? '#c8875a', mottled('#a08a98', '#fff6ea'));
    mLeg = skin(o.tints?.[2] ?? '#bc9072', mottled('#a88c88', '#ffffff'), {
      p: positionGeometry.mul(vec3(1.1, 5, 1.1)).add(vec3(varying(float(instanceIndex)).mul(3.7), 0, 0)),
    });
    mLid = hide({
      layer: 'skin',
      tint: o.tints?.[1] ?? '#b0734c',
      size: 4,
      bump: 1,
      rough: 0.8,
      contrast: 1.5,
      p: positionGeometry.mul(0.5),
    });
  } else {
    // clear: a cold violet skin, and far inside a few warm lights. Each light is a point we look past; how close our look passes is how bright it is
    const pow1 = o.glow ?? 1;
    U = { beat: uniform(1), top: uniform(1) };
    const mk = (r = 0.42) => {
        const m = new MeshPhysicalNodeMaterial();
        m.metalness = 0;
        m.roughness = r;
        m.clearcoat = 0.2;
        m.clearcoatRoughness = 0.3;
        return m;
      },
      f = facing(),
      edge = pow(float(1).sub(f), 2.4),
      up = upward(),
      jam = (s) => tri(positionGeometry.div(s), normalGeometry, float(LAYERS.indexOf('jelly'))),
      skin = (a, b) => mix(rgb(a), rgb(b), smoothstep(-0.7, 0.8, up)),
      rim = mix(rgb('#a0705f'), rgb('#9fb2e0'), smoothstep(-0.5, 0.6, up))
        .mul(edge)
        .mul(smoothstep(-0.6, 0.9, up).mul(0.75).add(0.25));
    const D = normalize(modelWorldMatrixInverse.mul(vec4(sight(), 0)).xyz).toVar(),
      O = positionGeometry,
      pass = (c) => {
        const v = c.sub(O);
        return v.sub(D.mul(dot(v, D))).length();
      }; // the look, in its own space
    const cells = [
      [-2.5, -1.3, 0.7, 0.42, 1.5],
      [-1.0, -1.35, 0.9, 0.3, 1.3],
      [-2.0, -0.35, 0.3, 0.26, 0.8],
      [-1.55, 0.75, 0.4, 0.2, 0.7],
      [-3.2, -0.9, 0.3, 0.24, 0.8],
      [-1.7, -1.9, 1.1, 0.3, 1.1],
      [0.9, -0.2, 0.8, 0.2, 0.55],
      [0.3, -1.8, 1, 0.24, 0.55],
      [2.2, -1.3, 0.5, 0.2, 0.3],
      [1.4, -2.1, 0.6, 0.26, 0.45],
      [-0.4, 0.1, 0.2, 0.16, 0.55],
      [2.9, -0.2, 0.4, 0.18, 0.28],
    ].map(([x, y, z, r, p]) => [x + (d() - 0.5) * 0.4, y + (d() - 0.5) * 0.3, z, r * 1.15, p]);
    let g = float(0);
    for (const [x, y, z, r, p] of cells) {
      const l = pass(vec3(x, y, z)).toVar();
      g = g.add(bell(l, float(r)).mul(p)).add(bell(l, float(r * 3.2)).mul(p * 0.16));
    }
    g = g.add(bell(pass(vec3(-1.9, -1.3, 0)), float(1.7)).mul(0.17));
    const t = jam(5).toVar();
    mBody = mk();
    mBody.colorNode = skin('#4a3d44', '#555c74').mul(tuck([0]).mul(0.5).add(0.5));
    mBody.emissiveNode = rgb('#ff8232')
      .mul(
        g
          .mul(t.a.mul(1).add(0.3))
          .mul(smoothstep(0.05, 0.6, f).mul(0.8).add(0.2))
          .mul(U.beat)
          .mul(pow1),
      )
      .add(skin('#3a2a2e', '#262c40').mul(0.6))
      .add(rim.mul(0.5));
    mHead = mk();
    const chin = pass(vec3(0.15, -1.5, 0.3));
    mHead.colorNode = skin('#5a464c', '#5c6480');
    mHead.emissiveNode = rgb('#ff8232')
      .mul(
        bell(chin, float(0.62))
          .mul(0.36)
          .add(bell(chin, float(0.25)).mul(0.2))
          .mul(smoothstep(0.1, 0.7, f))
          .mul(U.beat)
          .mul(pow1),
      )
      .add(skin('#3a2c36', '#2a3048').mul(0.65))
      .add(rim.mul(0.55));
    mLeg = mk(0.4);
    mLeg.colorNode = mix(rgb('#3f4356'), rgb('#666270'), attribute('shade', 'float'));
    mLeg.emissiveNode = skin('#262430', '#2c3044').mul(0.5).add(rim.mul(0.35));
    mLid = mk(0.35);
    mLid.colorNode = rgb('#5b5468');
    mLid.emissiveNode = rgb('#2a2538').mul(0.6);
    for (const m of [mBody, mHead]) {
      m.transparent = true;
      m.opacityNode = clamp(float(m === mHead ? 0.95 : 0.9).add(edge.mul(0.3)), 0, 1);
    }
  }
  mEye = hide({
    layer: 'eye',
    tint: clay ? '#dcc2aa' : '#d9cfd0',
    size: 2.2,
    bump: 0.5,
    rough: 0.35,
    coat: 0.8,
    then: (c) => {
      const q = gz,
        rag = eyeP.x.atan(eyeP.y).mul(7).sin().mul(0.012);
      return mix(
        rgb('#0b0909'),
        mix(
          rgb('#4a3a36'),
          c.mul(mix(float(0.75), float(1), smoothstep(0.55, 0.85, q))),
          smoothstep(0.46, 0.53, q.add(rag)),
        ),
        smoothstep(0.31, 0.36, q),
      );
    },
  });
  if (!clay) mEye.emissiveNode = mix(vec3(0), rgb('#8d8696'), smoothstep(0.46, 0.53, gz)).mul(0.42); // it has to read in the dark
  // ---- put together: 7 meshes
  const add = (m, on = it, s = true) => {
      m.castShadow = m.receiveShadow = s;
      m.frustumCulled = false;
      on.add(m);
      return m;
    },
    inst = (g, m, n) => {
      const q = new InstancedMesh(g, m, n);
      return add(q);
    };
  const B = add(new Mesh(body, mBody)),
    H = add(new Mesh(head, mHead)),
    L = inst(leg, mLeg, 4),
    E = inst(new SphereGeometry(ER, 26, 18), mEye, 2),
    Lid = inst(new SphereGeometry(ER * 1.13, 24, 9, 0, 6.2832, 0, 1.62), mLid, 4),
    fruit =
      (o.berries ?? clay)
        ? [
            [-0.34, 0.02, 0.1, 0.42],
            [0.36, 0.0, 0.16, 0.36],
            [0.05, 0.56, 0.05, 0.4],
            [0.56, 0.3, -0.12, 0.27],
          ]
        : [];
  const F = fruit.length
    ? inst(
        boulder(1, { seed: 4, rough: 0.05, scale: 0.8, detail: 22 }),
        clay ? hide({ layer: 'berry', tint: '#bb5647', size: 2.4, bump: 1.2, rough: 0.5, coat: 0.25 }) : mHead,
        fruit.length,
      )
    : null;
  if (!clay) for (const m of [B, H]) m.castShadow = false;
  let fur = null;
  const tufts = [];
  if (clay) {
    const back = spots(
        body,
        235,
        (s) => {
          const n = noise(s.p.x * 0.55 + sd, s.p.z * 0.6, 2),
            y = s.n.y;
          return (
            s.p.z > -2 &&
            ((s.p.x < -0.6 &&
              y > 0.52 - 0.5 * cl((-s.p.x - 1.5) / 2.6, 0, 1) + 0.1 * n &&
              s.p.y > 0.5 - 0.35 * s.p.x * 0.6) ||
              (y > 0.9 - 0.1 * n && s.p.x < 2.2) ||
              (Math.hypot(s.p.x - 0.4, (s.p.y - 1.55) * 0.9, 0) < 0.6 + 0.45 * n && s.n.z > 0))
          );
        },
        seed + 5,
      ),
      crown = spots(head, 16, (s) => s.n.y > 0.72 && s.p.x < -0.1 && s.p.z > -0.9, seed + 6);
    const thick = back.map((s) =>
      Math.min(1, back.reduce((n, q) => n + Math.max(0, 1 - q.p.distanceTo(s.p) / 0.9), 0) / 5),
    );
    back.forEach((s, i) =>
      tufts.push([0, sit(s.p, s.n, 0.2 + 0.24 * thick[i] + 0.1 * s.r, d), thick[i], 0.42 + 0.3 * d()]),
    );
    crown.forEach((s) => tufts.push([1, sit(s.p, s.n, 0.17 + 0.12 * s.r, d), 0.7, 0.45]));
    fur = mossMesh(
      tufts.map((q) => [q[1], q[2], q[3]]),
      { deep: '#3c4238', mid: '#76806a', tip: '#a9ab86', seed },
    );
    add(fur);
  }
  // ---- how it moves
  const feet = LEGS.map(([x]) => ({ x, y: 0, z: 0, t: -1, from: x, to: x, dur: 1 })),
    S = {
      y: 0,
      vy: 0,
      roll: 0,
      vr: 0,
      pitch: 0,
      vp: 0,
      side: 0,
      vs: 0,
      hy: 0,
      vhy: 0,
      hx: 0,
      vhx: 0,
      nod: 0,
      vn: 0,
      yaw: 0,
      vyaw: 0,
      lift: 0,
      vl: 0,
      cock: 0,
      b: fruit.map(() => [0, 0, 0, 0]),
      gaze: v3(0.3, -0.25, 0.9),
      t: d() * 40,
      phase: 0.1,
      blink: 2 + d() * 3,
      shut: 0,
      mind: 0,
      want: false,
      wx: 0.1,
      wy: 0,
      wt: 0,
      going: 0,
    };
  const spring = (a, va, to, k, c, dt) => {
      S[va] += ((to - S[a]) * k * k - S[va] * 2 * c * k) * dt;
      S[a] += S[va] * dt;
    },
    M = new Matrix4(),
    M2 = new Matrix4(),
    Q = new Quaternion(),
    Q2 = new Quaternion(),
    A = v3(0, 0),
    C = v3(0, 0),
    one = v3(1, 1, 1),
    X = v3(1, 0),
    Y = v3(0, 1),
    Z = v3(0, 0, 1),
    last = v3(0, 0),
    now = v3(0, 0),
    inv = new Matrix4();
  let beat = -1,
    held = null;
  const me: any = {
    root,
    look: null,
    walk: 0,
    stride: STRIDE,
    speed: STRIDE / ROUND,
    tilt: 0,
    sleepy: 0.4,
    onStep: null,
  };
  const pose = (dt, moved) => {
    S.t += dt;
    const going = Math.abs(moved) > 1e-4 || me.walk > 0.02,
      real = Math.abs(moved) > 1e-4 ? moved : me.walk > 0.02 ? me.walk * me.speed * dt : 0;
    S.going += ((going ? 1 : 0) - S.going) * Math.min(1, dt * 2.2);
    const was = S.phase;
    S.phase += real / STRIDE;
    // feet: one that is down stays where it is, one that is up goes to where it will be needed
    let up = 0,
      sx = 0,
      sz = 0,
      sn = 0,
      down = 0;
    LEGS.forEach(([hx, hz, , , off], i) => {
      const q = feet[i],
        p = (((S.phase + off) % 1) + 1) % 1,
        p0 = (((was + off) % 1) + 1) % 1,
        dir = Math.sign(real) || 1;
      if (q.t < 0) {
        q.x -= real;
        const due = real && (dir > 0 ? p >= DOWN && p0 < DOWN : p < DOWN && p0 >= DOWN),
          far = Math.abs(q.x - hx) > REACH * 0.62,
          rest = !going && S.going < 0.25 && Math.abs(q.x - hx) > 0.12 && feet.every((g) => g.t < 0);
        if (due || far || rest) {
          q.t = 0;
          q.from = q.x;
          q.to = rest ? hx : hx + (dir * REACH) / 2;
          q.dur = rest ? 0.9 : Math.min(1.25, ((1 - DOWN) * STRIDE) / Math.max(0.2, Math.abs(real) / dt));
          q.rest = rest;
        }
      }
      if (q.t >= 0) {
        q.t = Math.min(1, q.t + dt / q.dur);
        const e = ease(q.t);
        q.x = q.from + (q.to - q.from) * e;
        q.y = (q.rest ? 0.34 : 0.62) * Math.sin(Math.PI * q.t) ** 0.9 || 0;
        if (q.t >= 1) {
          q.t = -1;
          q.y = 0;
          S.vy -= q.rest ? 0.4 : 1.7;
          S.vp += (hx > 0 ? -1 : 1) * (q.rest ? 0.04 : 0.13);
          S.vr += Math.sign(hz) * 0.07;
          down = i + 1;
        }
      }
      if (q.t < 0) {
        sx += hx;
        sz += hz;
        sn++;
      } else up += q.y;
    });
    // the body leans over the feet that carry it, sinks onto each new one, and breathes
    const br = Math.sin(S.t * 1.15),
      cx = sn ? sx / sn : 0,
      cz = sn ? sz / sn : 0;
    for (let i = 0; i < 4; i++) {
      const h = dt / 4,
        p0 = S.vp,
        y0 = S.vy;
      spring('y', 'vy', -0.1 * S.going - (4 - sn) * 0.12, 5.2, 0.3, h);
      spring('pitch', 'vp', me.tilt - (cx + 0.19) * 0.045, 3.6, 0.38, h);
      spring('roll', 'vr', cz * 0.055, 3.2, 0.42, h);
      spring('side', 'vs', cz * 0.5, 3, 0.5, h);
      // the head hangs on the body: late, and nodding
      const ay = (S.vy - y0) / h,
        ap = (S.vp - p0) / h;
      S.vhy -= ay * h * 0.85;
      S.vn += (ap * 0.5 - ay * 0.1) * h;
      spring('hy', 'vhy', -0.05 * S.going, 4.3, 0.3, h);
      spring('nod', 'vn', -0.05 * S.going, 3.6, 0.26, h);
      for (const b of S.b) {
        const i2 = S.b.indexOf(b),
          k = 9 + i2 * 1.4;
        b[2] += (-b[0] * k * k - b[2] * 2.2 - (S.vyaw * 1.1 + S.vn * 2.5) * 2.4) * h;
        b[0] += b[2] * h;
        b[3] += (-b[1] * k * k * 0.8 - b[3] * 2.4 - S.vhy * 4 - S.vy * 5) * h;
        b[1] += b[3] * h;
      }
    }
    // what it looks at. It finds him, keeps at him for a while, forgets, finds him again
    S.mind -= dt;
    if (me.look && !S.want && S.mind <= 0) {
      S.want = true;
      S.mind = 5 + 4 * d();
    } else if (S.want && (S.mind <= 0 || !me.look)) {
      S.want = false;
      S.mind = me.look ? 2.5 + 2.5 * d() : 0.8;
    }
    S.wt -= dt;
    if (S.wt <= 0) {
      S.wt = 2.5 + 4 * d();
      S.wx = d() < 0.5 ? 0.05 : -0.25 + 0.75 * d();
      S.wy = -0.18 + 0.3 * d();
    }
    let ty = S.wx,
      tn = S.wy;
    C.set(...(S.want ? me.look : [0, 0, 0])).sub(A.copy(NECK));
    const flat = Math.hypot(C.x, C.z) || 1;
    let aim = v3(1, -0.1, 0.4);
    if (S.want) {
      const a = Math.atan2(C.z, C.x);
      ty = cl(a * 0.45, -0.6, 0.62);
      tn = cl(Math.atan2(C.y, flat) * 0.55, -0.32, 0.3);
      aim = C.clone().normalize();
    } else aim.set(Math.cos(S.wx * 1.4 + 0.92), S.wy * 0.9 - 0.12, Math.sin(S.wx * 1.4 + 0.92));
    for (let i = 0; i < 4; i++) {
      spring('yaw', 'vyaw', ty, 1.9, 0.62, dt / 4);
      spring('lift', 'vl', tn + 0.02 * br, 1.9, 0.6, dt / 4);
    }
    S.cock += ((S.want ? 0.13 : 0) - S.cock) * Math.min(1, dt * 1.6);
    S.blink -= dt;
    if (S.blink <= 0) {
      S.blink = d() < 0.2 ? 0.7 : 3 + 5 * d();
      S.bt = 0;
    }
    if (S.bt !== undefined) {
      S.bt += dt;
      S.shut = S.bt < 0.28 ? ease(S.bt / 0.28) : S.bt < 0.5 ? 1 : S.bt < 1.1 ? 1 - ease((S.bt - 0.5) / 0.6) : 0;
      if (S.bt > 1.1) S.bt = undefined;
    }
    // ---- set the parts
    const sq = cl(1 + S.y * 0.075 + 0.012 * br, 0.86, 1.1),
      wide = 1 / Math.sqrt(sq),
      q = Q.setFromAxisAngle(Z, S.pitch).clone().multiply(Q2.setFromAxisAngle(X, S.roll));
    B.position.set(BODY.x, BODY.y + S.y * 0.7 + 0.04 * br, S.side);
    B.quaternion.copy(q);
    B.scale.set(wide, sq, wide * (1 + 0.012 * br));
    B.updateMatrix();
    const neck = A.copy(NECK).sub(BODY).applyMatrix4(B.matrix).clone();
    H.quaternion
      .setFromAxisAngle(Y, -S.yaw)
      .multiply(Q2.setFromAxisAngle(Z, S.lift + S.nod + S.pitch * 0.3))
      .multiply(Q2.setFromAxisAngle(X, S.roll * 0.5 + S.cock));
    const hs = cl(1 + S.vhy * 0.03, 0.93, 1.07);
    H.scale.set(1 / Math.sqrt(hs), hs, 1 / Math.sqrt(hs));
    H.position
      .copy(HEAD)
      .applyQuaternion(Q2.setFromAxisAngle(Y, -S.yaw * 0.75))
      .add(neck);
    H.position.y += S.hy * 0.8 + S.lift * 0.9 + S.nod * 0.8;
    H.updateMatrix();
    LEGS.forEach(([hx, hz, hy, r], i) => {
      const f = feet[i],
        hip = C.set(hx, hy - BODY.y, hz * 0.96).applyMatrix4(B.matrix),
        h = hip.y - f.y,
        k = Math.sqrt(hy / h),
        land = f.t < 0 ? 1 + 0.03 * Math.max(0, -S.vy) : 0.96;
      M.set(r * k * land, hip.x - f.x, 0, f.x, 0, h, 0, f.y, 0, hip.z - hz, r * k * land, hz, 0, 0, 0, 1);
      L.setMatrixAt(i, M);
    });
    L.instanceMatrix.needsUpdate = true;
    EYE.forEach((e, i) => {
      const at = C.set(e.x * HR[0], e.y * HR[1], e.z * HR[2]).multiplyScalar(0.93),
        out = Q.setFromUnitVectors(Z, v3(e.x * 0.8, e.y * 0.35, e.z).normalize()).clone();
      const g = aim.clone().applyQuaternion(Q2.copy(H.quaternion).invert()),
        o2 = v3(0, 0, 1).applyQuaternion(out),
        c = g.dot(o2);
      if (c < 0.72) g.addScaledVector(o2, 0.72 - c + 0.35).normalize();
      if (S.want) S.gaze.copy(g);
      M.compose(at, Q2.setFromUnitVectors(Z, g), one).premultiply(H.matrix);
      E.setMatrixAt(i, M);
      const open = 0.62 - 0.5 * me.sleepy - (S.want ? -0.12 : 0),
        top = open - S.shut * (open + 0.52),
        tilt = (i ? 1 : -1) * 0.12;
      const lid = (k, a) => {
        M.compose(
          at,
          out.clone().multiply(Q2.setFromAxisAngle(Z, tilt)).multiply(new Quaternion().setFromAxisAngle(X, a)),
          one,
        ).premultiply(H.matrix);
        Lid.setMatrixAt(i * 2 + k, M);
      };
      lid(0, -top);
      lid(1, Math.PI + 0.95 - S.shut * 0.12);
    });
    E.instanceMatrix.needsUpdate = Lid.instanceMatrix.needsUpdate = true;
    if (F) {
      fruit.forEach(([x, y, z, r], i) => {
        const b = S.b[i],
          s = cl(1 + b[1] * 0.8, 0.8, 1.2);
        M.compose(
          C.set(0.12 + x + b[0] * (0.3 + y), HR[1] * 0.98 + y + b[1] * 0.4, 0.35 + z),
          Q2.setFromAxisAngle(Z, i * 1.3 - b[0]),
          A.set(r, r * s, r),
        ).premultiply(H.matrix);
        F.setMatrixAt(i, M);
      });
      F.instanceMatrix.needsUpdate = true;
    }
    if (fur) {
      tufts.forEach(([on, m], i) => fur.setMatrixAt(i, M.multiplyMatrices(on ? H.matrix : B.matrix, m)));
      fur.instanceMatrix.needsUpdate = true;
    }
    if (U) U.beat.value = 0.92 + 0.08 * br + 0.05 * Math.sin(S.t * 3.1);
    it.updateMatrix();
    return down;
  };
  // whatever the shader needs to know in the world: where the head and the near legs are
  const tell = () => {
    const k = root.getWorldScale(A).x;
    it.updateWorldMatrix(true, false);
    C.copy(H.position).applyMatrix4(it.matrixWorld);
    near[0].set(C.x, C.y, C.z, 1.66 * k);
    [0, 1].forEach((i) => {
      const hip = C.set((feet[i].x + LEGS[i][0]) / 2, 4.1, LEGS[i][1]).applyMatrix4(it.matrixWorld);
      near[i + 1].set(hip.x, hip.y, hip.z, LEGS[i][3] * k);
    });
  };
  pose(1 / 12, 0);
  me.update = (w, f) => {
    root.updateWorldMatrix(true, false);
    now.setFromMatrixPosition(root.matrixWorld);
    inv.copy(root.matrixWorld).invert();
    if (!held) {
      held = now.clone();
      last.copy(now);
    }
    if (f.beat !== beat) {
      const gone = beat < 0 ? 1 : cl(f.beat - beat, 1, 4);
      beat = f.beat;
      let mv = (C.copy(now).sub(last).transformDirection(inv).x * now.distanceTo(last)) / root.getWorldScale(A).x;
      if (Math.abs(mv) > 2) mv = 0;
      last.copy(now);
      held.copy(now);
      it.position.set(0, 0, 0);
      const hit = pose(gone / 12, mv);
      if (hit && me.onStep)
        me.onStep(
          C.set(feet[hit - 1].x, 0, LEGS[hit - 1][1])
            .applyMatrix4(root.matrixWorld)
            .clone(),
          hit - 1,
        );
    } else it.position.copy(held).applyMatrix4(inv); // on twos: between two poses it stands still in the world, whoever carries it on
    tell();
  };
  return me;
}
