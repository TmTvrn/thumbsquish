/** The noises: his steps, his clay, the things around him, and his voice. */
import {
  SR,
  bubble,
  dice,
  done,
  filt,
  hiss,
  hit,
  hz,
  line,
  mix,
  ring,
  snd,
  squelch,
  tone,
  type Part,
  type Snd,
} from './dsp';

/** `n` versions of one sound. */
const takes = (n: number, f: (k: number) => Snd) => Array.from({ length: n }, (_, k) => f(k));
/** Something heavy put down. `dec`: how long it dies away, in seconds. */
const thump = (f: number, dec: number, seed = 1): Snd =>
  mix(
    [tone(dec * 6, (t) => f * (1 + 1.3 * Math.exp(-t / 0.014)), hit(0.002, dec), [1, 0.12])],
    [hiss(0.08, () => f * 5, hit(0.001, 0.014), 0.8, 0, seed), 0.6],
  );
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** How a voice goes: [seconds, semitones above its pitch, mouth open 0..1, loudness]. */
type Syllable = [sec: number, pitch: number, open: number, loud: number];
/** A mouthful of clay trying to talk: a buzz through two moving mouth shapes. */
function voice(base: number, says: Syllable[], seed = 1, rough = 0.12): Snd {
  const sec = says[says.length - 1][0],
    pitch = line(...says.map((s) => [s[0], s[1]] as [number, number])),
    open = line(...says.map((s) => [s[0], s[2]] as [number, number])),
    loud = line(...says.map((s) => [s[0], s[3]] as [number, number])),
    r = dice(seed),
    buzz = snd(sec);
  let phase = 0,
    jitter = 0;
  for (let i = 0; i < buzz.length; i++) {
    const t = i / SR;
    if (i % 300 === 0) jitter = (r() - 0.5) * rough;
    phase += (base * 2 ** (pitch(t) / 12) * (1 + jitter * 0.12 + 0.012 * Math.sin(t * 34))) / SR;
    const c = phase % 1;
    buzz[i] = (c < 0.42 ? Math.sin((Math.PI * c) / 0.42) ** 2 - 0.3 : -0.3) * loud(t) + (r() - 0.5) * 0.07 * loud(t);
  }
  const throat = filt(buzz, (t) => 330 + 560 * open(t), 6, 1),
    mouth = filt(buzz, (t) => 820 + 900 * open(t), 7, 1),
    teeth = filt(buzz, 2500, 4, 1),
    chest = filt(buzz, 380, 0.7, 0);
  return done(mix([throat, 1], [mouth, 0.55], [teeth, 0.12], [chest, 0.35]), 0.7);
}
/** His own pitch: middle C. */
const HIS_PITCH = 262;

