/**
 * Who looks in. One giant eye pressed to the crack, a lid as heavy as a boulder. What it does to him is in level.ts; here it is acted, on twos:
 * it comes, stares while he moves, droops the longer he keeps still. Once it has lost him and finds out, it comes in after him on its stalk and goes through everything one can feel about something one cannot have (`play`).
 * It is a hand puppet: one ball, two lids, one stalk. A feeling is a pose held long enough to be read, with something small before it that goes the other way.
 * Left alone it searches and blinks, and now and then shoves over for a better look and shuts out its own light.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshPhysicalNodeMaterial,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, damp } from '../../../core/math';
import { biggestChunk } from '../../level/cup';
import { dice, fbm, boulder } from '../../sculpt';
import { LAYERS, MEAN } from '../../materials/textures';
import { tri } from '../../materials/matter';
import { at } from './draw';
import { U, sunOn } from './light';
import {
  COMING,
  LOOKING,
  BORED,
  WATCH,
  SEEK,
  SPOT,
  REACH,
  STRAIN,
  SNAP,
  RAGE,
  PLEAD,
  DESPAIR,
  SULK,
  eyeX,
  floors,
  roof,
} from './level';
import { bumpy } from '../../materials/fine-relief';
const {
  abs,
  acos,
  attribute,
  atan,
  cameraViewMatrix,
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
  vec4,
} = TSL as any;
const R = 1.0,
  [ex, ey] = at(95, 492, -0.12),
  HOME = new Vector3(ex, ey, -0.12),
  DEG = Math.PI / 180;
/** A thick cap of clay over the ball: out, round its rolled edge, and back inside. */
function cap(seed: number, thick = 0.27) {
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
const lin = (h) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};
/** `rest`: the clay is stuck to the shape as it was before it was stretched (the geometry's `rest`). */
export function flesh(tint = '#78404c', size = 1.7, rest = false) {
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
  m.emissiveNode = sunOn(c, N, 0.35);
  return m;
}
/** How much room there is for it at x: the middle, and half the height. */
const room = (x: number) => {
  const i = Math.max(
      0,
      roof.findIndex(([a], k) => k === roof.length - 1 || x < roof[k + 1][0]),
    ),
    [a, b] = [roof[i], roof[Math.min(i + 1, roof.length - 1)]],
    top = a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1),
    low = floors.way(Math.max(x, -7));
  return { low, half: clamp((top - low - 0.16) / 2, 0.4, R) };
};
/** The stalk: a thick wrinkled tube from outside to the back of the ball. Pushed together it is fat and full of folds, pulled out it is thin and smooth. */
function stalk(skin) {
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
  const mesh = new Mesh(g, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const p = new Vector3(),
    q = new Vector3(),
    dir = new Vector3(),
    side = new Vector3(),
    up = new Vector3(),
    A = new Vector3(-9.4, 1.0, -1.3),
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
    /** To the back of the ball. bend: how it hangs through (-) or humps up (+); shiver: ripples running along it. */
    lay(end, bend, shiver, beat) {
      const long = Math.hypot(end.x - A.x, end.y - A.y),
        tight = clamp((long - 2.4) / 3, 0, 1);
      B.set(A.x + long * 0.42, A.y + bend * 0.9, -0.9);
      C.set(end.x - long * 0.3, end.y + bend * 0.7, end.z - 0.15);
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
            k = r * (1 + 0.05 * Math.sin(a * 3 + i * 0.4)),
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
/** Its coming, in seconds after he comes in: two steps outside, and the shove. All of it within WATCH.comes. */
const STEPS = [0.05, 0.3],
  SHOVE = 0.45,
  HIT = 0.65,
  AWAY = -2.7;
/** thud: the ground gives (0..1). */
export function eye(root: Group, thud: (power: number) => void = () => {}) {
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
  m.emissiveNode = sunOn(c.mul(0.35), N, 0.2)
    .add(
      c
        .mul(U.sun)
        .mul(pow(float(1).sub(normalView.z.max(0)), 2.5))
        .mul(normalView.x.max(0))
        .mul(U.open)
        .mul(1.6),
    )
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
  const body = new Group(),
    ball = new Mesh(new SphereGeometry(R, 72, 48), m),
    skin = flesh(),
    lid = new Mesh(cap(3), skin),
    low = new Mesh(cap(8, 0.13), skin),
    back = new Mesh(boulder([1.5, 2.1, 1.2], { seed: 4, rough: 0.14, detail: 40 }), skin);
  body.add(ball, lid, low);
  body.position.copy(HOME);
  back.position.set(HOME.x - 1.25, HOME.y + 0.25, HOME.z - 1.35); // the rest of it stays outside
  const neck = stalk(flesh('#78404c', 1.7, true)),
    end = new Vector3(),
    wet = new MeshPhysicalNodeMaterial({
      color: '#d9c7b8',
      roughness: 0.05,
      clearcoat: 1,
      transparent: true,
      opacity: 0.72,
    }),
    tear = new Mesh(new SphereGeometry(0.17, 20, 14), wet);
  tear.visible = false;
  root.add(back, neck.mesh, tear);
  for (const q of [ball, lid, low, back]) {
    q.receiveShadow = q.castShadow = true;
    q.frustumCulled = false;
  }
  root.add(body);

  const d = dice(5),
    /** brow: the slant of the upper lid, - angry, + sad. roll: its head on one side. dx, dy: off where the rules have it. bend: the stalk */
    P = {
      yaw: 1.0,
      pitch: -0.15,
      lid: 0,
      low: 0,
      pupil: 1,
      shift: 0,
      heave: 0,
      brow: 0,
      roll: 0,
      dx: 0,
      dy: 0,
      bend: 0,
      shake: 0,
    },
    T = { ...P },
    S = {
      t: 0,
      next: 3.5,
      blink: 3,
      blinkT: 9,
      shove: 7,
      shoveT: 9,
      arr: -1,
      was: 0,
      bumps: 0,
      mood: -1,
      hit: -1,
    };
  let beat = -1,
    last = 0;
  const look = (x, y) => {
      const dx = x - body.position.x,
        dy = y - body.position.y;
      T.yaw = Math.atan2(dx, 0.5 * Math.abs(dx) + 0.6);
      T.pitch = Math.atan2(dy, Math.hypot(dx, 0.5 * Math.abs(dx) + 0.6));
    },
    glance = () => {
      const k = d();
      if (k < 0.16) {
        T.yaw = 0.05 + 0.3 * d();
        T.pitch = 0.1 * d();
      } else look(-4.5 + 10.5 * d(), d() < 0.25 ? 2.4 : -0.3 + 0.7 * d());
    };
  const arrive = (dt) => {
    const was = S.arr,
      a = (S.arr += dt),
      past = (t) => was < t && a >= t;
    STEPS.forEach((t, i) => past(t) && thud(i ? 0.75 : 0.5));
    if (past(HIT)) thud(1);
    Object.assign(T, { yaw: 0.72, pitch: -0.05, pupil: 0.7, low: 0, heave: 0, lid: 0.5 });
    if (a < SHOVE) P.shift = AWAY;
    else if (a < HIT) {
      const q = (a - SHOVE) / (HIT - SHOVE);
      P.shift = AWAY + (0.42 - AWAY) * q * q;
      P.lid = 0.45;
    } // it comes in fast, too far, squashes, and settles
    else {
      P.shift *= 0.4;
      T.heave = a < HIT + 0.17 ? 0.13 : -0.03;
      T.lid = -0.28;
      T.pupil = 1.35;
    }
  };
  /** What it feels, `t` seconds into it. He is at h. Everything is said with the lids, the pupil, the tilt and the stalk. */
  const play = (mood, t, h) => {
    const n = Math.floor(t * 12 + 0.01),
      at = (...s) => s[Math.min(s.length - 1, Math.floor(t / 0.42))],
      /** at him, but turned a little to us as well: the pupil has to be seen */ him = () => {
        look(h.u, h.y + 0.5);
        T.yaw = Math.min(T.yaw, 0.78);
      };
    Object.assign(T, {
      brow: 0,
      roll: 0,
      dx: 0,
      dy: 0,
      bend: 0.12,
      shake: 0,
      heave: 0,
      shift: 0,
      low: 0,
      lid: 0,
      pupil: 1,
    });
    if (mood === SEEK) {
      // where is he? here? there? Under us? A long look at us, as if we knew
      T.yaw = at(1.15, 0.7, -0.5, -0.5, 0.05, 0.05);
      T.pitch = at(0.45, -0.6, -0.1, 0.3, 0.02, 0.02);
      T.dx = at(0.5, 0.2, -0.2, 0, 0.1, 0.1);
      T.roll = at(-0.15, 0.2, 0.1, -0.2, 0.28, 0.28);
      T.lid = at(0, 0.12, 0.2, 0.05, 0.28, 0.28);
      T.low = 0.2;
      T.pupil = 0.72;
      T.bend = 0.35;
    } else if (mood === SPOT) {
      if (n < 2) Object.assign(T, { yaw: 0.05, pitch: 0, lid: 0.3, low: 0.25, pupil: 0.55, roll: 0.2 });
      else {
        him(); // THERE. Back a little, everything open
        Object.assign(T, { lid: -0.35, pupil: 1.65, dx: -0.35, heave: 0.12, bend: 0.5, brow: 0.12 });
      }
    } else if (mood === REACH) {
      him();
      Object.assign(T, { lid: -0.35, pupil: 1.5, heave: -0.14, dx: 0.2, bend: -0.05 });
    } else if (mood === STRAIN) {
      // three heaves, each with less in it; between two it slips back and has to blink
      const q = n % 8,
        k = 1 - 0.22 * Math.floor(n / 8);
      him();
      T.shake = 0.05 * k;
      T.bend = -0.08;
      if (q < 5)
        Object.assign(T, {
          dx: 0.1 + 0.07 * q * k,
          lid: 0.2,
          low: 0.6,
          pupil: 0.85,
          brow: -0.25,
          heave: -0.13,
          roll: -0.05 * q,
        });
      else
        Object.assign(T, {
          dx: -0.16,
          lid: q === 5 ? 0.85 : -0.15,
          low: 0.2,
          pupil: 1.35,
          brow: 0.2,
          heave: 0.05,
          shake: 0,
        });
    } else if (mood === SNAP) {
      // lids like jaws
      const q = n % 4;
      him();
      if (q < 2) Object.assign(T, { dx: 0.02, lid: -0.35, low: 0, pupil: 1.2, heave: 0.1, roll: 0.12 });
      else Object.assign(T, { dx: 0.42, lid: 0.93, low: 0.95, heave: -0.16, roll: -0.12 });
    } else if (mood === RAGE) {
      // up, and down on the floor with it. Three times. Then it glares
      const q = n % 6;
      him();
      Object.assign(T, { pupil: 0.6, brow: -0.5, lid: 0.08, low: 0.45, bend: 0.5 });
      if (n < 18) {
        const down = q >= 3;
        Object.assign(T, {
          dy: down ? 0 : 0.42,
          heave: down ? -0.24 : 0.14,
          roll: down ? -0.3 : 0.25,
          dx: down ? 0.25 : -0.2,
        });
        if (down && S.hit !== Math.floor(n / 6)) {
          S.hit = Math.floor(n / 6);
          thud(0.75);
        }
      } else T.shake = 0.05;
    } else if (mood === PLEAD) {
      // please. Head on one side, then on the other. Two quick blinks
      him();
      const other = t > 1.3;
      Object.assign(T, {
        brow: 0.62,
        lid: n % 16 === 10 || n % 16 === 12 ? 0.9 : 0.02,
        low: 0.42,
        pupil: 1.75 + 0.1 * (n % 6 < 3),
        roll: other ? -0.34 : 0.3,
        dx: other ? 0.3 : 0,
        bend: 0.3,
        heave: 0.03,
      });
    } else if (mood === DESPAIR) {
      if (t < 0.5) {
        him();
        Object.assign(T, { brow: 0.6, lid: 0.2, low: 0.55, pupil: 1.5, shake: 0.025, heave: 0.08, bend: 0.4 });
      } else {
        // down it goes, and lies there. Once it looks up to see whether he has seen
        const peek = t > 2.2 && t < 2.75;
        if (peek) him();
        else Object.assign(T, { yaw: 0.5, pitch: -0.12 });
        Object.assign(T, {
          roll: -0.6,
          dy: -0.1,
          lid: peek ? 0 : 0.27,
          low: 0.35,
          brow: 0.55,
          pupil: 1.3,
          heave: -0.13 + 0.05 * (n % 14 < 5),
          bend: -0.35,
        });
      }
    } else {
      // it never wanted him anyway. One look back
      const back = t > 1.5 && t < 2.3;
      if (back) him();
      else Object.assign(T, { yaw: -0.55, pitch: -0.05 });
      Object.assign(T, {
        lid: back ? 0.22 : 0.3,
        low: 0.4,
        pupil: 0.8,
        brow: -0.15,
        roll: back ? -0.1 : 0.16,
        bend: 0.4,
      });
    }
  };
  const act = (w, dt) => {
    const h = w.hero,
      now = w.flags.eye ?? 0,
      is = h.shell === 'cave' ? now : 0;
    if (is === COMING && S.was !== COMING) {
      S.arr = 0;
      P.shift = AWAY;
    }
    if (is !== S.was) {
      S.was = is;
      S.t = 0;
      S.next = 0;
      S.blink = 3;
    }
    if (is === COMING) return arrive(dt);
    S.arr = -1;
    S.t += dt;
    if (is !== BORED) Object.assign(T, { brow: 0, roll: 0, dx: 0, dy: 0, bend: 0.12, shake: 0 });
    if (is === LOOKING) {
      // the longer he keeps still, the heavier the lid: that is how one sees it working
      const calm = clamp((w.flags.eyeCalm ?? 0) / WATCH.calm, 0, 1),
        moving = Math.hypot(h.vx, h.vy) > 0.7;
      look(h.u + h.vx * 0.12, h.y + 0.45);
      T.lid = moving ? -0.3 : -0.24 + 0.74 * calm * calm;
      T.pupil = moving ? 1.45 : 1.3 - 0.6 * calm;
      T.low = 0.55 * calm * calm;
      T.shift = 0;
    } else if (is === BORED) {
      const mood = w.flags.mood ?? SEEK;
      if (mood !== S.mood) S.hit = -1;
      S.mood = mood;
      S.shoveT = 9;
      S.bumps = w.flags.bumps ?? 0;
      return play(mood, w.flags.moodT ?? 0, h);
    } else {
      T.pupil = 0.98 + 0.05 * Math.sin(S.t * 2);
      T.lid = 0.02;
      T.low = 0;
      if (S.t > S.next) {
        S.next = S.t + 0.3 + 1.3 * d() * d();
        glance();
      }
      if (S.t % 7 > 5.2) {
        T.lid = 0.3;
        T.low = 0.4;
        T.pupil = 0.82;
      }
    }
    S.blinkT += dt;
    if ((S.blink -= dt) < 0) {
      S.blink = 3.5 + 4 * d();
      if (is !== LOOKING) S.blinkT = 0;
    }
    S.shoveT += dt;
    if (is === 0 && (S.shove -= dt) < 0) {
      S.shove = 9 + 8 * d();
      S.shoveT = 0;
    }
    // it bumps the rock: a short one, straight out of the stare
    if ((w.flags.bumps ?? 0) !== S.bumps) {
      S.bumps = w.flags.bumps;
      S.shoveT = 1.3;
      thud(0.9);
    }
    // it gathers itself (a little back), shoves, stays, and slumps home
    const s = S.shoveT;
    T.shift = s < 0.25 ? -0.09 : s < 1.75 ? 0.5 : 0;
    T.heave = s < 0.25 ? -0.03 : s < 0.5 ? 0.07 : s < 1.75 ? 0.02 : s < 2.0 ? -0.04 : 0;
  };
  return {
    P,
    S,
    body,
    update(w, f) {
      if (f.beat !== beat) {
        const dt = clamp(f.t - last, 1 / 24, 0.2);
        last = f.t;
        beat = f.beat;
        act(w, dt);
        const go = (k, r) => (P[k] += (T[k] - P[k]) * r);
        for (const k of ['yaw', 'pitch', 'brow', 'roll', 'dx', 'dy', 'lid', 'low']) go(k, 0.62);
        for (const k of ['pupil', 'heave', 'bend']) go(k, 0.5);
        P.shake = T.shake;
        if (S.arr < 0) P.shift += clamp((T.shift - P.shift) * 0.45, -0.14, 0.17);
        const b = S.blinkT,
          shut = b < 1.5 ? (b < 0.42 ? b / 0.42 : b < 0.62 ? 1 : 1 - (b - 0.62) / 0.88) : 0,
          k = clamp(Math.max(P.lid, P.lid + (1 - P.lid) * Math.sin((shut * Math.PI) / 2) ** 2), -0.35, 1),
          breath = Math.floor(f.t * 3) % 8 < 4 ? 0 : 0.012; // the lid falls faster than it lifts
        ball.rotation.set(-P.pitch - 0.12 * Math.max(0, shut), P.yaw, 0, 'YXZ');
        pupil.value = P.pupil;
        lid.rotation.set(
          (3 + 52 * k) * DEG,
          0.12 + 0.3 * Math.max(0, k),
          0.25 - 0.14 * k + P.brow + (beat % 2) * 0.004,
          'YXZ',
        );
        low.visible = Math.max(P.low, shut) > 0.06;
        low.rotation.set(Math.PI + (34 - 26 * Math.max(P.low, shut * 0.9)) * DEG, 0.3, -0.06 - 0.35 * P.brow, 'YXZ');
        // in the passage there is less room than it needs: it is pressed flat and long, and slides along between floor and roof
        const x = eyeX(w) + P.dx,
          reach = Math.max(0, x - HOME.x),
          into = clamp((reach - 0.7) / 0.9, 0, 1),
          tight = room(x + 0.25),
          fit = 1 + (tight.half - 1) * into,
          sq = 1 + P.heave,
          shake = P.shake * (beat % 2 ? 1 : -1),
          high = Math.min(1, fit * sq);
        body.scale.set(Math.min(1.4, 1 / Math.sqrt(fit * sq)), into > 0 ? high : sq, 1);
        body.rotation.z = P.roll;
        body.position.set(
          x + P.shift + shake * 0.6,
          HOME.y +
            (tight.low + tight.half * Math.min(1, sq) - HOME.y) * into +
            breath +
            P.dy * (0.4 + 0.6 * into) +
            shake +
            0.02 * Math.max(0, P.shift) * (beat % 2),
          HOME.z,
        );
        back.position.x = HOME.x - 1.25 + clamp(P.shift + 0.12 * reach + shake, -3, 0.55);
        end.set(-0.62, -0.05, -0.35).applyEuler(body.rotation).multiply(body.scale).add(body.position);
        neck.mesh.visible = reach > 0.25;
        if (neck.mesh.visible) neck.lay(end, P.bend * (1 - 0.6 * into), P.shake * 20, beat);
        // one fat tear
        const cry =
          w.hero.shell === 'cave' && w.flags.eye === BORED && w.flags.mood === DESPAIR
            ? (w.flags.moodT - 1.0) / 1.3
            : -1;
        tear.visible = cry > 0 && cry < 1;
        if (tear.visible) {
          const fall = clamp((cry - 0.55) / 0.45, 0, 1);
          tear.position.set(
            body.position.x - 0.12 - 0.05 * fall,
            body.position.y + 0.02 - 0.2 * cry - (body.position.y - tight.low - 0.2) * fall * fall,
            body.position.z + 0.95,
          );
          tear.scale.set(1 - 0.15 * fall, Math.min(1, cry * 4) * (1 + 0.3 * fall), 1);
        }
        S.reach = reach + P.shift;
      }
      U.open.value = damp(
        U.open.value,
        // in the crack it shuts the light out; further in there is only the stalk in the way
        (1 - clamp(((S.reach ?? 0) - 0.1) / 0.3, 0, 1) + 0.8 * clamp(((S.reach ?? 0) - 0.5) / 0.8, 0, 1)) *
          (1 + 0.3 * clamp(-P.shift / 1.6, 0, 1)),
        16,
        Math.max(f.dt, 0.001),
      );
    },
  };
}
