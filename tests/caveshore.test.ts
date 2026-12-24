import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import * as cave from '../src/journey/places/cave/level';
import * as shore from '../src/journey/places/shore/level';
import { groundUnder } from '../src/journey/materials/contact';
import { solveShore } from './shoreplayer';

/** Holds right (and jumps when he stands still) until `till`, for at most so long; lets go while the cave's big one looks. */
const right = (w: World, secs: number, till: () => boolean) => {
  let still = 0,
    last = 0;
  for (let k = 0; k < secs * 120 && !till(); k++) {
    still = Math.abs(w.hero.u - last) < 0.002 ? still + 1 : 0;
    last = w.hero.u;
    if (cave.isWatched(w)) still = 0;
    step(w, { ...noInput(), x: cave.isWatched(w) ? 0 : 1, jump: still > 60 });
    if (still > 100) still = 0;
    w.events = [];
  }
};

describe('the cave and the shore', () => {
  for (const size of [1, 5, 13])
    it(`are walked from the crack to the cup at size ${size}`, () => {
      const w = createWorld(journey([cave.level, shore.level]));
      w.hero.size = size;
      right(w, 20, () => w.hero.shell === 'shore');
      expect(w.hero.shell).toBe('shore');
      expect(solveShore(w)).toBe(true);
      expect(homeOf(w)).toBe(1);
      expect(w.flags.brought).toBe(size);
    });
  it('lights one, two or three stalks by what he brought, never none: three only for all of him', () => {
    expect([1, 5, 8, 9, 12, 13].map(shore.stalksFor)).toEqual([1, 1, 1, 2, 2, 3]);
  });
  it('finds the ground under him for his shadow', () => {
    const w = createWorld(journey([shore.level]));
    expect(groundUnder(shore.shell, w, 0, 1)).toBeCloseTo(0.01, 1);
    expect(groundUnder(shore.shell, w, 4, 0)).toBeCloseTo(-0.28);
    expect(groundUnder(cave.shell, w, 5.7, -0.98)).toBeCloseTo(-0.98);
    expect(groundUnder(shore.shell, w, 40, 0)).toBe(-99);
  });
});
