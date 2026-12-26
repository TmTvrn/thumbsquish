/**
 * The music of the second, third and fourth level. The first four notes of "The long view" (up a fourth, up a third, one step back) begin each of them,
 * in another key of the same seven notes, so that whoever he has helped can still drum along.
 *   node tools/sound/render.mjs <folder> wax felt salt
 */
import { type Snd } from '../../src/audio/dsp';
import {
  bars,
  bass,
  bottle,
  bouzouki,
  breath,
  CH,
  cut,
  Desk,
  glock,
  guitar,
  kalimba,
  lead,
  pad,
  pan,
  play,
  shake,
  sing,
  skin,
  spoon,
  under,
  type P,
} from './tunes';

/** One sound on the desk: at which beat of the bar, how loud, where, how much of the room. */
interface Bar {
  /** where the bar begins, and a beat's length, in seconds */ at: number;
  q: number;
  /** bass and the hand on the strings */ lo: number;
  up: number[];
  /** which bar of its part; which part */ b: number;
  k: number;
  last: boolean;
}
interface Piece {
  bpm: number;
  wet: number;
  /** [melody, its chords] */ A: [string, string];
  B: [string, string];
  /** the chords before the tune begins, and after it */ i: string;
  z: string;
  form: string;
  /** what plays under a bar */ under(d: Desk, x: Bar): void;
  /** who sings part k, and how high */ voices(
    k: number,
    f: string,
  ): { who: 'whistle' | 'low' | 'fiddle'; up: number; v: number; third?: boolean }[];
  gain: Record<'whistle' | 'low' | 'fiddle', number>;
}
function make(p: Piece): [Float32Array, Float32Array] {
  const q = 60 / p.bpm,
    bar = 4 * q,
    parts = { A: bars(p.A[0], 4), B: bars(p.B[0], 4) },
    chords = { A: p.A[1].split(' '), B: p.B[1].split(' '), i: p.i.split(' '), z: p.z.split(' ') },
    d = new Desk([...p.form].reduce((n, f) => n + chords[f as 'A'].length, 0) * bar + 4, p.wet),
    lines: Record<string, P[]> = { whistle: [], low: [], fiddle: [] };
  let t = 0.2;
  [...p.form].forEach((f, k) => {
    const ch = chords[f as 'A'];
    if (f === 'A' || f === 'B')
      for (const v of p.voices(k, f))
        lines[v.who].push(
          ...play(parts[f], t, q, v.up, v.v).map((n, i) => ({
            ...n,
            m: v.third ? under(n.m) : n.m,
            cut: parts[f][i].len > 1 && i % 4 === 1,
          })),
        );
    ch.forEach((c, b) =>
      p.under(d, { at: t + b * bar, q, lo: CH[c][0], up: CH[c][1], b, k, last: f === 'z' && b === ch.length - 1 }),
    );
    t += ch.length * bar;
  });
  (['whistle', 'low', 'fiddle'] as const).forEach((who, i) => {
    if (lines[who].length)
      d.put(lead(who, lines[who], d.sec, 21 + i), 0, p.gain[who], [0.08, 0, -0.35][i], [0.55, 0.62, 0.6][i], 0);
  });
  return cut(d.mix(), t + 3.4);
}
/** A sound made once and struck often. */
const at = (d: Desk, key: string, f: () => Snd, t: number, g: number, p = 0, send = 0.4) =>
  d.put(d.keep(key, f), t, g, p, send);
const pads = (d: Desk, x: Bar, g: number) =>
  x.up.forEach((m, i) => at(d, `p${m}`, () => pad(m, 4 * x.q * 1.45), x.at - 0.25, g, (i - 1.5) * 0.45, 0.5));

