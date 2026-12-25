/** What hangs, grows and lies about in there: dripping stalactites, roots, stalagmites, the rope, the stone, plants in the daylight, soft shapes near the lens. */
// @ts-nocheck
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { dice, fbm, join, boulder, noise, rope, strand, v3 } from '../../sculpt';
import { LAYERS, MEAN } from '../../materials/textures';
import { matter, tri } from '../../materials/matter';
import { sprouts } from '../../life';
import { at, roofLine } from './draw';
import { floors } from './level';
import { SOURCE, U, coolOn, sunOn } from './light';
import { bumpy } from '../../materials/fine-relief';
const {
  clamp,
  dot,
  exp,
  float,
  length,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  smoothstep,
  uv,
  vec2,
  vec3,
  vec4,
} = TSL as any;
const lin = (h) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};
/** One damp clay for the small things, lit by the sun past the eye as well. */
export function damp1(layer, tint, o = {}) {
  const m = new MeshPhysicalNodeMaterial(),
    size = o.size ?? 1.2,
    t = (
      o.by === 'uv'
        ? TSL.vec4(0)
        : tri(
            (o.local ? positionLocal : positionWorld).div(size),
            o.local ? TSL.normalLocal : normalWorld,
            float(LAYERS.indexOf(layer)),
          )
    ).toVar(),
    M = MEAN[layer].map((v) => v ** 2.2 + 0.02),
    c = lin(tint)
      .mul(mix(vec3(1), t.rgb.add(0.02).div(vec3(...M)), 0.8))
      .mul(mix(float(0.6), float(1.1), smoothstep(0.15, 0.6, t.a)))
      .toVar(),
    N = bumpy(
      (o.local ? positionLocal : positionWorld).div(size),
      o.local ? TSL.normalLocal : normalWorld,
      float(LAYERS.indexOf(layer)),
      0.03 * (o.bump ?? 1),
      o.local ? positionLocal : positionWorld,
    ).toVar();
  m.colorNode = c;
  m.normalNode = N;
  m.clearcoatNormalNode = N;
  m.roughness = o.rough ?? 0.5;
  m.clearcoat = o.wet ?? 0.5;
  m.clearcoatRoughness = 0.2;
  m.emissiveNode = sunOn(c, N, 0.6).add(coolOn(c, N));
  return m;
}
/** A stalactite: hangs from y = 0 down to -h, lumpy rings, a flared root. */
const spike = (h, r, seed, crag = 0.9) => {
  const s = seed * 3.3,
    m = 14,
    n = 18,
    P = [],
    B = [],
    I = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      y = 0.4 * (1 - Math.min(1, t * 5)) - (h * Math.max(0, t - 0.2)) / 0.8,
      R =
        r *
        (0.2 + 0.85 * (1 - Math.max(0, (t - 0.2) / 0.8)) ** 1.15 + 0.22 * Math.exp(-Math.max(0, t - 0.2) * 9)) *
        (t === 1 ? 0.01 : t > 0.93 ? 0.75 : 1),
      bx = 0.1 * h * noise(t * 1.6 + s, 1) * t;
    for (let k = 0; k <= m; k++) {
      const a = ((k % m) / m) * Math.PI * 2,
        c = Math.cos(a),
        q = Math.sin(a),
        d = R * (1 + crag * fbm(c * 2 + s, q * 2, (y / r) * 0.9, 3) + 0.14 * noise(s, 2, (y / r) * 1.7));
      P.push(bx + c * d, y, q * d);
      B.push(k / m, t);
    }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < m; k++) {
      const a = i * (m + 1) + k,
        b = a + m + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(B), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
};
export function small(root: Group) {
  const add = (g, m, o = {}) => {
      const q = Object.assign(new Mesh(g, m), { castShadow: true, receiveShadow: true, frustumCulled: false, ...o });
      root.add(q);
      return q;
    },
    d = dice(12),
    tips = [];
  const wayY = (x) => {
    let b = 9,
      y = 1.3;
    for (const p of roofLine) {
      const k = Math.abs(p[0] - x);
      if (k < b) {
        b = k;
        y = p[1];
      }
    }
    return y;
  };
  // ---- what hangs: [pixel x, z, length, thickness]
  const hang = [];
  const H = (px, z, h, r, y) => {
    const [x] = at(px, 0, z),
      Y = y ?? wayY(x);
    hang.push([spike(h, r * 1.05, hang.length + 1), [x, Y, z]]);
    tips.push([x + 0.1 * h * noise(1.6 + hang.length * 3.3, 1), Y - h, z, 0.026 + 0.05 * r]);
  };
  for (const [px, z, h, r] of [
    [482, -0.95, 0.4, 0.13],
    [508, -1.3, 0.16, 0.07],
    [543, -0.95, 0.42, 0.14],
    [580, -1.1, 0.14, 0.06],
    [622, -0.95, 0.3, 0.1],
    [668, -0.95, 0.38, 0.12],
    [700, -1.3, 0.16, 0.06],
    [770, -1.2, 0.13, 0.05],
    [905, -1.3, 0.16, 0.06],
    [1040, -1.2, 0.18, 0.07],
    [1282, -0.95, 0.42, 0.17],
    [1302, -1.05, 0.26, 0.1],
    [1345, -0.95, 0.5, 0.17],
    [1318, -0.9, 0.2, 0.08],
    [1420, -0.9, 0.12, 0.06],
    [1500, -0.9, 0.2, 0.09],
    [1585, -1.2, 0.24, 0.1],
  ])
    H(px, z, h, r);
  for (const [px, py, z, h, r] of [
    [1058, 132, 0.2, 0.3, 0.15],
    [1330, 146, 0.3, 0.32, 0.12],
    [1290, 146, 0.1, 0.1, 0.06],
    [1458, 122, 0.3, 0.3, 0.11],
    [1395, 136, 0, 0.12, 0.06],
    [1545, 100, 0, 0.14, 0.08],
    [1740, 45, 0.2, 0.36, 0.13],
    [1800, 30, 0.1, 0.22, 0.1],
    [1880, 12, 0.1, 0.4, 0.14],
    [690, 770, 0.2, 0.17, 0.09],
    [815, 768, 0.2, 0.17, 0.09],
    [885, 770, 0.2, 0.18, 0.1],
    [600, 780, 0, 0.1, 0.06],
    [980, 776, 0, 0.12, 0.06],
  ])
    H(px, z, h, r, at(px, py, z)[1] + 0.04);
  add(join(hang), damp1('ochre', '#80451f', { size: 0.7, bump: 1.4, rough: 0.4, wet: 0.8 }));
  // ---- roots, thin and forked
  const twig = [],
    root1 = (x, y, z, len, r, lean, n = 0) => {
      const pts = [],
        k = 6;
      let a = lean;
      for (let i = 0; i <= k; i++) {
        pts.push([x, y, z]);
        a += (d() - 0.5) * 0.75 - a * 0.16;
        x += Math.sin(a) * (len / k);
        y -= Math.cos(a) * (len / k);
        z += (d() - 0.5) * 0.05;
      }
      twig.push(
        strand(pts, (t) => r * (1 - 0.72 * t) * (1 + 0.3 * noise(t * 8 + x * 9, 1)), {
          sides: 6,
          step: 0.05,
          bark: 0.3,
        }),
      );
      if (n < 2)
        for (const i of n ? [3] : [2, 3, 4])
          if (d() < 0.85)
            root1(...pts[i], len * (0.38 + 0.25 * d()), r * 0.55, (d() < 0.5 ? -1 : 1) * (0.5 + 0.5 * d()), n + 1);
          else tips.push([...pts[k].slice(0, 2), pts[k][2], 0.026]);
      if (!n) tips.push([x, y - 0.01, z, 0.032]);
    };
  for (const [px, py, z, len, r, lean] of [
    [1066, 128, 0.35, 1.05, 0.055, -0.35],
    [1088, 128, 0.3, 0.72, 0.045, 0.3],
    [1100, 128, 0, 0.3, 0.03, 0.4],
    [1040, 140, 0, 0.34, 0.03, -0.2],
    [1592, 86, 0.35, 0.86, 0.055, -0.25],
    [1604, 84, 0.3, 0.7, 0.04, 0.4],
    [1650, 70, 0.35, 0.74, 0.05, 0.1],
    [1662, 68, 0.2, 0.5, 0.035, 0.5],
    [1500, 112, 0, 0.3, 0.03, 0.2],
    [1846, 18, 0.3, 0.8, 0.05, -0.1],
  ]) {
    const [x, y] = at(px, py, z);
    root1(x, y + 0.05, z, len, r, lean);
  }
  for (const [px, z, len] of [
    [395, -1.6, 0.6],
    [412, -1.7, 0.75],
    [428, -1.6, 0.5],
    [375, -1.7, 0.35],
    [1270, -1.2, 0.4],
    [1296, -0.9, 0.5],
    [1312, -1.1, 0.4],
    [1430, -1.3, 0.45],
    [820, -1.6, 0.3],
  ]) {
    const [x] = at(px, 0, z);
    root1(x, wayY(x) + 0.03, z, len, 0.026, (d() - 0.5) * 0.7, 1);
  }
  add(join(twig), damp1('wood', '#9c6638', { size: 0.6, rough: 0.55, wet: 0.4 }));
  // ---- little stalagmites in the lower tunnel
  const up = [];
  for (const [px, z, h, r] of [
    [636, -1.25, 0.2, 0.075],
    [663, -0.85, 0.36, 0.11],
    [690, -1.15, 0.5, 0.11],
    [720, -1.1, 0.17, 0.08],
    [978, -0.95, 0.36, 0.1],
    [1011, -0.85, 0.48, 0.11],
    [1031, -1.05, 0.62, 0.115],
    [1047, -1.2, 0.2, 0.08],
    [1085, -1.4, 0.26, 0.09],
    [560, -1.4, 0.22, 0.08],
  ]) {
    const [x] = at(px, 0, z),
      g = spike(h, r * 0.95, up.length + 40, 0.3).rotateX(Math.PI);
    {
      // nothing of them below the water: its front is clear at the top
      const p = g.attributes.position,
        foot = -2.37 - (floors.low(x) - 0.02);
      for (let i = 0; i < p.count; i++) p.setY(i, Math.max(foot, p.getY(i)));
    }
    up.push([g, [x, floors.low(x) - 0.02, z]]);
  }
  add(join(up), damp1('ochre', '#96552a', { size: 0.6, bump: 1.4, rough: 0.4, wet: 0.7 }));
  // ---- the rope, the stone
  {
    const [x] = at(1226, 0, 0),
      y = floors.up(x);
    add(
      rope(
        [
          [x - 0.05, y + 1.75, -0.02],
          [x - 0.02, y + 1.1, 0],
          [x + 0.03, y + 0.5, 0.01],
          [x - 0.02, y - 0.05, 0],
        ],
        0.115,
        { turns: 2.4 },
      ),
      matter({ layer: 'rope', tint: '#c98f50', by: 'uv', size: 0.5, bump: 1, rough: 0.75 }),
    );
  }
  {
    // the stone lies at the foot of the step down, out of the way on
    const g = boulder([0.4, 0.29, 0.32], { seed: 9, rough: 0.14, scale: 1.0, detail: 64 });
    g.rotateZ(-0.16);
    add(g, damp1('brick', '#7f6a56', { size: 1.3, local: true, bump: 0.7, rough: 0.5, wet: 0.35 })).position.set(
      3.9,
      floors.way(3.9) + 0.2,
      -1.5,
    );
  }
  // ---- the torn left side of the crack, seen before the eye comes
  add(
    join(
      [
        [-7.95, 1.6, -2.5, 0.5, 21],
        [-8.0, 0.8, -2.45, 0.38, 23],
        [-7.9, 0.02, -2.4, 0.4, 24],
      ].map(([x, y, z, r, seed]) => [
        boulder([r, r * 0.9, r * 0.7], { seed, rough: 0.4, scale: 1.8, detail: 24 }),
        [x, y, z],
      ]),
    ),
    damp1('oxblood', '#4a1c1c', { size: 1 }),
  );
  // ---- drops: they swell at the tips, let go and fall
  const bead = new SphereGeometry(1, 12, 9);
  {
    const p = bead.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0) {
        p.setXYZ(i, p.getX(i) * (1 - 0.62 * y), y * 1.9, p.getZ(i) * (1 - 0.62 * y));
      }
    }
    bead.computeVertexNormals();
  }
  const wm = new MeshPhysicalNodeMaterial(),
    V = normalize(positionView.negate()),
    f0 = clamp(dot(normalView, V), 0, 1);
  wm.colorNode = lin('#5a2c14');
  wm.roughness = 0.06;
  wm.clearcoat = 1;
  wm.clearcoatRoughness = 0.03;
  wm.emissiveNode = lin('#c06a34')
    .mul(
      smoothstep(-0.75, 0.1, normalView.y)
        .oneMinus()
        .mul(0.55)
        .add(pow(float(1).sub(f0), 2).mul(0.35)),
    )
    .add(vec3(1, 0.85, 0.7).mul(smoothstep(0.93, 0.96, dot(normalView, normalize(vec3(-0.35, 0.5, 0.8)))).mul(1.6)))
    .add(sunOn(lin('#ffcf9a'), normalView, 1).mul(0.3));
  const drops = new InstancedMesh(bead, wm, tips.length),
    X = new Matrix4();
  drops.frustumCulled = false;
  root.add(drops);
  const low = (x, y) => (y > 2.1 ? floors.up(x) : y > -1.3 ? floors.way(x) : floors.low(x));
  const phase = tips.map(() => d()),
    period = tips.map(() => 5 + 9 * d());
  let beat = -1;
  const drip = (t) => {
    tips.forEach(([x, y, z, r], i) => {
      const c = (t / period[i] + phase[i]) % 1,
        fall = (c - 0.93) * period[i],
        grow = c > 0.93 ? 1 : 0.62 + 0.38 * Math.min(1, c * 1.4);
      let yy = y - r * 0.55 * grow,
        s = r * grow,
        tall = 1;
      if (fall > 0 && phase[i] < 0.6) {
        const dy = 6 * fall * fall,
          g = low(x, y);
        yy -= dy;
        if (yy < g) s = 0;
        else tall = 1.25;
      }
      X.makeScale(s, s * tall, s).setPosition(x, yy, z);
      drops.setMatrixAt(i, X);
    });
    drops.instanceMatrix.needsUpdate = true;
  };
  drip(0);
  // ---- outside: the day, too bright to look at, and what grows in it
  {
    const m = new MeshBasicNodeMaterial();
    m.fog = false;
    const p = positionWorld,
      k = exp(length(p.xy.sub(vec2(SOURCE.x - 0.7, SOURCE.y + 0.4)).mul(vec2(0.5, 0.42))).negate());
    m.colorNode = mix(
      vec3(0.85, 0.36, 0.07),
      vec3(2.4, 1.0, 0.24),
      k
        .mul(1.5)
        .clamp(0, 1)
        .mul(smoothstep(0.1, 1.5, p.y).mul(0.75).add(0.25)),
    );
    const q = add(new PlaneGeometry(14, 12), m, { castShadow: false });
    q.position.set(-9.5, 1, -7.5);
  }
  const life = [
    sprouts(
      [
        { x: -6.02, y: -0.06, z: -1.75, h: 0.5, seed: 2, ball: 0.7 },
        { x: -5.62, y: -0.05, z: -1.55, h: 0.86, seed: 5, lean: 0.18, ball: 0.62, thick: 1.1 },
        { x: -5.22, y: -0.03, z: -1.75, h: 0.44, seed: 3, lean: 0.25, ball: 0.7 },
      ],
      'berry',
      { ball: ['#d4694c', '#c85a48', '#dc7a58'], stalk: '#a8963c' },
    ),
  ];
  {
    const done = new Set();
    life[0].root.traverse((q) => {
      const m = q.material;
      if (!m || done.has(m)) return;
      done.add(m);
      const back = pow(float(1).sub(normalView.z.max(0)), 2.2),
        side = smoothstep(-0.5, 0.7, normalView.x.negate().add(normalView.y.mul(0.6)));
      const own = m.emissiveNode,
        lightUp = U.sun
          .mul(vec3(1.6, 2.3, 2.6))
          .mul(back)
          .mul(side)
          .mul(U.open)
          .mul(3);
      m.emissiveNode = own ? own.add(lightUp) : lightUp;
    });
  } // the day behind them: bright rims
  {
    const make = (n, seed, place) => {
      const g = [],
        q = dice(seed);
      for (let i = 0; i < n; i++) {
        const [x, y, z, h] = place(q),
          k = 2 + Math.floor(q() * 3);
        for (let j = 0; j < k; j++) {
          const a = (q() - 0.5) * 1.7,
            l = h * (0.5 + 0.7 * q()),
            r = 0.028 + 0.09 * h * (0.4 + 0.4 * q()),
            tip = [x + Math.sin(a) * l * 0.7, y + l, z + (q() - 0.5) * 0.12];
          g.push(
            strand(
              [[x, y - 0.04, z], [x + Math.sin(a) * l * 0.2, y + l * 0.55, z], tip],
              (t) => r * (0.75 + 0.35 * noise(t * 7 + i, j)),
              { sides: 7, step: 0.07, bark: 0.5, seed: i + j },
            ).deleteAttribute('uv'),
          );
          g.push([
            boulder(r * (1.35 + 0.6 * q()), { seed: i * 5 + j, rough: 0.3, scale: 2, detail: 12 }).deleteAttribute(
              'band',
            ),
            tip,
          ]);
        }
      }
      return join(g);
    };
    add(
      make(20, 31, (q) => {
        const x = -6.75 + 1.75 * q();
        return [x, floors.way(x) - 0.01, -2.35 + 1.0 * q(), 0.1 + 0.18 * q()];
      }),
      damp1('ochre', '#a8923a', { size: 0.6, rough: 0.6, wet: 0.3 }),
    );
    const m = new MeshBasicNodeMaterial();
    m.fog = false;
    const lightUp = smoothstep(-0.6, 0.9, normalWorld.y),
      hi = smoothstep(-0.2, 1.7, positionWorld.y);
    m.colorNode = mix(vec3(0.42, 0.17, 0.03), vec3(1.25, 0.62, 0.1), lightUp).mul(hi.mul(1.1).add(0.55));
    add(
      make(34, 8, (q) => [-8.6 + 2.6 * q(), -0.5 + 0.35 * q(), -4.6 + 1.2 * q(), 0.22 + 0.5 * q()]),
      m,
      { castShadow: false },
    );
  } // outside, in full sun
  // ---- near the lens, soft
  const near = new Group();
  root.add(near);
  const front = (g, m) => {
    const q = new Mesh(g, m);
    q.receiveShadow = true;
    q.frustumCulled = false;
    near.add(q);
  };
  {
    const g = [],
      L = (px, py, z, r, seed) => {
        const [x, y] = at(px, py, z);
        g.push([boulder(r, { seed, rough: 0.16, scale: 1.1, detail: 36 }), [x, y, z]]);
      };
    L(110, 985, 8.6, [0.96, 0.55, 0.54], 3);
    L(330, 1010, 8.6, [0.73, 0.42, 0.46], 5);
    L(-60, 960, 8.6, [0.54, 0.69, 0.46], 7);
    front(join(g), damp1('brick', '#6e2a38', { size: 2, rough: 0.55 }));
    const g2 = [];
    g.length = 0;
    L(1330, 985, 8.6, [0.48, 0.45, 0.46], 11);
    g2.push(...g);
    front(join(g2), damp1('brick', '#6a4034', { size: 2, rough: 0.55 }));
    g.length = 0;
    L(1610, 1010, 8.6, [0.92, 0.48, 0.54], 13);
    L(1850, 990, 8.6, [0.77, 0.62, 0.54], 14);
    front(join(g), damp1('brick', '#7c2622', { size: 2, rough: 0.55 }));
  }
  const by = (px, py, z, h, seed) => {
    const [x, y] = at(px, py, z);
    return { x, y, z, h, seed };
  };
  life.push(
    sprouts([by(-6, 850, 8.3, 0.7, 5), by(75, 880, 8.3, 0.54, 2), by(150, 900, 8.3, 0.4, 3)], 'berry', {
      ball: ['#8a4468', '#c0743a', '#96486a'],
      stalk: '#a88a34',
    }),
    sprouts([by(1430, 965, 8.3, 0.5, 4), by(1590, 955, 8.3, 0.62, 7)], 'berry', {
      ball: ['#c8484c', '#e07c26', '#d0503c'],
      stalk: '#b8862e',
    }),
  );
  life.forEach((l, i) => (i ? near : root).add(l.root));
  // ---- what comes loose from the roof when something heavy steps down outside
  const N = 90,
    grit = new InstancedMesh(
      boulder(1, { seed: 3, rough: 0.5, detail: 6 }),
      damp1('ochre', '#a8622c', { size: 0.6 }),
      N,
    ),
    bits = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, v: 0, s: 0, on: false }));
  grit.frustumCulled = false;
  grit.visible = false;
  root.add(grit);
  let nextBit = 0,
    fell = 0;
  const shed = (n) => {
    for (let i = 0; i < n; i++) {
      const b = bits[nextBit++ % N],
        p = roofLine[Math.floor(d() * roofLine.length * 0.8)];
      Object.assign(b, {
        x: p[0] + 0.1 * d(),
        y: p[1] - 0.02,
        z: -1.3 + 1.7 * d(),
        v: -0.6 * d(),
        s: 0.008 + 0.026 * d() ** 3,
        on: true,
      });
    }
    grit.visible = true;
  };
  const crumble = (t) => {
    const dt = Math.min(0.15, t - fell);
    fell = t;
    if (!grit.visible) return;
    let any = false;
    bits.forEach((b, i) => {
      if (b.on) {
        b.v += (b.s < 0.014 ? 1.6 : 7) * dt;
        b.y -= b.v * dt;
        if (b.y < floors.way(b.x)) b.on = false;
        any = true;
      }
      const s = b.on ? b.s : 0;
      X.makeScale(s, s, s).setPosition(b.x, b.y, b.z);
      grit.setMatrixAt(i, X);
    });
    grit.instanceMatrix.needsUpdate = true;
    grit.visible = any;
  };
  return {
    near,
    shed,
    update(w, f) {
      if (f.beat !== beat) {
        beat = f.beat;
        drip(f.t);
        crumble(f.t);
      }
      for (const l of life) l.update(w, f);
    },
  };
}
