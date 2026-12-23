/** src/pot/cast/draw.ts: the things a scratching hand knows how to draw: him, a child, a hand, pots, blobs. All stand on y = 0 around x = 0. */
import { arc, curve, line, type Drawing, type Stroke } from './scratch';

export const W = 0.026;
const at = (d: Drawing, x: number, y: number, a = 0, kx = 1, ky = kx): Drawing => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return d.map((q) => ({
    ...q,
    p: q.p.map((_, i) => {
      const X = q.p[i & ~1] * kx,
        Y = q.p[i | 1] * ky;
      return i & 1 ? y + X * s + Y * c : x + X * c - Y * s;
    }),
  }));
};
export { at };
export const dot = (x: number, y: number, r: number): Stroke => ({
  p: arc(x, y, r * 0.42, r * 0.42, 0, 6.6),
  w: r * 0.62,
  e: 1,
});
/** Something filled in with quick slanting strokes. */
export const hatch = (x: number, y: number, rx: number, ry: number, n = 5, w = W * 0.7, d = 0.75): Drawing =>
  Array.from({ length: n }, (_, i) => {
    const u = ((i + 0.5) / n) * 2 - 1,
      h = Math.sqrt(1 - u * u) * 0.86;
    return { p: [x + u * rx + h * rx * 0.25, y + h * ry, x + u * rx, y, x + u * rx - h * rx * 0.25, y - h * ry], w, d };
  });
export const blob = (x: number, y: number, r: number, sq = 0, w = W): Drawing => {
  const a = r * (1 + 0.5 * sq),
    b = r * (1 - 0.45 * sq);
  return [
    {
      p: curve(
        [
          x - a,
          y - b * 0.2,
          x - a * 0.6,
          y + b * 0.8,
          x + a * 0.15,
          y + b,
          x + a * 0.85,
          y + b * 0.5,
          x + a,
          y - b * 0.35,
          x + a * 0.5,
          y - b,
          x - a * 0.55,
          y - b * 0.95,
        ],
        0.036,
        true,
      ),
      w,
    },
    ...hatch(x, y, a * 0.8, b * 0.8, 4),
  ];
};
export const ticks = (
  x: number,
  y: number,
  n: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  w = W * 0.8,
): Drawing =>
  Array.from({ length: n }, (_, i) => {
    const a = n < 2 ? a0 : a0 + ((a1 - a0) * i) / (n - 1);
    return { p: line(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1), w };
  });
export const dashes = (q: number[], on = 0.09, off = 0.075, w = W * 0.8, d = 0.8): Drawing => {
  const p = curve(q, 0.02),
    out: Drawing = [];
  let cur: number[] = [],
    l = 0;
  for (let i = 0; i < p.length; i += 2) {
    if (i) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (l % (on + off) < on) cur.push(p[i], p[i + 1]);
    else if (cur.length) {
      if (cur.length > 3) out.push({ p: cur, w, d });
      cur = [];
    }
  }
  if (cur.length > 3) out.push({ p: cur, w, d });
  return out;
};

