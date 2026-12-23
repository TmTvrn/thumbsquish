/** src/audio/music.ts: what the band plays in which scene, written a little ahead of now, bar by bar (the tune itself is in score.ts). */
import type { Band } from './band';
import { CHORD, DEEP, DEEP_LEAD, FORM, STRAINS } from './score';

/** night: only the radio, half asleep. climb: the waltz. deep: inside the pot. run: the rising rim. still: she is looking at you. shelf: a music box. hush: nothing. */
export type Scene = 'night' | 'climb' | 'deep' | 'run' | 'still' | 'shelf' | 'hush' | 'end';

/** Beats a minute of the waltz; the run gets faster as the rim rises. */
const TEMPO: Partial<Record<Scene, number>> = { run: 176, shelf: 104, night: 126, end: 160, climb: 150 };
/** Which strains go round; anywhere else it is FORM. */
const ORDER: Partial<Record<Scene, string[]>> = {
  run: ['A', 'B', 'A'],
  end: ['A', 'B', 'A'],
  shelf: ['A', 'B'],
  night: ['A'],
};
/** Of the lullaby, in beats a minute. */
const MEMORY_TEMPO = 96;
/** Of the slow music in the deep, in seconds. */
const DEEP_BAR = 3.6;

/** One bar of the waltz while it is being written. */
interface Bar {
  scene: Scene;
  strain: string;
  /** Which bar of the strain. */
  nr: number;
  isLast: boolean;
  bass: number;
  tones: number[];
  /** Semitones up. */
  key: number;
  /** How loud everybody is. */
  full: number;
  /** Seconds. */
  beat: number;
  at: (beat: number) => number;
}

