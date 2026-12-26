/** Sounds that go on and on. */
import { bubble, dice, done, filt, hiss, hz, loop, mix, ring, squelch, tone, type Part, type Snd } from './dsp';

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
      p: Part[] = [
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
      p: Part[] = [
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
      p: Part[] = [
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
      p: Part[] = [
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
  /** Goes round once: a breath in, a breath out, a wait. */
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
      p: Part[] = [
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
  /** Open terracotta canyon breeze through clay hollows (canyon & rope). */
  canyonWind: () =>
    loop(
      done(
        mix(
          [
            hiss(
              4.4,
              (t) => 420 + 110 * Math.sin((t / 4.4) * Math.PI * 2),
              (t) => 0.72 + 0.28 * Math.sin((t / 4.4) * Math.PI * 2 + 0.6),
              1.8,
              1,
              461,
            ),
            0.75,
          ],
          [
            hiss(
              4.4,
              (t) => 170 + 30 * Math.sin((t / 4.4) * Math.PI * 2),
              () => 1,
              0.8,
              0,
              462,
            ),
            0.55,
          ],
        ),
        0.34,
      ),
      0.4,
    ),
  /** Warm evening dust haze and distant low earth murmur (feet & chase). */
  dustHaze: () =>
    loop(
      done(
        mix(
          [
            hiss(
              4.4,
              (t) => 125 + 25 * Math.sin((t / 4.4) * Math.PI * 2),
              (t) => 0.75 + 0.25 * Math.sin((t / 4.4) * Math.PI * 4),
              1.1,
              0,
              471,
            ),
            0.95,
          ],
          [
            hiss(
              4.4,
              (t) => 980 + 180 * Math.sin((t / 4.4) * Math.PI * 2 + 1.2),
              () => 1,
              1.4,
              1,
              472,
            ),
            0.22,
          ],
        ),
        0.32,
      ),
      0.4,
    ),
  /** Very quiet damp subterranean air draft under the cave's slow piece and echo. */
  caveAir: () =>
    loop(
      done(
        mix(
          [
            hiss(
              4.4,
              (t) => 210 + 40 * Math.sin((t / 4.4) * Math.PI * 2),
              (t) => 0.8 + 0.2 * Math.sin((t / 4.4) * Math.PI * 2),
              2.2,
              1,
              481,
            ),
            0.7,
          ],
          [
            tone(
              4.4,
              () => 92,
              (t) => 0.65 + 0.35 * Math.sin((t / 4.4) * Math.PI * 2),
              [1, 0.2],
            ),
            0.14,
          ],
        ),
        0.26,
      ),
      0.4,
    ),
  /** Slow, deep sleeping-giant chest resonance (climb & crown, ~5.2s breath cycle). */
  giantSleep: () =>
    loop(
      done(
        mix(
          [
            hiss(
              5.6,
              (t) => 145 + 65 * Math.sin((t / 5.6) * Math.PI * 2),
              (t) => 0.45 + 0.55 * Math.max(0, Math.sin((t / 5.6) * Math.PI * 2)),
              1.7,
              1,
              491,
            ),
            0.85,
          ],
          [
            tone(
              5.6,
              (t) => 56 + 6 * Math.sin((t / 5.6) * Math.PI * 2),
              (t) => 0.6 + 0.4 * Math.sin((t / 5.6) * Math.PI * 2),
              [1, 0.35, 0.1],
            ),
            0.32,
          ],
        ),
        0.34,
      ),
      0.4,
    ),
  /** Warm wax that never quite stands still: thick slow bubbles under a low draught. */
  waxAir: () => {
    const r = dice(611),
      p: Part[] = [
        [hiss(6.2, (t) => 190 + 50 * Math.sin((t / 6.2) * Math.PI * 2), () => 1, 1.1, 0, 611), 0.8], // prettier-ignore
        [hiss(6.2, (t) => 640 + 90 * Math.sin((t / 6.2) * Math.PI * 4), (t) => 0.5 + 0.5 * Math.sin((t / 6.2) * Math.PI * 2), 2.4, 1, 612), 0.18], // prettier-ignore
      ];
    for (let n = 0; n < 11; n++) p.push([bubble(150 + 190 * r(), 1.5 + 0.5 * r(), 0.07 + 0.05 * r()), 0.24 + 0.2 * r(), 0.3 + 5.2 * r()]); // prettier-ignore
    return loop(done(mix(...p), 0.3), 0.5);
  },
  /** Copper leaves hanging close together, that the air only just makes touch. */
  copperAir: () => {
    const r = dice(621),
      p: Part[] = [
        [
          hiss(
            6.6,
            (t) => 300 + 60 * Math.sin((t / 6.6) * Math.PI * 2),
            () => 1,
            1.4,
            0,
            621,
          ),
          0.7,
        ],
      ];
    for (let n = 0; n < 9; n++) {
      const f = [392, 440, 587, 659, 784][n % 5] * (n % 2 ? 2 : 1);
      p.push([ring(1.5, [[f, 0.5, 0.5], [f * 2.76, 0.2, 0.22], [f * 5.4, 0.08, 0.09]]), 0.05 + 0.07 * r(), 0.2 + 4.6 * r()]); // prettier-ignore
    }
    return loop(done(mix(...p), 0.26), 0.5);
  },
  /** Wind that has to go through wool: no edge to it anywhere, and it comes and goes as somebody asleep does. */
  woolAir: () =>
    loop(
      done(
        mix(
          [hiss(7, (t) => 260 + 120 * Math.sin((t / 7) * Math.PI * 2), (t) => 0.5 + 0.5 * Math.sin((t / 7) * Math.PI * 2), 0.9, 0, 631), 1], // prettier-ignore
          [hiss(7, (t) => 820 + 160 * Math.sin((t / 7) * Math.PI * 2), (t) => 0.4 + 0.6 * Math.max(0, Math.sin((t / 7) * Math.PI * 2)), 0.8, 1, 632), 0.2], // prettier-ignore
        ),
        0.32,
      ),
      0.5,
    ),
  /** A wide white plain: thin wind over edges of salt, and grains that run along the ground. */
  saltAir: () =>
    loop(
      done(
        mix(
          [hiss(6.4, (t) => 1500 + 380 * Math.sin((t / 6.4) * Math.PI * 2), (t) => 0.45 + 0.55 * Math.sin((t / 6.4) * Math.PI * 2 + 1) ** 2, 9, 1, 641), 0.42], // prettier-ignore
          [hiss(6.4, (t) => 5200 + 700 * Math.sin((t / 6.4) * Math.PI * 4), (t) => 0.3 + 0.7 * Math.max(0, Math.sin((t / 6.4) * Math.PI * 6)) ** 2, 1.6, 1, 642), 0.12], // prettier-ignore
          [hiss(6.4, () => 210, () => 1, 0.8, 0, 643), 0.4], // prettier-ignore
        ),
        0.26,
      ),
      0.5,
    ),
  /** Where nothing stirs: hardly more than the pressure of it on the ears, and one glassy tone that will not end. */
  hushAir: () =>
    loop(
      done(
        mix(
          [tone(6, () => 61.7, (t) => 0.8 + 0.2 * Math.sin((t / 6) * Math.PI * 2), [1, 0.3]), 0.5], // prettier-ignore
          [tone(6, () => 1174.7, (t) => 0.5 + 0.5 * Math.sin((t / 6) * Math.PI * 2) ** 2, [1, 0.12]), 0.035], // prettier-ignore
          [hiss(6, () => 150, () => 1, 0.7, 0, 651), 0.4], // prettier-ignore
        ),
        0.24,
      ),
      0.5,
    ),
};
