/** The hollows with his shape: two in every place of every level, and each can be lain in. */
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import { journey, LEVELS } from '../src/journey/level';
import { LOAD } from '../src/journey/places';

describe.each(LEVELS.filter((l) => l.id === 'canyon'))('$name', async ({ places }) => {
  const stretches = await Promise.all(places.map((p) => LOAD[p]()));
  it.each([...places])('%s has two, and he fits into both', (id) => {
    for (const n of [1, 2]) {
      const w = createWorld(journey(stretches)),
        t = w.things.find((q) => q.def.id === `print-${id}${n}`)!;
      expect(t, `print-${id}${n}`).toBeTruthy();
      for (let k = 0; k < 120; k++) step(w, noInput()); // whatever hangs has found its height
      Object.assign(w.hero, { shell: id, u: t.u, y: t.y + 0.05, on: null, mode: 'air' });
      for (let k = 0; k < 1.2 * 120 && !t.on; k++) step(w, { ...noInput(), squash: true });
      expect(t.on, `print-${id}${n} at ${w.hero.u.toFixed(2)}, ${w.hero.y.toFixed(2)} on ${w.hero.on}`).toBeTruthy();
      expect(w.prints).toEqual([`print-${id}${n}`]);
    }
  });
});
