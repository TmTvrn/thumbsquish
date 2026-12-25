/** A-12: Every place at 13, 8, 4, and 1 pinches. Verifies solvability and pins known small-size lock-ins. */
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { journey, ORDER } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import { go } from './players/hands';
import { KNOWN_LOCKINS, placeHeroAtSize, SIZE_PLAYERS, SIZES } from './players/sizes';

describe('every place at every size (13, 8, 4, 1)', async () => {
  const mods = await Promise.all(ORDER.map((id) => import(`../src/journey/places/${id}/level.ts`)));
  const stretches = mods.map((m) => m.level);
  for (let idx = 0; idx < ORDER.length; idx++) {
    const id = ORDER[idx];
    const st = stretches[idx];
    const worldLevel = journey(idx < ORDER.length - 1 ? [st, stretches[idx + 1]] : [st]);
    for (const size of SIZES) {
      const key = `${id}:${size}`;
      const locked = KNOWN_LOCKINS.has(key);
      it(`${id} at ${size} pinch${size === 1 ? '' : 'es'}${locked ? ' (known lock-in)' : ''}`, () => {
        const w = createWorld(worldLevel);
        placeHeroAtSize(w, id, st.start, undefined, size);
        go(w, 1.2);
        const ok = SIZE_PLAYERS[id](w);
        const cleared = idx < ORDER.length - 1 ? ok && w.hero.shell === ORDER[idx + 1] : ok && homeOf(w) >= 1;
        if (locked) {
          expect(cleared, `expected ${key} to remain locked unless rules were relaxed`).toBe(false);
        } else {
          expect(
            cleared,
            `${id} at size ${size} ended at shell=${w.hero.shell} u=${w.hero.u.toFixed(1)} y=${w.hero.y.toFixed(1)}`,
          ).toBe(true);
        }
      });
    }
  }
});
