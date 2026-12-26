/**
 * Sketches for the new climbing music. One tune, dressed three ways. Not in the game yet: the owner picks first.
 * It grows out of the waltz's three notes for three eyes (D G B), and is no waltz any more.
 *   node tools/sound/render.mjs <folder>
 */
import { SR, TAU, dice, done, filt, hiss, hit, hz, line, mix, ring, snd, tone, type Snd } from '../../src/audio/dsp';

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s: string) => {
  const m = /^([A-G])(#?)(\d)$/.exec(s)!;
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] ? 1 : 0);
};
interface N {
  at: number;
  len: number;
  m: number;
}
/** "D5:1 G5:2 | ..." bars of `n` beats; - rests. */
export function bars(text: string, n: number): N[] {
  return text
    .trim()
    .split('|')
    .flatMap((b, i) => {
      let t = 0;
      const o = b
        .trim()
        .split(/\s+/)
        .flatMap((x) => {
          const [p, l] = x.split(':'),
            len = Number(l),
            at = i * n + t;
          t += len;
          return p === '-' ? [] : [{ at, len, m: midi(p) }];
        });
      if (Math.abs(t - n) > 1e-6) throw new Error(`bar ${i + 1} is ${t} long: ${b}`);
      return o;
    });
}

/** [bass, the hand on the strings]: open, few thirds, the way a folk guitar is tuned. */
export const CH: Record<string, [number, number[]]> = {
  G: [43, [55, 62, 67, 71]],
  C: [48, [55, 62, 64, 67]],
  D: [50, [57, 62, 66, 69]],
  Ds: [50, [57, 62, 67, 69]],
  Dn: [50, [57, 62, 64, 69]],
  Em: [40, [55, 59, 62, 67]],
  F: [41, [57, 60, 65, 69]],
  Am: [45, [55, 60, 64, 67]],
  Gb: [47, [55, 62, 67, 74]],
};

// ---- the tune
export const JIG = {
  A: bars(
    'D5:1 G5:1 G5:1 B5:2 A5:1 | G5:1 A5:1 G5:1 E5:2 D5:1 | D5:1 G5:1 G5:1 B5:2 D6:1 | A5:4 D5:1 E5:1 | D5:1 G5:1 G5:1 B5:2 A5:1 | G5:1 A5:1 G5:1 E5:2 D5:1 | E5:1 G5:1 E5:1 D5:1 E5:1 F#5:1 | G5:5 -:1',
    6,
  ),
  a: 'G C G D G C D G'.split(' '),
  B: bars(
    'D6:2 B5:1 D6:2 B5:1 | C6:1 B5:1 A5:1 G5:3 | C6:2 A5:1 C6:2 A5:1 | B5:1 A5:1 G5:1 D5:3 | D6:2 B5:1 D6:2 E6:1 | D6:1 B5:1 A5:1 G5:2 E5:1 | D5:1 G5:1 B5:1 A5:2 F#5:1 | G5:5 -:1',
    6,
  ),
  b: 'G C F G Em C D G'.split(' '),
  C: bars(
    'E5:3 G5:3 | A5:2 G5:1 F#5:3 | E5:3 G5:2 E5:1 | D5:6 | E5:3 G5:3 | A5:2 B5:1 D6:3 | C6:2 B5:1 A5:2 G5:1 | A5:4 D5:1 E5:1',
    6,
  ),
  c: 'Em D C G Em D C Ds'.split(' '),
};
export const AIR = {
  A: bars(
    'D5:.5 G5:1 B5:1.5 A5:1 | G5:.5 A5:.5 G5:.5 E5:1.5 D5:1 | D5:.5 G5:1 B5:1.5 D6:1 | A5:3 -:1 | D5:.5 G5:1 B5:1.5 A5:1 | G5:.5 A5:.5 G5:.5 E5:1.5 D5:1 | E5:.5 G5:1 A5:1.5 F#5:1 | G5:3 -:1',
    4,
  ),
  a: 'G C Em Ds G C Dn G'.split(' '),
  B: bars(
    'D6:1.5 B5:1.5 D6:1 | C6:.5 B5:.5 A5:.5 G5:2.5 | C6:1.5 A5:1.5 C6:1 | B5:.5 A5:.5 G5:.5 D5:2.5 | D6:1.5 B5:1.5 E6:1 | D6:.5 B5:.5 A5:.5 G5:2.5 | E5:.5 G5:1 B5:1.5 A5:1 | G5:3 -:1',
    4,
  ),
  b: 'G C F G Em C Dn G'.split(' '),
};

// ---- the players
const body = (x: Snd, peaks: [number, number, number][], dry = 1) =>
  mix([x, dry], ...peaks.map(([f, q, g]) => [filt(x, f, q, 1), g] as [Snd, number]));
