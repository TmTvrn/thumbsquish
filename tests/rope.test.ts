/** The rope place: each of its three machines asks what it is about, and none of them leaves him stuck. */
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Ev, World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as rope from '../src/journey/places/rope/level';

const go = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  const said: Ev[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    said.push(...w.events);
    w.events = [];
    if (till?.(w)) break;
  }
  return said;
};
const start = (u: number, y: number, size = JOURNEY_PINCHES) => {
  const w = createWorld(journey([{ ...rope.level, start: { u, y: y + 0.1 } }]));
  w.hero.size = size;
  go(w, 0.4);
  return w;
};
/** Throws until the machine has what it wants. */
const feed = (w: World, enough: () => boolean, gap = 0.6) => {
  for (let n = 0; n < 12 && !enough(); n++) {
    go(w, 0.05, { throw: true });
    go(w, gap);
  }
};
const lying = (w: World) => w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
/** Any buttons but the throw: does he ever stand on `goal`? */
const gets = (goal: string, u: number, y: number, size: number, tries: number, secs = 7) => {
  let seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < tries; n++) {
    const w = start(u, y, size);
    let i: Partial<Input> = {},
      left = 0;
    for (let k = 0; k < secs * 120; k++) {
      if (left-- <= 0) {
        left = 4 + Math.floor(rnd() * 50);
        i = { x: rnd() < 0.75 ? 1 : rnd() < 0.6 ? -1 : 0, jump: rnd() < 0.6, squash: rnd() < 0.2 };
      }
      step(w, { ...noInput(), ...i });
      w.events = [];
      if (w.hero.on === goal) return true;
    }
  }
  return false;
};

describe('the first lift', () => {
  it('gives a nod and stays under more than ten, and goes with ten', () => {
    for (const size of [13, 11, 10]) {
      const w = start(1, 0, size),
        said = go(w, 3, { x: 1 }, (q) => q.hero.u > 3.4);
      said.push(...go(w, 3));
      expect(said.filter((e) => e.id === 'nod').length).toBe(size > rope.BEARS ? 1 : 0);
      expect(w.groups.lift.dy).toBeCloseTo(size > rope.BEARS ? 0 : rope.UP, 1);
    }
  });
  it('cannot be left out with nine or more on: no spring jump reaches the top of the cliff', () => {
    for (const size of [13, 11, 9]) {
      const w = start(-1, 0, size);
      let high = 0;
      go(w, 0.7, { squash: true });
      go(w, 0.05, { squash: true, jump: true });
      go(w, 2, { jump: true }, (q) => {
        high = Math.max(high, q.hero.y);
        return false;
      });
      expect(high).toBeGreaterThan(2);
      expect(high + 0.6).toBeLessThan(rope.UP);
    }
    for (const size of [13, 11]) expect(`${size} ${gets('top', 3, 0, size, 120, 5)}`).toBe(`${size} false`);
  }, 30000);
});

