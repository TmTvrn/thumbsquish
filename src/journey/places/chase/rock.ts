/**
 * The rock at the end of the chase, after E2a: sweeping layers of oxblood, brick and ochre that all run together at the crack. It is cut open in front, like the cave (../cave/rock.ts), so that the hole is seen from the side:
 * the big one jammed outside, its eye coming in, and him at the back of it.
 * One sheet for the cut face with its edges turned back into the rock, one for the wall deep in the hole, and the ground before it, dug up by whoever tries to get in.
 * Every point knows how far it is from the ochre and from the dark clay, so the seams stay sharp however coarse the mesh is.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Color, MeshPhysicalNodeMaterial, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { curve, dice, fbm, noise, outline } from '../../sculpt';
import { softNoise } from '../../materials/noise';
import { LAYERS, MEAN } from '../../materials/textures';
import { relief as ridges } from '../../materials/matter';
import { tri } from '../../materials/three-sides';
import { bumpy } from '../../materials/fine-relief';
import { grounded } from '../../materials/contact';
import { CRACK } from './level';
const {
  attribute,
  abs,
  clamp,
  dot,
  exp,
  float,
  length,
  mix,
  normalLocal,
  normalWorld,
  positionWorld,
  pow,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec3,
} = TSL as any;
const ss = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mixn = (a, b, t) => a + (b - a) * t;
const M = CRACK.u,
  /** z of the cut face above the crack, and of the ground under it, which comes as far forward as the grey does */ FACE = 0.95,
  /** the wall deep in the hole */ DEEP = -2.35;

/** Where the crack's roof is seen, from its mouth to the plug, and past it to the end of the way on. */
const ROOF = [
    [M + 0.02, 2.08],
    [M + 0.7, 2.06],
    [M + 1.7, 2.2],
    [M + 2.9, 2.48],
    [M + 4.1, 2.54],
    [M + 4.3, 2.51],
    [M + 4.45, 2.48],
    [M + 4.6, 2.44],
  ],
  /** while it is whole */ SHUT = [
    [M + 4.95, 2.2],
    [M + 5.2, 1.72],
    [M + 5.18, 1.2],
    [M + 5.3, 0.7],
    [M + 5.22, 0.22],
    [M + 5.12, 0],
  ],
  /** once it has fallen */ OPEN = [
    [M + 5.3, 2.3],
    [M + 6.2, 2.12],
    [M + 7, 1.8],
    [M + 7.5, 1.2],
    [M + 7.45, 0.5],
    [M + 7.1, 0],
  ];
/** The rock's outer edge, up over its brow, which hangs out over the crack. */
const BROW = [
  [M + 6.5, 19],
  [M + 4.6, 14.5],
  [M + 2.8, 11],
  [M + 1.1, 8.4],
  [M - 0.15, 6.4],
  [M - 0.85, 4.9],
  [M - 1.0, 3.7],
  [M - 0.72, 2.85],
  [M - 0.3, 2.3],
];
const line = (p) => curve(p, 0.1, false),
  /** Everything that is not rock. To the left the ground simply goes on. */
  airWith = (end) => outline([...line(BROW), ...line([...ROOF, ...end]), [M, 0], [M - 40, 0], [M - 40, 19]]);
const air = airWith(SHUT),
  airOpen = airWith(OPEN);
/** The plug breaks along these: the corners, and the pieces between them. */
const C = {
  a: [M + 5.02, 2.38],
  b: [M + 6.12, 2.26],
  c: [M + 5.1, 1.42],
  d: [M + 5.98, 1.3],
  e: [M + 5.2, 0.62],
  f: [M + 6.05, 0.58],
  g: [M + 6.72, 0.92],
  h: [M + 7.62, 1.22],
  i: [M + 6.3, -0.04],
  j: [M + 5.0, -0.04],
  k: [M + 7.2, -0.04],
  l: [M + 7.05, 1.9],
};
const PIECES = [
    [C.a, C.b, C.d, C.c],
    [C.b, C.l, C.h, C.g, C.d],
    [C.c, C.d, C.f, C.e],
    [C.e, C.f, C.i, C.j],
    [C.d, C.g, C.h, C.k, C.i, C.f],
  ],
  CRACKS = [
    [C.c, C.d],
    [C.e, C.f],
    [C.b, C.d],
    [C.d, C.f],
    [C.d, C.g],
    [C.g, C.h],
    [C.f, C.i],
    [C.b, [M + 6.35, 2.75]],
    [C.h, [M + 8.05, 1.42]],
  ];

