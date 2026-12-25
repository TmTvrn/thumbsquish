/** The ground of the rope lift, the rock at its end, the horns that carry the wheels, and the land behind. After L8. */
// @ts-nocheck
import { Vector3 } from 'three/webgpu';
import { boulder, fbm, join, noise, slab, strand } from '../../sculpt';
import { AT } from '../canyon/clay';
import { hill, peak, settle, tone } from '../canyon/shapes';
import { EYE, unit } from '../canyon/trace';
import * as level from './level';
const { abs, exp, max, min, hypot, sin, PI } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const J = level.BANK,
  { UP, LIP, DECK, CREST } = level;

/** A bank: flat where he walks, its corners rounded, clays in slow waves down its face. `feet`: what stands on it and darkens it, [x, z, how wide]. */
const bank = (id, ...rest) => ledge(level.shell.ledges.find((l) => l.id === id).path, ...rest);
export function ledge(path, x0, x1, to, seed, feet = [], o = {}) {
  const y0 = path[0][1],
    y1 = path[path.length - 1][1],
    inner = path.filter(([x]) => x > x0 + 0.6 && x < x1 - 0.6),
    top = (x) => y0 + (y1 - y0) * smooth(x0, x1, x);
  const g = slab({
    edge: [
      [x0, y0 - 0.34],
      [x0 + 0.1, y0 - 0.05],
      [x0 + 0.5, y0],
      ...inner,
      [x1 - 0.5, y1],
      [x1 - 0.1, y1 - 0.05],
      [x1, y1 - 0.34],
      [x1 - 0.03, (y1 + to) / 2],
      [x1, to],
      [x0, to],
      [x0 + 0.03, (y0 + to) / 2],
    ],
    front: o.front ?? 1.7,
    back: o.back ?? -3.4,
    round: o.bevel ? 0.58 : 0.4,
    cell: o.cell ?? 0.17,
    heave: o.heave ?? 0.1,
    wave: 2.6,
    dents: 0.045,
    dent: 0.6,
    seed,
    band: (x, y, q, z) => {
      const d = max(0, top(x) - y),
        a = 0.72 + 0.42 * sin(x * 0.62 + seed * 1.7) + 0.2 * noise(x * 0.5, seed);
      return d < a
        ? (0.6 * d) / a
        : 0.6 +
            max(0, d - a) * (0.75 + 0.33 * sin(x * 0.62 + seed * 1.7 + 0.9)) +
            0.25 * noise(x * 0.4, d * 0.3, seed) * smooth(0, 0.6, d - a);
    },
    carve: (x, y, z, b) => -0.05 * smooth(0.58, 0.68, b) - 0.05 * smooth(1.68, 1.76, b) - 0.04 * smooth(2.88, 2.96, b),
  });
  settle(g, path);
  if (o.bevel) {
    // soften the sharp 90° vertical cliff corners with a hand-pressed chamfer and organic clay wobble (keeping walkable top untouched)
    const P = g.attributes.position,
      frontZ = o.front ?? 1.7;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        y = P.getY(i),
        z = P.getZ(i),
        topY = top(x);
      if (y > topY - 0.14) continue;
      const dL = abs(x - x0),
        dR = abs(x - x1),
        edgeX = min(dL, dR);
      if (edgeX > 0.78) continue;
      const k = smooth(0.78, 0.0, edgeX) * smooth(topY - 0.14, topY - 0.55, y),
        frontK = smooth(frontZ - 0.65, frontZ, z),
        sideSign = dL < dR ? 1 : -1,
        wobble = fbm(y * 1.15, z * 0.85, seed + 17) * 0.12 + noise(y * 3.1, z * 2.2, seed + 5) * 0.035;
      P.setXYZ(i, x + sideSign * (0.14 * frontK + wobble) * k, y, z - (0.15 * frontK - wobble * 0.45) * k);
    }
    g.computeVertexNormals();
  }
  return tone(g, (x, y, z, ny) => {
    let s = 1;
    if (ny > 0.4) {
      for (const [a, b, r] of feet) {
        const d = ((x - a - r * 0.3) ** 2 + (z - b) ** 2) / (r * r);
        if (d < 6) s *= 1 - 0.55 * exp(-d);
      }
    } else {
      s *= 1 - 0.4 * smooth(2.5, 9, top(x) - y);
      if (o.bevel) {
        const edgeX = min(abs(x - x0), abs(x - x1)),
          wear = smooth(0.55, 0.06, edgeX) * smooth(to + 1.5, top(x), y);
        s *= 1 + 0.1 * wear - 0.16 * smooth(0.45, -0.25, y) * smooth(0.75, 0.0, edgeX);
      }
    }
    return s * (o.dark ?? 1);
  });
}
/** A big round rock with bands going round a hollow. */
export function hollow(edge, hole, mid, front, back, seed) {
  return tone(
    slab({
      edge,
      holes: [hole],
      front,
      back,
      round: 0.75,
      cell: 0.18,
      dents: 0.06,
      dent: 0.8,
      seed,
      band: (x, y) =>
        AT.rock + max(0, hypot(x - mid[0], (y - mid[1]) * 0.9) - mid[2]) + 0.2 * noise(x * 0.7, y * 0.7, seed) + 0.1,
    }),
    (x, y, z) => 1 - 0.75 * smooth(front - 0.7, back, z) * smooth(mid[2] * 1.5, mid[2], hypot(x - mid[0], y - mid[1])),
  );
}
/** A horn of something very big. Wrapped skin at its thick end, ring upon ring; the pale tip worn. pts from foot to tip. */
export function horn(pts, r, seed, rings = 1.5) {
  const g = strand(
      pts,
      (t) => {
        // skin wound round it: each turn begins thick, over the end of the one before
        const L = t * 13 * rings + 0.5 * noise(t * 17, seed),
          q = L - Math.floor(L);
        return r * (1.12 - 0.3 * t + 0.13 * exp(-t * 9)) * (1 + 0.075 * (1 - q) ** 3 + 0.05 * noise(L * 0.8, seed));
      },
      { sides: 14, step: 0.12, bark: 0.12, seed },
    ),
    P = g.attributes.position,
    low = pts[0][1],
    high = pts[pts.length - 1][1];
  g.deleteAttribute('uv');
  return tone(g, (x, y, z, ny) => {
    const h = smooth(low + (high - low) * 0.18, low + (high - low) * 1.05, y + 0.8 * fbm(x * 0.9, y * 0.9, z)),
      s = 0.86 + 0.14 * ny + 0.12 * noise(x * 3, y * 3, z * 3);
    return [(0.5 + 0.55 * h) * s, (0.24 + 0.78 * h) * s, (0.17 + 0.8 * h) * s];
  });
}
/** Thorns at the bottom of the chasm. */
export function thorns(x0, x1, y, n, h, seed) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n + 0.2 * noise(i * 3.1, seed),
      z = 0.9 * noise(i * 7.3, seed + 2) + (i % 3) * 0.5 - 0.6,
      k = h * (0.75 + 0.5 * abs(noise(i * 1.7, seed + 5))),
      b = 0.35 * noise(i * 2.3, 8);
    out.push(
      horn(
        [
          [x, y - 0.3, z],
          [x + b * 0.3, y + k * 0.5, z],
          [x + b, y + k, z],
        ],
        0.2,
        i + seed,
        9,
      ),
    );
  }
  return out;
}
export function clay(feet) {
  return [
    bank('lead', -19, 2.1, -4.6, 2, feet),
    bank('pit', 2.0, 5.12, -4.6, 9, [], { front: 1.5, dark: 0.78, cell: 0.13 }),
    bank('top', 4.99, LIP, -7, 5, feet, { bevel: true }),
    bank('overthere', 21.5, 26.55, -7, 7, feet, { bevel: true }),
    bank('hollow', 26.4, 32.5, -7, 11, feet, { front: 1.62, dark: 0.85 }),
    bank('crest', 32.4, 48, -4, 13, feet, { cell: 0.18, bevel: true }),
    // the floor of the chasm
    tone(
      slab({
        edge: [
          [LIP - 0.4, -4.4],
          [DECK[1] + 0.4, -4.4],
          [DECK[1] + 0.4, -7],
          [LIP - 0.4, -7],
        ],
        front: 1.6,
        back: -3.4,
        cell: 0.24,
        seed: 4,
        band: (x, y) => 2.4 + max(0, -4.4 - y),
      }),
      () => 0.6,
    ),
  ];
}
/** Where he comes from, and where he goes on. */
export function rocks() {
  const e = 24.6,
    d = CREST - 2.75;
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
        [10.5 + e, 2.3 + d],
        [10.3 + e, 4.8 + d],
        [11.6 + e, 7.0 + d],
        [14.5 + e, 7.7 + d],
        [18 + e, 7 + d],
        [20.5 + e, 4.6 + d],
        [20.5 + e, 2.3 + d],
      ],
      [
        [11.5 + e, 2.5 + d],
        [11.4 + e, 4.0 + d],
        [12.3 + e, 4.9 + d],
        [13.3 + e, 4.5 + d],
        [13.5 + e, 3.5 + d],
        [13.4 + e, 2.5 + d],
      ],
      [12.45 + e, 3.7 + d, 1.15],
      -0.8,
      -3.4,
      6,
    ),
  ];
}
/** The red shoulder of rock behind the cliff. */
export const shoulder = () => {
  const g = boulder([4.4, 7.4, 2.6], { seed: 8, rough: 0.07, scale: 0.5, detail: 32 });
  g.translate(14.4, 0.4, -7.2);
  const P = g.attributes.position,
    B = g.attributes.band;
  for (let i = 0; i < P.count; i++)
    B.setX(i, AT.rock + 0.2 + 0.28 * (7.8 - P.getY(i)) + 0.35 * noise(P.getX(i) * 0.4, P.getY(i) * 0.4, 3));
  return tone(g, () => 0.95);
};
const T = Math.tan((EYE.fov * PI) / 360),
  PITCH = (EYE.to[1] - EYE.pos[1]) / 19;
