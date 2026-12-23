/**
 * src/pot/cast/memories.ts: what the thumbprints remember. The print itself is always part of the picture, the way children turn their thumbprints into things.
 * Each is a little film of four or five seconds, and all of them together are one story, in whatever order they are found: somebody made him, played
 * with him here every day, grew, had to go off in the mornings, and one evening was called away in the middle of making.
 * Drawn around (0, 0), the middle of the print, which is about 0.6 wide and 0.8 high. The ground is at G. Nothing may be lower: he is standing just there.
 */
import { arc, curve, line, noise, type Drawing } from './scratch';
import { grass, leaf } from './goat';
import {
  W,
  arcTo,
  at,
  blob,
  child,
  dot,
  hair,
  hatch,
  squish,
  star,
  ticks,
  type ChildOpts,
  type SquishOpts,
} from './draw';
import { clamp, mix, smooth } from '../../types';

const RX = 0.29,
  RY = 0.37,
  G = -0.5;
/** How far above the ledge the middle of a print is, and how many pages the quiet life afterwards has. */
export const PRINT_Y = 0.56,
  IDLE = 8;
/** The print: whorls going round a middle that is not quite the middle. */
export function print(): Drawing {
  const d: Drawing = [];
  for (let i = 0; i < 7; i++) {
    const k = (i + 0.6) / 7,
      c = 0.05 * (1 - k);
    const q: number[] = [],
      n = 26,
      gap = i > 2 ? 0.5 * Math.sin(i * 2.3) : 0;
    for (let j = 0; j <= n; j++) {
      const a = -1.4 + gap + (j / n) * (i > 3 ? 5.3 : 6.0),
        w = 1 + 0.05 * (noise(a * 2 + i, i) - 0.5);
      q.push(Math.cos(a) * RX * k * w + c, Math.sin(a) * RY * k * w - c * 1.4);
    }
    d.push({ p: q, w: 0.0125, d: 0.9 });
  }
  return d;
}

/** s: seconds since he pressed (the first one is spent drawing the opening picture). b: 0..1, going round for ever: the small life that is left when it is over. */
export interface Film {
  time: number;
  /** which side she is on, mostly: that side should be free */ side?: 1 | -1;
  draw(s: number, b: number): Drawing;
}
type P2 = [number, number];
const g = (a: number, b: number, y = G): Drawing => [
  { p: curve([a, y, (a * 2 + b) / 3, y + 0.03, (a + b * 2) / 3, y - 0.02, b, y + 0.01], 0.1), w: W * 1.1 },
];
const e = smooth,
  up = (s: number, a: number, b: number) => (s <= a || s >= b ? 0 : Math.sin(((s - a) / (b - a)) * Math.PI)),
  sw = (b: number, n = 1, ph = 0) => Math.sin((b * n + ph) * 6.283),
  wink = (b: number, at = 0.5) => (Math.abs(b - at) < 0.07 ? 1 : 0),
  faint = (d: Drawing, k: number): Drawing =>
    k <= 0.02 ? [] : k >= 1 ? d : d.map((s) => ({ ...s, d: (s.d ?? 1) * k }));
/** Him, as she saw him: about as high as her knee. */
const him = (x: number, y: number, o: SquishOpts = {}) => squish(x, G + y, { k: 0.62, m: 0.7, ...o });
/** Her. Anybody who is making something has their hair like that. */
const kid = (x: number, y = 0, o: ChildOpts = {}, k = 0.9) => child(x, G + y, k, o);
const calls = (x: number, y: number, side: number, s: number, t: number): Drawing =>
  s < t || s > t + 0.55
    ? []
    : [0, 1, 2]
        .filter((i) => (s - t) * 9 > i)
        .map((i) => ({ p: arcTo(x + side * i * 0.15, y, 0.1 + i * 0.06, side), w: W * 1.15 }));
const drops = (x: number, y: number, s: number, h: number, n = 4): Drawing =>
  Array.from({ length: n }, (_, i) => {
    const u = (s * 2.1 + i / n) % 1;
    return { p: line(x + (i - n / 2) * 0.07, y - u * h, x + (i - n / 2) * 0.07 - 0.015, y - u * h - 0.08), w: W * 0.8 };
  });
const cloud = (x: number, y: number, k = 1): Drawing => [
  {
    p: curve(
      [-0.32, 0, -0.24, 0.14, -0.08, 0.12, 0, 0.24, 0.2, 0.17, 0.27, 0, -0.32, 0].map(
        (v, i) => (i & 1 ? y : x) + v * k,
      ),
    ),
    w: W * 0.85,
  },
];

