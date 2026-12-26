/** The Domes: that they can be done with any amount of him, that what is hidden can be had, and that nobody is stuck there. */
import { describe, expect, it } from 'vitest';
import { FLOOD, GATE, CELLAR, level, ROOF, SOFT, TERRACE, WINDS } from '../src/journey/places/crusts/level';
import { go, to, walkOut } from './players/hands';
import { far } from './players/flats';
import { hallOn, pull, solve, upTheFirst, windsOn } from './players/crusts';
import { setAt, setRunning } from './players/shells';
import { enter, listen, put, take } from './players/salt';

describe('the Domes', () => {
  it.each([13, 8, 4, 1])('can be done with %i pinches on him and the rest lying about', (n) => {
    const w = enter(level, n);
    expect(solve(w)).toBe(true);
    expect(w.t).toBeLessThan(120);
  });
  it('one ridge more, to the right, and there is the first print', () => {
    const w = put(enter(level), 13, SOFT);
    far(w, 14.8);
    pull(w, 1, () => w.hero.u > 23.4);
    pull(w, -1, () => w.hero.u < 17);
    go(w, 6, { x: 1, squash: true }, () => w.hero.on === 'cr_nook');
    far(w, 25.9);
    expect(take(w, 'print-crusts1')).toBe(true);
  });
  it('the second: he bursts between two floors, and stands on the next', () => {
    const w = put(enter(level), 30, ROOF),
      h = w.hero;
    setRunning(w, 1);
    go(w, 4, {}, () => h.y < 8.2);
    go(w, 0.3, { x: -1, jump: true });
    far(w, 32.8);
    expect(take(w, 'print-crusts2')).toBe(true);
    // and out of there again
    go(w, 3, { x: 1 }, () => h.u > 36.4);
    expect(hallOn(w)).toBe(true);
  });
  it('whom he bursts beside, he sets free', () => {
    const w = put(enter(level), 3.6, 0);
    expect(w.flags.cr_free0).toBeFalsy();
    go(w, 5, {}, () => w.hero.set > 0);
    go(w, 0.3, { jump: true });
    expect(w.flags.cr_free0).toBeGreaterThan(0);
  });
  it('the flood is heard before it rises, and so is every wind', () => {
    const w = put(enter(level), 5.8, 0),
      long = FLOOD.away + FLOOD.comes + FLOOD.stays + FLOOD.goes;
    go(w, 12, {}, () => w.t % long < 0.05);
    const t = w.t;
    expect(t + FLOOD.away - listen(w, 5, {}, 'hiss').heard).toBeGreaterThan(0.5);
    const v = put(enter(level), WINDS[0].u0 + 0.5, GATE);
    go(v, 6, {}, () => v.hero.mode !== 'hurt' && v.t % 4.1 < 0.05);
    put(v, 61, GATE);
    const { heard } = listen(v, 5, {}, 'hiss');
    expect(heard).toBeGreaterThan(0);
  });
  it.each([
    ['under the terrace', 26, 0],
    ['at the foot of the soft wall', 15, SOFT],
  ])('is no trap: %s', (_s, u, y) => {
    for (const n of [13, 2]) expect(upTheFirst(put(enter(level, n), u, y))).toBe(true);
  });
  it('is no trap: on the roof, and at the edge of the terrace', () => {
    for (const n of [13, 2]) {
      const w = put(enter(level, n), 14.3, TERRACE);
      setAt(w, 9.3);
      go(w, 2, { x: 1, jump: true }, () => w.hero.y > ROOF - 0.1 && w.hero.on !== null);
      expect(w.hero.on).toBe('cr_roof1');
    }
  });
  it.each([10.8, 8.4, 5.3, 3])('is no trap: soft on the floor at %f', (y) => {
    for (const n of [13, 2]) expect(hallOn(put(enter(level, n), 37.8, y))).toBe(true);
  });
  it('is no trap: under the slab, with all his clay in the wrong places', () => {
    const w = put(enter(level, 3), 57, 0);
    to(w, 56.6);
    expect(windsOn(w)).toBe(true);
  });
  it.each([
    ['soft before the wind', 88, 1.1],
    ['soft behind it', 94, 0.1],
    ['below', 99.8, CELLAR],
  ])('is no trap: %s', (_s, u, y) => {
    for (const n of [13, 2]) {
      const w = put(enter(level, n), u, y),
        h = w.hero;
      for (let k = 0; k < 20 && h.y > -2; k++) {
        go(w, 3, {}, () => h.set > 0 || h.y < -2);
        go(w, 1.5, { x: 1, jump: k % 3 === 2 }, () => h.y < -2);
      }
      for (let k = 0; k < 5 && h.on !== 'cr_out'; k++) {
        if (h.y < -2) {
          go(w, 3, {}, () => !h.set);
          far(w, 100);
          pull(w, 1, () => h.u > 110);
        }
        pull(w, -1, () => h.u < 100.3);
        pull(w, 1, () => h.u > 110);
        go(w, 1.5, { x: 1, jump: true }, () => h.on === 'cr_out');
      }
      expect(walkOut(w)).toBe(true);
    }
  });
});
