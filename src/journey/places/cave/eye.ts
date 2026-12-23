/**
 * Who looks in. One giant eye pressed to the crack, a lid as heavy as a boulder, and what goes on behind it: it searches on twos, finds him when he moves,
 * loses him when he lies flat or stands behind his mass, sulks, blinks slowly, and now and then shoves over for a better look and shuts out its own light.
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
import { bumpy } from '../../materials/fine-relief';
const {
  abs,
  acos,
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
export function flesh(tint = '#78404c', size = 1.7) {
  const m = new MeshPhysicalNodeMaterial(),
    p = positionLocal,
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
/** The scare, in seconds after he comes in: two steps outside, the shove, the pause with nothing moving, and then it looks. */
const STEPS = [1.5, 2.1],
  SHOVE = 2.75,
  HIT = 3.05,
  STARE = 3.6,
  WAKE = 4.6,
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
  body.add(ball, lid, low, back);
  body.position.copy(HOME);
  back.position.set(-1.25, 0.25, -1.35);
  for (const q of [ball, lid, low, back]) {
    q.receiveShadow = q.castShadow = true;
    q.frustumCulled = false;
  }
  root.add(body);

  const d = dice(5),
    P = { yaw: 1.0, pitch: -0.15, lid: 0, low: 0, pupil: 1, shift: 0, heave: 0 },
    T = { ...P },
    S = {
      mode: 'search',
      t: 0,
      next: 3.5,
      seen: 0,
      gone: 0,
      blink: 3,
      blinkT: 9,
      shove: 7,
      shoveT: 9,
      force: '' as string,
      arr: -1,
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
    else if (a < STARE) {
      P.shift += ((a < HIT + 0.2 ? 0.42 : 0) - P.shift) * 0.4;
      T.heave = a < HIT + 0.17 ? 0.13 : -0.03;
      T.lid = 0.86;
      T.low = 0.5;
    } else if (a < WAKE) {
      P.shift *= 0.5;
      T.lid = 0.34;
      T.pupil = 0.58;
    } // holds quite still
    else {
      T.lid = -0.28;
      T.pupil = 1.35;
      if (a > WAKE + 0.55) {
        S.arr = -1;
        T.shift = 0;
        S.mode = 'search';
        S.t = 0;
        S.next = 0.1;
        S.shove = 9;
        S.blink = 3;
      }
    }
  };
  const act = (w, dt) => {
    if (S.arr >= 0) return arrive(dt);
    const h = w.hero,
      k = biggestChunk(w, 'cave'),
      here = h.shell === 'cave',
      cover = !!k && k.n > 3 && h.size < 4 && h.u > k.x && h.u - k.x < 1.35 && h.y < k.y + 0.7,
      flat = h.squash > 0.75,
      moves = Math.hypot(h.vx, h.vy) > 0.7,
      F = S.force;
    S.t += dt;
    S.seen = here && !cover && !flat && moves ? S.seen + dt : Math.max(0, S.seen - dt * 0.7);
    S.gone = cover || flat || !here ? S.gone + dt : !moves ? S.gone + dt * 0.22 : 0;
    const to = (m) => {
      S.mode = m;
      S.t = 0;
      S.next = 0;
    };
    if (F) {
      if (S.mode !== F && F !== 'blink' && F !== 'cut') to(F);
      if (F === 'blink' && S.blinkT > 1.6) S.blinkT = 0;
      if (F === 'cut' && S.shoveT > 1.2) S.shoveT = 0.5;
    } else if (S.mode !== 'found' && S.seen > 0.3) to('found');
    else if (S.mode === 'found' && S.gone > 1.1) {
      to('puzzled');
      S.seen = 0;
    } else if (S.mode === 'puzzled' && S.t > 2.4) {
      to('search');
      S.blinkT = 0;
      if (d() < 0.6) S.shove = 1.2;
    }
    if (S.mode === 'found') {
      look(h.u + h.vx * 0.12, h.y + 0.45);
      if (S.t < 0.25) {
        T.lid = -0.26;
        T.pupil = 0.62;
      } else {
        T.lid = S.t < 1.6 ? -0.2 : 0.02;
        T.pupil = S.t < 1.6 ? 1.42 : 1.26;
      }
      T.low = 0;
    } else if (S.mode === 'puzzled') {
      T.lid = 0.4;
      T.low = 0.55;
      T.pupil = 0.72;
      if (S.t > S.next) {
        S.next = S.t + 0.35;
        T.yaw += (d() - 0.5) * 0.28;
        T.pitch += (d() - 0.5) * 0.14;
      }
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
    if ((S.blink -= dt) < 0 && !F) {
      S.blink = 3.5 + 4 * d();
      if (S.mode !== 'found' || d() < 0.3) S.blinkT = 0;
    }
    S.shoveT += dt;
    if ((S.shove -= dt) < 0 && !F) {
      S.shove = 9 + 8 * d();
      S.shoveT = 0;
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
    /** it is not there yet: he has just come in */ away() {
      S.arr = 0;
      P.shift = AWAY;
      U.open.value = 1.3;
    },
    update(w, f) {
      if (f.beat !== beat) {
        const dt = clamp(f.t - last, 1 / 24, 0.2);
        last = f.t;
        beat = f.beat;
        act(w, dt);
        const go = (k, r) => (P[k] += (T[k] - P[k]) * r);
        go('yaw', 0.72);
        go('pitch', 0.72);
        go('pupil', 0.5);
        go('lid', 0.55);
        go('low', 0.5);
        go('heave', 0.6);
        if (S.arr < 0) P.shift += clamp((T.shift - P.shift) * 0.45, -0.14, 0.17);
        const b = S.blinkT,
          shut = b < 1.5 ? (b < 0.42 ? b / 0.42 : b < 0.62 ? 1 : 1 - (b - 0.62) / 0.88) : 0,
          k = clamp(Math.max(P.lid, P.lid + (1 - P.lid) * Math.sin((shut * Math.PI) / 2) ** 2), -0.35, 1),
          breath = Math.floor(f.t * 3) % 8 < 4 ? 0 : 0.012; // the lid falls faster than it lifts
        ball.rotation.set(-P.pitch - 0.12 * Math.max(0, shut), P.yaw, 0, 'YXZ');
        pupil.value = P.pupil;
        lid.rotation.set((3 + 52 * k) * DEG, 0.12 + 0.3 * Math.max(0, k), 0.25 - 0.14 * k + (beat % 2) * 0.004, 'YXZ');
        low.visible = Math.max(P.low, shut) > 0.06;
        low.rotation.set(Math.PI + (34 - 26 * Math.max(P.low, shut * 0.9)) * DEG, 0.3, -0.06, 'YXZ');
        const sq = 1 + P.heave;
        body.scale.set(1 / Math.sqrt(sq), sq, 1);
        body.position.set(HOME.x + P.shift, HOME.y + breath + 0.02 * Math.max(0, P.shift) * (beat % 2), HOME.z);
      }
      U.open.value = damp(
        U.open.value,
        (1 - clamp((P.shift - 0.1) / 0.3, 0, 1)) * (1 + 0.3 * clamp(-P.shift / 1.6, 0, 1)),
        16,
        Math.max(f.dt, 0.001),
      );
    },
  };
}
