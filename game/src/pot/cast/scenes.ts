/** src/pot/cast/scenes.ts: the library of friezes that can be placed by name (def.art). q runs 0..1 along the whole strip. */
import { arc, curve, line, put, type Drawing } from './scratch';
import { gallop, goat, grass, journey, leaf, tree } from './goat';
import {
  W,
  at,
  blob,
  child,
  crustMan,
  cutoutGirl,
  dashes,
  dot,
  hand,
  hatch,
  moon,
  pawn,
  pot,
  sliceMan,
  squish,
  star,
  ticks,
} from './draw';
import { clamp, mix, smooth } from '../../types';

export interface At {
  dir: 1 | -1;
  i: number;
  n: number;
  /** length of the strip */ L: number;
  t: number;
  alive: number;
  /** 0..1 through this drawing's own moment (only `stay`) */ p: number;
  /** he is passing this very one */ here: boolean;
}
/** Backgrounds that move have a few numbered versions (`which`: 0 is at rest), so that each is only worked out once. */
export interface Now {
  L: number;
  n: number;
  d: number;
  beat: number;
  alive: number;
  pos: number;
  dir: 1 | -1;
}
export interface Back {
  L: number;
  n: number;
  d: number;
  /** the version asked for */ k: number;
}
export interface Scene {
  how: 'travel' | 'stay';
  frames: number;
  height: number;
  draw(q: number, a: At): Drawing;
  back?(b: Back): Drawing;
  which?(b: Now): number;
}
export const flip = (d: Drawing, dir: number): Drawing =>
  dir > 0 ? d : d.map((s) => ({ ...s, p: s.p.map((v, i) => (i & 1 ? v : -v)) }));
const ground = (L: number, y = 0): Drawing => {
  const n = Math.ceil(L / 1.7),
    d: Drawing = [];
  for (let i = 0; i < n; i++) {
    const a = -L / 2 + (i * L) / n,
      b = a + (L / n) * 0.93;
    d.push({
      p: curve(
        [
          a,
          y - 0.03,
          a + (b - a) * 0.35,
          y - 0.012 - 0.02 * Math.sin(i * 3),
          a + (b - a) * 0.7,
          y - 0.035,
          b,
          y - 0.015,
        ],
        0.12,
      ),
      w: 0.022,
      d: 0.85,
    });
  }
  return d;
};
const board = (L: number, y = 0): Drawing => [...ground(L, y), ...ground(L, y - 0.1).map((s) => ({ ...s, d: 0.55 }))];
const each = (b: Back, f: (x: number, i: number) => Drawing) =>
  Array.from({ length: b.n }, (_, i) => f((i + 0.5) * b.d - b.L / 2, i)).flat();
const ease = (a: number, b: number, x: number) => smooth(a, b, x),
  hop = (x: number) => Math.sin(clamp(x, 0, 1) * Math.PI);

