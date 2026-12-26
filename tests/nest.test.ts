/** The Nest: the big one, wound up in its own thread. It can be beaten, at every size; what goes wrong costs little; and the end of the level. */
import { describe, expect, it } from 'vitest';
import { burrOf } from '../src/journey/felt/burrs';
import { homeOf } from '../src/journey/level/cup';
import {
  BIG,
  BREATH,
  C,
  isAwake,
  isBound,
  isReeling,
  isWon,
  LOOP,
  roundOf,
  WAKES,
} from '../src/journey/places/nest/boss';
import { level, LOW, TOP } from '../src/journey/places/nest/level';
import { breathOf, WARN } from '../src/journey/felt/rules';
import { isGone } from '../src/rules';
import { clay, mash, put } from './players/felt-at';
import { go, to } from './players/hands';
import { pull, solve, toNiche, toPerch, turn } from './players/nest';

const at = put(level);
/** In its nest, with so many turns round it already. */
const round = (n: number, u = 15.5, y = 0, size = 13) => {
  const w = at(u, y, size);
  w.flags.ne_awake = WAKES;
  w.flags.ne_round = n;
  if (n === 3) burrOf(w, BIG).phase = 'tied';
  go(w, 0.1);
  return w;
};

describe('the way', () => {
  it('can be done, and he is home with all of him', () => {
    const w = at(-8, TOP);
    expect(solve(w)).toBe(true);
    expect(homeOf(w)).toBe(1);
    expect(w.flags.brought).toBe(13);
  });
  it.each([8, 4, 1])('can be done when %i pinches are all there is of him', (size) => {
    expect(solve(at(-8, TOP, size))).toBe(true);
  });
  it('nothing begins before it has looked at him', () => {
    const w = at(13, 0);
    to(w, 15.6);
    go(w, 1);
    expect(isAwake(w)).toBe(false);
    expect(burrOf(w, BIG).phase).toBe('rest');
    go(w, 1.5);
    expect(isAwake(w)).toBe(true);
  });
  it('is not won by standing, nor by running to the right', () => {
    const w = at(13, 0);
    go(w, 40, { x: 1 });
    expect(isWon(w)).toBe(false);
    expect(w.flags.gone).toBeUndefined();
  });
});
describe('each round adds something', () => {
  it('its breath, in the second, which is seen before it comes', () => {
    expect(WARN).toBeGreaterThan(0.5);
    for (const n of [0, 1, 2]) {
      const w = round(n);
      expect(w.flags.ne_wind, `round ${n}`).toBe(n === 1 ? 1 : 0);
    }
    expect(breathOf(BREATH[0], BREATH[0].period - 0.5).warn).toBeGreaterThan(0.3);
  });
  it('a hole in the floor, in the third: without a coat he falls through, and gets out again', () => {
    const w = round(2, 26, LOW + 2);
    go(w, 0.8);
    expect(w.hero.y).toBeCloseTo(LOW, 1);
    go(w, 1.5);
    expect(isGone(w, 'ne_floor-5')).toBe(true);
    // (its hook may have him now and then)
    for (let n = 0; n < 40 && w.hero.y < -0.1; n++) {
      if (w.hero.mode === 'held') go(w, 0.1, { squash: true });
      go(w, 0.8, { x: w.hero.u < 22.7 ? -1 : Math.sign(22.4 - w.hero.u), jump: n % 2 === 0 });
    }
    expect(w.hero.y).toBeGreaterThan(-0.1);
  });
  it.each([0, 1, 2])('round %i can be done from either side', (n) => {
    for (const u of [15.4, 36.7]) {
      const w = round(n, u);
      expect(turn(w), `from ${u}`).toBe(true);
      expect(roundOf(w)).toBe(n + 1);
    }
  });
  it('what he has wound stays wound when he is lost', () => {
    const w = round(1);
    w.hero.mode = 'lost';
    w.hero.modeT = 0;
    go(w, 2);
    expect(roundOf(w)).toBe(1);
    expect(isReeling(w)).toBe(false);
    expect(turn(w)).toBe(true);
  });
});
describe('the end', () => {
  it('any clay at all pulls it up, and the floor and the hollow are there', () => {
    for (const size of [13, 1]) {
      const w = round(3, 36, 0, size);
      expect(isBound(w)).toBe(true);
      expect(pull(w)).toBe(true);
      expect(isGone(w, 'ne_floor-5')).toBe(false);
      go(w, 9, { x: -1 }, () => w.hero.act === 'home');
      expect(Math.abs(w.hero.u - C.u)).toBeLessThan(1);
    }
  });
  it('the last hole is shut until he has been home', () => {
    const w = round(3, LOOP.u);
    go(w, 6, { x: 1 });
    expect(w.flags.gone).toBeUndefined();
    expect(w.hero.mode).not.toBe('door');
  });
});
describe('keepsakes', () => {
  it('one is in the side of the shaft, under where he came in', () => expect(toNiche(at(-8, TOP))).toBe(true));
  it('one is high up, for somebody who has left most of himself behind', () => {
    const w = round(3, 38);
    expect(toPerch(w)).toBe(true);
  });
});
it('pressing anything anywhere never walls him in, and none of him is lost', () => {
  for (const n of [0, 1, 2, 3])
    for (const [u, y] of [
      [2, 0],
      [16, 0],
      [26, LOW],
      [36, 0],
    ] as const)
      for (const seed of [1, 2]) {
        const w = round(n, u, y),
          { far } = mash(w, 14, seed * 37 + u);
        expect(far, `${n} ${u} ${seed}`).toBeGreaterThan(1.5);
        expect(clay(w), `${n} ${u} ${seed}`).toBe(13);
      }
});
