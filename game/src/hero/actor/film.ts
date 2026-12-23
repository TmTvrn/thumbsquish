/** src/hero/actor/film.ts: pieces of his old performance (show.js), played on the pose he is heading for. */
import { base, fill, flat, keyed } from '../show.js';
import { AT, COUNT } from './springs';
import type { Pose } from './words';

/** Plays `t` seconds into it. Every drawing of it is worked out once, and kept: which numbers it sets, and what they are. */
export function createFilm(G: Pose) {
  const film = new Map<number, Float64Array>(),
    sheet = base(),
    row = new Float64Array(COUNT);
  let isSet: boolean[] | null = null;
  /** It sets a number if what was there before makes no difference. */
  const findOut = () => {
    const [one, other] = [0.123, 0.456].map((before) => {
      fill(sheet, new Float64Array(COUNT).fill(before));
      return flat(keyed(1, sheet), new Float64Array(COUNT));
    });
    const found = Array.from(one, (v, i) => v === other[i]);
    found[AT.eyeK] = false;
    return found;
  };
  return (t: number) => {
    isSet ??= findOut();
    const n = Math.round(t * 24);
    let drawing = film.get(n);
    if (!drawing) film.set(n, (drawing = Float64Array.from(flat(keyed(n / 24, sheet), row))));
    flat(G, row);
    for (let i = 0; i < COUNT; i++) if (isSet[i]) row[i] = drawing[i];
    fill(G, row);
  };
}