/** The layers: [to, which], counted outwards from the crack, the same above it and below it. o ochre, b brick, x oxblood. */
const BANDS = [
  [0.62, 'o'],
  [2.1, 'b'],
  [2.5, 'x'],
  [3.5, 'o'],
  [5.5, 'b'],
  [6.3, 'x'],
  [7.6, 'o'],
  [10, 'b'],
  [10.8, 'o'],
  [99, 'x'],
];
/** About how high the roof of the crack is here; past its end the layers above and below run into each other round it. */
const roofAt = (x) => 2.05 + 0.46 * ss(M + 0.5, M + 3.4, x) - 1.46 * ss(M + 3.6, M + 7.4, x);
/** Where a place lies in the fan of layers, counted from the crack: [above it, below it]. They are thin where they meet at the mouth, and open to the right; round the far end of the crack they go in rings. */
const fan = (x, y) => {
  const wx = x + 0.3 * noise(x * 0.45, y * 0.45, 3),
    wy = y + 0.34 * noise(x * 0.38 + 4, y * 0.42, 1) + 0.07 * noise(x * 1.7, y * 1.7, 2),
    out = Math.max(0, wx - M + 1.6),
    above = 0.42 + 0.17 * out,
    below = 0.52 + 0.03 * out,
    ring = x > M + 2.4 ? ((air(x, y) + 0.7 * (wy - y)) * ss(M + 2.4, M + 5, x)) / mixn(below, above, ss(0, 2, y)) : -9;
  // (the greater of the two, with the corner between them worn round)
  const worn = (a, b) => (a + b + Math.hypot(a - b, 0.45)) / 2 - 0.45 * Math.exp(-Math.abs(a - b)) * 0.25;
  return ring < -8
    ? [(wy - roofAt(x)) / above, -wy / below]
    : [worn((wy - roofAt(x)) / above, ring), worn(-wy / below, ring)];
};
/** How far this place is from the ochre and from the dark clay (negative: in it), and its place in the fan. */
function layers(x, y) {
  const [up, low] = fan(x, y),
    n = up > low || (up === low && y > 1.05) ? 0 : 1,
    a = n ? low : up,
    e = 0.02,
    gx = fan(x + e, y)[n] - fan(x - e, y)[n],
    gy = fan(x, y + e)[n] - fan(x, y - e)[n],
    k = Math.min(3, (2 * e) / Math.max(1e-3, Math.hypot(gx, gy))),
    to = { o: 9, x: 9 };
  let from = -9,
    hang = 0; // every layer hangs a little over the one below it
  for (const [b, what] of BANDS) {
    if (what !== 'b') to[what] = Math.min(to[what], Math.max(from - a, a - b) * k);
    if (a >= from && a < b) {
      const f = Math.max(from, 0),
        t = Math.min(1, Math.max(0, (a - f) / (Math.min(b, f + 4) - f))),
        up = (from < 0 ? 1 : ss(0, 0.17, (a - from) * k)) * (1 - 0.7 * t),
        low = ss(0, 0.17, (b - a) * k) * (0.3 + 0.7 * t);
      hang = mixn(n ? low : up, up, ss(M + 3.6, M + 5.6, x));
    }
    from = b;
  }
  return [to.o, to.x, a, hang];
}
/** Something with fingers like thumbs has been scratching at the brow: four strokes. */
const SCRATCHES = [0, 1, 2, 3].map((i) => [
  M - 0.42 + i * 0.36,
  2.95 + 0.1 * i,
  M + 0.12 + i * 0.4,
  4.3 + 0.16 * (i % 2),
]);
const scratch = (x, y) => {
  let z = 0;
  for (const [ax, ay, bx, by] of SCRATCHES) {
    const ex = bx - ax,
      ey = by - ay,
      t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))),
      d = Math.hypot(x - ax - ex * t, y - ay - ey * t) + 0.02 * noise(y * 5, ax * 9),
      deep = Math.sin(Math.PI * (0.12 + 0.88 * t));
    z += deep * (0.07 * Math.exp(-(((d - 0.17) / 0.07) ** 2)) - 0.17 * Math.exp(-((d / 0.085) ** 2)));
  }
  return z;
};

/** Lumpy planes, so that the clay looks slapped on in handfuls: the nearest of scattered tilted facets, softly joined. And where thumbs went in: a dent, and the clay it pushed up on one side. */
const slap = (x, y) => {
    let s = 0,
      w = 1e-4;
    const X = Math.floor(x / 1.05),
      Y = Math.floor(y / 0.8);
    for (let i = X - 1; i <= X + 1; i++)
      for (let j = Y - 1; j <= Y + 1; j++) {
        const a = noise(i * 7.3 + 0.5, j * 3.7 + 0.5, 1),
          b = noise(i * 2.9 + 9.5, j * 8.1 + 0.5, 2),
          dx = x / 1.05 - i - 0.5 - a * 0.45,
          dy = y / 0.8 - j - 0.5 - b * 0.45,
          k = Math.exp(-8 * (dx * dx + dy * dy));
        s += k * (0.1 * noise(i * 5.1 + 3.3, j * 4.3 + 7.5) + 0.22 * a * dx + 0.24 * b * dy);
        w += k;
      }
    return s / w;
  },
  THUMBS = (() => {
    const d = dice(31);
    return Array.from({ length: 330 }, () => {
      const r = 0.13 + 0.2 * d(),
        a = d() * 3.14;
      return [
        M - 8 + 20 * d(),
        -6 + 18 * d(),
        1 / r,
        1 / (r * (0.5 + 0.4 * d())),
        Math.cos(a),
        Math.sin(a),
        0.02 + 0.045 * d(),
      ];
    });
  })(),
  bins = new Map(),
  thumbs = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      key = i * 1000 + j;
    if (!bins.has(key))
      bins.set(
        key,
        THUMBS.filter((t) => Math.abs(t[0] - i - 0.5) < 1.2 && Math.abs(t[1] - j - 0.5) < 1.2),
      );
    let z = 0;
    for (const [tx, ty, a, b, c, s, deep] of bins.get(key)) {
      const dx = x - tx,
        dy = y - ty,
        u = (dx * c + dy * s) * a,
        v = (dy * c - dx * s) * b,
        r = u * u + v * v;
      if (r < 5)
        z += deep * (0.45 * Math.exp(-((Math.sqrt(r) - 1.2) ** 2) * 7) * (v > 0 ? 1 : 0.35) - Math.exp(-r * r));
    }
    return z;
  };
