/**
 * src/audio/score.ts: the tune. A waltz, because the world goes round.
 * It opens with three notes for three eyes. The Cm in the first strain is the worry in him.
 */
export interface Note {
  bar: number;
  beat: number;
  midi: number;
  len: number;
}
const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s: string) => {
  const m = /^([A-G])([#b]?)(\d)$/.exec(s)!;
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
/** "D5:1 G5:2 | -:3 | ..." one group per bar of three beats; - rests. */
export function tune(text: string): Note[] {
  return text
    .trim()
    .split('|')
    .flatMap((b, bar) => {
      let beat = 0;
      return b
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .flatMap((n) => {
          const [p, l] = n.split(':'),
            len = Number(l ?? 1),
            at = beat;
          beat += len;
          return p === '-' ? [] : [{ bar, beat: at, midi: midi(p), len }];
        });
    });
}
/** [bass note, chord tones] by name, low enough for the jug and near the middle for the cups. */
export const CHORD: Record<string, [number, number[]]> = {
  G: [43, [62, 67, 71]],
  'G/B': [47, [62, 67, 74]],
  'G/D': [50, [62, 67, 71]],
  Bm: [47, [62, 66, 71]],
  C: [48, [64, 67, 72]],
  Cm: [48, [63, 67, 72]],
  Am: [45, [64, 69, 72]],
  A7: [45, [61, 67, 69]],
  D7: [50, [60, 66, 69]],
  D: [50, [62, 66, 69]],
  Em: [52, [59, 64, 67]],
  'Em/D': [50, [59, 64, 67]],
  'Em/G': [43, [59, 64, 67]],
  E7: [52, [59, 62, 68]],
  B7: [47, [57, 63, 66]],
  'F#o': [54, [60, 64, 69]],
};
export interface Strain {
  chords: string[];
  lead: Note[];
  second?: Note[];
}
export const STRAINS: Record<string, Strain> = {
  A: {
    chords: 'G Bm C G Am G/B C D7 G Bm C Cm G/D E7 A7 G'.split(' '),
    lead: tune(
      'D5:1 G5:2 | B5:1.5 A5:.5 F#5:1 | G5:1 E5:2 | D5:3 | C5:1 E5:2 | D5:1 G5:1 B5:1 | A5:1.5 G5:.5 E5:1 | F#5:2 -:1 | D5:1 G5:2 | B5:1.5 A5:.5 F#5:1 | G5:1 E5:1 G5:1 | C6:2 Eb5:1 | D5:1 G5:1 B5:1 | B5:1 G#5:1 E5:1 | A5:1 E5:1 F#5:1 | G5:2 -:1',
    ),
    second: tune(
      'B4:1 D5:2 | F#5:1.5 F#5:.5 D5:1 | E5:1 C5:2 | B4:3 | A4:1 C5:2 | B4:1 D5:1 G5:1 | E5:1.5 E5:.5 C5:1 | C5:2 -:1 | B4:1 D5:2 | F#5:1.5 F#5:.5 D5:1 | E5:1 C5:1 E5:1 | G5:2 C5:1 | B4:1 D5:1 G5:1 | G#5:1 E5:1 B4:1 | G5:1 C#5:1 C5:1 | B4:2 -:1',
    ),
  },
  B: {
    chords: 'Em Em/D C G/B Am Em/G F#o B7 Em Em/D C G/B Am D7 G D7'.split(' '),
    lead: tune(
      'E5:3 | G5:2 F#5:1 | E5:1.5 D5:.5 C5:1 | D5:3 | C5:1 E5:1 A5:1 | G5:2 E5:1 | F#5:1 E5:1 C5:1 | B4:3 | E5:3 | G5:2 B5:1 | C6:1.5 B5:.5 A5:1 | B5:3 | A5:1 G5:1 E5:1 | F#5:1 A5:1 C6:1 | B5:1 G5:2 | A5:1 F#5:1 D5:1',
    ),
    second: tune(
      'B4:3 | B4:2 D5:1 | C5:1.5 B4:.5 G4:1 | B4:3 | A4:1 C5:1 E5:1 | E5:2 B4:1 | C5:1 C5:1 A4:1 | F#4:3 | B4:3 | E5:2 G5:1 | G5:1.5 G5:.5 E5:1 | G5:3 | E5:1 E5:1 C5:1 | D5:1 F#5:1 A5:1 | G5:1 D5:2 | F#5:1 D5:1 C5:1',
    ),
  },
  /** Nobody plays the tune: the wheel just goes round. */
  C: {
    chords: 'G G/B C D7 G G/B Am D7'.split(' '),
    lead: tune('-:3 | -:3 | -:3 | -:1 A5:1 F#5:1 | -:3 | -:3 | -:3 | -:3'),
  },
};
/** What is played in what order while he explores. */
export const FORM = ['A', 'C', 'B', 'A', 'C', 'C', 'B', 'C'];
/** Inside the pot: the same four notes, slowly, in the dark. Pads by chord, a bar is four seconds. */
export const DEEP = [
  [40, 59, 64, 66, 71],
  [48, 55, 64, 67, 71],
  [45, 57, 60, 64, 71],
  [47, 54, 59, 64, 69],
];
export const DEEP_LEAD = tune('E5:3 | -:3 | G5:2 F#5:1 | -:3 | E5:1.5 D5:.5 C5:1 | -:3 | B4:3 | -:3');
