/** The Peepholes: what moves is seen, whoever keeps still is not, a pinch shuts the eye, and in the end its stalk is the bridge. */
import { expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import { journey } from '../src/journey/level';
import { AIMS, BEARS, doing, GONE, HIGH, HOLES, level, LOOKS, LOW, MID, SHUT, STUCK } from '../src/journey/places/peep/level'; // prettier-ignore
import { level as climb } from '../src/journey/places/climb/level';
import { go, to } from './players/hands';
import { poke, solve } from './players/peep';

const start = (size = 13, at = level.start) => {
  const w = createWorld(journey([{ ...level, start: at }, climb]));
  w.hero.size = size;
  return w;
};
const looks = (w: ReturnType<typeof start>) => {
  go(w, 9, {}, () => doing(w) === LOOKS);
  expect(doing(w)).toBe(LOOKS);
};
it.each([13, 8, 4, 1])('all the way through with %i pinches', (size) => {
  const w = start(size);
  expect(solve(w), `${w.hero.u.toFixed(1)}, ${w.hero.y.toFixed(1)} on ${w.hero.on}`).toBe(true);
  expect(w.t).toBeLessThan(150);
  expect(w.flags.pe_bumps ?? 0).toBeLessThan(4);
});
it('whoever keeps still is not seen, and it goes away; whoever moves is shaken back, and loses nothing', () => {
  const w = start(13, { u: 2, y: 0.05 });
  looks(w);
  go(w, 3, {}, () => doing(w) === GONE);
  expect(doing(w)).toBe(GONE);
  expect(w.flags.pe_bumps ?? 0).toBe(0);
  looks(w);
  go(w, 1, { x: 1 }, () => !!w.flags.pe_bumps);
  expect(w.flags.pe_bumps).toBe(1);
  go(w, 1.5);
  expect(w.hero.u).toBeCloseTo(HOLES[0].back!, 0);
  expect(w.hero.size).toBe(13);
});
it('the third one stays until it has a pinch in it, and comes back', () => {
  const w = start(13, { u: 15, y: 0.05 });
  to(w, 15.4);
  looks(w);
  go(w, 12);
  expect(doing(w)).toBe(LOOKS);
  expect(poke(w)).toBe(true);
  go(w, 3);
  expect(doing(w)).toBe(SHUT);
  go(w, 2);
  expect(doing(w)).toBe(LOOKS);
});
it('the lift: too heavy it stays, lighter it goes past the eye, which does not see who only stands', () => {
  const heavy = start(13, { u: 44.2, y: MID + 0.05 });
  go(heavy, 6);
  expect(heavy.hero.y).toBeLessThan(MID + 0.1);
  const w = start(BEARS, { u: 44.2, y: MID + 0.05 });
  go(w, 9);
  expect(w.hero.y).toBeGreaterThan(HIGH - 0.1);
  expect(w.flags.pe_bumps ?? 0).toBe(0);
});
it('at the last hole it comes in and is stuck, he walks over, and then it is gone', () => {
  const w = start(13, { u: 66.3, y: HIGH + 0.05 });
  go(w, 4, {}, () => doing(w) === LOOKS);
  to(w, 68);
  go(w, 2, {}, () => doing(w) === AIMS);
  go(w, 2, {}, () => doing(w) === STUCK);
  go(w, 1.2);
  expect(w.groups.pe_stalk.dy).toBeCloseTo(0, 1);
  to(w, 68.4);
  go(w, 0.3, { x: 1, jump: true });
  go(w, 5, { x: 1 }, () => w.hero.u > 81.5);
  expect(w.hero.u).toBeGreaterThan(81.4);
  expect(w.hero.y).toBeCloseTo(HIGH, 1);
  go(w, 1);
  expect(w.groups.pe_stalk.dy).toBeLessThan(-20);
});
it('down in the chasm there is a way up again', () => {
  const w = start(13, { u: 75, y: HIGH - 3.8 });
  go(w, 1);
  for (let n = 0; n < 12 && w.hero.y < HIGH - 0.05; n++) {
    go(w, 0.3, { x: -1, jump: true });
    go(w, 0.8, { x: -1 });
  }
  expect(w.hero.y).toBeGreaterThan(HIGH - 0.06);
});
it.each([13, 5, 1])('anything at all pressed for minutes, with %i pinches', (size) => {
  let seed = 23 + size;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const at of level.things.filter((t) => t.kind === 'check')) {
    const w = createWorld(journey([{ ...level, start: { u: at.u, y: at.y + 0.05 } }, climb])),
      h = w.hero;
    h.size = size;
    for (let n = 0; n < 60 && h.shell === level.id; n++) {
      const i: Partial<Input> = { ...noInput(), x: Math.round(rnd() * 2 - 1), jump: rnd() < 0.4, squash: rnd() < 0.2, throw: rnd() < 0.2 }; // prettier-ignore
      go(w, 0.1 + rnd() * 0.7, i);
      expect(Number.isFinite(h.u + h.y)).toBe(true);
      if (h.shell !== level.id) break;
      expect(h.y).toBeGreaterThan(LOW - 3);
      expect(h.u).toBeGreaterThan(-9.7);
      expect(h.u).toBeLessThan(88.1);
    }
  }
});