export interface SquishOpts {
  /** pressed flat 0..1 */ sq?: number;
  /** pulled tall */ st?: number;
  lean?: number;
  dir?: number;
  /** where the eyes look */ lx?: number;
  ly?: number;
  /** lids 0 open .. 1 shut */ lid?: number;
  /** -1 sad .. 1 happy */ m?: number;
  /** mouth open 0..1 */ o?: number;
  /** arms: where the hands are, left then right, or nothing */ hands?: [number, number, number, number];
  run?: number;
  k?: number;
  w?: number;
  d?: number;
  eyes?: number;
}
/** Thumbsquish, as he would be drawn by whoever made him. */
export function squish(x: number, y: number, o: SquishOpts = {}): Drawing {
  const q = o.sq ?? 0,
    st = o.st ?? 0,
    h = 0.56 * (1 - 0.66 * q) * (1 + 0.45 * st),
    w = 0.36 * (1 + 0.62 * q) * (1 - 0.22 * st),
    S = o.w ?? W,
    d: Drawing = [],
    ln = (o.lean ?? 0) * 0.35,
    L = (v: number) => ln * (v / 0.6),
    dir = o.dir ?? 1,
    r = 0.115,
    sp = 1 + 0.5 * q,
    up = 0.2 * (1 - 0.72 * q) * (1 + 0.6 * st);
  const step = o.run === undefined ? 0 : Math.sin(o.run * 6.283),
    y0 = o.run === undefined ? 0 : 0.05 * Math.abs(Math.cos(o.run * 6.283));
  d.push({
    p: curve(
      [
        -w * 0.92,
        0.02 + y0,
        -w * 1.02,
        h * 0.3 + y0,
        -w * 0.72 + L(h * 0.75),
        h * 0.8 + y0,
        L(h),
        h + y0,
        w * 0.72 + L(h * 0.75),
        h * 0.8 + y0,
        w * 1.02,
        h * 0.3 + y0,
        w * 0.92,
        0.02 + y0,
        w * 0.3,
        -0.005 + y0,
        -w * 0.4,
        0.0 + y0,
      ],
      0.04,
      true,
    ),
    w: S * 1.15,
  });
  const E: [number, number, number][] = [
      [-0.24 * sp, h + up * 0.35, 0.95],
      [0.02, h + up * 1.35, 1.12],
      [0.25 * sp, h + up * 0.55, 0.9],
    ],
    n = o.eyes ?? 3;
  E.slice(0, n).forEach(([ex, ey, k], i) => {
    const X = ex + L(ey) * 1.3,
      Y = ey + y0 + 0.02,
      R = r * k,
      lid = Math.min(1, Math.max(0, o.lid ?? 0));
    d.push(
      { p: curve([ex * 0.55 + L(h) - 0.03, h * 0.9 + y0, X - R * 0.45, Y - R * 0.8]), w: S * 0.85 },
      { p: curve([ex * 0.55 + L(h) + 0.035, h * 0.9 + y0, X + R * 0.45, Y - R * 0.8]), w: S * 0.85 },
      { p: arc(X, Y, R, R, 1 + i, 7.6 + i), w: S },
    );
    if (lid > 0.7)
      d.push({ p: curve([X - R * 0.8, Y - R * 0.1, X, Y - R * 0.35, X + R * 0.8, Y - R * 0.1]), w: S * 0.9 });
    else {
      d.push(dot(X + (o.lx ?? 0.2 * dir) * R * 0.5, Y + (o.ly ?? 0) * R * 0.5, R * 0.5));
      if (lid > 0.2) d.push({ p: line(X - R, Y + R * (0.7 - lid), X + R, Y + R * (0.7 - lid)), w: S });
    }
  });
  const m = o.m ?? 0.5,
    my = h * 0.42 + y0,
    mw = w * 0.52,
    op = (o.o ?? 0) * 0.13;
  if (h > 0.26) {
    d.push({ p: curve([-mw + L(my), my + 0.055 * m, L(my), my - 0.045 * m, mw + L(my), my + 0.055 * m]), w: S });
    if (op > 0.01)
      d.push({
        p: curve([
          -mw + L(my),
          my + 0.055 * m,
          -mw * 0.5 + L(my),
          my - op,
          mw * 0.5 + L(my),
          my - op,
          mw + L(my),
          my + 0.055 * m,
        ]),
        w: S * 0.9,
      });
    d.push({
      p: line(
        -0.055 + L(my),
        my - 0.03 * m,
        -0.055 + L(my),
        my - 0.075,
        0.0 + L(my),
        my - 0.078,
        0.0 + L(my),
        my - 0.04 * m,
      ),
      w: S * 0.65,
    });
  } else d.push({ p: curve([-mw, h * 0.45, 0, h * 0.38, mw, h * 0.45]), w: S * 0.85 });
  const H = o.hands ?? [-w * 1.35, h * 0.12 + 0.1 * Math.max(0, step), w * 1.35, h * 0.12 + 0.1 * Math.max(0, -step)];
  for (const [s, hx, hy] of [
    [-1, H[0], H[1]],
    [1, H[2], H[3]],
  ]) {
    d.push({
      p: curve([
        s * w * 0.9,
        h * 0.5 + y0,
        (s * w * 0.95 + hx) / 2 + s * 0.05,
        (h * 0.55 + hy) / 2 + 0.03 + y0,
        hx,
        hy + y0,
      ]),
      w: S * 1.15,
    });
    for (let i = 0; i < 3; i++) {
      const a = Math.atan2(hy - h * 0.4, hx - s * w * 0.7) + (i - 1) * 0.6;
      d.push({
        p: [
          hx,
          hy + y0,
          hx + Math.cos(a) * 0.035,
          hy + y0 + Math.sin(a) * 0.035,
          hx + Math.cos(a) * 0.07,
          hy + y0 + Math.sin(a) * 0.07,
        ],
        w: S * 0.75,
      });
    }
  }
  if (o.run !== undefined)
    for (const s of [-1, 1])
      d.push({
        p: [
          s * 0.16 + s * step * 0.1 - 0.06,
          0.01,
          s * 0.16 + s * step * 0.1,
          -0.012 + 0.09 * Math.max(0, s * step),
          s * 0.16 + s * step * 0.1 + 0.075 * dir,
          0.0 + 0.09 * Math.max(0, s * step),
        ],
        w: S * 1.2,
      });
  const k = o.k ?? 1;
  return d.map((s) => ({
    ...s,
    w: s.w * (0.5 + 0.5 * k),
    d: (s.d ?? 1) * (o.d ?? 1),
    p: s.p.map((v, i) => (i & 1 ? y + v * k : x + v * k)),
  }));
}

