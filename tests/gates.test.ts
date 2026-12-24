/** What a place is about cannot be gone round: the lift in the rope place, the big bounce on the sleeper. And no way down there loses him. */
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as rope from '../src/journey/places/rope/level';
import * as climb from '../src/journey/places/climb/level';

const start = (l: { level: Parameters<typeof journey>[0][number] }, u: number, size = JOURNEY_PINCHES) => {
  const w = createWorld(journey([{ ...l.level, start: { u, y: 0.1 } }]));
  w.hero.size = size;
  go(w, 0.4);
  return w;
};
const go = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    for (const e of w.events) said.push(e.type);
    w.events = [];
    if (till?.(w)) break;
  }
  return said;
};

describe('the rope cliff, all of him on', () => {
  const tryWith = (u: number, input: (k: number) => Partial<Input>, secs: number) => {
    const w = start(rope, u);
    for (let k = 0; k < secs * 120; k++) {
      step(w, { ...noInput(), ...input(k) });
      w.events = [];
      if (w.hero.on === 'top') return false;
    }
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    return true;
  };
  it('is not got up by a pressed down spring jump, however it is timed', () => {
    let ok = true;
    for (const u of [0.5, 1.6, 2.6, 3.4, 4.2])
      for (let press = 12; press <= 84; press += 24)
        for (let lead = 0; lead <= 72; lead += 24)
          ok &&= tryWith(u, (k) => ({ x: k >= lead ? 1 : 0, squash: k < press, jump: k >= press - 6 }), 2.5);
    expect(ok).toBe(true);
  });
  it('is not got up by jumping, wall jumping, slamming and hauling in any order', () => {
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    let ok = true;
    for (let n = 0; n < 250; n++) {
      let i: Partial<Input> = {},
        left = 0;
      ok &&= tryWith(
        1 + 3.4 * next(),
        () => {
          if (left-- <= 0) {
            left = 4 + Math.floor(next() * 50);
            i = { x: next() < 0.65 ? 1 : next() < 0.6 ? -1 : 0, jump: next() < 0.6, squash: next() < 0.25 };
          }
          return i;
        },
        8,
      );
    }
    expect(ok).toBe(true);
  }, 30000);
});

describe('the gap under the dish', () => {
  const taps = (w: World) => {
    for (let n = 0; n < 5; n++) {
      go(w, 0.05, { throw: true });
      go(w, 0.95);
    }
    go(w, 2);
  };
  it('has a floor he can walk back out of, and calling the clay brings the dish back', () => {
    for (const u of [-1, -0.5, 0, 0.5, 1]) {
      const w = start(rope, u);
      w.hero.face = 1;
      taps(w);
      const said = go(w, 2.5, { x: 1 }, (q) => q.hero.u > 3.6);
      said.push(...go(w, 1));
      expect(said).not.toContain('lost');
      expect(w.hero.y).toBeGreaterThan(rope.PIT - 0.05);
      if (w.hero.on === 'pit') {
        said.push(...go(w, 3, { x: -1 }, (q) => q.hero.u < 1));
        expect(w.hero.on).toBe('lead');
        go(w, 2.5, { x: 1 }, (q) => q.hero.u > 3.6);
      }
      go(w, 0.05, { call: true });
      go(w, 4);
      expect(w.hero.size).toBe(JOURNEY_PINCHES);
      expect(w.groups.lift.dy).toBeLessThan(0.05);
    }
  });
  it('lets the dish up over him, and brings it down again, while he is under it', () => {
    const w = start(rope, 0);
    w.hero.face = 1;
    taps(w);
    expect(w.groups.lift.dy).toBeGreaterThan(1.5);
    go(w, 2.5, { x: 1 }, (q) => q.hero.u > 3.6);
    go(w, 1);
    expect(w.hero.on).toBe('pit');
    go(w, 0.05, { call: true });
    expect(go(w, 5)).not.toContain('lost');
    expect(w.groups.lift.dy).toBeLessThan(0.05);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    expect(w.hero.y).toBeGreaterThan(rope.PIT - 0.05);
  });
});

describe('the sleeper', () => {
  it('can be climbed all of him on, and with less', () => {
    for (const size of [13, 8, 5]) {
      const w = start(climb, -4.5, size),
        h = w.hero;
      const to = (u: number) => go(w, 8, { x: Math.sign(u - h.u) }, () => Math.abs(h.u - u) < 0.08);
      /** Onto the cap from beside it, hold jump through the bounce, then steer for the terrace and wait until he is down. */
      const hop = (cap: number, x: number, land: string, at: number) => {
        const c = climb.CAPS[cap];
        /** there, or light enough to have flown higher */ const up = () =>
          ['t1', 't2', 'road', 't4'].indexOf(h.on!) >= ['t1', 't2', 'road', 't4'].indexOf(land);
        for (let n = 0; n < 12 && !up(); n++) {
          to(c.u - x * 1.5);
          go(w, 0.5, { x, jump: true }, () => h.y > c.y + 0.3 && Math.abs(h.u - c.u) < 0.5);
          go(w, 1.2, { jump: true }, () => h.vy > 6);
          for (let k = 0; k < 4 * 120 && !(h.on && h.vy === 0 && k > 30); k++)
            go(w, 1 / 120, { jump: h.vy > 0, x: Math.abs(at - h.u) > 0.3 ? Math.sign(at - h.u) : 0 });
        }
        expect(`${size} ${h.on} ${up()}`).toBe(`${size} ${h.on} true`);
      };
      hop(0, 1, 't1', 7.8);
      hop(1, -1, 't2', 7.6);
      go(w, 5, { x: -1 }, () => h.u < -2.8);
      hop(2, 1, 't4', -1.8);
    }
  });
  it('is shown whole once when he arrives, until he jumps or throws', () => {
    const w = createWorld(journey([{ ...climb.level, start: climb.from }]));
    go(w, 1.5);
    expect(w.shot?.view).toBeGreaterThan(40);
    go(w, 1.5);
    expect(w.shot).toBeNull();
    // put back at the stamp: not again
    Object.assign(w.hero, { u: -3, y: 0.02 });
    go(w, 0.5);
    expect(w.shot).toBeNull();
    for (const act of [{ jump: true }, { throw: true }]) {
      const q = createWorld(journey([{ ...climb.level, start: climb.from }]));
      go(q, 0.6);
      expect(q.shot).not.toBeNull();
      go(q, 0.2, act);
      expect(q.shot).toBeNull();
      go(q, 1);
      expect(q.shot).toBeNull();
    }
  });
});
