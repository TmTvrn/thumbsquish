import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Ev, World } from '../src/core/world';
import { journey } from '../src/journey/level';
import * as feet from '../src/journey/places/feet/level';
import { resume } from '../src/journey/save';
import { JOURNEY_PINCHES } from '../src/rules/tuning';

const start = (at = feet.from, size = JOURNEY_PINCHES) => {
  const w = createWorld(journey([{ ...feet.level, start: at }]));
  w.hero.size = size;
  return w;
};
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
const taken = (w: World) => w.chunks.filter((l) => l.state === 'taken');
/** Puts him in the middle of print i just before its foot falls, until it has had him and let him go again. */
const stampedAt = (i: number) => {
  const F = feet.FEET[i],
    w = start({ u: -5, y: 0.02 });
  go(w, 9, {}, (q) => q.t > 0.5 && feet.step(q, i) >= 1 && feet.step(q, i) < 1.1);
  Object.assign(w.hero, { u: F.u, y: 0.02 });
  go(w, 2, {}, (q) => taken(q).length > 0);
  go(w, 6, {}, (q) => q.hero.mode !== 'held' && !!q.hero.on);
  return w;
};
/** Watches the shadows: walks to `to`, stopping short of each print until its foot has just gone up. */
const cross = (w: World, to = 16.6) => {
  const said: string[] = [],
    dir = Math.sign(to - w.hero.u);
  for (let k = 0; k < 60 * 120 && (to - w.hero.u) * dir > 0; k++) {
    const h = w.hero,
      ahead = feet.FEET.findIndex((F, i) => {
        const edge = F.u - dir * F.half,
          d = (edge - h.u) * dir;
        return d > 0.1 && d < 0.75 && !(feet.step(w, i) > 3.1 && feet.step(w, i) < 3.9);
      });
    said.push(...go(w, 1 / 120, { x: ahead < 0 ? dir : 0 }).map((e) => e.type));
  }
  return said;
};

