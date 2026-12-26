/** The last fight for somebody whose thumbs are late: whatever he does he does up to a fifth of a second too long, each time a little differently. He needs a few more tries, not another afternoon. */
import { expect, it, vi } from 'vitest';
import type { Input } from '../src/core/input';
import type { World } from '../src/core/world';

const late = vi.hoisted(() => ({ seed: 1, most: 0, key: '', last: null as unknown }));
vi.mock('../src/rules', async (real) => {
  const m = await real<typeof import('../src/rules')>();
  return {
    ...m,
    step: (w: World, i: Input) => {
      const key = JSON.stringify(i);
      if (key !== late.key) {
        late.key = key;
        late.seed = (late.seed * 48271) % 2147483647;
        for (let n = Math.floor((late.seed / 2147483647) * late.most); n > 0 && late.last; n--)
          m.step(w, late.last as Input);
      }
      late.last = i;
      return m.step(w, i);
    },
  };
});
import { isTucked } from '../src/journey/places/comb/boss';
import { level } from '../src/journey/places/comb/level';
import { coat } from './players/comb';
import { alone } from './waxbox';

it.each([
  [12, 6],
  [24, 12],
])('up to %i steps late, three coats in %i tries', (most, tries) => {
  for (let seed = 1; seed <= 6; seed++) {
    Object.assign(late, { most: 0, key: '', last: null });
    const w = alone(level, 37, 2);
    Object.assign(late, { most, seed: seed * 7919 });
    let n = 0;
    for (; n < tries && !isTucked(w); n++) coat(w);
    expect(isTucked(w)).toBe(true);
  }
});
