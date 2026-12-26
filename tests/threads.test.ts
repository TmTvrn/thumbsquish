/** The Long Ravel: ground that comes undone. The way, the braver way, both keepsakes, clay left behind, and nowhere to be stuck. */
import { describe, expect, it } from 'vitest';
import { endOf, frontOf, startOf, TWITCH } from '../src/journey/felt/rules';
import { END, HALL, level, PULLS, RUNS, Y1, Y2 } from '../src/journey/places/threads/level';
import { bridge, dash, firstRun, lastRun, lift, load, shaft, solve } from './players/threads';
import { mash, put } from './players/felt-at';
import { callAll, go, to } from './players/hands';
import { speedOf } from '../src/rules/tuning';

const at = put(level);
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
    expect(solve(at(-8, 0))).toBe(true);
  });
  it.each([8, 4, 1])('can be done when he comes with %i pinches: the rest answers when he calls', (size) => {
    const w = small(-8, 0, size);
    firstRun(w);
    expect(w.hero.u).toBeGreaterThan(24);
    callAll(w);
    expect(w.hero.size).toBe(13);
  });
  it('holding right does not do it', () => {
    const w = at(-8, 0);
    go(w, 60, { x: 1 });
    expect(w.hero.shell).toBe('threads');
    expect(w.hero.u).toBeLessThan(40);
  });
  it('the second machine can be done quicker, by running', () => {
    const w = at(47.5, Y1);
    expect(dash(w)).toBe(true);
    expect(w.hero.size).toBe(13);
  });
});
describe('the ravel', () => {
  it('twitches before it goes, and is slower than he is, whole', () => {
    expect(TWITCH).toBeGreaterThan(0.5);
    for (const r of Object.values(RUNS)) expect(r.speed, r.id).toBeLessThan(speedOf(13) * 0.9);
  });
  it('lets him stop for a moment, not for long', () => {
    const w = at(-5, 0);
    to(w, 3);
    go(w, 0.7);
    expect(firstRun(w)).toBe(true);
    const slow = at(-5, 0);
    to(slow, 3);
    expect(go(slow, 6, {}, () => slow.hero.mode === 'lost')).toBe(true);
    // and it is whole again
    go(slow, 1.5);
    expect(frontOf(slow, RUNS.first)).toBeNull();
    expect(firstRun(slow)).toBe(true);
  });
  it('knits itself up when he is on the near side of it', () => {
    const w = at(-5, 0);
    to(w, -1.4);
    to(w, -5);
    go(w, 14);
    expect(frontOf(w, RUNS.first)).toBeNull();
    expect(firstRun(w)).toBe(true);
  });
  it('the road that ends at a wall lets him down into the hall, whether he waits or jumps about', () => {
    for (const jump of [false, true]) {
      const w = at(61, Y2);
      go(w, 7, { x: 1, jump });
      go(w, 2);
      expect(w.hero.y).toBeCloseTo(HALL, 1);
    }
  });
  it('the last run can be done again and again', () => {
    const w = at(73, HALL);
    expect(shaft(at(61, Y2))).toBe(true);
    expect(lastRun(w)).toBe(true);
    expect(w.hero.u).toBeGreaterThan(END.u - 3);
    expect(endOf(RUNS.last) - startOf(RUNS.last)).toBeGreaterThan(35);
  });
});
describe('threads he pulls', () => {
  it('less clay lets it down less; called back it goes up again', () => {
    const w = at(28, Y1),
      leaf = w.groups.th_oneleaf;
    go(w, 1);
    expect(leaf.dy).toBeCloseTo(PULLS[0].high, 1);
    load(w, PULLS[0]);
    expect(leaf.dy).toBeCloseTo(0, 1);
    callAll(w);
    go(w, 2);
    expect(leaf.dy).toBeCloseTo(PULLS[0].high, 1);
  });
  it('from every stamp the machines can be done', () => {
    const w = at(26.4, Y1);
    bridge(w);
    expect(w.hero.on).toBe('th_bank2');
    lift(w);
    expect(w.hero.y).toBeGreaterThan(Y2 - 0.2);
    expect(w.hero.size).toBe(13);
  });
});
describe('keepsakes', () => {
  it('one lies under the first road, and is laid open when that has gone', () => {
    const w = at(-5, 0);
    firstRun(w);
    go(w, 5);
    to(w, 11);
    go(w, 1, { squash: true });
    expect(w.prints).toContain('print-threads1');
    // and back up the steps
    to(w, 18.6);
    for (let n = 0; n < 9 && w.hero.on !== 'th_bank1'; n++) go(w, 0.8, { x: 1, jump: n % 2 === 0 });
    expect(w.hero.on).toBe('th_bank1');
  });
  it('one is on a shelf to the other side of where the lift goes', () => {
    const w = at(47.5, Y1);
    load(w, PULLS[1]);
    lift(w);
    if (w.hero.on !== 'th_twoleaf') to(w, 57);
    to(w, 55.6);
    go(w, 0.8, { x: -1, jump: true }, () => w.hero.on === 'th_shelf');
    go(w, 1, { x: -1 }, () => w.hero.u < 50.7);
    go(w, 1, { squash: true });
    expect(w.prints).toContain('print-threads2');
  });
});
it('pressing anything anywhere never walls him in, and his clay comes home', () => {
  for (const [u, y] of [
    [12, -3],
    [30, Y1],
    [48, Y1],
    [61, Y2],
    [72, HALL],
    [140, END.y],
  ] as const)
    for (const seed of [1, 2, 3, 4]) {
      const w = at(u, y),
        { far } = mash(w, 14, seed * 31 + u);
      expect(far, `${u} ${seed}`).toBeGreaterThan(1.5);
      go(w, 1.5);
      go(w, 0.1, { call: true });
      go(w, 4);
      expect(w.hero.size).toBe(13);
    }
});
