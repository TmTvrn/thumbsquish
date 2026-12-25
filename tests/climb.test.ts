/** The second half up the sleeper: it breathes, and each of its three steps is about that. None can be gone round with all of him on, holding right does not pass, and nothing up there loses him. */
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as climb from '../src/journey/places/climb/level';

const at = (u: number, y: number, size = JOURNEY_PINCHES, when = 0) => {
  const w = createWorld(journey([{ ...climb.level, start: { u, y: y + 0.1 } }]));
  w.hero.size = size;
  w.t = when;
  go(w, 0.4);
  return w;
};
const go = (w: World, secs: number, i: Partial<Input> = {}, see?: () => void) => {
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    w.events = [];
    see?.();
  }
};
/** The highest he ever stands, pressing things at random. */
const mash = (w: World, secs: number, seed: number) => {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    stood = new Set<string>();
  let low = 99;
  for (let t = 0; t < secs * 120;) {
    const i: Partial<Input> = {
      x: next() < 0.45 ? 1 : next() < 0.8 ? -1 : 0,
      jump: next() < 0.6,
      squash: next() < 0.25,
    };
    for (let k = 4 + next() * 70; k-- > 0; t++) {
      step(w, { ...noInput(), ...i });
      w.events = [];
      if (w.hero.on) stood.add(w.hero.on);
      low = Math.min(low, w.hero.y);
    }
  }
  return { stood, low };
};

describe('the sleeper breathes', () => {
  it('slowly and evenly enough to see it coming', () => {
    for (let t = 0; t < climb.BREATH; t += 1 / 120)
      expect(Math.abs(climb.breath(t + 1 / 120) - climb.breath(t)) * 120).toBeLessThan(1.2);
  });
  it('carries him up on its chest to the shoulder', () => {
    const w = at(10.4, 10.9);
    expect(w.hero.on).toBe('chest');
    go(w, 2.4);
    expect(w.hero.y).toBeGreaterThan(13);
    expect(w.hero.on).toBe('chest');
  });
  it('does not let all of him up to the shoulder without that', () => {
    for (const u of [1.5, 3, 4.5, 6, 7.5, 8.4])
      for (const press of [20, 60])
        for (const x of [-1, 0, 1]) {
          const w = at(u, 10.6);
          let up = false;
          for (let k = 0; k < 2.5 * 120; k++)
            go(w, 1 / 120, { squash: k < press, jump: k >= press - 6, x: k >= press ? x : 0 }, () => {
              up ||= !!w.hero.on && w.hero.y > 13.5;
            });
          expect(up).toBe(false);
        }
  });
  it('blows him up to the high shoulder only when he is light', () => {
    const tries = (size: number) => {
      const w = at(climb.PORE.u, climb.PORE.y, size);
      go(w, 6, {}, () => {
        if (w.hero.vy > 1) w.flags.up = 1;
      });
      go(w, 2, { x: -1 });
      return w.hero.on;
    };
    expect(tries(JOURNEY_PINCHES)).not.toBe('t6');
    expect(tries(10)).not.toBe('t6');
    for (const size of [7, 5, 1]) {
      // wherever in the breath he steps on it
      const w = at(climb.PORE.u, climb.PORE.y, size);
      let top = 0;
      go(w, 7, {}, () => (top = Math.max(top, w.hero.y)));
      expect(top).toBeGreaterThan(17.9);
    }
  });
  it('gives all of him no other way from the shoulder to the high one, or on to the brow', () => {
    for (let n = 0; n < 60; n++) {
      const { stood } = mash(at(1 + (n % 7), 14.2, JOURNEY_PINCHES, n * 0.37), 8, 11 + n * 97);
      // clay thrown off is what gets him up: mashing throws nothing
      expect(stood.has('t6') || stood.has('brow')).toBe(false);
    }
  });
  it('lets the cap on its brow reach only high in a breath, and only from the cap', () => {
    for (const u of [-2, -1, 0])
      for (const press of [20, 60]) {
        const w = at(u, 17.6);
        let up = false;
        for (let k = 0; k < 2.5 * 120; k++)
          go(w, 1 / 120, { squash: k < press, jump: k >= press - 6, x: k >= press ? 1 : 0 }, () => {
            up ||= w.hero.on === 'brow';
          });
        expect(up).toBe(false);
      }
    const top = (when: number) => {
      const c = climb.CAPS[4],
        w = at(c.u, c.y + 0.6 + climb.RISE.flank * climb.breath(when), JOURNEY_PINCHES, when);
      let high = 0,
        off = false;
      go(w, 1.4, { jump: true }, () => {
        off ||= w.hero.vy > 6;
        if (off) high = Math.max(high, w.hero.y);
      });
      return high;
    };
    expect(top(climb.BREATH * 0.3)).toBeGreaterThan(23.2);
    expect(top(climb.BREATH * 0.82)).toBeLessThan(23);
  });
  it('holding right passes none of it', () => {
    for (const [u, y] of [
      [-1, 10.6],
      [1, 14.2],
      [-5, 17.6],
    ])
      for (const size of [13, 8]) {
        const w = at(u, y, size);
        go(w, 14, { x: 1 }, () => expect(w.hero.on).not.toBe('brow'));
        expect(w.hero.shell).toBe('climb');
      }
  });
  it('has nothing up there that loses him or walls him in, at any size', () => {
    for (const size of [13, 8, 5, 1])
      for (const [u, y] of [
        [10, 10.6],
        [10.4, 10.9],
        [4, 14.2],
        [-3, 17.6],
        [9, 17.2],
        [3, 23],
      ]) {
        const w = at(u, y, size),
          { low } = mash(w, 12, 5 + size * 31 + Math.round(u * 7 + y));
        expect(w.hero.mode).not.toBe('lost');
        expect(low).toBeGreaterThan(-0.05);
      }
  });
  it('is as new after a new round', () => {
    const w = at(1, 14.2);
    go(w, 3);
    expect(w.groups.chest).toBeDefined();
    expect(Math.abs(w.groups.chest.dy - climb.RISE.chest * climb.breath(w.t))).toBeLessThan(0.05);
  });
});