/** A plucked string: a burst of noise going round and round, losing its edge. */
function string(m: number, sec: number, bright: number, seed: number, cents = 0): Snd {
  const f = hz(m + cents / 100),
    b = 0.5 - 0.42 * bright,
    D = SR / f - b,
    n = Math.ceil(D) + 3,
    d = new Float32Array(n),
    r = dice(seed + m),
    o = snd(sec),
    keep = 10 ** (-3 / (f * (1.1 + 260 / f) * (0.6 + bright)));
  let lp = 0;
  const N = Math.ceil(D),
    raw = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    lp += (r() * 2 - 1 - lp) * (0.25 + 0.65 * bright);
    raw[i] = lp;
  }
  const comb = Math.max(1, Math.round(N * 0.17));
  for (let i = 0; i < N; i++) d[i] = raw[i] - 0.8 * raw[(i + N - comb) % N];
  let avg = 0;
  for (let i = 0; i < N; i++) avg += d[i] / N;
  for (let i = 0; i < N; i++) d[i] -= avg;
  let w = N,
    was = 0;
  for (let i = 0; i < o.length; i++) {
    let p = w - D;
    if (p < 0) p += n;
    const j = p | 0,
      x = d[j % n] + (d[(j + 1) % n] - d[j % n]) * (p - j),
      y = keep * ((1 - b) * x + b * was);
    was = x;
    d[w % n] = y;
    w = (w + 1) % n;
    o[i] = x;
  }
  return o;
}
export const guitar = (m: number, v = 0): Snd =>
  done(
    body(
      string(m, 2, 0.45, 7 + v),
      [
        [112, 2.5, 0.5],
        [215, 3, 0.45],
        [430, 3, 0.25],
      ],
      0.8,
    ),
    0.7,
  );
/** Two strings to a note, hardly in tune with each other: the sparkle of a bouzouki. */
export const bouzouki = (m: number, v = 0): Snd =>
  done(
    body(
      mix([string(m, 1.6, 0.85, 17 + v, -4), 1], [string(m, 1.6, 0.85, 37 + v, 5), 0.9, 0.004]),
      [
        [260, 2, 0.4],
        [620, 3, 0.35],
      ],
      0.8,
    ),
    0.6,
  );
export const kalimba = (m: number): Snd => {
  const f = hz(m);
  return done(
    mix(
      [
        ring(1.8, [
          [f, 1, 1.3],
          [f * 1.003, 0.35, 1.1],
          [f * 2.02, 0.1, 0.5],
          [f * 5.42, 0.22, 0.14],
          [f * 8.9, 0.08, 0.06],
        ]),
      ],
      [hiss(0.03, () => 900, hit(0.001, 0.008), 1.5, 1, m), 0.35],
    ),
    0.6,
  );
};
export const glock = (m: number): Snd => {
  const f = hz(m);
  return done(
    ring(1.8, [
      [f, 1, 1.6],
      [f * 2.76, 0.35, 0.6],
      [f * 5.4, 0.16, 0.2],
    ]),
    0.5,
  );
};
export const bass = (m: number, sec: number): Snd =>
  done(
    mix(
      [
        tone(
          sec,
          () => hz(m),
          (t) => Math.min(1, t / 0.008) * Math.exp(-t / (sec * 0.55)) * Math.min(1, (sec - t) / 0.05),
          [1, 0.45, 0.16, 0.06],
        ),
      ],
      [hiss(0.03, () => 700, hit(0.001, 0.01), 1, 1, m), 0.25],
    ),
    0.8,
    0.3,
  );
/** Warm air: many reeds that disagree a little. */
export const pad = (m: number, sec: number): Snd => {
  const f = hz(m),
    a = (t: number) => Math.min(1, t / 0.9) * Math.min(1, Math.max(0, sec - t) / 1.1),
    p: [Snd, number][] = [-7, -2, 3, 8].map((c, i) => [
      tone(
        sec,
        (t) => f * 2 ** ((c + 3 * Math.sin(t * (0.7 + 0.23 * i) + i)) / 1200),
        a,
        [1, 0.4, 0.24, 0.12, 0.07, 0.04],
      ),
      0.3,
    ]);
  return done(filt(mix(...p), 1500, 0.6, 0), 0.5);
};
export const breath = (m: number, sec: number): Snd =>
  done(
    mix(
      [
        hiss(
          sec,
          () => hz(m),
          (t) => Math.sin(Math.PI * Math.min(1, t / sec)) ** 1.2,
          14,
          1,
          m,
        ),
      ],
      [
        hiss(
          sec,
          () => hz(m + 12),
          (t) => Math.sin(Math.PI * Math.min(1, t / sec)) ** 1.2,
          14,
          1,
          m + 3,
        ),
        0.35,
      ],
    ),
    0.4,
  );

