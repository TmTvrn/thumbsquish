import { expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import { journey } from '../src/journey/level';
import * as chase from '../src/journey/places/chase/level';
import * as crown from '../src/journey/places/crown/level';

/** The pot's way down, pouring over the edge of a ring, once took him through any rock wider than 2.5 and out of the world. */
it.each([
  ['chase', chase.level, 18.5, 1.6],
  ['chase', chase.level, 53.5, 1.6],
  ['crown', crown.level, 12.4, 1.6],
] as const)('lying flat on a rock he stays on it (%s)', (id, level, u, y) => {
  const w = createWorld(journey([level]));
  Object.assign(w.hero, { shell: id, u, y });
  const said: string[] = [];
  for (let k = 0; k < 4 * 120; k++) {
    step(w, { ...noInput(), squash: k > 60, y: k > 60 ? -1 : 0 });
    said.push(...w.events.map((e) => e.type));
    w.events = [];
  }
  expect(said).not.toContain('pour');
  expect(said).not.toContain('lost');
  expect(w.hero.y).toBeGreaterThan(y - 0.3);
});
