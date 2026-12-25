/** The sleeper itself: one of his own shape, a hundred times over and a thousand times as old. A belly in folds, two arms, three closed eyes, a yawn. After L10. */
// @ts-nocheck
import { AT } from '../canyon/clay';
import { skin, tone as shaded } from '../canyon/shapes';
import { boulder, fbm, join, noise, slab, strand } from '../../sculpt';
import * as level from './level';
const { sin, cos, PI, exp, max, min, sqrt, abs, sign } = Math;
/** Painted by hand, and then without its `band`: this stone has no layers, and pieces can only be joined if they are alike. */
export const tone = (g, f) => {
  shaded(g, f);
  g.deleteAttribute('band');
  return g;
};
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The rolls of its belly, from the ground up: [middle, how high, half as wide, how deep]. */
const ROLLS = [
  [1.4, 4.4, 10.2, 4.3],
  [7.2, 4.8, 8.7, 3.8],
  [13.6, 4.6, 7.7, 3.5],
  [20.4, 5.0, 6.7, 3.4],
];
/** One roll runs softly into the next, and between them there is a fold. */
const girth = (y) => {
  let x = 0,
    z = 0,
    n = 0;
  for (const [m, h, w, d] of ROLLS) {
    const e = 1 - ((y - m) / h) ** 2;
    if (e <= 0) continue;
    x += (w * sqrt(e)) ** 5;
    z += (d * sqrt(e)) ** 5;
    n = max(n, e);
  }
  return [x ** (1 / 5), z ** (1 / 5), n];
};
export const MID = 2.5,
  TOP = 25.35;
