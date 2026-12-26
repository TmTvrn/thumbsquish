import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Ev, World } from '../src/core/world';
import { journey } from '../src/journey/level';
import * as feet from '../src/journey/places/feet/level';
import { resume } from '../src/journey/save';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { solve } from './players/feet';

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
  Object.assign(w.hero, { u: F.u, y: (F.y ?? 0) + 0.02 });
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

describe('the bladder', () => {
  const on = (size: number) => {
    const w = start({ u: feet.BULB.u, y: 0.36 }, size);
    let high = 0;
    go(w, 9, {}, (q) => {
      high = Math.max(high, q.hero.y);
      return q.hero.on === 'high';
    });
    return { w, high };
  };
  it('throws whoever is on its fat end up onto the shelf, the lighter the higher', () => {
    const highs = [13, 8, 5, 1].map((size) => {
      const { w, high } = on(size);
      expect(`${size} ${w.hero.on}`).toBe(`${size} high`);
      return high;
    });
    for (let k = 1; k < highs.length; k++) expect(highs[k]).toBeGreaterThan(highs[k - 1]);
  });
  it('is the only way up: holding right stays below', () => {
    for (let n = 0; n < 12; n++) {
      const w = start({ u: feet.SHELF - 0.7, y: 0.02 });
      go(w, n * 0.35);
      go(w, 12, { x: 1 });
      expect(w.hero.y).toBeLessThan(1);
    }
  });
  it('can be got all the way through, from any moment of the march, whole and small', () => {
    for (const size of [13, 8, 5, 1])
      for (let n = 0; n < 6; n++) {
        const w = createWorld(journey([{ ...feet.level, start: feet.from }]));
        w.hero.size = size;
        go(w, (n * feet.MARCH) / 6);
        let splats = 0;
        solve(w, (q) => {
          splats += q.hero.mode === 'held' ? 1 : 0;
          return q.hero.u >= feet.out.u - 0.5;
        });
        expect(`${size} ${n} ${w.hero.u > feet.out.u - 1} ${splats}`).toBe(`${size} ${n} true 0`);
      }
  }, 60000);
});

describe('riding a foot and hiding in a print', () => {
  it('lets him jump on top of foot #1 while it is down, ride up, and hop onto the roost at size 13 and size 1', () => {
    const F = feet.FEET[feet.RIDE_FOOT];
    for (const size of [JOURNEY_PINCHES, 1]) {
      const w = start({ u: F.u - F.half - 0.8, y: 0.02 }, size);
      // wait until foot #1 is down
      go(w, 6, {}, (q) => feet.step(q, feet.RIDE_FOOT) >= feet.DOWN + 0.05 && feet.step(q, feet.RIDE_FOOT) < 2.1);
      // jump right onto top of foot #1 (steer toward its center so nimble size 1 does not overshoot)
      for (let k = 0; k < 1.5 * 120 && w.hero.on !== 'ride'; k++)
        go(w, 1 / 120, { x: Math.abs(F.u - w.hero.u) > 0.2 ? Math.sign(F.u - w.hero.u) : 0, jump: k < 18 });
      expect(w.hero.on, `size ${size} on ride`).toBe('ride');
      // ride up with the foot until near the top, then hop left onto the roost
      go(w, 2.5, {}, (q) => q.hero.y > feet.ROOST_Y + 0.35);
      expect(w.hero.y, `size ${size} lifted`).toBeGreaterThan(feet.ROOST_Y + 0.35);
      for (let k = 0; k < 2.5 * 120 && w.hero.on !== 'roost'; k++)
        go(w, 1 / 120, { x: Math.abs(6.6 - w.hero.u) > 0.25 ? Math.sign(6.6 - w.hero.u) : 0, jump: k < 18 });
      expect(w.hero.on, `size ${size} on roost`).toBe('roost');
      expect(w.hero.size, `size ${size}`).toBe(size);
    }
  });
  it('the roost cannot be reached from the ground, even with a spring jump at size 1', () => {
    const w = start({ u: 6.6, y: 0.02 }, 1);
    go(w, 0.35, { squash: true });
    go(w, 0.05, { squash: true, jump: true });
    let high = 0;
    go(w, 2, { jump: true }, (q) => {
      high = Math.max(high, q.hero.y);
      return q.hero.on === 'roost';
    });
    expect(w.hero.on).not.toBe('roost');
    expect(high).toBeLessThan(feet.ROOST_Y);
  });
  it('keeps him safe when pressed flat in the deep print under foot #3 at size 13 and size 1', () => {
    const F = feet.FEET[feet.HIDE_FOOT];
    for (const size of [JOURNEY_PINCHES, 1]) {
      const w = start({ u: F.u, y: 0.02 }, size);
      // settle into the deep print before foot #3 falls
      go(
        w,
        6,
        { squash: true },
        (q) => q.t > 0.3 && feet.step(q, feet.HIDE_FOOT) > 1.2 && feet.step(q, feet.HIDE_FOOT) < 1.4,
      );
      const said = go(w, 2.5, { squash: true }, (q) => feet.step(q, feet.HIDE_FOOT) > 2.6);
      expect(
        said.map((e) => e.type),
        `size ${size} thumped`,
      ).toContain('thump');
      expect(
        said.map((e) => e.type),
        `size ${size} no splat`,
      ).not.toContain('splat');
      expect(w.hero.mode, `size ${size}`).not.toBe('held');
      expect(w.hero.size, `size ${size}`).toBe(size);
    }
  });
});
