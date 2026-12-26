import type { World } from '../../src/core/world';
import { B1, B2, B3, B4, dishLoad, greatAwake, NEED } from '../../src/journey/places/gongs/level';
import { ringLeft } from '../../src/journey/wax/leaf';
import { callAll, walkOut } from './hands';
import { go, hopTo, pull, to } from './pulling';

/** Turns that way without going anywhere much, and throws until `enough`. */
export const toss = (w: World, x: number, enough: (w: World) => boolean, most = 8) => {
  go(w, 0.08, { x });
  go(w, 0.25);
  for (let n = 0; n < most && !enough(w); n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.42);
  }
};
/** Leaps into a leaf from `from`: for whoever has too little to throw. */
const fly = (w: World, from: number, u: number, id: string) => {
  to(w, from);
  const x = Math.sign(u - from);
  go(w, 1, { x }, () => (u - w.hero.u) * x < 1.7);
  go(w, 1, { x, jump: true }, () => ringLeft(w, id) > 0);
  go(w, 1, { x }, () => !!w.hero.on);
};
const rung = (id: string, secs: number) => (w: World) => ringLeft(w, id) > secs;

/** Throw and step; several and across; the dish, the leaf and up; one by hand and one by flight; and into the great one's mouth. */
export const solve = (w: World) => {
  const h = w.hero,
    few = h.size < 5;
  for (let n = 0; n < 4 && h.y < B1.y - 0.1; n++) {
    to(w, -1.4);
    if (few) fly(w, -1.4, 2.6, 'gongsa');
    else toss(w, 1, rung('gongsa', 2));
    to(w, 4.7);
    hopTo(w, 6.7);
    hopTo(w, 9.2);
  }
  callAll(w);
  for (let n = 0; n < 5 && h.u < B2.u0 - 0.2; n++) {
    if (h.y < 2) break;
    to(w, 10.8);
    if (few) fly(w, 10.8, 14.6, 'gongsb');
    else toss(w, 1, rung('gongsb', 5));
    to(w, 16.6);
    for (const u of [19.7, 23.3, 26.9, 31.4]) if (h.y > 2.5) hopTo(w, u);
  }
  callAll(w);
  for (let n = 0; n < 5 && h.u < B3.u0; n++) {
    to(w, 33);
    if (h.size < 9) {
      hopTo(w, 36.6);
      go(w, 1.5);
      fly(w, 37.5, 41.6, 'gongsc');
    } else {
      toss(w, 1, (q) => dishLoad(q) >= NEED, 9);
      go(w, 1.4);
      to(w, 38.6);
      toss(w, 1, rung('gongsc', 5), h.size - 1);
    }
    to(w, 44.2);
    for (const u of [46.2, 48.2, 46, 48.1, 50.6]) hopTo(w, u);
    if (h.u < B3.u0) callAll(w);
  }
  callAll(w);
  for (let n = 0; n < 5 && !greatAwake(w); n++) {
    if (h.u > B4.u0) go(w, 3, { x: -1 }, () => h.mode === 'lost');
    go(w, 3, {}, () => !!h.on);
    to(w, 50);
    if (few) fly(w, 50, 53.4, 'gongse');
    else toss(w, 1, rung('gongse', 6));
    to(w, 54.6);
    pull(w, 70, (q) => q.hero.u > B3.u1 - 0.2);
    go(w, 1, { x: 1 }, () => h.u > B3.u1 + 0.6);
    go(w, 2, { x: 1 }, () => !!h.on || h.mode === 'lost');
  }
  callAll(w);
  go(w, 6, { x: 1 }, () => h.mode === 'held');
  go(w, 6, {}, () => !!h.on);
  return walkOut(w);
};