/** How much of the ground here is clay: 0 is the grey plain, which crumbles over into it. */
const clayAt = (x, z, y = 0) =>
  ss(
    M - 8.2,
    M - 4.4,
    x + 1.1 * noise(x * 0.8, z * 0.8 + y * 0.5, 6) + 0.5 * noise(x * 2.3, z * 2.3 + y * 2, 2) + 0.9 * Math.max(-2.4, y),
  ) * ss(-4.9, -3.3, z + 0.7 * noise(x * 0.9, z, 12));

const finish = (P, K, Q, I, keep = null) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('kind', new BufferAttribute(new Float32Array(K), 4));
  g.setAttribute('more', new BufferAttribute(new Float32Array(Q), 4));
  g.setIndex(I);
  g.computeVertexNormals();
  // (what was only there for the slopes at the border goes)
  if (keep) g.setIndex(I.filter((_, i) => keep[(i / 3) | 0]));
  return g;
};
/** Steps that are fine between lo and hi, and wider the further they are from there. */
const axis = (a, b, lo, hi, c) => {
  const v = [];
  for (let x = a; x < b;) {
    v.push(x);
    const e = x < lo ? lo - x : x > hi ? x - hi : 0;
    x += c * (1 + Math.min(9, e * 1.8));
  }
  v.push(b);
  return v;
};
/** How far forward the cut face lies here; q: how far in from the edge, R: how round that edge is. With it, what else the clay has to know. */
function relief(x, y, q, R0 = 0, step = 0.06) {
  const [o, k, c, hang] = layers(x, y),
    isLow = 1 - ss(-0.4, 1.9, y),
    brow = ss(M + 0.4, M - 0.5, x) * ss(2.2, 3, y), // the outer edge is big and round, those of the crack are not
    R = R0 || mixn(mixn(0.38, 0.12, isLow), 1.05, Math.min(1, brow)),
    t = Math.min(1, q / R),
    loose = R0 ? 1 : ss(0, 0.25, q),
    left = clayAt(x, 1.6, y) ** 2,
    fine = ss(0.34, 0.1, step),
    lip = mixn(1.585, 1.86, left);
  let z = mixn(FACE, lip, isLow) - R * (1 - Math.sqrt(1 - (1 - t) ** 2)),
    h = 0;
  // broad swellings; each layer thick where it hangs over the next; handfuls and thumbs; folds that run with the layers
  h += 0.2 * noise(x / 2.7, y / 2.3, 1) + 0.05 * fbm(x * 1.1, y * 1.3, 4, 3);
  h += (o < 0 ? 0.13 : 0.19) * hang;
  h += fine * (0.75 * slap(x, y) + thumbs(x, y));
  const inner = Math.min(Math.abs(o), Math.abs(k), 0.7),
    fold = Math.max(0, 1 - Math.abs(noise(x * 0.5 + 2, c * 1.5, 5)) * 4.5) ** 2,
    fold2 = Math.max(0, 1 - Math.abs(noise(x * 0.75 + 9, c * 4.2, 7)) * 3) ** 2;
  h += fine * ss(0.02, 0.25, inner) * (0.1 * fold + 0.045 * fold2 + 0.03 * fbm(x * 2.3, y * 2.7, 6, 2));
  const s = fine * scratch(x, y);
  z += loose * left * h + s;
  const far = Math.max(0, Math.hypot(Math.max(0, x - M - 3) * 0.6, (y - 1.6) * 0.7) - 2.2);
  return {
    z,
    o,
    k,
    c,
    lit:
      (0.6 + 0.5 * Math.exp(-far / 7)) *
      (1 + 0.14 * noise(x * 0.8, y * 0.8, 9)) *
      (1 + 3 * Math.min(0, s)) *
      (1 - 0.3 * fold),
    hue: 0.55 * noise(x * 0.35, c * 0.8, 3),
  };
}
/**
 * A cut sheet of clay, with its edges turned back into the rock.
 * hole: how far in from the edge a place is (negative: not rock). part(i, j): whether this square of the grid belongs to it; one ring of neighbours is made along with it, for the slopes.
 */
