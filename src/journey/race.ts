/** His best round through each place is kept, and runs along the next time: where he was, twelve times a second. The rules know nothing of it. */
import type { World } from '../core/world';
import { homeOf } from './level/cup';
import { PLACES } from './level';
import type { Store } from './save';

const EVERY = 1 / 12,
  /** Nobody races against a round that took longer. */ LONGEST = 600,
  /** Put up by one when places change so much that an old round would run through walls. */ ROUND = 1,
  KEY = (place: string) => `thumbsquish-run-${place}`;
/** Three numbers for each drawing: u and y in twentieths, and how flat (0..9) with 10 for each pinch he had. */
export interface Run {
  secs: number;
  path: number[];
}
export function readRun(place: string, store: Pick<Store, 'getItem'> | null): Run | null {
  try {
    const d = JSON.parse(store?.getItem(KEY(place)) ?? 'null');
    if (d?.v !== ROUND || !(d.secs > 0 && d.secs <= LONGEST) || !Array.isArray(d.path) || d.path.length % 3)
      return null;
    if (!d.path.length || !d.path.every((n: unknown) => Number.isFinite(n))) return null;
    return { secs: d.secs, path: d.path };
  } catch {
    return null;
  }
}
function writeRun(place: string, run: Run, store: Store | null) {
  try {
    store?.setItem(KEY(place), JSON.stringify({ v: ROUND, ...run }));
  } catch {
    /* full, or not allowed */
  }
}
/** Where the other one is, so many seconds after he came in: null when it is through. */
export function at({ path }: Run, secs: number) {
  const f = secs / EVERY,
    i = Math.floor(f),
    k = f - i,
    last = path.length / 3 - 1;
  if (f < 0 || i >= last) return null;
  const a = i * 3,
    b = a + 3,
    // (set back to a stamp he is somewhere else at once, and does not fly there)
    jumps = Math.abs(path[a] - path[b]) + Math.abs(path[a + 1] - path[b + 1]) > 60,
    mix = (n: number) => (jumps ? path[a + n] : path[a + n] + (path[b + n] - path[a + n]) * k) / 20;
  return {
    u: mix(0),
    y: mix(1),
    flat: (path[a + 2] % 10) / 9,
    size: Math.floor(path[a + 2] / 10),
    vu: jumps ? 0 : (path[b] - path[a]) / 20 / EVERY,
    vy: jumps ? 0 : (path[b + 1] - path[a + 1]) / 20 / EVERY,
  };
}
/** Follows him from hole to hole. Call it once a picture. */
export function createRace(store: Store | null) {
  let place = '',
    begun = 0,
    counts = false,
    path: number[] = [],
    best: Run | null = null;
  const order = PLACES as readonly string[];
  function finish(secs: number) {
    if (!counts || secs > LONGEST || path.length < 6) return;
    counts = false;
    if (!best || secs < best.secs) writeRun(place, { secs: Math.round(secs * 10) / 10, path }, store);
  }
  return {
    watch(w: World) {
      const h = w.hero;
      if (h.shell !== place) {
        const goesOn = order.indexOf(h.shell) > order.indexOf(place);
        if (goesOn && place) finish(w.t - begun);
        place = h.shell;
        begun = w.t;
        path = [];
        counts = goesOn;
        best = counts ? readRun(place, store) : null;
      }
      const secs = w.t - begun;
      if (counts && homeOf(w) > 0) finish(secs);
      if (counts && secs > LONGEST) counts = false;
      if (counts)
        while ((path.length / 3) * EVERY <= secs)
          path.push(Math.round(h.u * 20), Math.round(h.y * 20), Math.round(Math.min(1, Math.max(0, h.squash)) * 9) + 10 * h.size); // prettier-ignore
    },
    /** How long the best one took, by place. */
    times: () => Object.fromEntries(order.flatMap((p) => (readRun(p, store) ? [[p, readRun(p, store)!.secs]] : []))),
    /** The one from last time; null when there is none, or it is through already. */
    other: (w: World) => (best && w.hero.shell === place ? at(best, w.t - begun) : null),
  };
}