/** Moss colour runs down from every ledge; the weather side is paler. */
export const weather = (x, y, z, ny, fold) => {
  const n = 0.94 + 0.3 * fbm(x * 0.35, y * 0.35, z * 0.35) + 0.12 * noise(x * 1.4, y * 1.4, z),
    s = n * fold,
    green = smooth(0.35, 0.85, ny + 0.5 * fbm(x * 0.5, y * 0.5, z * 0.5 + 4)) * 0.75,
    violet = 0.5 + 0.5 * noise(x * 0.22, y * 0.22, 7);
  return [
    (1.04 - 0.3 * green) * s,
    (0.95 + 0.04 * green + 0.05 * (1 - violet)) * s,
    (1.0 + 0.06 * violet - 0.62 * green) * s,
  ];
};
export function body(cols = 150, rows = 120) {
  const g = skin(
    cols,
    rows,
    (u, t) => {
      const y = -1.4 + (TOP + 1.4) * (1 - (1 - t) ** 1.12),
        a = u * 2 * PI,
        [w, d, e] = girth(min(y, TOP - 0.001)),
        c = cos(a),
        s = sin(a),
        q = 1 + 0.045 * noise(c * 2 + 3, y * 0.22, s * 2) + 0.02 * noise(c * 5, y * 0.6, s * 5);
      return [MID + sign(c) * abs(c) ** 0.92 * w * q, y, -5.1 + sign(s) * abs(s) ** 0.9 * d * q, e];
    },
    { shut: true, flip: true, push: (x, y, z) => 0.16 * fbm(x * 0.5, y * 0.5, z * 0.5) },
  );
  return tone(g, (x, y, z, ny, e) => weather(x, y, z, ny, 0.5 + 0.5 * smooth(0.05, 0.42, e)));
}
export function arms() {
  const out = [];
  for (const k of [-1, 1]) {
    const g = strand(
      [
        [MID + k * 5.9, 17.2, -5.6],
        [MID + k * 8.6, 13.0, -5.0],
        [MID + k * 10.3, 8.0, -4.2],
        [MID + k * 9.4, 2.6, k < 0 ? -4.8 : -3.1],
        [MID + k * 7.4, 0.55, k < 0 ? -4.0 : -2.3],
      ],
      (t) => 1.25 + 0.5 * sin(PI * min(1, t * 1.15)) + 0.12 * sin(t * 19) * smooth(0.5, 0.9, t),
      { sides: 30, step: 0.28, bark: 0.02, seed: 4 + k },
    );
    g.deleteAttribute('uv');
    out.push(tone(g, (x, y, z, ny) => weather(x, y, z, ny, 1)));
    for (const j of [0, 1, 2]) {
      const f = boulder([0.66, 0.55, 1.05], { seed: 3 + j + k, rough: 0.05, detail: 18 });
      f.rotateY(k * (0.1 + 0.25 * j));
      f.translate(MID + k * ((k < 0 ? 5.6 : 6.4) + 1.02 * j), 0.42, (k < 0 ? -2.9 : -1.4) - 0.18 * j);
      out.push(tone(f, (x, y, z, ny) => weather(x, y, z, ny, 0.6 + 0.4 * smooth(0, 0.6, y))));
    }
  }
  return join(out);
}
/** Its eyes: [x, y, how big, how far the lid's edge hangs to one side]. */
export const EYES = [
  [MID - 4.9, 25.4, 1.55, -0.22],
  [MID + 0.1, 28.3, 1.9, 0.04],
  // the right one hangs forward: behind it there is room for him
  [MID + 4.9, 25.6, 1.45, 0.24, 1.15],
];
/** A ball under a heavy lid: the upper half lies over the lower one, and the line between is dark. */
export function eye([x, y, r, tilt, z = -4.7], n) {
  const line = (c) => -0.2 + tilt * c;
  const g = skin(
    n,
    Math.round(n * 0.75),
    (u, t) => {
      const a = u * 2 * PI,
        b = (t - 0.5) * PI,
        X = cos(b) * cos(a),
        Y = sin(b),
        Z = cos(b) * sin(a),
        over = Y - line(X) - 0.05 * sin(X * 5 + r),
        k =
          (over > 0 ? 1.075 - 0.02 * smooth(0, 0.3, over) : 0.97 - 0.2 * exp(over / 0.07)) +
          0.02 * noise(X * 2, Y * 2, Z * 2 + r);
      return [x + X * r * k, y + Y * r * k, z + Z * r * k, over];
    },
    { shut: true, flip: true },
  );
  return tone(g, (X, Y, Z, ny, over) =>
    weather(X, Y, Z, ny, over > 0 ? 1 - 0.25 * exp(-over / 0.06) : 1 - 0.95 * exp(over / 0.16)),
  );
}
export function eyes(n = 54) {
  return join(
    EYES.flatMap((e) => {
      const [x, y, r, , z] = e,
        s = strand(
          z
            ? [
                [5.2, 22.6, -3],
                [6.5, 23.5, 0.1],
                [7.2, 24.2, z],
                [x, y - r * 0.6, z],
              ]
            : [
                [MID + (x - MID) * 0.5, 22.4, -5.2],
                [MID + (x - MID) * 0.8, 23.8, -5],
                [x, y - r * 0.7, -4.8],
              ],
          (t) => (z ? 0.66 : 1.05) - (z ? 0.14 : 0.45) * t + 0.07 * sin(t * 24),
          { sides: 18, step: 0.2, bark: 0.02, seed: 2 },
        );
      s.deleteAttribute('uv');
      return [...(e === EYES[1] ? [] : [eye(e, n)]), tone(s, (X, Y, Z, ny) => weather(X, Y, Z, ny, 0.85))];
    }),
  );
}
/** The yawn: he goes in there. */
export const YAWN = { x: 2.6, y: 24.75, r: 2.0 };
export function lips() {
  const g = strand(
    Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * PI * 2;
      return [YAWN.x + cos(a) * YAWN.r * 1.04, YAWN.y + sin(a) * YAWN.r, -2.0 - 0.25 * abs(cos(a))];
    }),
    (t) => 0.4 + 0.05 * noise(t * 9, 2) + 0.05 * sin(t * PI),
    { sides: 18, step: 0.14, bark: 0.03, seed: 7 },
  );
  g.deleteAttribute('uv');
  return tone(g, (x, y, z, ny) => weather(x, y, z, ny * 0.5, 0.95));
}
export function teeth() {
  return join(
    [
      [YAWN.x - 0.46, 0.06],
      [YAWN.x + 0.5, -0.05],
    ].map(([x, tilt], i) => {
      const g = slab({
        edge: [
          [-0.42, 0.62],
          [0.42, 0.62],
          [0.43, -0.3],
          [0.36, -0.46],
          [-0.36, -0.46 + 0.05 * i],
          [-0.43, -0.3],
        ],
        front: 0.22,
        back: -0.22,
        round: 0.14,
        cell: 0.07,
        dents: 0.03,
        dent: 0.3,
        seed: 3 + i,
        band: () => 0,
      });
      g.rotateZ(tilt);
      g.translate(x, YAWN.y + 1.42, -1.75);
      return tone(g, (X, Y, Z) => {
        const s = 0.95 + 0.3 * fbm(X * 3, Y * 3, Z);
        return [2.0 * s, 1.85 * s, 1.45 * s];
      });
    }),
  );
}
/** A terrace: a fold that hangs over. Its top is trodden pale, right to the rim: what is pale can be stood on. */
export function terrace(path, to, z0, z1 = -3.4, seed = 1) {
  const a = path[0],
    b = path[path.length - 1],
    h = a[1] - to,
    top = (x) => {
      let i = 0;
      while (i < path.length - 2 && x > path[i + 1][0]) i++;
      const [p, q] = [path[i], path[i + 1]],
        t = min(1, max(0, (x - p[0]) / (q[0] - p[0])));
      return p[1] + (q[1] - p[1]) * t;
    };
  const g = slab({
    edge: [
      [a[0] + 0.02, a[1] - 0.06],
      ...path.slice(1, -1).map((p) => p),
      [(a[0] + b[0]) / 2, top((a[0] + b[0]) / 2)],
      [b[0] - 0.02, b[1] - 0.06],
    ]
      .sort((p, q) => p[0] - q[0])
      .filter((p, i, l) => !i || p[0] - l[i - 1][0] > 0.3)
      .concat([
        [b[0] + 0.3, b[1] - 0.4],
        [b[0] - 0.3, b[1] - h * 0.75],
        [b[0] - 1.1, top(b[0] - 1.1) - h * 1.1],
        [b[0] - (b[0] - a[0]) * 0.3, top(b[0] - (b[0] - a[0]) * 0.3) - h * 1.25],
        [a[0] + (b[0] - a[0]) * 0.3, top(a[0] + (b[0] - a[0]) * 0.3) - h * 1.25],
        [a[0] + 1.1, top(a[0] + 1.1) - h * 1.1],
        [a[0] + 0.3, a[1] - h * 0.75],
        [a[0] - 0.3, a[1] - 0.4],
      ]),
    front: z0,
    back: z1,
    round: min(0.5, h * 0.55),
    cell: 0.13,
    dents: 0.03,
    dent: 0.7,
    heave: 0.1,
    wave: 2.5,
    seed,
    band: (x, y) => AT.ground + max(0, top(x) - y),
  });
  const P = g.attributes.position,
    N = g.attributes.normal;
  // the top is exactly where the rules have it
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      t = top(x),
      k = min(1, max(0, t - y - 0.35) / h);
    // its belly curves back under it, like a bowl's
    if (P.getZ(i) > 0) P.setZ(i, P.getZ(i) * (1 - 0.75 * k * k));

    if (N.getY(i) > 0.75 && abs(y - t) < 0.3) P.setY(i, y + (t - y) * 0.85);
  }
  g.computeVertexNormals();
  return tone(g, (x, y, z, ny, band) => {
    const rag = 0.05 * noise(x * 2.1, z * 2.1, seed) + 0.03 * noise(x * 6, z * 6),
      pale = smooth(0.46, 0.34, band + rag),
      s = 0.92 + 0.2 * fbm(x * 0.9, y * 0.9, z * 0.9),
      under = 0.5 + 0.26 * smooth(h * 1.2, 0.2, band),
      line = 1 - 0.55 * exp(-(((band + rag - 0.44) / 0.05) ** 2)),
      back = 1 - 0.55 * smooth(-1.5, -3.2, z);
    return [
      (2.35 * pale + 0.98 * under * (1 - pale)) * s * line * back,
      (2.15 * pale + 0.9 * under * (1 - pale)) * s * line * back,
      (1.75 * pale + 0.98 * under * (1 - pale)) * s * line * back,
    ];
  });
}
export const pathOf = (id) => level.shell.ledges.find((l) => l.id === id).path;