async function cut({ xs, ys, D, hole, part = () => true, R = 0, thick = 0, rest }) {
  const nx = xs.length,
    ny = ys.length,
    id = new Int32Array(nx * ny).fill(-1),
    P = [],
    K = [],
    Q = [],
    I = [],
    keep = [],
    at = [],
    edge = [];
  const push = (x, y, z, k, q) => {
    P.push(x, y, z);
    K.push(...k);
    Q.push(...q);
    return P.length / 3 - 1;
  };
  const away = (x, y) => {
    const e = 0.012,
      gx = hole(x + e, y) - hole(x - e, y),
      gy = hole(x, y + e) - hole(x, y - e),
      l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  };
  /** Onto the very edge. */
  const pull = (x, y, times) => {
    let g = [0, 1];
    for (let t = 0; t < times; t++) {
      g = away(x, y);
      const q = hole(x, y);
      x -= g[0] * q;
      y -= g[1] * q;
    }
    return [x, y, away(x, y)];
  };
  const floorOf = (g, y) => (thick ? 0 : ss(0.35, 0.8, -g[1]) * (y < 0.5 ? 1 : 0));
  const put = (i, j) => {
    const n = j * nx + i;
    if (id[n] >= 0) return id[n];
    let x = xs[i],
      y = ys[j],
      q = D[n],
      g = [0, 1];
    const step = Math.min((xs[i + 1] ?? x + 1) - x, (ys[j + 1] ?? y + 1) - y),
      rim = q < step * 0.36;
    if (rim) {
      [x, y, g] = pull(x, y, 4);
      q = Math.max(0, hole(x, y));
    }
    const r = relief(x, y, q, R, step),
      v = push(x, y, r.z, [r.o, r.k, r.lit, r.hue], [q, 0, r.c, clayAt(x, 1.6, y)]);
    at[v] = n;
    if (rim) edge[v] = [...g, floorOf(g, y)];
    return (id[n] = v);
  };
  const isIn = (i, j) => i >= 0 && j >= 0 && i < nx - 1 && j < ny - 1 && part(i, j);
  for (let j = 0; j < ny - 1; j++) {
    if (j % 6 === 0) await rest();
    for (let i = 0; i < nx - 1; i++) {
      const own = isIn(i, j);
      if (!own && !(isIn(i - 1, j) || isIn(i + 1, j) || isIn(i, j - 1) || isIn(i, j + 1))) continue;
      const a = j * nx + i,
        d = [D[a], D[a + 1], D[a + nx + 1], D[a + nx]],
        lim = -0.62 * Math.min(xs[i + 1] - xs[i], ys[j + 1] - ys[j]),
        ok = d.map((v) => v > lim),
        n = ok.filter(Boolean).length;
      if (n < 3 || Math.max(...d) < -lim * 0.08) continue;
      const c = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ]
        .filter((_, q) => ok[q])
        .map((q) => put(...q));
      const z = (v) => P[v * 3 + 2];
      if (n === 3) I.push(...c);
      // (folded along the flatter of the two ways across, or steep folds look stitched)
      else if (Math.abs(z(c[0]) - z(c[2])) < Math.abs(z(c[1]) - z(c[3]))) I.push(c[0], c[1], c[2], c[0], c[2], c[3]);
      else I.push(c[0], c[1], c[3], c[1], c[2], c[3]);
      keep.push(own);
      if (n === 4) keep.push(own);
    }
  }
  // hollows are darker and crests lighter than what is round them
  {
    const z = (i, j) => {
        const v = id[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
        return v < 0 ? null : P[v * 3 + 2];
      },
      dim = [];
    at.forEach((n, v) => {
      const i = n % nx,
        j = (n / nx) | 0,
        me = P[v * 3 + 2];
      let far = 0,
        near = 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0.7, 0.7],
        [-0.7, 0.7],
        [0.7, -0.7],
        [-0.7, -0.7],
      ]) {
        far += (z(i + Math.round(a * 5), j + Math.round(b * 5)) ?? me) - me;
        near += (z(i + Math.round(a * 2), j + Math.round(b * 2)) ?? me) - me;
      }
      dim[v] = Math.min(1.22, Math.max(0.42, 1 - 0.42 * far - 0.5 * near));
    });
    dim.forEach((d, v) => (K[v * 4 + 2] *= edge[v] ? 1 : d));
  }
  const seen = new Map(),
    key = (a, b) => (a < b ? a * 4e5 + b : b * 4e5 + a);
  for (let i = 0; i < I.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = I[i + k],
        b = I[i + ((k + 1) % 3)],
        q = key(a, b);
      seen.set(q, seen.has(q) ? null : [a, b, keep[i / 3]]);
    }
  // (a corner that was left short of the edge is pulled onto it; the borders of the sheet are not edges)
  const settle = (v) => {
      if (edge[v]) return;
      const q = D[at[v]],
        i = at[v] % nx,
        j = (at[v] / nx) | 0;
      if (Math.abs(q) > 1.5 * Math.max((xs[i + 1] ?? 99) - xs[i], (ys[j + 1] ?? 99) - ys[j])) return;
      const [x, y, g] = pull(P[v * 3], P[v * 3 + 1], 5);
      P[v * 3] = x;
      P[v * 3 + 1] = y;
      P[v * 3 + 2] = relief(x, y, 0, R).z;
      edge[v] = [...g, floorOf(g, y)];
    },
    isBorder = ([a, b]) => {
      const [i, j, k, l] = [at[a] % nx, (at[a] / nx) | 0, at[b] % nx, (at[b] / nx) | 0];
      const out = (p, q) => !isIn(p, q) && !(isIn(p - 1, q) || isIn(p + 1, q) || isIn(p, q - 1) || isIn(p, q + 1));
      return (
        (i === k &&
          Math.abs(j - l) === 1 &&
          (out(i, Math.min(j, l)) || out(i - 1, Math.min(j, l))) &&
          D[at[a]] > 0 &&
          D[at[b]] > 0) ||
        (j === l &&
          Math.abs(i - k) === 1 &&
          (out(Math.min(i, k), j) || out(Math.min(i, k), j - 1)) &&
          D[at[a]] > 0 &&
          D[at[b]] > 0)
      );
    };
  const open = [...seen.values()].filter((e) => e && !isBorder(e));
  for (const e of open) e.slice(0, 2).forEach(settle);
  const ROWS = thick ? 4 : 14,
    back = new Map(),
    down = (a) => {
      if (back.has(a)) return back.get(a);
      const [gx, gy, isFloor] = edge[a],
        x = P[a * 3],
        y = P[a * 3 + 1],
        z0 = P[a * 3 + 2],
        [o, k, lit, hue] = K.slice(a * 4, a * 4 + 4),
        c = Q[a * 4 + 2],
        isHole = thick ? 0 : ss(M - 0.2, M + 0.5, x) * (y < 3 ? 1 : 0),
        l = [a];
      for (let r = 1; r <= ROWS; r++) {
        const z = thick ? z0 - thick * (r / ROWS) : z0 + (DEEP - 1 - z0) * (r / ROWS) ** 1.2,
          deep = z0 - z,
          crag = thick
            ? 0.05 * noise(x * 3, y * 3, z * 4)
            : (1 - isFloor) *
              ss(0.1, 0.6, deep) *
              (0.16 * fbm(x * 1.4 + 4, y * 1.4, z * 1.4, 3) - 0.18 * isHole * ss(0.2, 1.3, deep));
        // inside, only what is near the cut or near the mouth has light
        const dark =
          mixn(0.3 + 0.7 * Math.exp(-deep / 1.6), 0.16 + 0.84 * Math.exp(-deep / mixn(0.55, 1.5, isFloor)), isHole) *
          (1 - 0.55 * isHole * ss(M + 5, M + 6.8, x));
        l.push(
          push(
            x + gx * crag,
            y + gy * crag + isFloor * (0.01 * noise(x * 3, z * 3) - 0.004),
            z,
            [
              thick ? o : mixn(o + deep * 0.12, Math.max(o, -0.05) + deep * 0.5, 1 - isFloor),
              thick
                ? k
                : mixn(
                    k,
                    0.5 - deep * 0.55 + 0.2 * noise(x, z * 2, 3),
                    Math.max(isHole * (1 - 0.6 * isFloor), isFloor * 0.8),
                  ),
              thick ? lit * 0.8 : mixn(lit, Math.max(lit, 0.9 * isFloor) * dark, ss(0, 0.2, deep)),
              hue,
            ],
            [deep, isFloor * ss(0, 0.3, deep), c + 0.4 * deep, clayAt(x, z)],
          ),
        );
      }
      back.set(a, l);
      return l;
    };
  await rest();
  for (const e of open)
    if (edge[e[0]] && edge[e[1]]) {
      const A = down(e[0]),
        B = down(e[1]);
      for (let r = 0; r < ROWS; r++) {
        I.push(A[r], A[r + 1], B[r], B[r], A[r + 1], B[r + 1]);
        keep.push(e[2], e[2]);
      }
    }
  if (thick) {
    // a piece has a back, too
    const n = at.length,
      from = P.length / 3,
      m = keep.length;
    for (let v = 0; v < n; v++) {
      const [x, y, z] = P.slice(v * 3, v * 3 + 3);
      push(x, y, z - thick + 0.04 * noise(x * 3, y * 3, 5), K.slice(v * 4, v * 4 + 4), [9, 0, Q[v * 4 + 2], 1]);
    }
    for (let i = 0; i < m; i++) {
      const [a, b, c] = I.slice(i * 3, i * 3 + 3);
      if (a < n && b < n && c < n) {
        I.push(a + from, c + from, b + from);
        keep.push(true);
      }
    }
  }
  return finish(P, K, Q, I, keep);
}

