/** The plain the big ones march over: dry clay with their prints in it, the shelf, the rock at both ends, and what lies far off in the dust. After L9b. */
// @ts-nocheck
import { BufferAttribute, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { drifters, moss, sprouts } from '../../life';
import { boulder, dice, fbm, join, noise, spots, strand } from '../../sculpt';
import { AT, clays } from '../canyon/clay';
import { peak, stone, tone } from '../canyon/shapes';
import { hollow, ledge } from '../rope/land';
import { contact } from '../../materials/contact';
import * as level from './level';
const { abs, exp, hypot, max, min } = Math;
const { TOP, SHELF } = level;
const path = (id) => level.shell.ledges.find((l) => l.id === id).path;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const near = () =>
  clays(
    [
      { to: 0.085, layer: 'ochre', tint: '#c99470', size: 2.3, rough: 0.55 },
      { to: 0.6, layer: 'ochre', tint: '#95583a', size: 2.3, rough: 0.5 },
      { to: 1.7, layer: 'brick', tint: '#7f4338', size: 2.3, rough: 0.66 },
      { to: 2.9, layer: 'oxblood', tint: '#5f3334', size: 2.3, rough: 0.72 },
      { to: 4.4, layer: 'brick', tint: '#784238', size: 2.3, rough: 0.72 },
      { to: 19, layer: 'oxblood', tint: '#56292b', size: 2.3, rough: 0.72 },
      { to: AT.rock + 0.75, layer: 'brick', tint: '#93452f', size: 2.3, rough: 0.62 },
      { to: AT.rock + 1.35, layer: 'ochre', tint: '#b0662f', size: 2.3, rough: 0.55 },
      { to: AT.rock + 2.3, layer: 'brick', tint: '#873a29', size: 2.3, rough: 0.62 },
      { to: AT.rock + 2.9, layer: 'ochre', tint: '#a0592b', size: 2.3, rough: 0.6 },
      { to: AT.rock + 19, layer: 'oxblood', tint: '#743129', size: 2.3, rough: 0.66 },
    ],
    { pits: 1, seam: 0.7, top: '#b0785a', under: contact },
  );
export const far = () =>
  clays(
    [
      { to: AT.hill + 19, layer: 'ochre', tint: '#96604a', size: 7, rough: 0.8 },
      { to: AT.peak + 40, layer: 'brick', tint: '#8f4a38', size: 14, rough: 0.9 },
    ],
    { far: true, seam: 0.6 },
  );

/** Where they always tread, the ground is worn into a print: sunk, with a wall of pressed-out clay round it. */
const print = (x, z, y) => {
  let up = 0,
    dark = 1;
  for (const F of level.FEET) {
    const d = hypot((x - F.u) / (F.half * 1.02), (z - 0.05) / (F.half * 0.82)) + 0.04 * noise(x * 1.7, z * 1.7, F.u);
    if (d > 1.7) continue;
    up += 0.12 * exp(-(((d - 1.06) / 0.1) ** 2)) - 0.075 * smooth(1.02, 0.86, d);
    dark *= 1 - 0.3 * smooth(1.04, 0.9, d) + 0.16 * exp(-(((d - 1.1) / 0.09) ** 2));
  }
  if (y < 1) {
    // sunken clay bed with a pale pressed-out collar around the bladder bulb
    const B = level.BULB,
      bd = hypot((x - B.u) / (B.w * 0.62), z / 0.82) + 0.05 * noise(x * 2.1, z * 2.1, 7);
    if (bd < 1.8) {
      up += 0.13 * exp(-(((bd - 1.06) / 0.13) ** 2)) - 0.08 * smooth(0.98, 0.78, bd);
      dark *= 1 - 0.28 * smooth(1.0, 0.82, bd) + 0.18 * exp(-(((bd - 1.08) / 0.11) ** 2));
    }
    // subtle pressed clay fillet where the flat plain meets the sheer base of the high shelf
    const wall = SHELF - x;
    if (wall > -0.15 && wall < 0.65) {
      const k = smooth(0.65, 0.02, wall) * (0.75 + 0.25 * noise(x * 3, z * 2.4, 11));
      up += 0.11 * k;
      dark *= 1 - 0.14 * k;
    }
  }
  return [up, dark];
};
/** Cuts a long piece into shorter ones, so that what is out of sight is not drawn. */
export function cut(g, xs) {
  const I = g.index.array,
    P = g.attributes.position,
    parts = Array.from({ length: xs.length + 1 }, () => []);
  for (let i = 0; i < I.length; i += 3) {
    const x = P.getX(I[i]);
    let k = 0;
    while (k < xs.length && x > xs[k]) k++;
    parts[k].push(I[i], I[i + 1], I[i + 2]);
  }
  return parts.map((ix) => {
    const seen = new Map(),
      from = [],
      to = ix.map((i) => {
        if (!seen.has(i)) {
          seen.set(i, from.length);
          from.push(i);
        }
        return seen.get(i);
      }),
      q = g.clone();
    for (const [name, a] of Object.entries(g.attributes)) {
      const n = a.itemSize,
        out = new Float32Array(from.length * n);
      from.forEach((i, j) => {
        for (let c = 0; c < n; c++) out[j * n + c] = a.array[i * n + c];
      });
      q.setAttribute(name, new BufferAttribute(out, n));
    }
    q.setIndex(to);
    return q;
  });
}
function stamped(g) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    C = g.attributes.color;
  for (let i = 0; i < P.count; i++) {
    if (N.getY(i) < 0.6) continue;
    const [up, dark] = print(P.getX(i), P.getZ(i), P.getY(i));
    P.setY(i, P.getY(i) + up);
    C.setXYZ(i, C.getX(i) * dark, C.getY(i) * dark, C.getZ(i) * dark);
  }
  g.computeVertexNormals();
  return g;
}
export function ground(feet) {
  const flat = path('flat'),
    high = path('high');
  return [
    ...cut(stamped(ledge(flat, -19, SHELF + 0.15, -5.2, 2, feet, { cell: 0.125, back: -5 })), [4, 17]),
    stamped(ledge(high, SHELF, 60, -5, 5, feet, { cell: 0.14 })),
  ];
}
/** The plain goes on behind, to where the dust takes it. */
export function plain() {
  const g = new PlaneGeometry(190, 92, 150, 60);
  g.rotateX(-Math.PI / 2);
  g.translate(12, 0, -50);
  const P = g.attributes.position,
    B = new Float32Array(P.count).fill(AT.hill + 0.8);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      z = P.getZ(i);
    P.setY(i, -0.12 + 0.35 * noise(x * 0.12, z * 0.16, 2) * smooth(-5, -14, z) + 0.09 * fbm(x * 0.6, z * 0.6, 4));
  }
  g.deleteAttribute('uv');
  g.setAttribute('band', new BufferAttribute(B, 1));
  g.computeVertexNormals();
  return tone(g, (x, y, z) => 0.9 + 0.3 * fbm(x * 0.3, z * 0.4, 9));
}
export const mountain = () => {
  const g = join(peak(-50));
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.scale(0.8, 0.8, 0.8);
  g.translate(27, -5, -74);
  return g;
};
export function rocks() {
  const e = level.out.u - 17,
    t = TOP;
  return [
    hollow(
      [
        [-12.6, -0.4],
        [-12.4, 2.4],
        [-10.6, 4.3],
        [-8, 4.5],
        [-6.1, 3.2],
        [-5.4, 1.3],
        [-5.35, -0.4],
      ],
      [
        [-8.4, -0.3],
        [-8.4, 1.3],
        [-7.5, 2.15],
        [-6.65, 1.7],
        [-6.4, 0.8],
        [-6.5, -0.3],
      ],
      [-7.45, 0.9, 1.0],
      -0.95,
      -2.9,
      3,
    ),
    hollow(
      [
        [14.9 + e, -0.4 + t],
        [15.2 + e, 3 + t],
        [16.3 + e, 6.2 + t],
        [19 + e, 8.4 + t],
        [26 + e, 9 + t],
        [26 + e, -0.4 + t],
      ],
      [
        [16.1 + e, -0.3 + t],
        [16.15 + e, 1.7 + t],
        [16.8 + e, 3.4 + t],
        [17.5 + e, 2.2 + t],
        [17.8 + e, -0.3 + t],
      ],
      [16.95 + e, 1.3 + t, 1.2],
      -0.9,
      -3.6,
      6,
    ),
  ];
}
export const GROW = [
  { x: -4.6, y: 0, z: -1.8, h: 1.5, seed: 2 },
  { x: -1.6, y: 0, z: -2.0, h: 1.0, seed: 5 },
  { x: 5.7, y: 0.1, z: -2.1, h: 1.05, seed: 3 },
  { x: 11.4, y: 0, z: -2.3, h: 0.85, seed: 4 },
  { x: 25.2, y: 0, z: -2.3, h: 0.9, seed: 2 },
  { x: 37.2, y: TOP, z: -1.9, h: 1.2, seed: 5 },
  { x: 45.3, y: TOP, z: -2.0, h: 1.0, seed: 3 },
  { x: 12.6, y: -1.6, z: 6.4, h: 1.7, seed: 4 },
];
export const SHADE = [...GROW.filter((g) => g.z < 0).map((g) => [g.x, g.z, 0.3 + 0.1 * g.h])];
export function stones() {
  const d = dice(33),
    out = [],
    lay = (r, x, y, z, seed) => {
      const g = stone(r, seed, r > 0.14 ? 18 : r > 0.06 ? 9 : 5);
      g.translate(x, y, z);
      const c = [
        [1.3, 0.94, 0.8],
        [0.9, 0.62, 0.54],
        [1.12, 0.96, 0.9],
      ][seed % 3];
      out.push(tone(g, (X, Y) => c.map((v) => v * (0.5 + 0.5 * min(1, max(0, (Y - y + r * 0.6) / r))))));
    };
  for (let i = 0; i < 330; i++) {
    const x = -14 + d() * 62,
      up = x > SHELF ? TOP : 0;
    if (abs(x - SHELF) < 0.6) continue;
    // nothing loose lies in a print: it is kicked out to the edge of it
    const z = i % 3 ? 0.55 + 0.9 * d() : -1.5 - 2.6 * d(),
      r = i % 3 ? 0.015 + 0.05 * d() ** 3 : 0.03 + 0.16 * d() ** 3;
    if (level.FEET.some((F) => hypot((x - F.u) / F.half, z / (F.half * 0.8)) < 1.15)) continue;
    lay(r, x, up + r * 0.35, z, i);
  }
  for (let i = 0; i < 24; i++) lay(0.06 + 0.1 * d(), -10 + d() * 44, -0.6 - 1.6 * d(), 1.6, i); // sunk into the face
  // nestled clay clods ringing the bladder bed and grounding the sheer base of the high shelf
  for (const [r, x, y, z, s] of [
    [0.13, 32.58, 0.05, 0.78, 401],
    [0.09, 32.92, 0.04, 0.92, 402],
    [0.11, 34.12, 0.05, 0.86, 403],
    [0.08, 34.45, 0.04, 0.72, 404],
    [0.15, 32.75, 0.06, -0.92, 405],
    [0.12, 33.88, 0.05, -0.96, 406],
    [0.22, SHELF - 0.18, 0.12, -1.28, 407],
    [0.18, SHELF - 0.16, 0.1, -0.68, 408],
    [0.16, SHELF - 0.2, 0.08, 0.88, 409],
    [0.24, SHELF - 0.16, 0.13, 1.32, 410],
    [0.12, SHELF - 0.36, 0.05, 1.15, 411],
  ])
    lay(r, x, y, z, s);
  return join(out);
}
/** close to the lens, soft: a hump of the same ground */
export const hump = () => {
  const g = boulder([2.4, 1.3, 1], { seed: 5, rough: 0.08, scale: 0.7, detail: 26 });
  g.translate(-0.6, -1.7, 6);
  return tone(g, () => 0.4);
};
export function life(ground, rocks) {
  const patch = (list) => (s) => {
      let v = 0;
      for (const [x, z, rx, rz] of list) v = max(v, 1 - hypot((s.p.x - x) / rx, (s.p.z - z) / rz));
      return s.n.y > 0.75 && v > 0.12 * noise(s.p.x * 5, s.p.z * 5) + 0.15;
    },
    low = spots(
      ground[0],
      2600,
      patch([
        [-4.8, -2, 1.6, 0.6],
        [-1.7, -2.2, 1.2, 0.5],
        [-9, -2, 2, 0.8],
        [-2.9, 0.8, 0.7, 0.18],
      ]),
      3,
    ),
    more = [
      ...spots(
        ground[1],
        900,
        patch([
          [5.8, -2.3, 1, 0.45],
          [11.4, -2.5, 1, 0.45],
        ]),
        4,
      ),
      ...spots(ground[2], 900, patch([[25.2, -2.5, 1, 0.45]]), 5),
      ...spots(
        ground[3],
        1500,
        patch([
          [37, -2, 1.3, 0.6],
          [45.4, -2, 1.2, 0.5],
        ]),
        6,
      ),
      ...spots(rocks[0], 380, (s) => s.n.y > 0.55 && s.p.y > 2.6 && noise(s.p.x * 1.2, s.p.z * 1.2, 4) > -0.15, 8),
    ],
    green = moss([...low, ...more], { size: [0.1, 0.2], seed: 1 });
  green.root.traverse((q) => {
    q.castShadow = false;
  });
  /** Dark mineral veins tucked into the high-shelf cliff face (sibling of rope's far-half seams): dark in shade, catching a warm bronze glint from the low sun. */
  const vein = (y0, dip, seed) => {
      const x0 = SHELF + 0.12,
        x1 = 51.5,
        n = 18,
        pts = Array.from({ length: n }, (_, i) => {
          const t = i / (n - 1),
            x = x0 + (x1 - x0) * t,
            y = y0 - dip * Math.sin(t * Math.PI * 1.4 + seed) + 0.22 * noise(x * 0.45, seed * 2.3);
          return [x, y, 1.68 + 0.04 * noise(x * 0.9, seed * 3.1)];
        });
      return strand(pts, (t) => (0.055 + 0.05 * Math.sin(t * Math.PI)) * (0.8 + 0.35 * noise(t * 9, seed)), {
        sides: 6,
        step: 0.3,
        bark: 0.16,
        seed,
      });
    },
    glint = new Mesh(
      join([vein(TOP - 1.35, 0.35, 13), vein(TOP - 3.05, 0.48, 21), vein(TOP - 4.75, 0.4, 31)]),
      new MeshStandardNodeMaterial({ color: '#a8643c', roughness: 0.16, metalness: 0.9 }),
    );
  glint.castShadow = false;
  glint.receiveShadow = true;
  return [
    sprouts(GROW, 'berry', { detail: 18 }),
    green,
    drifters(
      [
        { x: -2.2, y: 3.4, z: -3.6, s: 1 },
        { x: 16.4, y: 4.2, z: -3.6, s: 0.9 },
        { x: 41.5, y: TOP + 3, z: -3, s: 0.9 },
      ],
      'seed',
    ),
    { root: glint, update() {} },
  ];
}
