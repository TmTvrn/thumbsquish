/** The same scratching hand, small: one move each, with him in it. Read at a glance, without a letter. t runs 0..1 and round again. */
import { arc, curve, line, type Drawing } from './scratch';
import { W, arcTo, at, blob, cutoutGirl, dashes, dot, hatch, squish, star, ticks } from './draw';
import { clamp, mix, smooth } from '../../core/math';
import type { Spot } from '../../core/level';

export interface Hint {
  /** seconds for one round */ time: number;
  /** the moment that says it best, shown while nobody is near */ still: number;
  w: number;
  h: number;
  /** to: the place it speaks of */ draw(t: number, to?: Spot): Drawing;
}
const floor = (a: number, b: number, y = 0): Drawing => [
  { p: line(a, y - 0.03, b, y - 0.03), w: W * 1.1 },
  ...Array.from({ length: Math.floor((b - a) / 0.17) }, (_, i) => ({
    p: line(a + 0.12 + i * 0.17, y - 0.045, a + 0.04 + i * 0.17, y - 0.13),
    w: W * 0.6,
    d: 0.6,
  })),
];
const S = 0.68,
  hop = (x: number) => Math.sin(clamp(x, 0, 1) * Math.PI),
  up = [-0.52, 0.78, 0.52, 0.78] as [number, number, number, number];
/** A big plain arrow, scratched twice over: which way things go. */
const arrow = (x: number, y: number, X: number, Y: number, w = W * 1.5): Drawing => {
  const a = Math.atan2(Y - y, X - x),
    r = 0.13;
  return [
    { p: line(x, y, X, Y), w, e: 2 },
    {
      p: line(
        X + Math.cos(a + 2.55) * r,
        Y + Math.sin(a + 2.55) * r,
        X,
        Y,
        X + Math.cos(a - 2.55) * r,
        Y + Math.sin(a - 2.55) * r,
      ),
      w,
    },
  ];
};