/** The part of the rock that is there twice, with the plug whole and with the way open: [from, to] in x, and in y. */
const DOOR = [M + 4.36, M + 8.3, -0.8, 3];
/** The cut face, and from each of its edges back into the rock: all but the end of the crack, that end while it is shut and when it is open, and the pieces it breaks into. */
export async function face(rest) {
  const xs = axis(M - 9.6, M + 24, M - 8, M + 8.2, 0.105),
    ys = axis(-14, 18.5, -1.9, 7.6, 0.105),
    nx = xs.length,
    ny = ys.length,
    D = new Float32Array(nx * ny),
    E = new Float32Array(nx * ny),
    first = (v, x) => v.findIndex((q) => q >= x),
    [i0, i1, j0, j1] = [first(xs, DOOR[0]), first(xs, DOOR[1]), first(ys, DOOR[2]), first(ys, DOOR[3])],
    isDoor = (i, j) => i >= i0 && i < i1 && j >= j0 && j < j1;
  for (let j = 0; j < ny; j++) {
    if (j % 6 === 0) await rest();
    for (let i = 0; i < nx; i++) {
      const n = j * nx + i,
        x = xs[i],
        y = ys[j];
      // (the outline is a long one: it is not asked where the answer is plain)
      D[n] = x > M + 9 && y < 11 ? 3 : y < -1.5 ? -y : x < M - 1.8 ? -y : air(x, y);
      E[n] = i >= i0 - 2 && i <= i1 + 2 && j >= j0 - 2 && j <= j1 + 2 ? airOpen(x, y) : D[n];
    }
  }
  const grid = { xs, ys, rest };
  const main = await cut({ ...grid, D, hole: air, part: (i, j) => !isDoor(i, j) }),
    shut = await cut({ ...grid, D, hole: air, part: isDoor }),
    open = await cut({ ...grid, D: E, hole: airOpen, part: isDoor }),
    pieces = [];
  /** From corner to corner, like broken bread: the same bends from either side. */
  const torn = (q, r) => {
    if (q[0] > r[0]) return [q, ...torn(r, q).slice(1).reverse()];
    const ex = r[0] - q[0],
      ey = r[1] - q[1],
      at = (t, s) => [q[0] + ex * t - ey * s, q[1] + ey * t + ex * s];
    return [q, at(0.3, 0.05), at(0.62, -0.05)];
  };
  for (const p of PIECES) {
    const shape = outline(p.flatMap((q, i) => torn(q, p[(i + 1) % p.length]))),
      inside = (x, y) => Math.min(-shape(x, y), 0.14 - airOpen(x, y)),
      px = p.map((q) => q[0]),
      py = p.map((q) => q[1]),
      gx = axis(Math.min(...px) - 0.2, Math.max(...px) + 0.2, -1e3, 1e3, 0.105),
      gy = axis(Math.min(...py) - 0.2, Math.max(...py) + 0.2, -1e3, 1e3, 0.105),
      d = new Float32Array(gx.length * gy.length);
    gy.forEach((y, j) => gx.forEach((x, i) => (d[j * gx.length + i] = inside(x, y))));
    const g = await cut({ xs: gx, ys: gy, D: d, hole: inside, R: 0.07, thick: 0.52, rest }),
      mid = [px.reduce((a, b) => a + b) / px.length, py.reduce((a, b) => a + b) / py.length, FACE - 0.2];
    // it takes its clay with it when it moves
    g.setAttribute('rest', g.attributes.position.clone());
    g.translate(-mid[0], -mid[1], -mid[2]);
    pieces.push({ g, mid });
  }
  return { main, shut, open, pieces };
}

