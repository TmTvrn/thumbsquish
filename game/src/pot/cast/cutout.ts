/**
 * src/pot/cast/cutout.ts: Cutout. A sheet rolled out for somebody else's star. She turns sideways to hide the hole, and nearly disappears.
 * She acts by folding: corners, sides, the whole of her. Two pricks of a needle are all the face she has, pricked again wherever she looks.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clay, detail } from '../../view/clay';
import { Marks, cutInto, type Mark } from './marks';
import { rowNormals, toward } from './mesh';
import { noise } from './scratch';
import { Limbs, TIP, arm, follow, reach } from './limbs';
import { ASK, beatOf, cl, keys, type Actor, type Cue } from './act';
const { attribute, mix, overrideNode, positionLocal, sin, smoothstep, texture, varying, vec3, vec4 } = TSL as any; // shading sums, untyped on purpose

const N = 70,
  HX = 0.0,
  HY = 0.41,
  TH = 0.036;
/** The hole: a star with soft corners. The sheet: what a rolling pin leaves, with two corners to stand on. */
const starR = (a: number, k = 1) => {
  const u = ((((a - Math.PI / 2) / (Math.PI * 0.4)) % 1) + 1) % 1,
    v = Math.abs(u - 0.5) * 2,
    tip = v ** 1.25;
  return (
    k *
    (0.112 + 0.128 * tip) *
    (1 - 0.07 * Math.exp(-(((1 - v) / 0.12) ** 2)) + (v > 0.94 ? (-0.05 * (v - 0.94)) / 0.06 : 0))
  );
};
const sheetR = (a: number) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    up = s > 0,
    hx = 0.45 - 0.025 * s,
    hy = up ? 0.57 : 0.41,
    n = 7;
  let r = 1 / ((Math.abs(c) / hx) ** n + (Math.abs(s) / hy) ** n) ** (1 / n);
  if (!up) {
    const x = r * c,
      foot = 0.12 * Math.exp(-(((x - 0.01) / 0.19) ** 4));
    r *= 1 - (foot / 0.41) * Math.abs(s) ** 3;
  }
  return r * (1 + 0.03 * (noise(a * 3.1 + 20, 3) - 0.5) + 0.016 * (noise(a * 9 + 50, 5) - 0.5));
};

interface Built {
  rest: Float32Array;
  lime: Float32Array;
  idx: number[];
  plug: number;
  /** rows in the sheet, and in the plug */ K: number;
  PK: number;
  /** of every point of the plug: how far from the middle, how far compared with the star there, and three times its angle */ r: Float32Array;
  q: Float32Array;
  a: Float32Array;
  /** where the plug starts in idx */ from: number;
}
function build(): Built {
  const rest: number[] = [],
    lime: number[] = [],
    idx: number[] = [],
    V = (x: number, y: number, z: number, l: number) => {
      rest.push(x, y, z);
      lime.push(l);
      return rest.length / 3 - 1;
    },
    W = N + 1;
  // the sheet, once round its own thickness: front from the hole to the edge, over the rim, back again, and through the hole
  const loop: [number, number][] = [];
  const RN = 7;
  loop.push([0.05, 1.9], [0.1, 2.1], [0.155, 1.7]);
  for (let i = 1; i <= RN; i++) {
    const s = i / RN;
    loop.push([0.06 + 0.88 * s, 1]);
  }
  loop.push([0.985, 0.72], [1, 0.0], [0.985, -0.72]);
  for (let i = RN; i >= 0; i--) loop.push([0.06 + 0.88 * (i / RN), -1]);
  loop.push([0.012, -0.74], [0, 0], [0.012, 0.74]);
  const K = loop.length;
  for (let k = 0; k < K; k++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        a0 = starR(a),
        a1 = sheetR(a),
        r = a0 + (a1 - a0) * loop[k][0],
        x = HX + Math.cos(a) * r,
        y = HY + Math.sin(a) * r;
      V(
        x,
        y,
        loop[k][1] * TH * (1 + 0.12 * (noise(x * 6 + 30, Math.round(y * 6)) - 0.5)),
        loop[k][1] > -0.8 && loop[k][0] < 0.5 ? cl(1 - (r - a0) / 0.09, 0, 1) * -1 : 0,
      );
    }
  for (let k = 0; k < K; k++)
    for (let i = 0; i < N; i++) {
      const q = k * W + i,
        p = ((k + 1) % K) * W + i;
      idx.push(q, p, q + 1, q + 1, p, p + 1);
    }
  // behind the hole it is dark: the same dark as in the dishes
  const bk = rest.length / 3;
  [1.12, 0.6, 0.02].forEach((q, k) => {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        r = starR(a) * q;
      V(HX + Math.cos(a) * r, HY + Math.sin(a) * r, -TH * (0.45 + 0.35 * k), 2);
    }
    if (k)
      for (let i = 0; i < N; i++) {
        const p = bk + (k - 1) * W + i,
          o = p + W;
        idx.push(p, p + 1, o, p + 1, o + 1, o);
      }
  });
  const plug = rest.length / 3,
    from = idx.length;
  const PR: [number, number][] = [
    [0, 1.75],
    [0.4, 1.7],
    [0.78, 1.42],
    [1.02, 0.85],
    [1.07, 0],
    [1.02, -0.85],
    [0.78, -1.2],
    [0.4, -1.4],
    [0, -1.42],
  ];
  for (let k = 0; k < PR.length; k++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        r = starR(a) * PR[k][0];
      V(HX + Math.cos(a) * r, HY + Math.sin(a) * r, PR[k][1] * TH, 1);
    }
  for (let k = 0; k < PR.length - 1; k++)
    for (let i = 0; i < N; i++) {
      const q = plug + k * W + i,
        p = q + W;
      idx.push(q, p, q + 1, q + 1, p, p + 1);
    }
  const n = rest.length / 3 - plug,
    r = new Float32Array(n),
    q = new Float32Array(n),
    a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = rest[(plug + i) * 3],
      y = rest[(plug + i) * 3 + 1] - HY,
      an = Math.atan2(y, x);
    r[i] = Math.hypot(x, y);
    q[i] = r[i] / starR(an);
    a[i] = an * 3;
  }
  return { rest: new Float32Array(rest), lime: new Float32Array(lime), idx, plug, K, PK: PR.length, r, q, a, from };
}
let shared: Built | null = null;

