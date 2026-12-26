/** Somebody presses anything, for minutes: he never leaves the world, never sits anywhere for good, no clay is lost, and nothing throws. */
import { describe, expect, it } from 'vitest';
import { level as tufts } from '../src/journey/places/tufts/level';
import { level as gusts } from '../src/journey/places/gusts/level';
import { level as threads } from '../src/journey/places/threads/level';
import { level as burrs } from '../src/journey/places/burrs/level';
import { level as nest } from '../src/journey/places/nest/level';
import { WAKES } from '../src/journey/places/nest/boss';
import type { World } from '../src/core/world';
import { clay, mash, put } from './players/felt-at';
import { floorOf } from './players/felt-floor';

/** Minutes for each size; more of them by hand: MASH=10 npx vitest run tests/felt-mash.test.ts */
const MINUTES = Number(process.env.MASH ?? 2);
/** Where he is set down, one after the other. */
const SPOTS: Record<string, [number, number][]> = {
  tufts: [
    [-7, 0.1],
    [30, -0.6],
    [55, -4.2],
    [62, -7.6],
    [73, -1.7],
    [82, 7.4],
    [90, -5.4],
  ],
  gusts: [
    [-7, 0.1],
    [7, -2.6],
    [20, 0.4],
    [36, 0],
    [44, 5.6],
    [70, 6.4],
    [76, 13],
    [85, 14],
  ],
  threads: [
    [-7, 0.1],
    [20, 0],
    [40, 0],
    [55, 0],
    [75, 0],
    [95, 0],
  ],
  burrs: [
    [-7, 0.1],
    [24, -1],
    [34, -2.4],
    [42, -2.4],
    [52, 5.5],
    [74, 5.5],
    [84, 5.5],
  ],
  nest: [
    [-7, 9],
    [14, 0],
    [26, 0],
    [36, 0],
  ],
};
const LEVELS = { tufts, gusts, threads, burrs, nest };
const inside = (w: World) => Number.isFinite(w.hero.u) && Number.isFinite(w.hero.y);

describe('pressing anything in the felt country', () => {
  for (const [id, level] of Object.entries(LEVELS))
    for (const size of [13, 5, 1])
      it(`${id}, ${size} of him`, () => {
        const spots = SPOTS[id],
          secs = (MINUTES * 60) / spots.length;
        spots.forEach(([u, y], n) => {
          const w = put(level)(u, floorOf(level, u, y), size),
            all = clay(w);
          if (id === 'nest' && n) {
            w.flags.ne_awake = WAKES;
            w.flags.ne_round = n - 1;
          }
          let still = 0;
          for (let t = 0; t < secs; t += 5) {
            const { low, far } = mash(w, 5, 1 + n * 977 + size * 31 + t * 7919);
            expect(inside(w)).toBe(true);
            expect(low, `${u}`).toBeGreaterThan(level.shell.floor - 3);
            still = far < 0.3 && w.hero.shell === id ? still + 5 : 0;
            expect(still, `at ${w.hero.u.toFixed(1)} ${w.hero.y.toFixed(1)}`).toBeLessThan(25);
          }
          expect(clay(w)).toBeGreaterThanOrEqual(size);
          expect(clay(w)).toBeLessThanOrEqual(Math.max(all, 13));
        });
      }, 240_000);
});