export interface ChildOpts {
  /** where the hands are */ l?: [number, number];
  r?: [number, number];
  dir?: number;
  m?: number;
  look?: number;
  sit?: number;
  hair?: number;
  noHead?: boolean;
  ly?: number;
}
/** A child, as a child draws one. About 1.15 tall. */
export function child(x: number, y: number, k = 1, o: ChildOpts = {}): Drawing {
  const d: Drawing = [],
    s = o.sit ?? 0,
    b = 0.34 * (1 - 0.75 * s),
    hy = b + 0.62,
    dir = o.dir ?? 1,
    l = o.l ?? [-0.3, b + 0.12],
    r = o.r ?? [0.3, b + 0.12];
  d.push(
    { p: curve([-0.08, b + 0.42, -0.14, b + 0.2, -0.2, b]), w: W },
    { p: curve([0.08, b + 0.42, 0.14, b + 0.2, 0.2, b]), w: W },
    { p: curve([-0.2, b, -0.07, b - 0.025, 0.08, b + 0.01, 0.2, b]), w: W },
  );
  for (const f of [-1, 1])
    d.push(
      {
        p: s
          ? curve([f * 0.08, b, f * 0.2 + dir * 0.12, b + 0.04, f * 0.1 + dir * 0.3, 0.02])
          : curve([f * 0.08, b, f * 0.09, 0.15, f * 0.085, 0.01]),
        w: W * 1.1,
      },
      {
        p: [
          f * 0.085 + (s ? f * 0.015 + dir * 0.3 : 0),
          0.008,
          f * 0.1 + dir * (0.05 + (s ? 0.32 : 0)),
          0.0,
          f * 0.1 + dir * (0.11 + (s ? 0.32 : 0)),
          0.01,
        ],
        w: W * 1.3,
      },
    );
  for (const [f, h] of [
    [-1, l],
    [1, r],
  ] as [number, [number, number]][])
    d.push(
      {
        p: curve([f * 0.09, b + 0.38, (f * 0.12 + h[0]) / 2 + f * 0.04, (b + 0.36 + h[1]) / 2 - 0.02, h[0], h[1]]),
        w: W * 1.1,
      },
      ...ticks(h[0], h[1], 3, 0, 0.05, Math.atan2(h[1] - b - 0.3, h[0]) - 0.6, Math.atan2(h[1] - b - 0.3, h[0]) + 0.6),
    );
  if (!o.noHead) {
    const m = o.m ?? 1,
      lk = (o.look ?? 0) * 0.04,
      ly = (o.ly ?? 0) * 0.03;
    d.push(
      { p: arc(0, hy, 0.185, 0.18, 1.7, 8.1), w: W * 1.1 },
      dot(-0.065 + lk, hy + 0.02 + ly, 0.022),
      dot(0.065 + lk, hy + 0.02 + ly, 0.022),
      {
        p: curve([
          -0.075 + lk,
          hy - 0.06 - 0.02 * (1 - m),
          lk,
          hy - 0.06 - 0.035 * m,
          0.075 + lk,
          hy - 0.06 - 0.02 * (1 - m),
        ]),
        w: W * 0.85,
      },
    );
    hair(0, hy, 0.185, d);
  }
  return at(d, x, y, 0, k).map((q) => ({ ...q, w: q.w * (0.5 + 0.5 * k) }));
}
export const hair = (x: number, y: number, r: number, d: Drawing = []): Drawing => {
  for (let i = 0; i < 9; i++) {
    const a = 0.35 + i * 0.3,
      l = r * (0.42 + 0.22 * Math.sin(i * 2.4));
    d.push({
      p: curve([
        x + Math.cos(a) * r * 0.92,
        y + Math.sin(a) * r * 0.92,
        x + Math.cos(a - 0.12) * (r + l * 0.6),
        y + Math.sin(a - 0.12) * (r + l * 0.6),
        x + Math.cos(a - 0.35) * (r + l),
        y + Math.sin(a - 0.35) * (r + l),
      ]),
      w: W * 0.85,
    });
  }
  return d;
};