/** Under the roots: big slow copper, wood, bottles that answer each other, and a low whistle that knows the way. */
export const wax = () =>
  make({
    bpm: 88,
    wet: 0.85,
    form: 'iAABAz',
    i: 'Am Am D Am',
    z: 'D Am',
    A: [
      'E5:.5 A5:1 C6:1.5 B5:1 | A5:.5 B5:.5 A5:.5 F#5:1.5 E5:1 | E5:.5 A5:1 C6:1.5 E6:1 | D6:2 B5:1 -:1 | C6:.5 B5:.5 A5:1 G5:1 E5:1 | F#5:1 A5:1 D5:2 | E5:.5 G5:1 A5:1 B5:.5 G5:1 | A5:3 -:1',
      'Am D Am G C D Em Am',
    ],
    B: [
      'E6:1.5 D6:.5 C6:1 G5:1 | B5:1 D6:1.5 B5:1.5 | C6:1 A5:1 E5:2 | F#5:1 A5:1 D6:2 | E6:1.5 D6:.5 C6:1 A5:1 | B5:.5 C6:.5 B5:1 G5:2 | F#5:1 A5:1 B5:1 D5:1 | A5:3 -:1',
      'C G Am D Am G D Am',
    ],
    gain: { whistle: 0.2, low: 0.44, fiddle: 0.2 },
    voices: (k) => [
      { who: 'low', up: k === 1 ? -12 : 0, v: 1 },
      ...(k === 4 ? [{ who: 'fiddle' as const, up: -12, v: 0.8 }] : []),
      ...(k === 3 ? [{ who: 'fiddle' as const, up: 0, v: 0.7, third: true }] : []),
    ],
    under(d, { at: t, q, lo, up, b, k, last }) {
      pads(d, { at: t, q, lo, up, b, k, last }, 0.1);
      if (b % 2 === 0) at(d, `g${lo}`, () => pan(lo < 45 ? 98 : 73.4, 2.6, 3), t, 0.3, -0.2, 0.8); // the grove's own gongs, far off
      if (b % 4 === 3) at(d, 'g2', () => pan(146.8, 1.8, 8), t + 2 * q, 0.13, 0.5, 0.9);
      if (last) return up.forEach((m, i) => at(d, `k${m}`, () => kalimba(m), t + i * q * 0.5, 0.4, 0.2, 0.6));
      const wood = [up[0], 0, up[2], up[1], 0, up[3], up[1], up[2]];
      wood.forEach(
        (m, i) =>
          m &&
          at(
            d,
            `k${m - 12}`,
            () => kalimba(m - 12),
            t + i * q * 0.5,
            [0.62, 0, 0.36, 0.5, 0, 0.42, 0.5, 0.32][i],
            i % 2 ? 0.35 : 0.05,
            0.45,
          ),
      );
      if (k > 0)
        for (const [e, i, s] of [
          [0.5, 2, -0.6],
          [1.75, 3, 0.6],
          [2.5, 1, -0.6],
          [3.25, 2, 0.6],
        ])
          at(d, `b${up[i] + 12}`, () => bottle(up[i] + 12), t + e * q, 0.2, s, 0.5);
      if (k > 1 || (k === 1 && b > 3)) {
        at(d, `o${lo}`, () => bass(lo, q * 2.6), t, 0.48, 0, 0.08);
        at(d, `o${lo}s`, () => bass(lo, q * 1.2), t + 2.75 * q, 0.3, 0, 0.08);
      }
      if (k > 1) {
        at(d, 'sl', () => skin(58, 0.26, 5), t, 0.6, 0, 0.35);
        at(d, 'sl', () => skin(58, 0.26, 5), t + 2.75 * q, 0.36, 0, 0.35);
        for (const e of [1, 3]) at(d, 'sm', () => skin(132, 0.06, 6), t + e * q, 0.28, 0.25, 0.4);
        for (const [e, v] of [
          [0.5, 0],
          [1.5, 1],
          [2, 2],
          [3.5, 1],
        ])
          at(d, `s${v}`, () => spoon(v), t + e * q, 0.09, -0.5, 0.35);
      }
      if (k === 4)
        for (const [e, i] of [
          [0, 0],
          [1.5, 1],
          [2, 2],
          [3, 3],
          [3.5, 2],
        ])
          at(d, `t${up[i]}`, () => guitar(up[i]), t + e * q, e ? 0.2 : 0.28, -0.4, 0.35);
    },
  });

