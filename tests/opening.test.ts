import { expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { comeBack } from '../src/rules/hero/trouble';
import { mindOf } from '../src/rules/mind';
import { noInput, type Input } from '../src/core/input';
import { journey } from '../src/journey/level';
import { AT, beginOpening, openingOf } from '../src/journey/level/opening';
import * as canyon from '../src/journey/places/canyon/level';

const begin = () => {
  const w = createWorld(journey([canyon.level]));
  beginOpening(w);
  return w;
};
const run = (w: ReturnType<typeof begin>, secs: number, i: Partial<Input> = {}) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    said.push(...w.events.map((e) => e.type));
    w.events = [];
  }
  return said;
};
it('squishes him once, costs him nothing, and lets go of him and the picture', () => {
  const w = begin(),
    said = run(w, 6);
  expect(said.filter((s) => s === 'splat')).toHaveLength(1);
  expect(w.hero.size).toBe(w.hero.max);
  expect(w.hero.mode).toBe('ground');
  expect(w.hero.u).toBeCloseTo(AT, 0);
  expect(w.shot).toBeNull();
  expect(openingOf(w)).toBe(0);
});
it('is over sooner for somebody who cannot wait', () => {
  const w = begin();
  run(w, 2, { x: 1 });
  expect(w.hero.mode).not.toBe('held');
});
it('can be left through the pause screen', () => {
  const w = begin();
  run(w, 2.3);
  comeBack(w, mindOf(w));
  run(w, 5);
  expect(w.hero.mode).toBe('ground');
  expect(w.shot).toBeNull();
});