/** A child's hand from the wrist down, reaching in from the upper right (dir 1) or upper left. pinch 0 open .. 1 finger and thumb touching at (0, 0). */
export function hand(
  x: number,
  y: number,
  o: { pinch?: number; k?: number; dir?: number; turn?: number } = {},
): Drawing {
  const g = 0.15 * (1 - (o.pinch ?? 1)),
    d: Drawing = [];
  d.push(
    {
      p: curve([0.01, 0.03 + g * 0.6, -0.04, 0.1 + g, 0.0, 0.25 + g, 0.13, 0.4 + g * 0.6, 0.3, 0.47, 0.46, 0.5]),
      w: W,
    },
    { p: curve([0.03, 0.02 + g * 0.6, 0.075, 0.1 + g * 0.8, 0.12, 0.23 + g * 0.6, 0.22, 0.3]), w: W },
  ); // finger
  d.push(
    {
      p: curve([0.02, -0.01 - g * 0.5, 0.1, -0.03 - g * 0.7, 0.22, 0.03 - g * 0.4, 0.34, 0.11, 0.5, 0.17, 0.62, 0.24]),
      w: W,
    },
    { p: curve([0.02, 0.0 - g * 0.5, 0.09, 0.055 - g * 0.5, 0.19, 0.12 - g * 0.3, 0.24, 0.2, 0.22, 0.3]), w: W },
    { p: arc(0.07, 0.0 - g * 0.6, 0.032, 0.02, 0.4, 3.4, 0.4), w: W * 0.6 },
  ); // thumb and its nail
  d.push(
    { p: curve([0.13, 0.4 + g * 0.6, 0.06, 0.45, 0.07, 0.55, 0.19, 0.57, 0.34, 0.54]), w: W },
    { p: curve([0.13, 0.56, 0.1, 0.63, 0.17, 0.69, 0.32, 0.65]), w: W },
    { p: curve([0.2, 0.69, 0.21, 0.76, 0.31, 0.78, 0.44, 0.7, 0.56, 0.62]), w: W },
  ); // the three that wait
  d.push(
    { p: curve([0.52, 0.72, 0.62, 0.52, 0.72, 0.18]), w: W * 1.2 },
    { p: curve([0.62, 0.78, 0.72, 0.56, 0.82, 0.24]), w: W * 1.1 },
    ...[0, 1, 2, 3].map((i) => ({
      p: line(0.55 + i * 0.05, 0.68 - i * 0.13, 0.65 + i * 0.05, 0.74 - i * 0.13),
      w: W * 0.7,
    })),
    { p: curve([0.62, 0.78, 0.8, 0.92, 0.95, 1.02]), w: W },
    { p: curve([0.82, 0.24, 1.0, 0.4, 1.15, 0.52]), w: W },
  );
  const k = o.k ?? 1;
  return at(d, x, y, o.turn ?? 0, k * (o.dir ?? 1), k);
}
/** Pots, each with an opinion of itself. kind 0..4. proud: how high the nose. */
export function pot(x: number, y: number, kind: number, proud = 0, k = 1, faces = true): Drawing {
  const d: Drawing = [],
    P: number[][] = [
      [0.13, 0, 0.24, 0.25, 0.28, 0.5, 0.16, 0.8, 0.09, 0.95, 0.15, 1.1],
      [0.12, 0, 0.17, 0.07, 0.36, 0.25, 0.42, 0.5],
      [0.2, 0, 0.34, 0.15, 0.36, 0.38, 0.22, 0.58, 0.12, 0.62],
      [0.16, 0, 0.27, 0.2, 0.27, 0.45, 0.15, 0.7, 0.18, 0.88],
      [0.1, 0, 0.1, 0.12, 0.29, 0.4, 0.31, 0.72, 0.14, 0.9, 0.17, 1.0],
    ],
    q = P[kind % 5],
    st = 1 + 0.09 * proud,
    n = q.length,
    top = q[n - 1] * st,
    rw = q[n - 2];
  for (const f of [-1, 1])
    d.push({ p: curve(q.map((v, i) => (i & 1 ? v * st : v * f * (1 - 0.05 * proud)))), w: W * 1.15 });
  d.push({ p: line(-q[0], 0, q[0], 0), w: W }, { p: arc(0, top, rw, 0.035, 0, 6.5), w: W });
  const by = (n > 8 ? 0.36 : 0.24) * st,
    bw = kind === 1 ? 0.32 : 0.25;
  d.push(
    { p: curve([-bw, by, 0, by - 0.045, bw, by]), w: W * 0.8 },
    { p: curve([-bw * 1.02, by + 0.13, 0, by + 0.085, bw * 1.02, by + 0.13]), w: W * 0.8 },
    {
      p: Array.from({ length: 9 }, (_, i) => [
        -bw + (i / 8) * bw * 2,
        by + 0.045 + (i % 2 ? 0.05 : 0) - 0.045 * (1 - (i / 4 - 1) ** 2),
      ]).flat(),
      w: W * 0.75,
    },
  );
  if (kind === 2)
    d.push(
      { p: curve([0.33, 0.25, 0.48, 0.32, 0.55, 0.52]), w: W * 1.1 },
      { p: curve([0.33, 0.38, 0.42, 0.42, 0.47, 0.54]), w: W },
      { p: curve([-0.33, 0.42, -0.52, 0.45, -0.52, 0.2, -0.33, 0.16]), w: W * 1.1 },
      dot(0, top + 0.07, 0.035),
    );
  if (kind === 3) d.push({ p: curve([-0.17, 0.82, -0.42, 0.75, -0.4, 0.42, -0.27, 0.35]), w: W * 1.1 });
  if (kind === 4)
    for (const f of [-1, 1]) d.push({ p: curve([f * 0.16, 0.92, f * 0.4, 0.95, f * 0.42, 0.7, f * 0.31, 0.62]), w: W });
  if (faces) {
    const fy = by + 0.24,
      u = proud * 0.03;
    if (fy < top - 0.03)
      for (const f of [-1, 1])
        d.push({
          p: curve([f * 0.075 - 0.035, fy + u, f * 0.075, fy - 0.022 + u, f * 0.075 + 0.035, fy + u]),
          w: W * 0.75,
        });
    d.push({ p: line(-0.02, fy - 0.055 + u, 0.03, fy - 0.055 + u), w: W * 0.7 });
  }
  return at(d, x, y, 0, k).map((s) => ({ ...s, w: s.w * (0.5 + 0.5 * k) }));
}
export const star = (x: number, y: number, r: number, full = 0, w = W): Drawing => [
  {
    p: line(
      ...Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI / 2 + (i * Math.PI) / 5,
          q = i % 2 ? r * 0.45 : r;
        return [x + Math.cos(a) * q, y + Math.sin(a) * q];
      }).flat(),
    ),
    w,
    e: 1,
  },
  ...(full ? hatch(x, y, r * 0.5 * full, r * 0.55 * full, 5) : []),
];
export const moon = (x: number, y: number, r: number): Drawing => [
  { p: arc(x, y, r, r, 0.6, 5.7), w: W * 1.1 },
  { p: arc(x + r * 0.45, y, r * 0.72, r * 0.78, 1.05, 5.25), w: W },
];
export const cutoutGirl = (x: number, y: number, k = 1, full = 0, up = 0): Drawing =>
  at(
    [
      {
        p: curve(
          [
            -0.32, 0, -0.36, 0.4, -0.33, 0.82, 0, 0.86, 0.34, 0.83, 0.36, 0.4, 0.33, 0, 0.17, 0.02, 0, 0.12, -0.16,
            0.02,
          ],
          0.05,
          true,
        ),
        w: W * 1.1,
      },
      ...star(0, 0.36, 0.19, full),
      dot(-0.075, 0.68 + up, 0.026),
      dot(0.075, 0.68 + up, 0.026),
    ],
    x,
    y,
    0,
    k,
  );
