/**
 * What moves in the hole at the end of the chase, and round it: the plug that shuts the way on, which cracks with every heave and falls to pieces at the last lunge; crumbs, dust, the light, drops on the crack's edge, coral knobs.
 * All of it on twos, and all of it read off the rules (level.ts), so it is the same every time.
 */
// @ts-nocheck
import {
  AdditiveBlending,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { clamp } from '../../../core/math';
import { boulder, dice, noise } from '../../sculpt';
import { matter } from '../../materials/matter';
import { softNoise } from '../../materials/noise';
import { sprouts } from '../../life';
import { WEDGE, WEDGED, beastOf } from '../../beast/rules';
import { CRACK, GIVES } from './level';
import { U, clay, deep, dug, face, ploughed } from './rock';

const {
  attribute,
  dot,
  exp,
  float,
  length,
  mix,
  normalView,
  normalize,
  positionView,
  positionWorld,
  pow,
  smoothstep,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} = TSL as any;
const M = CRACK.u,
  P = CRACK.back;

/**
 * How the five pieces of the plug come to lie once it has given: [how far it goes x, y, z, how far it tips back, how far over, how late].
 * They topple away from him, to the right, and lie in a heap at the end of the way on, one on the ledge in front: he goes in between them, back into the dark, and nothing may hide him there.
 */
const LIE = [
  [1.75, -0.92, -0.75, -0.5, -1.25, 0.05],
  [0.75, -1.15, -1.5, -0.9, -0.75, 0],
  [1.5, -0.72, -1.7, -0.8, -0.9, 0.09],
  [1.15, 0.06, 0.12, 1.36, -0.2, 0.12],
  [0.62, -0.42, -1.2, -1.1, -0.45, 0.03],
];
/** z of the crack's edge, where the drops hang. */
const FRONT = 0.72;
/** Where drops hang: along the edge of the roof, close to the mouth. */
const TIPS = [0.12, 0.34, 0.66, 0.95, 1.5, 2.05, 2.9, 3.7, 4.5];

/** Soft light that is only added. */
const added = (colour, how) => {
  const m = new MeshBasicNodeMaterial();
  Object.assign(m, { transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  m.colorNode = colour.mul(how);
  return m;
};
/** How far he is in: with him, the day outside turns to evening (index.ts). */
const inside = uniform(0);
const sunGlow = () => {
    const d = length(positionWorld.xy.sub(vec2(M - 8, 5.2)).mul(vec2(0.8, 1)));
    return added(
      vec3(1, 0.5, 0.17),
      exp(d.div(-3.4))
        .mul(0.95)
        .add(exp(d.mul(d).div(-1.1)).mul(1.5))
        .mul(inside)
        .mul(smoothstep(9, 15, d).oneMinus()),
    );
  },
  shafts = () => {
    const p = positionWorld,
      q = p.xy.sub(vec2(M - 1.2, 2.35)),
      a = q.y.div(q.x.max(0.05)),
      rays = softNoise(vec3(a.mul(9), 3, U.open.mul(0.6)))
        .mul(0.6)
        .add(softNoise(vec3(a.mul(23), 9, 0)).mul(0.3))
        .add(0.32)
        .max(0);
    return added(
      vec3(1, 0.5, 0.17),
      rays
        .mul(exp(q.x.div(-2.4)))
        .mul(smoothstep(-0.12, 0.05, a).oneMinus())
        .mul(smoothstep(-1.5, -0.7, a))
        .mul(smoothstep(0.9, 1.7, q.x))
        .mul(U.open)
        .mul(inside)
        .mul(0.85),
    );
  },
  wayGlow = () => {
    const d = length(positionWorld.xy.sub(vec2(M + 7, 1)).mul(vec2(0.75, 0.9)));
    return added(
      vec3(1, 0.42, 0.1),
      exp(d.mul(d).div(-1.2))
        .mul(0.36)
        .mul(U.way)
        .mul(smoothstep(M + 4.9, M + 5.5, positionWorld.x)),
    );
  },
  /** A puff: thick in the middle, torn at the edge, thinner with every drawing. */
  dust = () => {
    const m = new MeshBasicNodeMaterial();
    Object.assign(m, { transparent: true, depthWrite: false });
    const q = uv().sub(0.5),
      a = varying(attribute('drawn', 'vec3')),
      n = softNoise(vec3(q.x.mul(3.4).add(a.y), q.y.mul(3.4), a.y))
        .mul(0.5)
        .add(softNoise(vec3(q.x.mul(8).sub(a.y), q.y.mul(8), a.y)).mul(0.22)),
      thick = smoothstep(0.15, 0.98, length(q).mul(2).add(n.mul(0.9)).add(a.x.mul(0.45))).oneMinus();
    m.colorNode = mix(
      vec3(0.42, 0.2, 0.12),
      vec3(0.95, 0.6, 0.36),
      smoothstep(-0.4, 0.45, q.y.sub(q.x.mul(0.5)).add(n.mul(0.5))),
    );
    m.opacityNode = thick
      .mul(float(1).sub(a.x).pow(1.1))
      .mul(0.62)
      .mul(smoothstep(0.8, 1, length(q).mul(2)).oneMinus());
    return m;
  };

export async function nook(root: Group, rest: () => Promise<void>) {
  const hold = new Group();
  root.add(hold);
  const add = (g, m, o = {}) => {
      const q = Object.assign(new Mesh(g, m), { castShadow: true, receiveShadow: true, frustumCulled: false, ...o });
      hold.add(q);
      return q;
    },
    many = (g, m, n, o = {}) => {
      const q = Object.assign(new InstancedMesh(g, m, n), { receiveShadow: true, frustumCulled: false, ...o });
      hold.add(q);
      return q;
    },
    skin = clay();
  const rock = await face(rest);
  add(rock.main, skin);
  const shut = add(rock.shut, clay({ breaks: true })),
    open = add(rock.open, skin, { visible: false }),
    loose = clay({ moves: true }),
    pieces = rock.pieces.map(({ g, mid }) => {
      const m = add(g, loose, { visible: false });
      m.userData.mid = mid;
      return m;
    });
  await rest();
  add(deep(), skin, { castShadow: false });

  add(ploughed(), skin, { castShadow: false });
  await rest();
  const knobs = sprouts(
    [
      [M - 1.9, 0.0, 1.5, 0.34, 4, -0.2],
      [M - 2.35, -0.05, 1.35, 0.5, 5, -0.25],
      [M - 1.5, 0, 1.55, 0.26, 3, 0.2],
      // on its brow, where nothing big can reach
      [M + 0.02, 6.55, 0.2, 0.62, 8, -0.35],
      [M + 0.4, 7.2, 0.35, 0.8, 5, -0.4],
      [M + 0.9, 8.0, 0.1, 0.6, 7, -0.3],
      // along the front of the way on
      [M + 6.6, 0, 1.36, 0.42, 6, 0.1],
      [M + 7.1, 0, 1.3, 0.62, 5, 0.2],
      [M + 7.6, 0.02, 1.3, 0.36, 3, 0.2],
      // in the corner he ends up in
      [M + 3.1, 0, -1.75, 0.42, 4, 0.1],
      [M + 3.5, 0, -1.6, 0.26, 2, 0.1],
    ].map(([x, y, z, h, seed, lean]) => ({ x, y, z, h, seed, lean, ball: 0.85 })),
    'berry',
    { ball: ['#d4694c', '#c85a48', '#dc7a58'], stalk: '#a07a3c', detail: 14 },
  );
  hold.add(knobs.root);
  await rest();
  const bitGeo = boulder(1, { seed: 3, rough: 0.5, detail: 7 });
  bitGeo.setAttribute('rest', bitGeo.attributes.position);
  const N = 90,
    earth = matter({ layer: 'brick', tint: '#9a4a30', by: 'rest', size: 3, bump: 2 }),
    grit = many(bitGeo, earth, N),
    bits = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, v: 0, s: 0, low: 0 }));
  {
    // what has been dug up lies about, most of it behind the big one
    const n = 64,
      clods = many(bitGeo, earth, n, { castShadow: true }),
      d = dice(12),
      X = new Matrix4(),
      Q = new Quaternion(),
      hue = new Color();
    for (let i = 0; i < n; i++) {
      const isFar = d() < 0.68,
        x = isFar ? M - 7.4 + 2.6 * d() : M - 5.5 + 5 * d(),
        z = isFar ? -0.3 - 2.6 * d() : 0.7 + 0.8 * d(),
        r = (0.03 + 0.12 * d() ** 2.4) * (isFar ? 1.3 : 0.8);
      Q.setFromAxisAngle(new Vector3(d(), d(), d()).normalize(), 6 * d());
      clods.setMatrixAt(i, X.compose(new Vector3(x, dug(x, z) + r * 0.5, z), Q, new Vector3(r, r * 0.75, r)));
      clods.setColorAt(i, hue.set(['#ffffff', '#ffd2a0', '#c89090'][i % 3]));
    }
  }
  // dust: soft, low, in five held drawings
  const PUFFS = 18,
    puffGeo = new PlaneGeometry(1, 1),
    drawn = new InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3),
    puffs = many(puffGeo, dust(), PUFFS, { receiveShadow: false, renderOrder: 5 }),
    clouds = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, r: 0, t: 9 }));
  puffGeo.setAttribute('drawn', drawn);
  // the light: a low sun behind the big one, what of it gets into the hole, and what waits behind the plug
  const plane = (x0, x1, y0, y1, z, m, o = {}) => {
    const q = add(new PlaneGeometry(x1 - x0, y1 - y0), m, { castShadow: false, receiveShadow: false, ...o });
    q.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    return q;
  };
  const sun = plane(M - 24, M + 6, -1, 19, -15, sunGlow()),
    beams = plane(M - 0.5, M + 5.6, 0, 2.7, -1.5, shafts()),
    ahead = plane(M + 4.9, M + 7.7, 0, 2.5, -1.75, wayGlow()),
    /** right behind the pieces, so that it is seen between them */ seep = plane(
      M + 5.35,
      M + 7.5,
      0.02,
      2.3,
      0.3,
      added(vec3(1, 0.36, 0.06), 1.1),
    );
  // drops, as in the cave
  const bead = new SphereGeometry(1, 12, 9);
  {
    const p = bead.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0) p.setXYZ(i, p.getX(i) * (1 - 0.62 * y), y * 1.9, p.getZ(i) * (1 - 0.62 * y));
    }
    bead.computeVertexNormals();
  }
  const wet = new MeshPhysicalNodeMaterial(),
    f0 = dot(normalView, normalize(positionView.negate())).clamp(0, 1);
  wet.colorNode = vec3(0.1, 0.03, 0.01);
  wet.roughness = 0.06;
  wet.emissiveNode = vec3(0.55, 0.2, 0.06)
    .mul(
      smoothstep(-0.75, 0.1, normalView.y)
        .oneMinus()
        .mul(0.6)
        .add(pow(float(1).sub(f0), 2).mul(0.35)),
    )
    .add(vec3(1, 0.85, 0.7).mul(smoothstep(0.93, 0.96, dot(normalView, normalize(vec3(-0.35, 0.5, 0.8)))).mul(1.5)));
  const drops = many(bead, wet, TIPS.length, { receiveShadow: false });

  const X = new Matrix4(),
    at = new Vector3(),
    size = new Vector3(),
    Q = new Quaternion(),
    axis = new Vector3(0.3, 0.4, 1).normalize(),
    d = dice(5);
  let next = 0,
    cloud = 0,
    beat = -1,
    was = -1,
    shake = 9;
  /** Crumbs off the roof between a and b; `vx`: kicked along. */
  const shed = (n: number, a: number, b: number, y: number, vx = 0, vy = 0, big = 1) => {
    for (let i = 0; i < n; i++)
      Object.assign(bits[next++ % N], {
        x: a + (b - a) * d(),
        y: y + 0.12 * d(),
        z: vx ? -0.6 - 1.6 * d() : -1.2 + 2 * d(),
        vx: vx * (0.4 + 0.8 * d()),
        v: vy * (0.5 + 0.7 * d()),
        s: (0.015 + 0.06 * d() ** 3) * big,
        low: 0,
      });
  };
  const puff = (n: number, x: number, y: number, z: number, wide: number, r: number, vx = 0) => {
    for (let i = 0; i < n; i++)
      Object.assign(clouds[cloud++ % clouds.length], {
        x: x + wide * (d() - 0.5),
        y: y + 0.25 * d(),
        z: z + 0.7 * (d() - 0.5),
        vx: vx + 1.4 * (d() - 0.5),
        vy: 0.15 + 0.35 * d(),
        r: r * (0.6 + 0.7 * d()),
        t: -Math.floor(3 * d()) / 12,
      });
  };
  /** What each of its moves does to the rock. */
  const DOES: [number, () => void][] = [
    [
      WEDGED.slam,
      () => (
        shed(34, M - 0.3, M + 5, 2.1),
        shed(14, M - 0.6, M, 3, -2.4, 1.5, 1.8),
        puff(6, M - 1.6, 0.3, 0.9, 3, 1.1, -1.6),
        puff(3, M - 0.5, 2.4, 0.6, 0.8, 0.8, -0.8),
        (shake = 0)
      ),
    ],
    [
      WEDGED.heave + 0.15,
      () => (
        shed(12, M, M + 1.6, 2.1),
        shed(12, M - 4.4, M - 3.6, 0.1, -4, 4.5, 2.1),
        puff(3, M - 4.6, 0.25, -0.6, 1.2, 0.95, -1.4)
      ),
    ],
    [
      WEDGED.again + 0.15,
      () => (
        shed(15, M, M + 2.6, 2.15),
        shed(14, M - 4.4, M - 3.6, 0.1, -4.5, 5, 2.3),
        puff(4, M - 4.8, 0.25, -0.6, 1.4, 1.05, -1.6),
        (shake = 0.12)
      ),
    ],
    [WEDGED.stuck + 0.17, () => shed(6, M, M + 1, 2.1)],
    [
      WEDGED.lunge + 0.16,
      () => (
        shed(26, M + 1, M + 5, 2.35),
        shed(12, M - 4.4, M - 3.6, 0.1, -5, 5, 2.3),
        puff(3, M - 4.8, 0.25, -0.6, 1.4, 1, -1.6),
        (shake = 0)
      ),
    ],
    [
      GIVES + 0.08,
      () => (
        shed(20, P, P + 0.9, 1.8, 0, 1, 1.7),
        puff(5, P + 1.2, 0.3, -0.7, 1.8, 0.9, 0.5),
        puff(2, P + 1.2, 0.2, 1.25, 1.6, 0.7, 0.4)
      ),
    ],
  ];
  const place = (m: InstancedMesh, i: number, x, y, z, r, turn = 0, flat = 1) => {
    X.compose(at.set(x, y, z), Q.setFromAxisAngle(axis, turn), size.set(r, r * flat, r));
    m.setMatrixAt(i, X);
  };
  /** 0 whole .. 1 about to go: a step at the blow, and with each heave. */
  const cracked = (t: number) =>
    t < 0 ? 0 : t < WEDGED.heave + 0.15 ? 0.34 : t < WEDGED.again + 0.15 ? 0.62 : t < WEDGED.lunge + 0.12 ? 0.85 : 1;
  function drawPlug(t: number) {
    const k = cracked(t),
      isLoose = k > 0.8;
    U.crack.value = k;
    shut.visible = !isLoose;
    open.visible = isLoose;
    pieces.forEach((m, i) => {
      m.visible = isLoose;
      if (!isLoose) return;
      const [mx, my, mz] = m.userData.mid,
        [x, y, z, back, over, late] = LIE[i],
        u = clamp((t - GIVES - late) / 0.36, 0, 1),
        go = u * (2 - u),
        // it has slipped a little already, more with the lunge, and trembles while it is pulled at
        slack = (k > 0.95 ? 1 : 0.45) * (1 - go),
        tremble = shake < 0.35 || (t > WEDGED.stuck && t < WEDGED.stuck + 0.5) ? 0.02 : 0;
      m.position.set(
        mx + x * go + slack * 0.13 * (mx - M - 5.9) + tremble * noise(i * 3.1, beat),
        my + y * u * u + slack * 0.1 * (my - 1.1) + (u > 0.93 ? 0 : 0.35 * Math.sin(Math.PI * u) * go),
        mz + z * go,
      );
      m.rotation.set(back * u * u, 0, over * go + slack * [0.05, -0.05, 0.04, -0.03, -0.04][i]);
    });
  }
  function crumble(dt: number) {
    let any = false;
    bits.forEach((b, i) => {
      if (b.s > 0 && !b.low) {
        b.v -= 11 * dt;
        b.y += b.v * dt;
        b.x += b.vx * dt;
        const g = b.x < M + 0.2 ? 0.03 + (b.z < 0.5 ? Math.max(0, dug(b.x, b.z)) : 0) : 0.02;
        if (b.y < g && b.v < 0) {
          b.y = g;
          b.low = 1;
        }
      } else if (b.low && (b.low += dt) > 2) b.s = 0; // it lies there a moment, and is forgotten
      any ||= b.s > 0;
      place(grit, i, b.x, b.y, b.z, b.s, i + (b.low ? 0 : b.y * 6));
    });
    grit.visible = any;
    grit.instanceMatrix.needsUpdate = true;
  }
  function billow(dt: number) {
    let any = false;
    clouds.forEach((c, i) => {
      c.t += dt;
      // five drawings, each held for two beats: it swells fast, then only thins out
      const n = Math.floor(c.t * 6),
        on = c.t >= 0 && n < 5;
      if (on) {
        c.x += (c.vx * dt) / (1 + 2 * n);
        c.y += (c.vy * dt) / (1 + n);
        any = true;
      }
      const r = c.r * [0.7, 1.15, 1.4, 1.55, 1.65][on ? n : 0];
      X.compose(at.set(c.x, on ? c.y + 0.22 * r : -60, c.z), Q.identity(), size.set(r * 1.5, r, 1));
      puffs.setMatrixAt(i, X);
      drawn.setXYZ(i, on ? n / 5 : 1, i * 3.7 + n * 0.35, 0);
    });
    puffs.visible = any;
    puffs.instanceMatrix.needsUpdate = true;
    drawn.needsUpdate = true;
  }
  function drip(t: number, isShaken: boolean) {
    TIPS.forEach((x, i) => {
      const every = 3 + 2.3 * ((i * 0.37) % 1),
        c = isShaken ? 0.99 : (t / every + i * 0.29) % 1,
        falls = Math.max(0, (c - 0.88) * every),
        r = 0.05 + 0.04 * ((i * 0.61) % 1),
        y = 2.02 + 0.13 * Math.max(0, x - 0.9) - 6 * falls * falls;
      place(
        drops,
        i,
        M + x,
        y,
        FRONT + 0.05 * noise(x * 4),
        y > 0 ? r * (falls ? 1 : 0.6 + 0.4 * Math.min(1, c * 1.4)) : 0.001,
        0,
        falls ? 1.3 : 1,
      );
    });
    drops.instanceMatrix.needsUpdate = true;
  }
  drawPlug(-1);
  return {
    knobs,
    update(w: World, f: Frame) {
      knobs.update(w, f);
      const h = w.hero;
      U.hero.value.set(h.u, h.y + 0.5, 0, 0.45);
      if (f.beat === beat) return;
      const dt = beat < 0 ? 0 : Math.min(3, f.beat - beat) / 12,
        b = beastOf(w, 'chase'),
        t = b.s === WEDGE ? b.t : -1;
      beat = f.beat;
      shake += dt;
      for (const [when, act] of DOES) if (was < when && t >= when && t - when < 0.4) act();
      was = t;
      hold.position.y = shake < 0.4 ? [-0.07, 0.04, -0.025, 0.012, 0][Math.min(4, Math.round(shake * 12))] : 0;
      drawPlug(t);
      crumble(dt);
      billow(dt);
      drip(f.t, shake < 0.09);
      const eye = w.flags.chase_eye ?? M - 1,
        shut_ = clamp((eye - M + 0.5) / 0.7, 0, 1) - 0.5 * clamp((eye - M - 0.9) / 1.4, 0, 1),
        // it heaves, and the light past it jumps
        heaves = [WEDGED.heave, WEDGED.again, WEDGED.lunge].some((s) => t > s + 0.12 && t < s + 0.6),
        flicker = heaves ? [0.75, 1.5, 0.55, 1.25, 0.9][beat % 5] : 1;
      U.open.value = (1 - 0.8 * shut_) * flicker;
      const k = cracked(t);
      U.way.value = t >= GIVES ? 1 : k > 0.8 ? 0.5 + 0.35 * (k - 0.85) * 6 : 0;
      ahead.visible = U.way.value > 0;
      seep.visible = k > 0.8 && t < GIVES + 0.1;
      inside.value += ((w.flags.chase_in ? 1 : 0) - inside.value) * 0.35;
      beams.visible = sun.visible = inside.value > 0.02;
    },
  };
}