export interface P {
  t: number;
  len: number;
  m: number;
  v?: number;
  cut?: boolean;
  roll?: number;
}
/** One breath or one bow over a whole line: notes run into each other, with the little flicks folk players put between them. */
export function lead(kind: 'whistle' | 'low' | 'fiddle', notes: P[], sec: number, seed: number): Snd {
  const o = snd(sec),
    r = dice(seed),
    fid = kind === 'fiddle',
    h = fid
      ? [1, 0.62, 0.5, 0.3, 0.26, 0.15, 0.12, 0.08, 0.05]
      : kind === 'low'
        ? [1, 0.34, 0.12, 0.05, 0.02]
        : [1, 0.2, 0.1, 0.03],
    norm = h.reduce((a, b) => a + b);
  const tab = new Float32Array(2049);
  for (let i = 0; i <= 2048; i++)
    for (let k = 0; k < h.length; k++) tab[i] += (h[k] * Math.sin((TAU * i * (k + 1)) / 2048)) / norm;
  let ph = 0,
    pit = notes[0]?.m ?? 69,
    amp = 0,
    i1 = 0,
    i2 = 0;
  notes.forEach((n, i) => {
    const a = Math.round(n.t * SR),
      nx = notes[i + 1],
      tied = !!nx && nx.t - (n.t + n.len) < 0.03,
      held = n.len * (tied ? 1 : 0.9),
      stop = Math.min(o.length, a + Math.round((tied ? nx.t - n.t : held + 0.12) * SR)),
      prev = notes[i - 1],
      fresh = !prev || n.t - (prev.t + prev.len) > 0.03,
      same = prev && prev.m === n.m,
      v = n.v ?? 1;
    if (fresh) {
      pit = n.m - (fid ? 0.5 : 0.8);
      amp = 0;
    }
    let s = 0;
    for (let q = a; q < stop; q++) {
      const t = (q - a) / SR;
      let want = n.m;
      if ((n.cut || same) && t < 0.034) want += 3; // a flick from above
      if (n.roll && t > n.roll && t < n.roll + 0.04) want += 2;
      if (n.roll && t > n.roll * 2 && t < n.roll * 2 + 0.04) want -= 2;
      pit += (want - pit) * (fid ? 0.0042 : 0.0065);
      const vib = (fid ? 0.17 : 0.13) * Math.sin(TAU * (fid ? 5.7 : 5.2) * t) * Math.min(1, Math.max(0, t - 0.2) / 0.3),
        f = hz(pit + vib);
      const tongue = fid ? 1 : 1 - 0.3 * Math.exp(-t / 0.012),
        sw = 0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, t / Math.max(0.12, n.len))),
        target = t < held || tied ? v * sw * tongue : 0;
      amp += (target - amp) * (target > amp ? (fid ? 0.0011 : 0.0022) : 0.0012);
      ph += f / SR;
      ph -= Math.floor(ph);
      const x = ph * 2048,
        j = x | 0;
      s = (tab[j] + (tab[j + 1] - tab[j]) * (x - j)) * amp;
      const g = 2 * Math.sin((Math.PI * Math.min(7000, f * (fid ? 3 : 1))) / SR),
        z = (r() * 2 - 1) * amp;
      i1 += g * i2;
      const hp = z - i1 - 0.35 * i2;
      i2 += g * hp;
      o[q] += s + i2 * (fid ? 0.05 : 0.09);
    }
  });
  return fid
    ? done(
        body(
          filt(o, 5200, 0.6),
          [
            [290, 4, 0.5],
            [470, 4, 0.4],
            [1150, 2.5, 0.35],
            [2700, 2, 0.3],
          ],
          0.6,
        ),
        0.7,
      )
    : done(o, 0.7);
}
/** A crowd of small clay throats, each a little off: "hey", "oh". */
export function sing(m: number, sec: number, open: number): Snd {
  const p: [Snd, number, number][] = [-9, 4, 11].map((c, k) => {
    const x = tone(
        sec,
        (t) => hz(m + c / 100 - 1.2 * Math.exp(-t / 0.03)) * (1 + 0.006 * Math.sin(t * 33 + k)),
        (t) => Math.min(1, t / 0.012) * Math.min(1, Math.max(0, sec - t) / 0.06),
        [1, 0.8, 0.66, 0.5, 0.42, 0.33, 0.26, 0.2, 0.15, 0.1],
      ),
      a = filt(x, 380 + 420 * open, 5, 1),
      b = filt(x, 950 + 750 * open, 6, 1),
      d = filt(x, 2700, 5, 1);
    return [mix([a], [b, 0.7], [d, 0.25]), 1, 0.006 * k];
  });
  return done(mix(...p), 0.6);
}

// ---- things to hit
export const skin = (f: number, dec: number, seed: number): Snd =>
  done(
    mix(
      [tone(dec * 6, (t) => f * (1 + 0.55 * Math.exp(-t / 0.025)), hit(0.002, dec), [1, 0.25, 0.1])],
      [hiss(0.05, () => f * 9, hit(0.001, 0.012), 0.8, 1, seed), 0.55],
      [
        ring(dec * 3, [
          [f * 1.59, 0.3, dec * 2],
          [f * 2.14, 0.2, dec * 1.6],
        ]),
        0.7,
      ],
    ),
    0.85,
    0.2,
  );
export const pan = (f: number, dec: number, seed: number): Snd => {
  const r = dice(seed);
  return done(
    mix(
      [
        ring(
          dec * 1.4,
          [1, 1.51, 2.27, 2.93, 3.88, 5.21, 6.7].map(
            (k, i) => [f * k * (1 + 0.02 * r()), 1 / (1 + i * 0.55), dec / (1 + i * 0.35)] as [number, number, number],
          ),
        ),
      ],
      [hiss(0.02, () => 4200, hit(0.0008, 0.004), 0.8, 1, seed), 0.7],
    ),
    0.55,
  );
};
export const tin = (v: number): Snd =>
  done(
    mix([pan(720 + 90 * v, 0.13, 90 + v), 1], [hiss(0.07, () => 5200, hit(0.001, 0.02), 0.7, 1, 80 + v), 0.55]),
    0.5,
  );
export const bucket = (): Snd =>
  done(
    mix(
      [tone(0.5, (t) => 62 + 70 * Math.exp(-t / 0.022), hit(0.002, 0.12), [1, 0.2])],
      [pan(228, 0.2, 5), 0.3],
      [hiss(0.05, () => 900, hit(0.001, 0.014), 0.8, 1, 9), 0.5],
    ),
    0.95,
    0.5,
  );