/** Rolls everything beyond a line around a pin. Angle A (minus: backwards), pin radius r. Works on x and z, or on y and z. Leaves its answer in V and Z. */
let V = 0,
  Z = 0;
const fold = (v: number, z: number, d: number, r: number, A: number) => {
  const s = v - d;
  if (s <= 0 || (A < 1e-3 && A > -1e-3)) {
    V = v;
    Z = z;
    return;
  }
  const g = A < 0 ? -1 : 1,
    m = A * g,
    a = Math.min(s / r, m),
    rest = Math.max(0, s - r * m),
    zz = z * g,
    c = Math.cos(a),
    q = Math.sin(a);
  V = d + r * q + rest * c - zz * q;
  Z = g * (r * (1 - c) + rest * q + zz * c);
};

export function createCutout(): Actor {
  shared ??= build();
  const B = shared,
    count = B.rest.length / 3,
    pos = new Float32Array(B.rest),
    g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
  g.setAttribute('rest', new BufferAttribute(B.rest, 3));
  g.setAttribute('lime', new BufferAttribute(B.lime, 1));
  const nor = new Float32Array(pos.length);
  g.setAttribute('normal', new BufferAttribute(nor, 3).setUsage(DynamicDrawUsage));
  g.setIndex(B.idx);
  const m = clay({ color: 0xd06a35, gloss: 0.18, bump: 0.3, size: 1.3 }),
    rest: any = varying(attribute('rest', 'vec3')),
    lime = varying(attribute('lime', 'float')) as any,
    marks = new Marks(8),
    d: any = texture(detail(), rest.xy.mul(0.8));
  // the detail stays on the sheet when the sheet bends; the cloth it was rolled on has left its weave
  const still = (n: any) => (overrideNode as any)(positionLocal, () => rest, n);
  m.colorNode = still(m.colorNode);
  m.normalNode = still(m.normalNode);
  m.roughnessNode = still(m.roughnessNode);
  const weave = sin(rest.x.mul(330))
    .mul(sin(rest.y.mul(330)))
    .mul(smoothstep(0.35, 0.7, d.w))
    .mul(lime.abs().oneMinus().max(0));
  {
    const b: any = (m.colorNode as any).rgb,
      h = b.x.div(0.62).toVar();
    m.colorNode = vec4(
      mix(
        b.mul(weave.mul(0.05).add(1)).mul(smoothstep(0.03, 0.0, rest.z.abs()).mul(-0.12).add(1)),
        vec3(0.413, 0.539, 0.0012).mul(h.mul(0.3).add(0.7)),
        smoothstep(0.4, 0.6, lime),
      ),
      1,
    );
    const c: any = (m.colorNode as any).rgb;
    m.colorNode = vec4(
      mix(
        mix(c, vec3(0.3, 0.035, 0.01).mul(h.mul(0.3).add(0.7)), smoothstep(-0.42, -0.5, lime)),
        vec3(0.045, 0.008, 0.003),
        smoothstep(1.4, 1.6, lime),
      ),
      1,
    );
    m.normalNode = (m.normalNode as any).add(vec3(weave.mul(0.1), weave.mul(0.1), 0)).normalize();
  }
  cutInto(m, marks, {
    inside: 0x2a0d05,
    ragged: 0.0015,
    lip: 0.012,
    at: rest,
    front: smoothstep(0.02, 0.03, rest.z).mul(lime.abs().oneMinus().max(0)),
  });
  const root = new Group(),
    mesh = new Mesh(g, m);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  root.add(mesh);
  // her arms are strips of herself: flat, and creased where they bend. They come out from behind her
  const limbs = new Limbs(null, {
      n: 8,
      flat: 0.34,
      wide: (k) => 0.07 + 0.016 * k,
      color: (k) => (k < 0.12 ? 0xa3522a : 0xdc7a40),
      hand: 0xec9458,
      big: 0.125,
      stiff: 0.9,
    }),
    A = [arm(), arm()];
  root.add(limbs.mesh);
  const F = {
      yaw: 0,
      wrapL: 0,
      wrapR: 0,
      tl: 0,
      tr: 0,
      bow: 0,
      bend: 0,
      wave: 0,
      sq: 0,
      x: 0,
      y: 0,
      z: 0,
      rz: 0,
      rx: 0,
      ex: 0,
      ey: 0,
      eye: 1,
      blink: 0,
      sad: 0,
      feet: 0,
    },
    G = { ...F },
    Z0 = { ...F, eye: 1 },
    names = Object.keys(F) as (keyof typeof F)[],
    MK = [0, 1].map(() => ({
      open: { p: [0, 0, 0, 0], w: [0, 0] },
      shut: { p: [0, 0, 0, 0, 0, 0], w: [0.003, 0.008, 0.003] },
    })),
    L: Mark[] = [MK[0].open, MK[1].open];
  let was = '',
    side = 1;
  return {
    root,
    height: 1,
    pose(c: Cue) {
      const { t, mode, beat } = c,
        fresh = was !== mode;
      was = mode;
      if (fresh) side = Math.sign(c.lookX || 1);
      Object.assign(G, Z0);
      G.ex = cl(c.lookX, -1, 1);
      G.ey = cl(c.lookY, -1, 1);
      let snap = 0.6,
        fill = c.given ? 1 : 0,
        ph = t * 9;
      A[0].out = A[1].out = 0;
      const b = (a: number) => (t % 3.7 > a && t % 3.7 < a + 0.1 ? 1 : 0);
      if (mode === 'need') {
        // turned away, thin as a finger. a corner comes round; nobody? she opens, and there it is, the hole. somebody! she shuts herself over it like a dressing gown
        const s = t % 5,
          d = c.level && c.far < 10 ? Math.sign(c.lookX || 1) : -1;
        G.yaw =
          d *
          keys(
            s,
            [0, 0.85],
            [0.5, 0.8],
            [1.0, 0.6],
            [1.5, 0.6],
            [1.75, 0.1, 2],
            [2.95, 0.05],
            [3.05, 1.25, 1],
            [3.7, 1.15],
            [4.3, 0.85],
          );
        const shut = keys(s, [0, 0], [1.5, 0.15], [1.8, -0.25], [2.95, -0.3], [3.05, 1.7, 1], [3.7, 1.5], [4.2, 0]);
        G.wrapL = shut;
        G.wrapR = shut * 1.12;
        const peep = keys(
          s,
          [0.45, 0.3],
          [0.8, -1.3, 2],
          [1.4, -1.1],
          [1.8, 0.1],
          [2.75, 0.1],
          [2.9, 1, 1],
          [4.3, 0.8],
        );
        G.tl = d > 0 ? peep : Math.max(0.3, peep);
        G.tr = d < 0 ? peep : Math.max(0.3, peep);
        G.bow = keys(s, [1.8, 0], [2.2, 0.3], [2.7, 0.3], [2.9, -0.2, 1], [3.3, 0.35], [4.2, 0.3], [4.6, 0]);
        G.ex = d * keys(s, [0, 1], [1.9, 0.3], [2.75, 0], [2.9, 1, 1]);
        G.ey = keys(s, [1.9, 0], [2.2, -1.2], [2.7, -1.2], [2.9, 0.2, 1], [3.4, -0.8]);
        G.eye = keys(s, [0, 1.1], [2.75, 0.95], [2.9, 1.6, 1], [3.3, 0.9]);
        G.sad = 1;
        G.sq = keys(s, [1.9, 0], [2.6, 0.5], [2.9, -0.9, 1], [3.3, 0.7], [4.4, 0.2]);
        G.y = 0.1 * beatOf(s, 2.86, 0.3);
        G.blink = b(1.1);
        snap = s > 2.8 && s < 3.1 ? 0.95 : 0.6;
      } else if (mode === 'see') {
        // gone! (she is only as thick as a finger.) one corner comes round to look. then an eye. then half of her. then no, too much
        const s = t < 5 ? t : 1 + ((t - 1) % 4);
        G.yaw =
          side *
          keys(
            s,
            [0, -0.5],
            [0.12, 1.5, 1],
            [1.6, 1.5],
            [2.1, 1.0],
            [2.9, 0.95],
            [3.3, 0.42],
            [4.35, 0.36],
            [4.5, 1.5, 1],
          );
        G.tl = side > 0 ? keys(s, [0.9, 0], [1.15, -1.3, 2], [1.6, -0.9], [2.2, 0.5]) : 0.4;
        G.tr = side < 0 ? keys(s, [0.9, 0], [1.15, -1.3, 2], [1.6, -0.9], [2.2, 0.5]) : 0.4;
        G.wrapL = keys(s, [0, 1.4], [0.12, 0, 1], [2, 0], [2.5, 1.1], [3.4, 1.3], [4.35, 1.2], [4.5, 0, 1]);
        G.wrapR = G.wrapL * 1.1;
        G.sq = keys(s, [0, 0], [0.12, -0.9, 1], [0.4, 0.1], [4.5, 0], [4.55, -0.7, 1], [4.9, 0]);
        G.ex = side;
        G.eye = keys(s, [0, 1.6, 1], [0.5, 1.2], [3, 1]);
        G.blink = (s > 2.6 && s < 2.7) || (s > 3.7 && s < 3.8) ? 1 : 0;
        G.y = 0.05 * beatOf(s, 0.08, 0.3);
        snap = 0.75;
      } else if (mode === 'ask') {
        // there is nobody here. There is a hand here. It means that hole, and it means you; and then a second one comes out, and she looks round the corner, just to see
        const own = ASK.own(t),
          him = ASK.him(t),
          op = ASK.open(t),
          br = ASK.breath(t),
          D = side,
          b = 0.125,
          far = A[D > 0 ? 0 : 1],
          near = A[D > 0 ? 1 : 0],
          q = (t - 2.6) % 3.2,
          peek = t > 2.6 ? keys(q, [0, 0], [0.18, 1, 2], [1.5, 1], [1.62, 0, 1]) : 0;
        if (t < 1.1 && own > 0.02)
          reach(
            far,
            own,
            [-D * 0.3, 0.42, -0.08],
            [-D * 0.78, 0.62, 0.05],
            [-D * (0.185 + TIP * b - ASK.tapOwn(t)), 0.46, 0.34],
            D > 0 ? -0.15 : Math.PI + 0.15,
            1,
          );
        else if (op > 0.02)
          reach(
            far,
            op,
            [-D * 0.3, 0.3, -0.08],
            [-D * 0.68, 0.14, 0.06],
            [-D * 0.58, 0.28 + 0.02 * br, 0.28],
            D > 0 ? Math.PI - 0.5 : 0.5,
            0,
          );
        if (t > 1.86)
          reach(
            near,
            Math.max(0.7, op),
            [D * 0.3, 0.3, -0.08],
            [D * 0.7, 0.14, 0.06],
            [D * 0.62, 0.32 + 0.025 * br, 0.28],
            D > 0 ? 0.4 : Math.PI - 0.4,
            0,
          );
        else if (him > 0.02)
          reach(
            near,
            him,
            [D * 0.05, 0.42, -0.1],
            [D * 0.34, 0.56, 0],
            [D * (0.5 + ASK.tapHim(t)), 0.44, 0.16],
            (D > 0 ? 0 : Math.PI) + D * cl(0.6 * c.lookY - 0.1, -0.7, 0.7),
            1,
          );
        G.yaw = D * keys(t, [0, 0.55], [0.86, 0.45], [1.04, -1.3, 1], [1.84, -1.25], [2.05, 0.2, 2], [2.4, 0.12]);
        const hide = keys(t, [0, 1], [0.86, 1], [1, 0.2], [1.9, 0.2], [2.1, 1.1, 2]);
        G.tl = hide * (D > 0 ? 1.25 - 1.3 * peek : 1.35);
        G.tr = hide * (D < 0 ? 1.25 - 1.3 * peek : 1.35);
        G.bow = 0.42 * hide * (1 - 0.7 * peek) - 0.02 * br;
        G.ex = D * peek;
        G.ey = -0.8 + 0.8 * peek;
        G.eye = 0.9 + 0.5 * peek;
        G.blink = peek < 0.3 && t > 0.9 ? 1 : 0;
        G.sad = 1;
        G.sq =
          keys(
            t,
            [0, -0.4],
            [0.1, 0.6],
            [0.3, 0],
            [0.9, 0.5],
            [1.04, -0.8, 1],
            [1.3, 0],
            [1.9, 0.6],
            [2.1, -0.3],
            [2.4, 0.1],
          ) -
          0.1 * br;
        snap = 0.8;
      } else if (mode === 'miss') {
        // now that he goes she is out in the open, arm and all
        const D = side,
          sk = ASK.sink(t),
          m = ASK.miss(t);
        reach(
          A[D > 0 ? 1 : 0],
          Math.min(1, m),
          [D * 0.3, 0.45, -0.06],
          [D * 0.62, 0.55 - 0.3 * sk, 0.02],
          [D * (0.5 + 0.36 * m), 0.52 - 0.42 * sk, 0.2],
          (D > 0 ? 0 : Math.PI) + D * (0.15 - 1.2 * sk),
          0,
        );
        G.yaw = D * keys(t, [0, 0.2], [0.25, 0.65, 2], [0.7, 0.6], [1.2, 0.15]);
        G.rz = -D * 0.13 * keys(t, [0, 0], [0.3, 1, 2], [0.62, 1], [0.95, 0]);
        G.tl = G.tr = keys(t, [0, -0.3], [0.6, -0.4], [1.0, 1.0, 2]);
        G.bow = keys(t, [0.6, -0.1], [1.05, 0.75, 2]);
        G.eye = keys(t, [0, 1.5], [0.65, 1.5], [1, 0.9]);
        G.ex = D;
        G.ey = t < 0.7 ? 0 : -1.1;
        G.sad = 1;
        G.sq = 0.9 * sk;
        snap = 0.8;
      } else if (mode === 'gift') {
        // it goes right through the wrapping. she looks down. there is no hole. she opens, all the way, for the first time
        fill = keys(t, [0, 0.25, 1], [0.35, 0.34], [1.1, 1]);
        snap = 0.8;
        G.yaw = side * keys(t, [0, 0.8], [0.3, 0.55], [1.2, 0.2], [2.2, 0.08], [2.4, 0]);
        G.bend = keys(t, [0, -0.9, 1], [0.4, -0.2], [1, 0]);
        G.wrapL = keys(
          t,
          [0, 0.5, 1],
          [0.35, 0.9],
          [1.2, 0.55],
          [2.25, 0.5],
          [2.45, 1.3],
          [2.62, -0.5, 1],
          [2.9, -0.2],
        );
        G.wrapR = G.wrapL;
        G.bow = keys(t, [0.7, 0], [1.2, 0.3], [2.05, 0.3], [2.3, 0], [2.45, 0.2], [2.62, -0.25, 1]);
        G.ey = keys(t, [0.7, 0], [1.1, -1.2], [2.05, -1.2], [2.25, 0]);
        G.ex = t > 1.1 && t < 2.1 ? 0 : G.ex;
        G.eye = keys(t, [0, 0.6], [1.1, 1.3], [2.1, 1.75], [2.5, 1.2]);
        G.blink = t < 0.6 || (t > 1.75 && t < 1.84) || (t > 2.4 && t < 2.56) ? 1 : 0;
        G.sq = keys(t, [0, 0.7], [0.4, 0], [2.25, 0], [2.45, 1.3], [2.62, -1.3, 1], [3, 0]);
        G.y = 0.3 * Math.sin(cl((t - 2.6) / 0.42, 0, 1) * Math.PI);
        G.tl = G.tr = keys(t, [0.5, 0.8], [1.3, 0.3], [2.4, 0.7], [2.62, -0.5, 1], [2.95, 0]);
        G.sad = keys(t, [0, 0.6], [2.2, 0]);
      } else if (mode === 'glad') {
        // straight at you, corners fluttering, cannot stop looking down at it
        const s = t % 3.6;
        G.wave = 0.5;
        G.yaw = keys(s, [0, 0], [2.4, 0], [2.9, 6.283, 0]) % 6.283;
        G.tl = -0.5 - 0.5 * Math.sin(t * 13);
        G.tr = -0.5 + 0.5 * Math.sin(t * 13);
        G.bow = keys(s, [0.9, -0.08], [1.15, 0.4], [1.8, 0.4], [2, -0.1]);
        G.ey = s > 1 && s < 1.9 ? -1.2 : G.ey;
        G.wrapL = G.wrapR = -0.3;
        G.y = s < 0.9 ? 0.14 * Math.abs(Math.sin(t * 7)) : 0.18 * Math.sin(cl((s - 2.4) / 0.5, 0, 1) * Math.PI);
        G.eye = 1.25;
        G.blink = s > 1.4 && s < 1.5 ? 1 : 0;
        if (s > 2.35 && s < 3) {
          F.yaw = G.yaw;
        }
      } else if (mode === 'leave') {
        // steps off, lies down on the air, and swings to the ground like a leaf
        const v = Math.hypot(c.vx, c.vy);
        if (v > 0.3) {
          const q = t * 3.4;
          G.rx = -1.15 + 0.2 * Math.sin(q * 2);
          G.rz = 0.55 * Math.sin(q);
          G.x = 0.34 * Math.sin(q);
          G.y = 0.35 + 0.1 * Math.cos(q * 2);
          G.bend = 0.5 * Math.cos(q);
          G.tl = -0.5 * Math.sin(q + 1);
          G.tr = 0.5 * Math.sin(q + 1);
          G.eye = 1.3;
          G.wave = 0.3;
        } else {
          G.bow = keys(t, [0, 0], [0.4, 0.5], [0.8, 0]);
          G.ey = -1;
          G.wrapL = G.wrapR = keys(t, [0.6, 0], [0.9, -0.9]);
        }
      } else if (mode === 'idle') {
        G.wrapL = 0.25 + 0.15 * Math.sin(t * 1.3);
        G.wrapR = 0.2;
        G.yaw = 0.2 * Math.sin(t * 0.7) + 0.35 * c.lookX;
        G.tr = t % 4 > 2.6 && t % 4 < 3.4 ? 0.9 * Math.abs(Math.sin(t * 11)) : 0.15;
        G.bow = 0.06 * Math.sin(t * 1.9) - 0.5 * Math.max(0, c.lookY);
        G.blink = b(2);
        G.sq = 0.1 * Math.sin(t * 1.9) - 0.25 * Math.max(0, c.lookY);
        G.eye = 1.1; // looking up for him: she bends right back
      } else if (mode === 'pedal') {
        // folds herself in half to be heavy
        const s = t % 1;
        G.bow = keys(s, [0, 0.25], [0.4, -0.35], [0.52, -0.4], [0.6, 1.35, 1], [1, 0.25]);
        G.y = keys(s, [0, 0], [0.2, 0], [0.45, 0.3], [0.52, 0.3], [0.6, 0, 1]);
        G.sq = keys(s, [0.1, 0], [0.22, 0.9], [0.4, -0.9], [0.6, 1.3, 1], [1, 0]);
        G.wrapL = G.wrapR = keys(s, [0.3, 0.1], [0.5, -0.7], [0.6, 0.8, 1], [1, 0.1]);
        G.blink = s > 0.56 && s < 0.75 ? 1 : 0;
        G.eye = 1.2;
        snap = 0.9;
        G.ey = -0.6;
      } else if (mode === 'cheer') {
        G.wave = 1.5;
        G.y = 0.2 * Math.abs(Math.sin(t * 6));
        G.tl = -0.9 + 0.7 * Math.sin(t * 12);
        G.tr = -0.9 - 0.7 * Math.sin(t * 12);
        G.wrapL = G.wrapR = -0.5;
        G.eye = 1.4;
        G.rz = 0.14 * Math.sin(t * 6);
        G.sq = Math.abs(Math.sin(t * 6)) < 0.25 ? 0.8 : -0.4;
        snap = 0.85;
        ph = t * 14;
      }
      toward(F, G, names, fresh && mode !== 'gift' && mode !== 'see' ? 0.45 : snap);
      F.blink = G.blink;
      const sq = 1 - 0.13 * F.sq,
        wd = 1 / Math.sqrt(sq),
        cz = Math.SQRT1_2,
        R0 = B.rest,
        open = fill >= 0.03,
        last = open ? count : B.plug,
        cR = F.tr * 1.7,
        cL = F.tl * 1.7,
        flap = Math.abs(cR) > 0.03 || Math.abs(cL) > 0.03,
        thick = 1 + 1.6 * (1 - fill),
        ease = 1 - (1 - fill) ** 2,
        ro = 0.155 * (1 - fill) ** 2,
        swell = fill * 0.4 * (1 - fill);
      for (let i = 0; i < last; i++) {
        const o = i * 3;
        let x = R0[o],
          y = R0[o + 1],
          z = R0[o + 2];
        if (i >= B.plug) {
          const j = i - B.plug,
            rr = B.r[j],
            k = rr > 1e-5 ? (ro * B.q[j] + rr * (fill + swell * Math.sin(B.a[j] + beat)) * ease) / rr : 0;
          x *= k;
          y = HY + (y - HY) * k;
          z *= thick;
        }
        if (flap && y > 0.55) {
          // top corners, along a slanting line
          let p = (x + y - 0.55) * cz,
            q = (x - y + 0.55) * cz;
          if (p > 0.395) {
            fold(p, z, 0.395, 0.06, cR);
            x = (V + q) * cz;
            y = 0.55 + (V - q) * cz;
            z = Z;
          }
          p = (y - 0.55 - x) * cz;
          q = (0.55 - y - x) * cz;
          if (p > 0.395) {
            fold(p, z, 0.395, 0.06, cL);
            x = -(V + q) * cz;
            y = 0.55 + (V - q) * cz;
            z = Z;
          }
        }
        fold(y, z, 0.42, 0.5, F.bow);
        y = V;
        fold(x, Z, 0.2, 0.11, F.wrapR);
        x = V;
        fold(-x, Z, 0.2, 0.13, F.wrapL);
        x = -V; // the whole of her bends at the middle; then the sides
        pos[o] = x * wd;
        pos[o + 1] = y * sq;
        pos[o + 2] =
          Z + F.bend * (x * x * 0.9 - 0.06) + F.wave * 0.055 * Math.sin(x * 8 - ph) * (0.35 + Math.max(0, y));
      }
      rowNormals(pos, nor, 0, B.K, N, true);
      rowNormals(pos, nor, B.plug - 3 * (N + 1), 3, N, false, -1);
      if (open) rowNormals(pos, nor, B.plug, B.PK, N, false);
      g.setDrawRange(0, open ? B.idx.length : B.from);
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      follow(limbs, A, 0.8);
      mesh.position.set(F.x, F.y, F.z);
      mesh.rotation.set(F.rx, F.yaw, F.rz);
      const e = F.eye,
        ey = 0.785 + 0.03 * F.ey,
        ex = 0.038 * F.ex;
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1,
          x = ex + s * 0.082,
          d = 0.006 * s * F.sad,
          q = MK[i];
        if (F.blink) {
          const p = q.shut.p;
          p[0] = x - 0.032;
          p[1] = ey;
          p[2] = x;
          p[3] = ey - 0.008;
          p[4] = x + 0.032;
          p[5] = ey;
          L[i] = q.shut;
        } else {
          const p = q.open.p;
          p[0] = x - d;
          p[1] = ey + 0.013 * e;
          p[2] = x + d;
          p[3] = ey - 0.011 * e;
          q.open.w[0] = 0.021 * e;
          q.open.w[1] = 0.0225 * e;
          L[i] = q.open;
        }
        marks.g[i].set(x - 0.004, ey + 0.006, 0.0105 * e, F.blink ? 0 : 0.85);
      }
      marks.set(L);
      marks.light.value.setRGB(1.5 * c.light, 1.25 * c.light, 0.95 * c.light);
    },
  };
}