describe('the bridge', () => {
  const lip = (size = JOURNEY_PINCHES) => start(rope.LIP - 0.4, rope.UP, size);
  it('comes across with seven in the dish and not with six, and he jumps to the bank from it', () => {
    const w = lip();
    feed(w, () => lying(w) >= rope.NEED - 1);
    go(w, 3);
    expect(w.groups.deck.dy).toBeLessThan(-10);
    const said = go(w, 0.05, { throw: true });
    said.push(...go(w, 3));
    expect(said.map((e) => e.id)).toContain('creak');
    expect(said.map((e) => e.id)).toContain('knock');
    expect(w.groups.deck.dy).toBeGreaterThan(-0.05);
    go(w, 4, { x: 1 }, (q) => q.hero.u > rope.DECK[1] - 0.9);
    go(w, 1.5, { x: 1, jump: true }, (q) => q.hero.on === 'overthere');
    expect(w.hero.on).toBe('overthere');
    go(w, 0.3, { x: 1 });
    go(w, 0.05, { call: true });
    go(w, 3);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    expect(w.groups.deck.dy).toBeLessThan(-10);
  });
  it('is not crossed with all of him on, nor gone round', () => {
    expect(gets('overthere', rope.LIP - 1.5, rope.UP, 13, 150)).toBe(false);
    // from the little dish itself
    expect(gets('overthere', 15.2, rope.UP + 1.5, 13, 150)).toBe(false);
    const w = lip();
    go(w, 6, { x: 1 });
    go(w, 4);
    expect(w.hero.u).toBeLessThan(rope.LIP);
  }, 30000);
  it('costs a fall and no more: he is back at the stamp, whole', () => {
    const w = start(7.6, rope.UP);
    go(w, 1);
    go(w, 5, { x: 1 }, (q) => q.hero.mode === 'lost');
    go(w, 3);
    expect(w.hero.u).toBeCloseTo(7.6, 0);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
  it('can be done by a smaller one too', () => {
    for (const size of [8, 7]) {
      const w = lip(size);
      feed(w, () => w.groups.deck.dy > -10);
      expect(rope.panLoad(w) >= rope.NEED || w.hero.size === 1).toBe(true);
    }
  });
});

describe('the balance', () => {
  const seat = () => start((rope.SEAT[0] + rope.SEAT[1]) / 2 + 0.4, rope.BANK);
  it('lifts him when the other dish is the heavier one, and he jumps off at the top', () => {
    const w = seat();
    feed(w, () => rope.counterLoad(w) > w.hero.size, 0.7);
    go(w, 4);
    expect(w.groups.seat.dy).toBeGreaterThan(rope.RISE - 0.15);
    go(w, 0.8, { x: 1 }, (q) => q.hero.u > rope.SEAT[1] - 0.3);
    go(w, 1.5, { x: 1, jump: true }, (q) => q.hero.on === 'crest');
    expect(w.hero.on).toBe('crest');
    go(w, 0.05, { call: true });
    go(w, 3);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    expect(w.groups.seat.dy).toBeLessThan(0.1);
  });
  it('is not left out by jumping, all of him on or most of him', () => {
    for (const size of [13, 9, 5]) expect(`${size} ${gets('crest', 26, rope.BANK, size, 150)}`).toBe(`${size} false`);
  }, 30000);
  it('leaves nobody stuck: the hollow can be got out of, and calling brings the seat down', () => {
    for (const size of [13, 5, 1]) {
      const w = start(32, rope.BANK - 1.3, size);
      for (let n = 0; n < 12 && !(w.hero.on === 'overthere'); n++) {
        go(w, 0.5, { x: -1 });
        go(w, 0.7, { x: -1, jump: true }, (q) => q.hero.on === 'overthere');
      }
      expect(`${size} ${w.hero.y > rope.BANK - 0.1}`).toBe(`${size} true`);
    }
  });
});

describe('the high road over the second machine', () => {
  it('cannot be reached with a plain jump at size 13, only with a full spring jump', () => {
    const plain = start(9.5, rope.UP + 0.08, JOURNEY_PINCHES);
    go(plain, 1.5, { jump: true }, (q) => q.hero.on === 'high1');
    expect(plain.hero.on).not.toBe('high1');

    const spring = start(9.5, rope.UP + 0.08, JOURNEY_PINCHES);
    go(spring, 0.35, { squash: true });
    go(spring, 0.05, { squash: true, jump: true });
    go(spring, 1.5, { jump: true }, (q) => q.hero.on === 'high1');
    expect(spring.hero.on).toBe('high1');
  });
  it('passes over the second machine and lands beyond it on overthere at size 13 and size 1', () => {
    const hop = (w: World, goal: string, aimU: number, spring: boolean) => {
      if (spring) {
        go(w, 0.35, { squash: true });
        go(w, 0.05, { squash: true, jump: true });
      } else {
        go(w, 0.05, { x: 1, jump: true });
      }
      for (let k = 0; k < 2 * 120 && w.hero.on !== goal; k++)
        go(w, 1 / 120, { jump: w.hero.vy > 0, x: Math.abs(aimU - w.hero.u) > 0.2 ? Math.sign(aimU - w.hero.u) : 0 });
    };
    for (const size of [JOURNEY_PINCHES, 1]) {
      const w = start(9.5, rope.UP + 0.08, size);
      hop(w, 'high1', 9.6, true);
      expect(w.hero.on, `size ${size} high1`).toBe('high1');

      go(w, 1.5, { x: 1 }, (q) => q.hero.u > 10.2);
      hop(w, 'high2', 12.9, true);
      expect(w.hero.on, `size ${size} high2`).toBe('high2');

      go(w, 1.5, { x: 1 }, (q) => q.hero.u > 13.7);
      hop(w, 'high3', 17.0, false);
      expect(w.hero.on, `size ${size} high3`).toBe('high3');

      go(w, 1.5, { x: 1 }, (q) => q.hero.u > 18.0);
      hop(w, 'overthere', 22.8, false);
      expect(w.hero.on, `size ${size} overthere`).toBe('overthere');
      expect(w.hero.size, `size ${size}`).toBe(size);
      expect(lying(w), `size ${size}`).toBe(0);
    }
  });
  it('leaves the main way untouched when walking across top', () => {
    const w = start(6, rope.UP + 0.08, JOURNEY_PINCHES);
    go(w, 2.5, { x: 1 }, (q) => q.hero.u > 12.2);
    expect(w.hero.on).toBe('top');
    expect(w.hero.u).toBeGreaterThan(12.2);
  });
});