describe('the bouncy stretch, behind its ear, and nearly waking', () => {
  it('lets him bounce across the upper stretch to the high perch and back, at size 13 and size 1', () => {
    for (const size of [JOURNEY_PINCHES, 1]) {
      const w = at(8.2, 17.2, size),
        h = w.hero;
      let gave = false,
        rolled = false;
      const bounceTo = (targetU: number, land: string) => {
        for (let k = 0; k < 10 * 120 && h.on !== land; k++) {
          const x = Math.abs(targetU - h.u) > 0.25 ? Math.sign(targetU - h.u) : 0;
          go(w, 1 / 120, { x, jump: true }, () => {
            if (Math.abs(w.groups.b2?.du ?? 0) > 0.05 || Math.abs(w.groups.b4?.du ?? 0) > 0.05) gave = true;
            if (Math.abs(w.groups.b3?.du ?? 0) > 0.25) rolled = true;
          });
        }
      };
      // bounce right across b1 -> b2 -> b3 -> b4 -> high_perch
      bounceTo(19.2, 'high_perch');
      expect(h.on).toBe('high_perch');
      expect(gave).toBe(true);
      expect(rolled).toBe(true);
      expect(h.size).toBe(size);
      // return safely to perch or bounce_bed (never locked in or lost)
      for (let k = 0; k < 5 * 120 && h.on !== 'bounce_bed' && h.on !== 'perch'; k++)
        go(w, 1 / 120, { x: h.u > 14 ? -1 : 0 });
      expect(['bounce_bed', 'perch']).toContain(h.on);
      expect(h.mode).not.toBe('lost');
    }
  });

  it('goes higher when jump is held on the amber cushions', () => {
    const peak = (hold: boolean) => {
      const b = climb.BOUNCES[0],
        w = at(b.u, b.y + 0.6, JOURNEY_PINCHES);
      let high = 0,
        up = false;
      go(w, 1.4, { jump: hold }, () => {
        up ||= w.hero.vy > 5;
        if (up) high = Math.max(high, w.hero.y);
      });
      return high;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) + 0.8);
  });

  it('has a side road behind its ear reachable from the brow and back, at size 13 and size 1', () => {
    for (const size of [JOURNEY_PINCHES, 1]) {
      const w = at(4.4, 23, size),
        h = w.hero;
      // hop from right edge of brow onto ear, then walk behind the right eyestalk to the lit nook
      for (let k = 0; k < 4 * 120 && h.on !== 'ear'; k++)
        go(w, 1 / 120, { x: 1, jump: h.u > 4.9 });
      expect(h.on).toBe('ear');
      for (let k = 0; k < 3 * 120 && h.u < 9.8; k++) go(w, 1 / 120, { x: 1 });
      expect(h.on).toBe('ear');
      expect(h.u).toBeGreaterThan(9.5);
      // walk and hop back left to the brow
      for (let k = 0; k < 5 * 120 && h.on !== 'brow'; k++)
        go(w, 1 / 120, { x: -1, jump: h.u < 6.4 });
      expect(h.on).toBe('brow');
      expect(h.size).toBe(size);
      expect(h.mode).not.toBe('lost');
    }
  });

  it('nearly wakes once near the brow: breath pauses, never punishes or blocks him, then sleeps again', () => {
    const w = at(-1.5, 23, JOURNEY_PINCHES, 1.0);
    // already stepped onto brow during at() -> wake started
    expect(w.flags.wake).toBeGreaterThan(0);
    const heldB = climb.wakeBreath(w);
    // keep walking right across the brow while it nearly wakes: breath stays paused, hero is unpunished
    go(w, 1.1, { x: 1 }, () => {
      expect(w.hero.mode).not.toBe('hurt');
      expect(w.hero.mode).not.toBe('lost');
    });
    expect(Math.abs(climb.wakeBreath(w) - heldB)).toBeLessThan(0.01);
    expect(w.hero.u).toBeGreaterThan(1.5);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    // after WAKE.end, breath resumes normally and wake does not re-trigger
    go(w, 3.2);
    expect(w.flags.wake).toBeGreaterThanOrEqual(climb.WAKE.end);
    expect(Math.abs(climb.wakeBreath(w) - climb.breath(w.t))).toBeLessThan(0.01);
  });
});


describe('the edge of a cap', () => {
  it('walking at the first one flips him up onto it, and it throws him on', async () => {
    const { createWorld, step } = await import('../src/rules'),
      { noInput } = await import('../src/core/input'),
      { journey } = await import('../src/journey/level'),
      { level } = await import('../src/journey/places/climb/level');
    const w = createWorld(journey([level]));
    Object.assign(w.hero, { u: 2.6, y: 0, vx: 0, vy: 0 });
    let top = 0;
    for (let i = 0; i < 180; i++) {
      step(w, { ...noInput(), x: 1 });
      if (w.hero.u < 8) top = Math.max(top, w.hero.y);
    }
    expect(top).toBeGreaterThan(1.8);
    expect(w.hero.u).toBeGreaterThan(5.8);
  });
});
