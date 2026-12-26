/** The Stamp Steps: what is driven in here comes up there, for every size of him, and nobody is ever shut in. */
import { expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { CLIFF, driven, HALL, level, TWINS } from '../src/journey/places/steps/level';
import { level as rope } from '../src/journey/places/rope/level';
import { go, to } from './players/hands';
import { slam, solve } from './players/steps';

const start = (size = 13, at = level.start) => {
  const w = createWorld(journey([{ ...level, start: at }, rope]));
  w.hero.size = size;
  return w;
};
it.each([13, 8, 4, 1])('all the way through with %i pinches', (size) => {
  const w = start(size);
  expect(solve(w), `${w.hero.u.toFixed(1)}, ${w.hero.y.toFixed(1)} on ${w.hero.on}`).toBe(true);
  expect(w.t).toBeLessThan(75);
});
const on = (id: string, size = 13): World => {
  const b = level.shell.blocks.find((q) => q.id === id)!,
    w = start(size, { u: (b.u0 + b.u1) / 2, y: b.y1 + 0.05 });
  go(w, 0.4);
  return w;
};
it('a stone goes in only under a hard landing, and its twin comes up', () => {
  const w = on('st_a1');
  go(w, 0.3, { jump: true });
  go(w, 1.5);
  expect(driven(w, 'one')).toBe(0);
  slam(w);
  expect(driven(w, 'one')).toBeCloseTo(0.5);
  slam(w);
  expect(driven(w, 'one')).toBe(1);
  go(w, 1);
  expect(w.groups.st_a1.dy).toBeCloseTo(-TWINS[0].down, 1);
  expect(w.groups.st_b1.dy).toBeCloseTo(TWINS[0].up, 1);
  go(w, 20);
  expect(driven(w, 'one'), 'the first two stay as they are').toBe(1);
});
it('on the high ledge the clay creeps back, after a while', () => {
  const w = on('st_a2');
  slam(w);
  go(w, 2);
  expect(driven(w, 'two')).toBe(1);
  go(w, 7);
  expect(driven(w, 'two')).toBe(0);
});
it('out of the pit, the cap throws anybody', () => {
  for (const size of [13, 5, 1]) {
    const w = start(size, { u: 32, y: 4.3 });
    go(w, 0.4);
    // hopping about on it, always to the left
    go(w, 6, { x: -1 }, () => w.hero.u < 28.6);
    for (let n = 0; n < 12 && w.hero.on !== 'st_cliff'; n++) {
      go(w, 1.3, { x: -1, jump: true }, () => w.hero.on === 'st_cliff');
      go(w, 0.1, { x: 0 });
    }
    expect(w.hero.y, `${size}`).toBeCloseTo(CLIFF, 1);
  }
});
it('down the chimney whoever only waits does not go: every blow is a step down', () => {
  const w = on('st_a3'),
    down: number[] = [];
  for (let n = 0; n < 4; n++) {
    slam(w);
    go(w, 0.6);
    down.push(w.hero.y);
  }
  for (let n = 1; n < 4; n++) expect(down[n]).toBeLessThan(down[n - 1] - 1);
  go(w, 1);
  to(w, 45);
  expect(w.hero.u).toBeCloseTo(45, 0);
});
it('the stone in the hall is too high for a jump and even for a spring', () => {
  const w = start(13, { u: 53.4, y: HALL + 0.05 });
  go(w, 0.4);
  go(w, 0.3, { squash: true });
  go(w, 2, { x: 1, jump: true });
  expect(w.hero.on).not.toBe('st_a4');
});
it.each([13, 5, 1])('anything at all pressed for minutes, with %i pinches', (size) => {
  let seed = 11 + size;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const at of [level.start, ...level.things.filter((t) => t.kind === 'check').slice(1)]) {
    const w = createWorld(journey([{ ...level, start: { u: at.u, y: at.y + 0.05 } }])),
      h = w.hero;
    h.size = size;
    let i: Partial<Input> = {},
      hold = 0;
    for (let k = 0; k < 60 * 120; k++) {
      if (hold-- <= 0) {
        hold = 3 + Math.floor(rnd() * 60);
        i = { x: rnd() < 0.5 ? 1 : rnd() < 0.7 ? -1 : 0, jump: rnd() < 0.45, squash: rnd() < 0.35, throw: rnd() < 0.2, call: rnd() < 0.1 }; // prettier-ignore
      }
      step(w, { ...noInput(), ...i });
      w.events = [];
      if (!Number.isFinite(h.u + h.y) || h.u < -13 || h.u > 81 || h.y < -7 || h.y > 40)
        expect.fail(`out of it from ${at.u}: ${h.u.toFixed(1)}, ${h.y.toFixed(1)} at ${w.t.toFixed(1)}`);
    }
  }
});
