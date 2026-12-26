import type { World } from '../../src/core/world';
import { CLEFT, EDGE, ID, LAST, LEG, legOf, PIT, SHAFT, Y } from '../../src/journey/places/gnaw/level';
import { ridesIt, slowOf } from '../../src/journey/wax/slow';
import { callAll, walkOut } from './hands';
import { go, pull, to } from './pulling';

export const slow = (w: World) => slowOf(w, ID);
/** Gets on its back, and stays about its middle for so long, or until. Flat, if it is told to. */
export const ride = (w: World, secs: number, till: (w: World) => boolean, at = -0.2, squash = () => false) => {
  let hop = 0;
  for (let k = 0; k < secs * 120 && !till(w); k++) {
    const h = w.hero,
      b = slow(w),
      d = b.u + b.dir * at - h.u;
    hop = hop > 0 ? hop - 1 : h.on && !ridesIt(w, ID) && Math.abs(d) < 3.2 ? 30 : 0;
    go(w, 1 / 120, {
      x: Math.abs(d) > 0.2 ? Math.sign(d) : 0,
      jump: hop > 6,
      squash: squash(),
    });
  }
  return till(w);
};
/** Over the dark: under what hangs, and through the fall while it rests. */
export const cross = (w: World) => {
  const h = w.hero,
    fall = w.things.find((t) => t.def.id === 'gnawf1')!;
  for (let k = 0; k < 40 * 120 && legOf(w) <= LEG.over && h.mode !== 'lost'; k++) {
    const b = slow(w),
      low = [23.2, 31].some((u) => h.u > u - 1.3 && h.u < u + 3.2 && h.u < (u < 30 ? 25 : 34.2)),
      // it stays at the back until the fall has just stopped
      runs = (fall.data.run as number) > 0,
      before = h.u < 27.6 && h.u > 24.6,
      aim = before && runs ? Math.min(26.2, b.u + 0.6) : b.u + (before ? 0.8 : -0.5),
      d = aim - h.u;
    go(w, 1 / 120, { x: Math.abs(d) > 0.15 ? Math.sign(d) : 0, squash: low });
  }
};
export const solve = (w: World) => {
  const h = w.hero;
  // over its back, and before its nose: it tastes him, and is awake
  to(w, 0);
  ride(w, 3, () => ridesIt(w, ID), 0.4);
  go(w, 4, { x: 1 }, () => h.mode === 'held');
  go(w, 3, {}, () => !!h.on);
  for (let n = 0; n < 6 && legOf(w) <= LEG.over; n++) {
    ride(w, 40, () => legOf(w) === LEG.over);
    cross(w);
    go(w, 3, {}, () => !!h.on && h.mode !== 'lost');
  }
  ride(w, 60, () => legOf(w) === LEG.knot);
  // a pinch up there, and up
  for (let n = 0; n < 5 && legOf(w) === LEG.knot; n++) {
    ride(w, 5, () => ridesIt(w, ID));
    if (h.size === 1) go(w, 0.8, { jump: true });
    else {
      go(w, 0.05, { y: 1, throw: true });
      go(w, 0.5, { y: 1 });
    }
    ride(w, 14, () => legOf(w) !== LEG.knot);
  }
  callAll(w);
  // over to the wax, past it, and up the bank
  ride(w, 40, () => legOf(w) === LEG.wax);
  go(w, 2.4);
  for (let n = 0; n < 4 && h.y < Y.bank - 0.2; n++) {
    to(w, 35.6);
    pull(w, EDGE - 1.4, () => h.on === 'gnawroof2');
  }
  to(w, 15.8);
  go(w, 30, {}, () => legOf(w) === LEG.bank || h.mode === 'held');
  go(w, 2, {}, () => !!h.on);
  ride(w, 60, () => legOf(w) === LEG.last);
  for (let n = 0; n < 8 && legOf(w) === LEG.last && (w.flags.gnawAt ?? 0) < 4; n++) {
    // clay to the left, up, clay to the right, up
    ride(w, 3, () => ridesIt(w, ID) && Math.abs(slow(w).u - h.u) < 0.5);
    const k = w.flags.gnawAt ?? 0,
      x = k < 2 ? -1 : 1;
    if (k === 0 || k === 2) {
      if (h.size > 1) {
        go(w, 0.05, { x });
        go(w, 0.2);
        go(w, 0.05, { throw: true });
        go(w, 0.8);
      } else {
        go(w, 0.06, { x, jump: true });
        go(w, 1.5, { x, jump: true }, () => (h.u - LAST.mid) * x > 0.6);
        go(w, 1, {}, () => !!h.on);
        go(w, 0.2);
      }
    }
    ride(w, 22, () => (w.flags.gnawAt ?? 0) !== k && slow(w).s === 'stay', -1.4);
  }
  ride(w, 20, () => slow(w).y > Y.top - 0.1);
  callAll(w);
  return walkOut(w);
};
export { CLEFT, LAST, PIT, SHAFT };
