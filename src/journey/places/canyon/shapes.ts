/**
 * The big shapes of the canyon, traced from the painting. Every geometry here carries position, normal, band (which clay, see clay.ts) and color (shade), so it can all be one mesh.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { dice, fbm, boulder, noise, slab } from '../../sculpt';
import { at, line, unit } from './trace';

/** Where on `band` each thing's own clays begin. */
export const AT = { ground: 0, ledge: 20, rock: 40, hill: 60, peak: 80 };
const { sin, cos, PI, min, max, hypot, sqrt, abs, exp } = Math,
  mixf = (a, b, t) => a + (b - a) * t,
  step = (a, b, x) => {
    const t = min(1, max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
/** A skin over a grid: f(i / n, j / m) gives [x, y, z, band]. `shut`: i goes round. `push(x, y, z, band)`: outwards, afterwards. */
export function skin(n: number, m: number, f, o: { shut?: boolean; push?; flip?: boolean } = {}): BufferGeometry {
  const w = o.shut ? n : n + 1,
    P = new Float32Array(w * (m + 1) * 3),
    B = new Float32Array(w * (m + 1)),
    I = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i < w; i++) {
      const q = f(i / n, j / m),
        k = j * w + i;
      P.set(q.slice(0, 3), k * 3);
      B[k] = q[3] ?? 0;
    }
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = j * w + i,
        b = j * w + ((i + 1) % w),
        c = a + w,
        d = b + w;
      if (o.flip) I.push(a, c, b, b, c, d);
      else I.push(a, b, c, b, d, c);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('band', new BufferAttribute(B, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  if (o.push) {
    const N = g.attributes.normal;
    for (let k = 0; k < B.length; k++) {
      const [x, y, z] = [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]],
        h = o.push(x, y, z, B[k]);
      P[k * 3] += N.getX(k) * h;
      P[k * 3 + 1] += N.getY(k) * h;
      P[k * 3 + 2] += N.getZ(k) * h;
    }
    g.computeVertexNormals();
  }
  return g;
}
/** Shade and tint by hand: f(x, y, z, normal y, band) gives a number or [r, g, b]. */
export function tone(g: BufferGeometry, f): BufferGeometry {
  const P = g.attributes.position,
    N = g.attributes.normal,
    B = g.attributes.band,
    c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const v = f(P.getX(i), P.getY(i), P.getZ(i), N.getY(i), B ? B.getX(i) : 0);
    c.set(Array.isArray(v) ? v : [v, v, v], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}
/** Where he walks, the top lies on the rules' own line: what is left of the dents there is a fifth. */
export function settle(g: BufferGeometry, path: [number, number][]) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    at = (x) => {
      let k = 0;
      while (k < path.length - 2 && x > path[k + 1][0]) k++;
      const [a, b] = [path[k], path[k + 1]];
      return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
    };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i);
    if (N.getY(i) < 0.7 || x < path[0][0] || x > path[path.length - 1][0]) continue;
    const l = at(x),
      d = y - l;
    if (abs(d) < 0.3) P.setY(i, l + d * (1 - 0.82 * step(1.2, 0.85, abs(z))));
  }
  g.computeVertexNormals();
  return g;
}

// ---- the ground: two blocks of layered clay with the gap between them
/** Where something stands on the ground and darkens it: [x, z, how wide]. */
export const STANDS: [number, number, number][] = [];
const FRONT = 1.7,
  THICK = [0.52, 1.3, 2.1],
  bulge = (b) => {
    b -= AT.ground;
    let h = 0;
    for (const t of THICK) h -= 0.07 * step(-0.02, 0.05, b - t);
    return h;
  };
const K = 0.76555; /** seams traced on the full-size painting (1672 wide), then a few points of our own beyond it: y of the seam at x */
const seams = (z, list, before, after) =>
  line([...before, ...list.map(([x, y]) => at(x * K, y * K, z).slice(0, 2)), ...after] as never);