/** A sheet of points: at(u, v) gives [place, kind, more]. */
const sheet = (nu, nv, at) => {
  const P = [],
    K = [],
    Q = [],
    I = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const [p, k, q] = at(i / nu, j / nv);
      P.push(...p);
      K.push(...k);
      Q.push(...q);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i,
          b = a + nu + 1;
        I.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  return finish(P, K, Q, I);
};
/** The wall deep in the hole: craggy and nearly black, so that he is the brightest thing in there. */
export const deep = () =>
  sheet(56, 24, (u, v) => {
    const y = -0.25 + 3.4 * v,
      x0 = M + 0.15 + 0.35 * noise(y * 1.7, 7) + 0.14 * noise(y * 5.1, 2) + 0.06 * noise(y * 12, 4), // torn, where the day begins
      x = x0 + (M + 8.05 - x0) * u,
      z = DEEP + 0.3 * fbm(x * 0.7, y * 0.9, 2, 3) + 0.22 * (1 - Math.abs(fbm(x * 1.3 + 5, y * 1.6, 6, 3)) * 2.6);
    return [
      [x, y, Math.min(z, DEEP + 0.55) - 0.9 * ss(M + 0.7, M - 0.1, x + 0.2 * noise(y * 2, 3))],
      [0.4 + 0.3 * noise(x * 0.6, y, 4), -0.4, 0.3, -0.6],
      [9, 0, y * 1.5, 1],
    ];
  });
/** How high the dug-up ground lies here. The two big fists have ploughed it, two furrows each; what they threw out lies behind, on the left. */
const FURROWS = [-0.62, -1.08, -1.95, -2.4];
export const dug = (x, z) => {
  const along = ss(M - 7.4, M - 4.6, x) * ss(M + 0.9, M - 0.7, x),
    behind = ss(M - 8.6, M - 7, x) * ss(M - 4.6, M - 6, x);
  let h = 0;
  for (const [i, f] of FURROWS.entries()) {
    const d = z - f - 0.12 * noise(x * 0.7, i * 7) - 0.03 * Math.sin(x * 5 + i);
    h +=
      0.2 *
        Math.exp(-(((Math.abs(d) - 0.2) / 0.1) ** 2)) *
        (0.6 + 0.5 * noise(x * 2.4, i * 3 + (d > 0 ? 9 : 0)) + 0.3 * noise(x * 6, i, 4)) -
      0.05 * Math.exp(-((d / 0.13) ** 2));
  }
  const rough = 0.09 + 0.09 * fbm(x * 1.3, z * 1.7, 3, 3);
  return (h + rough) * along + behind * (0.2 + 0.5 * Math.max(0, fbm(x * 1.2, z * 1.2, 8, 2))) * ss(0.2, -0.6, z);
};
/** Crumbs of clay, by height: many small ones, close together. */
const crumbs = (x, z) =>
  0.13 * Math.max(0, noise(x * 3.1, z * 3.1, 7) + 0.15) + 0.07 * Math.max(0, noise(x * 6.7, z * 6.7, 9));
export const ploughed = () =>
  sheet(96, 42, (u, v) => {
    const x = M - 9.4 + 10 * u,
      z = 1.45 - 6.2 * v,
      out = ss(1.45, 0.2, z) * ss(-4.7, -3.6, z) * ss(M - 9.4, M - 7.6, x) * ss(M + 0.6, M - 0.6, x),
      edgy = 0.06 * noise(x * 1.7, z * 1.7, 5),
      thrown = 0.25 + ss(-0.2, -0.9, z) * ss(M - 7.6, M - 5.5, x),
      h = (dug(x, z) + crumbs(x, z) * thrown) * out;
    return [
      [x, h - 0.06 * (1 - ss(0.02, 0.1, h + edgy)) + 0.014, z],
      [
        0.12 - 1.1 * fbm(x * 0.8, z * 1.1, 12, 2),
        0.35 + 0.8 * fbm(x * 0.9, z * 1.3, 2, 2),
        0.5 + 1.9 * h,
        -0.4 + 0.5 * noise(x * 0.8, z),
      ],
      [9, 0.4, 3 * h + 0.5 * noise(x, z), clayAt(x, z)],
    ];
  });

