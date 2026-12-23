/**
 * src/audio/clay.ts: the orchestra and the noises. Everything you hear could be made with clay, breath and hands:
 * ocarina, blown jug, tapped cups, clay pot drum, chimes, a wet finger on a rim. Each maker returns one finished sound.
 */
import {
  SR,
  TAU,
  bubble,
  dice,
  done,
  filt,
  hiss,
  hit,
  hz,
  line,
  loop,
  mix,
  ring,
  snd,
  squelch,
  tone,
  type Snd,
} from './dsp';

// ---- instruments: made at a few pitches, bent to the notes between
export function ocarina(midi: number, sec = 3): Snd {
  const f0 = hz(midi),
    pitch = (t: number) =>
      f0 *
      2 **
        ((-0.55 * Math.exp(-t / 0.022) + 0.13 * Math.sin(TAU * 5.1 * t) * Math.min(1, Math.max(0, t - 0.22) / 0.4)) /
          12),
    air = (t: number) =>
      Math.min(1, t / 0.03) *
      (0.86 + 0.14 * Math.exp(-t / 0.09)) *
      (1 + 0.07 * Math.sin(TAU * 5.1 * t + 0.6) * Math.min(1, t));
  return done(
    mix(
      [tone(sec, pitch, air, [1, 0.13, 0.09, 0.03, 0.015])],
      [hiss(sec, (t) => pitch(t) * 1.01, air, 6, 1, midi), 0.16],
      [hiss(sec, () => 3600, air, 0.6, 1, midi + 3), 0.06],
      [hiss(0.09, () => f0 * 2.6, hit(0.004, 0.02), 3, 1, midi + 7), 0.5],
    ),
    0.7,
  );
}
export function jug(midi: number): Snd {
  const f = hz(midi),
    sec = 0.9,
    a = (t: number) => Math.min(1, t / 0.018) * Math.exp(-t / 0.23),
    p = (t: number) => f * (1.003 - 0.09 * Math.exp(-t / 0.03) - 0.014 * Math.min(1, t / 0.7));
  return done(
    mix(
      [tone(sec, p, a, [1, 0.3, 0.16, 0.05])],
      [
        hiss(
          sec,
          (t) => 300 + 900 * Math.exp(-t / 0.05),
          (t) => a(t) * (0.35 + Math.exp(-t / 0.03)),
          1.4,
          1,
          midi,
        ),
        0.5,
      ],
    ),
    0.85,
    0.5,
  );
}
export function cup(midi: number): Snd {
  const f = hz(midi),
    k = (440 / f) ** 0.5;
  return done(
    mix(
      [
        ring(1.3, [
          [f, 1, 0.85 * k],
          [f * 2.74, 0.5, 0.34 * k],
          [f * 5.18, 0.3, 0.16 * k],
          [f * 8.1, 0.14, 0.08 * k],
        ]),
      ],
      [hiss(0.03, () => 3400, hit(0.001, 0.006), 0.7, 1, midi), 0.7],
    ),
    0.75,
  );
}
export function chime(midi: number): Snd {
  const f = hz(midi);
  return done(
    mix(
      [
        ring(1.7, [
          [f, 1, 1.3],
          [f * 1.006, 0.5, 1.1],
          [f * 2.41, 0.4, 0.55],
          [f * 3.87, 0.22, 0.28],
          [f * 5.6, 0.1, 0.14],
        ]),
      ],
      [hiss(0.02, () => 5200, hit(0.0008, 0.003), 1, 1, midi), 0.25],
    ),
    0.6,
  );
}
/** Porcelain: thinner, purer, longer. Finial's only voice. */
export function ting(midi: number, sec = 3.2): Snd {
  const f = hz(midi);
  return done(
    ring(sec, [
      [f, 1, 2.6],
      [f * 1.0021, 0.7, 2.4],
      [f * 2.32, 0.3, 1.5],
      [f * 4.25, 0.18, 0.8],
      [f * 6.63, 0.09, 0.4],
    ]),
    0.6,
  );
}
/** A wet finger going round a rim: long, breathing, a little unsteady. */
export function rim(midi: number, sec = 6): Snd {
  const f = hz(midi),
    r = dice(midi),
    w: [number, number][] = [];
  for (let t = 0; t <= sec; t += 0.09) w.push([t, 0.72 + 0.28 * r()]);
  const flut = line(...w),
    a = (t: number) => Math.sin(Math.PI * Math.min(1, t / sec)) ** 0.8 * flut(t);
  return done(
    mix(
      [tone(sec, (t) => f * (1 + 0.0016 * Math.sin(t * 2.1)), a, [1, 0.16, 0.07])],
      [tone(sec, (t) => f * 1.0045 * (1 + 0.0012 * Math.sin(t * 1.3 + 2)), a, [0.7, 0.1])],
      [hiss(sec, () => f * 3, a, 8, 1, midi), 0.06],
    ),
    0.5,
  );
}
export const uduLow = (): Snd =>
  done(
    mix(
      [
        tone(
          0.6,
          (t) => 66 + 46 * Math.min(1, t / 0.16),
          (t) => Math.min(1, t / 0.006) * Math.exp(-t / 0.13),
          [1, 0.18, 0.05],
        ),
      ],
      [hiss(0.06, () => 260, hit(0.002, 0.014), 1, 1, 3), 0.7],
    ),
    0.9,
    0.4,
  );
