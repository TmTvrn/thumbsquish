/** The land of the chase, after E2a: a warm red flat with salt pools, banded lumps with pale trodden tops, and far off the towers of piled-up plates. What he must jump is pale and simple; everything else is soft or far.
 * What may be stood on is in level.ts. */
// @ts-nocheck
import {
  BufferAttribute,
  CircleGeometry,
  InstancedMesh,
  Matrix4,
  MeshPhysicalNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import { drifters, moss, sprouts } from '../../life';
import { contact } from '../../materials/contact';
import { facing, rgb } from '../../materials/living';
import { boulder, dice, fbm, join, noise, slab, spots } from '../../sculpt';
import { AT, clays } from '../canyon/clay';
import { settle, skin, stone, tone } from '../canyon/shapes';
import { cut } from '../feet/land';
import { hollow, ledge } from '../rope/land';
import { mix, positionWorld, pow, float } from 'three/tsl';
import { softNoise } from '../../materials/noise';
import * as level from './level';
const { PI, abs, exp, hypot, max, min, sin, cos } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const { ROCKS, STUMPS, CRACK } = level;

export const near = () =>
  clays(
    [
      { to: 0.085, layer: 'ochre', tint: '#e2ab7c', size: 2.3, rough: 0.8 },
      { to: 0.6, layer: 'ochre', tint: '#c07434', size: 2.3, rough: 0.78 },
      { to: 1.7, layer: 'brick', tint: '#a04a36', size: 2.3, rough: 0.84 },
      { to: 2.5, layer: 'ochre', tint: '#b8692e', size: 2.3, rough: 0.8 },
      { to: 4.4, layer: 'oxblood', tint: '#843a34', size: 2.3, rough: 0.88 },
      { to: 19, layer: 'brick', tint: '#8a4032', size: 2.3, rough: 0.88 },
      { to: AT.rock + 0.75, layer: 'brick', tint: '#a4482f', size: 2.3, rough: 0.84 },
      { to: AT.rock + 1.35, layer: 'ochre', tint: '#cb7a30', size: 2.3, rough: 0.78 },
      { to: AT.rock + 2.3, layer: 'oxblood', tint: '#8c3a34', size: 2.3, rough: 0.85 },
      { to: AT.rock + 2.9, layer: 'ochre', tint: '#c06f2c', size: 2.3, rough: 0.8 },
      { to: AT.rock + 19, layer: 'oxblood', tint: '#84363a', size: 2.3, rough: 0.86 },
    ],
    { pits: 1, seam: 0.7, top: '#d89a6a', under: contact },
  );
export const far = () =>
  clays(
    [
      { to: AT.hill + 1, layer: 'ochre', tint: '#cf8a5c', size: 7, rough: 0.7 },
      { to: AT.hill + 2, layer: 'brick', tint: '#b45a3c', size: 7, rough: 0.7 },
      { to: AT.hill + 19, layer: 'ochre', tint: '#c98a4e', size: 7, rough: 0.8 },
      { to: AT.peak + 40, layer: 'ochre', tint: '#c98650', size: 9, rough: 0.85 },
    ],
    { far: true, seam: 0.6 },
  );
/** The way itself, clean and pale. It dips a little before the rock at its end, where that rock's own ploughed earth begins. */
export const ground = (shade) =>
  cut(
    ledge(
      [
        [-19, 0],
        [CRACK.u - 6.4, 0],
        [CRACK.u - 6.2, -0.07],
        [CRACK.u - 1, -0.07],
      ],
      -19,
      CRACK.u - 1,
      -3.4,
      4,
      shade,
      { cell: 0.18, front: 1.7, back: -4, heave: 0.03 },
    ),
    [-4, 8, 20, 32, 44, 56, 68, 80, 92],
  );

// ---- flats with water standing in them
/** [x, z, half width, half depth]: in front, one step down, and behind. */
const IN_FRONT = [
    [-6.5, 5.2, 3.4, 1.0],
    [8.5, 4.6, 4.4, 0.95],
    [24, 5.4, 3.2, 1.1],
    [36.5, 4.7, 4.6, 0.9],
    [50, 5.3, 3.2, 1.1],
    [63.5, 4.6, 4.6, 0.95],
    [78, 5.2, 3.8, 1.0],
    [91, 4.7, 4.2, 0.95],
  ],
  BEHIND = Array.from({ length: 16 }, (_, i) => [
    -14 + i * 8.1 + 3 * sin(i * 2.7),
    -8.5 - (i % 4) * 5.2 - 1.6 * sin(i * 5.1),
    3.4 + (i % 3) * 1.6,
    0.8 + (i % 4) * 0.55,
  ]);
const FRONT_Y = -1.32,
  BACK_Y = -0.3;
/** Midground banded humps [x, z, half-width, height]: shared by plain() (for rooted apron + contact AO) and humps(). */
const HUMPS = Array.from({ length: 14 }, (_, i) => [
  -15 + i * 8.9 + 2 * sin(i * 4.1),
  -7.6 - (i % 3) * 3.6,
  2.4 + (i % 3) * 0.7,
  1.1 + 0.7 * abs(sin(i * 2.3)) + (i % 3) * 0.35,
]);
const humpDist = (x, z) => min(...HUMPS.map(([hx, hz, ha]) => hypot((x - hx) / (ha * 1.12), (z - hz) / 1.85)));
const shore = (p, x, z) =>
  hypot((x - p[0]) / p[2], (z - p[1]) / p[3]) +
  0.13 * noise(x * 0.8, z * 1.1, p[0]) +
  0.05 * noise(x * 2.6, z * 2.6, 4);
const field = (x0, x1, z0, z1, nx, nz, high, shade = () => 1) => {
  const g = new PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  g.rotateX(-PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const P = g.attributes.position,
    B = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const [y, b] = high(P.getX(i), P.getZ(i));
    P.setY(i, y);
    B[i] = b;
  }
  g.deleteAttribute('uv');
  g.setAttribute('band', new BufferAttribute(B, 1));
  g.computeVertexNormals();
  return tone(g, (x, y, z, ny, b) => (0.82 + 0.3 * fbm(x * 0.5, z * 0.6, 9)) * (0.6 + 0.4 * ny) * shade(x, z));
};
/** One step down in front of the way: low folds of banded clay round the pools. */
export const front = () =>
  cut(
    field(-22, 106, 1.5, 11, 620, 48, (x, z) => {
      const d = min(...IN_FRONT.map((p) => shore(p, x, z))),
        rim = exp(-(((d - 1.16) / 0.16) ** 2)),
        fold = 0.16 * fbm(x * 0.45, z * 0.9, 3) + 0.07 * sin(z * 2.4 + 1.6 * noise(x * 0.25, z * 0.2, 6)),
        y =
          FRONT_Y +
          0.14 +
          fold * smooth(1, 1.6, d) +
          0.13 * rim -
          0.42 * smooth(1.05, 0.7, d) +
          0.5 * smooth(2.5, 1.5, z) -
          0.09 * max(0, z - 6);
      // the clays lie in bands that run along the pools
      return [y, AT.rock + max(0.1, 0.75 + 1.05 * min(2.6, max(0, d - 0.95)) + 0.35 * noise(x * 0.5, z, 2))];
    }),
    [-4, 8, 20, 32, 44, 56, 68, 80, 92],
  );
/** The flat goes on behind, to where the haze takes it. */
export const plain = () =>
  field(
    -70,
    170,
    -95,
    -3.6,
    160,
    60,
    (x, z) => {
      const d = min(...BEHIND.map((p) => shore(p, x, z))),
        dh = humpDist(x, z);
      return [
        BACK_Y +
          0.1 +
          0.16 * exp(-(((d - 1.15) / 0.2) ** 2)) -
          0.4 * smooth(1.05, 0.75, d) +
          0.16 * smooth(1.32, 0.75, dh) +
          (0.2 * noise(x * 0.16, z * 0.2, 2) + 0.12 * fbm(x * 0.6, z * 0.7, 4)) * smooth(1, 1.8, d),
        AT.hill + 0.5 + 1.1 * smooth(1.6, 3, d) * (0.5 + 0.5 * noise(x * 0.2, z * 0.3, 5)),
      ];
    },
    (x, z) => 1 - 0.38 * smooth(1.26, 0.85, humpDist(x, z)),
  );
/** The amber cap by day: deep and warm all through, and not so glossy that the sky hides its colour. */
export function honey() {
  const m = new MeshPhysicalNodeMaterial(),
    f = facing();
  m.colorNode = mix(rgb('#8c3004'), rgb('#cc620a'), f);
  m.roughness = 0.42;
  m.clearcoat = 0.3;
  m.clearcoatRoughness = 0.15;
  m.emissiveNode = mix(rgb('#ff6008'), rgb('#ff9424'), pow(f, 2)).mul(0.42);
  return m;
}
/** Still water with the sky in it: teal straight ahead, gold towards the light. */
export function water() {
  const m = new MeshPhysicalNodeMaterial(),
    edge = pow(float(1).sub(facing()), 2),
    n = softNoise(positionWorld.mul(0.7));
  m.colorNode = mix(rgb('#7a3f2a'), rgb('#59493c'), n);
  m.roughness = 0.08;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.03;
  m.emissiveNode = mix(rgb('#e0a060'), rgb('#7fd0bc'), edge.add(n.mul(0.25)).clamp(0, 1)).mul(0.6);
  return m;
}
export const pools = (back) =>
  join(
    (back ? BEHIND : IN_FRONT).map(([x, z, a, b]) => {
      const g = new CircleGeometry(1.2, 28);
      g.rotateX(-PI / 2);
      g.scale(a, 1, b);
      g.translate(x, back ? BACK_Y : FRONT_Y, z);
      g.deleteAttribute('uv');
      return g;
    }),
  );
/** Salt, grown round the edges of the water and crumbled lightly along the front lip of the walkable crust. */
export function salt(material) {
  const d = dice(8),
    list = [];
  for (const [k, group] of [IN_FRONT, BEHIND].entries())
    for (const p of group)
      for (let i = 0; i < (k ? 34 : 110); i++) {
        const a = d() * 2 * PI,
          r = 1.05 + 0.2 * d() ** 2,
          x = p[0] + cos(a) * p[2] * r,
          z = p[1] + sin(a) * p[3] * r;
        if (noise(a * 2.2, p[0], 1) < -0.25) continue;
        list.push([x, (k ? BACK_Y : FRONT_Y) + 0.16, z, (k ? 0.07 : 0.035) + (k ? 0.12 : 0.075) * d() ** 2]);
      }
  // scattered salt crumbs feathering the front lip where the pale walkable crust meets the red clay below
  for (let i = 0; i < 140; i++) {
    const x = -15 + d() * (CRACK.u + 11),
      z = 1.46 + 0.26 * d(),
      r = 0.02 + 0.042 * d() ** 2;
    if (noise(x * 0.7, z * 2, 13) < -0.15) continue;
    list.push([x, 0.015 - 0.04 * smooth(1.56, 1.72, z), z, r]);
  }
  const g = tone(stone(1, 5, 4), () => 1),
    m = new InstancedMesh(g, material, list.length),
    M = new Matrix4(),
    Q = new Quaternion();
  list.forEach(([x, y, z, r], i) => {
    Q.setFromAxisAngle(new Vector3(d(), d(), d()).normalize(), 6 * d());
    m.setMatrixAt(i, M.compose(new Vector3(x, y, z), Q, new Vector3(r, r * (0.8 + d()), r)));
  });
  m.frustumCulled = false;
  m.receiveShadow = true;
  return m;
}

// ---- what he is safe on, and what he jumps
/** A lump of the banded rock with a pale trodden top. o.off: drawn from x = 0, for one that can be broken. */
export function lump(r, seed, off = false) {
  const x0 = off ? 0 : r.u0,
    x1 = x0 + r.u1 - r.u0,
    t = r.top,
    c = min(0.45, (x1 - x0) * 0.3),
    tall = t > 1.2;
  const g = slab({
    edge: [
      [x0 - 0.12, -0.35],
      [x0 - 0.05, 0.12],
      [x0 + 0.03, t * 0.55],
      [x0, t - 0.32],
      [x0 + c * 0.25, t - 0.05],
      [x0 + c, t],
      [x1 - c, t],
      [x1 - c * 0.25, t - 0.05],
      [x1, t - 0.32],
      [x1 - 0.03, t * 0.55],
      [x1 + 0.05, 0.12],
      [x1 + 0.12, -0.35],
    ],
    front: 1.0,
    back: tall ? -1.5 : -1.1,
    round: 0.48,
    cell: 0.1,
    heave: 0.13,
    wave: 1.3,
    dents: 0.07,
    dent: 0.7,
    seed,
    band: (x, y) => {
      const d = max(0, t - y),
        sweep = 0.34 + 0.16 * sin((x - x0) * 0.9 + seed) + 0.08 * noise(x, seed);
      // the pale rim, then the clays sweeping down to one side
      return d < 0.13
        ? d * 0.6
        : 0.09 + (d - 0.13) * (1.25 + 0.4 * sin(x * 0.7 + seed)) + max(0, sweep) * smooth(0.13, 0.5, d);
    },
    carve: (x, y, z, b) => -0.04 * smooth(0.58, 0.68, b) - 0.04 * smooth(1.68, 1.76, b),
  });
  settle(g, [
    [x0, t],
    [x1, t],
  ]);
  return tone(g, (x, y, z, ny) => (ny > 0.5 ? 1.08 : 0.72 + 0.28 * smooth(-0.1, 0.7, y)));
}
export const lumps = () => ROCKS.filter((r) => !STUMPS.includes(r)).map((r, i) => lump(r, i + 3));
/** One piece of a broken one. */
export const crumb = (seed) =>
  tone(
    (() => {
      const g = boulder([0.42, 0.3, 0.4], { seed, rough: 0.25, detail: 12 }),
        P = g.attributes.position,
        B = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) B[i] = AT.rock + 0.3 + max(0, P.getY(i) + 0.3) * 1.8;
      g.setAttribute('band', new BufferAttribute(B, 1));
      return g;
    })(),
    () => 1,
  );