const LEFT = [
  seams(
    1.55,
    [
      [0, 805],
      [80, 798],
      [170, 801],
      [250, 815],
      [310, 832],
      [350, 833],
      [400, 815],
      [470, 802],
      [530, 801],
      [580, 820],
      [620, 826],
      [680, 811],
      [735, 805],
      [768, 815],
      [790, 850],
      [805, 941],
    ],
    [
      [-19, -0.5],
      [-16, -0.8],
      [-14, -0.45],
      [-12.4, -0.62],
      [-11, -0.95],
      [-9.6, -0.55],
      [-8.2, -0.42],
      [-7, -0.7],
      [-5.9, -0.62],
    ],
    [[3.4, -9]],
  ),
  seams(
    1.55,
    [
      [0, 880],
      [120, 868],
      [250, 895],
      [350, 885],
      [430, 862],
      [500, 870],
      [560, 885],
      [620, 891],
      [700, 866],
      [748, 870],
      [782, 900],
      [795, 941],
    ],
    [
      [-19, -1.2],
      [-15, -1.7],
      [-12.6, -1.25],
      [-10.4, -1.75],
      [-8.4, -1.05],
      [-6.6, -1.5],
    ],
    [[3.3, -9]],
  ),
];
const RIGHT = [
  seams(
    1.55,
    [
      [1135, 1500],
      [1168, 900],
      [1180, 850],
      [1213, 810],
      [1273, 772],
      [1363, 750],
      [1443, 747],
      [1523, 750],
      [1603, 740],
      [1672, 742],
    ],
    [],
    [
      [12.4, 0.2],
      [13.6, 0.38],
      [15, 0.1],
      [19, 0.3],
    ],
  ),
  seams(
    1.55,
    [
      [1150, 1500],
      [1183, 945],
      [1213, 900],
      [1273, 875],
      [1353, 856],
      [1443, 850],
      [1503, 822],
      [1573, 808],
      [1633, 810],
      [1672, 822],
    ],
    [],
    [
      [12.2, -0.75],
      [13.8, -0.4],
      [16, -0.8],
      [19, -0.6],
    ],
  ),
];
const layers = (x, y, q, z, top, [a, b]) => {
  const wall = q < 0.02 ? max(0, FRONT - 0.42 - z) * step(0.3, 1.5, top - y) * 0.2 : 0,
    ya = min(top - 0.12, a(x)),
    yb = min(ya - 0.1, b(x)),
    w =
      y > ya
        ? (0.52 * (top - y)) / (top - ya)
        : y > yb
          ? 0.52 + (0.78 * (ya - y)) / (ya - yb)
          : 1.3 + yb - y + 0.18 * noise(x * 0.8, 3);
  return max(0, w) + wall;
};
const ROCK = { x: 10.5, y: 1.95 };
export function ground() {
  const shade = (x, y, z, ny) => {
    let s = 1;
    if (ny > 0.4) {
      for (const [a, b, r] of STANDS) {
        const d = ((x - a - r * 0.3) ** 2 + (z - b) ** 2) / (r * r);
        if (d < 6) s *= 1 - 0.55 * exp(-d);
      }
      if (abs(x - ROCK.x) < 1.3) s *= 1 - 0.9 * step(-0.95, -1.35, z);
      s *= 1 - 0.45 * exp(-((max(0, z + 1.15) / 0.55) ** 2)) * step(7.0, 8.0, x);
      for (const px of [2.3, 6.93])
        for (const pz of [0.75, -0.95]) s *= 1 - 0.5 * exp(-(((x - px) ** 2 + (z - pz) ** 2) / 0.09));
    } else if (y < -0.1 && x > 2.4 && x < 7.3) s *= 1 - 0.35 * step(-0.2, -2.5, y);
    return s;
  };
  const make = (edge, top, lines, seed) =>
    tone(
      slab({
        edge,
        front: FRONT,
        back: -3.2,
        round: 0.42,
        cell: 0.145,
        heave: 0.12,
        wave: 2.6,
        dents: 0.045,
        dent: 0.6,
        seed,
        band: (x, y, q, z) => layers(x, y, q, z, top, lines),
        carve: (x, y, z, b) => bulge(b),
      }),
      shade,
    );
  return [
    make(
      [
        [-19, 0],
        [-14, 0],
        [-10, 0.03],
        [-6, 0.05],
        [-2, 0.03],
        [1.6, 0],
        [2.42, -0.1],
        [2.95, -0.9],
        [3.05, -1.9],
        [2.95, -2.7],
        [-19, -2.7],
      ],
      0,
      LEFT,
      2,
    ),
    make(
      [
        [6.72, 0.56],
        [7.4, 0.75],
        [8.5, 0.76],
        [9.6, 0.76],
        [10.4, 0.85],
        [13, 0.87],
        [19, 0.9],
        [19, -2.7],
        [6.3, -2.7],
        [6.15, -1.9],
        [6.22, -0.7],
      ],
      0.78,
      RIGHT,
      5,
    ),
  ];
}