export function createMusic(band: Band) {
  let scene: Scene = 'night',
    next = 0,
    turn = 0,
    bar = 0,
    deepBar = 0;
  /** Nobody plays exactly on the beat. */
  const jitter = (ms = 7) => ((band.random() - 0.5) * ms) / 500;

  function update(ahead: number) {
    const now = band.ctx.currentTime;
    if (next < now) next = now + 0.06;
    if (band.scene !== scene) {
      const isFromTheTop =
        ['run', 'end', 'shelf'].includes(band.scene) || (band.scene === 'climb' && scene === 'night');
      if (isFromTheTop) turn = bar = 0;
      if (band.scene === 'deep') deepBar = 0;
      scene = band.scene;
    }
    while (next < now + ahead) next += write(next);
  }
  /** Write what comes next, from `t` on. Returns how long it is. */
  function write(t: number): number {
    if (scene === 'hush') return 0.3;
    if (scene === 'deep') return slow(t);
    if (scene !== 'still') return waltz(t);
    // the music has stuck on one note
    for (let i = 0; i < 2; i++) band.note('chime', 86, t + i * 0.62, 0.1);
    return 1.24;
  }

  function waltz(t: number): number {
    const isRun = scene === 'run',
      beat = 60 / (TEMPO[scene]! + (isRun ? 26 * band.grow : 0)),
      order = ORDER[scene] ?? FORM,
      strain = order[turn % order.length],
      { chords } = STRAINS[strain],
      [bass, tones] = CHORD[chords[bar]];
    const b: Bar = {
      scene,
      strain,
      nr: bar,
      isLast: strain !== 'C' && bar === chords.length - 1,
      bass,
      tones,
      key: !isRun ? 0 : band.grow > 0.66 ? 4 : band.grow > 0.33 ? 2 : 0,
      full: isRun || scene === 'end' ? 1.15 : 1,
      beat,
      // the second beat a hair early: that is what makes it turn
      at: (n) => t + (n - (n === 1 ? 0.06 : 0)) * beat + jitter(),
    };
    if (scene === 'shelf') musicBox(b);
    else {
      accompany(b);
      lead(b);
      const plays = (who: string) => band.players.has(who) || scene === 'end';
      if (plays('crust')) drum(b);
      if (plays('cutout')) chimes(b);
      if (plays('slice')) secondVoice(b);
    }
    if (++bar >= chords.length) {
      bar = 0;
      turn++;
    }
    return 3 * beat;
  }
  function musicBox({ strain, nr, bass, tones, at }: Bar) {
    const isRemembered = (nr >> 1) + (strain === 'B' ? 8 : 0) < band.known;
    // what he has not found is only a whisper
    for (const n of STRAINS[strain].lead)
      if (n.bar === nr) band.note('chime', n.midi + 12, at(n.beat), isRemembered ? 0.72 : 0.16);
    band.note('cup', bass + 24, at(0), nr % 2 ? 0.16 : 0.34);
    tones.forEach((m, i) => band.note('cup', m + 12, at(1) + i * 0.02, 0.1, 0, -0.25 + 0.25 * i));
  }
  /** Um, and pa pa. */
  function accompany({ scene, nr, isLast, bass, tones, key, full, at }: Bar) {
    const isNight = scene === 'night',
      low = nr % 2 && !isLast ? tones[0] - 12 : bass;
    band.note('jug', (low > 52 ? low - 12 : low) + key, at(0), (isNight ? 0.36 : 0.46) * full);
    if (isLast) {
      band.note('jug', 43 + key, at(2), 0.38 * full);
      return;
    }
    const pa = [
      [1, 0.24],
      [2, 0.18],
    ];
    for (const [beat, loud] of pa)
      tones.forEach((m, i) =>
        band.note('cup', m + key, at(beat) + i * 0.011, loud * (isNight ? 0.6 : 1) * full, 0, -0.25 + 0.2 * i),
      );
  }
  function lead({ scene, strain, nr, key, full, beat, at }: Bar) {
    const isNight = scene === 'night',
      notes = STRAINS[strain].lead.filter((n) => n.bar === nr);
    for (const n of notes)
      band.note('ocarina', n.midi + key, at(n.beat), (isNight ? 0.3 : 0.42) * full, n.len * beat * 0.93, 0.08);
    if (scene === 'run') for (const n of notes) band.note('chime', n.midi + key + 12, at(n.beat), 0.17);
  }
  /** Crust: a clay drum and a rattle. */
  function drum({ strain, nr, full, at }: Bar) {
    band.play('low', { at: at(0), gain: 0.4 * full, music: true });
    const taps =
      strain === 'C'
        ? [
            [1, 0.34],
            [1.5, 0.22],
            [2, 0.38],
            [2.5, 0.28],
          ]
        : [
            [1, 0.28],
            [2, 0.32],
            [2.5, nr % 4 === 3 ? 0.34 : 0],
          ];
    for (const [beat, loud] of taps) if (loud) band.play('tap', { at: at(beat), gain: loud * full, music: true });
    if (nr % 2) band.play('rattle', { at: at(1.5), gain: 0.34, music: true });
  }
  /** Cutout: the chord in eighths. */
  function chimes({ scene, strain, nr, tones, key, full, at }: Bar) {
    const eighths = [...tones, tones[1] + 12, tones[2], tones[1]];
    for (let i = 0; i < 6; i++)
      if (strain === 'C' || i % 2 === nr % 2 || scene === 'run')
        band.note('chime', eighths[i] + 12 + key, at(i / 2), (strain === 'C' ? 0.24 : 0.15) * full, 0, 0.45);
  }
  /** Slice: under the tune, a little behind it. */
  function secondVoice({ strain, nr, key, full, beat, at }: Bar) {
    for (const n of STRAINS[strain].second ?? [])
      if (n.bar === nr) band.note('ocarina', n.midi + key, at(n.beat) + 0.045, 0.2 * full, n.len * beat * 0.9, -0.4);
  }

  /** Inside: long breaths on the rim of a glass, a few notes of the waltz that have lost their way, drops. */
  function slow(t: number): number {
    const nr = deepBar++;
    DEEP[nr % DEEP.length].forEach((m, i) =>
      band.note('rim', m, t + i * 0.13, i ? 0.1 : 0.17, DEEP_BAR * 1.2, (i - 2) * 0.22),
    );
    if (Math.floor(nr / 8) % 2 === 0)
      for (const n of DEEP_LEAD)
        if (n.bar === nr % 8) band.note('ocarina', n.midi, t + n.beat * 1.15 + 0.4, 0.17, n.len * 1.1, 0.2);
    for (let i = 0; i < 3; i++)
      if (band.random() < 0.6)
        band.play('drip', {
          at: t + band.random() * DEEP_BAR,
          gain: 0.14 + 0.2 * band.random(),
          pan: band.random() * 1.4 - 0.7,
          k: Math.floor(band.random() * 4),
        });
    return DEEP_BAR;
  }

  /** A memory: two bars of the lullaby on the music box, the next ones each time, and the whole of it when none is missing. Returns how long it takes. */
  function memory(nth: number, all: boolean, after: number): number {
    const beat = 60 / MEMORY_TEMPO,
      { A, B } = STRAINS,
      notes = [...A.lead, ...B.lead.map((n) => ({ ...n, bar: n.bar + 16 }))],
      chords = [...A.chords, ...B.chords],
      from = all ? 0 : (nth % 16) * 2,
      to = all ? 16 : from + 2,
      t = band.ctx.currentTime + after;
    for (const n of notes)
      if (n.bar >= from && n.bar < to) {
        const slowing = 1 + 0.012 * (n.bar - from),
          at = t + ((n.bar - from) * 3 + n.beat) * beat * slowing + jitter(14);
        band.note('chime', n.midi + 12, at, 0.62, 0, 0, band.solo);
      }
    for (let i = from; i < to; i++) {
      const [bass, tones] = CHORD[chords[i]],
        at = t + (i - from) * 3 * beat;
      band.note('cup', bass + 24, at, 0.3, 0, 0, band.solo);
      band.note('chime', tones[1] + 12, at + 1.5 * beat, 0.16, 0, 0.3, band.solo);
    }
    return (to - from) * 3 * beat;
  }
  return { update, memory };
}
