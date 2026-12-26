/** The Salt Flats: that they can be done with any amount of him, that what is hidden can be had, and that nobody is stuck there. */
import { describe, expect, it } from 'vitest';
import { DEEP, level, STEP } from '../src/journey/places/flats/level';
import { go } from './players/hands';
import { far, hop, leap, solve } from './players/flats';
import { enter, listen, put, take } from './players/salt';

const upTheStep = (w: ReturnType<typeof enter>) => {
  far(w, 38);
  go(w, 0.25, { squash: true });
  go(w, 0.15);
  return hop(w, 1, 'fl_step', 2);
};
describe('the Salt Flats', () => {
  it.each([13, 8, 4, 1])('can be done with %i pinches on him and the rest lying about', (n) => {
    const w = enter(level, n);
    expect(solve(w)).toBe(true);
    expect(w.t).toBeLessThan(60);
  });
  it('the braver way: over the tide without a rest on the stone', () => {
    const w = put(enter(level), 45, STEP);
    go(w, 12, {}, () => w.t % 7.8 < 0.1);
    for (let k = 0; k < 6 * 120 && w.hero.on !== 'fl_bank'; k++) go(w, 1 / 120, { x: 1, jump: k % 90 < 30 });
    expect(w.hero.on).toBe('fl_bank');
  });
  it('while the crust in the shaft breaks under him he may step into the hole in its wall', () => {
    const w = put(enter(level), 26, DEEP);
    go(w, 6, { x: 1 }, () => w.hero.on === 'fl_s1');
    far(w, 25.9);
    expect(w.hero.on).toBe('fl_nook');
    expect(take(w, 'print-flats1')).toBe(true);
    go(w, 9, { x: 1 }, () => w.hero.u > 32);
    expect(w.hero.u).toBeGreaterThan(32);
  });
  it('the other lies higher than he jumps: he has to let himself set, and burst', () => {
    const w = put(enter(level), 33.7, 0);
    go(w, 1.2, { jump: true });
    expect(w.hero.on).toBe('fl_stone3');
    go(w, 4, {}, () => w.hero.set > 0);
    go(w, 1.6, { jump: true }, () => w.hero.on === 'fl_shelf');
    far(w, 33.4);
    expect(take(w, 'print-flats2')).toBe(true);
  });
  it.each([
    [5.2, -0.8],
    [29, 0],
    [39.6, 0],
    [69.8, 1],
    [104, 0],
  ])('is no trap at %f, %f', (u, y) => {
    for (const n of [13, 2]) {
      const w = put(enter(level, n), u, y),
        goal = 'fl_stone1';
      if (u < 26) {
        for (let k = 0; k < 9 && w.hero.on !== goal; k++)
          go(w, 1.5, { x: 1, jump: k % 2 === 0 }, () => w.hero.on === goal);
        expect(w.hero.on).toBe(goal);
      } else if (u < 40) expect(upTheStep(w)).toBe(true);
      else expect(solveFrom(w)).toBe(true);
    }
  });
  it('the tide is heard before it comes', () => {
    const w = put(enter(level), 54, STEP);
    go(w, 12, {}, () => w.t % 7.8 < 0.05);
    const t = w.t,
      { heard } = listen(w, 5, {}, 'hiss');
    expect(t + 4.4 - heard).toBeGreaterThan(0.45);
  });
});
/** The end of it, from the foot of the stack or from the heap. */
function solveFrom(w: ReturnType<typeof enter>) {
  const h = w.hero;
  if (h.u < 75)
    for (const [u, x, on] of [
      [63, 64.7, 'fl_e0'],
      [65.4, 67.4, 'fl_e1'],
      [67, 65.2, 'fl_e2'],
      [64.9, 67.6, 'fl_e3'],
      [68.2, 71, 'fl_look'],
    ] as const) {
      far(w, u);
      leap(w, x, on);
    }
  go(w, 40, { x: 1 }, () => h.shell !== 'flats' || h.u > 104);
  for (let k = 0; k < 8 && h.shell === 'flats'; k++) go(w, 1, { x: 1, jump: k % 2 === 0 }, () => h.shell !== 'flats');
  return h.shell !== 'flats';
}
