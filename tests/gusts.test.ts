/** The Breathing Hills: wind that is seen before it comes. The way, the braver way, both keepsakes, every size, and nowhere to be stuck. */
import { describe, expect, it } from 'vitest';
import { BED, GUSTS, level, NOSE, SNEEZE, sneezeOf, STONE, T1, T2, T3 } from '../src/journey/places/gusts/level';
import { breathOf, WARN } from '../src/journey/felt/rules';
import { mash, put } from './players/felt-at';
import { hopTo, roll } from './players/felt';
import { go, to } from './players/hands';
import { acrossTwo, against, begins, chimney, rise, ride, solve, toStone } from './players/gusts';

const at = put(level);

describe('the way', () => {
  it.each([13, 8, 4, 1])('can be done with %i pinches', (size) => {
    expect(solve(at(-6, 0, size))).toBe(true);
  });
  it('holding right does not do it', () => {
    const w = at(-6, 0);
    go(w, 60, { x: 1 });
    expect(w.hero.shell).toBe('gusts');
    expect(w.hero.u).toBeLessThan(40);
  });
});
describe('wind', () => {
  it('from behind takes a ball of fluff over what he cannot float over by himself', () => {
    const still = at(-3, 0);
    roll(still, -2.6);
    to(still, 2.4);
    begins(still, GUSTS.behind);
    to(still, 2.4);
    go(still, 6, {}, () => breathOf(GUSTS.behind, still.t).power === 0);
    hopTo(still, 3.3, 12.2);
    expect(still.hero.y, String(still.hero.u)).toBeLessThan(-1);
    const w = at(-3, 0);
    ride(w);
    expect(w.hero.on).toBe('gu_road');
  });
  it('from the front holds a ball of fluff back; without it he walks', () => {
    const w = at(13, 0);
    w.flags.fluff = 1;
    go(w, 14, { x: 1 });
    expect(w.hero.u).toBeLessThan(26);
    const bare = at(13, 0);
    expect(against(bare)).toBe(true);
  });
  it('from below lifts him when he is light, not whole', () => {
    for (const [size, up] of [
      [13, false],
      [11, false],
      [8, true],
      [5, true],
      [1, true],
    ] as const) {
      const w = at(33, 0, size);
      w.flags.fluff = 1;
      expect(rise(w, GUSTS.up, 6.4, 41, 'gu_t1'), String(size)).toBe(up);
    }
  });
  it('is seen coming, in every place it blows', () => {
    expect(WARN).toBeGreaterThan(0.9);
    for (const g of Object.values(GUSTS)) {
      expect(g.period - g.blow, g.id).toBeGreaterThan(WARN);
      expect(breathOf(g, g.at + g.period - 0.6).warn).toBeGreaterThan(0.3);
      expect(breathOf(g, g.at + g.period - 0.6).power).toBe(0);
    }
  });
});
describe('the nose', () => {
  it('sleeps on under clay, and sneezes at fluff: after three ahs', () => {
    const bare = at(84, NOSE.y);
    go(bare, 4);
    expect(sneezeOf(bare)).toBe(0);
    expect(bare.hero.on).toBe('gu_nose');
    const w = at(84, NOSE.y);
    w.flags.fluff = 1;
    go(w, SNEEZE.at - 0.1);
    expect(w.hero.on).toBe('gu_nose');
    go(w, 0.4);
    expect(w.hero.vy).toBeGreaterThan(3);
    // doing nothing at all but holding jump he comes down on the bed
    go(w, 16, { jump: true }, () => w.hero.on !== null);
    expect(w.hero.y).toBeCloseTo(BED.y, 1);
  });
});
describe('keepsakes', () => {
  it('one is on a shelf beside the first rising breath, to the other side', () => {
    const w = at(33, 0, 7);
    w.flags.fluff = 1;
    expect(rise(w, GUSTS.up, 6, 30.4, 'gu_look')).toBe(true);
    to(w, 29);
    go(w, 1, { squash: true });
    expect(w.prints).toContain('print-gusts1');
  });
  it('one is on a stone in the middle of the long flight', () => {
    const w = at(76, T3);
    expect(toStone(w)).toBe(true);
    to(w, STONE.u);
    go(w, 1, { squash: true });
    expect(w.prints).toContain('print-gusts2');
    go(w, 9, { x: 1 }, () => w.hero.on === 'gu_bed');
    expect(w.hero.on).toBe('gu_bed');
  });
});
describe('is fair', () => {
  it('each hard spot can be done whenever he comes to it', () => {
    for (const t of [0, 1.3, 2.6, 3.9]) {
      const w = at(44, T1);
      w.t = t;
      expect(acrossTwo(w), `two ${t}`).toBe(true);
      expect(chimney(w), `chimney ${t}`).toBe(true);
    }
  });
  it('pressing anything anywhere never walls him in, and his clay comes home', () => {
    for (const size of [13, 8, 4, 1])
      for (const [u, y] of [
        [8, -2.5],
        [20, 0.4],
        [33, 0],
        [42, T1],
        [64, T2],
        [76, T3],
        [118, BED.y],
      ] as const) {
        const w = at(u, y, size),
          { far } = mash(w, 14, size * 7 + Math.round(u));
        expect(far, `${u} ${size}`).toBeGreaterThan(1.5);
        go(w, 1.5);
        go(w, 0.1, { call: true });
        go(w, 4);
        expect(w.hero.size).toBe(size);
      }
  });
});
