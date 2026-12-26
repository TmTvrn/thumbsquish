/** Through the Old Root: the slow one eats its way through, and he goes with it. */
import { expect, it } from 'vitest';
import * as gnaw from '../src/journey/places/gnaw/level';
import { GAPE, putSlow, ridesIt, slowOf } from '../src/journey/wax/slow';
import { go, to } from './players/hands';
import { ride, solve } from './players/gnaw';
import { hopTo } from './players/pulling';
import { alone, clay, hear, SIZES } from './waxbox';

const { DEN, ID, LEG, Y, legOf, level } = gnaw;
/** Further on: it stands there already. */
const later = (leg: number, slow: [number, number], his: [number, number], size = 13) => {
  const w = alone(level, his[0], his[1], size);
  w.flags.gnawLeg = leg;
  putSlow(w, DEN, { u: slow[0], y: slow[1], s: 'stay' });
  return w;
};

it.each(SIZES)('can be done with %i pinches', (size) => {
  const w = alone(level, -7, 0, size);
  expect(solve(w)).toBe(true);
  expect(clay(w)).toBe(size);
});
it('it gapes for more than half a second before it shuts on him, and spits him onto its back, whole', () => {
  const w = alone(level, 7.2, 0),
    said = hear(w, 6, { x: -0.3 }, (q) => ridesIt(q, ID)),
    t = (id: string) => said.find((e) => e.type === 'slow' && e.id === id)!.t;
  expect(GAPE).toBeGreaterThan(0.5);
  expect(t('snap') - t('gape')).toBeGreaterThan(0.6);
  expect(ridesIt(w, ID)).toBe(true);
  expect(clay(w)).toBe(13);
});
it('who runs when it gapes gets away', () => {
  const w = alone(level, 7.2, 0);
  hear(w, 2, { x: -1 }, (q) => slowOf(q, ID).s === 'gape');
  const said = hear(w, 1, { x: 1 });
  expect(said.some((e) => e.id === 'spit')).toBe(false);
  expect(w.hero.mode).not.toBe('held');
});
it('clay before its nose wakes it, and comes home again', () => {
  const w = alone(level, 7.4, 0);
  go(w, 0.03, { x: -1 });
  go(w, 0.05, { y: -1, throw: true });
  const said = hear(w, 9);
  expect(said.some((e) => e.type === 'slow' && e.id === 'burp')).toBe(true);
  expect(slowOf(w, ID).s).not.toBe('sleep');
  expect(w.hero.size).toBe(13);
});
it.each(SIZES)('the shelf over its nose is reached from its back: %i pinches', (size) => {
  const w = alone(level, 0, 0, size);
  ride(w, 3, () => ridesIt(w, ID) && w.hero.u > 3.5, 0.8);
  hopTo(w, 5.8);
  expect(w.hero.on).toBe('gnawperch');
  to(w, 6.4);
  go(w, 0.3);
  go(w, 1, { squash: true });
  expect(w.prints).toEqual(['print-gnaw1']);
});
it.each(SIZES)('down the cleft it opens the hollow beside it, and brings him up again: %i pinches', (size) => {
  const w = later(LEG.knot, [49.5, 0], [48.5, 1.4], size);
  go(w, 0.5);
  if (size > 1) {
    // a pinch over its nose, down into the cleft
    to(w, 50);
    go(w, 0.05, { x: 1 });
    for (let n = 0; n < 3 && !w.chunks.some((l) => l.y < -1); n++) {
      go(w, 0.05, { throw: true });
      go(w, 1.3);
    }
  } else go(w, 3, { x: 1 }, () => w.hero.y < -3 && !!w.hero.on);
  go(w, 14, {}, () => !!w.flags.gnawNosed);
  expect(w.flags.gnawNosed).toBe(1);
  go(w, 2);
  for (let n = 0; n < 4 && !w.prints.length; n++) {
    go(w, 3, { x: 1 }, () => w.hero.u > 56);
    go(w, 0.8, { squash: true });
  }
  expect(w.prints).toEqual(['print-gnaw2']);
  // and out of there again
  ride(w, 25, () => w.hero.y > 1 && ridesIt(w, ID));
  expect(w.hero.y).toBeGreaterThan(1);
  expect(clay(w)).toBe(size);
});
it('fallen into the dark he is back at once, and it waits for him there', () => {
  const w = later(LEG.over, [27, 0], [22, 0]);
  w.check = { shell: 'gnaw', u: 13.2, y: 0 };
  go(w, 5, {}, () => w.hero.on === 'gnawfloor');
  expect(w.hero.u).toBeLessThan(19);
  expect(legOf(w)).toBe(LEG.first);
  expect(slowOf(w, ID).u).toBeLessThan(17);
});
it('without a ridge for it, it heaves itself up the bank all the same', () => {
  const w = later(LEG.wax, [39.2, Y.over], [16, Y.bank]);
  expect(go(w, 40, {}, () => legOf(w) === LEG.bank || w.hero.mode === 'held')).toBe(true);
});
it('left at the bottom of a shaft he is fetched', () => {
  const up = later(LEG.knot, [49.5, Y.over], [44, 0]);
  up.flags.gnawTo = 1;
  go(up, 9, {}, () => slowOf(up, ID).y < 0.1);
  expect(slowOf(up, ID).y).toBeLessThan(0.1);
  const last = later(LEG.last, [8.7, Y.half], [4, Y.bank]);
  last.flags.gnawAt = 3;
  go(last, 12, {}, () => slowOf(last, ID).y < Y.bank + 0.1);
  expect(slowOf(last, ID).y).toBeLessThan(Y.bank + 0.1);
});
