import type { World } from '../../src/core/world';
import * as rope from '../../src/journey/places/rope/level';
import { callAll, go, to, walkOut } from './hands';
/** Throws, a pinch at a time, until the machine has what it wants. */
const feed = (w: World, gap: number, enough: (w: World) => boolean) => {
  for (let n = 0; n < 12 && !enough(w); n++) {
    go(w, 0.05, { throw: true });
    go(w, gap);
  }
};
/** Onto the lift, four pinches up ahead, up after them. Seven into the bridge's dish, over, up to the bank, call. On the balance, into the other dish until it is the heavier one, up, over, call. */
export const solve = (w: World) => {
  if (w.hero.u < 5) {
    to(w, 2.95);
    go(w, 0.6);
    for (let n = 0; n < 4; n++) {
      go(w, 0.75, { throw: true, y: 1 });
      go(w, 1);
    }
    go(w, 2.5);
    go(w, 5, { x: 1 }, () => w.hero.u > 6.2);
    callAll(w);
  }
  if (w.hero.u < rope.DECK[1]) {
    to(w, rope.LIP - 0.4);
    go(w, 0.3);
    feed(w, 0.45, (q) => rope.panLoad(q) >= rope.NEED);
    go(w, 3, {}, (q) => q.groups.deck.dy > -0.1);
    go(w, 4, { x: 1 }, () => w.hero.u > rope.DECK[1] - 0.9);
    go(w, 0.3);
    go(w, 1.5, { x: 1, jump: true }, () => w.hero.on === 'overthere');
    go(w, 0.3, { x: 1 });
    callAll(w);
  }
  to(w, (rope.SEAT[0] + rope.SEAT[1]) / 2 + 0.5);
  go(w, 0.3);
  feed(w, 0.7, (q) => rope.counterLoad(q) > q.hero.size);
  go(w, 4, {}, (q) => q.groups.seat.dy > rope.RISE - 0.15);
  go(w, 0.8, { x: 1 }, () => w.hero.u > rope.SEAT[1] - 0.3);
  go(w, 1.5, { x: 1, jump: true }, () => w.hero.on === 'crest');
  go(w, 0.3, { x: 1 });
  callAll(w);
  return walkOut(w);
};