describe('under the feet', () => {
  it('holding right from the entrance is stamped on, however soon he sets off', () => {
    for (const size of [JOURNEY_PINCHES, 5])
      for (const wait of [0, 0.1, 0.3, 0.5]) {
        const w = start(feet.from, size);
        if (wait) go(w, wait);
        const said = go(w, 20, { x: 1 }, (q) => q.hero.u > 15.6);
        expect(said.map((e) => e.type)).toContain('splat');
      }
  });
  it('a stamp leaves pinches stuck in the print: walking over them does nothing', () => {
    const w = stampedAt(0);
    expect(taken(w)).toMatchObject([{ n: 2, u: feet.FEET[0].u, y: 0 }]);
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 2);
    go(w, 0.1, { call: true });
    expect(taken(w).length).toBe(1); // calling does not bring it
    go(w, 6, { x: 1 }, (q) => q.hero.u > feet.FEET[0].u + 1.8);
    expect(w.hero.u).toBeGreaterThan(feet.FEET[0].u + 1.8);
    expect(taken(w).length).toBe(1);
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 2);
  });
  it('is won back after the foot has come down again and lifted, at every print, the last one too', () => {
    for (let i = 0; i < feet.FEET.length; i++) {
      const F = feet.FEET[i],
        w = stampedAt(i),
        beside = F.u - F.half - 0.6;
      // back beside the print, and there until the foot has stamped once more and is up again
      go(w, 6, { x: -1 }, (q) => q.hero.u < beside);
      let thumped = false;
      go(w, 9, {}, (q) => {
        thumped ||= feet.step(q, i) >= 1.66 && feet.step(q, i) < feet.LOOSE;
        expect(taken(q).length).toBe(1);
        return thumped && feet.step(q, i) >= feet.LOOSE + 0.05;
      });
      const said = go(w, 2, { x: 1 }, (q) => !taken(q).length);
      expect(said.map((e) => e.type)).not.toContain('splat');
      expect(taken(w)).toEqual([]);
      expect(w.hero.size).toBe(JOURNEY_PINCHES);
    }
  });
  it('holding right leaves him short from most moments of the march, and always gets him out', () => {
    const PHASES = 21,
      end: number[] = [];
    for (let n = 0; n < PHASES; n++) {
      const w = start();
      go(w, (n * feet.MARCH) / PHASES);
      go(w, 30, { x: 1 }, (q) => q.hero.u > 16.5);
      expect(w.hero.u).toBeGreaterThan(16.5);
      expect(w.hero.size + taken(w).reduce((a, l) => a + l.n!, 0)).toBe(JOURNEY_PINCHES);
      end.push(w.hero.size);
    }
    console.log('feet, holding right', end.join(' '));
    expect(end.filter((n) => n < JOURNEY_PINCHES).length).toBeGreaterThan(PHASES / 2);
  });
  it('lets him who waits for the feet through whole, from any moment of the march', () => {
    for (let n = 0; n < 14; n++) {
      const w = start();
      go(w, (n * feet.MARCH) / 14);
      const said = cross(w);
      expect(w.hero.u).toBeGreaterThan(16.5);
      expect(said).not.toContain('splat');
      expect(w.hero.size).toBe(JOURNEY_PINCHES);
    }
  });
  it('takes nothing from a small one, never leaves him less than five, and never holds anybody up', () => {
    for (const size of [1, 3, 6, JOURNEY_PINCHES])
      for (let n = 0; n < 14; n++) {
        const w = start(feet.from, size);
        go(w, (n * feet.MARCH) / 14);
        go(w, 30, { x: 1 }, (q) => q.hero.u > 16.5);
        expect(w.hero.u).toBeGreaterThan(16.5);
        expect(w.hero.size).toBeGreaterThanOrEqual(Math.min(size, 5));
        expect(w.hero.size + taken(w).reduce((a, l) => a + l.n!, 0)).toBe(size);
      }
  });
  it('can still be won back from the next place, and after a reload', () => {
    for (const reload of [false, true]) {
      const F = feet.FEET[0],
        w = createWorld(journey([{ ...feet.level, start: { u: 16, y: 0.1 } }]));
      if (reload) resume(w, [feet.level], { place: 'feet', stamped: 2, settings: {} });
      else {
        w.hero.size -= 2;
        const l = { id: 0, shell: 'feet', u: F.u, y: 0, r: 0.3, vx: 0, vy: 0, t: feet.STUCK, on: null, n: 2 };
        w.chunks.push({ ...l, state: 'taken' });
      }
      expect(taken(w)).toMatchObject([{ u: F.u, t: feet.STUCK, n: 2 }]);
      expect(w.hero.size).toBe(JOURNEY_PINCHES - 2);
      // to just right of the print, a stamp there, and in as it lifts
      cross(w, reload ? F.u - F.half - 0.6 : F.u + F.half + 0.9);
      let thumped = false;
      go(w, 9, {}, (q) => {
        thumped ||= feet.step(q, 0) >= 1.66 && feet.step(q, 0) < feet.LOOSE;
        return thumped && feet.step(q, 0) >= feet.LOOSE + 0.05;
      });
      go(w, 2, { x: Math.sign(F.u - w.hero.u) }, (q) => !taken(q).length);
      expect(w.hero.size).toBe(JOURNEY_PINCHES);
    }
  });
  it('warns about a second before each fall', () => {
    const w = start();
    let warned = -1;
    for (let k = 0; k < 9 * 120; k++) {
      const said = go(w, 1 / 120);
      if (said.some((e) => e.id === 'giant-warn' && e.u === feet.FEET[0].u)) warned = w.t;
      if (warned >= 0 && said.some((e) => e.type === 'thump' && e.u === feet.FEET[0].u)) {
        expect(w.t - warned).toBeGreaterThan(0.9);
        expect(w.t - warned).toBeLessThan(1.4);
        return;
      }
    }
    throw new Error('no thump');
  });
  it('is not heard from another place', () => {
    const w = createWorld(
      journey([
        { ...feet.level, id: 'away', shell: { ...feet.shell, id: 'away' }, things: [], rules: undefined },
        feet.level,
      ]),
    );
    const said = go(w, 9);
    expect(said.filter((e) => e.type === 'thump' || e.type === 'creak')).toEqual([]);
  });
});
