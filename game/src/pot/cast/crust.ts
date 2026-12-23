/**
 * src/pot/cast/crust.ts: Crust. The dried-out heel of something better. He moves as little as he can, and when he must, bits fall off.
 * He acts with his cracks and nothing else: two of them are eyes (far down in there something is still damp, and that is what looks at you),
 * two are a frown, one is a mouth. What he is missing: he is splitting in two, from the crown down.
 */
import {
  Group,
  InstancedMesh,
  IcosahedronGeometry,
  MeshStandardNodeMaterial,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  Euler,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clay, detail } from '../../view/clay';
import { LIME, Marks, cutInto, type Mark } from './marks';
import { noise3, skin, smax, toward } from './mesh';
import { Limbs, TIP, arm, follow, reach } from './limbs';
import { ASK, beatOf, cl, keys, rnd, type Actor, type Cue } from './act';
const { attribute, positionLocal, smoothstep, uniform, varying, vec4, positionGeometry, texture } = TSL as any; // shading sums, untyped on purpose

/** The split: a jagged way down from the crown, wide at the top. */
const SPLIT = [
    [0.07, 1.06],
    [0.02, 0.96],
    [0.06, 0.9],
    [0.03, 0.85],
    [0.03, 0.76],
  ],
  WIDE = [0.13, 0.085, 0.06, 0.045, 0.02],
  HOLE = { x: 0.03, y: 0.715, r: 0.13 };
const cleft = (x: number, y: number, z: number, more = 0) => {
  let d = 9;
  for (let i = 0; i < 4; i++) {
    const a = SPLIT[i],
      b = SPLIT[i + 1],
      t = cl(
        ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2),
        0,
        1,
      );
    d = Math.min(
      d,
      Math.hypot(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t) -
        (WIDE[i] + (WIDE[i + 1] - WIDE[i]) * t) -
        more,
    );
  }
  void z;
  return d;
};
const lump = (x: number, y: number, z: number) => {
  const X = x / 0.52,
    Y = (y - 0.41) / 0.49,
    Z = z / 0.36,
    r = (Math.abs(X) ** 3.2 + Math.abs(Y) ** 3.4 + Math.abs(Z) ** 2.8) ** (1 / 3.1);
  let d = (r - 1) * 0.36;
  if (d > 0.25) return d; // nothing below brings it back from there
  d = smax(d, x * 0.93 + y * 0.36 - 0.66, 0.03);
  d = smax(d, -x * 0.82 + y * 0.55 - 0.655, 0.04);
  d = smax(d, -x * 0.95 - y * 0.3 - 0.485, 0.05);
  d = smax(d, z * 0.8 + y * 0.6 - 0.735, 0.06);
  d = smax(d, -z * 0.7 + x * 0.55 + y * 0.45 - 0.6, 0.03); // where it was hacked and snapped
  d -=
    0.05 *
    Math.exp(-(((y - 0.6) / 0.06) ** 2)) *
    Math.max(0, 1 - Math.abs(z - 0.16) / 0.5) *
    (0.6 + 0.5 * noise3(x * 5, 3, z * 4)); // the brow: a dry rim, curled over
  d = smax(d, 0.13 - Math.hypot(x + 0.5, y - 0.13, z - 0.24), 0.02);
  d = smax(d, 0.1 - Math.hypot(x - 0.51, y - 0.6, z - 0.26), 0.02); // bites
  return d + 0.026 * noise3(x * 4.2, y * 4.2, z * 4.2 + 5) + 0.011 * noise3(x * 11, y * 11, z * 11) - 0.0;
};
/** How far out he is at a place, from in front. */
const out = (f: (x: number, y: number, z: number) => number) => (x: number, y: number) => {
  let z = 0.56;
  for (let i = 0; i < 40; i++) {
    const d = f(x, y, z);
    if (d < 0.002 || z < -0.2) break;
    z -= Math.max(0.004, d * 0.7);
  }
  return z;
};
const front = out(lump),
  HZ = front(HOLE.x, HOLE.y),
  bowl = (x: number, y: number, z: number) =>
    smax(lump(x, y, z), 0.15 - Math.hypot(x - HOLE.x, y - HOLE.y - 0.03, z - HZ - 0.055), 0.012);