/** The hole he comes out of. */
export const hole = () =>
  hollow(
    [
      [-12.6, -0.4],
      [-12.2, 2.6],
      [-10.4, 4.5],
      [-8, 4.6],
      [-6.1, 3.3],
      [-5.45, 1.3],
      [-5.4, -0.4],
    ],
    [
      [-8.35, -0.3],
      [-8.4, 1.2],
      [-7.5, 2.1],
      [-6.55, 1.7],
      [-6.3, 0.8],
      [-6.35, -0.3],
    ],
    [-7.4, 0.9, 1.0],
    -0.95,
    -2.9,
    9,
  );

// ---- far off
/** A tower of piled-up plates: a thick foot, a waist, wide ones on top. One unit is one unit; it stands on y 0. */
export function tower(seed, high, n) {
  const d = dice(seed),
    plates = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1),
        wide = high * (0.13 + 0.13 * (1 - t) ** 3 + 0.27 * smooth(0.62, 0.86, t) * (1 - 0.75 * smooth(0.88, 1, t)));
      return {
        r: wide * (0.7 + 0.6 * d()),
        x: high * 0.05 * (d() - 0.5) * 2,
        z: high * 0.03 * (d() - 0.5),
        h: 0.5 + 1.0 * d(),
        tilt: 0.22 * (d() - 0.5),
      };
    }),
    sum = plates.reduce((s, p) => s + p.h, 0);
  let y = 0;
  for (const p of plates) {
    p.h *= high / sum;
    p.y = y;
    y += p.h;
  }
  const N = 4;
  return tone(
    skin(
      24,
      n * N,
      (u, t) => {
        const k = min(n - 1, Math.floor(t * n - 1e-6)),
          p = plates[max(0, k)],
          q = min(1, max(0, t * n - k)),
          a = u * 2 * PI,
          r =
            (t === 0 || t === 1 ? 0.02 : p.r * (0.7 + 0.3 * sin(PI * q) ** 0.45)) *
            (1 + 0.09 * noise(cos(a) * 1.4, sin(a) * 1.4, k * 3 + seed));
        return [p.x + cos(a) * r, p.y + q * p.h + p.tilt * cos(a) * r, p.z + sin(a) * r, AT.peak + 1];
      },
      { shut: true },
    ),
    (x, Y, z, ny) => {
      const k = max(
          0,
          plates.findIndex((p) => Y < p.y + p.h),
        ),
        w = [
          [1.2, 1.0, 0.72],
          [0.98, 0.58, 0.44],
          [1.1, 0.8, 0.56],
        ][(k * 7 + seed) % 3];
      return w.map((v) => v * (0.72 + 0.28 * ny));
    },
  );
}
/** Which tower, x, z, how big, turned how far. Fewer than one thinks: they stand well apart, so that each goes by on its own. */
export const TOWERS = [
  [0, -21, -34, 1.05, 0.3],
  [1, -6.5, -27, 0.95, 2],
  [2, 9, -44, 1.15, 1],
  [0, 21, -31, 0.8, 4],
  [1, 34, -48, 1.3, 5],
  [2, 41, -28, 0.85, 3],
  [0, 57, -39, 1.15, 1.4],
  [1, 69, -30, 0.9, 0.4],
  [2, 83, -46, 1.2, 2.2],
  [0, 95, -33, 0.9, 5.2],
  [1, 108, -44, 1.2, 3.1],
  [2, -34, -50, 1.2, 0.9],
  [0, 3, -74, 1.0, 2.5],
  [2, 26, -80, 1.2, 0.2],
  [1, 48, -78, 0.9, 1.8],
  [0, 75, -82, 1.25, 4.4],
  [2, 101, -76, 1.0, 5.6],
  [1, 128, -72, 1.2, 1.1],
];
/** Low banded humps between the way and the towers, with flared skirts rooted into the salt plain. */
export const humps = () =>
  HUMPS.map(([x, z, a, h], i) => {
    const g = boulder([a, h, 1.5], { seed: i + 20, rough: 0.1, scale: 0.8, detail: 22 }),
      P = g.attributes.position,
      B = new Float32Array(P.count);
    for (let k = 0; k < P.count; k++) {
      const X = P.getX(k),
        Y = P.getY(k),
        Z = P.getZ(k),
        // flare the lower half outward into a rooted clay skirt so the mound never undercuts above the plain
        skirt = smooth(h * 0.25, -h * 0.35, Y);
      P.setXYZ(k, X * (1 + 0.18 * skirt), Y - 0.18 * skirt, Z * (1 + 0.2 * skirt));
      const top = h * 0.86 - Y;
      B[k] = AT.rock + max(0.05, top * 1.5 + 0.3 * sin(X * 1.1 + i) + 0.4);
    }
    g.setAttribute('band', new BufferAttribute(B, 1));
    g.computeVertexNormals();
    g.translate(x, -0.42, z);
    return tone(g, (X, y, Z, ny) => (0.72 + 0.28 * ny) * (0.46 + 0.54 * smooth(-0.38, 0.36, y)));
  });