export const uduTap = (v = 0): Snd =>
  done(
    mix(
      [
        ring(0.3, [
          [318 + v * 40, 1, 0.13],
          [552 + v * 30, 0.7, 0.1],
          [930, 0.5, 0.07],
          [1490, 0.35, 0.05],
          [2380, 0.34, 0.03],
          [4100, 0.2, 0.02],
        ]),
      ],
      [hiss(0.04, () => 2300, hit(0.001, 0.008), 0.7, 1, 5 + v), 0.6],
    ),
    0.6,
  );
export function rattle(v = 0): Snd {
  const r = dice(40 + v),
    p: [Snd, number?, number?][] = [];
  for (let i = 0; i < 16; i++)
    p.push([ring(0.03, [[2600 + 3600 * r(), 1, 0.014]]), 0.4 + 0.6 * r(), 0.075 * r() ** 1.4]);
  return done(mix(...p), 0.4);
}

// ---- noises
const seeds = (n: number, f: (k: number) => Snd) => Array.from({ length: n }, (_, k) => f(k));
const thump = (f: number, dec: number, seed = 1): Snd =>
  mix(
    [tone(dec * 6, (t) => f * (1 + 1.3 * Math.exp(-t / 0.014)), hit(0.002, dec), [1, 0.12])],
    [hiss(0.08, () => f * 5, hit(0.001, 0.014), 0.8, 0, seed), 0.6],
  );