const BODY = (x: number, y: number, z: number) =>
  Math.max(smax(bowl(x, y, z), -cleft(x + 0.02 * noise3(x * 9, y * 9, 1), y, z), 0.012), -y);
const FILL = (x: number, y: number, z: number) =>
  Math.max(smax(lump(x, y, z) - 0.022 - 0.012 * noise3(x * 8, y * 8, z * 8 + 3), cleft(x, y, z, 0.012), 0.05), 0.7 - y);

let shape: { body: any; fill: any } | null = null;
const crumbGeo = new IcosahedronGeometry(1, 0);

export function createCrust(): Actor {
  shape ??= {
    body: skin(BODY, [-0.64, -0.04, -0.46], [0.64, 1.04, 0.52], 0.036),
    fill: skin(FILL, [-0.3, 0.66, -0.46], [0.34, 1.04, 0.52], 0.036),
  };
  const m = clay({ color: 0xcdb290, gloss: 0, bump: 0.55, size: 1.1 }),
    marks = new Marks(44),
    g: any = texture(detail(), (positionLocal as any).xy.mul(0.9)); // older on top, damper below
  {
    const b: any = (m.colorNode as any).rgb,
      y: any = varying((positionGeometry as any).y);
    m.colorNode = vec4(
      b.mul(
        smoothstep(-0.05, 0.55, y.add(g.w.sub(0.5).mul(0.5)))
          .mul(0.34)
          .add(0.7),
      ),
      1,
    );
  }
  cutInto(m, marks, {
    inside: 0x5a3016,
    ragged: 0.0075,
    lip: 0.02,
    at: positionLocal,
    front: smoothstep(0.02, 0.25, varying((attribute('normal', 'vec3') as any).z)),
  });
  const lm = clay({ color: LIME, gloss: 0.25, bump: 0.25, size: 1.1 }),
    level = uniform(1);
  lm.opacityNode = smoothstep(level.sub(0.02), level, varying((positionGeometry as any).y).add(g.z.sub(0.5).mul(0.06)));
  lm.alphaTest = 0.5;
  const root = new Group(),
    tilt = new Group(),
    body = new Mesh(shape.body, m),
    fill = new Mesh(shape.fill, lm);
  for (const q of [body, fill]) {
    q.castShadow = q.receiveShadow = true;
    tilt.add(q);
  }
  root.add(tilt);
  fill.visible = false;
  // the hollow in his forehead, and the arms: a few crumbs in a row that hold together because he tells them to
  const limbs = new Limbs(
      { ...HOLE, skin: front, floor: out(bowl) },
      {
        n: 6,
        flat: 0.9,
        wide: (k) => 0.078 * (1 + 0.34 * Math.cos(k * 9 * Math.PI)),
        color: (k) => (Math.round(k * 9) % 2 ? 0xa88b66 : 0xd6bd9c),
        hand: 0xe4ccab,
        big: 0.125,
        stiff: 0.6,
      },
    ),
    W = [arm(), arm()];
  tilt.add(limbs.mesh);
  let dir = 1;
  // bits that fall off him
  const NB = 26,
    cm = new MeshStandardNodeMaterial({ color: 0xbd9d78, roughness: 1, flatShading: true }),
    bits = new InstancedMesh(crumbGeo, cm, NB),
    P = Array.from({ length: NB }, (_, i) => ({
      x: 0,
      y: -9,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      s: 0.018 + 0.036 * rnd(i * 3.7) ** 2,
      a: 0,
      live: false,
      old: 0,
    })),
    M = new Matrix4(),
    Q = new Quaternion(),
    V = new Vector3(),
    S = new Vector3(),
    E = new Euler();
  let nb = 0;
  bits.castShadow = bits.receiveShadow = true;
  bits.frustumCulled = false;
  bits.visible = false;
  root.add(bits);
  const shed = (n: number, x = 0, y = 0.6, power = 1, big = 0) => {
    for (let i = 0; i < n; i++) {
      const p = P[nb++ % NB],
        r = rnd(nb * 1.7),
        q = rnd(nb * 2.3);
      Object.assign(p, {
        x: x + (r - 0.5) * (big ? 0 : 0.5),
        y: y - q * 0.25,
        z: 0.3 + 0.1 * r,
        vx: (r - 0.5) * 2.2 * power,
        vy: (0.5 + q) * 1.6 * power,
        vz: 0.3 + 0.7 * q,
        a: r * 6,
        live: true,
        old: 0,
        s: big || 0.018 + 0.036 * rnd(nb * 3.7) ** 2,
      });
      bits.visible = true;
    }
  };
  const F = {
      blink: 0,
      open: 0.2,
      brow: 0.5,
      tilt: 0,
      mouth: 0,
      curl: -1,
      gx: 0,
      gy: 0,
      lean: 0,
      sag: 0,
      x: 0,
      y: 0,
      rz: 0,
      rx: 0,
      one: 0,
      turn: 0,
    },
    G = { ...F },
    Z0 = { ...F, open: 0.35, brow: 0.6, mouth: 0.02, curl: -0.8 },
    names = Object.keys(F) as (keyof typeof F)[];
  let was = '',
    acc = 0;
  const face = (k: number, given: number) => {
    const L: Mark[] = [],
      j = (i: number, a = 0.007) => (rnd(i * 5.1 + (k % 3) * 0.7) - 0.5) * a,
      C = F.curl,
      O = F.mouth,
      mx = 0.02 + 0.02 * F.gx,
      my = 0.235;
    for (const s of [-1, 1]) {
      // the eyes
      const o = Math.max(0, (s < 0 ? F.open * (1 - F.one) : F.open) * (1 - F.blink)),
        x = s * 0.215 + 0.02,
        y = 0.475 - 0.012 * s,
        w = 0.034 * o + 0.0055,
        drop = -0.02 * (1 - o);
      L.push({
        p: [
          x - 0.1,
          y - 0.008 * s + drop * 0.4,
          x - 0.045,
          y + 0.008 + j(1),
          x + 0.01,
          y + 0.002 + drop,
          x + 0.055,
          y + 0.007,
          x + 0.1,
          y + 0.012 * s + drop * 0.4,
        ],
        w: [0.002, w * 0.85, w, w * 0.8, 0.002],
      });
      const gl = marks.g[s < 0 ? 0 : 1];
      gl.set(x + F.gx * 0.052, y + F.gy * w * 0.55 + drop * 0.5, 0.012 + 0.013 * o, o > 0.12 ? 0.35 + 0.75 * o : 0);
      // the frown: down at the nose when cross, up when he has been caught being happy
      const b = F.brow,
        bx = x + s * 0.005,
        by = 0.575 - 0.028 * Math.max(0, b) - 0.02 * F.sag;
      L.push({
        p: [
          bx - s * 0.125,
          by - 0.055 * b + 0.018,
          bx - s * 0.06,
          by - 0.022 * b + 0.008 + j(3 + s),
          bx + s * 0.02,
          by + 0.012 * b + j(4 + s),
          bx + s * 0.115,
          by + 0.035 * b - 0.02,
        ],
        w: [0.0025, 0.0125, 0.0105, 0.0015],
      });
    }
    const n = 7,
      mp: number[] = [],
      mw: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        e = 2 * t - 1;
      mp.push(
        mx + e * (0.185 - 0.02 * Math.abs(C)),
        my + C * 0.075 * (e * e - 0.45) + (i % 2 ? 0.011 : -0.011) * (i && i < n ? 1 : 0) + 0.03 * F.tilt * e,
      );
      mw.push(i === 0 || i === n ? 0.0015 : 0.0065 + O * 0.05 * (1 - e * e));
    }
    L.push({ p: mp, w: mw });
    // where the mouth runs out into the dry skin, and the old cracks that never move
    L.push(
      {
        p: [mp[0], mp[1], mp[0] - 0.035, mp[1] + 0.03 * C + 0.012, mp[0] - 0.05, mp[1] + 0.05 * C - 0.01],
        w: [0.004, 0.003, 0.0008],
      },
      {
        p: [mp[14], mp[15], mp[14] + 0.03, mp[15] + 0.02 * C - 0.015, mp[14] + 0.055, mp[15] + 0.05 * C],
        w: [0.004, 0.003, 0.0008],
      },
    );
    L.push(
      { p: [-0.44, 0.36, -0.38, 0.33, -0.36, 0.27, -0.3, 0.25], w: [0.007, 0.005, 0.004, 0.001] },
      { p: [0.46, 0.3, 0.39, 0.27, 0.36, 0.2, 0.38, 0.13], w: [0.008, 0.006, 0.004, 0.001] },
      { p: [-0.12, 0.0, -0.1, 0.07, -0.14, 0.11], w: [0.008, 0.004, 0.001] },
      { p: [-0.33, 0.62, -0.3, 0.55, -0.34, 0.5], w: [0.007, 0.004, 0.001] },
    );
    L.push({
      p: [0.065, 0.55, 0.045, 0.47, 0.075, 0.42, 0.055, 0.37],
      w: [0.012 * (given ? 1.25 : 1), 0.009, 0.006, 0.001],
      fill: given,
    });
    marks.set(L);
  };
  return {
    root,
    height: 0.95,
    pose(c: Cue) {
      const { t, mode, beat } = c,
        fresh = mode !== was;
      was = mode;
      Object.assign(G, Z0);
      G.gx = cl(c.lookX, -1, 1);
      G.gy = cl(c.lookY, -1, 1);
      let snap = 0.55,
        lime = c.given ? 1 : 0,
        jx = 0,
        stretch = 0;
      W[0].out = W[1].out = 0;
      if (fresh || Math.abs(c.lookX) > 0.35) dir = Math.sign(c.lookX || 1);
      if (mode === 'need') {
        // something comes off him. he watches it go. he breathes all the way in, and it all comes out again as a sigh
        const s = t % 5,
          d = c.level && c.far < 10 ? Math.sign(c.lookX || 1) : 0;
        G.gx = keys(s, [0, -0.1], [0.45, 0.8, 1], [1.5, 0.9], [2, 0], [3.4, 0], [3.7, d], [4.6, d], [4.9, 0]);
        G.gy = keys(s, [0, -0.5], [0.45, 0.2, 1], [0.8, -1], [1.7, -1], [2, 0.3], [3, -0.8], [3.7, d ? 0 : -0.8]);
        G.open = keys(
          s,
          [0, 0.12],
          [0.45, 0.8, 1],
          [1.4, 0.55],
          [2.1, 0.15],
          [2.9, 0.1],
          [3.7, d ? 0.6 : 0.2],
          [4.8, 0.1],
        );
        G.turn = keys(
          s,
          [0.45, 0],
          [0.7, 0.22],
          [1.6, 0.22],
          [2, 0],
          [3.5, 0],
          [3.8, d * 0.4],
          [4.6, d * 0.4],
          [4.9, 0],
        );
        G.sag = keys(
          s,
          [0, 0.4],
          [0.42, 0.4],
          [0.5, -0.5, 1],
          [0.9, 0.3],
          [1.6, 0.2],
          [2.45, -1.6],
          [2.65, -1.7],
          [3.0, 1.9, 2],
          [4.2, 1.2],
          [5, 0.4],
        );
        G.rx = keys(s, [1.6, 0.04], [2.5, -0.1], [3, 0.12], [4.6, 0.04]);
        G.curl = -1;
        G.brow = keys(s, [0, -0.35], [2.4, -0.8], [3, -0.3]);
        G.mouth = keys(s, [2.6, 0.02], [2.8, 0.5, 1], [3.3, 0.02]);
        snap = 0.7;
        if (Math.abs(s - 0.45) < 0.045) shed(1, 0.42, 0.95, 0.9, 0.085);
        if (Math.abs(s - 2.95) < 0.045) shed(4, 0.1, 0.75, 0.4);
      } else if (mode === 'see') {
        // one eye. then both. then he has something to say about it. then he turns away, and looks round again
        const s = t < 6 ? t : 2 + ((t - 2) % 4);
        G.one = keys(s, [0, 1], [0.9, 1], [1.0, 0, 1]);
        G.open = keys(s, [0, 0.05], [0.25, 0.75, 1], [0.9, 0.6], [1.1, 0.8, 1], [1.6, 0.42]);
        G.brow = keys(s, [0, 0.2], [1.1, -0.2], [1.6, 1.25, 2]);
        G.curl = -1;
        G.mouth = s > 1.8 && s < 3.1 ? [0.5, 0.1, 0.75, 0.3, 0.05, 0.6, 0.15][beat % 7] : 0.02;
        G.tilt = s > 1.8 && s < 3.1 ? [0.5, -0.2, 0.3, -0.6][beat % 4] : 0;
        G.turn = keys(
          s,
          [3.2, 0],
          [3.5, -0.5 * Math.sign(c.lookX || 1), 2],
          [4.9, -0.5 * Math.sign(c.lookX || 1)],
          [5.3, 0],
        );
        G.gx = s > 3.3 && s < 4.4 ? -Math.sign(c.lookX || 1) : s >= 4.4 && s < 5 ? Math.sign(c.lookX || 1) * 1.1 : G.gx;
        if (s > 3.3 && s < 4.4) G.open = 0.08;
        if (s > 1.9 && s < 2.8 && beat % 5 === 0) shed(1, 0.1, 0.35, 0.5);
      } else if (mode === 'ask') {
        // oh, very well. That there. And you. He is not looking. (He is looking.)
        const own = ASK.own(t),
          him = ASK.him(t),
          op = ASK.open(t),
          br = ASK.breath(t),
          D = dir,
          b = 0.125,
          far = W[D > 0 ? 0 : 1],
          near = W[D > 0 ? 1 : 0],
          hold = t > 1.9,
          peek = hold && (t - 3) % 2.6 > 0 && (t - 3) % 2.6 < 0.75 && t > 3;
        if (own > 0.02 && t < 1.1)
          reach(
            far,
            own,
            [-D * 0.45, 0.42, 0.14],
            [-D * 0.86, 0.86, 0.2],
            [HOLE.x - D * (HOLE.r + 0.035 + TIP * b - ASK.tapOwn(t)), HOLE.y + 0.13, 0.43],
            D > 0 ? -0.42 : Math.PI + 0.42,
            1,
          );
        else if (op > 0.02)
          reach(
            far,
            op,
            [-D * 0.45, 0.32, 0.18],
            [-D * 0.72, 0.1, 0.3],
            [-D * 0.66, 0.24 + 0.02 * br, 0.42],
            D > 0 ? Math.PI - 0.5 : 0.5,
            0,
          );
        if (hold)
          reach(
            near,
            Math.max(op, 0.7),
            [D * 0.45, 0.32, 0.18],
            [D * 0.74, 0.12, 0.3],
            [D * 0.74, 0.32 + 0.025 * br, 0.42],
            D > 0 ? 0.3 : Math.PI - 0.3,
            0,
          );
        else if (him > 0.02)
          reach(
            near,
            him,
            [D * 0.45, 0.4, 0.16],
            [D * 0.66, 0.52, 0.24],
            [D * (0.68 + ASK.tapHim(t)), 0.44, 0.34],
            (D > 0 ? 0 : Math.PI) + D * cl(0.6 * c.lookY - 0.12, -0.7, 0.7),
            1,
          );
        G.turn = t < 0.9 ? 0.12 * D : -D * keys(t, [0.9, 0], [1.2, 0.3], [1.9, 0.3], [2.2, 0.42]) * (peek ? 0.4 : 1);
        G.gx = t < 0.9 ? 0 : peek ? D * 1.1 : -D * 1.05;
        G.gy = t < 0.9 ? 1.1 : peek ? 0 : 0.55;
        G.open = t < 0.9 ? 0.55 : peek ? 0.62 : 0.4;
        G.one = peek ? 1 : 0;
        G.brow = keys(t, [0, 0.8], [0.9, 1.1], [1.9, 0.9], [2.4, 0.35]);
        G.curl = keys(t, [1.9, -1], [2.4, -0.75]);
        G.mouth = (t > 0.3 && t < 0.85) || (t > 1.2 && t < 1.8) ? [0.4, 0.1, 0.55, 0.2][beat % 4] : 0.02;
        G.sag =
          keys(
            t,
            [0, -0.3],
            [0.1, 0.8],
            [0.3, -0.4],
            [0.86, -0.2],
            [1.02, 0.7],
            [1.24, -0.5],
            [1.9, 0],
            [2.1, 0.9],
            [2.4, 0.35],
          ) -
          0.16 * br;
        G.rz = D * keys(t, [0.86, 0], [1.02, 0.05], [1.24, -0.05], [1.9, -0.04], [2.1, 0]);
        snap = 0.75;
        if (own > 0.9 && beat % 4 === 0) shed(1, -D * 0.6, 0.6, 0.3);
        if (t > 1.2 && t < 1.3) shed(2, D * 0.7, 0.5, 0.5);
      } else if (mode === 'miss') {
        // hey. HEY. ...fine
        const D = dir,
          sk = ASK.sink(t),
          m = ASK.miss(t);
        reach(
          W[D > 0 ? 1 : 0],
          Math.min(1, m),
          [D * 0.45, 0.38, 0.18],
          [D * 0.74, 0.5 - 0.3 * sk, 0.28],
          [D * (0.62 + 0.3 * m), 0.5 - 0.42 * sk, 0.38],
          (D > 0 ? 0 : Math.PI) + D * (0.15 - 1.1 * sk),
          0,
        );
        G.rz = -D * 0.12 * keys(t, [0, 0], [0.3, 1, 2], [0.62, 1], [0.95, 0]);
        G.gx = t < 0.7 ? D * 1.1 : 0;
        G.gy = t < 0.7 ? 0 : -1;
        G.open = keys(t, [0, 0.8], [0.62, 1], [0.9, 0.25], [1.3, 0.12]);
        G.brow = keys(t, [0, -0.6], [0.65, -0.8], [1, -0.3]);
        G.curl = -1;
        G.mouth = t < 0.65 ? 0.55 : 0.04;
        G.sag = 1.9 * sk - 0.5 * (1 - sk);
        snap = 0.8;
        if (t > 0.8 && t < 0.9) shed(3, D * 0.4, 0.5, 0.4);
      } else if (mode === 'gift') {
        // struck. it runs in. he waits for it to hurt. it does not
        lime = keys(t, [0.0, 0.22, 1], [0.35, 0.25], [1.15, 1]);
        snap = 0.8;
        G.blink = keys(t, [0, 1], [0.75, 1], [0.95, 0]);
        G.open = keys(t, [0.8, 0.2], [1.2, 1.1], [2.25, 1.15], [2.6, 0.75]);
        G.brow = keys(t, [0, 1.3], [0.7, 1.2], [1.15, -0.55], [2.2, -0.75], [2.5, -0.4]);
        G.curl = keys(t, [0, -1.1], [1.7, -0.75], [2.15, -0.35], [2.45, 0.95, 2]);
        G.mouth = keys(t, [0, 0.5], [0.3, 0.06], [2.2, 0.03], [2.5, 0.42, 2], [3, 0.32]);
        G.gx = keys(t, [1, 0], [1.25, -0.25], [1.95, -0.15], [2.3, cl(c.lookX, -1, 1)]);
        G.gy = keys(t, [1, 0], [1.25, 1.1], [1.95, 1], [2.3, 0]);
        G.y = 0.0;
        G.sag = keys(t, [0, 1.4], [0.35, 0.5], [1.1, 0], [2.2, -0.25], [2.4, 0.4], [2.6, -0.7, 2]);
        jx = t < 0.9 ? (beat % 2 ? 0.008 : -0.008) : 0;
        if (fresh) shed(6, 0, 0.8, 1.1);
        if (t > 2.42 && t < 2.5) shed(5, 0, 0.35, 0.8);
      } else if (mode === 'glad') {
        // he would like it known that he is not smiling
        const s = t % 4.4;
        G.curl = keys(s, [0, 0.9], [1.2, 0.9], [1.35, -0.7, 1], [2.3, -0.55], [2.7, 0.2], [3, -0.4, 1], [3.5, 1, 2]);
        G.brow = keys(s, [0, -0.35], [1.2, -0.3], [1.35, 1.1, 1], [2.9, 0.8], [3.5, -0.4]);
        G.open = keys(s, [0, 0.65], [1.35, 0.4], [3.4, 0.45], [3.6, 0.75]);
        G.mouth = keys(s, [0, 0.3], [1.35, 0.03, 1], [3.4, 0.03], [3.6, 0.38, 2]);
        G.rz = 0.045 * Math.sin(t * 5) * (s < 1.2 || s > 3.5 ? 1 : 0.15);
        G.sag = s > 3.5 ? -0.5 * Math.abs(Math.sin((s - 3.5) * 7)) : 0;
      } else if (mode === 'leave') {
        // too proud to hop. he topples over the edge like a stone and clonks all the way down, thinking about something else
        const v = Math.hypot(c.vx, c.vy),
          dir = Math.abs(c.vx) > 0.05 ? Math.sign(c.vx) : 1;
        G.curl = -0.25;
        G.open = 0.45;
        G.brow = 0.2;
        G.gx = 0;
        G.gy = v > 0.3 ? 0 : -1;
        if (v > 0.3) {
          acc += (v / 0.46) * c.since;
          G.rz = -acc * dir;
          snap = 1;
          G.y = 0.09 * Math.abs(Math.sin(acc * 2));
          if (beat % 5 === 0) shed(2, 0, 0.5, 0.9);
        } else {
          acc = 0;
          G.rx = keys(t, [0, 0], [0.4, 0.13], [1, 0.13]);
          G.sag = beatOf(t, 0.6, 0.6);
        }
      } else if (mode === 'idle') {
        const s = t % 6.5,
          u = Math.max(0, c.lookY);
        G.curl = 0.35 - 0.5 * beatOf(s, 4, 1.4);
        G.brow = 0.25 - 0.6 * u;
        G.open = s > 5.9 && s < 6.05 ? 0 : 0.4 + 0.25 * u;
        G.one = s > 2 && s < 3.6 && !u ? 1 : 0;
        G.sag = 0.25 * Math.sin(t * 1.3) - 0.3 * u;
        G.rx = -0.16 * u;
        G.turn = 0.3 * c.lookX;
        G.mouth = 0.02 + 0.3 * beatOf(s, 4.1, 0.6); // he is only looking at the ceiling. there is nobody up there he is worried about
      } else if (mode === 'pedal') {
        // up on one corner like a wardrobe, a pause, and down with everything he has
        const s = t % 1;
        G.rz = keys(s, [0, 0], [0.42, -0.24, 2], [0.52, -0.26], [0.6, 0, 1]);
        G.sag = keys(s, [0.42, -0.5], [0.58, 1.5, 1], [1, 0]);
        G.curl = keys(s, [0, -0.3], [0.6, 0.7, 1], [1, -0.3]);
        G.brow = keys(s, [0, 0.8], [0.45, 1.3], [0.62, -0.2, 1], [1, 0.8]);
        G.open = keys(s, [0, 0.5], [0.45, 0.1], [0.62, 0.8, 1], [1, 0.5]);
        G.gy = -0.8;
        G.mouth = s < 0.55 ? 0.05 : 0.4;
        snap = 0.85;
        if (s > 0.57 && s < 0.66) shed(3, 0, 0.5, 0.9);
      } else if (mode === 'cheer') {
        const s = t % 1.5;
        G.curl = 1.15;
        G.brow = -0.6;
        G.open = 0.85;
        G.mouth = 0.55 + 0.25 * Math.sin(t * 13);
        G.y = 0.17 * Math.max(0, Math.sin(cl((s - 0.3) / 0.36, 0, 1) * Math.PI));
        G.sag = keys(s, [0, 0], [0.26, 1.1], [0.33, -0.8, 1], [0.6, -0.4], [0.68, 1.3, 1], [1.1, 0]);
        G.rz = 0.06 * Math.sin(t * 4);
        snap = 0.8;
        if (s > 0.62 && s < 0.71) shed(4, 0, 0.6, 1);
      }
      toward(F, G, names, fresh && mode !== 'gift' ? 0.4 : snap);
      F.blink = G.blink;
      if (mode === 'leave') F.rz = G.rz;
      if (mode !== 'leave' && Math.abs(F.rz) > 0.5) F.rz = G.rz;
      face(beat, lime > 0.9 ? 1 : 0);
      follow(limbs, W, 0.8);
      limbs.dish(cl(lime * 1.15, 0, 1));
      stretch = 1 - 0.05 * F.sag;
      fill.visible = lime > 0;
      level.value = 1.04 - 0.4 * lime;
      marks.light.value.setRGB(1.5 * c.light, 1.25 * c.light, 0.95 * c.light);
      // he turns over his own corners: whatever edge he tips on stays on the ground
      const a = F.rz,
        roll = mode === 'leave' && Math.abs(a) > 0.3;
      tilt.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      tilt.rotation.set(F.rx, F.turn, a);
      if (roll) tilt.position.set(0.4 * Math.sin(a), 0.4 - 0.4 * Math.cos(a) + F.y, 0);
      else {
        const px = a < 0 ? 0.42 : -0.42;
        tilt.position.set(F.x + jx + px - Math.cos(a) * px, F.y - Math.sin(a) * px, 0);
      }
      if (!bits.visible) return;
      let i = 0,
        any = false;
      const dt0 = c.since || 0.083;
      for (const p of P) {
        if (p.live) {
          const dt = Math.min(0.12, c.since || 0.083);
          p.vy -= 9 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.y < p.s * 0.6 && c.vy > -0.5) {
            p.y = p.s * 0.6;
            if (p.vy < -0.8) p.vy *= -0.3;
            else p.vy = 0;
            p.vx *= 0.5;
            p.vz *= 0.5;
          } else p.a += dt * 9;
        }
        p.old += dt0;
        const k = p.live ? Math.min(1, Math.max(0, (3.4 - p.old) * 3)) : 0;
        if (k <= 0) p.live = false;
        else any = true;
        S.set(p.s * k, p.s * 0.75 * k, p.s * 0.9 * k);
        M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.a, p.a * 1.7, p.a * 0.6)), S);
        bits.setMatrixAt(i++, M);
      }
      bits.instanceMatrix.needsUpdate = true;
      bits.visible = any; // after a while the dust has settled
    },
  };
}
