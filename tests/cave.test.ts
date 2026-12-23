import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import * as cave from '../src/journey/places/cave/level';
import * as shore from '../src/journey/places/shore/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';

const { BORED, WATCH } = cave;
const come = (size = JOURNEY_PINCHES): World => {
  const w = createWorld(journey([cave.level, shore.level]));
  w.hero.size = size;
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
/** So long (or until `till`) with these keys; says what happened. */
const run = (w: World, secs: number, i: (w: World) => Partial<Input> = () => ({}), till = () => false) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120 && !till(); k++) {
    step(w, { ...noInput(), ...i(w) });
    for (const e of w.events) said.push(e.type);
    w.events = [];
  }
  return said;
};
const gone = (w: World) => w.hero.shell !== 'cave';
/** Right, and quite still while something looks. */
const sensibly = (w: World) => ({ x: cave.isWatched(w) ? 0 : 1 });

describe('inside the rock, something looks in', () => {
  for (const size of [1, 5, 13]) {
    it(`is not walked through by holding right, at size ${size}`, () => {
      const w = come(size);
      let far = -9;
      const said = run(w, 30, (q) => {
        far = Math.max(far, q.hero.u);
        return { x: 1 };
      });
      expect(gone(w)).toBe(false);
      expect(far).toBeLessThan(WATCH.sill);
      expect(said.filter((s) => s === 'hurt').length).toBeGreaterThan(2);
      expect(w.hero.size).toBe(size);
      expect(clay(w)).toBe(size);
    });
    it(`is crossed by keeping still when it looks, at size ${size}`, () => {
      const w = come(size);
      const said = run(w, 12, sensibly, () => gone(w));
      expect(w.hero.shell).toBe('shore');
      expect(said).not.toContain('hurt');
      expect(w.t).toBeLessThan(8);
      expect(w.hero.size).toBe(size);
      expect(w.shot).toBe(null);
    });
    it(`can still be crossed after many bumps, from wherever he is, at size ${size}`, () => {
      for (const keys of [{ x: 1 }, { x: 1, jump: true }, { x: 1, squash: true }, { x: -1 }]) {
        const w = come(size);
        let k = 0;
        run(w, 9, () => ({ ...keys, jump: !!keys.jump && k++ % 90 < 50 }));
        run(w, 4); // lets go: it loses interest
        expect(w.flags.eye).toBe(BORED);
        run(
          w,
          12,
          () => ({ x: 1 }),
          () => gone(w),
        );
        expect(w.hero.shell).toBe('shore');
        expect(w.hero.size).toBe(size);
      }
    });
  }
  it('shakes him back towards the crack, never into the wall or out of the place', () => {
    const w = come(1);
    run(
      w,
      3,
      () => ({ x: 1 }),
      () => !!w.flags.bumps,
    );
    expect(w.flags.bumps).toBe(1);
    run(w, 0.7);
    expect(w.hero.u).toBeCloseTo(WATCH.back, 0);
    expect(w.hero.y).toBeCloseTo(0, 1);
  });
  it('leaves thrown clay his, to call back, while it looks', () => {
    const w = come();
    run(w, 1);
    run(w, 0.05, () => ({ throw: true }));
    run(w, 3);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
    run(w, 0.05, () => ({ call: true }));
    run(w, 3);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
  it('does not look when he is set down further in', () => {
    const w = createWorld(journey([{ ...cave.level, start: { u: 0, y: 0.1 } }]));
    run(w, 3);
    expect(cave.isWatched(w)).toBe(false);
    expect(w.shot).toBe(null);
  });
});
