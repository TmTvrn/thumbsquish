/** src/audio/instruments.ts: the orchestra. Everything you hear could be made with clay, breath and hands. Each maker returns one finished note; the band bends it to the notes between (kiln.ts says which are made). */
import { TAU, dice, done, hiss, hit, hz, line, mix, ring, tone, type Part, type Snd } from './dsp';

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
    p: Part[] = [];
  for (let i = 0; i < 16; i++)
    p.push([ring(0.03, [[2600 + 3600 * r(), 1, 0.014]]), 0.4 + 0.6 * r(), 0.075 * r() ** 1.4]);
  return done(mix(...p), 0.4);
}