export const clap = (v: number): Snd =>
  done(
    mix(
      ...[0, 0.011, 0.019, 0.031].map(
        (t, i) =>
          [hiss(0.14, () => 1500 + 130 * v, hit(0.0008, i === 3 ? 0.04 : 0.006), 1.3, 1, 60 + v * 7 + i), 0.8, t] as [
            Snd,
            number,
            number,
          ],
      ),
    ),
    0.6,
  );
export const shake = (v: number): Snd =>
  done(
    hiss(0.09, () => 6600, line([0, 0], [0.018, 1], [0.03, 0.4], [0.09, 0]), 0.9, 1, 50 + v),
    0.3,
  );
export const spoon = (v: number): Snd =>
  done(
    ring(0.12, [
      [2050 + 160 * v, 1, 0.05],
      [3410 + 90 * v, 0.7, 0.04],
      [5300, 0.4, 0.02],
    ]),
    0.45,
  );
export const bottle = (m: number): Snd =>
  done(
    mix(
      [tone(0.45, () => hz(m), hit(0.02, 0.09), [1, 0.08])],
      [hiss(0.4, () => hz(m) * 1.02, hit(0.015, 0.07), 5, 1, m), 0.7],
    ),
    0.5,
  );

// ---- the table where it all comes together
export class Desk {
  L: Float32Array;
  R: Float32Array;
  S: Float32Array;
  r = dice(11);
  private kept = new Map<string, Snd>();
  constructor(
    public sec: number,
    private wet: number,
  ) {
    const n = Math.round(sec * SR);
    this.L = new Float32Array(n);
    this.R = new Float32Array(n);
    this.S = new Float32Array(n);
  }
  keep(key: string, f: () => Snd): Snd {
    let s = this.kept.get(key);
    if (!s) this.kept.set(key, (s = f()));
    return s;
  }
  put(s: Snd, t: number, g: number, p = 0, send = 0.25, loose = 6) {
    const at = Math.max(0, Math.round((t + ((this.r() - 0.5) * loose) / 1000) * SR)),
      v = g * (loose ? 0.93 + 0.14 * this.r() : 1),
      l = v * Math.cos(((p + 1) * Math.PI) / 4) * 1.2,
      r = v * Math.sin(((p + 1) * Math.PI) / 4) * 1.2;
    for (let i = 0; i < s.length && at + i < this.L.length; i++) {
      const x = s[i];
      this.L[at + i] += x * l;
      this.R[at + i] += x * r;
      this.S[at + i] += x * v * send;
    }
  }
  /** The room, then out. */
  mix(): [Float32Array, Float32Array] {
    const room = (size: number): Float32Array => {
      const o = new Float32Array(this.S.length);
      for (const d of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
        const n = Math.round(d * 1.05 * size),
          b = new Float32Array(n),
          fb = 0.7 + 0.2 * this.wet;
        let lp = 0;
        for (let i = 0, k = 0; i < o.length; i++) {
          const y = b[k];
          lp = y * 0.65 + lp * 0.35;
          b[k] = this.S[i] * 0.12 + lp * fb;
          k = k + 1 === n ? 0 : k + 1;
          o[i] += y;
        }
      }
      for (const d of [225, 556, 441, 341]) {
        const n = Math.round(d * size),
          b = new Float32Array(n);
        for (let i = 0, k = 0; i < o.length; i++) {
          const y = b[k],
            x = o[i];
          o[i] = y - x;
          b[k] = x + y * 0.5;
          k = k + 1 === n ? 0 : k + 1;
        }
      }
      return o;
    };
    const a = room(1),
      b = room(1.031),
      w = 0.5 + this.wet * 0.7,
      end = Math.round(1.6 * SR);
    let top = 0;
    for (const [ch, rv] of [
      [this.L, a],
      [this.R, b],
    ] as const) {
      const x = filt(ch.map((v, i) => v + rv[i] * w) as Float32Array, 32, 0.7, 2);
      for (let i = 0; i < x.length; i++) {
        ch[i] = Math.tanh(x[i] * 0.7) * Math.min(1, (x.length - i) / end);
        top = Math.max(top, Math.abs(ch[i]));
      }
    }
    for (const ch of [this.L, this.R]) for (let i = 0; i < ch.length; i++) ch[i] *= 0.85 / top;
    return [this.L, this.R];
  }
}
export const play = (part: N[], t0: number, q: number, up = 0, v = 1): P[] =>
  part.map((n) => ({ t: t0 + n.at * q, len: n.len * q, m: n.m + up, v }));