/** The felt country: hardly any ground under it. Thumb pianos up high, breath, small voices that say "oh". */
export const felt = () =>
  make({
    bpm: 76,
    wet: 1,
    form: 'iABAz',
    i: 'C G C D',
    z: 'C G',
    A: [
      'G5:1.5 C6:1.5 E6:1 | D6:3 B5:1 | G5:1.5 C6:1.5 E6:1 | D6:3 -:1 | E6:1.5 D6:.5 B5:2 | C6:1 B5:1 G5:2 | A5:1.5 B5:.5 C6:1 F#5:1 | G5:3 -:1',
      'C G C D Em C Dn G',
    ],
    B: [
      'E6:2 D6:1 C6:1 | B5:1 G5:3 | A5:1 C6:1 E6:2 | D6:3 -:1 | E6:2 D6:1 C6:1 | B5:1 D6:1 G5:2 | A5:1 F#5:1 A5:2 | G5:3 -:1',
      'C Em Am D C G D G',
    ],
    gain: { whistle: 0.3, low: 0.36, fiddle: 0.16 },
    voices: (k) =>
      k === 1
        ? [{ who: 'low', up: -12, v: 1 }]
        : k === 2
          ? [
              { who: 'whistle', up: 0, v: 0.85 },
              { who: 'low', up: -12, v: 0.55, third: true },
            ]
          : [
              { who: 'whistle', up: 0, v: 0.9 },
              { who: 'low', up: -12, v: 0.7 },
              { who: 'fiddle', up: 0, v: 0.7, third: true },
            ],
    under(d, x) {
      const { at: t, q, lo, up, b, k, last } = x;
      pads(d, x, 0.14);
      at(d, `r${up[b % 4]}`, () => breath(up[b % 4] + 12, q * 7), t, 0.2, b % 2 ? 0.5 : -0.5, 0.7);
      const go = [up[1] + 12, up[2] + 12, up[3] + 12, up[1] + 24, up[3] + 12, up[2] + 12];
      if (last)
        return go.forEach((m, i) =>
          at(d, `k${m}`, () => kalimba(m), t + i * q * 0.75, 0.34 - i * 0.03, i % 2 ? 0.4 : -0.2, 0.7),
        );
      go.forEach((m, i) =>
        at(
          d,
          `k${m}`,
          () => kalimba(m),
          t + (i * 2 * q) / 3,
          [0.42, 0.24, 0.3, 0.36, 0.24, 0.26][i],
          i % 2 ? 0.5 : -0.1,
          0.6,
        ),
      ); // six against the four
      at(d, `o${lo}`, () => bass(lo, q * 3.6), t, k ? 0.42 : 0.2, 0, 0.12);
      if (k > 0 && b % 2)
        for (const i of [0, 1])
          at(d, `g${up[2 + i]}`, () => glock(up[2 + i] + 24), t + (2.5 + i * 0.5) * q, 0.08, 0.6, 0.85);
      if (k > 1) {
        up.slice(1).forEach((m, i) => at(d, `v${m}`, () => sing(m, 0.9, 0.15), t + 1.5 * q, 0.07, (i - 1) * 0.6, 0.8));
        at(d, 'sl', () => skin(64, 0.3, 5), t, 0.4, 0, 0.4);
        for (let e = 1; e < 8; e += 2) at(d, `h${e % 3}`, () => shake(e % 3), t + e * q * 0.5, 0.09, -0.5, 0.3);
      }
      if (k === 3)
        for (const [e, i] of [
          [0, 0],
          [1, 2],
          [2, 1],
          [3, 3],
        ])
          at(d, `t${up[i]}`, () => guitar(up[i]), t + e * q, 0.2, -0.45, 0.4);
    },
  });