export const crustMan = (x: number, y: number, k = 1, full = 0, m = -1): Drawing =>
  at(
    [
      {
        p: line(
          -0.4,
          0,
          -0.44,
          0.35,
          -0.3,
          0.62,
          -0.04,
          0.66,
          0.0,
          0.5,
          0.06,
          0.66,
          0.32,
          0.6,
          0.44,
          0.3,
          0.38,
          0,
          -0.4,
          0,
        ),
        w: W * 1.1,
      },
      { p: line(-0.26, 0.4, -0.1, 0.36), w: W * 1.2 },
      { p: line(0.12, 0.36, 0.28, 0.4), w: W * 1.2 },
      { p: curve([-0.15, 0.17 + 0.03 * m, 0, 0.17 - 0.03 * m, 0.16, 0.17 + 0.03 * m]), w: W },
      ...(full ? hatch(0.0, 0.58, 0.05, 0.08, 3) : []),
    ],
    x,
    y,
    0,
    k,
  );
export const sliceMan = (x: number, y: number, k = 1, slide = 0, full = 0): Drawing =>
  at(
    [
      { p: curve([-0.28, 0.4, -0.29, 0.2, -0.24, 0, 0.24, 0, 0.29, 0.2, 0.28, 0.42]), w: W * 1.1 },
      { p: curve([-0.28, 0.4, 0, 0.33, 0.28, 0.42]), w: W },
      ...at(
        [
          { p: curve([-0.28, 0.44, -0.25, 0.68, 0, 0.86, 0.25, 0.68, 0.28, 0.46]), w: W * 1.1 },
          { p: curve([-0.28, 0.44, 0, 0.37, 0.28, 0.46]), w: W },
          { p: curve([-0.13, 0.6, -0.08, 0.64, -0.03, 0.6]), w: W },
          { p: curve([0.05, 0.6, 0.1, 0.64, 0.15, 0.6]), w: W },
        ],
        slide,
        0.02 * full,
      ),
      { p: curve([-0.27, 0.2, 0, 0.12, 0.28, 0.2]), w: W * 0.7 },
    ],
    x,
    y,
    0,
    k,
  );