export const FILMS: Record<string, Film> = {
  /** How he was made. The print is her jumper, behind the table: a lump, one eye, two, three, and the first thing he ever sees is this. */
  maker: {
    time: 5,
    side: 1,
    draw(s, b) {
      const n = s < 1.45 ? 0 : s < 1.95 ? 1 : s < 2.45 ? 2 : 3,
        x = 1.12,
        live = s > 3,
        lid = s < 3 ? 1 : s < 3.25 ? 0.45 : wink(b),
        boop = up(s, 3.95, 4.35),
        hopY = 0.22 * up(s, 3.45, 3.8),
        poke = s < 2.7 ? 1 : s > 3.8 && s < 4.4 ? 1 : 0,
        T: P2 =
          s < 1.2
            ? [x - 0.1, 0.05]
            : s < 2.7
              ? ([
                  [x - 0.17, -0.02],
                  [x, 0.12],
                  [x + 0.16, 0.02],
                ][Math.min(2, Math.floor((s - 1.2) / 0.5))] as P2)
              : [x - 0.02, mix(0.32, -0.12, boop)],
        tap = s < 2.7 ? 0.1 * Math.abs(Math.cos(((s - 1.2) / 0.5) * Math.PI)) : 0,
        j = s > 3.2 ? 0.03 * sw(b, 2) : 0,
        d: Drawing = [];
      const lk = s < 1.2 ? 0.03 : 0.055,
        hy = 0.69 + Math.abs(j) - (boop > 0.3 ? 0.04 : 0),
        big = s > 2.45; // her face: tongue out while she works, all smile when he looks back
      d.push(
        { p: line(-1.75, G, 1.85, G), w: W * 1.4 },
        { p: line(-1.7, G - 0.07, 1.8, G - 0.07), w: W * 0.7 },
        { p: curve([-0.12, 0.45, -0.33, 0.33, -0.4, 0, -0.38, G + 0.02]), w: W * 1.1 },
        { p: curve([0.12, 0.45, 0.33, 0.33, 0.4, 0, 0.38, G + 0.02]), w: W * 1.1 },
      );
      d.push(
        { p: arc(j, hy, 0.25, 0.24, 1.7, 8.1), w: W * 1.2 },
        ...hair(j, hy, 0.25),
        dot(j - 0.07 + lk, hy + 0.01, 0.03),
        dot(j + 0.1 + lk, hy, 0.03),
        {
          p: big
            ? curve([j - 0.07 + lk, hy - 0.08, j + 0.02 + lk, hy - 0.14, j + 0.11 + lk, hy - 0.09])
            : line(j - 0.03 + lk, hy - 0.1, j + 0.08 + lk, hy - 0.1),
          w: W,
        },
        ...(big ? [] : [{ p: arc(j + 0.06 + lk, hy - 0.12, 0.025, 0.035, 3.2, 6.3), w: W * 0.8 }]),
      );
      d.push(
        { p: curve([-0.36, 0.2, -0.62, -0.12, -0.7, -0.42]), w: W * 1.3 },
        ...ticks(-0.7, -0.43, 3, 0.02, 0.07, 3.3, 5.2),
      );
      if (poke) {
        const tx = T[0],
          ty = T[1] + tap;
        d.push(
          { p: curve([0.36, 0.2, 0.62, Math.max(0.1, ty + 0.16), tx - 0.12, ty + 0.12]), w: W * 1.3 },
          { p: line(tx - 0.12, ty + 0.12, tx, ty), w: W * 1.3 },
          { p: arc(tx - 0.14, ty + 0.09, 0.05, 0.045, 0.5, 5.6), w: W },
        );
      } else
        d.push(
          { p: curve([0.36, 0.2, 0.62, -0.12, 0.7, -0.42]), w: W * 1.3 },
          ...ticks(0.7, -0.43, 3, 0.02, 0.07, 4.2, 6.1),
        );
      d.push(
        ...(n
          ? him(x, 0.01 + hopY, {
              k: 0.72,
              eyes: n,
              lid,
              lx: -1,
              ly: 0.4,
              m: live ? 1 : 0,
              o: s > 3.4 ? 0.5 : 0,
              sq: boop * 0.8,
              hands:
                hopY > 0.05
                  ? [-0.5, 0.75, 0.5, 0.75]
                  : s > 4.4
                    ? [-0.52, 0.45 + 0.2 * Math.max(0, sw(b, 2)), 0.5, 0.2]
                    : undefined,
            })
          : blob(x, G + 0.2, 0.22)),
      );
      if (n === 0) d.push(...blob(x + 0.42, G + 0.07, 0.07));
      if (n < 2) d.push(...blob(x + 0.58, G + 0.06, 0.065));
      if (boop > 0.6)
        d.push(...ticks(x, G + 0.12, 3, 0.42, 0.54, 0.1, 0.8), ...ticks(x, G + 0.12, 3, 0.42, 0.54, 2.34, 3.04));
      d.push(...blob(-1.15, G + 0.13, 0.13), ...blob(-1.42, G + 0.07, 0.07, 0.4));
      return d;
    },
  },
  /** Every evening somebody called from the house, and every evening she ran. And came back, because she had forgotten something. */
  sun: {
    time: 5.2,
    side: -1,
    draw(s, b) {
      const toss = up(s, 1.0, 1.5) + up(s, 1.6, 2.15),
        run = e(2.6, 3.1, s),
        back = e(3.45, 3.8, s),
        home = e(4.2, 4.9, s),
        x = mix(mix(mix(-0.72, -1.4, run), -0.98, back), -1.42, home),
        has = s < 2.3 || s > 3.95,
        d: Drawing = [],
        set = e(2.2, 4.6, s),
        go = (run > 0 && run < 1) || (back > 0 && back < 1) || (home > 0 && home < 1),
        step = go ? 0.05 * Math.abs(Math.sin(s * 18)) : 0;
      d.push(...ticks(0, 0.02, 11, 0.47, 0.47 + (0.2 + 0.035 * sw(b, 2)) * (1 - 0.5 * set), -0.3, 3.44, W * 1.1), {
        p: curve([-1.95, G, -1.0, G + 0.02, -0.45, G + 0.08, 0, G + 0.07, 0.5, G + 0.09, 1.1, G + 0.02, 1.9, G]),
        w: W * 1.2,
      });
      d.push(
        { p: line(-1.95, G + 0.02, -1.95, G + 0.68, -1.74, G + 0.98, -1.52, G + 0.68, -1.52, G + 0.02), w: W * 1.1 },
        { p: line(-1.86, G + 0.02, -1.86, G + 0.42, -1.66, G + 0.42, -1.66, G + 0.02), w: W * 0.9 },
        ...(s > 2.2 ? hatch(-1.76, G + 0.22, 0.09, 0.19, 5) : []),
        ...calls(-1.42, G + 0.5, 1, s, 2.2),
        ...calls(-1.42, G + 0.5, 1, s, 2.55),
      );
      d.push(
        { p: curve([1.2, G + 0.03, 1.22, G + 0.3, 1.18, G + 0.55]), w: W * 1.4 },
        {
          p: curve([
            0.92,
            G + 0.55,
            0.85,
            G + 0.82,
            1.08,
            G + 1.05,
            1.36,
            G + 1.0,
            1.5,
            G + 0.75,
            1.4,
            G + 0.52,
            1.15,
            G + 0.5,
            0.92,
            G + 0.55,
          ]),
          w: W,
        },
      );
      d.push(
        ...kid(
          x,
          0.03 + step,
          {
            l: has ? [-0.17, 1.2] : [-0.35, 0.35],
            r: has ? [0.17, 1.2] : [0.35, 0.4],
            look: run > 0 && back <= 0 ? -1 : home > 0 ? 1 : 0.3,
            ly: has ? 1 : 0,
            dir: back > 0 && home <= 0 ? 1 : -1,
          },
          0.78,
        ),
      );
      d.push(
        ...(has
          ? him(x, 0.98 + step + 0.42 * toss, {
              k: 0.46,
              lx: 1,
              ly: 0.4,
              m: 1,
              o: toss > 0.1 ? 1 : 0,
              lid: s > 5 ? wink(b) : 0,
              hands: toss > 0.1 || s > 5 ? [-0.5, 0.75, 0.5, 0.75 + 0.1 * sw(b, 2)] : undefined,
            })
          : him(-0.72, 0.03, {
              k: 0.46,
              lx: -1,
              ly: 0.7,
              m: back > 0 ? 1 : -1,
              hands: back > 0 ? [-0.55, 0.7, 0.5, 0.7] : undefined,
            })),
      );
      return d;
    },
  },
  /** The cat was there first, and would like that to be understood. */
  cat: {
    time: 4.8,
    side: 1,
    draw(s, b) {
      const paw = s < 1.6 ? 0 : s < 2.0 ? e(1.6, 2.0, s) : 1,
        dn = Math.max(e(2.2, 2.32, s) * (1 - e(2.95, 3.05, s)), e(3.55, 3.65, s)),
        pop = up(s, 3.0, 3.4),
        look = s < 1.4 || (s > 3.05 && s < 3.5),
        t = 0.12 * sw(b, 1),
        d: Drawing = [],
        hx = 0.72,
        px = mix(0.24, hx, paw),
        py = paw ? mix(0.16, G + 0.24, dn) : G + 0.03;
      d.push(
        { p: curve([-0.27, -0.44, -0.41, -0.1, -0.31, 0.32, -0.16, 0.42]), w: W * 1.1 },
        { p: curve([0.27, -0.44, 0.41, -0.1, 0.31, 0.32, 0.16, 0.42]), w: W * 1.1 },
        {
          p: curve(
            [-0.2, 0.46, -0.24, 0.62, -0.21, 0.88, -0.1, 0.76, 0.1, 0.76, 0.21, 0.88, 0.24, 0.62, 0.18, 0.47, 0, 0.42],
            0.036,
            true,
          ),
          w: W * 1.2,
        },
      );
      if (look) d.push(dot(-0.07, 0.61, 0.03), dot(0.11, 0.61, 0.03));
      else
        d.push(
          { p: curve([-0.13, 0.63, -0.09, 0.6, -0.05, 0.63]), w: W },
          { p: curve([0.05, 0.63, 0.09, 0.6, 0.13, 0.63]), w: W },
        );
      d.push(
        { p: line(-0.02, 0.555, 0.02, 0.555), w: W * 1.1 },
        { p: curve([-0.06, 0.51, -0.03, 0.495, 0, 0.525, 0.03, 0.495, 0.06, 0.51]), w: W * 0.7 },
        ...[-1, 1].flatMap((f) =>
          [0, 1].map((i) => ({ p: line(f * 0.09, 0.54 - i * 0.03, f * 0.37, 0.58 - i * 0.08), w: W * 0.5 })),
        ),
      );
      d.push({ p: curve([-0.3, -0.42, -0.6, -0.44, -0.78, -0.25, -0.68 + t, -0.05, -0.8 + t * 2, 0.08]), w: W * 1.6 });
      d.push(
        ...him(hx, 0.02 + 0.2 * pop, {
          sq: dn,
          lid: 0,
          lx: s < 1.5 ? -1 : dn > 0.5 ? -0.3 + 0.3 * sw(b, 1) : -0.7,
          ly: dn > 0.5 ? 0.1 : 1,
          m: dn > 0.5 || pop > 0 ? -0.8 : 0.7,
          o: pop > 0.1 ? 1 : 0,
          hands: s < 1.5 ? [-0.55, 0.45 + 0.15 * sw(s, 3), 0.5, 0.2] : pop > 0.1 ? [-0.5, 0.7, 0.5, 0.7] : undefined,
        }),
      );
      if (paw)
        d.push(
          {
            p: curve([
              0.33,
              0.12,
              0.5,
              py + 0.16,
              px - 0.05,
              py + 0.12,
              px + 0.1,
              py + 0.06,
              px + 0.06,
              py - 0.03,
              px - 0.08,
              py - 0.03,
              0.42,
              py - 0.02 + 0.04 * dn,
              0.36,
              -0.08,
            ]),
            w: W * 1.2,
          },
          { p: line(px + 0.0, py - 0.02, px + 0.0, py + 0.03), w: W * 0.8 },
        );
      else d.push({ p: curve([0.12, G + 0.1, 0.14, G + 0.02, 0.28, G + 0.02, 0.3, G + 0.08]), w: W });
      d.push(
        ...g(-1.1, 1.9),
        ...kid(
          1.42,
          dn > 0.5 ? 0.05 * Math.abs(sw(b, 2)) : 0,
          { l: s > 2.3 ? [-0.06, 0.78] : [-0.4, 0.3], r: s > 2.3 ? [0.12, 0.42] : undefined, look: -1, dir: -1, m: 1 },
          0.92,
        ),
      );
      return d;
    },
  },
  /** The balloon wanted to go. He only wanted to see how it was tied. */
  balloon: {
    time: 5,
    side: -1,
    draw(s, b) {
      const j = clamp((s - 1.15) / 0.75, 0, 1),
        top = j >= 1,
        sq = top ? 0.6 * up(s, 1.9, 2.3) : 0,
        rise = 0.42 * e(2.5, 3.6, s) + (s > 3.6 ? 0.04 * sw(b) : 0),
        kick = rise > 0.05 ? sw(s > 4.9 ? b : s * 1.6, 1) : 0,
        x = -1.12,
        hx = x + 0.38,
        hy = G + rise + 0.62,
        d: Drawing = [],
        sway = 0.04 * sw(b);
      d.push(
        { p: arc(0, 0.02, 0.36, 0.43, -1.57, 4.71), w: W * 1.1 },
        { p: line(-0.05, -0.47, 0, -0.41, 0.05, -0.47, -0.05, -0.47), w: W },
        { p: curve([0, -0.47, -0.2, -0.46 + rise * 0.3, -0.48, (hy - 0.47) / 2 - 0.05, hx, hy]), w: W * 0.9 },
      );
      const c = kid(0, 0, {
        r: [0.42, 0.7],
        l: rise > 0.1 ? [-0.42, 0.75 + 0.1 * kick] : s < 1.2 ? [-0.25, 0.75] : [-0.34, 0.5],
        look: 1,
        ly: 1,
        m: rise > 0.1 ? 0.2 : 1,
      });
      d.push(
        ...at(
          c.map((q) => ({ ...q, p: q.p.map((v, i) => (i & 1 ? v - G : v)) })),
          x + sway,
          G + rise,
          0.1 * kick,
        ),
      );
      if (j < 1)
        d.push(
          ...him(mix(x - 0.2, 0, j), j > 0 ? mix(0.72, 0.98, j) + 0.42 * Math.sin(j * Math.PI) : 0.7, {
            k: 0.5,
            lx: 1,
            ly: 0.6,
            o: j > 0 ? 1 : 0,
            hands: j > 0 ? [-0.5, 0.75, 0.5, 0.75] : undefined,
          }),
        );
      else
        d.push(
          ...him(0, 0.96, {
            k: 0.5,
            sq,
            lx: rise > 0.05 ? -1 : 0.4,
            ly: rise > 0.05 ? -0.9 : 0.8,
            m: rise > 0.1 && s < 4.6 ? -0.7 : 0.9,
            o: rise > 0.1 && s < 4.4 ? 1 : 0,
            lid: wink(b),
            hands: s > 4.4 ? [-0.5, 0.7 + 0.1 * sw(b, 2), 0.5, 0.7 - 0.1 * sw(b, 2)] : undefined,
          }),
        );
      d.push(...cloud(1.05 + 0.05 * sw(b), 0.62), ...cloud(1.55 - 0.03 * sw(b), 0.18, 0.7), ...g(-1.9, 1.6));
      return d;
    },
  },
  /** Somebody else with eyes on stalks. It is important to find out whose are longer. */
  snail: {
    time: 5,
    side: 1,
    draw(s, b) {
      const out = e(1.1, 1.6, s) * (1 - 0),
        a = 0.2 * out + 0.2 * e(2.35, 2.6, s) + 0.22 * e(3.15, 3.4, s),
        st = 0.2 + 0.6 * e(2.75, 3.0, s) + 0.6 * e(3.5, 3.8, s),
        jump = 0.14 * up(s, 1.35, 1.7),
        boop = s > 4.2,
        d: Drawing = [],
        hx = mix(-0.34, -0.62, out),
        ex = -0.02 + 0.02 * sw(b);
      d.push({ p: arc(0.02, 0, 0.35, 0.42, -1.2, 4.4), w: W * 1.2 });
      if (out > 0.05) {
        d.push(
          {
            p: curve([
              0.42,
              -0.46,
              0,
              -0.485,
              hx,
              -0.48,
              hx - 0.17,
              -0.36,
              hx - 0.17,
              -0.17,
              hx - 0.02,
              -0.08,
              hx + 0.12,
              -0.17,
              hx + 0.17,
              -0.31,
              -0.33,
              -0.28,
            ]),
            w: W * 1.2,
          },
          dot(hx - 0.09, -0.3, 0.018),
          { p: curve([hx - 0.13, -0.37, hx - 0.07, -0.4, hx - 0.01, -0.37]), w: W * 0.8 },
        );
        for (const f of [0, 1]) {
          const X = hx - 0.12 + f * 0.2 + ex * (1 + f),
            Y = -0.08 + a * (1 + 0.12 * f),
            shut = wink(b, 0.3);
          d.push(
            {
              p: curve([hx - 0.08 + f * 0.12, -0.1, (hx - 0.1 + f * 0.16 + X) / 2, (Y - 0.14) / 2, X, Y - 0.06]),
              w: W,
            },
            { p: arc(X, Y, 0.07, 0.07, 0, 6.6), w: W },
            shut ? { p: line(X - 0.04, Y, X + 0.04, Y), w: W } : dot(X - 0.025, Y + 0.005, 0.028),
          );
        }
      } else d.push({ p: curve([0.36, -0.44, 0, -0.47, -0.32, -0.42]), w: W });
      const x = s < 1.0 ? -1.12 : -1.14 - 0.1 * e(1.35, 1.5, s) + 0.12 * e(1.9, 2.3, s);
      d.push(
        ...him(x, 0.01 + jump, {
          st: st * 0.9,
          sq: s < 1.0 ? 0.3 : 0,
          lx: 1,
          ly: s > 2.6 ? 0.5 : 0,
          m: jump > 0 ? -1 : boop ? 1 : 0.1,
          o: jump > 0.01 ? 1 : 0,
          lid: wink(b, 0.6),
          hands: jump > 0 ? [-0.5, 0.7, 0.5, 0.7] : undefined,
        }),
      );
      if (s > 4.15 && s < 4.55) d.push(...ticks(-0.95, 0.2, 6, 0.1, 0.2, 0.4, 5.6));
      d.push(
        ...g(-1.7, 1.9),
        ...at(grass(4), 0.62, G),
        ...kid(
          1.25,
          s > 3.4 ? 0.03 * Math.abs(sw(b, 2)) : 0,
          { sit: 0.6, l: [-0.2, 0.62], r: [0.3, 0.2], look: -1, dir: -1, m: 1, ly: -0.4 },
          0.95,
        ),
      );
      return d;
    },
  },
  /** Water makes flowers come out. He got wet too, so. */
  flower: {
    time: 5.2,
    side: -1,
    draw(s, b) {
      const n = Math.floor(clamp((s - 1.05) * 6, 0, 9)),
        mine = e(3.7, 3.9, s) * (1 + 0.4 * up(s, 3.85, 4.2)),
        pour = s > 0.95 && s < 3.4,
        d: Drawing = [],
        sway = 0.03 * sw(b),
        him_ = -0.72,
        tilt = pour ? -0.5 : 0;
      for (let i = 0; i < n; i++) {
        const a = (((i * 4) % 9) / 9) * 6.283 + 0.55 + sway,
          c = Math.cos(a),
          q = Math.sin(a),
          r = i === n - 1 && n < 9 ? 0.75 : 1,
          p = (R: number, o: number): P2 => [
            c * (0.44 + (R - 0.44) * r) * 0.82 - q * o,
            0.08 + q * (0.44 + (R - 0.44) * r) * 0.92 + c * o,
          ];
        d.push({
          p: curve([...p(0.44, -0.05), ...p(0.6, -0.12), ...p(0.72, 0), ...p(0.6, 0.12), ...p(0.44, 0.05)]),
          w: W * 1.1,
        });
      }
      d.push({ p: curve([0.03, -0.4, 0.02, G]), w: W * 1.6 }, ...g(-1.95, 1.5), ...leaf(0.05, G + 0.04, 0.5, 1.5));
      d.push(
        ...kid(-1.4, s > 4 ? 0.08 * Math.abs(sw(b, 2)) : 0, {
          r: s > 3.5 ? [0.36, 0.95] : [0.36, 0.8],
          l: s > 3.8 ? [-0.36, 0.95] : [-0.28, 0.5],
          look: 1,
          ly: s > 3.5 ? -1 : 0.4,
        }),
      );
      if (s < 3.55)
        d.push(
          ...at(
            [
              { p: line(-0.13, -0.1, 0.13, -0.1, 0.12, 0.13, -0.12, 0.13, -0.13, -0.1), w: W * 1.1 },
              { p: line(0.13, -0.02, 0.33, 0.12), w: W },
              { p: line(0.28, 0.17, 0.38, 0.07), w: W * 1.2 },
              { p: curve([-0.12, 0.1, -0.24, 0.05, -0.13, -0.06]), w: W * 0.9 },
            ],
            -0.96,
            G + 0.78,
            tilt,
          ),
        );
      if (pour) d.push(...drops(-0.62, G + 0.72, s, 0.5, 3), ...drops(-0.4, G + 0.75, s + 0.3, 0.45, 3));
      d.push(
        ...him(him_, 0.01, {
          sq: pour ? 0.25 + 0.1 * Math.sin(s * 12) : 0,
          lid: pour ? 0.9 : s < 3.7 ? 0 : wink(b),
          lx: s > 3.7 ? 0 : 0.7,
          ly: 1,
          m: pour ? -0.6 : s < 3.7 ? -0.2 : 1,
          hands: mine > 0.5 ? [-0.55, 0.62 + 0.08 * sw(b, 2), 0.55, 0.62 - 0.08 * sw(b, 2)] : undefined,
        }),
      );
      if (mine > 0.05) {
        const fx = him_ + 0.02,
          fy = G + 0.72;
        d.push(
          { p: line(fx, fy - 0.13, fx, fy - 0.02), w: W },
          { p: arc(fx, fy + 0.05, 0.045 * mine, 0.045 * mine, 0, 6.6), w: W },
          ...Array.from({ length: 6 }, (_, i) => ({
            p: arc(
              fx + Math.cos(i * 1.047) * 0.11 * mine,
              fy + 0.05 + Math.sin(i * 1.047) * 0.11 * mine,
              0.05 * mine,
              0.05 * mine,
              0,
              6.6,
            ),
            w: W * 0.9,
          })),
        );
      }
      return d;
    },
  },
  /** He hugged a hedgehog. Everybody should, once. */
  hedgehog: {
    time: 5,
    side: 1,
    draw(s, b) {
      const hug = e(1.5, 1.85, s) * (1 - e(2.25, 2.4, s)),
        ow = up(s, 2.25, 2.7),
        spiky = s > 2.3,
        x = -1.3 + 0.34 * hug + (spiky ? -0.02 : 0),
        d: Drawing = [],
        sn = 0.02 * sw(b, 2),
        breathe = 0.02 * sw(b);
      for (let i = 0; i < 17; i++) {
        if (spiky && i > 11 && i < 16) continue;
        const a = -0.35 + i * 0.19,
          l = 0.16 + 0.05 * (i % 2) + breathe + 0.08 * hug;
        d.push({
          p: line(
            Math.cos(a) * 0.33,
            Math.sin(a) * 0.42,
            Math.cos(a - 0.12) * (0.42 + l) * 0.86,
            Math.sin(a - 0.12) * (0.42 + l),
          ),
          w: W,
        });
      }
      d.push(
        {
          p: curve([
            -0.33,
            -0.05,
            -0.55,
            -0.12,
            -0.78,
            -0.26 + sn,
            -0.72,
            -0.36 + sn,
            -0.45,
            -0.42,
            0.1,
            -0.44,
            0.4,
            -0.36,
          ]),
          w: W * 1.2,
        },
        dot(-0.79, -0.27 + sn, 0.04),
        hug > 0.5 ? { p: line(-0.55, -0.2, -0.49, -0.2), w: W } : dot(-0.52, -0.2, 0.026),
        ...[-0.4, -0.2, 0.15, 0.32].map((q) => ({ p: line(q, -0.44, q - 0.05, G), w: W * 1.2 })),
        ...g(-1.8, 1.7),
      );
      d.push(
        ...him(x, 0.01 + 0.3 * ow + (s > 4 ? 0.05 * Math.abs(sw(b, 2)) : 0), {
          lx: s > 2.9 && s < 3.6 ? -0.3 : 1,
          ly: s > 2.9 && s < 3.6 ? -1 : 0,
          lean: hug * 0.5,
          lid: hug > 0.4 ? 1 : 0,
          m: ow > 0 ? -1 : s > 3.6 || s < 2.2 ? 1 : 0,
          o: ow > 0.1 ? 1 : 0,
          hands:
            s < 2.3
              ? [-0.3, 0.3, 0.62, 0.55]
              : ow > 0.1
                ? [-0.5, 0.8, 0.5, 0.8]
                : s > 3.6
                  ? [-0.55, 0.5, 0.55, 0.5]
                  : undefined,
        }),
      );
      if (spiky) {
        const hy = G + 0.01 + 0.3 * ow;
        for (const [a, r] of [
          [0.1, 0.24],
          [0.55, 0.26],
          [2.4, 0.26],
          [2.85, 0.24],
          [3.3, 0.25],
          [-0.25, 0.25],
        ])
          d.push({
            p: line(
              x + Math.cos(a) * r * 0.75,
              hy + 0.17 + Math.sin(a) * r * 0.7,
              x + Math.cos(a) * (r + 0.13),
              hy + 0.17 + Math.sin(a) * (r + 0.1),
            ),
            w: W,
          });
      }
      if (ow > 0.2) d.push(...ticks(x, G + 0.75, 5, 0.2, 0.34, 0.4, 2.74));
      d.push(
        ...kid(
          1.15,
          s > 2.4 ? 0.04 * Math.abs(sw(b, 2)) : 0,
          { l: s > 2.3 ? [-0.08, 0.76] : [-0.42, 0.45], look: -1, dir: -1, ly: -1 },
          0.88,
        ),
      );
      return d;
    },
  },
  /** One afternoon in the bath. He asked the whale what the hole was for. */
  whale: {
    time: 5,
    side: 1,
    draw(s, b) {
      const walk = e(1.0, 1.8, s),
        rum = s > 2.1 && s < 2.6,
        up_ = e(2.6, 2.85, s),
        h = up_ * (0.58 + 0.05 * sw(b, 2)),
        sh = rum ? 0.02 * Math.sin(s * 70) : 0,
        hx = mix(0.2, -0.14, walk),
        d: Drawing = [];
      d.push(
        {
          p: curve([
            -0.5,
            -0.42,
            -0.74,
            -0.1,
            -0.5,
            0.3,
            0,
            0.45,
            0.45,
            0.24,
            0.75,
            -0.14,
            1.0,
            -0.12,
            1.08,
            0.18 + 0.05 * sw(b),
            1.2,
            -0.02 + 0.03 * sw(b),
            1.4,
            0.06 + 0.05 * sw(b),
            1.22,
            -0.26,
            0.9,
            -0.4,
            0.5,
            -0.45,
            -0.5,
            -0.42,
          ]),
          w: W * 1.2,
        },
        rum ? { p: line(-0.56, -0.05, -0.46, -0.05), w: W } : dot(-0.51, -0.05, 0.035),
        { p: curve([-0.68, -0.22, -0.5, -0.27, -0.36, -0.2 + (up_ ? 0.05 : 0)]), w: W },
      );
      if (up_ > 0)
        d.push(
          ...[-0.05, 0.03].map((o) => ({
            p: curve([-0.14 + o, 0.42, -0.12 + o * 1.5, 0.42 + h * 0.5, -0.14 + o * 2.2, 0.42 + h]),
            w: W * 0.9,
          })),
          ...[-1, 1].flatMap((f) =>
            [0, 1].map((i) => ({
              p: curve([
                -0.14 + f * 0.08,
                0.4 + h,
                -0.14 + f * (0.26 + i * 0.1),
                0.48 + h - i * 0.05,
                -0.14 + f * (0.36 + i * 0.12),
                0.2 + h * 0.8 - i * 0.1 - 0.06 * sw(b, 2, i * 0.4),
              ]),
              w: W * 0.8,
            })),
          ),
        );
      d.push(
        ...him(hx + sh, 0.94 + h + 0.06 * Math.abs(Math.sin(walk * 9.4)) * (walk < 1 ? 1 : 0), {
          k: 0.46,
          lx: s < 2.5 ? -0.3 : 0.5,
          ly: s < 2.5 ? -1 : 0.3,
          m: up_ ? 1 : 0.3,
          o: up_ ? 1 : 0,
          lid: s > 4.9 ? wink(b) : 0,
          hands: up_ ? [-0.5, 0.75 + 0.1 * sw(b, 2), 0.5, 0.75 - 0.1 * sw(b, 2)] : undefined,
        }),
      );
      d.push(
        ...child(0.42, 0.13, 0.72, {
          sit: 0.7,
          l: up_ ? [-0.34, 0.85] : [-0.28, 0.5],
          r: up_ ? [0.36, 0.9] : [0.3, 0.3],
          look: -1,
          dir: 1,
          ly: up_ ? 1 : 0,
          m: 1,
        }),
        ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({
          p: curve(
            [-1.75, G + 0.02, -1.62, G + 0.12, -1.48, G, -1.35, G + 0.08].map((v, k) =>
              k & 1 ? v : v + i * 0.52 + 0.06 * sw(b),
            ),
          ),
          w: W * 1.1,
        })),
      );
      return d;
    },
  },
  /** There was no carrot. */
  snowman: {
    time: 5.2,
    side: -1,
    draw(s, b) {
      const hat = e(1.05, 1.45, s),
        lift = e(2.4, 3.2, s),
        on = s >= 3.2,
        kx = -1.05 + 0.32 * e(2.5, 3.0, s) - 0.3 * e(3.3, 3.8, s),
        d: Drawing = [];
      d.push(
        { p: arc(0, -0.02, 0.38, 0.44, 0, 6.6), w: W * 1.2 },
        { p: arc(0, 0.64, 0.24, 0.23, 0, 6.6), w: W * 1.2 },
        dot(-0.06, 0.72, 0.028),
        dot(0.11, 0.72, 0.028),
        { p: curve([-0.06, 0.52, 0.03, 0.49, 0.12, 0.53]), w: W * (on ? 1 : 0.7) },
        { p: curve([0.36, 0.14, 0.6, 0.3, 0.78, 0.5]), w: W * 1.1 },
        { p: line(0.6, 0.3, 0.78, 0.3), w: W * 0.9 },
        { p: curve([-0.36, 0.1, -0.52, 0.18, -0.66, 0.12]), w: W * 1.1 },
      );
      const X = mix(-0.75, 0, hat),
        Y = mix(0.62, 0.86, hat) + 0.25 * Math.sin(hat * Math.PI);
      d.push(
        { p: line(X - 0.26, Y, X + 0.26, Y), w: W * 1.3 },
        { p: line(X - 0.16, Y + 0.01, X - 0.15, Y + 0.26, X + 0.15, Y + 0.26, X + 0.16, Y + 0.01), w: W * 1.1 },
      );
      const hold: P2 = [0.42, mix(0.62, 1.18, lift)];
      d.push(
        ...kid(
          kx,
          s > 4 ? 0.08 * Math.abs(sw(b, 2)) : 0,
          {
            r: s < 1.05 ? [0.32, 1.15] : lift > 0 && !on ? hold : on ? [0.35, 1.0] : [0.3, 0.35],
            l: on ? [-0.35, 1.0] : s > 1.6 && s < 2.4 ? [-0.14, 0.72] : [-0.32, 0.4],
            look: s > 1.9 && s < 2.4 ? 1 : 1,
            ly: s > 1.9 && s < 2.5 ? -1 : 0.4,
            m: s > 1.5 && s < 1.95 ? 0 : 1,
          },
          0.95,
        ),
      );
      if (on)
        d.push(
          ...at(
            squish(0, 0, {
              k: 0.42,
              lx: 0.4 * sw(b),
              ly: -0.6,
              m: -0.6,
              lid: wink(b, 0.3),
              hands: [-0.42, 0.05, 0.42, 0.05],
            }),
            -0.02,
            0.62,
            1.45,
          ),
        );
      else if (lift > 0)
        d.push(...squish(kx + 0.42 * 0.95, G + hold[1] * 0.95, { k: 0.46, lx: 1, ly: 0.4, m: -0.2, o: 0.6 }));
      else
        d.push(
          ...him(-0.6, 0.01, {
            k: 0.5,
            lx: s < 1.6 ? 0.6 : -1,
            ly: 1,
            m: s > 1.95 ? -0.1 : 0.8,
            hands: s < 1.5 ? [-0.5, 0.6, 0.5, 0.6] : undefined,
          }),
        );
      d.push(
        ...g(-1.9, 1.5),
        ...Array.from({ length: 11 }, (_, i) => {
          const f = (i * 0.37 + b * (1 + (i % 2))) % 1;
          return dot(-1.8 + ((i * 0.71) % 3.5) + 0.05 * sw(b, 1, i * 0.3), 1.3 - f * 1.6, 0.018);
        }),
      );
      return d;
    },
  },
  /** In the mornings she had to go somewhere with a bag. He had thought about that, and had a plan. */
  bag: {
    time: 5.2,
    side: 1,
    draw(s, b) {
      const j = clamp((s - 1.05) / 0.5, 0, 1),
        inn = j >= 1 && s < 3.3,
        peep = e(2.2, 2.4, s),
        out = clamp((s - 3.1) / 0.55, 0, 1),
        d: Drawing = [],
        hx = out > 0 ? mix(0, -0.92, out) : mix(-0.95, 0, j),
        pat = up(s, 3.8, 4.3),
        wave = s > 4.3 ? 0.12 * sw(b, 2) : 0,
        kx = 0.98 - 0.22 * up(s, 2.7, 4.4) + 0.2 * e(4.4, 4.9, s);
      d.push(
        {
          p: curve([-0.4, 0.38, -0.46, 0, -0.42, G + 0.02, 0, G - 0.0, 0.42, G + 0.02, 0.46, 0, 0.4, 0.38]),
          w: W * 1.2,
        },
        { p: line(-0.42, 0.38, 0.42, 0.38), w: W },
        { p: curve([-0.16, 0.44, -0.14, 0.6, 0, 0.64, 0.14, 0.6, 0.16, 0.44]), w: W * 1.1 },
      );
      d.push(
        {
          p:
            inn && peep > 0
              ? curve([-0.42, 0.4, -0.3, 0.5, 0, 0.54, 0.3, 0.5, 0.42, 0.4])
              : curve([-0.42, 0.4, 0, 0.44, 0.42, 0.4]),
          w: W * 1.2,
        },
        ...[-0.2, 0.2].map((x) => ({ p: line(x, 0.4, x, 0.2, x + 0.06, 0.2, x + 0.06, 0.4), w: W * 0.7 })),
        ...g(-1.9, 1.9),
      );
      if (!inn)
        d.push(
          ...him(
            hx,
            j > 0 && out <= 0
              ? 0.9 * j + 0.4 * Math.sin(j * 3.14)
              : out > 0
                ? 0.92 * (1 - out) + 0.25 * Math.sin(out * 3.14)
                : 0.01,
            {
              k: 0.56,
              sq: pat * 0.5,
              lx: s < 1 ? 0.4 : 1,
              ly: 0.7,
              m: out > 0 ? (pat > 0 ? 0.6 : -0.1) : 0.8,
              lid: pat > 0.4 ? 0.8 : wink(b),
              hands: s > 4.4 ? [-0.5, 0.2, 0.55, 0.62 + wave * 0.7] : undefined,
            },
          ),
        );
      else if (peep > 0)
        for (const [x, y] of [
          [-0.17, 0.02],
          [0.02, 0.1],
          [0.19, 0.03],
        ])
          d.push(
            { p: line(x * 0.8, 0.5, x, 0.5 + y + 0.1 * peep), w: W },
            { p: arc(x, 0.55 + y + 0.1 * peep, 0.065, 0.065, 0, 6.8), w: W },
            dot(x + (s > 2.7 ? 0.03 : 0), 0.55 + y + 0.1 * peep, 0.03),
          );
      const reach: P2 = s > 2.75 && s < 3.2 ? [-0.62, 0.85] : [-0.32, 0.4];
      if (pat > 0 || (out > 0 && s < 4.35))
        d.push({
          p: curve([
            kx - 0.1,
            G + 0.62,
            0.2,
            0.62,
            mix(-0.3, -0.8, e(3.1, 3.7, s)),
            mix(0.75, 0.42, e(3.1, 3.7, s)) - 0.12 * pat,
          ]),
          w: W * 1.2,
        });
      d.push(
        ...kid(
          kx,
          0,
          {
            l: s > 4.35 ? [-0.38, 0.95 + wave] : reach,
            r: [0.3, 0.38],
            look: -1,
            dir: s > 4.4 ? 1 : -1,
            ly: -0.3,
            m: s > 4.3 ? 0.4 : 1,
          },
          0.98,
        ),
      );
      d.push({ p: line(1.62, G, 1.62, 1.12, 1.95, 1.18), w: W * 1.1 }, dot(1.7, 0.22, 0.03));
      return d;
    },
  },
  /** Every birthday she stood against the post, and so did he. */
  clock: {
    time: 5.6,
    side: 1,
    draw(s, b) {
      const age = s < 1.7 ? 0 : s < 2.75 ? 1 : 2,
        H = [0.52, 0.74, 0.98],
        k = H[age] * (1 + 0.05 * up(s, [0, 1.7, 2.75][age], [0, 1.7, 2.75][age] + 0.3)),
        whirl = e(1.15, 1.7, s) + e(2.2, 2.75, s),
        turn = whirl * 12.566 + (s > 5.4 ? b * 0.0 : 0),
        post = 1.0,
        top = (q: number) => G + 1.17 * q,
        st = s > 3.1 && s < 4.1 ? 0.9 * e(3.1, 3.5, s) : 0,
        carry = e(4.15, 4.7, s),
        d: Drawing = [];
      d.push(
        { p: arc(0, 0.0, 0.4, 0.47, 0, 6.5), w: W * 1.2 },
        { p: arc(0, 0.56, 0.12, 0.09, 0, 3.14), w: W * 1.1 },
        { p: line(-0.3, -0.36, -0.36, G), w: W * 1.3 },
        { p: line(0.3, -0.36, 0.36, G), w: W * 1.3 },
        ...ticks(0, 0, 12, 0.32, 0.37, 0, 5.76, W * 0.9),
      );
      for (const [l, r] of [
        [0.27, 1],
        [0.18, 1 / 12],
      ])
        d.push({ p: line(0, 0, Math.sin(turn * r + 0.6) * l, Math.cos(turn * r + 0.6) * l * 1.15), w: W * 1.7, e: 2 });
      if (whirl % 1 > 0.05 && whirl % 1 < 0.95) d.push(...ticks(0, 0, 6, 0.5, 0.62, s * 5, s * 5 + 5.2));
      d.push(
        { p: line(post, G, post, 1.32), w: W * 1.4 },
        { p: line(post + 0.07, G, post + 0.07, 1.32), w: W * 0.8 },
        ...g(-1.0, 1.95),
      );
      for (let i = 0; i <= age; i++) d.push({ p: line(post - 0.02, top(H[i]), post + 0.16, top(H[i])), w: W * 1.5 });
      for (let i = 0; i <= age; i++)
        d.push({ p: line(post - 0.14, G + 0.56 + i * 0.022, post + 0.01, G + 0.555 + i * 0.022), w: W * 1.1 });
      if (carry >= 1) d.push({ p: line(post - 0.16, 1.24, post + 0.16, 1.25), w: W * 1.8 });
      const kx = 1.46,
        hx = mix(0.72, kx, carry),
        hy = mix(0.01, 1.12 * H[2], carry) + 0.3 * Math.sin(carry * 3.14);
      d.push(
        ...kid(
          kx,
          0,
          {
            l: carry > 0 ? [-0.2, 1.1] : [-0.26, 0.4],
            r: carry > 0 ? [0.2, 1.1] : [0.26, 0.4],
            look: st > 0 || carry > 0 ? -0.6 : 0,
            ly: carry > 0 ? 1 : st ? -1 : 0,
            m: 1,
            dir: -1,
          },
          k,
        ),
      );
      d.push(
        ...him(hx, hy + (st > 0.6 ? 0.03 * Math.abs(Math.sin(s * 20)) : 0), {
          k: 0.5,
          st,
          lx: carry >= 1 ? 0.5 * sw(b) : 1,
          ly: carry >= 1 ? 0 : 1,
          m: age === 2 && s < 3.1 ? -0.8 : st ? -0.1 : 1,
          lid: st > 0.6 ? 0.4 : wink(b),
          hands: st ? [-0.35, 1.0, 0.35, 1.0] : carry >= 1 ? [-0.55, 0.6 + 0.1 * sw(b, 2), 0.55, 0.6] : undefined,
        }),
      );
      return d;
    },
  },
  /** At night he kept watch, because she was asleep and somebody had to be brave. */
  moon: {
    time: 5.6,
    side: -1,
    draw(s, b) {
      const sh = e(1.3, 2.3, s) * (1 - e(3.0, 3.15, s)),
        mouse = s > 3.05,
        run = e(3.6, 4.1, s),
        arm = e(4.2, 4.6, s),
        d: Drawing = [],
        fear = sh > 0.3 ? 0.012 * Math.sin(s * 60) : 0,
        hx = mix(-0.66, -1.08, arm),
        hy = mix(0.36, 0.4, arm),
        br = 0.02 * sw(b);
      d.push(
        ...[
          [0.55, 0.95, 0.06],
          [-0.55, 1.05, 0.05],
          [0.95, 0.55, 0.045],
          [1.5, 1.0, 0.06],
          [-1.2, 1.12, 0.045],
        ].flatMap(([x, y, r], i) => star(x, y, r * (1 + 0.25 * sw(b, 1, i * 0.23)), 0, W * 0.7)),
        { p: arc(0, 0.0, 0.36, 0.44, 0, 6.5), w: W * 1.1 },
      );
      d.push(
        { p: line(-1.95, G, -1.95, 0.32), w: W * 1.5 },
        { p: line(-0.52, G, -0.52, 0.0), w: W * 1.5 },
        { p: line(-1.95, G + 0.16, -0.52, G + 0.16), w: W * 1.2 },
        {
          p: curve([-1.55, G + 0.3, -1.2, G + 0.46 + br, -0.8, G + 0.38 + br, -0.54, G + 0.32, -0.54, G + 0.18]),
          w: W * 1.2,
        },
        { p: curve([-1.92, G + 0.18, -1.95, G + 0.36, -1.7, G + 0.4, -1.52, G + 0.3]), w: W },
      ); // bed, blanket, pillow
      d.push(
        { p: arc(-1.66, G + 0.56, 0.17, 0.16, 1.7, 8.1), w: W * 1.1 },
        ...hair(-1.68, G + 0.57, 0.17),
        { p: curve([-1.68, G + 0.56, -1.64, G + 0.535, -1.6, G + 0.56]), w: W * 0.9 },
        { p: curve([-1.57, G + 0.58, -1.54, G + 0.56, -1.51, G + 0.58]), w: W * 0.9 },
        { p: curve([-1.62, G + 0.47, -1.58, G + 0.46, -1.55, G + 0.475]), w: W * 0.8 },
      );
      if (sh > 0.02) {
        const X = mix(1.95, 1.05, sh),
          T = 0.15 + 0.95 * sh;
        d.push(
          {
            p: curve([
              X + 0.5,
              G,
              X + 0.42,
              G + T * 0.6,
              X + 0.25,
              G + T,
              X,
              G + T * 1.08,
              X - 0.22,
              G + T * 0.92,
              X - 0.3,
              G + T * 0.5,
              X - 0.34,
              G,
            ]),
            w: W * 1.4,
          },
          ...hatch(X + 0.08, G + T * 0.4, 0.3, T * 0.35, 6),
          ...[-1, 1].map((f) => ({
            p: line(
              X - 0.02 + f * 0.13 - 0.06,
              G + T * (f < 0 ? 1.0 : 1.02),
              X - 0.02 + f * 0.17,
              G + T * 1.38,
              X - 0.02 + f * 0.13 + 0.07,
              G + T * 1.0,
            ),
            w: W * 1.3,
          })),
          dot(X - 0.12, G + T * 0.8, 0.05),
          dot(X + 0.08, G + T * 0.82, 0.05),
          {
            p: line(
              X - 0.2,
              G + T * 0.58,
              X - 0.12,
              G + T * 0.5,
              X - 0.04,
              G + T * 0.6,
              X + 0.04,
              G + T * 0.5,
              X + 0.12,
              G + T * 0.6,
            ),
            w: W * 1.1,
          },
        );
      }
      if (mouse && run < 1) {
        const X = 1.0 + run * 0.9;
        d.push(
          {
            p: curve([
              X - 0.17,
              G + 0.04,
              X - 0.06,
              G + 0.13,
              X + 0.08,
              G + 0.12,
              X + 0.12,
              G + 0.01,
              X - 0.17,
              G + 0.04,
            ]),
            w: W,
          },
          { p: arc(X - 0.05, G + 0.14, 0.035, 0.035, 0, 6.5), w: W * 0.9 },
          { p: curve([X + 0.12, G + 0.03, X + 0.24, G + 0.03, X + 0.3, G + 0.12]), w: W * 0.8 },
          dot(X - 0.1, G + 0.07, 0.014),
        );
      }
      const lids = arm < 1 ? 0 : 1;
      d.push(
        ...him(hx + fear, hy, {
          k: 0.5,
          st: sh * 0.6,
          lx: s < 1.3 ? sw(s, 0.8) : arm > 0.5 ? -0.4 : 1,
          ly: arm > 0.5 ? 0.4 : mouse ? -0.7 : 0,
          m: sh > 0.2 ? -1 : mouse && s < 3.7 ? 0 : 0.8,
          o: sh > 0.6 ? 0.8 : 0,
          lid: lids ? (b > 0.55 && b < 0.8 ? 0.45 : 1) : 0,
          hands: sh > 0.2 ? [-0.55, 0.62, 0.55, 0.62] : undefined,
        }),
      );
      if (arm > 0)
        d.push({
          p: curve([
            -1.5,
            G + 0.36,
            mix(-1.4, -1.25, arm),
            G + 0.52,
            mix(-1.3, -0.95, arm),
            G + 0.52 + 0.12 * (1 - arm),
            mix(-1.25, -0.84, arm),
            G + 0.47,
          ]),
          w: W * 1.5,
        });
      d.push(...g(-1.98, 1.95));
      return d;
    },
  },
  /** The last evening. The pot was not finished. She said what she always said: wait here. */
  called: {
    time: 6.4,
    side: -1,
    draw(s, b) {
      const work = s < 2.0,
        look = s > 1.9 && s < 2.9,
        press = up(s, 3.0, 3.9),
        go = e(4.1, 5.2, s),
        dark = s > 5.35,
        x = -1.02 - 0.92 * go,
        d: Drawing = [],
        t = work ? s : 2 + (1 - Math.exp(-(s - 2) * 1.2)) * 0.9,
        over = s >= 6.39;
      d.push(
        { p: curve([-0.3, 0.5, -0.4, 0.3, -0.45, 0, -0.36, -0.3, -0.24, -0.41]), w: W * 1.2 },
        { p: curve([0.32, 0.46, 0.4, 0.3, 0.45, 0, 0.36, -0.3, 0.24, -0.41]), w: W * 1.2 },
        { p: curve([-0.3, 0.5, -0.14, 0.44, 0.0, 0.52, 0.16, 0.43, 0.32, 0.46]), w: W * 1.1 },
        { p: arc(0, -0.44, 0.62, 0.05, 0, 6.5), w: W * 1.2 },
        ...[0, 1, 2].map((i) => {
          const a = t * 5 + i * 2.1;
          return {
            p: line(Math.cos(a) * 0.52, -0.44 + Math.sin(a) * 0.04, Math.cos(a) * 0.6, -0.44 + Math.sin(a) * 0.045),
            w: W * 1.6,
          };
        }),
      );
      d.push(
        { p: line(1.15, 1.35, 1.15, 0.98), w: W * 0.9 },
        { p: curve([0.88, 0.7, 0.95, 0.92, 1.15, 0.98, 1.35, 0.92, 1.42, 0.7]), w: W * 1.2 },
        { p: line(0.88, 0.7, 1.42, 0.7), w: W * 1.1 },
        ...(dark ? [] : ticks(1.15, 0.66, 7, 0.1, 0.5, -2.55, -0.59, W * 0.9)),
      );
      d.push(...calls(-1.95, 0.35, 1, s, 1.75), ...calls(-1.95, 0.35, 1, s, 2.25));
      if (go < 1) {
        const h = work ? 0.45 + 0.08 * Math.sin(s * 5) : 0.35;
        d.push(
          ...faint(
            kid(
              x,
              0.03 * Math.abs(Math.sin(go * 16)),
              {
                r:
                  press > 0
                    ? [0.5, mix(0.75, 0.46, press)]
                    : work
                      ? [0.6, h + 0.25]
                      : go > 0
                        ? [0.36, 1.0 + 0.1 * Math.sin(s * 14)]
                        : [0.32, 0.5],
                l: work ? [0.3, h + 0.1] : [-0.3, 0.4],
                look: look ? -1 : go > 0 ? 0.9 : 0.8,
                ly: press > 0 ? -1 : 0,
                m: look ? 0 : 0.8,
                dir: go > 0 ? -1 : 1,
              },
              0.96,
            ),
            1 - go,
          ),
        );
      }
      const wv = go > 0 && !over ? 0.14 * Math.sin(s * 14) * (1 - e(5.2, 6.2, s)) : 0,
        later = over && b > 0.5 && b < 0.9;
      d.push(
        ...him(-0.56, 0.0, {
          k: 0.5,
          sq: press * 0.6,
          lx: press > 0 ? 0 : look || s > 2 ? -1 : 0.6,
          ly: work ? 0.8 : press > 0 ? 1 : dark ? 0.1 : 0.5,
          m: dark ? (over ? 0.05 : 0.3) : 0.9,
          lid: press > 0.5 ? 0.9 : over ? (b > 0.2 && b < 0.32 ? 1 : 0.15) : 0,
          hands: work
            ? [-0.5, 0.45 + 0.12 * Math.sin(s * 5), 0.5, 0.45 - 0.12 * Math.sin(s * 5)]
            : go > 0 && s < 6.1
              ? [-0.58, 0.68 + wv, 0.5, 0.2]
              : later
                ? [-0.55, 0.4, 0.5, 0.15]
                : undefined,
        }),
        ...g(-1.95, 1.9),
      );
      return d;
    },
  },
};
export const ORDER = [
  'maker',
  'sun',
  'cat',
  'balloon',
  'snail',
  'flower',
  'hedgehog',
  'whale',
  'snowman',
  'bag',
  'clock',
  'moon',
  'called',
];