/** 1. A jig: whistle, fiddle, bouzouki, a drum in the hand. Six quick steps to a bar, and nobody can sit still. */
export function jig(): [Float32Array, Float32Array] {
  const q = 60 / 114 / 3,
    bar = q * 6,
    form = ['i', 'A', 'A', 'B', 'B', 'C', 'A', 'B', 'z'] as const,
    len = { i: 4, A: 8, B: 8, C: 8, z: 1 },
    d = new Desk(form.reduce((s, f) => s + len[f], 0) * bar + 2.6, 0.45),
    wh: P[] = [],
    fi: P[] = [];
  let t = 0.15;
  form.forEach((f, k) => {
    const part = f === 'i' || f === 'z' ? null : JIG[f],
      ch = f === 'i' ? ['G', 'C', 'G', 'Ds'] : f === 'z' ? ['G'] : JIG[f.toLowerCase() as 'a' | 'b' | 'c'],
      soft = f === 'C',
      full = k >= 6,
      on = k > 1;
    if (part) {
      const again = k === 2 || k === 4,
        tune = play(part, t, q).map((n, i) => ({
          ...n,
          v: 0.85 + 0.15 * (Math.round((part[i].at % 6) * 2) % 6 === 0 ? 1 : 0),
          cut: part[i].len >= 2 && (i + k) % 3 === 0,
          roll: part[i].len >= 4 ? q : 0,
        }));
      if (soft) fi.push(...tune.map((n) => ({ ...n, m: n.m - 12, cut: false })));
      else {
        wh.push(...tune);
        if (again || full)
          fi.push(...(k === 4 || full ? tune.map((n) => ({ ...n, m: n.m - 12, v: 0.8, roll: 0 })) : []));
      }
      if (soft) wh.push(...play(bars('-:6 | -:6 | -:6 | -:3 D6:1 B5:1 G5:1 | -:6 | -:6 | -:6 | -:6', 6), t, q, 0, 0.6));
      if (full && f === 'B')
        part.forEach((n) =>
          d.put(
            d.keep(`g${n.m}`, () => glock(n.m + 12)),
            t + n.at * q,
            0.13,
            0.45,
            0.5,
          ),
        );
    }
    if (f === 'z') {
      wh.push({ t, len: q * 5, m: 79, roll: q });
      fi.push({ t, len: q * 5, m: 67 });
      CH.G[1].forEach((m, i) =>
        d.put(
          d.keep(`b${m}`, () => bouzouki(m)),
          t + i * 0.022,
          0.5,
          -0.3,
        ),
      );
      d.put(skin(78, 0.12, 3), t, 0.7);
      d.put(bass(43, 1.6), t, 0.6);
      return;
    }
    ch.forEach((c, b) => {
      const [lo, up] = CH[c],
        at = t + b * bar,
        two = JIG.C && f === 'C';
      // the strings: down . up down . up, and the hand rolls over them
      for (const [e, v] of (two
        ? [
            [0, 0.8],
            [3, 0.5],
          ]
        : [
            [0, 0.85],
            [2, 0.42],
            [3, 0.7],
            [5, 0.48],
          ]) as [number, number][])
        up.forEach((m, i) => {
          const down = e === 0 || e === 3;
          if (!down && i === 0) return;
          d.put(
            d.keep(`b${m}`, () => bouzouki(m)),
            at + e * q + (down ? i : 3 - i) * 0.009,
            v * (k ? 0.44 : 0.5),
            -0.35,
            0.22,
            4,
          );
        });
      if (on) {
        d.put(
          d.keep(`o${lo}`, () => bass(lo, q * 3.2)),
          at,
          0.42,
          0,
          0.05,
        );
        d.put(
          d.keep(`o${lo + (b % 2 ? 7 : 0)}h`, () => bass(lo + (b % 2 ? 7 : 0), q * 2.4)),
          at + 3 * q,
          0.3,
          0,
          0.05,
        );
        [0, 1, 2, 3, 4, 5].forEach((e) => {
          const m = up[[0, 2, 1, 3, 2, 1][e]];
          if (full || k === 3 || soft)
            d.put(
              d.keep(`t${m}`, () => guitar(m)),
              at + e * q,
              0.36,
              0.4,
              0.3,
            );
        });
      }
      if (soft) {
        up.slice(1, 3).forEach((m, i) =>
          d.put(
            d.keep(`p${m}`, () => pad(m, bar * 1.5)),
            at,
            0.13,
            i ? 0.5 : -0.5,
            0.5,
          ),
        );
        if (b % 2 === 0)
          d.put(
            d.keep('sl', () => skin(74, 0.16, 5)),
            at,
            0.4,
            0,
            0.4,
          );
        if (b === 7)
          [0, 1, 2, 3, 4, 5].forEach((e) =>
            d.put(
              d.keep('sm', () => skin(128, 0.05, 6)),
              at + e * q,
              0.16 + 0.07 * e,
              0.15,
            ),
          );
        return;
      }
      if (k || b > 1) {
        (
          [
            [0, 'sl', 0.75],
            [1, 'st', 0.16],
            [2, 'sm', 0.36],
            [3, 'sl', 0.55],
            [4, 'st', 0.2],
            [5, 'sm', 0.42],
          ] as [number, string, number][]
        ).forEach(([e, n, v]) =>
          d.put(
            d.keep(n, () => (n === 'sl' ? skin(74, 0.16, 5) : n === 'sm' ? skin(128, 0.05, 6) : skin(205, 0.025, 7))),
            at + e * q,
            v * (k ? 0.8 : 0.6),
            0.12,
            0.2,
            5,
          ),
        );
      }
      if (k >= 3)
        for (const e of [0, 1, 2, 3, 4, 5])
          d.put(
            d.keep(`h${e % 3}`, () => shake(e % 3)),
            at + e * q,
            e % 3 ? 0.13 : 0.24,
            0.55,
            0.1,
          );
      if (full || k === 4) {
        d.put(
          d.keep('k0', () => clap(0)),
          at + 3 * q,
          0.26,
          -0.15,
          0.4,
        );
        if (b % 4 === 3)
          [3, 4, 5].forEach((e) =>
            d.put(
              d.keep(`w${e}`, () => spoon(e)),
              at + e * q,
              0.2,
              0.3,
            ),
          );
      }
    });
    t += len[f] * bar;
  });
  d.put(lead('whistle', wh, d.sec, 3), 0, 0.34, 0.06, 0.4, 0);
  d.put(lead('fiddle', fi, d.sec, 4), 0, 0.3, -0.25, 0.4, 0);
  return d.mix();
}

