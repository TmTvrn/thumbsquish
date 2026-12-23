/** src/audio/kiln.ts: where the sounds are made, a few at a time, before anybody needs them. */
import { SR, dice, done, hiss, mix, ring, type Snd } from './dsp';
import { chime, cup, jug, ocarina, rattle, rim, ting, uduLow, uduTap } from './instruments';
import { LOOPS } from './loops';
import { NOISES } from './noises';

/** Instruments: the notes that are made, and by whom. Those between are bent from the nearest. */
export const PITCHED: Record<string, [number[], (m: number) => Snd]> = {
  ocarina: [[60, 64, 68, 72, 76, 80, 84], ocarina],
  jug: [[43, 47, 51], jug],
  cup: [[60, 65, 70, 75], cup],
  chime: [[74, 79, 84, 89], chime],
  rim: [[47, 54, 61, 68], rim],
  ting: [[84, 91, 96], (m) => ting(m)],
};
/** The drum. */
const HITS: Record<string, () => Snd[]> = {
  low: () => [uduLow()],
  tap: () => [uduTap(0), uduTap(1), uduTap(2)],
  rattle: () => [rattle(0), rattle(1), rattle(2)],
};

/** What he may need at once. */
const FIRST = ['pop', 'pat', 'hop', 'land', 'squash', 'tear', 'stick', 'splat'];

/** All sounds, made a few at a time so that nothing stutters. */
export class Kiln {
  /** The finished takes of each sound. */
  made = new Map<string, Snd[]>();
  private todo: [string, () => Snd[]][] = [];
  private buffers = new Map<string, AudioBuffer[]>();
  constructor() {
    for (const name of FIRST) this.todo.push([name, NOISES[name]]);
    for (const [name, [notes, make]] of Object.entries(PITCHED))
      for (const midi of notes) this.todo.push([`${name}${midi}`, () => [make(midi)]]);
    for (const [name, make] of Object.entries(HITS)) this.todo.push([name, make]);
    for (const [name, make] of Object.entries(LOOPS)) this.todo.push([name, () => [make()]]);
    for (const [name, make] of Object.entries(NOISES)) if (!FIRST.includes(name)) this.todo.push([name, make]);
    this.todo.push(
      ['room', () => [echo(0.5, 5200, 1), echo(0.5, 5200, 2)]],
      ['well', () => [echo(2.7, 2100, 3, [92, 141, 187, 263, 349]), echo(2.7, 2100, 4, [92, 144, 190, 259, 353])]],
    );
  }
  /** Work for this many milliseconds. True when everything is ready. */
  fire(ms: number): boolean {
    const started = performance.now();
    while (this.todo.length && performance.now() - started < ms) {
      const [name, make] = this.todo.shift()!;
      this.made.set(name, make());
    }
    return !this.todo.length;
  }
  /** The takes of a sound, ready to play; null while it is not made yet. */
  get(ctx: BaseAudioContext, name: string): AudioBuffer[] | null {
    const had = this.buffers.get(name);
    if (had) return had;
    const takes = this.made.get(name);
    if (!takes) return null;
    const buffers = takes.map((samples) => {
      const buffer = ctx.createBuffer(1, samples.length, SR);
      buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
      return buffer;
    });
    this.buffers.set(name, buffers);
    return buffers;
  }
}
/** The sound of a place: noise dying away, and for the pot its own deep notes. */
function echo(sec: number, bright: number, seed: number, notes: number[] = []): Snd {
  const r = dice(seed);
  return done(
    mix(
      [
        hiss(
          sec,
          (t) => bright * Math.exp((-t / sec) * 2.2) + 200,
          (t) => Math.exp((-t / sec) * 6.5),
          0.6,
          0,
          seed,
        ),
        1,
      ],
      [
        ring(
          sec,
          notes.map((f) => [f, 0.05 + 0.02 * r(), sec * 0.8]),
        ),
        notes.length ? 0.5 : 0,
      ],
    ),
    0.5,
  );
}
