/** The Comb: everything he has learnt, and the slow one tucked in under three coats of wax. */
import { expect, it } from 'vitest';
import type { World } from '../src/core/world';
import { homeOf } from '../src/journey/level/cup';
import * as boss from '../src/journey/places/comb/boss';
import { level, LID, RIM } from '../src/journey/places/comb/level';
import { TRICKLE } from '../src/journey/wax/run';
import { GAPE, putSlow, ridesIt } from '../src/journey/wax/slow';
import { coat, solve, wayIn } from './players/comb';
import { go, to } from './players/hands';
import { hopTo, springTo } from './players/pulling';
import { alone, clay, everBy, hear, SIZES } from './waxbox';

const { DEN, HALL, isTucked, roundOf, slow, waxAt } = boss;
const inHall = (round = 0, u = 37, size = 13) => {
  const w = alone(level, u, HALL.y, size);
  w.flags.combRound = round;
  go(w, 1.5);
  return w;
};
/** The great leaf is struck, by whomever. */
const strike = (w: World) => {
  const t = w.things.find((q) => q.def.id === boss.GREAT.id)!;
  t.data.left = 4;
  t.data.struck = w.t;
};

it.each(SIZES)('can be done with %i pinches, in the cup and with all of them', (size) => {
  const w = alone(level, -7, 0, size);
  expect(solve(w)).toBe(true);
  expect(homeOf(w)).toBe(1);
  expect(clay(w)).toBe(size);
  // and out through the last hole, only walking
  go(w, 25, { x: 1 }, () => !!w.flags.again);
  expect(w.flags.again).toBe(1);
});
it.each([13, 4, 1])('in no more than two tries for each coat: %i pinches', (size) => {
  const w = inHall(0, 37, size);
  let n = 0;
  while (!isTucked(w) && n < 9) {
    coat(w);
    n++;
  }
  expect(isTucked(w)).toBe(true);
  expect(n).toBeLessThanOrEqual(6);
});
it('the wax trembles for longer than half a second, and whoever stands there is only flat', () => {
  const w = inHall(0, HALL.at - 0.3);
  putSlow(w, DEN, { u: 41, s: 'stay' });
  strike(w);
  const said = hear(w, 2.4),
    t = (id: string) => said.find((e) => e.type === 'wax' && e.id === id)!.t;
  expect(t('let go') - t('swell')).toBeGreaterThan(0.6);
  expect(t('plop') - t('swell')).toBeGreaterThan(1);
  expect(roundOf(w)).toBe(0);
  putSlow(w, DEN, { u: 41, s: 'stay' });
  go(w, 2);
  expect(w.hero.mode).toBe('ground');
  expect(clay(w)).toBe(13);
});
it('one blow is one coat, however long it rings on', () => {
  const w = inHall(0, 37);
  putSlow(w, DEN, { u: HALL.at, s: 'stay' });
  strike(w);
  w.things.find((q) => q.def.id === boss.GREAT.id)!.data.left = 11;
  go(w, 9);
  expect(roundOf(w)).toBe(1);
});
it('by itself it comes by under the leaf again and again, and stops there long enough to be hit', () => {
  for (const round of [0, 1, 2]) {
    const w = inHall(round, 36);
    let under = 0,
      most = 0;
    for (let k = 0; k < 50 * 12; k++) {
      go(w, 1 / 12);
      under = Math.abs(slow(w).u - HALL.at) < boss.CATCH ? under + 1 / 12 : 0;
      most = Math.max(most, under);
    }
    expect(most).toBeGreaterThan(boss.TREMBLES + 3);
  }
});
it('it gapes long enough to run, and he comes out of it whole', () => {
  expect(GAPE).toBeGreaterThan(0.5);
  const w = inHall(0, 45);
  w.flags.combSide = -1;
  w.flags.combBasked = 1;
  putSlow(w, DEN, { u: 49, dir: -1, s: 'stay' });
  go(w, 6, {}, () => ridesIt(w, DEN.id));
  expect(ridesIt(w, DEN.id)).toBe(true);
  expect(clay(w)).toBe(13);
});
it('the falls trickle first, never run both at once for long, and leave more time than they take', () => {
  expect(TRICKLE).toBeGreaterThan(0.5);
  for (const f of boss.FALLS) expect(f.off).toBeGreaterThan(f.on * 2);
  // none in the first round, some in the second
  const ran = (round: number) => {
    const w = inHall(round);
    return go(w, 7, {}, () => boss.FALLS.some((f) => w.things.find((t) => t.def.id === f.id)!.data.run === 1));
  };
  expect(ran(0)).toBe(false);
  expect(ran(1)).toBe(true);
});
it('fast asleep it is not woken by clay or by him, and what shut the comb is open', () => {
  const w = inHall(2, 60);
  putSlow(w, DEN, { u: HALL.at, s: 'stay' });
  strike(w);
  go(w, 6);
  expect(isTucked(w)).toBe(true);
  to(w, 56);
  go(w, 0.05, { x: -1 });
  go(w, 0.05, { x: -1, throw: true });
  go(w, 4);
  expect(slow(w).s).toBe('sleep');
  go(w, 8, { x: 1 }, () => w.hero.u > LID.u1);
  expect(w.hero.u).toBeGreaterThan(LID.u1);
});
it('not past it before', () => {
  expect(
    everBy(
      () => inHall(2, 66),
      (q) => q.hero.u > LID.u1,
      { tries: 12, secs: 8, squash: 0.3 },
    ),
  ).toBe(false);
});
it.each(SIZES)('the shelf over the set drop: %i pinches', (size) => {
  const w = alone(level, 24, 3.4, size),
    step = w.things.find((t) => t.def.id === 'combdrop')!;
  for (let n = 0; n < 6 && !w.prints.length; n++) {
    to(w, 25);
    go(w, 9, {}, () => step.on > 0.98);
    go(w, 0.2);
    hopTo(w, 26.8);
    hopTo(w, 24.4);
    to(w, 23.4);
    go(w, 1, { squash: true });
  }
  expect(w.prints).toEqual(['print-comb1']);
});
it.each(SIZES)('the nook over its bed, off its back: %i pinches', (size) => {
  const w = inHall(0, 66, size);
  for (let n = 0; n < 5 && !w.prints.length; n++) {
    putSlow(w, DEN, { u: 69, y: HALL.y, dir: 1, s: 'stay' });
    w.flags.combSide = 1;
    w.flags.combRest = 0;
    to(w, 66.2);
    hopTo(w, 68.6);
    springTo(w, 70.2);
    go(w, 0.6, { squash: true });
    to(w, 70.8);
    go(w, 0.8, { squash: true });
  }
  expect(w.prints).toEqual(['print-comb2']);
});
it('with any buttons at all he gets to the hollow, or is still trying: nowhere does he stay lost', () => {
  const w = alone(level);
  wayIn(w);
  expect(w.hero.y).toBeGreaterThan(RIM.y - 0.2);
  // nobody is in the leaf's way for good, and with nothing pressed nothing is lost
  go(w, 5, { x: 1 }, () => w.hero.u > 40);
  go(w, 90);
  expect(clay(w)).toBe(13);
  expect(['ground', 'air', 'held']).toContain(w.hero.mode);
});
