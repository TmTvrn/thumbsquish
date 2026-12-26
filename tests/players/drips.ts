import type { World } from '../../src/core/world';
import { bigNow, DROPS, FALLS, SHELF, BIG } from '../../src/journey/places/drips/level';
import { dropAt, runs, SET } from '../../src/journey/wax/run';
import { callAll } from './hands';
import { go, hopTo, leap, pull, to } from './pulling';

const drop = (id: string) => DROPS.find((d) => d.id === id)!;
/** Waits until this fall has only just stopped running (or will not run for `secs`). */
const dry = (w: World, k: number, secs: number) =>
  go(w, 8, {}, (q) => {
    for (let s = 0; s <= secs; s += 0.1) if (runs(FALLS[k], q.t + s) === 1) return false;
    return true;
  });
/** Waits until none of these falls, or is about to, for so long. */
const calm = (w: World, ids: string[], secs: number) =>
  go(w, 12, {}, (q) => {
    for (let s = 0; s <= secs; s += 0.05) if (ids.some((id) => dropAt(drop(id), q.t + s).falls)) return false;
    return true;
  });
/** Waits until the last fall rests and the last drop has gone, for so long. */
const both = (w: World, secs: number) =>
  go(w, 30, {}, (q) => {
    for (let s = 0; s <= secs; s += 0.05)
      if ((s < 0.8 && runs(FALLS[1], q.t + s) === 1) || dropAt(drop('dripsd4'), q.t + s).falls) return false;
    return true;
  });
/** Waits until this one has landed and set. */
const set = (w: World, id: string, atLeast = 1.6) =>
  go(w, 14, {}, (q) => {
    const now = dropAt(drop(id), q.t);
    return !now.falls && now.landed > 0.15 && now.landed < SET.stands - SET.softens - atLeast;
  });

/** One go at each part of the way, from wherever he stands. A part that fails sets him down on a shelf below, and he goes on from there. */
const floor = (w: World) => {
    if (w.hero.u < -3) {
      to(w, -6.2);
      calm(w, ['dripsd1'], 1.2);
    }
    to(w, 1.2);
    pull(w, 8.3);
    pull(w, 2.6);
    dry(w, 0, 1.4);
    pull(w, 1);
    leap(w, -1);
  },
  first = (w: World) => {
    to(w, -8.9);
    pull(w, -2.2);
    pull(w, -8.8);
    pull(w, -3.4);
    dry(w, 0, 1.4);
    pull(w, -1.7);
    leap(w, 1);
  },
  second = (w: World) => {
    to(w, 1.5);
    calm(w, ['dripsd2', 'dripsd3'], 3.4);
    pull(w, 8.3);
    pull(w, 1.5);
    leap(w, -1);
  },
  /** Up onto the step a drop has made, and from its edge to the next shelf. */
  step = (from: number, id: string, edge: number, goal: number) => (w: World) => {
    to(w, from);
    set(w, id);
    hopTo(w, drop(id).u);
    to(w, edge);
    hopTo(w, goal);
  },
  fifth = (w: World) => {
    to(w, 0);
    go(w, 0.2);
    calm(w, ['dripsd4'], 2);
    pull(w, 8.3);
    pull(w, 3.4);
    dry(w, 1, 1);
    pull(w, -8.4);
    pull(w, -0.8);
    both(w, 1.4);
    pull(w, 9.6, (q) => q.hero.y > 40);
    go(w, 1.5, { x: 1 }, (q) => q.hero.u > 11.8);
    go(w, 6, {}, (q) => !!q.hero.on);
  };
const PARTS: [below: number, part: (w: World) => void][] = [
  [SHELF.first.y, floor],
  [SHELF.second.y, first],
  [SHELF.third.y, second],
  [SHELF.cold1.y, step(-3.2, 'dripsc1', -0.5, 2.2)],
  [SHELF.cold2.y, step(2.2, 'dripsc2', 4.8, 6.9)],
  [SHELF.fifth.y, step(6.7, 'dripsc3', 7.3, 4.8)],
  [99, fifth],
];
export const solve = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 40 && h.u < 11; n++) {
    PARTS.find(([y]) => h.y < y - 0.3)![1](w);
    go(w, 2, {}, () => !!h.on);
  }
  if (h.on === 'dripsbig') to(w, BIG.u);
  go(w, 8, {}, (q) => bigNow(q) === 3);
  go(w, 5, {}, () => !!h.on);
  callAll(w);
  return go(w, 8, { x: 1 }, () => h.shell !== 'drips');
};
