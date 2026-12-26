/** The last morning: the foot sees him in time, the others come along, and it ends by itself. */
import { expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { journey } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import { BURR, burrAt, CUP, endOf, FOOT, GONE, footAt, footOf, level, LONG, PUTS, SLOW, slowAt, sunOf } from '../src/journey/places/dawn/level'; // prettier-ignore
import { go } from './players/hands';
import { solve } from './players/dawn';

const start = (size: number, at = level.start) => {
  const w = createWorld(journey([{ ...level, start: at }], true));
  w.hero.size = size;
  return w;
};
it.each([13, 5, 1])('up the hill with %i pinches, and everybody comes', (size) => {
  const w = start(size);
  expect(solve(w), `${w.hero.u.toFixed(1)}, ${w.hero.y.toFixed(1)} on ${w.hero.on}`).toBe(true);
  expect(w.t).toBeLessThan(70);
  go(w, 11);
  expect(sunOf(w)).toBe(1);
  expect(slowAt(w)).toBeGreaterThan(CUP.u - 6);
  expect(burrAt(w)).toBeGreaterThan(CUP.u - 3);
  expect(w.flags.gone ?? 0).toBe(0);
  go(w, LONG, {}, () => !!w.flags.gone);
  expect(w.flags.gone).toBe(1);
  expect(endOf(w)).toBeGreaterThan(LONG - 1);
});
it('the foot comes to a stop above him, and is put down beside him', () => {
  for (let t = 0; t <= GONE; t += 0.02) {
    const [u, y] = footAt(t);
    if (Math.abs(u - FOOT) < 2.4) expect(y, `${t}`).toBeGreaterThan(1.6);
  }
  const w = start(13, { u: FOOT - 1, y: 1 });
  go(w, 1, { x: 1 }, () => footOf(w) > 0);
  go(w, 10, { x: 1 }, () => footOf(w) > PUTS + 0.4);
  expect(w.hero.size).toBe(13);
  expect(w.hero.mode).not.toBe('held');
});
it('it wakes when he has gone over it, and he can always go back', () => {
  const w = start(13, { u: 19, y: 1 });
  expect(slowAt(w)).toBe(SLOW.u);
  go(w, 8);
  expect(slowAt(w)).toBeGreaterThan(SLOW.u);
  go(w, 12, { x: -1 });
  expect(w.hero.u).toBeLessThan(-12);
  expect(homeOf(w)).toBe(0);
  expect(burrAt(w)).toBe(BURR);
});
