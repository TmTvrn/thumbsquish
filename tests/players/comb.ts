import type { World } from '../../src/core/world';
import { homeOf } from '../../src/journey/level/cup';
import { CATCH, FALLS, HALL, isTucked, roundOf, slow, waxAt } from '../../src/journey/places/comb/boss';
import { BANK, CUP, FALLS as WAY, RIM, RUNWAY } from '../../src/journey/places/comb/level';
import { ridesIt } from '../../src/journey/wax/slow';
import { ringLeft } from '../../src/journey/wax/leaf';
import { runs } from '../../src/journey/wax/run';
import { toss } from './gongs';
import { callAll } from './hands';
import { go, hopTo, pull, to } from './pulling';

/** In the air: steers so that he comes down at u. */
const drift = (w: World, u: number) => {
  for (let k = 0; k < 360 && !w.hero.on && w.hero.mode !== 'lost'; k++) {
    const d = u - w.hero.u - w.hero.vx * 0.1;
    go(w, 1 / 120, { x: Math.abs(d) > 0.12 ? Math.sign(d) : 0 });
  }
};
/** Off the ridge, over the shells, up on the step. */
export const wayIn = (w: World) => {
  const h = w.hero;
  for (let n = 0; n < 5 && (h.u < BANK.u0 - 0.6 || h.y < BANK.y - 0.2); n++) {
    to(w, 5.6);
    if (h.size > 4) toss(w, 1, (q) => ringLeft(q, 'combleaf') > 5);
    to(w, 0.4);
    pull(w, RUNWAY - 0.4, (q) => !q.hero.on);
    if (h.on) hopTo(w, 13.3);
    else drift(w, 13.3);
    for (const u of [13.3, 17, 21.2]) if (h.y > 1 && h.u < u - 1 && h.mode !== 'lost') hopTo(w, u);
    go(w, 4, {}, () => !!h.on && !['held', 'lost'].includes(h.mode));
  }
  callAll(w);
  const step = w.things.find((t) => t.def.id === 'combdrop')!;
  for (let n = 0; n < 6 && h.y < RIM.y - 0.1; n++) {
    to(w, 25);
    go(w, 9, {}, () => step.on > 0.98);
    go(w, 0.2);
    hopTo(w, 26.8);
    go(w, 3, {}, () => runs(WAY[0], w.t) === 0 || !h.on);
    hopTo(w, 30);
  }
};
/** One coat: clay under the leaf; away; and when it chews there, up the ridge and into the leaf. */
export const coat = (w: World) => {
  const h = w.hero,
    r = roundOf(w),
    b = () => slow(w),
    wet = (secs: number) => r > 0 && [0, 0.4, 0.8, 1.2, 1.6].some((s) => s <= secs && runs(FALLS[0], w.t + s) > 0),
    few = h.size < 2,
    pinches = h.size;
  // off its back, if he has got onto it
  if (ridesIt(w, 'combslow')) hopTo(w, h.u + (h.u > HALL.at ? -4 : 4));
  // whoever has nothing to spare leads it there himself, or waits until it comes by
  if (!few) {
    to(w, 49);
    go(w, 0.06, { x: 1 });
    toss(w, 1, () => false, 3);
  }
  // (it leads the way there by so many seconds)
  const lead = r === 2 ? 5 : 4.4,
    comes = () => b().s === 'go' && b().dir < 0 && Math.abs((b().u - HALL.at) / 2.1 - lead) < 0.25,
    sits = () => Math.abs(b().u - HALL.at) < CATCH && b().s === 'chew';
  to(w, r === 2 ? 37.2 : 36.8);
  if (!go(w, few ? 60 : 12, {}, () => (few ? comes() : sits()))) return;
  if (r === 2) {
    if (pinches < 5) {
      // through the small leaf himself
      to(w, 36.9);
      go(w, 1, { x: -1, jump: true }, () => ringLeft(w, 'combleafl') > 0);
      go(w, 1, {}, () => !!h.on);
    } else {
      go(w, 0.05, { x: -1 });
      toss(w, -1, (q) => ringLeft(q, 'combleafl') > 7, h.size - 1);
    }
  }
  to(w, 36.6);
  go(w, 6, {}, () => !wet(1.6));
  if (r < 2) {
    pull(w, 51.8);
    go(w, 0.03, { x: 1 });
    go(w, 0.7, { x: 1, jump: true }, () => waxAt(w).now > 0);
  } else {
    pull(w, 47.2);
    hopTo(w, 48.7);
    hopTo(w, 50.9);
    go(w, 0.03);
    go(w, 0.8, { x: 0.6, jump: true }, () => waxAt(w).now > 0);
  }
  go(w, 2.5, { x: -1 }, () => !!h.on && waxAt(w).now === 0);
  go(w, 6, {}, () => !!h.on && h.mode !== 'held' && !['wax', 'taste'].includes(b().s));
  callAll(w);
};
export const solve = (w: World) => {
  const h = w.hero;
  wayIn(w);
  go(w, 5, { x: 1 }, () => h.u > 36);
  for (let n = 0; n < 14 && !isTucked(w); n++) coat(w);
  callAll(w);
  go(w, 4);
  to(w, 72.6);
  for (let n = 0; n < 4 && h.y < CUP.y - 0.1; n++) {
    if (h.y < 3) to(w, 73);
    if (h.y < 3) hopTo(w, 75);
    if (h.y > 3 && h.y < 4) hopTo(w, 77.4);
    if (h.y > 4) hopTo(w, 79.8);
  }
  callAll(w);
  go(w, 6, { x: 1 }, () => h.act === 'home');
  return go(w, 6, {}, () => homeOf(w) >= 1);
};