/** How far in front of him the leaf hangs when a goat is at the top of its leap. */
const TREE = 0.66;
export const SCENES: Record<string, Scene> = {
  /** A wild goat runs, leaps, bites the best leaf off the top of a tree, and runs on with it. */
  goat: {
    how: 'travel',
    frames: 5,
    height: 1.9,
    draw(q, a) {
      const k = a.dir > 0 ? q : 1 - q + (2 * TREE) / a.L,
        j = journey(k);
      return flip(
        goat(j.pose, {
          leaf: j.leaf,
          chew: k > 0.6 ? Math.abs(Math.sin(k * 60)) : 0,
          tail: 0.5 + 0.5 * Math.sin(k * 40),
        }),
        a.dir,
      );
    }, // coming from the other side, the leap starts later: there is only one tree
    which({ L, d, pos, alive, dir }) {
      const at = (dir > 0 ? L / 2 : L / 2 + 2 * TREE) / d - 0.5,
        f = (((dir > 0 ? pos - at : at - pos) % 1) + 1) % 1;
      return alive > 0.05 && f > 0.02 && f < 0.5 ? 1 + Math.round(f * 24) : 0;
    }, // the branch, swinging after the bite
    back({ L, n, k }) {
      const d = ground(L);
      for (let i = 0; i < n * 2; i++)
        d.push(...put(grass(i), -L / 2 + ((i + 0.3 + 0.4 * Math.abs(Math.sin(i * 7))) * L) / (n * 2), 0));
      d.push(...put(tree(1.18, k ? Math.min(1, 0.15 + ((k - 1) / 24) * 1.7) : 0), TREE, 0));
      return d;
    },
  },
  /** Just goats, for long walls and whole rings: running, all the way round. */
  herd: {
    how: 'travel',
    frames: 6,
    height: 1.6,
    draw: (q, a) =>
      flip(goat(gallop(a.dir * q * a.n * 1.0 + a.i * 0.17), { tail: 0.5 + 0.5 * Math.sin(q * 90 + a.i) }), a.dir),
    back: ({ L, n }) => [
      ...ground(L),
      ...Array.from({ length: n * 2 }, (_, i) => put(grass(i + 3), -L / 2 + ((i + 0.6) * L) / (n * 2), 0)).flat(),
    ],
  },
  /** Fish in a brushful of water, up and down over three waves. */
  fish: {
    how: 'travel',
    frames: 6,
    height: 1.5,
    draw(q, a) {
      const ph = q * a.n * 2.4 + a.i,
        y = 0.75 + 0.3 * Math.sin(q * Math.PI * 4),
        s = Math.sin(ph * 3.1),
        d: Drawing = [],
        b = 0.09 * s;
      d.push(
        { p: curve([0.42, 0.0, 0.2, 0.17, -0.12, 0.12 + b * 0.4, -0.34, b]), w: W },
        { p: curve([0.42, 0.0, 0.2, -0.15, -0.12, -0.11 + b * 0.4, -0.34, b]), w: W },
        {
          p: curve([
            -0.32,
            b,
            -0.45,
            0.13 + b * 2,
            -0.52,
            0.17 + b * 2.4,
            -0.48,
            b * 2,
            -0.53,
            -0.16 + b * 2.4,
            -0.45,
            -0.12 + b * 2,
            -0.32,
            b,
          ]),
          w: W,
        },
        dot(0.27, 0.035, 0.026),
        { p: arc(0.12, 0, 0.13, 0.13, -1.1, 1.1), w: W * 0.8 },
        { p: curve([0.1, 0.16, 0.0, 0.27, -0.1, 0.24, -0.1, 0.13]), w: W * 0.8 },
      );
      for (let i = 0; i < 4; i++)
        d.push({ p: arc(0.02 - i * 0.085, b * i * 0.12, 0.05, 0.075 - i * 0.01, -1.2, 1.2), w: W * 0.6, d: 0.75 });
      return flip(at(d, 0, y, Math.cos(q * Math.PI * 4) * 0.25 * a.dir), a.dir);
    },
    which: ({ alive, beat }) => (alive > 0.3 ? 1 + (beat % 15) : 0),
    back({ L, k }) {
      const t = k / 12,
        alive = k ? 1 : 0,
        d: Drawing = [],
        n = Math.ceil(L / 0.55);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + ((i + 0.5) * L) / n,
          u = 0.05 * Math.sin(t * 5 + i * 0.9) * alive;
        d.push({
          p: curve([x - 0.25, 1.42 + u, x - 0.1, 1.5 + u, x + 0.06, 1.42 + u, x + 0.02, 1.35 + u]),
          w: W * 0.9,
        });
        if (i % 3 === 1)
          d.push(
            { p: curve([x, 0, x + 0.06 + u, 0.18, x - 0.05 - u, 0.36, x + 0.05 + u * 2, 0.55]), w: W },
            { p: arc(x + 0.25, 0.95 + ((i * 0.37 + t * 0.32 * alive) % 0.4), 0.035), w: W * 0.6 },
          );
      }
      return [...d, ...ground(L)];
    },
  },
  /** Cranes with slow wings. Good high up on the neck. */
  birds: {
    how: 'travel',
    frames: 5,
    height: 1.5,
    draw(q, a) {
      const f = q * a.n * 1.1 + a.i * 0.23,
        up = Math.cos(f * 6.283),
        fold = 0.5 + 0.5 * Math.sin(f * 6.283),
        y = 0.8 - 0.09 * up + 0.12 * Math.sin(q * 9),
        d: Drawing = [];
      d.push(
        { p: curve([0.85, 0.16, 0.7, 0.17, 0.52, 0.06, 0.3, 0.05, 0.05, 0.1, -0.2, 0.05, -0.42, -0.02]), w: W * 1.1 },
        { p: curve([0.7, 0.13, 0.5, 0.0, 0.28, -0.07, 0.0, -0.09, -0.25, -0.05, -0.42, -0.02]), w: W },
        { p: line(0.72, 0.17, 0.92, 0.135), w: W },
        dot(0.685, 0.145, 0.016),
        { p: curve([-0.35, -0.03, -0.6, -0.08, -0.86, -0.07]), w: W * 0.8 },
        { p: curve([-0.33, -0.05, -0.6, -0.13, -0.84, -0.12]), w: W * 0.8 },
        { p: line(0.66, 0.2, 0.6, 0.23), w: W },
      );
      for (const [k, dep] of [
        [0.9, 0.6],
        [1, 1],
      ]) {
        const tx = -0.18 - 0.22 * fold,
          ty = up * 0.62 * k,
          ex = 0.1,
          ey = up * 0.34 * k + 0.1;
        d.push({ p: curve([0.24, 0.06, ex + 0.1, ey, tx, ty]), w: W * 1.1, d: dep });
        for (let i = 0; i < 6; i++) {
          const u = i / 5,
            bx = mix(0.2, tx, u),
            by = u < 0.5 ? mix(0.05, ey, u * 2) : mix(ey, ty, u * 2 - 1);
          d.push({
            p: curve([bx, by, bx - 0.13, by - up * 0.05 - 0.02, bx - 0.22 - 0.05 * u, by - up * 0.13 * (1 - u) - 0.03]),
            w: W * 0.75,
            d: dep,
          });
        }
      }
      return flip(at(d, 0, y, 0, 0.85), a.dir);
    },
    back: ({ L, n }) =>
      Array.from({ length: n }, (_, i) => {
        const x = -L / 2 + ((i + 0.2) * L) / n,
          y = 0.2 + 0.12 * Math.sin(i * 5);
        return [
          {
            p: curve([
              x - 0.3,
              y,
              x - 0.2,
              y + 0.12,
              x - 0.05,
              y + 0.1,
              x + 0.05,
              y + 0.18,
              x + 0.2,
              y + 0.09,
              x + 0.33,
              y,
            ]),
            w: W * 0.8,
            d: 0.6,
          },
        ];
      }).flat(),
  },
  /** Himself, running beside himself. Trips over a stone half way and does not let on. */
  runner: {
    how: 'travel',
    frames: 5,
    height: 1.4,
    draw(q, a) {
      const k = a.dir > 0 ? q : 1 - q,
        tr = clamp((k - 0.44) / 0.22, 0, 1),
        fly = hop(tr * 1.15),
        roll = tr > 0 && tr < 1 ? tr * 6.283 : 0;
      const s = squish(0, 0, {
        run: k * a.n * 1.3,
        dir: 1,
        lean: 0.5,
        lx: 0.9,
        m: tr > 0 && tr < 1 ? -1 : 0.7,
        o: tr > 0 && tr < 1 ? 1 : 0.2,
      });
      return flip(at(at(s, 0, -0.45), 0, 0.45 + 0.42 * fly, -roll), a.dir);
    },
    back: ({ L }) => [
      ...ground(L),
      { p: curve([-0.32, 0, -0.26, 0.12, -0.12, 0.14, -0.05, 0]), w: W * 1.1 },
      ...hatch(-0.18, 0.05, 0.09, 0.05, 3),
    ],
  },
  /** How he was made: a ball, a pinch, three eyes, and a thumb. */
  making: {
    how: 'stay',
    frames: 5,
    height: 1.75,
    draw(q, { i, n, p }) {
      const s = Math.min(4, Math.floor((i / n) * 5 + 1e-6)),
        d: Drawing = [];
      void q;
      if (s === 0) {
        const x = 0.16 * Math.sin(p * 12.566);
        d.push(...blob(x * 0.7, 0.27, 0.27), ...palm(x, 0.56), ...ticks(x * 0.7, 0.27, 2, 0.36, 0.45, 2.7, 3.6));
      } else if (s === 1) {
        const k = hop((p * 2) % 1);
        d.push(
          {
            p: curve(
              [-0.34, 0.01, -0.36, 0.2, -0.22, 0.46, 0.0, 0.58 + 0.07 * k, 0.2, 0.46, 0.35, 0.2, 0.33, 0.01],
              0.04,
              true,
            ),
            w: W * 1.1,
          },
          ...hand(0.0, 0.62 + 0.06 * k, { pinch: 0.7 + 0.3 * k, k: 0.95 }),
        );
      } else if (s === 2 || s === 3) {
        const eyes = s === 2 ? (p > 0.55 ? 1 : 0) : p > 0.55 ? 3 : 2,
          tx = s === 2 ? -0.24 : 0.25,
          ty = 0.68,
          dn = ease(0.05, 0.5, p),
          up = ease(0.6, 1, p);
        d.push(
          ...squish(0, 0, { eyes, m: 0, lx: eyes < 3 ? 0.5 : 0, ly: 0.9 }),
          ...hand(tx + 0.05 + 0.25 * (1 - dn) + 0.1 * up, ty + 0.1 + 0.3 * (1 - dn) + 0.35 * up, {
            pinch: 1 - up * 0.8,
            k: 0.9,
          }),
        );
        if (p <= 0.55) d.push({ p: arc(tx + 0.02 + 0.25 * (1 - dn), ty + 0.02 + 0.3 * (1 - dn), 0.1), w: W });
      } else {
        const dn = ease(0.0, 0.35, p) * (1 - ease(0.55, 0.9, p));
        d.push(
          ...squish(0, 0, {
            sq: dn * 0.8,
            m: 1,
            o: dn > 0.3 ? 0 : 0.6,
            lx: 0.4,
            ly: 1,
            hands: dn > 0.2 ? undefined : [-0.5, 0.55, 0.5, 0.6],
          }),
          ...thumb(0.08, 0.98 - 0.5 * dn + 0.25 * ease(0.55, 1, p)),
        );
        if (dn > 0.7) d.push(...ticks(0, 0.12, 3, 0.62, 0.74, -0.1, 0.5), ...ticks(0, 0.12, 3, 0.62, 0.74, 2.64, 3.24));
      }
      return d;
    },
    back: (b) => board(b.L),
  },
  /** How he was left: a wave goodbye, a light going out, nights, dust. */
  forgotten: {
    how: 'stay',
    frames: 5,
    height: 1.75,
    draw(q, { i, n, p, t }) {
      const s = Math.min(4, Math.floor((i / n) * 5 + 1e-6)),
        d: Drawing = [];
      void q;
      if (s === 0)
        d.push(
          ...child(0.42 + 0.4 * ease(0.3, 1, p), 0, 1.25, {
            dir: 1,
            r: [0.34, 0.6],
            l: [-0.36, 1.0 + 0.1 * Math.sin(p * 25)],
            look: -1,
          }),
          ...squish(-0.45, 0, {
            k: 0.62,
            lx: 1,
            ly: 0.8,
            m: 1,
            hands: [-0.5, 0.2, 0.52, 0.6 + 0.12 * Math.sin(p * 25)],
          }),
        );
      else if (s === 1) {
        const off = p > 0.5;
        d.push(
          { p: line(0.1, 1.75, 0.1, 1.42), w: W * 0.8 },
          { p: curve([-0.12, 1.18, -0.05, 1.38, 0.1, 1.42, 0.25, 1.38, 0.32, 1.18]), w: W },
          { p: line(-0.12, 1.18, 0.32, 1.18), w: W },
          ...squish(0.1, 0, { k: 0.62, lx: off ? 0.9 : 0.6, ly: 0.6, m: off ? -0.2 : 0.5 }),
        );
        if (!off) d.push(...ticks(0.1, 1.16, 5, 0.1, 0.42, -2.5, -0.64));
      } else if (s === 2)
        d.push(
          ...window_(-0.32, 0.72),
          ...moon(-0.62 + 0.62 * p, 1.05 + 0.24 * hop(p), 0.13),
          ...squish(0.35, 0, { k: 0.62, lx: -1, ly: 0.9, m: -0.3, lid: p > 0.45 && p < 0.52 ? 1 : 0.25 }),
        );
      else if (s === 3) {
        for (let k = 0; k < 12; k++)
          if (k < 4 + Math.floor(p * 9)) {
            const g = Math.floor(k / 5),
              m = k % 5;
            d.push({
              p:
                m === 4
                  ? line(-0.62 + g * 0.42, 1.0, -0.3 + g * 0.42, 1.3)
                  : line(-0.58 + g * 0.42 + m * 0.08, 0.98, -0.57 + g * 0.42 + m * 0.08, 1.33),
              w: W * 0.9,
            });
          }
        d.push(...squish(0.1, 0, { k: 0.62, sq: 0.35, lx: -0.2, ly: 0.7, m: -0.8, lid: 0.4 }));
      } else {
        d.push(...squish(-0.1, 0, { k: 0.62, sq: 0.95, lid: p > 0.4 && p < 0.7 ? 0.3 : 1, lx: 0, ly: 1, m: -0.6 }));
        for (let k = 0; k < 9; k++) {
          const f = (k * 0.37 + p * 0.5) % 1;
          d.push(dot(-0.7 + ((k * 0.43) % 1.4), 1.5 - f * 1.3, 0.014));
        }
        d.push(
          { p: curve([-0.7, 1.7, -0.35, 1.45, 0.05, 1.42, 0.45, 1.5, 0.72, 1.72]), w: W * 0.6, d: 0.7 },
          { p: line(0.05, 1.42, 0.05, 1.05 - 0.1 * p), w: W * 0.5, d: 0.7 },
          ...blob(0.05, 1.0 - 0.1 * p, 0.05),
          ...ticks(0.05, 1.0 - 0.1 * p, 8, 0.05, 0.1, 0.2, 5.8, W * 0.5),
        );
      }
      void t;
      return d;
    },
    back: (b) => board(b.L),
  },
  /** The finished ones on their shelf. They draw themselves up when anybody passes. At the end there is a space. */
  shelf: {
    how: 'stay',
    frames: 6,
    height: 1.6,
    draw(_, { i, n, p, here }) {
      const u = here ? hop(p) : 0;
      if (i === n - 1) {
        const j = here ? hop((p * 3) % 1) : 0;
        return [
          ...dashes([-0.36, 0.0, -0.4, 0.45, -0.3, 0.8, 0.0, 0.92, 0.3, 0.8, 0.4, 0.45, 0.36, 0.0], 0.07, 0.07),
          ...squish(0, -0.02 + 0.3 * j, {
            k: 0.4,
            ly: 1,
            lx: -0.5,
            m: 0.4,
            d: here ? 1 : 0.6,
            hands: j > 0.1 ? [-0.5, 0.8, 0.5, 0.8] : undefined,
          }),
        ];
      }
      return [
        ...pot(0, 0, [0, 1, 4, 2, 3][i % 5], u, 1),
        ...(u > 0.3 ? ticks(0, [1.1, 0.5, 1, 0.65, 0.9][i % 5] + 0.12, 3, 0.1, 0.2, 0.9, 2.2) : []),
      ];
    },
    back: (b) => [
      ...board(b.L),
      ...each(b, (x, i) => (i % 2 ? [{ p: line(x + b.d / 2, -0.12, x + b.d / 2, -0.24), w: W }] : [])),
    ],
  },
  /** A pot growing on a wheel between two hands, higher than anyone meant. */
  wheel: {
    how: 'stay',
    frames: 6,
    height: 1.8,
    draw(q, { i, n, p, t }) {
      const g = (i + p) / n,
        H = mix(0.2, 1.35, ease(0.08, 0.95, g)),
        a = mix(0.42, 0.2, g),
        b = mix(0.36, 0.34, g),
        m = mix(0.2, 0.17, g),
        d: Drawing = [];
      void q;
      for (const f of [-1, 1])
        d.push({
          p: curve([
            f * a,
            0.16,
            f * mix(b, 0.4, g),
            0.16 + H * 0.45,
            f * m,
            0.16 + H * 0.85,
            f * (m + 0.05),
            0.16 + H,
          ]),
          w: W * 1.1,
        });
      d.push({ p: arc(0, 0.16 + H, m + 0.05, 0.04, 0, 6.5), w: W });
      for (let k = 0; k < 3 + g * 5; k++) {
        const y = 0.24 + ((k + ((t * 1.4) % 1)) / (3 + g * 5)) * (H - 0.14),
          u = (y - 0.16) / H,
          r = mix(mix(a, mix(b, 0.4, g), Math.min(1, u * 2.2)), m, clamp(u * 2 - 0.9, 0, 1)) * 0.92;
        d.push({ p: curve([-r, y + 0.02, 0, y - 0.03, r, y + 0.03]), w: W * 0.6, d: 0.7 });
      }
      d.push(
        { p: arc(0, 0.1, 0.5, 0.06, 0, 6.5), w: W },
        { p: line(-0.07, 0.03, -0.07, -0.02), w: W },
        { p: line(0.07, 0.03, 0.07, -0.02), w: W },
      );
      const hy = 0.16 + H * mix(0.5, 0.86, hop(p));
      for (const f of [-1, 1]) d.push(...at(palmSide(), f * (mix(0.4, 0.3, g) + 0.03), hy, 0, f));
      if (i === n - 1) d.push(...squish(0, 0.16 + H + 0.02, { k: 0.3, hands: [-0.5, 0.8, 0.5, 0.8], m: 1, o: 0.5 }));
      return d;
    },
    back: (b) => ground(b.L),
  },
  /** Children's hands, pressed on the wall by whoever came past. They wave. */
  hands: {
    how: 'stay',
    frames: 6,
    height: 1.3,
    draw(_, { i, p, here, t }) {
      const a = here ? 0.35 * Math.sin(t * 11) * hop(p) : 0,
        k = 0.75 + 0.3 * Math.abs(Math.sin(i * 2.7));
      return at(
        openHand(i % 2 ? 1 : -1, here ? 0.25 * hop(p) : 0),
        0,
        0.2 + 0.18 * Math.abs(Math.sin(i * 1.9)),
        0.16 * Math.sin(i * 3.1) + a,
        k,
      );
    },
  },
  /** The three offcuts and the pedal: one, two, three. */
  friends: {
    how: 'stay',
    frames: 4,
    height: 1.6,
    draw(_, { i, n, p, here }) {
      const k = Math.min(3, Math.floor((i / n) * 4 + 1e-6)),
        u = here ? hop((p * 2) % 1) : 0;
      if (k === 0) return crustMan(0, 0.09 * u, 1.05, 1, here ? 1 : -0.4);
      if (k === 1) return cutoutGirl(0, 0.3 * u, 1.05, 1, 0.02 * u);
      if (k === 2) return sliceMan(0, 0, 1.1, here ? 0.16 * Math.sin(p * 12) : 0.06, 1);
      const dn = here ? ease(0.3, 0.45, p) - ease(0.8, 1, p) : 0;
      return [
        ...at(
          [
            ...crustMan(-0.42, 0, 0.62, 1, 1),
            ...cutoutGirl(0.02, 0.12 * (1 - dn) * u, 0.62, 1),
            ...sliceMan(0.42, 0, 0.62, 0, 1),
          ],
          0,
          0.42 - 0.24 * dn,
        ),
        { p: line(-0.72, 0.4 - 0.24 * dn, 0.72, 0.4 - 0.24 * dn), w: W * 1.4 },
        { p: curve([0.72, 0.4 - 0.24 * dn, 0.8, 0.3, 0.8, 0.06]), w: W },
        { p: curve([-0.3, 0.36 - 0.24 * dn, -0.2, 0.2 - 0.1 * dn, -0.3, 0.1, -0.2, 0.0]), w: W },
        ...(dn > 0.7 ? ticks(0, 0.2, 5, 0.85, 0.98, -0.2, 3.34) : []),
      ];
    },
    back: (b) => ground(b.L),
  },
  /** Finial. Run past and nothing moves at all. Only, she is never in the one you are looking at. */
  finial: {
    how: 'stay',
    frames: 5,
    height: 1.45,
    draw(_, { here, i }) {
      return here ? [{ p: arc(0, 0.03, 0.27, 0.035, 0, 6.6), w: W * 0.8, d: 0.6 }] : pawn(0, 0, 1.12 + 0.0 * i);
    },
    back: (b) => board(b.L),
  },
  /** Night: moons from thin to round, and one small somebody looking up at each. */
  night: {
    how: 'stay',
    frames: 5,
    height: 1.7,
    draw(_, { i, n, p, here }) {
      const f = (i + 0.5 + (here ? p - 0.5 : 0)) / n,
        d: Drawing = [],
        r = 0.21,
        y = 1.22 + 0.08 * hop(here ? p : 0);
      d.push(
        { p: arc(0, y, r, r, -Math.PI / 2, Math.PI / 2), w: W * 1.2 },
        { p: curve([0, y + r, (1 - 2 * f) * r, y, 0, y - r]), w: W },
        ...hatch((0.5 + 0.0 * f) * r * (1 - (1 - 2 * f) * 0.5), y, r * f * 0.7, r * 0.8, 2 + Math.floor(f * 4)),
        ...squish(-0.12, 0, { k: 0.55, lx: 0.3, ly: 1, m: 0.2 + f * 0.6, lid: here && p > 0.5 && p < 0.6 ? 1 : 0 }),
      );
      for (let k = 0; k < 3; k++)
        d.push(
          ...star(
            -0.62 + ((i * 0.31 + k * 0.47) % 1.25),
            0.95 + ((i * 0.23 + k * 0.29) % 0.6),
            0.045 + 0.02 * (here && (Math.floor(p * 12) + k) % 3 === 0 ? 1 : 0),
            0,
            W * 0.6,
          ),
        );
      return d;
    },
    back: (b) => ground(b.L),
  },
};
/** A flat hand from above, rolling something. */
function palm(x: number, y: number): Drawing {
  return at(
    [
      { p: curve([-0.36, 0.02, -0.4, 0.07, -0.34, 0.12, -0.1, 0.15, 0.12, 0.2, 0.36, 0.34]), w: W },
      { p: curve([-0.36, 0.02, -0.12, 0.0, 0.14, 0.0, 0.32, 0.06, 0.52, 0.2]), w: W },
      { p: line(-0.33, 0.075, -0.08, 0.09), w: W * 0.7 },
      { p: curve([0.08, 0.0, 0.0, -0.07, -0.08, -0.06, -0.05, -0.01]), w: W },
      { p: line(0.33, 0.38, 0.55, 0.17), w: W * 1.2 },
      { p: line(0.4, 0.45, 0.62, 0.23), w: W * 1.1 },
      { p: curve([0.4, 0.45, 0.55, 0.62, 0.68, 0.72]), w: W },
      { p: curve([0.62, 0.23, 0.78, 0.38, 0.88, 0.46]), w: W },
    ],
    x,
    y,
  );
}
function palmSide(): Drawing {
  return [
    { p: curve([0.02, 0.24, -0.01, 0.1, 0.0, -0.08, 0.06, -0.2, 0.2, -0.27, 0.36, -0.38]), w: W * 1.1 },
    { p: curve([0.02, 0.24, 0.08, 0.25, 0.11, 0.12, 0.14, 0.0, 0.26, -0.08, 0.46, -0.2]), w: W * 1.1 },
    { p: curve([0.13, 0.03, 0.18, 0.15, 0.25, 0.14, 0.24, -0.06]), w: W },
    { p: line(0.31, -0.4, 0.46, -0.16), w: W * 1.2 },
  ];
}
function thumb(x: number, y: number): Drawing {
  return at(
    [
      { p: curve([-0.02, 0.02, -0.13, 0.08, -0.14, 0.22, -0.08, 0.42, 0.02, 0.6, 0.14, 0.76]), w: W * 1.1 },
      { p: curve([-0.02, 0.02, 0.12, 0.05, 0.17, 0.16, 0.22, 0.32, 0.36, 0.44, 0.52, 0.5]), w: W * 1.1 },
      { p: arc(-0.02, 0.17, 0.075, 0.09, 0.1, 6.4), w: W * 0.8 },
      { p: curve([-0.08, 0.4, 0.02, 0.36, 0.1, 0.37]), w: W * 0.6 },
    ],
    x,
    y,
  );
}
function openHand(f: number, spread = 0): Drawing {
  const d: Drawing = [],
    F = [
      [-0.2, 0.42, -0.31, 0.72],
      [-0.07, 0.48, -0.1, 0.86],
      [0.08, 0.48, 0.1, 0.84],
      [0.2, 0.4, 0.29, 0.7],
    ];
  const out: number[] = [-0.15, 0, -0.24, 0.2];
  F.forEach(([bx, by, tx, ty], i) => {
    const s = 1 + spread * 0.6,
      X = tx * s,
      w = 0.055;
    out.push(bx - w, by - (i === 0 ? 0.05 : 0.02), X - w, ty - 0.05, X, ty, X + w, ty - 0.05, bx + w, by);
  });
  out.push(0.26, 0.24, 0.44 + spread * 0.1, 0.36, 0.5 + spread * 0.12, 0.3, 0.38, 0.14, 0.18, 0);
  d.push(
    { p: curve(out, 0.03), w: W * 1.1 },
    { p: arc(0, 0.22, 0.09, 0.07, 0, 9, 0.3), w: W * 0.6, d: 0.7 },
    { p: curve([-0.17, 0.25, 0, 0.33, 0.18, 0.28]), w: W * 0.6, d: 0.7 },
  );
  return at(d, 0, 0, 0, f, 1);
}
function window_(x: number, y: number): Drawing {
  return at(
    [
      { p: line(-0.4, 0, 0.4, 0, 0.4, 0.8, -0.4, 0.8, -0.4, 0), w: W },
      { p: line(0, 0, 0, 0.8), w: W * 0.8 },
      { p: line(-0.4, 0.4, 0.4, 0.4), w: W * 0.8 },
    ],
    x,
    y,
  );
}
export { leaf, palm, thumb, window_ };