// ---- a ledge on ropes: a flat top, a thick rounded rim, a belly
export function hanging(x: number, y: number, rx: number, rz: number, deep: number, seed: number) {
  const g = skin(
    52,
    24,
    (u, t) => {
      const a = u * 2 * PI,
        e = 2 / 2.7,
        c = cos(a),
        s = sin(a),
        px = Math.sign(c) * abs(c) ** e,
        pz = Math.sign(s) * abs(s) ** e;
      let r, h;
      const rim = 0.13;
      if (t < 0.3) {
        r = (t / 0.3) * 0.94;
        h = 0;
      } else if (t < 0.45) {
        const k = ((t - 0.3) / 0.15) * PI * 0.5;
        r = 0.94 + 0.06 * sin(k);
        h = -rim * (1 - cos(k));
      } else {
        const k = (t - 0.45) / 0.55,
          q = k * PI * 0.5;
        r = cos(q) ** 0.8;
        h = -rim - (deep - rim) * sin(q) ** 1.08;
        r = max(r, 0.0001);
      }
      const lean = 0.06 * c * deep;
      return [
        x + px * r * rx + (h < 0 ? -h * 0.12 : 0),
        y + h - (r < 0.9 && t < 0.3 ? 0 : 0) + lean * (t > 0.45 ? r * (1 - r) * 2 : 0),
        pz * r * rz,
        AT.ledge + (t < 0.3 ? 0 : -h * (1 + 0.5 * noise(px * rx * 0.9 + seed * 7, pz, seed)) + 0.02),
      ];
    },
    {
      shut: true,
      push: (px, py, pz, b) =>
        min(1, hypot(px - x, pz) / 0.35) * (py > y - 0.01 ? 0.012 : 0.05) * fbm(px * 1.6 + seed, py * 1.6, pz * 1.6) -
        0.02 * step(-0.02, 0.05, b - AT.ledge - 0.27),
    },
  );
  return tone(g, (px, py, pz, ny) => (ny < 0 ? 1 - 0.25 * step(0, -1, ny) : 1));
}

// ---- the big rock: bands going round a hollow. A ring of angles; each angle runs from the lip of the hollow over the front to the outline, and round to the back
const rim = (() => {
  const p = [
      [955, 560],
      [944, 500],
      [938, 440],
      [937, 380],
      [943, 310],
      [960, 255],
      [985, 212],
      [1050, 150],
      [1130, 104],
      [1200, 82],
      [1280, 71],
    ]
      .map(([x, y]) => at(x, y, -2.7))
      .concat([
        [13.2, 6.55],
        [14.4, 6.05],
        [15.5, 5.0],
        [16.2, 3.4],
        [16.4, 1.6],
        [16.3, 0.2],
      ]),
    o = p
      .map(([x, y]) => [Math.atan2(y - ROCK.y, -(x - ROCK.x)), hypot(x - ROCK.x, y - ROCK.y)])
      .map(([a, r]) => [a < -1.2 ? a + 2 * PI : a, r])
      .sort((a, b) => a[0] - b[0]);
  return line(o as never);
})();
/** a: 0 is left, PI / 2 up, PI right. */ const hole = (a) =>
  (1 / sqrt((cos(a) / 1.0) ** 2 + (sin(a) / 1.18) ** 2)) * (1 + 0.035 * sin(a * 3 + 1) + 0.02 * sin(a * 5));
