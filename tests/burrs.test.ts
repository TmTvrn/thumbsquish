/** Burr Hollow: hooks that see what moves. The way, what a burr sees and what it does not, both keepsakes, and nowhere to be stuck. */
import { describe, expect, it } from 'vitest';
import { BURR, burrOf } from '../src/journey/felt/burrs';
import { BURRS, FAR, HIGH, isTied, level, PIT, STONE, VEIL, Y0 } from '../src/journey/places/burrs/level';
import { isGone } from '../src/rules';
import { crawlBack, feed, getLifted, knotThem, phase, slip, sneak, solve, toShelf, windUp } from './players/burrs';
import { clay, mash, put } from './players/felt-at';
import { callAll, go, to } from './players/hands';

const at = put(level),
  first = BURRS.first;
/** So many pinches with him, the rest somewhere behind. */
const small = (u: number, y: number, size: number) => {
  const w = at(u, y);
  for (let n = 0; w.hero.size > size && n < 20; n++) {
    go(w, 0.05, { throw: true });
    go(w, 0.5);
  }
  return w;
};

describe('the way', () => {
  it('can be done', () => {
    const w = at(-7, 0);
    expect(solve(w)).toBe(true);
    expect(w.hero.size).toBe(13);
  });
  it.each([8, 4, 1])('can be done when he comes with %i pinches: the rest answers when he calls', (size) => {
    const w = small(-7, 0, size);
    slip(w, 14.8);
    callAll(w);
    expect(w.hero.size).toBe(13);
  });
  it('a careful one gets by the first three without giving them anything', () => {
    const w = at(-7, 0);
    expect(sneak(w, 14.8, [first])).toBe(true);
    expect(sneak(w, 34.5, [BURRS.left, BURRS.right])).toBe(true);
    expect(w.hero.size).toBe(13);
  });
  it('holding right does not do it', () => {
    const w = at(-7, 0);
    go(w, 60, { x: 1 });
    expect(w.hero.u).toBeLessThan(STONE.u);
  });
});
describe('a burr', () => {
  it('shows where it aims for long enough, and settles on it a moment before', () => {
    expect(BURR.aims).toBeGreaterThan(0.7);
    expect(BURR.locks).toBeGreaterThan(0.25);
  });
  it('does not see him while he stands still, nor under a roof', () => {
    const w = at(27.8, Y0);
    go(w, 1);
    let seen = 0;
    for (let k = 0; k < 10; k++) {
      to(w, k % 2 ? 28.1 : 27.5);
      seen += +(phase(w, BURRS.left) === 'aim');
    }
    expect(seen).toBe(0);
    const open = at(24.4, Y0);
    go(open, 6);
    expect(open.hero.mode).toBe('ground');
  });
  it('would rather have a pinch, chews it, and gives it back', () => {
    const w = at(1, 0);
    expect(feed(w, first)).toBe(true);
    expect(slip(w, 14)).toBe(true);
    go(w, 4);
    callAll(w);
    expect(w.hero.size).toBe(13);
  });
  const caught = () => {
    const w = at(8, 0);
    go(w, 20, { x: 1 }, () => {
      if (w.hero.u > 12) w.hero.u = 4;
      return w.hero.mode === 'held';
    });
    expect(w.hero.mode).toBe('held');
    return w;
  };
  it('lets go of him at once when he goes flat, and he has lost nothing', () => {
    const w = caught();
    go(w, 0.05);
    go(w, 0.05, { squash: true });
    expect(w.hero.mode).not.toBe('held');
    expect(w.hero.size).toBe(13);
  });
  it('is wriggled out of, a pinch at a time, and none of them is lost', () => {
    const w = caught();
    for (let n = 0; n < 14 && w.hero.mode === 'held'; n++) go(w, 0.12, { jump: n % 2 === 0 });
    expect(w.hero.mode).not.toBe('held');
    expect(w.hero.size).toBeLessThan(13);
    go(w, 1);
    callAll(w);
    expect(w.hero.size).toBe(13);
  });
  it('that has him and is left alone hugs him, and throws him off', () => {
    const w = caught();
    expect(go(w, 6, {}, () => w.hero.mode !== 'held')).toBe(true);
    expect(clay(w)).toBe(13);
  });
});
describe('what they are good for', () => {
  it('one lifts him out of the shaft', () => {
    const w = at(40, PIT);
    expect(getLifted(w)).toBe(true);
    expect(w.hero.size).toBe(13);
  });
  it.each([36.5, 38, 39.5, 41, 43])('and it finds him wherever he stands in there (%d)', (u) => {
    const w = at(u, PIT);
    expect(go(w, 12, {}, () => w.hero.on === 'bu_high')).toBe(true);
  });
  it('two are knotted by a pinch between them, and he walks across on their thread', () => {
    const w = at(50, HIGH);
    expect(knotThem(w)).toBe(true);
    go(w, 4, { x: 1 }, () => w.hero.u > 64);
    expect(w.hero.on).toBe('bu_bank');
  });
  it('one is wound up in its own thread, and its knitting comes undone', () => {
    const w = at(66, HIGH);
    burrOf(w, BURRS.far).phase = 'tied';
    expect(isGone(w, VEIL)).toBe(false);
    expect(windUp(w)).toBe(true);
    go(w, 0.1);
    expect(isGone(w, VEIL)).toBe(true);
    expect(isTied(w, BURRS.knot)).toBe(true);
  });
});
describe('keepsakes', () => {
  it('one lies in the low hollow behind the shaft', () => {
    const w = at(37.5, PIT);
    expect(crawlBack(w)).toBe(true);
    expect(getLifted(w)).toBe(true);
  });
  it('one is on a shelf that he only gets to by letting himself be caught, and slipping out in time', () => {
    const w = at(37.5, PIT);
    expect(toShelf(w)).toBe(true);
  });
});
it('pressing anything anywhere never walls him in, and his clay comes home', () => {
  for (const [u, y] of [
    [8, 0],
    [24, Y0],
    [40, PIT],
    [31, PIT],
    [50, HIGH],
    [72, HIGH],
    [104, FAR.y],
  ] as const)
    for (const seed of [1, 2, 3]) {
      const w = at(u, y),
        { far } = mash(w, 14, seed * 31 + u);
      expect(far, `${u} ${seed}`).toBeGreaterThan(1.5);
      expect(clay(w), `${u} ${seed}`).toBe(13);
      // whatever has it chews no longer than this
      for (let n = 0; n < 5 && w.hero.size < 13; n++) {
        for (let k = 0; k < 16; k++)
          if (w.hero.mode === 'held') go(w, 0.1, { squash: true });
          else go(w, 0.25);
        callAll(w);
      }
      expect(w.hero.size, `${u} ${seed}`).toBe(13);
    }
});