/** 2. The long view: the same tune with air under it. A thumb piano that goes round in threes against the four, a low whistle, voices of breath. */
export function air(): [Float32Array, Float32Array] {
  const q = 60 / 92,
    bar = q * 4,
    form = ['i', 'A', 'A', 'B', 'A', 'z'] as const,
    len = { i: 4, A: 8, B: 8, z: 2 },
    d = new Desk(30 * bar + 2 * bar + 8 * bar - 2 * bar + 4, 0.95),
    wh: P[] = [],
    hi: P[] = [];
  let t = 0.2;
  form.forEach((f, k) => {
    const part = f === 'A' || f === 'B' ? AIR[f] : null,
      ch = f === 'i' ? ['G', 'C', 'Em', 'Ds'] : f === 'z' ? ['C', 'G'] : AIR[f.toLowerCase() as 'a' | 'b'],
      full = k === 3 || k === 4;
    if (part) {
      wh.push(...play(part, t, q, k === 1 ? -12 : 0).map((n, i) => ({ ...n, cut: part[i].len > 1 && i % 4 === 1 })));
      if (k === 2)
        hi.push(
          ...play(
            bars('-:4 | -:4 | -:4 | -:.5 F#5:.5 A5:.5 D6:2.5 | -:4 | -:4 | -:4 | -:.5 D6:.5 B5:.5 G5:2.5', 4),
            t,
            q,
            0,
            0.7,
          ),
        );
      if (full) hi.push(...play(part, t, q, 0, 0.75).map((n) => ({ ...n, m: under(n.m) })));
    }
    ch.forEach((c, b) => {
      const [lo, up] = CH[c],
        at = t + b * bar,
        ring8 = [up[1], up[3], up[2], up[1] + 12, up[2], up[3], up[2] + 12, up[3]],
        last = f === 'z' && b === 1;
      up.forEach((m, i) =>
        d.put(
          d.keep(`p${m}`, () => pad(m, bar * 1.45)),
          at - 0.25,
          0.12,
          (i - 1.5) * 0.45,
          0.5,
        ),
      );
      if (b % 2 === 0)
        d.put(
          d.keep(`r${up[2]}`, () => breath(up[2] + 12, bar * 2)),
          at,
          0.22,
          0.4 - 0.8 * ((b / 2) % 2),
          0.7,
        );
      if (last) {
        ring8.slice(0, 4).forEach((m, i) =>
          d.put(
            d.keep(`k${m}`, () => kalimba(m)),
            at + i * q * 0.6,
            0.4,
            0.2,
            0.6,
          ),
        );
        d.put(bass(31 + 12, 3), at, 0.4);
        return;
      }
      ring8.forEach((m, i) =>
        d.put(
          d.keep(`k${m}`, () => kalimba(m)),
          at + i * q * 0.5,
          [0.5, 0.26, 0.3, 0.46, 0.26, 0.3, 0.46, 0.28][i],
          i % 2 ? 0.42 : 0.12,
          0.5,
        ),
      ); // 3 + 3 + 2
      if (k > 0)
        for (const [e, i] of [
          [0, 0],
          [1.5, 1],
          [2, 2],
          [3, 3],
          [3.5, 2],
        ])
          d.put(
            d.keep(`t${up[i]}`, () => guitar(up[i])),
            at + e * q,
            e ? 0.22 : 0.3,
            -0.4,
            0.35,
          );
      if (k > 1 || (k === 1 && b > 3)) {
        d.put(
          d.keep(`o${lo}`, () => bass(lo, q * 2.6)),
          at,
          0.46,
          0,
          0.08,
        );
        d.put(
          d.keep(`o${lo}s`, () => bass(lo, q * 1.2)),
          at + 2.5 * q,
          0.3,
          0,
          0.08,
        );
      }
      if (k > 1) {
        d.put(
          d.keep('sl', () => skin(70, 0.2, 5)),
          at,
          0.55,
          0,
          0.35,
        );
        d.put(
          d.keep('sm', () => skin(118, 0.07, 6)),
          at + 1.5 * q,
          0.3,
          0.2,
          0.35,
        );
        d.put(
          d.keep('sl', () => skin(70, 0.2, 5)),
          at + 2.5 * q,
          0.4,
          0,
          0.35,
        );
        d.put(
          d.keep('st', () => skin(196, 0.03, 7)),
          at + 3.5 * q,
          0.2,
          0.2,
          0.35,
        );
        for (let e = 0; e < 8; e++)
          d.put(
            d.keep(`h${e % 3}`, () => shake(e % 3)),
            at + e * q * 0.5,
            e % 2 ? 0.17 : 0.09,
            -0.55,
            0.2,
          );
      }
      if (full) {
        d.put(
          d.keep('c0', () => clap(0)),
          at + 3 * q,
          0.17,
          -0.2,
          0.7,
        );
        if (b % 2)
          [0, 1, 2].forEach((i) =>
            d.put(
              d.keep(`g${up[i + 1]}`, () => glock(up[i + 1] + 24)),
              at + (2 + i * 0.5) * q,
              0.09,
              0.6,
              0.8,
            ),
          );
      }
    });
    t += len[f] * bar;
  });
  d.put(lead('low', wh, d.sec, 5), 0, 0.42, 0, 0.62, 0);
  if (hi.length) d.put(lead('fiddle', hi, d.sec, 6), 0, 0.22, -0.35, 0.65, 0);
  return cut(d.mix(), t + 3.5);
}
/** A third below in G. */
export const under = (m: number) => {
  const s = [0, 2, 4, 5, 7, 9, 11],
    g = m - 7,
    o = Math.floor(g / 12),
    k = s.indexOf(((g % 12) + 12) % 12);
  return k < 0 ? m - 3 : (k >= 2 ? s[k - 2] + 12 * o : s[k + 5] + 12 * (o - 1)) + 7;
};
export const cut = ([l, r]: [Float32Array, Float32Array], sec: number): [Float32Array, Float32Array] => {
  const n = Math.min(l.length, Math.round(sec * SR)),
    f = SR;
  return [l, r].map((c) => {
    const x = c.slice(0, n);
    for (let i = 0; i < f; i++) x[n - 1 - i] *= i / f;
    return x;
  }) as [Float32Array, Float32Array];
};