/** Every noise by name, most in a few takes so that nothing repeats itself exactly. */
export const NOISES: Record<string, () => Snd[]> = {
  hop: () =>
    takes(3, (k) =>
      done(mix([bubble(250 + 30 * k, 1.1, 0.03), 1], [squelch(0.07, 500, 1900, 11 + k, 0.4), 0.35]), 0.5),
    ),
  spring: () =>
    takes(2, (k) =>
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
    takes(4, (k) =>
      done(mix([thump(150 + 14 * k, 0.018, k + 1), 0.8], [squelch(0.045, 500, 1500, 31 + k, 0.3), 0.35]), 0.32),
    ),
  land: () =>
    takes(3, (k) =>
      done(mix([thump(98 + 8 * k, 0.045, k + 4), 1], [squelch(0.12, 280, 1300, 41 + k, 0.8), 0.6]), 0.62),
    ),
  splat: () =>
    takes(2, (k) =>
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
    takes(2, (k) => done(mix([squelch(0.34, 260, 2100, 61 + k, 1.6), 1], [bubble(210, 2.6, 0.045), 1.1, 0.33]), 0.5)),
  squash: () =>
    takes(3, (k) =>
      done(
        mix(
          [squelch(0.17, 210, 950, 71 + k, 1.2), 1],
          [tone(0.18, (t) => 190 - 480 * t, hit(0.01, 0.05), [1, 0.3]), 0.5],
        ),
        0.45,
      ),
    ),
  slam: () =>
    takes(2, (k) =>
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
    takes(3, (k) =>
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
    takes(2, (k) => {
      const r = dice(100 + k),
        p: Part[] = [[squelch(0.13, 420, 2600, 101 + k, 1.2), 0.8]];
      for (let i = 0; i < 12; i++)
        p.push([ring(0.02, [[700 + 1500 * r(), 1, 0.01]]), 0.3 + 0.3 * r(), 0.13 * (i / 12) ** 0.6]);
      p.push([bubble(330, 1.7, 0.028), 1.2, 0.12]);
      return done(mix(...p), 0.55);
    }),
  fling: () =>
    takes(2, (k) =>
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
    takes(3, (k) =>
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
    takes(2, (k) =>
      done(
        mix(
          [hiss(0.08, () => 1300, hit(0.001, 0.02), 1, 1, 140 + k), 0.8],
          [
            voice(
              HIS_PITCH * 1.3,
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
    takes(2, (k) => {
      const r = dice(150 + k),
        p: Part[] = [[hiss(0.7, (t) => 520 - 420 * t, hit(0.01, 0.16), 0.8, 0, 151 + k), 2.2]];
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
    takes(3, (k) => {
      const r = dice(160 + k),
        p: Part[] = [];
      for (let i = 0; i < 5; i++) p.push([ring(0.05, [[900 + 1800 * r(), 1, 0.025]]), 0.4 + 0.6 * r(), 0.09 * r()]);
      return done(mix(...p), 0.3);
    }),
  splash: () =>
    takes(2, (k) => {
      const r = dice(170 + k),
        p: Part[] = [
          [hiss(0.5, (t) => 1500 - 1500 * t, hit(0.006, 0.09), 0.7, 1, 171 + k), 1.3],
          [thump(88, 0.06), 0.9],
        ];
      for (let i = 0; i < 14; i++)
        p.push([bubble(420 + 900 * r(), 0.7 + r(), 0.012 + 0.02 * r()), 0.3, 0.06 + 0.5 * r()]);
      return done(mix(...p), 0.6);
    }),
  drip: () =>
    takes(4, (k) =>
      done(mix([bubble(720 + 190 * k, 1.3, 0.022), 1], [bubble(1250 + 150 * k, 0.5, 0.012), 0.4, 0.05]), 0.35),
    ),
  boing: () =>
    takes(2, (k) =>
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
    takes(3, (k) =>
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
    takes(3, (k) =>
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
    takes(3, (k) => {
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
    takes(3, (k) => {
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
    takes(3, (k) => {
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
    takes(2, (k) => {
      const f = hz(100 + 2 * k),
        p: Part[] = [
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
  // what he says
  ask: () =>
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
      HIS_PITCH,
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
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
    takes(2, (k) =>
      voice(
        HIS_PITCH,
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
      HIS_PITCH,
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
  /** Small wet clay grab on a ledge lip: short, light, a little suction. */
  lip: () =>
    takes(3, (k) =>
      done(
        mix(
          [bubble(420 + 40 * k, 1.4, 0.028), 0.9],
          [squelch(0.11, 520, 1850, 501 + k, 0.7), 0.55, 0.015],
          [thump(190 + 15 * k, 0.016, 511 + k), 0.45],
        ),
        0.52,
      ),
    ),
  /** Clay plumping back after a break: short, bright, wet swell. */
  regrow: () =>
    takes(2, (k) =>
      done(
        mix(
          [
            tone(
              0.26,
              (t) => (230 + 25 * k) * (1 + 1.15 * Math.min(1, t / 0.18)),
              (t) => Math.sin(Math.min(1, t / 0.24) * Math.PI) ** 1.1,
              [1, 0.3, 0.12],
            ),
            0.75,
          ],
          [bubble(520 + 45 * k, 1.2, 0.035), 0.75, 0.12],
          [squelch(0.14, 480, 1750, 521 + k, 0.6), 0.45, 0.03],
        ),
        0.55,
      ),
    ),
  /** Small clay bit lightly clinking glazed or hard rock: short, high, delicate, faintly wet. */
  clink: () =>
    takes(3, (k) =>
      done(
        mix(
          [
            ring(0.13, [
              [1680 + 180 * k, 0.85, 0.042],
              [2740 + 210 * k, 0.45, 0.025],
            ]),
            0.7,
          ],
          [squelch(0.05, 900, 2200, 531 + k, 0.3), 0.25],
        ),
        0.46,
      ),
    ),
  /** Wet clay bladder swelling and launching him: low-mid rubbery thwump + wet burst. */
  bladder: () =>
    takes(2, (k) =>
      done(
        mix(
          [
            tone(
              0.42,
              (t) => (92 + 8 * k) * (1 + 1.55 * Math.min(1, t / 0.16) * Math.exp(-t / 0.28)),
              (t) => Math.min(1, t / 0.012) * Math.exp(-t / 0.15),
              [1, 0.45, 0.18, 0.08],
            ),
            0.95,
          ],
          [thump(68 + 5 * k, 0.075, 541 + k), 0.85],
          [squelch(0.28, 220, 1280, 545 + k, 1.8), 0.75, 0.02],
        ),
        0.72,
      ),
    ),
  /** Heavy stone plug or boulder grinding slowly over clay: low, slow, gritty-wet. */
  stoneDrag: () =>
    takes(2, (k) =>
      done(
        mix(
          [
            tone(
              0.65,
              (t) => (66 + 6 * k) * (1 + 0.06 * Math.sin(t * 27)),
              (t) => Math.sin(Math.min(1, t / 0.65) * Math.PI) ** 0.9,
              [1, 0.5, 0.25, 0.12],
            ),
            0.65,
          ],
          [
            hiss(
              0.62,
              (t) => 220 + 140 * Math.sin(t * 11 + k),
              (t) => Math.sin(Math.min(1, t / 0.62) * Math.PI) * (0.75 + 0.25 * Math.sin(t * 38)),
              1.6,
              1,
              551 + k,
            ),
            0.95,
          ],
          [squelch(0.42, 160, 680, 555 + k, 1.3), 0.45, 0.08],
        ),
        0.64,
      ),
    ),
  /** Massive hanging stone slamming into clay: deep sub-thud + dense crunch + wet splat. */
  stoneDrop: () =>
    takes(2, (k) =>
      done(
        mix(
          [thump(48 + 3 * k, 0.14, 561 + k), 1.25],
          [hiss(0.26, (t) => 1100 * Math.exp(-t / 0.06) + 140, hit(0.002, 0.08), 0.9, 0, 565 + k), 1.0],
          [squelch(0.36, 150, 960, 569 + k, 1.9), 0.65, 0.03],
        ),
        0.82,
        0.2,
      ),
    ),
  /** Braided rope running over a dry wooden pulley wheel: woody mid-low resonance + taut fiber ticks. */
  ropeRun: () =>
    takes(3, (k) => {
      const r = dice(571 + k),
        p: Part[] = [
          [
            hiss(
              0.44,
              (t) => 380 + 120 * Math.sin(t * 16 + k),
              (t) => Math.sin(Math.min(1, t / 0.44) * Math.PI) * (0.65 + 0.35 * Math.sin(t * 48)),
              2.6,
              1,
              575 + k,
            ),
            0.8,
          ],
          [squelch(0.22, 240, 780, 579 + k, 0.6), 0.3, 0.06],
        ];
      for (let i = 0; i < 6; i++)
        p.push([
          ring(0.06, [
            [270 + 70 * r() + 20 * k, 0.7, 0.028],
            [620 + 90 * r(), 0.35, 0.018],
          ]),
          0.35 + 0.2 * r(),
          0.03 + i * 0.065 + 0.01 * r(),
        ]);
      return done(mix(...p), 0.56);
    }),
  /** Tiny clay friend greeting: short, high, cheerful wet clay chirp. */
  friendChirp: () =>
    takes(3, (k) =>
      done(
        mix(
          [bubble(520 + 55 * k, 1.35, 0.045), 0.9],
          [bubble(740 + 65 * k, 1.25, 0.055), 0.85, 0.08],
          [squelch(0.09, 680, 2100, 585 + k, 0.5), 0.32, 0.02],
        ),
        0.54,
      ),
    ),
  /** Sleeping giant's slow, deep clay-cavern breath and pore updraft. */
  giantBreath: () =>
    takes(2, (k) =>
      done(
        mix(
          [
            hiss(
              1.6,
              (t) => 135 + 95 * Math.sin(Math.min(1, t / 1.6) * Math.PI) + 12 * k,
              (t) => Math.sin(Math.min(1, t / 1.6) * Math.PI) ** 1.4,
              1.9,
              1,
              591 + k,
            ),
            1.1,
          ],
          [
            tone(
              1.6,
              (t) => 68 + 10 * Math.sin(Math.min(1, t / 1.6) * Math.PI) + 4 * k,
              (t) => Math.sin(Math.min(1, t / 1.6) * Math.PI) ** 1.6,
              [1, 0.35, 0.12],
            ),
            0.35,
          ],
          [squelch(0.6, 120, 420, 595 + k, 0.8), 0.25, 0.3],
        ),
        0.52,
      ),
    ),
  /** Single water droplet falling from a wet clay ceiling into a damp pool. */
  caveDrip: () =>
    takes(3, (k) =>
      done(
        mix(
          [bubble(920 + 160 * k, 1.55, 0.026), 0.95],
          [
            ring(0.14, [
              [1480 + 220 * k, 0.4, 0.045],
              [2350 + 180 * k, 0.22, 0.024],
            ]),
            0.45,
            0.012,
          ],
          [squelch(0.05, 800, 2400, 601 + k, 0.35), 0.22, 0.01],
        ),
        0.48,
      ),
    ),
};