/** The salt: the last stretch, wide and bare. Two strings that never stop, a fiddle in front, a drum that walks. */
export const salt = () =>
  make({
    bpm: 108,
    wet: 0.75,
    form: 'iAABAABz',
    i: 'Em Em C D',
    z: 'C D Em',
    A: [
      'B4:.5 E5:1 G5:1.5 F#5:1 | E5:.5 F#5:.5 E5:.5 D5:1.5 B4:1 | B4:.5 E5:1 G5:1.5 B5:1 | A5:3 F#5:1 | G5:.5 B5:1 D6:1.5 B5:1 | A5:.5 B5:.5 A5:.5 G5:1.5 E5:1 | F#5:.5 A5:1 F#5:1.5 D5:1 | E5:3 -:1',
      'Em G Em D G C D Em',
    ],
    B: [
      'E6:1.5 D6:.5 B5:2 | C6:1 B5:1 G5:2 | A5:1 B5:.5 C6:.5 D6:2 | B5:4 | E6:1.5 D6:.5 B5:2 | C6:1 D6:1 E6:2 | D6:.5 B5:1 A5:1.5 F#5:1 | E5:3 -:1',
      'Em C D G Em C D Em',
    ],
    gain: { whistle: 0.26, low: 0.36, fiddle: 0.36 },
    voices: (k, f) =>
      k === 1
        ? [{ who: 'low', up: 0, v: 0.9 }]
        : k === 4
          ? [
              { who: 'low', up: 0, v: 0.8 },
              { who: 'fiddle', up: 0, v: 0.5, third: true },
            ]
          : [
              { who: 'fiddle', up: 0, v: 1 },
              ...(k > 4 || f === 'B' ? [{ who: 'whistle' as const, up: 0, v: 0.7, third: f === 'B' }] : []),
            ],
    under(d, x) {
      const { at: t, q, lo, up, b, k, last } = x,
        full = k > 1 && k !== 4;
      pads(d, x, 0.09);
      at(d, `r${up[2]}`, () => breath(up[2] + 12, q * 4.5), t, 0.16, b % 2 ? 0.5 : -0.5, 0.7); // wind
      if (last) {
        [0, 2, 1, 3].forEach((i, n) => at(d, `z${up[i]}`, () => bouzouki(up[i]), t + n * q * 0.5, 0.34, 0.1, 0.5));
        return at(d, 'sl', () => skin(52, 0.34, 5), t, 0.7, 0, 0.5);
      }
      [0, 2, 3, 2, 1, 2, 3, 2].forEach((i, e) =>
        at(d, `z${up[i]}${e & 1}`, () => bouzouki(up[i], e & 1), t + e * q * 0.5, e % 4 ? 0.19 : 0.32, 0.25, 0.3),
      );
      if (k > 0) {
        at(d, `o${lo}`, () => bass(lo, q * 1.7), t, 0.46, 0, 0.08);
        at(d, `o${lo}`, () => bass(lo, q * 1.7), t + 1.5 * q, 0.3, 0, 0.08);
        at(d, `o${lo}`, () => bass(lo, q * 1.7), t + 3 * q, 0.34, 0, 0.08);
        at(d, 'sl', () => skin(52, 0.34, 5), t, 0.6, 0, 0.4);
        at(d, 'sl', () => skin(52, 0.34, 5), t + 1.5 * q, 0.36, 0, 0.4);
      }
      if (full) {
        for (const e of [1, 3]) at(d, 'sm', () => skin(150, 0.06, 6), t + e * q, 0.34, 0.2, 0.4);
        if (b % 4 === 3)
          for (const e of [2.5, 2.75, 3.25, 3.5, 3.75])
            at(d, 'st', () => skin(196, 0.04, 7), t + e * q, 0.2 + e * 0.02, 0.3, 0.4);
        for (let e = 0; e < 8; e++)
          at(d, `h${e % 3}`, () => shake(e % 3), t + e * q * 0.5, e % 2 ? 0.16 : 0.09, -0.55, 0.2);
      }
      if (k > 4)
        for (const [e, i] of [
          [0, 0],
          [1.5, 1],
          [2, 2],
          [3, 3],
        ])
          at(d, `t${up[i]}`, () => guitar(up[i]), t + e * q, 0.22, -0.4, 0.35);
    },
  });
export const WORLDS = { wax, felt, salt };