const lin = (h) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};
export const U = {
  /** The daylight that gets in at the mouth: 1, and next to nothing when the eye fills it. */ open: uniform(1),
  /** Light from the way on, once the plug has fallen. */ way: uniform(0),
  /** His shadow's place and size, against the daylight. */ hero: uniform(new Vector4(0, -99, 0, 0.4)),
  /** How far the cracks in the plug have got, 0..1. */ crack: uniform(0),
};
/** How far from the nearest crack, as far as they have got: they start at his side of the plug and run on into it. */
const cracks = (p) => {
  const j = vec3(softNoise(p.mul(3.1)), softNoise(p.mul(3.1).add(7)), 0)
      .mul(0.09)
      .add(vec3(softNoise(p.mul(11)), softNoise(p.mul(11).add(5)), 0).mul(0.02)),
    q = p.xy.add(j.xy).toVar(),
    /** how far the cracking has come */ reach = U.crack
      .mul(3.4)
      .sub(abs(p.x.sub(M + 5.1)).add(abs(p.y.sub(1)).mul(0.5)));
  let d = float(9);
  for (const [[ax, ay], [bx, by]] of CRACKS) {
    const ex = bx - ax,
      ey = by - ay,
      w = q.sub(vec2(ax, ay)),
      t = dot(w, vec2(ex, ey))
        .div(ex * ex + ey * ey)
        .clamp(0, 1);
    d = d.min(length(w.sub(vec2(ex, ey).mul(t))));
  }
  return d
    .sub(
      U.crack
        .mul(0.042)
        .add(0.004)
        .mul(smoothstep(0, 0.9, reach)),
    )
    .add(smoothstep(0.02, -0.05, reach));
};
/**
 * The clay of the rock. kind: how far from the ochre, from the dark clay, how much light gets here, its hue. more: how far from the edge, floor or not, its place across the layers, clay or still the pale plain.
 * `breaks`: it can crack. `moves`: a piece of it that has come loose and takes its clay along.
 */