export const pawn = (x: number, y: number, k = 1): Drawing =>
  at(
    [
      { p: arc(0, 0.92, 0.17, 0.17, 1, 7.5), w: W },
      { p: curve([-0.12, 0.72, -0.17, 0.68, 0, 0.655, 0.17, 0.68, 0.12, 0.72]), w: W },
      { p: curve([-0.09, 0.64, -0.08, 0.4, -0.15, 0.2, -0.27, 0.07, -0.27, 0]), w: W },
      { p: curve([0.09, 0.64, 0.08, 0.4, 0.15, 0.2, 0.27, 0.07, 0.27, 0]), w: W },
      { p: line(-0.27, 0, 0.27, 0), w: W },
      { p: curve([-0.1, 0.94, -0.06, 0.915, -0.02, 0.94]), w: W * 0.8 },
      { p: curve([0.03, 0.94, 0.07, 0.915, 0.11, 0.94]), w: W * 0.8 },
      dot(0.005, 0.85, 0.014),
    ],
    x,
    y,
    0,
    k,
  );
/** One ripple of sound, bulging to the side s. */
export const arcTo = (x: number, y: number, r: number, s: number): number[] =>
  arc(x, y, r * 0.55, r * 1.5, s > 0 ? -1.1 : 2.04, s > 0 ? 1.1 : 4.24);
