/** Whoever floats in high, however light, comes down where the way out takes him: nobody lands beyond it and pushes at a wall. */
import { expect, it } from 'vitest';
import { level as gusts } from '../src/journey/places/gusts/level';
import { level as threads } from '../src/journey/places/threads/level';
import { level as tufts } from '../src/journey/places/tufts/level';
import { put } from './players/felt-at';
import { go } from './players/hands';

it.each([tufts, gusts, threads].flatMap((l) => [13, 4, 1].map((size) => [l.id, size, l] as const)))(
  '%s, %i pinches',
  (_, size, level) => {
    const w = put(level)(level.out!.u - 2, level.out!.y + 5, size);
    w.flags.fluff = 1;
    expect(go(w, 9, { x: 1, jump: true }, () => w.hero.shell === 'after')).toBe(true);
  },
);