/** 3. The kitchen: buckets, tins, pans, bottles and small voices pile up, and then the whole village comes in a tone higher. */
export function kitchen(): [Float32Array, Float32Array] {
  const q = 60 / 110,
    bar = q * 4,
    form = ['i', 'A', 'A', 'B', 'x', 'A', 'B', 'z'] as const,
    len = { i: 4, A: 8, B: 8, x: 2, z: 1 },
    d = new Desk((4 + 8 * 5 + 2 + 1) * bar + 2.4, 0.3),
    wh: P[] = [],
    fi: P[] = [];
  let t = 0.15;
  const s16 = (n: number) => (n * 0.25 + (n % 2 ? 0.045 : 0)) * q; // it leans a little
  form.forEach((f, k) => {
    const part = f === 'A' || f === 'B' ? AIR[f] : null,
      big = k > 4,
      up2 = big ? 2 : 0,
      ch =
        f === 'i'
          ? ['G', 'G', 'G', 'G']
          : f === 'x'
            ? ['Ds', 'Ds']
            : f === 'z'
              ? ['G']
              : AIR[f.toLowerCase() as 'a' | 'b'];
    if (part) {
      const tune = play(part, t, q, up2);
      if (k === 1)
        tune.forEach((n) => {
          d.put(
            d.keep(`k${n.m}`, () => kalimba(n.m)),
            n.t,
            0.62,
            0.1,
            0.25,
          );
          d.put(
            d.keep(`k${n.m - 12}`, () => kalimba(n.m - 12)),
            n.t,
            0.4,
            -0.1,
            0.25,
          );
        });
      else if (k === 2) wh.push(...tune.map((n, i) => ({ ...n, cut: i % 5 === 1 })));
      else if (k === 3) {
        fi.push(...tune.map((n) => ({ ...n, m: n.m - 12 })));
        tune.forEach((n) => {
          if (n.len > q)
            d.put(
              d.keep(`v${n.m}`, () => sing(n.m - 12, 0.3, 0.9)),
              n.t,
              0.26,
              0.3,
              0.35,
            );
        });
      } else {
        wh.push(...tune);
        fi.push(...tune.map((n) => ({ ...n, m: f === 'B' ? under(n.m - 2) + 2 : n.m - 12, v: 0.85 })));
        tune.forEach((n) => {
          d.put(
            d.keep(`g${n.m}`, () => glock(n.m + 12)),
            n.t,
            0.14,
            0.5,
            0.35,
          );
          if (n.len > q)
            d.put(
              d.keep(`v${n.m}`, () => sing(n.m - 12, 0.34, 0.9)),
              n.t,
              0.22,
              -0.35,
              0.4,
            );
        });
      }
    }
    if (f === 'z') {
      CH.G[1].forEach((m, i) => d.put(bouzouki(m + 2), t + i * 0.02, 0.5, -0.3));
      d.put(bucket(), t, 0.9);
      d.put(pan(310, 1.2, 3), t, 0.4, 0.4, 0.5);
      d.put(bass(45, 1.6), t, 0.6);
      wh.push({ t, len: q * 1.8, m: 81 });
      d.put(sing(69, 0.5, 1), t, 0.4);
      let u = 0.9,
        s = 0.2;
      for (let i = 0; i < 9; i++) {
        d.put(tin(i % 3), t + u, 0.3 * 0.84 ** i, 0.5 - i * 0.1, 0.3);
        u += s;
        s *= 0.78;
      }
      return;
    } // and one tin rolls away
    ch.forEach((c, b) => {
      const [lo0, up0] = CH[c],
        lo = lo0 + up2,
        up = up0.map((m) => m + up2),
        at = t + b * bar,
        n = f === 'i' ? b : 9,
        st = f === 'x',
        X = (name: string, f: () => Snd, at16: [number, number][], p: number, send = 0.18) =>
          at16.forEach(([s, v]) => d.put(d.keep(name, f), at + s16(s), v, p, send, 5));
      if (st) {
        [0, 4, 8, 10, 12, 13, 14, 15].slice(b ? 0 : 0, b ? 8 : 3).forEach((s, i) => {
          d.put(d.keep('bu', bucket), at + s16(s), 0.3 + 0.05 * i);
          d.put(
            d.keep('v74', () => sing(62, 0.3, 0.9)),
            at + s16(s),
            0.12 + 0.035 * i,
            0.2,
          );
        });
        if (b)
          d.put(
            done(
              hiss(
                bar,
                (u) => 500 + 1900 * u,
                (u) => (u / bar) ** 2,
                1.2,
                1,
                5,
              ),
              0.4,
            ),
            at,
            0.4,
          );
        return;
      } // everybody stops, and winds up
      X(
        'bu',
        bucket,
        [
          [0, 0.62],
          [6, 0.3],
          [8, 0.5],
          [11, k > 1 ? 0.28 : 0],
        ],
        0,
        0.08,
      );
      if (n > 0) {
        X(
          't0',
          () => tin(0),
          [
            [4, 0.5],
            [12, 0.5],
          ],
          0.2,
        );
        X(
          't1',
          () => tin(1),
          [
            [7, 0.18],
            [15, 0.24],
          ],
          0.35,
        );
      }
      if (n > 1) {
        X(
          'p1',
          () => pan(392, 0.34, 21),
          [
            [3, 0.2],
            [10, 0.22],
          ],
          -0.5,
          0.3,
        );
        X(
          'p2',
          () => pan(587, 0.28, 22),
          [
            [6, 0.17],
            [14, 0.2],
          ],
          0.55,
          0.3,
        );
      }
      if (n > 2) {
        X(
          'w1',
          () => spoon(1),
          [
            [2, 0.14],
            [5, 0.1],
            [9, 0.12],
            [13, 0.14],
            [14, 0.1],
          ],
          -0.3,
        );
        X('bo', () => bottle(67), [[0, 0.16]], 0.6, 0.3);
        X(
          'bo2',
          () => bottle(74),
          [
            [6, 0.16],
            [12, 0.12],
          ],
          0.6,
          0.3,
        );
      }
      if (f === 'i') return;
      for (let s = 0; s < 16; s += 1)
        d.put(
          d.keep(`h${s % 3}`, () => shake(s % 3)),
          at + s16(s),
          s % 4 === 2 ? 0.2 : 0.08,
          -0.6,
          0.1,
        );
      if (k > 1) {
        X(
          'c1',
          () => clap(1),
          [
            [4, 0.34],
            [12, 0.34],
          ],
          -0.1,
          0.35,
        );
        if (b % 4 === 3)
          X(
            'c2',
            () => clap(2),
            [
              [14, 0.2],
              [15, 0.24],
            ],
            0.1,
            0.35,
          );
      }
      (
        [
          [0, 0.55, 2],
          [6, 0.4, 1],
          [8, 0.42, 1.2],
          [14, 0.32, 0.6],
        ] as [number, number, number][]
      ).forEach(([s, v, l]) =>
        d.put(
          d.keep(`o${lo}${l}`, () => bass(lo < 45 ? lo : lo - 12 < 36 ? lo : lo - 12, l * q)),
          at + s16(s),
          v * (k === 1 ? 0.7 : 1),
          0,
          0.04,
          3,
        ),
      );
      for (const [s, i, v] of [
        [0, 1, 0.3],
        [3, 2, 0.24],
        [6, 3, 0.28],
        [8, 2, 0.2],
        [10, 1, 0.22],
        [11, 3, 0.18],
        [14, 2, 0.24],
      ])
        d.put(
          d.keep(`t${up[i]}`, () => guitar(up[i])),
          at + s16(s),
          v * 1.7,
          -0.35,
          0.18,
          4,
        );
      if (k > 1)
        for (const s of [4, 7, 12, 15])
          up.slice(1).forEach((m, i) =>
            d.put(
              d.keep(`b${m}`, () => bouzouki(m)),
              at + s16(s) + i * 0.007,
              0.21,
              0.4,
              0.15,
              3,
            ),
          );
      if (big) {
        up.slice(1, 3).forEach((m, i) =>
          d.put(
            d.keep(`p${m}`, () => pad(m, bar * 1.4)),
            at - 0.2,
            0.12,
            i ? 0.6 : -0.6,
            0.4,
          ),
        );
        if (b % 2)
          d.put(
            d.keep('hey', () => sing(69, 0.16, 1)),
            at + s16(12),
            0.26,
            0,
            0.4,
          );
      }
    });
    t += len[f] * bar;
  });
  if (wh.length) d.put(lead('whistle', wh, d.sec, 8), 0, 0.38, 0.05, 0.3, 0);
  d.put(lead('fiddle', fi, d.sec, 9), 0, 0.3, -0.25, 0.3, 0);
  return d.mix();
}
export const ALL = { jig, air, kitchen },
  KIT = {
    guitar,
    bouzouki,
    kalimba,
    glock,
    bass: (m: number) => bass(m, 1.5),
    pad: (m: number) => pad(m, 3),
    sing: (m: number) => sing(m, 0.5, 0.9),
    whistle: (m: number) => lead('whistle', [{ t: 0, len: 1.4, m }], 1.6, 1),
    low: (m: number) => lead('low', [{ t: 0, len: 1.4, m }], 1.6, 1),
    fiddle: (m: number) => lead('fiddle', [{ t: 0, len: 1.4, m }], 1.6, 1),
  };
export { SR };