/** hill() is drawn on the canyon's painting: this puts a point of the world there. */
const sheet =
  (z) =>
  ([x, y]) => {
    const d = EYE.pos[2] - z;
    return [640 * (1 + (x - EYE.pos[0]) / (T * (16 / 9) * d)), 360 * (1 - ((y - EYE.pos[1]) / d - PITCH) / T)];
  };
export const wave = (z, o, pts) => hill({ z, ...o, crest: pts.map(sheet(z)) });
export function hills() {
  return [
    wave(-8.5, { seed: 1, size: 1.8, cols: 120, rows: 18 }, [
      [-30, 5],
      [-22, 3.4],
      [-14, 5.2],
      [-9, 2.6],
      [-6.4, 2.7],
      [-3.4, 5.6],
      [-1.6, 6.1],
      [0.6, 5.1],
      [3.2, 3.3],
      [5.2, 3.2],
      [8, 4.7],
      [10, 5.2],
      [13, 3.6],
      [17, 5.4],
      [21, 7.8],
      [26, 6.2],
      [31, 8.6],
      [37, 11],
      [44, 8.6],
      [54, 11],
      [64, 9],
    ]),
    wave(-20, { seed: 4, size: 2, out: 6, cols: 80, rows: 14 }, [
      [-46, 9],
      [-32, 7],
      [-20, 8],
      [-11, 6.2],
      [-3, 5.4],
      [5, 6.3],
      [13, 6],
      [21, 8.4],
      [30, 10.4],
      [40, 9.2],
      [52, 13],
      [70, 11],
      [86, 13],
    ]),
    wave(-34, { seed: 9, size: 3, out: 9, cols: 60, rows: 14 }, [
      [-64, 11],
      [-40, 10],
      [-22, 9],
      [-8, 7.2],
      [8, 8.4],
      [22, 9.4],
      [38, 13],
      [56, 14],
      [80, 13],
      [110, 15],
    ]),
  ];
}
export const mountain = () => {
  const g = join(peak(-50)),
    p = new Vector3();
  g.computeBoundingBox();
  g.boundingBox.getCenter(p);
  g.translate(-p.x, -g.boundingBox.max.y, -p.z);
  g.scale(0.62, 0.62, 0.62);
  g.translate(15, 13.2, -46);
  return g;
};