export function clay({ breaks = false, moves = false } = {}) {
  const m = new MeshPhysicalNodeMaterial();
  m.metalness = 0;
  const here = positionWorld,
    p = moves ? varying(attribute('rest', 'vec3')) : positionWorld,
    n = moves ? normalLocal : normalWorld,
    k = varying(attribute('kind', 'vec4')),
    more = varying(attribute('more', 'vec4')),
    SIZE = 2.3,
    // a seam is never a clean line: it goes in and out with the crumbs
    crumb = softNoise(p.mul(7.5)).toVar(),
    speck = softNoise(p.mul(17)).toVar(),
    ragged = crumb.mul(0.022).add(speck.mul(0.01)).toVar(),
    /** where it is wetter, more pitted, better mixed */ some = softNoise(p.mul(vec3(0.95, 1.4, 0.95))).toVar(),
    o = k.x.add(ragged).toVar(),
    x = k.y.add(ragged).toVar(),
    hue = k.w,
    isO = o.lessThan(0),
    isX = x.lessThan(0),
    pick = (a, b, c) => isO.select(a, isX.select(b, c)).toVar(),
    layer = pick(float(LAYERS.indexOf('ochre')), float(LAYERS.indexOf('oxblood')), float(LAYERS.indexOf('brick'))),
    t = tri(p.div(SIZE), n, layer).toVar(),
    fine = tri(p.div(0.71), n, layer).toVar(),
    avg = (l) => vec3(...MEAN[l].map((v) => v + 0.02)),
    mean = pick(avg('ochre'), avg('oxblood'), avg('brick')),
    r = t.rgb.add(0.02).div(mean),
    q = dot(fine.rgb.add(0.02).div(mean), vec3(0.333)),
    grain = mix(vec3(dot(r, vec3(0.333))), r, 0.5)
      .mul(mix(float(1), q, 0.6))
      .pow(vec3(1.25)),
    // streaks that run with the layers: the clay was rolled out, folded, and rolled again
    across = more.z,
    /** (none on the wall deep inside) */ rolled = smoothstep(8.5, 7, more.x),
    streak = softNoise(vec3(p.x.mul(0.8), across.mul(3.6), p.z.mul(0.8)))
      .mul(rolled)
      .toVar(),
    thin = softNoise(vec3(p.x.mul(1.7).add(5), across.mul(11), p.z.mul(1.7)))
      .mul(rolled)
      .mul(smoothstep(-0.3, 0.5, some))
      .toVar(),
    tone = hue.add(streak.mul(0.4)).add(thin.mul(0.1)),
    want = pick(
      mix(lin('#a63c18'), lin('#d27a22'), smoothstep(-0.6, 0.5, tone)),
      mix(lin('#4a1822'), lin('#7a2c3a'), smoothstep(-0.7, 0.6, tone)),
      mix(lin('#74222a'), lin('#b8463a'), smoothstep(-0.7, 0.6, tone)),
    );
  // where two layers meet it is dark and soft under the upper one, and broken
  const near = abs(o).min(abs(x).add(isO.select(9, 0))),
    torn = smoothstep(-0.45, 0.35, some),
    seam = exp(pow(near.div(mix(float(0.01), float(0.03), torn)), 2).negate()).mul(torn.mul(0.5).add(0.45)),
    /** pits as from a crumbly cut */ pore = smoothstep(0.12, 0.62, speck.sub(crumb.mul(0.45))).mul(
      smoothstep(-0.5, 0.2, some).mul(0.6).add(0.4),
    ),
    grey = float(1)
      .sub(smoothstep(0.42, 0.6, more.w.add(t.a.sub(0.5).mul(0.7)).add(crumb.mul(0.2))))
      .toVar();
  let c = want
    .mul(grain)
    .mul(mix(float(0.55), float(1.12), smoothstep(0.15, 0.62, t.a)))
    .mul(float(1).sub(seam.mul(0.62)))
    .mul(float(1).sub(pore.mul(0.55)))
    .mul(float(1).sub(isO.select(exp(o.div(0.12)), float(0)).mul(0.4)))
    .mul(thin.mul(0.08).add(1))
    .mul(k.z);
  const gap = breaks ? cracks(p).toVar() : float(9);
  if (breaks) c = c.mul(smoothstep(0, 0.07, gap).mul(0.85).add(0.15));
  // dry ochre dust settled on upward-facing clay surfaces for a parched desert feel
  const dust = smoothstep(0.38, 0.86, n.y)
    .mul(smoothstep(-0.35, 0.45, crumb))
    .mul(0.32)
    .mul(k.z.min(1))
    .mul(float(1).sub(grey));
  c = mix(c, lin('#d99b64').mul(grain).mul(k.z.min(1)), dust).toVar();
  m.colorNode = mix(c, lin('#dba070').mul(grain).mul(k.z.min(1)), grey);
  const N0 = bumpy(p.div(1.7), n, layer, float(0.075).mul(float(1).sub(grey))),
    N = ridges(streak.mul(0.014).add(thin.mul(0.006)).add(crumb.mul(0.02)).mul(float(1).sub(grey)), N0).toVar();
  m.normalNode = N;
  m.clearcoatNormalNode = N;
  const wet = smoothstep(-0.25, 0.4, some.negate()).mul(rolled).toVar();
  m.roughnessNode = mix(
    clamp(float(0.86).add(float(1).sub(rolled).mul(0.1)).sub(wet.mul(0.08)).add(t.a.sub(0.5).mul(0.14)), 0.74, 0.98),
    float(0.96),
    grey,
  );
  m.clearcoatNode = wet
    .mul(0.05)
    .mul(smoothstep(0.45, 0.7, fine.a))
    .mul(k.z.min(1))
    .mul(float(1).sub(grey));
  m.clearcoatRoughness = 0.68;
  // subtle dry mineral specks rather than plastic-wet specular glints
  const glint = pow(dot(N, vec3(-0.42, 0.55, 0.72).normalize()).max(0), 70)
    .mul(smoothstep(0.48, 0.72, fine.a))
    .mul(wet.mul(0.14).add(0.02))
    .mul(k.z)
    .mul(vec3(1, 0.76, 0.58));
  // the sun at the mouth: warm on the edge all round it, and a way in along floor and wall
  const DAY = vec3(1, 0.5, 0.17),
    inn = here.x.sub(M),
    low = smoothstep(3.1, 1.9, here.y).mul(smoothstep(-0.5, -0.1, here.y)),
    rim = exp(more.x.max(0).div(-0.1))
      .mul(low)
      .mul(exp(abs(inn.sub(0.2)).div(-1.7)))
      .mul(2.6),
    // (his shadow, thrown away from the mouth)
    his = U.hero,
    shade = float(1).sub(
      exp(pow(here.y.sub(his.y).div(his.w.mul(1.3)), 2).negate())
        .mul(smoothstep(-0.1, 0.5, here.x.sub(his.x)))
        .mul(0.6),
    ),
    shaft = exp(inn.max(0).div(-2.3))
      .mul(smoothstep(-0.9, 0.2, inn))
      .mul(low)
      .mul(smoothstep(0.02, 0.5, more.x))
      .mul(U.open)
      .mul(shade)
      .mul(1.7),
    // from the way on: on whatever is turned back into it, and on the edges
    on = exp(abs(here.x.sub(M + 6.6)).div(-1.1))
      .mul(low)
      .mul(U.way)
      .mul(
        smoothstep(0.03, 0.4, more.x)
          .mul(smoothstep(0.8, 0.3, normalWorld.z))
          .mul(moves ? 0.35 : 1)
          .add(exp(more.x.max(0).div(-0.045)).mul(moves ? 0.9 : 0.6)),
      )
      .mul(1.7);
  let glow = mix(c, vec3(dot(c, vec3(0.333))), 0.15)
    .mul(DAY)
    .mul(rim.mul(U.open.mul(0.6).add(0.4)).add(shaft).add(on))
    .mul(3.4)
    .add(glint.mul(1.3).mul(rolled))
    .mul(float(1).sub(grey));
  if (breaks)
    glow = glow.add(
      vec3(1, 0.3, 0.035).mul(
        smoothstep(0.004, -0.012, gap)
          .mul(1.25)
          .add(exp(gap.max(0).div(-0.12)).mul(0.2))
          .mul(smoothstep(0.1, 0.5, U.crack)),
      ),
    );
  m.emissiveNode = glow;
  return grounded(m);
}