const PLANTS = (() => {
  const d = dice(77),
    list = [];
  // behind the way, in clumps
  for (let i = 0; i < 26; i++) {
    const x = -13 + i * 4.3 + d() * 1.6;
    if (x > CRACK.u - 7) break;
    if (ROCKS.some((r) => x > r.u0 - 0.9 && x < r.u1 + 0.9)) continue;
    for (let k = 0; k < 1 + (i % 3); k++)
      list.push({ x: x + 0.7 * k * (d() - 0.3), y: 0, z: -2.2 - 1.2 * d(), h: 0.4 + 0.75 * d(), seed: i + k });
  }
  // in front of it, low, near the lens: they frame, they never cover him
  for (let i = 0; i < 15; i++)
    list.push({
      x: -12 + i * 7.6 + 2 * d(),
      y: -1.35 - 0.2 * d(),
      z: 6.6 + 1.2 * d(),
      h: 0.75 + 0.5 * d(),
      seed: i + 3,
    });
  return list;
})();
export const SHADE = PLANTS.filter((g) => g.z < 0).map((g) => [g.x, g.z, 0.2 + 0.12 * g.h]);
export function pebbles() {
  const d = dice(51),
    out = [];
  for (let i = 0; i < 420; i++) {
    const x = -14 + d() * (CRACK.u + 6),
      back = i % 3 === 0,
      z = back ? -1.6 - 1.8 * d() : 0.7 + 0.9 * d(),
      r = back ? 0.03 + 0.13 * d() ** 3 : 0.012 + 0.04 * d() ** 3;
    if (ROCKS.some((q) => x > q.u0 - 0.2 && x < q.u1 + 0.2)) continue;
    const g = stone(r, i, r > 0.06 ? 8 : 5),
      c = [
        [1.5, 0.95, 0.72],
        [1.0, 0.56, 0.45],
        [1.5, 1.3, 1.1],
      ][i % 3];
    g.translate(x, r * 0.35, z);
    out.push(tone(g, (X, Y) => c.map((v) => v * (0.55 + 0.45 * min(1, max(0, (Y + r * 0.3) / r))))));
  }
  return join(out);
}
export function life(tops, humpsG, holeG) {
  const old = [
      ...spots(tops, 700, (s) => s.n.y > 0.7 && s.p.z < -0.85 && noise(s.p.x * 1.2, s.p.z, 3) > -0.1, 3),
      ...spots(humpsG, 1500, (s) => s.n.y > 0.7 && noise(s.p.x * 0.7, s.p.z * 0.7, 5) > 0.1, 4),
      ...spots(holeG, 300, (s) => s.n.y > 0.55 && s.p.y > 2.6 && noise(s.p.x * 1.2, s.p.z * 1.2, 4) > -0.15, 8),
    ],
    green = moss(old, { size: [0.1, 0.22], seed: 1 });
  green.root.traverse((q) => {
    q.castShadow = false;
  });
  return [
    sprouts(PLANTS, 'berry', { ball: ['#d4604c', '#cc5a50', '#de7a60'], stalk: '#a07a3c', detail: 12 }),
    green,
    drifters(
      [
        { x: 1, y: 4.4, z: -3.6, s: 1 },
        { x: 25, y: 3.6, z: -3.6, s: 0.9 },
        { x: 47, y: 4.2, z: -3, s: 0.9 },
        { x: 72, y: 3.8, z: -3.4, s: 1 },
      ],
      'seed',
    ),
  ];
}
/** The overhanging perch after the second rock, and the long smooth slide over the bare stretch. Each lies on a waist of the same clay, set back, so that the big one is seen running through underneath. */
export function overhead() {
  const { BREATH, CHUTE } = level,
    m = (BREATH.u0 + BREATH.u1) / 2,
    shelf = (path, thick, seed) => {
      const a = path[0],
        b = path[path.length - 1],
        top = (x) => {
          let i = 0;
          while (i < path.length - 2 && x > path[i + 1][0]) i++;
          const [p, q] = [path[i], path[i + 1]];
          return p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
        },
        g = slab({
          edge: [
            [a[0], a[1] - thick * 0.45],
            [a[0] + 0.06, a[1] - 0.04],
            [a[0] + 0.24, top(a[0] + 0.24)],
            ...path.slice(1, -1),
            [b[0] - 0.24, top(b[0] - 0.24)],
            [b[0] - 0.06, b[1] - 0.04],
            [b[0], b[1] - thick * 0.45],
            [b[0] - 0.4, b[1] - thick],
            ...path
              .slice(1, -1)
              .reverse()
              .map(([x, y]) => [x, y - thick]),
            [a[0] + 0.4, a[1] - thick],
          ],
          front: 0.95,
          back: -1.1,
          round: 0.26,
          cell: 0.1,
          heave: 0.05,
          wave: 1.5,
          dents: 0.04,
          dent: 0.6,
          seed,
          band: (x, y) => {
            const d = max(0, top(x) - y);
            return d < 0.13 ? d * 0.6 : 0.09 + (d - 0.13) * 3.2;
          },
        });
      settle(g, path);
      return tone(g, (x, y, z, ny) => (ny > 0.5 ? 1.08 : ny < -0.4 ? 0.55 : 0.85));
    },
    waist = (x, y, r, seed) => {
      const g = skin(
        22,
        16,
        (u, t) => {
          const a = u * 2 * PI,
            k = r * (1 + 0.7 * (2 * t - 1) ** 2) * (1 + 0.1 * noise(cos(a) * 1.5, sin(a) * 1.5 + t * 2, seed));
          return [x + cos(a) * k, -0.3 + t * (y + 0.3), -1.45 + sin(a) * k * 0.8, AT.rock + 0.3 + (1 - t) * y * 1.4];
        },
        { shut: true, flip: true },
      );
      return tone(g, (X, Y) => 0.6 + 0.25 * smooth(y, 0, Y));
    };
  return [
    shelf(
      [
        [BREATH.u0, BREATH.y],
        [BREATH.u1, BREATH.y],
      ],
      0.5,
      21,
    ),
    waist(m, BREATH.y - 0.3, 0.42, 3),
    shelf(CHUTE, 0.42, 22),
    waist(34.8, 2.45, 0.42, 5),
    waist(48.2, 1.3, 0.4, 7),
  ];
}
/** A thin poured salt-glaze coat over the rolling chute so it reads at a run as slick and fast, matching the salt pools below. */
export function chuteGlaze() {
  const path = level.CHUTE,
    x0 = path[0][0] + 0.14,
    x1 = path[path.length - 1][0] - 0.14,
    top = (x) => {
      let i = 0;
      while (i < path.length - 2 && x > path[i + 1][0]) i++;
      const [p, q] = [path[i], path[i + 1]];
      return p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
    };
  return skin(
    48,
    10,
    (u, v) => {
      const x = x0 + (x1 - x0) * u,
        // softly scalloped poured glaze width along the slide
        halfZ = 0.74 + 0.08 * noise(x * 0.9, 5) - 0.1 * (1 - sin(u * PI) ** 0.35),
        z = -0.05 + (v * 2 - 1) * halfZ,
        edge = Math.abs(v * 2 - 1),
        curl = edge > 0.78 ? -0.075 * ((edge - 0.78) / 0.22) ** 2 : 0,
        endDip = u < 0.03 ? -0.05 * ((0.03 - u) / 0.03) ** 2 : u > 0.97 ? -0.05 * ((u - 0.97) / 0.03) ** 2 : 0,
        y = top(x) + 0.035 + 0.012 * sin(u * PI * 7) * (1 - edge) + curl + endDip;
      return [x, y, z, 0];
    },
    { flip: true },
  );
}
export function glaze() {
  const m = new MeshPhysicalNodeMaterial(),
    edge = pow(float(1).sub(facing()), 2.4),
    ripple = softNoise(positionWorld.mul(0.9));
  m.colorNode = mix(rgb('#d8e2dc'), rgb('#f4ede0'), ripple.mul(0.5).add(0.5));
  m.roughness = 0.08;
  m.metalness = 0;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.05;
  m.emissiveNode = rgb('#b8dcd0').mul(edge).mul(0.32).add(rgb('#ffe2b4').mul(0.06));
  m.transparent = true;
  m.opacityNode = float(0.68).add(edge.mul(0.26));
  return m;
}