/** A mouthful of clay trying to talk: a buzz through two moving mouth shapes. m: [seconds, pitch, mouth open 0..1, loud] */
function voice(f0: number, m: [number, number, number, number][], seed = 1, rough = 0.12): Snd {
  const sec = m[m.length - 1][0],
    p = line(...m.map((q) => [q[0], q[1]] as [number, number])),
    o = line(...m.map((q) => [q[0], q[2]] as [number, number])),
    l = line(...m.map((q) => [q[0], q[3]] as [number, number])),
    r = dice(seed),
    x = snd(sec);
  let ph = 0,
    j = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    if (i % 300 === 0) j = (r() - 0.5) * rough;
    ph += (f0 * 2 ** (p(t) / 12) * (1 + j * 0.12 + 0.012 * Math.sin(t * 34))) / SR;
    const c = ph % 1;
    x[i] = (c < 0.42 ? Math.sin((Math.PI * c) / 0.42) ** 2 - 0.3 : -0.3) * l(t) + (r() - 0.5) * 0.07 * l(t);
  }
  const a = filt(x, (t) => 330 + 560 * o(t), 6, 1),
    b = filt(x, (t) => 820 + 900 * o(t), 7, 1),
    c = filt(x, 2500, 4, 1),
    d = filt(x, 380, 0.7, 0);
  return done(mix([a, 1], [b, 0.55], [c, 0.12], [d, 0.35]), 0.7);
}
const V = 262;
/** Every noise by name, each in a few versions so that nothing repeats itself exactly. */
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const NOISES: Record<string, () => Snd[]> = {
  hop: () =>
    seeds(3, (k) =>
      done(mix([bubble(250 + 30 * k, 1.1, 0.03), 1], [squelch(0.07, 500, 1900, 11 + k, 0.4), 0.35]), 0.5),
    ),
  spring: () =>
    seeds(2, (k) =>
      done(
        mix(
          [
            tone(
              0.5,
              (t) => (130 + 12 * k) * (1 + 2.1 * Math.min(1, t / 0.22) + 0.16 * Math.sin(t * 74) * Math.exp(-t / 0.2)),
              (t) => Math.min(1, t / 0.006) * Math.exp(-t / 0.14),
              [1, 0.35, 0.16, 0.07],
            ),
          ],
          [squelch(0.1, 400, 1600, 21 + k), 0.4],
        ),
        0.65,
      ),
    ),
  pat: () =>
    seeds(4, (k) =>
      done(mix([thump(150 + 14 * k, 0.018, k + 1), 0.8], [squelch(0.045, 500, 1500, 31 + k, 0.3), 0.35]), 0.32),
    ),
  land: () =>
    seeds(3, (k) =>
      done(mix([thump(98 + 8 * k, 0.045, k + 4), 1], [squelch(0.12, 280, 1300, 41 + k, 0.8), 0.6]), 0.62),
    ),
  splat: () =>
    seeds(2, (k) =>
      done(
        mix(
          [thump(62, 0.085, k + 9), 1.2],
          [hiss(0.2, (t) => 2600 * Math.exp(-t / 0.05) + 260, hit(0.001, 0.045), 0.8, 1, k + 70), 1.3],
          [squelch(0.5, 190, 1500, 51 + k, 2), 0.7, 0.02],
        ),
        0.9,
        0.3,
      ),
    ),
  peel: () =>
    seeds(2, (k) => done(mix([squelch(0.34, 260, 2100, 61 + k, 1.6), 1], [bubble(210, 2.6, 0.045), 1.1, 0.33]), 0.5)),
  squash: () =>
    seeds(3, (k) =>
      done(
        mix(
          [squelch(0.17, 210, 950, 71 + k, 1.2), 1],
          [tone(0.18, (t) => 190 - 480 * t, hit(0.01, 0.05), [1, 0.3]), 0.5],
        ),
        0.45,
      ),
    ),
  slam: () =>
    seeds(2, (k) =>
      done(
        mix(
          [thump(54, 0.11, k + 14), 1.4],
          [squelch(0.3, 170, 1000, 81 + k, 1.4), 0.6],
          [
            ring(0.5, [
              [172, 0.6, 0.3],
              [431, 0.3, 0.16],
              [810, 0.16, 0.09],
            ]),
            0.6,
          ],
        ),
        0.95,
        0.3,
      ),
    ),
  stick: () =>
    seeds(3, (k) =>
      done(
        mix(
          [hiss(0.09, (t) => 1900 * Math.exp(-t / 0.03) + 400, hit(0.001, 0.018), 0.9, 1, k + 90), 1],
          [thump(120 + 10 * k, 0.03), 0.9],
          [squelch(0.12, 330, 1500, 91 + k, 0.7), 0.4],
        ),
        0.6,
      ),
    ),
  tear: () =>
    seeds(2, (k) => {
      const r = dice(100 + k),
        p: [Snd, number?, number?][] = [[squelch(0.13, 420, 2600, 101 + k, 1.2), 0.8]];
      for (let i = 0; i < 12; i++)
        p.push([ring(0.02, [[700 + 1500 * r(), 1, 0.01]]), 0.3 + 0.3 * r(), 0.13 * (i / 12) ** 0.6]);
      p.push([bubble(330, 1.7, 0.028), 1.2, 0.12]);
      return done(mix(...p), 0.55);
    }),
  fling: () =>
    seeds(2, (k) =>
      done(
        hiss(
          0.2,
          (t) => 500 + 2600 * Math.sin(Math.min(1, t / 0.18) * Math.PI),
          (t) => Math.sin(Math.min(1, t / 0.2) * Math.PI) ** 1.5,
          1.6,
          1,
          110 + k,
        ),
        0.25,
      ),
    ),
  call: () => [
    done(
      mix(
        [
          tone(
            0.5,
            (t) =>
              t < 0.17
                ? 1450 + 3900 * t
                : t < 0.21
                  ? 1500
                  : 1500 + 1000 * Math.sin(Math.min(1, (t - 0.21) / 0.26) * Math.PI * 0.62),
            (t) => (t > 0.16 && t < 0.21 ? 0.15 : 1) * Math.min(1, t / 0.012) * Math.min(1, (0.5 - t) / 0.06),
            [1, 0.05],
          ),
        ],
        [
          hiss(
            0.5,
            () => 2300,
            () => 0.4,
            2.5,
            1,
            120,
          ),
          0.16,
        ],
      ),
      0.4,
    ),
  ],
  gulp: () =>
    seeds(3, (k) =>
      done(
        mix(
          [bubble(300 + 35 * k, -0.5, 0.03), 1],
          [bubble(150 + 14 * k, 1.5, 0.045), 1.3, 0.075],
          [squelch(0.1, 300, 1100, 131 + k, 0.8), 0.35],
        ),
        0.62,
      ),
    ),
  ouch: () =>
    seeds(2, (k) =>
      done(
        mix(
          [hiss(0.08, () => 1300, hit(0.001, 0.02), 1, 1, 140 + k), 0.8],
          [
            voice(
              V * 1.3,
              [
                [0, 6, 0.9, 1],
                [0.1, 9, 1, 1],
                [0.3, -3, 0.3, 0],
              ],
              141 + k,
            ),
            0.9,
          ],
        ),
        0.65,
      ),
    ),
  crumble: () =>
    seeds(2, (k) => {
      const r = dice(150 + k),
        p: [Snd, number?, number?][] = [[hiss(0.7, (t) => 520 - 420 * t, hit(0.01, 0.16), 0.8, 0, 151 + k), 2.2]];
      for (let i = 0; i < 46; i++) {
        const f = 500 + 2600 * r() ** 1.6;
        p.push([
          ring(0.05, [
            [f, 1, 0.03],
            [f * 1.63, 0.5, 0.018],
          ]),
          0.18 + 0.5 * r(),
          0.75 * r() ** 1.7,
        ]);
      }
      return done(mix(...p), 0.7);
    }),
  crack: () =>
    seeds(3, (k) => {
      const r = dice(160 + k),
        p: [Snd, number?, number?][] = [];
      for (let i = 0; i < 5; i++) p.push([ring(0.05, [[900 + 1800 * r(), 1, 0.025]]), 0.4 + 0.6 * r(), 0.09 * r()]);
      return done(mix(...p), 0.3);
    }),
  splash: () =>
    seeds(2, (k) => {
      const r = dice(170 + k),
        p: [Snd, number?, number?][] = [
          [hiss(0.5, (t) => 1500 - 1500 * t, hit(0.006, 0.09), 0.7, 1, 171 + k), 1.3],
          [thump(88, 0.06), 0.9],
        ];
      for (let i = 0; i < 14; i++)
        p.push([bubble(420 + 900 * r(), 0.7 + r(), 0.012 + 0.02 * r()), 0.3, 0.06 + 0.5 * r()]);
      return done(mix(...p), 0.6);
    }),
  drip: () =>
    seeds(4, (k) =>
      done(mix([bubble(720 + 190 * k, 1.3, 0.022), 1], [bubble(1250 + 150 * k, 0.5, 0.012), 0.4, 0.05]), 0.35),
    ),
  boing: () =>
    seeds(2, (k) =>
      done(
        mix(
          [
            tone(
              0.55,
              (t) => (170 + 18 * k) * (1 + 0.9 * Math.min(1, t / 0.1) + 0.24 * Math.sin(t * 58) * Math.exp(-t / 0.18)),
              hit(0.004, 0.13),
              [1, 0.4, 0.2, 0.1],
            ),
          ],
          [hiss(0.14, () => 700, hit(0.004, 0.03), 0.8, 1, 180 + k), 0.7],
        ),
        0.65,
      ),
    ),
  plate: () => [
    done(
      mix(
        [
          ring(0.6, [
            [196, 1, 0.42],
            [534, 0.5, 0.25],
            [1010, 0.3, 0.12],
            [1660, 0.14, 0.07],
          ]),
        ],
        [thump(80, 0.05), 0.8],
      ),
      0.7,
    ),
  ],
  unplate: () => [
    done(
      mix(
        [
          ring(0.5, [
            [262, 1, 0.3],
            [716, 0.4, 0.18],
            [1350, 0.2, 0.1],
          ]),
        ],
        [bubble(170, 1.3, 0.03), 0.6],
      ),
      0.45,
    ),
  ],
  knock: () =>
    seeds(3, (k) =>
      done(
        mix(
          [
            ring(0.16, [
              [410 + 30 * k, 1, 0.08],
              [985, 0.6, 0.05],
              [1720, 0.3, 0.03],
            ]),
          ],
          [hiss(0.02, () => 1500, hit(0.001, 0.004), 1, 1, 190 + k), 0.5],
        ),
        0.5,
      ),
    ),
  hole: () => [
    done(
      mix(
        [
          hiss(
            0.9,
            (t) => 260 + 700 * Math.sin(Math.min(1, t / 0.8) * Math.PI),
            (t) => Math.sin(Math.min(1, t / 0.9) * Math.PI) ** 1.5,
            3,
            1,
            200,
          ),
          1,
        ],
        [squelch(0.3, 240, 900, 201), 0.4],
      ),
      0.5,
    ),
  ],
  wire: () => [
    done(
      mix(
        [
          ring(0.8, [
            [620, 0.5, 0.6],
            [1242, 0.6, 0.5],
            [1866, 0.4, 0.35],
            [2494, 0.3, 0.2],
          ]),
        ],
        [hiss(0.1, () => 3800, hit(0.002, 0.02), 1, 1, 210), 0.5],
      ),
      0.45,
    ),
  ],
  slump: () => [done(mix([squelch(0.8, 130, 700, 220, 2.5), 1], [thump(58, 0.12), 0.9, 0.35]), 0.6)],
  /** Three eyes, three notes: the first three of the waltz. */
  pop: () =>
    seeds(3, (k) =>
      done(
        mix(
          [bubble(294 * 2 ** ([0, 5, 9][k] / 12), 1, 0.05), 1],
          [hiss(0.015, () => 2500, hit(0.0005, 0.003), 1, 1, 230 + k), 0.6],
        ),
        0.7,
      ),
    ),
  press: () => [
    done(
      mix(
        [squelch(0.5, 180, 760, 240, 1.6), 1],
        [
          tone(
            0.6,
            (t) => 128 - 60 * t,
            (t) => Math.sin(Math.min(1, t / 0.6) * Math.PI),
            [1, 0.3],
          ),
          0.5,
        ],
      ),
      0.5,
    ),
  ],
  scratch: () =>
    seeds(3, (k) => {
      const r = dice(250 + k),
        w: [number, number][] = [];
      for (let t = 0; t < 0.24; t += 0.012) w.push([t, r()]);
      return done(
        hiss(
          0.24,
          () => 2900 + 300 * k,
          (t) => line(...w)(t) * Math.min(1, t / 0.01) * Math.min(1, (0.24 - t) / 0.05),
          2.2,
          1,
          251 + k,
        ),
        0.16,
      );
    }),
  creak: () =>
    seeds(3, (k) => {
      const o = snd(0.55),
        r = dice(260 + k);
      let p = 0;
      for (let i = 0; i < o.length; i++) {
        p += (34 + 30 * Math.sin((i / o.length) * Math.PI) + 8 * k) / SR;
        if (p > 1) {
          p -= 1;
          o[i] = 0.6 + 0.4 * r();
        }
      }
      return done(mix([filt(o, 520 + 60 * k, 7, 1), 1], [filt(o, 1240, 9, 1), 0.7], [filt(o, 2300, 8, 1), 0.3]), 0.5);
    }),
  slideUp: () => [
    done(
      tone(
        0.42,
        (t) => 520 * 2 ** ((t / 0.42) ** 1.4),
        (t) => Math.min(1, t / 0.02) * Math.min(1, (0.42 - t) / 0.05),
        [1, 0.12, 0.05],
      ),
      0.4,
    ),
  ],
  slideDown: () => [
    done(
      tone(
        0.5,
        (t) => 980 * 2 ** (-1.3 * (t / 0.5) ** 0.8),
        (t) => Math.min(1, t / 0.02) * Math.min(1, (0.5 - t) / 0.06),
        [1, 0.12, 0.05],
      ),
      0.4,
    ),
  ],
  paper: () =>
    seeds(3, (k) => {
      const r = dice(270 + k),
        w: [number, number][] = [];
      for (let t = 0; t < 0.3; t += 0.018) w.push([t, r() ** 2]);
      return done(
        mix(
          [
            hiss(
              0.3,
              () => 1700 + 500 * k,
              (t) => line(...w)(t),
              0.8,
              1,
              271 + k,
            ),
            1,
          ],
          [
            tone(
              0.3,
              (t) => 1180 + 260 * k + 420 * t,
              (t) => line(...w)(t) * 0.5,
              [1],
            ),
            0.5,
          ],
        ),
        0.3,
      );
    }),
  /** Over the lip: a long slow stretch, and it lets go. */
  pour: () => [
    done(
      mix(
        [squelch(0.62, 150, 800, 285, 2.2), 1],
        [
          tone(
            0.62,
            (t) => 210 - 150 * t,
            (t) => Math.sin(Math.min(1, t / 0.62) * Math.PI),
            [1, 0.3],
          ),
          0.5,
        ],
        [bubble(240, 2.4, 0.04), 1.1, 0.56],
      ),
      0.55,
    ),
  ],
  /** A twine running fast through two clay hands. */
  zip: () => [
    done(
      mix(
        [
          tone(
            0.95,
            (t) => 150 + 620 * (t / 0.95) ** 1.5,
            (t) => Math.min(1, t / 0.03) * clamp01((0.95 - t) / 0.08) * (0.7 + 0.3 * Math.sin(t * 180)),
            [1, 0.6, 0.45, 0.3, 0.2],
          ),
          0.3,
        ],
        [
          hiss(
            0.95,
            (t) => 900 + 2600 * t,
            (t) => Math.min(1, t / 0.05) * clamp01((0.95 - t) / 0.1),
            2.4,
            1,
            280,
          ),
          0.9,
        ],
        [squelch(0.2, 300, 1400, 281, 1), 0.6],
      ),
      0.42,
    ),
  ],
  /** A small china pebble: struck, falls, hops, rolls away. */
  tink: () =>
    seeds(2, (k) => {
      const f = hz(100 + 2 * k),
        p: [Snd, number?, number?][] = [
          [
            ring(0.9, [
              [f, 1, 0.7],
              [f * 2.7, 0.5, 0.35],
              [f * 4.3, 0.2, 0.18],
            ]),
            1,
          ],
        ];
      for (let i = 0, s = 0.24, d = 0.18; i < 8; i++, s += d, d *= 0.77)
        p.push([
          ring(0.12, [
            [f * (i % 2 ? 0.84 : 0.8), 1, 0.09],
            [f * 2.2, 0.5, 0.05],
          ]),
          0.5 * 0.82 ** i,
          s,
        ]);
      return done(mix(...p), 0.4);
    }),
  // the lump himself
  ask: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, 0, 0.3, 0],
          [0.04, 1, 0.5, 1],
          [0.16, 2, 0.6, 1],
          [0.34, 8 + k, 0.8, 0.8],
          [0.42, 9 + k, 0.5, 0],
        ],
        301 + k,
      ),
    ),
  oh: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, 5, 0.5, 0],
          [0.04, 6, 0.55, 1],
          [0.24, 1 - k, 0.4, 0.8],
          [0.4, -2, 0.2, 0],
        ],
        311 + k,
      ),
    ),
  yay: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, 3, 0.3, 0],
          [0.05, 5, 0.9, 1],
          [0.13, 9, 1, 1],
          [0.2, 7, 0.4, 0.15],
          [0.26, 11 + k, 1, 1],
          [0.5, 9, 0.7, 0],
        ],
        321 + k,
      ),
    ),
  sad: () => [
    voice(
      V,
      [
        [0, 2, 0.4, 0],
        [0.12, 3, 0.45, 0.8],
        [0.5, -1, 0.3, 0.7],
        [0.95, -6, 0.15, 0],
      ],
      331,
      0.3,
    ),
  ],
  /** Out of clay: the air goes out of him. */
  oof: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, 3 - k, 0.35, 0],
          [0.03, 2 - k, 0.5, 1],
          [0.13, -2, 0.25, 0.75],
          [0.2, -3, 0.08, 0.12],
          [0.3, -2, 0.3, 0.55],
          [0.62, -8 - k, 0.12, 0.35],
          [0.8, -10, 0, 0],
        ],
        371 + k,
        0.25,
      ),
    ),
  eep: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, 9, 0.2, 0],
          [0.02, 12, 0.3, 1],
          [0.12, 17 + k, 0.4, 0.9],
          [0.17, 18, 0.2, 0],
        ],
        341 + k,
      ),
    ),
  hmm: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, -2, 0, 0],
          [0.06, -1, 0.02, 0.8],
          [0.3, 1 + k, 0.02, 0.8],
          [0.45, -3, 0, 0],
        ],
        351 + k,
      ),
    ),
  effort: () =>
    seeds(2, (k) =>
      voice(
        V,
        [
          [0, -4, 0.1, 0],
          [0.06, -3, 0.15, 1],
          [0.5, 3 + k, 0.35, 1],
          [0.6, 1, 0.1, 0],
        ],
        361 + k,
        0.6,
      ),
    ),
  wow: () => [
    voice(
      V,
      [
        [0, 0, 0.1, 0],
        [0.08, 2, 0.2, 0.9],
        [0.32, 9, 1, 1],
        [0.75, 3, 0.4, 0.6],
        [0.95, 0, 0.1, 0],
      ],
      371,
    ),
  ],
};
// ---- things that go on and on
export const LOOPS: Record<string, () => Snd> = {
  /** The cutting wire: taut steel drawn to and fro through clay. It sings before it bites. */
  saw: () =>
    loop(
      done(
        mix(
          [
            hiss(
              2.4,
              (t) => 4300 + 900 * Math.sin(t * 5.2),
              (t) => 0.6 + 0.4 * Math.sin(t * 67),
              2.2,
              1,
              435,
            ),
            0.9,
          ],
          [
            tone(
              2.4,
              (t) => hz(86) * (1 + 0.004 * Math.sin(t * 31)),
              (t) => 0.6 + 0.4 * Math.sin(t * 11),
              [1, 0.5, 0.35, 0.2],
            ),
            0.16,
          ],
          [
            hiss(
              2.4,
              () => 900,
              (t) => 0.5 + 0.5 * Math.sin(t * 29),
              3,
              1,
              436,
            ),
            0.4,
          ],
        ),
        0.4,
      ),
      0.3,
    ),
  wheel: () => {
    const r = dice(400),
      p: [Snd, number?, number?][] = [
        [
          hiss(
            4.4,
            () => 130,
            () => 1,
            0.8,
            0,
            401,
          ),
          2.2,
        ],
        [
          tone(
            4.4,
            () => 41,
            (t) => 0.8 + 0.2 * Math.sin(t * 9),
            [1, 0.4, 0.2],
          ),
          0.18,
        ],
      ];
    for (let i = 0; i < 6; i++)
      p.push([
        filt(
          ring(0.2, [
            [240 + 200 * r(), 1, 0.12],
            [610 + 90 * r(), 0.5, 0.08],
          ]),
          900,
        ),
        0.12,
        4 * r(),
      ]);
    return loop(done(mix(...p), 0.6));
  },
  rain: () => {
    const r = dice(410),
      p: [Snd, number?, number?][] = [
        [
          hiss(
            7.4,
            () => 2600,
            () => 1,
            0.5,
            1,
            411,
          ),
          0.5,
        ],
        [
          hiss(
            7.4,
            () => 420,
            () => 1,
            0.6,
            0,
            412,
          ),
          0.35,
        ],
      ];
    for (let i = 0; i < 120; i++)
      p.push([ring(0.03, [[1700 + 3300 * r(), 1, 0.012]]), 0.05 + 0.16 * r() ** 3, 7.3 * r()]);
    return loop(done(mix(...p), 0.4));
  },
  rub: () =>
    loop(
      done(
        mix(
          [
            hiss(
              2.4,
              (t) => 640 + 120 * Math.sin(t * 13),
              (t) => 0.7 + 0.3 * Math.sin(t * 41),
              7,
              1,
              420,
            ),
            1.6,
          ],
          [
            tone(
              2.4,
              (t) => 318 * (1 + 0.01 * Math.sin(t * 31)),
              (t) => 0.6 + 0.4 * Math.sin(t * 23),
              [1, 0.4, 0.25],
            ),
            0.35,
          ],
          [squelch(2.4, 200, 900, 421, 5), 0.3],
        ),
        0.5,
      ),
      0.3,
    ),
  /** Glaze on the move: thin ice under a cold lamp, and one bowed glass that cannot decide. */
  frost: () => {
    const r = dice(425),
      p: [Snd, number?, number?][] = [
        [
          tone(
            5,
            (t) => hz(91) * (1 + 0.003 * Math.sin(t * 2.5)),
            (t) => 0.55 + 0.45 * Math.sin(t * 1.9 + 1),
            [1, 0.1],
          ),
          0.1,
        ],
        [
          tone(
            5,
            (t) => hz(92) * (1 + 0.002 * Math.sin(t * 3.1)),
            (t) => 0.5 - 0.5 * Math.sin(t * 2.5),
            [1],
          ),
          0.07,
        ],
      ];
    for (let i = 0; i < 90; i++) {
      const f = 2100 + 5200 * r() ** 1.4,
        n = r() < 0.22 ? 4 : 1,
        at = 4.8 * r();
      for (let j = 0; j < n; j++)
        p.push([
          ring(0.05, [
            [f * (1 + 0.07 * j), 1, 0.016 + 0.02 * r()],
            [f * 1.63, 0.4, 0.01],
          ]),
          0.1 + 0.4 * r() ** 2,
          at + j * 0.021,
        ]);
    }
    return loop(done(mix(...p), 0.45));
  },
  slip: () => {
    const r = dice(430),
      p: [Snd, number?, number?][] = [
        [
          hiss(
            3.4,
            () => 380,
            () => 1,
            0.9,
            0,
            431,
          ),
          0.8,
        ],
      ];
    for (let i = 0; i < 60; i++) p.push([bubble(180 + 420 * r(), 0.6 + r(), 0.014 + 0.03 * r()), 0.3 * r(), 3.2 * r()]);
    return loop(done(mix(...p), 0.4));
  },
  snore: () =>
    done(
      mix([
        hiss(
          7,
          (t) => (t < 2.2 ? 240 + 90 * t : 330),
          (t) =>
            t < 2.2
              ? Math.sin((t / 2.2) * Math.PI) ** 1.3 * (0.6 + 0.4 * Math.sin(t * 150))
              : t > 2.9 && t < 5
                ? 0.6 * Math.sin(((t - 2.9) / 2.1) * Math.PI)
                : 0,
          2.4,
          1,
          440,
        ),
        1,
      ]),
      0.4,
    ),
  radio: () => {
    const r = dice(450),
      p: [Snd, number?, number?][] = [
        [
          hiss(
            5.4,
            () => 3400,
            () => 1,
            0.4,
            1,
            451,
          ),
          0.12,
        ],
      ];
    for (let i = 0; i < 40; i++) p.push([ring(0.01, [[1500 + 2500 * r(), 1, 0.004]]), 0.2 * r() ** 2, 5.3 * r()]);
    return loop(done(mix(...p), 0.16));
  },
};