const ring = (z, list, end) =>
  line(
    list
      .map(([x, y]) => at(x * K, y * K, z))
      .map(([x, y]) => [Math.atan2(y - ROCK.y, ROCK.x - x), hypot(x - ROCK.x, y - ROCK.y)])
      .concat(end)
      .sort((a, b) => a[0] - b[0]) as never,
  );
const INNER = ring(
    -1.0,
    [
      [1290, 690],
      [1300, 650],
      [1308, 615],
      [1318, 571],
      [1343, 521],
      [1403, 471],
      [1440, 440],
      [1480, 385],
      [1520, 350],
      [1580, 330],
      [1640, 319],
      [1672, 316],
    ],
    [
      [2.1, 2.75],
      [2.7, 2.6],
      [3.3, 2.9],
      [4.2, 2.8],
    ],
  ),
  OUTER = ring(
    -1.5,
    [
      [1205, 700],
      [1212, 640],
      [1222, 560],
      [1255, 490],
      [1270, 455],
      [1310, 428],
      [1360, 393],
      [1420, 343],
      [1465, 306],
      [1530, 268],
      [1580, 249],
      [1640, 235],
      [1672, 231],
    ],
    [
      [2.1, 3.65],
      [2.7, 3.35],
      [3.3, 3.8],
      [4.2, 3.8],
    ],
  );
const LIP = 0.36,
  FACE = -0.95;
/** The rock's round holes, once rock() has run: [x, y, z, radius]. */
export const craters: number[][] = [];
const CRATER = [
  [981, 267, 0.17],
  [1012, 203, 0.15],
  [1238, 127, 0.11],
  [1064, 214, 0.07],
  [1098, 205, 0.06],
];
const ROCKN = 112,
  ROCKM = 54;
