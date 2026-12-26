/** Everything at once: somebody hammers on all the buttons for minutes, in every place of the salt, with all of his clay, some of it and one pinch. He never leaves the world, nothing holds him for good, and whoever takes over from him afterwards still gets there. */
import { describe, expect, it } from 'vitest';
import { step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import type { Stretch } from '../src/journey/level/stretch';
import { homeOf } from '../src/journey/level/cup';
import { level as flats } from '../src/journey/places/flats/level';
import { level as shells } from '../src/journey/places/shells/level';
import { level as crusts } from '../src/journey/places/crusts/level';
import { level as hush } from '../src/journey/places/hush/level';
import { level as polish } from '../src/journey/places/polish/level';
import { solve as solveFlats } from './players/flats';
import { solve as solveShells } from './players/shells';
import { solve as solveCrusts } from './players/crusts';
import { solve as solveHush } from './players/hush';
import { solve as solvePolish } from './players/polish';
import { callAll, go } from './players/hands';
import { enter } from './players/salt';

const PLACES: [Stretch, (w: World) => unknown][] = [
  [flats, solveFlats],
  [shells, solveShells],
  [crusts, solveCrusts],
  [hush, solveHush],
  [polish, solvePolish],
];
/** Seeded random numbers (mulberry32). */
const rngOf = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** How long he may be out of anybody's hands: lost, held, put away. */
const LONGEST = 12;

/** Hammers for so long, mostly to the right: that way there is more to break. */
function mash(w: World, id: string, secs: number, seed: number) {
  const rng = rngOf(seed),
    walls = w.level.shells[id].blocks ?? [],
    lo = Math.min(...walls.map((b) => b.u0)),
    hi = Math.max(...walls.map((b) => b.u1));
  let held: Partial<Input> = {},
    left = 0,
    away = 0;
  for (let k = 0; k < secs * 120 && w.hero.shell === id; k++) {
    if (--left < 0) {
      left = 4 + rng() * 80;
      held = {
        x: rng() < 0.55 ? 1 : rng() < 0.6 ? -1 : 0,
        jump: rng() < 0.4,
        squash: rng() < 0.25,
        throw: rng() < 0.2,
        call: rng() < 0.12,
      };
    }
    step(w, { ...noInput(), ...held });
    w.events = [];
    const h = w.hero;
    if (![h.u, h.y, h.vx, h.vy, h.size].every(Number.isFinite)) throw new Error(`not a number at ${w.t}`);
    if (h.shell !== id) break;
    if (h.u < lo || h.u > hi || h.y < -16 || h.y > 40) throw new Error(`out of the world: ${h.u}, ${h.y} at ${w.t}`);
    away = h.mode === 'lost' || h.mode === 'held' || h.mode === 'door' ? away + 1 / 120 : 0;
    if (away > LONGEST && !homeOf(w)) throw new Error(`${h.mode} for good at ${h.u}, ${h.y}`);
  }
}
describe.each(PLACES)('hammering in $id', (level, solve) => {
  it.each([13, 5, 1])('with %i pinches', { timeout: 60000 }, (size) => {
    const w = enter(level, size),
      isThrough = () => w.hero.shell !== level.id || homeOf(w) > 0;
    // in at the door, and then from wherever that led to
    for (let k = 0; k < 4 && !isThrough(); k++) {
      mash(w, level.id, 45, 100 * size + k);
    }
    // somebody else takes the buttons
    for (let k = 0; k < 4 && !isThrough(); k++) {
      go(w, 3);
      callAll(w);
      solve(w);
    }
    expect(isThrough(), `${w.hero.u.toFixed(1)}, ${w.hero.y.toFixed(1)}`).toBe(true);
  });
});
