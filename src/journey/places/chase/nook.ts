/**
 * What moves in the hole at the end of the chase, and round it: the plug of loose clay that shuts the way on until the last lunge shakes it down, crumbs and dust off the roof, drops on the crack's edge, coral knobs.
 * All of it on twos, and all of it read off the rules (level.ts), so it is the same every time.
 */
// @ts-nocheck
import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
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
import { sprouts } from '../../life';
import { WEDGE, WEDGED, beastOf } from '../../beast/rules';
import { CRACK, GIVES } from './level';
import { U, clay, deep, dug, face, ploughed } from './rock';

const { dot, normalView, normalize, positionView, float, pow, smoothstep, vec3 } = TSL as any;
const M = CRACK.u,
  P = CRACK.back;

/** The plug, lump by lump: [x, y, z, how big]. Those in front fall out toward us, the others back into the dark. */
const LUMPS = (() => {
  const d = dice(23),
    v = [];
  for (let row = 0; row < 6; row++)
    for (let i = 0; i < 5; i++) {
      const z = 0.86 - 0.56 * i - 0.28 * (row % 2),
        r = 0.27 + 0.2 * d();
      v.push({
        x: P + 0.36 + 0.34 * d() + 0.1 * (row === 0 ? 1 : 0),
        y: 0.2 + 0.4 * row + 0.12 * (d() - 0.5),
        z,
        r,
        spin: (d() - 0.5) * 5,
        turn: d() * 6,
        late: (5 - row) * 0.03 + 0.05 * d(),
        out: z > 0.3 ? 1.5 + 0.5 * d() : -0.5 - 0.6 * d(),
        on: 0.25 + 0.7 * d(),
      });
    }
  return v;
})();
/** Where drops hang: along the edge of the roof, close to the mouth. */
const TIPS = [0.12, 0.34, 0.66, 0.95, 1.5, 2.05, 2.9, 3.7, 4.5];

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
  add(await face(rest), skin);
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
  const stuck = (g) => g.setAttribute('rest', g.attributes.position),
    lumpGeo = boulder(1, { seed: 7, rough: 0.26, scale: 1.5, detail: 20 }),
    bitGeo = boulder(1, { seed: 3, rough: 0.5, detail: 8 });
  stuck(lumpGeo);
  stuck(bitGeo);
  const plug = many(
      lumpGeo,
      matter({ layer: 'brick', tint: '#9a3e36', by: 'rest', size: 2.2, bump: 2.4, rough: 0.72 }),
      LUMPS.length,
      { castShadow: true },
    ),
    N = 90,
    grit = many(bitGeo, matter({ layer: 'ochre', tint: '#a8622c', by: 'rest', size: 3 }), N),
    bits = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, v: 0, s: 0, low: 0 })),
    puffs = many(
      boulder(1, { seed: 9, rough: 0.3, scale: 1.6, detail: 14 }),
      new MeshStandardNodeMaterial({ color: '#b28672', roughness: 1 }),
      16,
    ),
    clouds = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, r: 0, t: 9 }));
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
      smoothstep(0.1, -0.75, normalView.y)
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
        y: y + 0.5 * wide * (d() - 0.3),
        z: z + 0.6 * d(),
        vx: vx + 1.6 * (d() - 0.5),
        vy: 0.5 + 0.8 * d(),
        r: r * (0.6 + 0.7 * d()),
        t: -0.08 * Math.floor(3 * d()),
      });
  };
  /** What each of its moves does to the rock. */
  const DOES: [number, () => void][] = [
    [
      WEDGED.slam,
      () => (
        shed(34, M - 0.3, M + 5, 2.1),
        shed(14, M - 0.6, M, 3, -2.4, 1.5, 1.8),
        puff(9, M - 1, 0.25, 0.3, 2, 0.17, -1.8),
        (shake = 0)
      ),
    ],
    [WEDGED.heave + 0.15, () => (shed(12, M, M + 1.6, 2.1), shed(9, M - 3.8, M - 3.2, 0.1, -4, 4.5, 2))],
    [
      WEDGED.again + 0.15,
      () => (shed(15, M, M + 2.6, 2.15), shed(10, M - 3.8, M - 3.2, 0.1, -4.5, 5, 2), (shake = 0.12)),
    ],
    [WEDGED.stuck + 0.17, () => shed(6, M, M + 1, 2.1)],
    [WEDGED.lunge + 0.16, () => (shed(26, M + 1, M + 5, 2.35), shed(8, M - 3.8, M - 3.2, 0.1, -5, 5, 2), (shake = 0))],
    [GIVES + 0.08, () => (shed(20, P, P + 0.9, 1.8, 0, 1, 1.7), puff(5, P + 0.9, 0.4, -1.9, 1.2, 0.22, 0.6))],
  ];
  const place = (m: InstancedMesh, i: number, x, y, z, r, turn = 0, flat = 1) => {
    X.compose(at.set(x, y, z), Q.setFromAxisAngle(axis, turn), size.set(r, r * flat, r));
    m.setMatrixAt(i, X);
  };
  function drawPlug(t: number) {
    const jiggle = shake < 0.35 && t < GIVES ? 0.05 : 0;
    LUMPS.forEach((l, i) => {
      const u = Math.max(0, t - GIVES - l.late),
        low = l.out > 0 ? -7 : 0.12,
        k = Math.min(1, u / 0.4),
        y = l.y + 1.1 * u - 13 * u * u,
        down = y <= low;
      if (l.out > 0 && down) return place(plug, i, 0, -60, 0, 0.001);
      place(
        plug,
        i,
        l.x + l.on * k + jiggle * noise(i * 3.1, beat),
        Math.max(low, y) + jiggle * noise(i, beat * 2.3),
        l.z + l.out * Math.min(1, u / 0.3),
        l.r * (1 - 0.45 * (l.out > 0 ? 0 : k)),
        l.turn + l.spin * k,
      );
    });
    plug.instanceMatrix.needsUpdate = true;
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
      const u = c.t / 0.62,
        on = u > 0 && u < 1;
      if (on) {
        c.x += c.vx * dt * (1 - u);
        c.y += c.vy * dt * (1 - u);
        any = true;
      }
      place(
        puffs,
        i,
        c.x,
        on ? c.y : -60,
        c.z,
        on ? c.r * (0.45 + 1.1 * Math.min(1, u * 2.4)) * (1 - u ** 3) : 0.001,
        i,
        0.85,
      );
    });
    puffs.visible = any;
    puffs.instanceMatrix.needsUpdate = true;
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
  {
    // brick with a little ochre and oxblood kneaded in
    const mixed = ['#ffffff', '#ffd9a0', '#b87c78', '#ffe9d8', '#e0a878'].map((c) => new Color(c));
    LUMPS.forEach((_, i) => plug.setColorAt(i, mixed[(i * 7) % 5]));
  }
  drawPlug(0);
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
      drawPlug(Math.max(0, t));
      crumble(dt);
      billow(dt);
      drip(f.t, shake < 0.09);
      const eye = w.flags.chase_eye ?? M - 1,
        shut = clamp((eye - M + 0.5) / 0.7, 0, 1) - 0.45 * clamp((eye - M - 1.2) / 1.6, 0, 1);
      U.open.value += (1 - 0.85 * shut - U.open.value) * 0.7;
      U.way.value += (clamp((t - GIVES) / 0.2, 0, 1) - U.way.value) * 0.6;
    },
  };
}
/** z of the crack's edge, where the drops hang. */
const FRONT = 0.72;
