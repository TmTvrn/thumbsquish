/** Mother-of-Pearl: that it can be done with any amount of him, that what is hidden can be had, and that nobody is stuck there. */
import { describe, expect, it } from 'vitest';
import { END, level, LOW, RUNG, TOP } from '../src/journey/places/shells/level';
import { go, walkOut } from './players/hands';
import { far } from './players/flats';
import { setAt, setRunning, solve } from './players/shells';
import { enter, put, take } from './players/salt';

type W = ReturnType<typeof enter>;
/** Down the curl; `burst`: so long after the lip he bursts. */
const ride = (w: W, burst = -1) => {
  const h = w.hero;
  setRunning(w, 1, 6);
  go(w, 12, {}, () => h.u > 87.4 && h.y < -4 && h.on === null && h.vx > 0);
  if (burst < 0) return go(w, 3, {}, () => h.on === 'sh_bank');
  go(w, burst);
  return go(w, 2, { x: h.u > 95 ? -1 : 1, jump: true }, () => h.on === 'sh_nest' || h.on === 'sh_bank');
};
/** The last of it, from the bank. */
const lastLap = (w: W) => {
  const h = w.hero;
  far(w, 100.2);
  setRunning(w, 1);
  go(w, 4, { x: 1 }, () => h.u > 114.2);
  for (let n = 0; n < 4 && h.u < 113; n++) {
    far(w, 110.2, 3);
    go(w, 4, {}, () => h.set > 0);
    go(w, 2, { x: 1 }, () => h.u > 114.2);
  }
  for (let n = 0; n < 3 && h.on !== 'sh_exit'; n++) {
    if (h.u < 113) return false;
    if (!h.set) setAt(w, 114.6);
    go(w, 2, { x: 1, jump: true }, () => h.on === 'sh_exit');
  }
  return walkOut(w);
};
describe('Mother-of-Pearl', () => {
  it.each([13, 8, 4, 1])('can be done with %i pinches on him and the rest lying about', (n) => {
    const w = enter(level, n);
    expect(solve(w)).toBe(true);
    expect(w.t).toBeLessThan(80);
  });
  it('soft, he does not get through the wind', () => {
    const w = put(enter(level), 14, 0);
    go(w, 3, { x: 1 });
    expect(w.hero.u).toBeLessThan(17);
    expect(w.hero.size).toBeLessThan(13);
  });
  it('one print lies behind him, under the floor he broke', () => {
    const w = put(enter(level), 33, LOW);
    far(w, 29.2);
    expect(take(w, 'print-shells1')).toBe(true);
  });
  it('the other is for who bursts in the middle of the flight', () => {
    expect(
      [0.05, 0.12, 0.2, 0.28, 0.36].filter((s) => {
        const w = put(enter(level), 60, TOP);
        ride(w, s);
        if (w.hero.on !== 'sh_nest') return false;
        far(w, 100.4);
        return take(w, 'print-shells2');
      }).length,
    ).toBeGreaterThan(1);
    const w = put(enter(level), 60, TOP);
    ride(w);
    expect(w.hero.on).toBe('sh_bank');
  });
  it('the whole ride goes by itself, once he has set', () => {
    for (const n of [13, 6, 1]) expect(ride(put(enter(level, n), 60, TOP))).toBe(true);
  });
  it.each([
    ['soft in the first shell', 74, TOP - 2.5],
    ['soft in the second', 73, -1.8],
    ['soft in the third', 80, -7.4],
    ['at the foot of its first end', 68, -4.5],
  ])('is no trap: %s', (_s, u, y) => {
    for (const n of [13, 2]) {
      const w = put(enter(level, n), u, y),
        h = w.hero;
      // lets himself go down, and shoves off when he has set
      for (let k = 0; k < 40 && h.on !== 'sh_bank'; k++)
        go(w, 1, { x: h.set > 0 || h.y < -4.5 ? 1 : h.y < 0.2 ? -1 : 1 }, () => h.on === 'sh_bank');
      expect(h.on).toBe('sh_bank');
    }
  });
  it.each([
    ['between the wind and the screen', 111, END - 0.9],
    ['behind the screen', 115, END - 1],
    ['on the slope', 104, END - 0.2],
  ])('is no trap: %s', (_s, u, y) => {
    for (const n of [13, 6]) expect(lastLap(put(enter(level, n), u, y))).toBe(true);
  });
  it.each([
    ['at the foot of the rungs', 58, LOW],
    ['on the first', 57.4, LOW + RUNG],
  ])('is no trap: %s', (_s, u, y) => {
    const w = put(enter(level, 2), u, y);
    for (const [at, on] of [
      [55.6, 'sh_rung1'],
      [53.9, 'sh_rung2'],
      [54, 'sh_top'],
    ] as const) {
      if (y > LOW && on === 'sh_rung1') continue;
      setAt(w, at);
      go(w, 2, { jump: true }, () => w.hero.on === on);
      go(w, 1.2);
    }
    expect(w.hero.on).toBe('sh_top');
  });
});