export function rock() {
  const A0 = -PI / 2,
    A1 = 1.5 * PI; // the bottom is in the ground
  const f = (u, t) => {
    const a = mixf(A0, A1, u),
      h = hole(a),
      R = mixf(
        1.9,
        max(h + 1.4, 0.955 * rim(min(max(a, -0.55), PI + 0.45))),
        step(-1.3, -0.6, a) * step(PI + 1.3, PI + 0.6, a),
      );
    let r, z;
    if (t < 0.07) {
      const k = t / 0.07;
      r = h * (0.94 + 0.06 * k);
      z = FACE - LIP - 1.1 * (1 - k);
    } else if (t < 0.14) {
      const k = ((t - 0.07) / 0.07) * PI * 0.5;
      r = h + LIP * (1 - cos(k));
      z = FACE - LIP * (1 - sin(k));
    } else {
      const k = ((t - 0.14) / 0.86) * PI * 0.72,
        m = h + LIP,
        c = sin(k);
      r = k < PI / 2 ? m + (R - m) * (0.32 * (k / (PI / 2)) + 0.68 * c) ** 1 : R - (R - m) * 0.35 * (1 - c);
      z = FACE - 2.9 * (1 - cos(k)) ** 1.15 * (0.75 + 0.25 * c);
    }
    const i = INNER(max(a, -0.75)),
      o = max(i + 0.12, OUTER(max(a, -0.75))),
      w = r < i ? (1.15 * (r - h)) / (i - h) : r < o ? 1.15 + (0.65 * (r - i)) / (o - i) : 1.8 + r - o,
      y = ROCK.y + sin(a) * r;
    return [ROCK.x - cos(a) * r, y, z, AT.rock + 6 - w];
  };
  // the craters: put where the painting has them, on whatever part of the rock is seen there
  craters.length = 0;
  for (const [px, py, r] of CRATER) {
    let best = null,
      far = 1e9;
    for (let i = 0; i <= 120; i++)
      for (let j = 12; j < 60; j++) {
        const p = f(i / 120, j / 88),
          s = at(px, py, p[2]),
          d = hypot(p[0] - s[0], p[1] - s[1]) - p[2] * 0.02;
        if (d < far) {
          far = d;
          best = p;
        }
      }
    craters.push([best[0], best[1], best[2], r]);
  }
  const g = skin(ROCKN, ROCKM, f, {
    push: (x, y, z, b) => {
      const e = b - AT.rock,
        soft = step(0, 0.5, 6 - e);
      let h =
        soft * 0.17 * noise(x / 1.5, y / 1.5, z / 1.5) +
        soft * 0.1 * fbm(x * 1.35, y * 1.35, z * 1.35, 4) -
        0.06 * step(-0.02, 0.06, e - 4.22) -
        0.05 * step(-0.02, 0.06, e - 4.92);
      for (const [cx, cy, cz, r] of craters) {
        const d = hypot(x - cx, y - cy, (z - cz) * 0.4) / r;
        h += -0.34 * exp(-(d ** 3.4)) + 0.03 * exp(-(((d - 1.35) / 0.35) ** 2));
      }
      return h;
    },
  });
  for (const c of craters) {
    const P = g.attributes.position;
    let best = 0,
      far = 1e9;
    for (let i = 0; i < P.count; i++) {
      const d = hypot(P.getX(i) - c[0], P.getY(i) - c[1], (P.getZ(i) - c[2]) * 0.4);
      if (d < far) {
        far = d;
        best = i;
      }
    }
    c[0] = P.getX(best);
    c[1] = P.getY(best);
    c[2] = P.getZ(best);
  } // where the dent really is, chunks and all: the clay darkens there
  return tone(g, (x, y, z) => {
    let s = 1 - 0.4 * exp(-(((y - 0.8) / 0.22) ** 2));
    for (const [cx, cy, cz, r] of craters)
      s *= 1 - 0.45 * exp(-((hypot(x - cx, y - cy, (z - cz) * 0.4) / r / 0.86) ** 5));
    const a = Math.atan2(y - ROCK.y, ROCK.x - x),
      into = FACE - 0.1 - z;
    if (into > 0 && hypot(x - ROCK.x, y - ROCK.y) < hole(a) * 1.12) s *= exp(-into * 2.6);
    return s;
  });
}
/** Places in one uneven line along the seam at `band` of the rock, angles a0 to a1: thin here, a cushion there, never broken. */
export function seamLine(g: BufferGeometry, band: number, a0: number, a1: number, n: number, seed = 1) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    B = g.attributes.band,
    d = dice(seed),
    W = ROCKN + 1,
    out = [],
    v = (A, i, j, k, f) =>
      new Vector3().fromBufferAttribute(A, j * W + i).lerp(new Vector3().fromBufferAttribute(A, (j + 1) * W + i), f);
  for (let q = 0; q < n; q++) {
    const a = mixf(a0, a1, ((q + d()) / n) ** 1.3),
      i = Math.round(((a + PI / 2) / (2 * PI)) * ROCKN),
      wide = 0.018 + 0.06 * max(0, 0.3 + noise(a * 7, seed) + 0.5 * noise(a * 19, seed + 3)),
      want = band - 0.03 + (d() - 0.6) * 2 * wide;
    for (let j = 6; j < Math.round(ROCKM * 0.77); j++) {
      const b0 = B.getX(j * W + i),
        b1 = B.getX((j + 1) * W + i);
      if ((b0 - want) * (b1 - want) <= 0 && b0 !== b1) {
        const f = (want - b0) / (b1 - b0),
          p = v(P, i, j, 0, f);
        p.x += (d() - 0.5) * 0.06;
        out.push({ p, n: v(N, i, j, 0, f).normalize(), band: want, r: 0.25 + 0.75 * d() * min(1, wide / 0.07) });
        break;
      }
    }
  }
  return out;
}
/** The way in: smooth, round, and it bends away into the dark. */
export function tunnel() {
  const g = skin(
    44,
    16,
    (u, t) => {
      const a = u * 2 * PI,
        r = hole(a) * (t < 0.01 ? 1.2 : 0.93 - 0.08 * t),
        z = FACE - LIP - 0.7 - 5 * t,
        x = ROCK.x - cos(a) * r - 2.6 * t * t,
        y = ROCK.y + sin(a) * r + 0.35 * t * t;
      return [x, y, z, 0];
    },
    { shut: true, flip: true, push: (x, y, z) => 0.05 * noise(x, y * 1.4, z * 1.2) },
  );
  return tone(g, (x, y, z) => {
    const d = -(z - FACE);
    const v = exp(-((max(0, d - 0.5) / 1.15) ** 1.6));
    return [v, v, v];
  });
}

