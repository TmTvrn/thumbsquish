/** Tuft Hills: fluff, the first time. The way, the braver way, both keepsakes, every size, and nowhere to be stuck. */
import { describe, expect, it } from 'vitest';
import { FAR, level, PILLAR, TOP, UNDER, VALLEY } from '../src/journey/places/tufts/level';
import { dewOf, SWELL } from '../src/journey/felt/rules';
import { fluffOf, isRound } from '../src/rules/hero/fluff';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { mash, put } from './players/felt-at';
import { leap, roll } from './players/felt';
import { go, to } from './players/hands';
import { solve, toPillar, upTheFelt, upTheNets } from './players/tufts';

const at = put(level);

describe('fluff', () => {
  it('is picked up by rolling, floats him, and is pressed off', () => {
    const w = at(-2, 0.3);
    expect(fluffOf(w)).toBe(0);
    roll(w, 1.4);
    expect(isRound(w)).toBe(true);
    to(w, 5);
    go(w, 0.6, { squash: true });
    expect(fluffOf(w)).toBe(0);
  });
  it('pressing in the air only shakes it off; the next press slams', () => {
    const w = at(81, TOP.y);
    roll(w, 81.2);
    leap(w, TOP.u, 'none', 1, 0.8);
    go(w, 0.05, { squash: true });
    expect(fluffOf(w)).toBe(0);
    expect(w.hero.mode).not.toBe('slam');
    go(w, 0.05);
    go(w, 0.05, { squash: true });
    expect(w.hero.mode).toBe('slam');
  });
  it('the first gap is too wide for all of him without it, and has room to spare with it', () => {
    const bare = at(16, VALLEY);
    expect(leap(bare, 18, 'tu_bank2', 1, 3)).toBe(false);
    const w = at(12, VALLEY);
    roll(w, 14);
    // even off the ground early
    expect(leap(w, 17.2, 'tu_bank2')).toBe(true);
  });
});
describe('the way', () => {
  it.each([13, 8, 4, 1])('can be done with %i pinches', (size) => {
    expect(solve(at(-6, 0, size))).toBe(true);
  });
  it('holding right does not do it', () => {
    const w = at(-6, 0);
    go(w, 60, { x: 1 });
    expect(w.hero.shell).toBe('tufts');
    expect(w.hero.u).toBeLessThan(118);
  });
  it('through a net: pressing drops him to the road below, and walking on it goes nowhere', () => {
    const w = at(34.6, VALLEY);
    w.flags.fluff = 1;
    go(w, 6, { x: 1 });
    expect(w.hero.on).toBe('tu_net2');
    go(w, 1.5, { squash: true });
    expect(w.hero.y).toBeCloseTo(UNDER, 1);
    expect(w.hero.mode).not.toBe('lost');
  });
  it('washed off a net he lands on the low road, and that leads back', () => {
    const w = at(60, -7.5);
    to(w, 54.8);
    for (let n = 0; n < 8 && w.hero.on !== 'tu_under'; n++) go(w, 1, { x: n ? -1 : 0, jump: n % 2 === 0 });
    expect(w.hero.on === 'tu_under' || w.hero.y > UNDER - 0.2).toBe(true);
  });
  it('from the bowl under the glide there is a way up to the far side', () => {
    for (const size of [JOURNEY_PINCHES, 1]) {
      const w = at(95, -5.5, size);
      go(w, 12, { x: 1, jump: false }, () => w.hero.u > 101.9);
      for (let n = 0; n < 8 && w.hero.on !== 'tu_far'; n++) go(w, 0.7, { x: 1, jump: n % 2 === 0 });
      expect(w.hero.y).toBeGreaterThan(FAR.y - 0.1);
    }
  });
});
describe('keepsakes', () => {
  it('one is under the bank, the way nobody has to go', () => {
    const w = at(41, UNDER);
    to(w, 34.9);
    go(w, 1, { squash: true });
    expect(w.prints).toContain('print-tufts1');
  });
  it('one is on the pillar: only light he floats that far', () => {
    const w = at(80, TOP.y);
    expect(toPillar(w)).toBe(true);
    to(w, PILLAR.u);
    go(w, 1, { squash: true });
    expect(w.prints).toContain('print-tufts2');
    const whole = at(80, TOP.y);
    roll(whole, 81.2);
    expect(leap(whole, TOP.u, 'tu_pillar', 1, 5)).toBe(false);
  });
});
describe('is fair', () => {
  it('a drop swells for more than a second before it falls', () => {
    expect(SWELL).toBeGreaterThan(1);
    const d = { id: 'd', u: 0, y: 5, to: 0, period: 3, at: 0 };
    expect(dewOf(d, 0.6).y).toBeNull();
    expect(dewOf(d, SWELL + 0.1).y).toBeLessThan(5);
  });
  it('the nets and the felt can be done again and again from their stamps', () => {
    for (const t of [0, 0.9, 1.7, 2.6]) {
      const w = at(49, UNDER);
      w.t = t;
      expect(upTheNets(w), String(t)).toBe(true);
      expect(upTheFelt(w)).toBe(true);
    }
  });
  it('pressing anything anywhere never loses his clay or walls him in', () => {
    for (const size of [13, 8, 4, 1])
      for (const [u, y] of [
        [20, -3.1],
        [30, -3.1],
        [40, UNDER],
        [60, -7.5],
        [74, -1.6],
        [80, 1.1],
        [92, -5.4],
      ] as const) {
        const w = at(u, y, size),
          { far } = mash(w, 14, size * 7 + Math.round(u));
        expect(far, `${u} ${size}`).toBeGreaterThan(1.5);
        go(w, 1.2);
        go(w, 0.1, { call: true });
        go(w, 4);
        expect(w.hero.size, JSON.stringify([w.hero, w.chunks])).toBe(size);
      }
  });
});
