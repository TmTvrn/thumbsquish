/**
 * The rock at the end of the chase, after E2a: sweeping layers of oxblood, brick and ochre that all run together at the crack. It is cut open in front, like the cave (../cave/rock.ts), so that the hole is seen from the side:
 * the big one jammed outside, its eye coming in, and him at the back of it.
 * One sheet for the cut face with its edges turned back into the rock, one for the wall deep in the hole, and the ground before it, dug up by whoever tries to get in.
 * Every point knows how far it is from the ochre and from the dark clay, so the seams stay sharp however coarse the mesh is.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Color, MeshPhysicalNodeMaterial, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { curve, fbm, noise, outline } from '../../sculpt';
import { LAYERS, MEAN } from '../../materials/textures';
import { tri } from '../../materials/matter';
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
  mix,
  normalWorld,
  positionWorld,
  pow,
  smoothstep,
  uniform,
  varying,
  vec3,
} = TSL as any;
const ss = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mixn = (a, b, t) => a + (b - a) * t;
const M = CRACK.u,
  /** z of the cut face above the crack, and of the ground under it, which comes as far forward as the grey does */ FACE = 0.95,
  LIP = 1.86,
  /** the wall deep in the hole */ DEEP = -2.35;

/** Where the crack's roof is seen, from its mouth to its end. */
const ROOF = [
  [M + 0.02, 2.08],
  [M + 0.7, 2.06],
  [M + 1.7, 2.2],
  [M + 2.9, 2.48],
  [M + 4.1, 2.56],
  [M + 5.2, 2.3],
  [M + 6.2, 2.12],
  [M + 7, 1.8],
  [M + 7.5, 1.2],
  [M + 7.45, 0.5],
  [M + 7.1, 0.02],
];
/** The rock's outer edge, from its foot under the ground up over its brow, which hangs out over the crack. */
const FOOT = [
    [M - 1.7, 0.03],
    [M - 2.5, -0.06],
    [M - 2.85, -0.4],
    [M - 2.3, -0.95],
    [M - 1.75, -1.35],
    [M - 1.9, -2.2],
    [M - 1.4, -3],
    [M - 1.6, -4.4],
    [M - 1.1, -14],
  ],
  BROW = [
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
const line = (p) => curve(p, 0.1, false);
/** Everything that is not rock. */
const air = outline([
  ...line(BROW),
  ...line(ROOF),
  ...line([[M + 7.1, 0], [M + 4, 0], [M + 1, 0], [M, 0.02], ...FOOT]),
  [M - 40, -14],
  [M - 40, 19],
]);

/** The layers: [to, which], counted outwards from the crack, above it and below it. o ochre, b brick, x oxblood. */
const UP = [
    [0.62, 'o'],
    [2.1, 'b'],
    [2.5, 'x'],
    [3.5, 'o'],
    [5.5, 'b'],
    [6.4, 'x'],
    [7.5, 'o'],
    [10, 'b'],
    [10.8, 'o'],
    [99, 'x'],
  ],
  // (the same as above it as far as the first ochre, for round the end of the crack they are one)
  DOWN = [
    [0.62, 'o'],
    [2.1, 'b'],
    [2.5, 'x'],
    [3.5, 'o'],
    [5.6, 'b'],
    [6.2, 'x'],
    [7.8, 'o'],
    [99, 'b'],
  ];
/** About how high the roof of the crack is here; past its end the layers above and below run into each other round it. */
const roofAt = (x) => 2.05 + 0.46 * ss(M + 0.5, M + 3.4, x) - 1.46 * ss(M + 4, M + 8.8, x);
/** Where a place lies in the fan of layers, counted from the crack: [above it, below it]. They are thin where they meet at the mouth, and open to the right; round the far end of the crack they go in rings. */
const fan = (x, y) => {
  const wx = x + 0.3 * noise(x * 0.45, y * 0.45, 3),
    wy = y + 0.34 * noise(x * 0.38 + 4, y * 0.42, 1) + 0.07 * noise(x * 1.7, y * 1.7, 2),
    out = Math.max(0, wx - M + 1.6),
    above = 0.42 + 0.17 * out,
    below = 0.52 + 0.03 * out,
    ring = x > M + 4 ? ((air(x, y) + wy - y) * ss(M + 4, M + 6.6, x)) / mixn(below, above, ss(0, 2, y)) : -9;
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
  let from = -9;
  for (const [b, what] of n ? DOWN : UP) {
    if (what !== 'b') to[what] = Math.min(to[what], Math.max(from - a, a - b) * k);
    from = b;
  }
  return [to.o, to.x, n ? -a : a];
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

const finish = (P, K, Q, I) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('kind', new BufferAttribute(new Float32Array(K), 4));
  g.setAttribute('more', new BufferAttribute(new Float32Array(Q), 3));
  g.setIndex(I);
  g.computeVertexNormals();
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

/** The cut face, and from each of its edges back into the rock. */
export async function face(rest) {
  const xs = axis(M - 3.1, M + 24, M - 3.1, M + 8, 0.062),
    ys = axis(-14, 18.5, -2.2, 8.4, 0.062),
    nx = xs.length,
    ny = ys.length,
    D = new Float32Array(nx * ny),
    id = new Int32Array(nx * ny).fill(-1),
    P = [],
    K = [],
    Q = [],
    I = [],
    edge = [];
  // (the outline is a long one: far from every edge its distance is only asked for here and there)
  for (let j = 0; j < ny; j++) {
    if (j % 6 === 0) await rest();
    for (let i = 0; i < nx; i++) D[j * nx + i] = xs[i] > M + 9 && ys[j] < 11 ? 3 : air(xs[i], ys[j]);
  }
  const push = (x, y, z, k, q) => {
    P.push(x, y, z);
    K.push(...k);
    Q.push(...q);
    return P.length / 3 - 1;
  };
  const away = (x, y) => {
    const e = 0.012,
      gx = air(x + e, y) - air(x - e, y),
      gy = air(x, y + e) - air(x, y - e),
      l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  };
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
      for (let t = 0; t < 4; t++) {
        g = away(x, y);
        x -= g[0] * q;
        y -= g[1] * q;
        q = air(x, y);
      }
      g = away(x, y);
      q = Math.max(0, q);
    }
    const [o, k, c] = layers(x, y),
      isLow = 1 - ss(-0.4, 1.9, y),
      brow = ss(M + 0.4, M - 0.5, x) * ss(2.2, 3, y) + 0.25 * ss(0, -0.6, y), // the outer edges are big and round, those of the crack are not
      R = mixn(mixn(0.38, 0.12, isLow), 1.05, Math.min(1, brow)),
      t = Math.min(1, q / R),
      inner = Math.min(Math.abs(o), Math.abs(k), 0.7),
      loose = ss(0, 0.25, q);
    let z = mixn(FACE, LIP, isLow) - R * (1 - Math.sqrt(1 - (1 - t) ** 2));
    // broad swellings; each layer round between its seams; long folds that run with them; and handfuls of clay slapped on
    z += loose * (0.2 * noise(x / 2.7, y / 2.3, 1) + 0.05 * fbm(x * 1.1, y * 1.3, 4, 3));
    z += (o < 0 ? 0.06 : k < 0 ? 0.03 : 0.15) * ss(0, 0.24, inner) + 0.08 * ss(0, 0.6, inner);
    const fold = 1 - Math.abs(noise(x * 0.5 + 2, c * 1.55, 5)) * 5;
    z +=
      loose *
      ss(0.03, 0.25, inner) *
      (0.1 * Math.max(0, fold) ** 2 + 0.05 * noise(x * 0.9, c * 3.6, 8) + 0.028 * fbm(x * 2.3, y * 2.7, 6, 2));
    const s = scratch(x, y);
    z += s;
    const far = Math.max(0, Math.hypot(Math.max(0, x - M - 3) * 0.6, (y - 1.6) * 0.7) - 2.2),
      lit =
        (0.62 + 0.5 * Math.exp(-far / 7)) *
        (1 + 0.14 * noise(x * 0.8, y * 0.8, 9)) *
        (1 + 3.4 * Math.min(0, s)) *
        (1 - 0.28 * ss(0.4, 2.4, fold < 0 ? -fold * 0.4 : 0)),
      v = push(
        x,
        y,
        z,
        [o, k, lit, 0.55 * noise(x * 0.35, c * 0.8, 3)],
        [q, 0, ss(0.08, 0.4, fbm(x * 0.7, y * 1.1, 5, 3))],
      );
    if (rim) edge[v] = [...g, ss(0.35, 0.8, -g[1]) * (y < 0.5 ? 1 : 0)];
    return (id[n] = v);
  };
  for (let j = 0; j < ny - 1; j++) {
    if (j % 6 === 0) await rest();
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i,
        d = [D[a], D[a + 1], D[a + nx + 1], D[a + nx]],
        lim = -0.62 * Math.min(xs[i + 1] - xs[i], ys[j + 1] - ys[j]),
        ok = d.map((v) => v > lim),
        n = ok.filter(Boolean).length;
      if (n < 3 || Math.max(...d) < -lim * 0.08) continue;
      const C = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ]
        .filter((_, q) => ok[q])
        .map((q) => put(...q));
      if (n === 3) I.push(...C);
      else if ((i + j) & 1) I.push(C[0], C[1], C[2], C[0], C[2], C[3]);
      else I.push(C[0], C[1], C[3], C[1], C[2], C[3]);
    }
  }
  const seen = new Map(),
    key = (a, b) => (a < b ? a * 4e5 + b : b * 4e5 + a);
  for (let i = 0; i < I.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = I[i + k],
        b = I[i + ((k + 1) % 3)],
        q = key(a, b);
      seen.set(q, seen.has(q) ? null : [a, b]);
    }
  // (a corner that was left short of the edge is pulled onto it)
  const settle = (v) => {
    if (edge[v]) return;
    let [x, y] = [P[v * 3], P[v * 3 + 1]],
      g = [0, 1];
    if (Math.abs(air(x, y)) > 0.8) return;
    for (let t = 0; t < 5; t++) {
      g = away(x, y);
      const q = air(x, y);
      x -= g[0] * q;
      y -= g[1] * q;
    }
    P[v * 3] = x;
    P[v * 3 + 1] = y;
    P[v * 3 + 2] -= 0.05;
    edge[v] = [...g, ss(0.35, 0.8, -g[1]) * (y < 0.5 ? 1 : 0)];
  };
  for (const e of seen.values()) if (e) e.forEach(settle);
  const ROWS = 14,
    back = new Map(),
    down = (a) => {
      if (back.has(a)) return back.get(a);
      const [gx, gy, isFloor] = edge[a],
        x = P[a * 3],
        y = P[a * 3 + 1],
        z0 = P[a * 3 + 2],
        [o, k, lit, hue] = K.slice(a * 4, a * 4 + 4),
        isHole = ss(M - 0.2, M + 0.5, x) * (y < 3 ? 1 : 0),
        l = [a];
      for (let r = 1; r <= ROWS; r++) {
        const z = z0 + (DEEP - 1 - z0) * (r / ROWS) ** 1.2,
          deep = z0 - z,
          crag =
            (1 - isFloor) *
            ss(0.1, 0.6, deep) *
            (0.16 * fbm(x * 1.4 + 4, y * 1.4, z * 1.4, 3) - 0.18 * isHole * ss(0.2, 1.3, deep));
        // inside, only what is near the cut or near the mouth has light
        const dark =
          mixn(0.3 + 0.7 * Math.exp(-deep / 1.6), 0.16 + 0.84 * Math.exp(-deep / mixn(0.55, 1.5, isFloor)), isHole) *
          (1 - 0.55 * isHole * ss(M + 5, M + 6.8, x));
        l.push(
          push(
            x + gx * crag,
            y + gy * crag + isFloor * 0.01 * noise(x * 3, z * 3),
            z,
            [
              mixn(o + deep * 0.12, Math.max(o, -0.05) + deep * 0.5, 1 - isFloor),
              mixn(k, 0.5 - deep * 0.55 + 0.2 * noise(x, z * 2, 3), isHole * (1 - 0.6 * isFloor)),
              mixn(lit, lit * dark, ss(0, 0.2, deep)),
              hue,
            ],
            [deep, isFloor * ss(0, 0.3, deep), ss(0, 0.3, fbm(x * 0.8, y, z, 2))],
          ),
        );
      }
      back.set(a, l);
      return l;
    };
  await rest();
  for (const e of seen.values())
    if (e && edge[e[0]] && edge[e[1]]) {
      const A = down(e[0]),
        C = down(e[1]);
      for (let r = 0; r < ROWS; r++) I.push(A[r], A[r + 1], C[r], C[r], A[r + 1], C[r + 1]);
    }
  return finish(P, K, Q, I);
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
  sheet(96, 40, (u, v) => {
    const x = M - 0.05 + 8.1 * u,
      y = -0.25 + 3.4 * v,
      z = DEEP + 0.3 * fbm(x * 0.7, y * 0.9, 2, 3) + 0.22 * (1 - Math.abs(fbm(x * 1.3 + 5, y * 1.6, 6, 3)) * 2.6);
    return [
      [x, y, Math.min(z, DEEP + 0.55) - 0.9 * ss(M + 0.7, M - 0.1, x + 0.2 * noise(y * 2, 3))],
      [0.4 + 0.3 * noise(x * 0.6, y, 4), -0.4, 0.3, -0.6],
      [9, 0, ss(0.1, 0.4, fbm(x, y * 1.4, 8, 2))],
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
  return (h + rough) * along + behind * (0.2 + 0.7 * Math.max(0, fbm(x * 1.6, z * 1.6, 8, 3))) * ss(0.2, -0.6, z);
};
export const ploughed = () =>
  sheet(120, 46, (u, v) => {
    const x = M - 9 + 9.6 * u,
      z = 0.9 - 4.6 * v,
      out = ss(0.9, -0.2, z) * ss(-3.7, -3.1, z) * ss(M - 9, M - 8, x),
      edgy = 0.06 * noise(x * 1.7, z * 1.7, 5),
      h = dug(x, z) * out;
    return [
      [x, h - 0.05 * (1 - ss(0.02, 0.09, h + edgy)) + 0.012, z],
      [0.5, 0.35 + 0.8 * fbm(x * 0.9, z * 1.3, 2, 2), 0.45 + 1.7 * h, -0.55 + 0.4 * noise(x * 0.8, z)],
      [9, 0, 0.3],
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
};
/** The clay of the rock. kind: how far from the ochre, from the dark clay, how much light gets here, its hue. more: how far from the edge, floor or not, wet. */
export function clay() {
  const m = new MeshPhysicalNodeMaterial();
  m.metalness = 0;
  const p = positionWorld,
    n = normalWorld,
    k = varying(attribute('kind', 'vec4')),
    more = varying(attribute('more', 'vec3')),
    SIZE = 2.1,
    o = k.x.toVar(),
    x = k.y.toVar(),
    hue = k.w,
    isO = o.lessThan(0),
    isX = x.lessThan(0),
    pick = (a, b, c) => isO.select(a, isX.select(b, c)).toVar(),
    layer = pick(float(LAYERS.indexOf('ochre')), float(LAYERS.indexOf('oxblood')), float(LAYERS.indexOf('brick'))),
    t = tri(p.div(SIZE), n, layer).toVar(),
    avg = (l) => vec3(...MEAN[l].map((v) => v ** 2.2 + 0.02)),
    r = t.rgb.add(0.02).div(pick(avg('ochre'), avg('oxblood'), avg('brick'))),
    grain = mix(vec3(dot(r, vec3(0.333))), r, 0.5).pow(vec3(1.35)),
    want = pick(
      mix(lin('#b06a12'), lin('#d08d1c'), smoothstep(-0.5, 0.4, hue)),
      mix(lin('#561c27'), lin('#782a36'), smoothstep(-0.5, 0.4, hue)),
      mix(lin('#7d2830'), lin('#a63a32'), smoothstep(-0.5, 0.4, hue)),
    );
  // where two layers meet, the upper one hangs over a dark line, and its own edge catches the light
  const near = abs(o).min(abs(x).add(isO.select(9, 0))),
    seam = exp(pow(near.div(mix(float(0.01), float(0.036), smoothstep(0.3, 0.7, t.a))), 2).negate()),
    lip = exp(pow(near.sub(0.05).div(0.025), 2).negate()).mul(isO.select(0.2, 0.9)),
    c = want
      .mul(grain)
      .mul(mix(float(0.6), float(1.08), smoothstep(0.15, 0.6, t.a)))
      .mul(float(1).sub(seam.mul(0.5)))
      .mul(lip.mul(0.3).add(1))
      .mul(float(1).sub(isO.select(exp(o.div(0.1)), float(0)).mul(0.4)))
      .mul(k.z)
      .toVar();
  m.colorNode = c;
  const N = bumpy(p.div(SIZE * 0.72), n, layer, 0.05).toVar();
  m.normalNode = N;
  m.clearcoatNormalNode = N;
  m.roughnessNode = clamp(float(0.66).sub(more.z.mul(0.2)).add(t.a.sub(0.5).mul(0.3)), 0.2, 1);
  m.clearcoatNode = more.z
    .mul(0.4)
    .mul(smoothstep(0.4, 0.65, t.a))
    .add(0.05)
    .mul(k.z);
  m.clearcoatRoughness = 0.26;
  // the day at the mouth: warm on the edge all round it, and a little way in along floor and wall
  const DAY = vec3(1, 0.56, 0.2),
    inn = p.x.sub(M),
    low = smoothstep(3.1, 1.9, p.y).mul(smoothstep(-0.5, -0.1, p.y)),
    rim = exp(more.x.max(0).div(-0.09))
      .mul(low)
      .mul(exp(abs(inn.sub(0.35)).div(-1.5)))
      .mul(1.7),
    // (his shadow, thrown away from the mouth)
    his = U.hero,
    shade = float(1).sub(
      exp(pow(p.y.sub(his.y).div(his.w.mul(1.3)), 2).negate())
        .mul(smoothstep(-0.1, 0.5, p.x.sub(his.x)))
        .mul(0.6),
    ),
    shaft = exp(inn.max(0).div(-1.9))
      .mul(smoothstep(-0.9, 0.2, inn))
      .mul(low)
      .mul(smoothstep(0.02, 0.5, more.x))
      .mul(U.open)
      .mul(shade)
      .mul(1.25),
    on = exp(abs(p.x.sub(M + 6.7)).div(-0.8))
      .mul(low)
      .mul(U.way)
      .mul(1.5);
  m.emissiveNode = mix(c, vec3(dot(c, vec3(0.333))), 0.15)
    .mul(DAY)
    .mul(rim.mul(U.open.mul(0.6).add(0.4)).add(shaft).add(on))
    .mul(3.4);
  return grounded(m);
}