export const HINTS: Record<string, Hint> = {
  run: {
    time: 1.2,
    still: 0.62,
    w: 2.3,
    h: 1.0,
    draw(t) {
      const x = mix(-0.75, 0.7, t);
      return [
        ...floor(-1.1, 1.1),
        ...squish(x, 0, { k: S, run: t * 3, lean: 0.6, lx: 0.9, m: 0.8, o: 0.3 }),
        ...[0, 1, 2]
          .filter((i) => x - 0.45 - 0.1 * i > -1.05)
          .map((i) => ({
            p: line(Math.max(-1.08, x - 0.75 - 0.12 * (i % 2)), 0.14 + i * 0.16, x - 0.36, 0.14 + i * 0.16),
            w: W * 0.8,
          })),
        ...(x < 0.45 ? arrow(0.62, 0.32, 1.02, 0.32) : []),
      ];
    },
  },
  jump: {
    time: 1.5,
    still: 0.45,
    w: 2.3,
    h: 1.55,
    draw(t) {
      const u = smooth(0.18, 0.72, t),
        x = mix(-0.72, 0.66, u),
        y = u <= 0 || u >= 1 ? (u >= 1 ? 0.5 : 0) : 0.5 * u + 0.85 * hop(u) * (1 - 0.3 * u),
        sq = t < 0.18 ? hop(t / 0.18 / 1.3) * 0.6 : t > 0.72 ? 0.5 * (1 - smooth(0.72, 0.9, t)) : 0;
      return [
        ...floor(-1.1, 0.25),
        { p: line(0.3, -0.03, 0.3, 0.47), w: W },
        ...floor(0.3, 1.1, 0.5),
        ...dashes([-0.72, 0.42, -0.45, 0.95, 0.0, 1.28, 0.38, 1.1, 0.62, 0.78]),
        ...squish(x, y, {
          k: S,
          sq,
          st: u > 0 && u < 1 ? 0.4 : 0,
          lx: 0.8,
          ly: u > 0.5 ? -0.8 : 0.8,
          m: 0.7,
          o: u > 0 && u < 1 ? 0.8 : 0,
          hands: u > 0 && u < 1 ? up : undefined,
        }),
      ];
    },
  },
  press: {
    time: 1.6,
    still: 0.6,
    w: 1.7,
    h: 1.1,
    draw(t) {
      const q = smooth(0.2, 0.36, t) - smooth(0.82, 0.95, t);
      return [
        ...floor(-0.8, 0.8),
        ...squish(0, 0, { k: S * 1.1, sq: q, lx: 0, ly: q > 0.5 ? 0.6 : 0, lid: q > 0.9 ? 0.4 : 0, m: 0.4 }),
        ...[-0.42, 0, 0.42].map((x) => arrow(x, 1.05 - 0.14 * q, x, 0.76 - 0.2 * q - (x ? 0.14 : 0), W * 1.2)).flat(),
      ];
    },
  },
  crawl: {
    time: 2.0,
    still: 0.5,
    w: 2.4,
    h: 1.05,
    draw(t) {
      const x = mix(-0.95, 0.95, smooth(0.12, 0.9, t)),
        q = smooth(0.08, 0.2, t) - smooth(0.86, 0.97, t);
      return [
        ...floor(-1.15, 1.15),
        { p: line(-0.45, 0.42, 0.45, 0.42, 0.45, 0.7, -0.45, 0.7, -0.45, 0.42), w: W * 1.2 },
        ...hatch(0, 0.56, 0.42, 0.11, 9),
        ...squish(x, 0, { k: S * 0.92, sq: q, lx: 0.9, ly: 0.2, m: 0.2, lid: q > 0.5 ? 0.3 : 0 }),
        ...dashes([-1.0, 0.86, -0.55, 0.86]).slice(0, x < -0.5 ? 0 : 3),
        ...(x < 0.55 ? arrow(0.7, 0.14, 1.05, 0.14) : []),
      ];
    },
  },
  spring: {
    time: 1.8,
    still: 0.62,
    w: 1.7,
    h: 1.9,
    draw(t) {
      const q = smooth(0.08, 0.2, t) * (t < 0.46 ? 1 : 0),
        u = clamp((t - 0.46) / 0.42, 0, 1),
        y = 1.0 * hop(u);
      return [
        ...floor(-0.8, 0.8),
        ...squish(0, y, {
          k: S,
          sq: t < 0.46 ? q : u >= 1 ? 0.5 * (1 - smooth(0.88, 1, t)) : 0,
          st: u > 0 && u < 0.7 ? 0.9 * (1 - u) : 0,
          lx: 0,
          ly: u > 0 ? 1 : 0.5,
          m: 0.6,
          o: u > 0 && u < 1 ? 1 : 0,
          hands: u > 0 && u < 1 ? up : undefined,
        }),
        ...(u > 0 && u < 0.95
          ? [-0.24, 0, 0.24].map((x) => ({
              p: curve([x, 0.03, x + 0.07, y * 0.22, x - 0.07, y * 0.45, x, y * 0.7]),
              w: W * 0.8,
            }))
          : []),
      ];
    },
  },
  slam: {
    time: 1.5,
    still: 0.62,
    w: 1.9,
    h: 1.75,
    draw(t) {
      const h = t < 0.42 ? 1.02 + 0.08 * hop(t / 0.42) : 0,
        hit = t >= 0.42 ? t - 0.42 : -1;
      return [
        ...floor(-0.9, 0.9),
        ...squish(0, h, {
          k: S,
          sq: h ? 0.75 * smooth(0.15, 0.3, t) : 1 - smooth(0.78, 1, t),
          lx: 0,
          ly: -0.9,
          m: -0.2,
        }),
        ...(hit >= 0 && hit < 0.4
          ? [
              ...ticks(0, 0.06, 4, 0.55, 0.7 + hit * 0.4, 0.05, 1.0),
              ...ticks(0, 0.06, 4, 0.55, 0.7 + hit * 0.4, 2.14, 3.09),
              ...[-0.22, 0, 0.22].map((x) => ({ p: line(x, 0.6, x, 1.3), w: W * 0.8, d: 0.8 })),
              { p: line(-0.3, -0.05, -0.12, -0.14, 0.02, -0.05, 0.15, -0.15, 0.32, -0.05), w: W },
            ]
          : []),
      ];
    },
  },
  throw: {
    time: 1.9,
    still: 0.55,
    w: 2.5,
    h: 1.3,
    draw(t) {
      const a = t < 0.3 ? 0 : 1,
        u = clamp((t - 0.3) / 0.35, 0, 1),
        k = S * (a ? 0.9 : 1),
        bx = mix(-0.55, 0.85, u),
        by = 0.45 + 0.62 * hop(u) - 0.36 * u;
      return [
        ...floor(-1.15, 1.15),
        ...squish(-0.8, 0, {
          k,
          lean: a ? 0.7 : -0.6 * smooth(0, 0.25, t),
          lx: 0.9,
          ly: 0.3,
          m: 0.6,
          hands: a ? [-0.5, 0.25, 0.68, 0.55] : [-0.5, 0.3, 0.3, 0.75],
        }),
        ...dashes([-0.45, 0.6, -0.1, 0.98, 0.35, 0.92, 0.85, 0.3]),
        ...(a ? blob(bx, u < 1 ? by : 0.07, 0.12, u < 1 ? 0 : 1) : blob(-0.62, 0.62, 0.1)),
        ...(u >= 1 && t < 0.8 ? ticks(0.85, 0.05, 4, 0.24, 0.34, 0.4, 2.74) : []),
      ];
    },
  },
  throwUp: {
    time: 2.6,
    still: 0.42,
    w: 2.0,
    h: 1.95,
    draw(t) {
      const a = t < 0.18 ? 0 : 1,
        u = clamp((t - 0.18) / 0.16, 0, 1),
        j = clamp((t - 0.5) / 0.26, 0, 1),
        x = mix(-0.5, 0.42, smooth(0, 1, j)),
        y = j <= 0 ? 0 : j >= 1 ? 1.05 : 1.05 * j + 0.55 * hop(j);
      return [
        ...floor(-0.95, 0.1),
        { p: line(0.78, -0.02, 0.8, 0.6, 0.77, 1.2, 0.8, 1.85), w: W * 1.2 },
        ...[0.2, 0.55, 0.9, 1.25, 1.6].map((q) => ({ p: line(0.8, q, 0.92, q + 0.09), w: W * 0.6, d: 0.6 })),
        ...blob(mix(-0.3, 0.56, u), mix(0.55, 0.93, u) + 0.25 * hop(u), 0.14, u >= 1 ? 0.8 : 0),
        ...(j <= 0 ? dashes([-0.28, 0.75, 0.05, 1.12, 0.36, 1.12]) : []),
        ...squish(x, y, {
          k: S * (a ? 0.88 : 1),
          lx: 0.6,
          ly: 0.9,
          m: 0.7,
          o: j > 0 && j < 1 ? 0.8 : 0,
          hands: t < 0.45 ? [-0.5, 0.3, 0.42, 0.85] : j > 0 && j < 1 ? up : undefined,
          st: j > 0 && j < 1 ? 0.3 : 0,
        }),
      ];
    },
  },
  call: {
    time: 1.9,
    still: 0.4,
    w: 2.5,
    h: 1.15,
    draw(t) {
      const u = smooth(0.35, 0.85, t),
        n = Math.floor(t * 12) % 3,
        w = t < 0.55,
        b = (x0: number, ph: number) => {
          const x = mix(x0, 0, u);
          return u >= 0.98
            ? []
            : blob(x, 0.09 + 0.2 * Math.abs(Math.sin(u * 9.4 + ph)) * (u > 0 ? 1 : 0), 0.11, u > 0 ? 0 : 0.6);
        };
      return [
        ...floor(-1.15, 1.15),
        ...b(-0.98, 0),
        ...b(0.95, 1.2),
        ...squish(0, 0, {
          k: S * mix(0.8, 1, smooth(0.8, 0.9, t)),
          lx: 0,
          m: w ? 0 : 1,
          o: w ? 1 : 0.2,
          lid: w ? 0.45 : 0,
          hands: w ? [-0.16, 0.38, 0.16, 0.38] : up,
        }),
        ...(w
          ? [0, 1, 2]
              .filter((i) => i <= n + (t > 0.3 ? 1 : 0))
              .flatMap((i) =>
                [-1, 1].map((s) => ({ p: arcTo(s * (0.4 + i * 0.13), 0.42, 0.1 + i * 0.05, s), w: W * 0.95 })),
              )
          : []),
      ];
    },
  },
  plate: {
    time: 2.4,
    still: 0.75,
    w: 2.5,
    h: 1.5,
    draw(t) {
      const f = clamp(t / 0.25, 0, 1),
        dn = smooth(0.25, 0.36, t) - smooth(0.93, 1, t),
        y = 0.2 * (1 - dn),
        lift = 0.75 * smooth(0.32, 0.6, t) * (1 - smooth(0.93, 1, t));
      return [
        ...floor(-1.15, 0.0),
        { p: line(-1.0, y + 0.02, -0.2, y + 0.02), w: W * 1.7 },
        ...(y > 0.06 ? [{ p: line(-0.6, y, -0.6, 0), w: W }] : []),
        ...(t < 0.1 ? [] : blob(-0.8, y + 0.1 + 0.5 * (1 - f), 0.12, f)),
        ...squish(-0.48, y + 0.02 + 0.6 * (1 - f) ** 2, {
          k: S * 0.92,
          sq: dn * 0.25,
          lx: 0.9,
          ly: lift > 0.2 ? 0.7 : 0,
          m: 0.7,
        }),
        { p: line(0.35, 0.05 + lift, 1.1, 0.05 + lift), w: W * 1.7 },
        { p: line(0.35, -0.06 + lift, 1.1, -0.06 + lift, 1.1, 0.05 + lift), w: W * 0.9 },
        { p: dashes([0.72, 0, 0.72, 1.2])[0]?.p ?? line(0.72, 0, 0.72, 0.1), w: W * 0.7 },
        ...(lift < 0.7 ? arrow(0.72, 0.32 + lift, 0.72, 0.7 + lift) : []),
        { p: curve([-0.2, 0.02, 0.05, -0.12, 0.3, -0.1, 0.72, -0.06 + lift]), w: W * 0.7, d: 0.7 },
      ];
    },
  },
  gift: {
    time: 2.6,
    still: 0.36,
    w: 2.4,
    h: 1.2,
    draw(t) {
      const u = clamp((t - 0.3) / 0.14, 0, 1),
        g = u >= 1,
        full = smooth(0.44, 0.56, t);
      return [
        ...floor(-1.1, 1.1),
        ...squish(-0.62, 0, {
          k: S * (t < 0.3 ? 1 : 0.88),
          lx: 0.9,
          m: 0.8,
          o: g ? 0.4 : 0,
          hands: t < 0.3 ? [-0.5, 0.3, 0.62, 0.62] : g && t > 0.6 ? up : [-0.5, 0.3, 0.66, 0.5],
        }),
        ...cutoutGirl(0.62, g && t > 0.62 ? 0.14 * Math.abs(Math.sin((t - 0.62) * 22)) : 0, 0.88, full, 0),
        ...(u < 1 ? blob(mix(-0.18, 0.55, u), 0.5 + 0.25 * hop(u) - 0.12 * u, 0.12) : []),
        ...(u <= 0 ? dashes([0.0, 0.6, 0.2, 0.66, 0.38, 0.5]) : []),
      ];
    },
  },
  /** As flat as she is, and still: she comes, hop, hop, hop. Then she takes the pinch. */
  coax: {
    time: 3.8,
    still: 0.38,
    w: 2.9,
    h: 1.2,
    draw(t) {
      const q = smooth(0.1, 0.17, t) - smooth(0.58, 0.64, t),
        v = clamp((t - 0.25) / 0.27, 0, 1),
        x = mix(1.15, 0.42, v),
        y = v > 0 && v < 1 ? 0.22 * Math.abs(Math.sin(v * 9.42)) : 0,
        u = clamp((t - 0.68) / 0.08, 0, 1),
        g = u >= 1,
        full = smooth(0.76, 0.82, t);
      return [
        ...floor(-1.4, 1.4),
        ...squish(-0.72, 0, {
          k: S * (t < 0.68 ? 1 : 0.88),
          sq: q,
          lx: 0.9,
          ly: q > 0.5 ? 0.3 : 0,
          m: 0.7,
          o: g ? 0.4 : 0,
          hands: t > 0.63 && !g ? [-0.6, 0.3, 0.52, 0.6] : g && t > 0.82 ? up : undefined,
        }),
        ...cutoutGirl(x, y + (t > 0.84 ? 0.14 * Math.abs(Math.sin((t - 0.84) * 40)) : 0), 0.88, full, 0),
        ...(q > 0.6 && v < 1 ? arrow(x - 0.42, 0.62, x - 0.85, 0.62, W * 1.2) : []),
        ...(t > 0.63 && u < 1 ? blob(mix(-0.26, 0.36, u), 0.5 + 0.25 * hop(u) - 0.12 * u, 0.12) : []),
        ...(q > 0.8 ? [-0.98, -0.46].flatMap((z) => arrow(z, 0.92, z, 0.62, W * 1.1)) : []),
      ];
    },
  },
  /** Both hands on the wet wall, and where he has been the clay stands up in a thick lip. */
  pull: {
    time: 2.2,
    still: 0.72,
    w: 2.7,
    h: 1.45,
    draw(t) {
      const u = smooth(0.12, 0.9, t),
        x = mix(-0.62, 0.74, u),
        wy = (q: number) => 0.06 + 0.42 * clamp((q + 1.2) / 2.2, 0, 1),
        lift = (q: number) => 0.3 * smooth(-0.12, 0.42, x - q) * smooth(-1.3, -1.05, q),
        y = wy(x),
        push = 0.03 * Math.sin(t * 50),
        d: Drawing = [],
        N = 14,
        a = -1.25,
        b = Math.max(a + 0.25, x - 0.08),
        top: number[] = [],
        foot: number[] = [];
      // the wall is wet, all of it: runs and drops
      for (const [q, r] of [
        [-1.05, 0.95],
        [-0.5, 1.2],
        [0.05, 1.25],
        [1.1, 0.95],
      ])
        if (Math.abs(q - x) > 0.42)
          d.push(
            { p: curve([q, r, q + 0.02, r - 0.14, q, r - 0.24]), w: W * 0.8, d: 0.7, e: 2 },
            dot(q, r - 0.255, 0.034),
          );
      for (let i = 0; i <= N; i++) {
        const q = mix(a, b, i / N);
        top.push(q, wy(q) + lift(q) * 0.85 + 0.015 * Math.sin(q * 11));
      }
      d.push({ p: curve([...top, x + 0.2, wy(x) + 0.03]), w: W * 2.2, e: 2 }); // the lip: its edge, drawn hard
      for (let i = 0; i <= N; i++) {
        const q = mix(a, b, i / N);
        foot.push(q, wy(q) - lift(q) * 0.42 + 0.012 * Math.sin(q * 7 + 1));
      }
      d.push({ p: curve([...foot, x + 0.2, wy(x) + 0.01]), w: W * 1.3, e: 2 }); // its underside, smeared into the wall
      for (const [f, q0, q1] of [
        [0.5, 0.05, 0.4],
        [0.42, 0.55, 0.92],
        [0.16, 0.22, 0.7],
        [-0.12, 0.02, 0.34],
        [-0.14, 0.52, 0.86],
      ]) {
        const c = Array.from({ length: 6 }, (_, i) => {
          const q = mix(a, b, mix(q0, q1, i / 5));
          return [q, wy(q) + lift(q) * f];
        }).flat();
        d.push({ p: curve(c), w: W * 0.8, d: 0.75 });
      } // drawn out lengthwise, as fingers do it
      d.push({
        p: curve(
          [x + 0.62, wy(x + 0.62), x + 0.8, wy(x + 0.8) + 0.03, x + 0.98, wy(x + 0.98), 1.3, wy(1.28)].filter(
            (_, i, v) => (v[i & ~1] ?? 9) <= 1.3,
          ),
        ),
        w: W * 0.8,
        d: 0.6,
      }); // and before him nothing but wet wall
      d.push(
        ...squish(x - 0.2, y + 0.27, {
          k: S * 1.05,
          sq: 0,
          lean: 0.75,
          lx: 0.9,
          ly: -0.8,
          m: 0.2,
          o: 0.2,
          hands: [0.5, -0.1 + push, 0.9, 0.02 - push],
        }),
      );
      for (const [q, z] of [
        [0.16, 0.18 + push],
        [0.44, 0.26 - push],
      ])
        d.push(
          ...[-0.6, 0, 0.6].map((g) => ({
            p: line(x + q, y + z, x + q + 0.15 * Math.cos(-0.8 + g), y + z + 0.15 * Math.sin(-0.8 + g)),
            w: W * 1.5,
          })),
        ); // big hands, fingers spread, leaning on it with all he has
      if (x < 0.35) d.push(...arrow(0.72, 0.98, 1.16, 1.07));
      return d;
    },
  },
  /** He walks in, swish, and there are two of him. They look at each other. */
  wire: {
    time: 3.4,
    still: 0.57,
    w: 2.5,
    h: 1.3,
    draw(t) {
      const hit = 0.34,
        Y = 0.3,
        saw = 0.06 * Math.sin(t * 60) * (t < hit + 0.06 ? 1 : 0.3),
        x = mix(-1.0, 0.05, smooth(0.02, hit, t)),
        cut = clamp((t - hit) / 0.12, 0, 1),
        sep = smooth(hit + 0.02, hit + 0.2, t),
        d: Drawing = [...floor(-1.2, 1.2)];
      d.push(
        { p: line(-0.42 + (cut > 0 ? 0 : 0), Y + 0.0, 0.62 + saw, Y), w: W * 0.8, e: 1 },
        { p: line(-0.5, Y - 0.12, -0.42, Y, -0.5, Y + 0.12), w: W * 0.7, d: 0.6 },
        {
          p: line(
            0.62 + saw,
            Y - 0.15,
            0.62 + saw,
            Y + 0.15,
            0.71 + saw,
            Y + 0.15,
            0.71 + saw,
            Y - 0.15,
            0.62 + saw,
            Y - 0.15,
          ),
          w: W * 1.3,
        },
      );
      if (cut <= 0)
        return [
          ...d,
          ...squish(x, 0, { k: S * 1.05, run: t * 9, lx: 0.9, ly: 0.2, m: 0.8 }),
          ...[-1, 1].map((f) => ({ p: line(0.8 + saw, Y + f * 0.09, 0.95 + saw, Y + f * 0.12), w: W * 0.7 })),
        ];
      if (t < 0.64) {
        const k = S * 1.05,
          gapUp = 0.2 * sep;
        for (const l of squish(x, 0, { k, lx: 0, ly: -0.6 * sep, m: -0.4, o: 0.7 })) {
          let run: number[] = [],
            was = 0;
          const put = () => {
            if (run.length > 3) d.push({ ...l, p: run });
            run = [];
          };
          for (let i = 0; i < l.p.length; i += 2) {
            const s = l.p[i + 1] > Y - 0.06 ? 1 : -1;
            if (s !== was) {
              put();
              was = s;
            }
            run.push(l.p[i] + (s > 0 ? 0.24 : -0.16) * sep, l.p[i + 1] + (s > 0 ? gapUp : -0.03 * sep));
          }
          put();
        }
        return [
          ...d,
          { p: line(x - 0.26 - 0.16 * sep, Y - 0.09, x + 0.26 - 0.16 * sep, Y - 0.09), w: W * 1.2 },
          { p: line(x - 0.26 + 0.24 * sep, Y - 0.05 + gapUp, x + 0.26 + 0.24 * sep, Y - 0.05 + gapUp), w: W * 1.2 },
          ...(sep < 1 ? [0.5, 0.72].map((q, i) => ({ p: line(-1.05 + 0.1 * i, q, -0.6, q), w: W * 0.8 })) : []),
        ];
      }
      const b = t > 0.8 && t < 0.83 ? 1 : 0,
        huh = t > 0.86 ? 0.04 * Math.abs(Math.sin((t - 0.86) * 45)) : 0; // well. hello
      return [
        { p: line(-1.2, -0.03, 1.2, -0.03), w: W * 1.1 },
        ...d.slice(1, -3),
        ...squish(-0.62, huh, { k: S * 0.92, lx: 1, ly: -0.25, m: t > 0.86 ? 0.9 : -0.1, lid: b, lean: 0.35 }),
        ...squish(0.5, t > 0.86 ? huh : 0, {
          k: S * 0.6,
          eyes: 2,
          dir: -1,
          lx: -1,
          ly: 0.45,
          m: t > 0.86 ? 1 : 0,
          lean: -0.3,
        }),
      ];
    },
  },
  /** The pot from outside, small, with its rings and the wheel under it, and him as a dot where this hole comes out. On the far side he is only dashed. The arch is the front door: that is how one knows the front. */
  where: {
    time: 1.4,
    still: 0.2,
    w: 1.45,
    h: 2.0,
    draw(t, to) {
      const K = 1.72 / 25,
        Y0 = 0.17,
        H = (y: number) => Y0 + y * K,
        R = (y: number) => {
          const p = [
            [0, 4],
            [1.3, 3.6],
            [5, 4.6],
            [10.5, 5.5],
            [14, 5.5],
            [18, 4.7],
            [22, 4],
            [25, 4.1],
          ];
          let i = 1;
          while (i < 7 && p[i][0] < y) i++;
          const a = p[i - 1],
            b = p[i];
          return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)) * K * 1.12;
        },
        ys = [0, 1.3, 5, 10.5, 14, 18, 22, 25],
        d: Drawing = [];
      for (const f of [-1, 1]) d.push({ p: curve(ys.flatMap((y) => [f * R(y), H(y)])), w: W * 1.4 });
      d.push({ p: arc(0, H(25), R(25), 0.055, 0, 6.5), w: W * 1.2 }); // the pot
      const ring = (y: number, w = 1) => ({
        p: arc(0, H(y), R(y) * 1.06, 0.06, Math.PI + 0.1, Math.PI * 2 - 0.1),
        w: W * w,
      });
      d.push(
        ring(15.2, 1.6),
        ring(18, 1),
        ring(21.5, 1),
        { p: arc(0, 0.1, 0.62, 0.075, 0, 6.5), w: W * 1.2 },
        { p: arc(0, 0.045, 0.62, 0.075, Math.PI, Math.PI * 2), w: W * 0.9 },
      ); // its rings, and the wheel
      d.push({ p: curve([-0.07, H(9.4), -0.075, H(10.4), 0, H(11.3), 0.075, H(10.4), 0.07, H(9.4)]), w: W });
      const p = to ?? { shell: 'out', u: 0, y: 9.4 },
        y = clamp(p.y, 0, 25),
        far = Math.cos(p.u) < -0.12 || p.shell === 'in',
        X = Math.sin(p.u) * R(y) * 0.86,
        Y = H(y) + 0.06,
        big = 1 + 0.12 * Math.sin(t * 6.283);
      if (t < 0.72) {
        if (far) d.push(...dashes(arc(X, Y, 0.115 * big, 0.105 * big, 0, 6.1), 0.055, 0.045, W * 1.7, 1));
        else
          d.push(
            { p: arc(X, Y, 0.1 * big, 0.09 * big, 0, 6.6), w: W * 1.8 },
            dot(X, Y, 0.075),
            ...[-0.075, 0, 0.075].map((q) => ({
              p: line(X + q * 0.8, Y + 0.1, X + q * 1.3, Y + (q ? 0.17 : 0.2)),
              w: W * 1.3,
            })),
          );
      } else if (!far) d.push({ p: arc(X, Y, 0.05, 0.045, 0, 6.6), w: W * 0.8, d: 0.6 });
      return d;
    },
  },
  /** To be read beside the hole: an arch, him in it, up, and he is through. */
  door: {
    time: 2.4,
    still: 0.4,
    w: 1.7,
    h: 1.5,
    draw(t) {
      const u = smooth(0.04, 0.3, t),
        v = smooth(0.48, 0.72, t),
        arch = (k: number, y: number) =>
          curve([
            -0.52 * k,
            0,
            -0.56 * k,
            0.5,
            -0.4 * k,
            0.98 * y,
            0,
            1.2 * y,
            0.4 * k,
            0.98 * y,
            0.56 * k,
            0.5,
            0.52 * k,
            0,
          ]);
      const blink = t > 0.86 && t < 0.91;
      return [
        ...floor(-0.8, 0.8),
        { p: arch(1.08, 1.08), w: W * 1.9 },
        { p: arch(0.88, 0.93), w: W * 0.7, d: 0.75 },
        ...(v < 0.98
          ? squish(mix(-0.75, 0, u), 0.3 * v, {
              k: S * mix(0.92, 0.35, v),
              run: u < 1 ? t * 7 : undefined,
              lx: u < 1 ? 0.8 : 0,
              ly: u < 1 ? 0 : 1,
              m: 0.8,
              d: 1 - 0.4 * v,
            })
          : blink
            ? []
            : [dot(-0.13, 0.42, 0.045), dot(0.0, 0.52, 0.05), dot(0.13, 0.44, 0.045)]),
        ...(u >= 1 && v < 0.35 ? arrow(0, 0.76, 0, 1.03, W * 1.7) : []),
      ];
    },
  },
  /** He presses, a pinch stays where he stood, the plate stays down, and far off something stays up. */
  drop: {
    time: 3.6,
    still: 0.78,
    w: 2.7,
    h: 1.5,
    draw(t) {
      const on = smooth(0.02, 0.1, t),
        q = smooth(0.18, 0.24, t) - smooth(0.36, 0.42, t),
        left = t > 0.36,
        off = clamp((t - 0.5) / 0.12, 0, 1),
        dn = smooth(0.08, 0.14, t) * (1 - smooth(0.96, 1, t)),
        y = 0.2 * (1 - dn),
        lift = 0.8 * smooth(0.1, 0.26, t) * (1 - smooth(0.96, 1, t)),
        x = mix(mix(-1.2, -0.78, on), -0.02, off),
        hy = off >= 1 ? 0 : off > 0 ? mix(y + 0.02, 0, off) + 0.4 * hop(off) : y * on + 0.02 + 0.3 * hop(t / 0.1);
      return [
        ...floor(-1.3, 0.28),
        { p: line(-1.12, y + 0.02, -0.42, y + 0.02), w: W * 2 },
        ...(y > 0.05 ? [{ p: line(-0.77, y, -0.77, 0), w: W }] : []),
        ...(left ? blob(off > 0 ? -0.78 : -0.98, y + 0.12, 0.13, 0.4, W * 1.1) : []),
        ...squish(x, hy, {
          k: S * (left ? 0.8 : 0.95),
          sq: q,
          lx: off >= 1 ? 0.8 : 0.2,
          ly: off >= 1 ? 1 : 0,
          m: 0.7,
          lid: q > 0.8 ? 0.4 : 0,
          hands: off > 0 && off < 1 ? up : undefined,
        }),
        ...(t > 0.13 && t < 0.36 ? arrow(-0.78, 1.12 - 0.12 * q, -0.78, 0.74 - 0.12 * q) : []),
        { p: line(0.6, 0.05 + lift, 1.25, 0.05 + lift), w: W * 2 },
        { p: line(0.6, -0.06 + lift, 1.25, -0.06 + lift), w: W * 0.9 },
        ...(lift > 0.1 ? arrow(0.92, 0.02, 0.92, Math.max(0.14, lift - 0.16)) : []),
      ];
    },
  },
};
/** What a heavy plate still wants: as many chunks as it takes, sitting on it. Empty ones are only wished for; from `stays` on it is only he himself who weighs it down, and he has eyes. fresh 0..1: how long ago the last one came. */
export function tally(need: number, load: number, fresh = 1, stays = load): Drawing {
  const D = 0.42,
    full = load >= need,
    y = full ? -0.07 : 0,
    d: Drawing = [
      { p: line((-need * D) / 2 - 0.02, y, (need * D) / 2 + 0.02, y), w: W * 2 },
      { p: line((-need * D) / 2 - 0.02, -0.14, (need * D) / 2 + 0.02, -0.14), w: W * 0.8, d: 0.7 },
    ];
  for (let i = 0; i < need; i++) {
    const x = (i - (need - 1) / 2) * D,
      r = 0.155,
      last = i === load - 1 && fresh < 1,
      k = last ? 1 + 0.35 * Math.sin(fresh * 6.283) * (1 - fresh) : 1;
    if (i >= stays && i < load) {
      d.push(...blob(x, y + 0.13 * k, r * 0.82 * k, 0.1, W * 1.1));
      if (i === Math.max(0, stays))
        for (const q of [-0.085, 0, 0.085])
          d.push(
            { p: line(x + q * 0.7, y + 0.24, x + q * 1.25, y + (q ? 0.36 : 0.41)), w: W * 0.9 },
            dot(x + q * 1.25, y + (q ? 0.38 : 0.43), 0.036),
          );
    } else if (i < load) {
      d.push(
        ...blob(x, y + 0.17 * k, r * k, last ? 0.4 * (1 - fresh) : 0.1, W * 1.2),
        ...hatch(x, y + 0.16, r * 0.8, r * 0.75, 7, W * 1.15, 1),
      );
      if (last) d.push(...ticks(x, y + 0.17, 5, 0.24, 0.24 + 0.12 * fresh + 0.04, 0.3, 2.84));
    } else
      d.push(
        ...dashes(
          [
            x - 0.13,
            y + 0.05,
            x - 0.155,
            y + 0.16,
            x - 0.08,
            y + 0.3,
            x + 0.06,
            y + 0.31,
            x + 0.155,
            y + 0.18,
            x + 0.13,
            y + 0.05,
          ],
          0.075,
          0.055,
          W * 0.85,
          0.8,
        ),
      );
  }
  return d;
}
export { at, star };