// ---- far away: rolling hills, each one a long wave with its bands under the crest
export interface Hill {
  z: number;
  crest: [number, number][];
  /** units: how thick its clays are, how far it comes toward us */ size?: number;
  out?: number;
  seed: number;
  cols?: number;
  rows?: number;
}
export function hill(h: Hill) {
  const pts = h.crest.map(([x, y]) => at(x, y, h.z)),
    y = line(pts as never),
    x0 = pts[0][0],
    x1 = pts[pts.length - 1][0],
    k = h.size ?? 1,
    out = h.out ?? 2.4;
  const g = skin(
    h.cols ?? 64,
    h.rows ?? 18,
    (u, t) => {
      const x = mixf(x0, x1, u),
        c = y(x),
        s = t * 1.25 - 0.25;
      let z, d;
      if (s < 0) {
        z = h.z + s * 14;
        d = s * s * 10;
      } else {
        d = 11 * s ** 1.35;
        z = h.z + out * (1 - exp(-s * 3.2)) + s * 1.2;
      }
      const w = d / k;
      return [
        x,
        c - d,
        z,
        AT.hill +
          (s < 0
            ? 0.02
            : w * (1 + 0.45 * noise((x * 0.16) / k + h.seed, w * 0.25, 2)) + 0.12 * noise(x * 0.5, w, h.seed)),
      ];
    },
    {
      flip: true,
      push: (x, yy, z, b) =>
        0.35 * noise(x * 0.22, yy * 0.25, z * 0.2 + h.seed) * min(1, k) * step(0.3, 1.6, b - AT.hill) +
        0.1 * noise(x * 0.7, yy * 0.8, z * 0.7),
    },
  );
  return tone(g, (x, yy, z, ny, b) => {
    const e = step(0.5, 2.6, (b - AT.hill) * Math.min(1.4, k));
    return [1 - 0.5 * e, 1 - 0.42 * e, 1 - 0.28 * e];
  }); // lower down it sinks into cool shade
}
/** The mountain with three stalks. */
export function peak(z = -56) {
  const q = unit(z),
    mid = 845,
    w = line([
      [150, 13],
      [160, 45],
      [175, 66],
      [200, 88],
      [235, 112],
      [270, 145],
      [310, 185],
      [350, 230],
      [400, 300],
      [470, 420],
    ] as never),
    out = [];
  out.push(
    skin(
      52,
      28,
      (u, t) => {
        const a = u * 2 * PI,
          py = 152 + 300 * t ** 1.3,
          r = w(py) * q * (1 + 0.05 * sin(a * 3 + py * 0.02)),
          c = at(mid + (py - 152) * 0.02, py, z);
        return [
          c[0] + cos(a) * r,
          c[1],
          z + sin(a) * r * 0.8,
          AT.peak +
            (py - 152) * 0.05 +
            0.35 * noise(cos(a) * 1.7, sin(a) * 1.7, py * 0.01) +
            0.25 * noise(cos(a) * 5, py * 0.03, 3),
        ];
      },
      { shut: true, flip: false, push: (x, y, zz) => 0.5 * noise(x * 0.3, y * 0.5, zz * 0.3) },
    ),
  );
  for (const [a, b, c, r0, r1, R, bx, by] of [
    [[803, 172], [793, 135], [784, 95], 13, 10, 24, 783, 77],
    [[842, 160], [840, 110], [840, 55], 17, 13, 37, 839, 29],
    [[884, 168], [896, 130], [905, 90], 13, 10, 24, 906, 73],
  ]) {
    const A = at(...a, z),
      B = at(...b, z),
      C = at(...c, z);
    out.push(
      skin(
        16,
        12,
        (u, t) => {
          const k = u * 2 * PI,
            i = (1 - t) ** 2,
            j = 2 * t * (1 - t),
            l = t * t,
            r = mixf(r0, r1, t) * (1 + 0.35 * (1 - t) ** 4) * q;
          return [
            i * A[0] + j * B[0] + l * C[0] + cos(k) * r,
            i * A[1] + j * B[1] + l * C[1],
            z + 2 + sin(k) * r,
            AT.peak + 1.5,
          ];
        },
        { shut: true, flip: true, push: (x, y, zz) => 0.12 * noise(x * 0.8, y * 0.5, zz) },
      ),
    );
    const g = boulder(R * q, { seed: r0 + bx, rough: 0.05, detail: 18 }),
      P = at(bx, by, z);
    g.translate(P[0], P[1], z + 2);
    const p = g.attributes.position,
      bd = g.attributes.band;
    for (let i = 0; i < p.count; i++)
      bd.setX(i, AT.peak + 1.5 + 0.9 * step(P[1] - R * q * 0.3, P[1] + R * q * 0.5, p.getY(i)));
    out.push(g);
  }
  return out.map((g) => tone(g, () => 1));
}
/** The dish: a thin, worn plate, wider on top. Its top is at y = 0. */
export const plate = (rx: number, rz: number) =>
  skin(
    64,
    18,
    (u, t) => {
      const a = u * 2 * PI,
        [r, y] =
          t < 0.4
            ? [(t / 0.4) * 0.96, -0.03 * step(0.9, 0.6, t / 0.4)]
            : t < 0.6
              ? [0.96 + 0.04 * sin(((t - 0.4) / 0.2) * PI * 0.5), -0.045 * ((t - 0.4) / 0.2)]
              : t < 0.85
                ? [1 - 0.2 * ((t - 0.6) / 0.25), -0.045 - 0.145 * ((t - 0.6) / 0.25)]
                : [0.8 * (1 - (t - 0.85) / 0.15), -0.2],
        w = 1 + 0.03 * noise(cos(a) * 2, sin(a) * 2, 4) + 0.012 * noise(cos(a) * 9, sin(a) * 9, 2);
      return [cos(a) * r * rx * w, y, sin(a) * r * rz * w, 0];
    },
    { shut: true, push: (x, y, z) => min(1, hypot(x, z) / 0.3) * 0.022 * fbm(x * 4, y * 5, z * 4) },
  );
/** A stone: a squashed boulder, no two alike. */
export const stone = (r: number, seed: number, detail = 14) => {
  const d = dice(seed);
  return boulder([r * (0.92 + 0.25 * d()), r * (0.76 + 0.2 * d()), r * (0.8 + 0.2 * d())], {
    seed,
    rough: 0.13,
    scale: 1.1,
    detail,
  });
};
