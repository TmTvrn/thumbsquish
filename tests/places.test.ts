import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey, ORDER } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as rope from '../src/journey/places/rope/level';
import * as feet from '../src/journey/places/feet/level';
import * as climb from '../src/journey/places/climb/level';
import { solveShore } from './shoreplayer';
/** The three stretches that are still grey: they can be done, with all of him, and not without the thing they are about. */
const L = { rope, feet, climb },
  start = (id: keyof typeof L, size = JOURNEY_PINCHES) => {
    const l = L[id],
      w = createWorld(journey([{ ...l.level, start: { u: -5, y: 0.1 } }]));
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
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
describe('the rope lift', () => {
  it('does not carry all of him; it does when he throws enough of himself up first, and then he has them back', () => {
    const w = start('rope');
    go(w, 6, { x: 1 }, (q) => q.hero.u > 2.95);
    go(w, 2);
    expect(w.hero.on).toBe('lift');
    expect(w.groups.lift.dy).toBeLessThan(0.05);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    const seen: number[] = [];
    for (let n = 0; n < 4; n++) {
      go(w, 0.75, { throw: true, y: 1 });
      go(w, 1.6);
      seen.push(w.groups.lift.dy);
    }
    console.log(
      'lift',
      seen.map((v) => v.toFixed(2)).join(' '),
      'size',
      w.hero.size,
      'chunks',
      w.chunks.map((l) => `${l.n ?? 1}@${l.u.toFixed(1)},${l.y.toFixed(1)}`).join(' '),
    );
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 4);
    go(w, 2);
    expect(w.groups.lift.dy).toBeGreaterThan(rope.UP - 0.12);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
    go(w, 4, { x: 1 }, (q) => q.hero.u > 6.2);
    expect(w.hero.on).toBe('top');
    go(w, 0.05, { call: true });
    go(w, 2.5);
    console.log('on top', w.hero.u.toFixed(2), w.hero.y.toFixed(2), 'size', w.hero.size);
    expect(w.chunks.length).toBe(0);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
});
describe('the feet', () => {
  it('flatten whoever stands there, and let go of him again', () => {
    const w = start('feet', 5);
    w.hero.u = feet.FEET[0].u;
    const said = go(w, 9);
    expect(said).toContain('splat');
    expect(said).toContain('peel');
    expect(clay(w)).toBe(5);
    expect(w.hero.mode).not.toBe('held');
  });
  it('can be crossed by waiting for each one, all of him on', () => {
    const w = start('feet');
    let hit = 0,
      t = 0;
    while (w.hero.u < 15.6 && t++ < 60 * 120) {
      const h = w.hero,
        i = feet.FEET.findIndex((f) => h.u < f.u + f.half + 0.3),
        F = feet.FEET[i],
        p = F ? feet.step(w, i) : 0;
      let x = 1;
      if (F && h.u > F.u - F.half - 0.75 && h.u < F.u - F.half - 0.1 && !(p > 3.1 && p < 3.9)) x = 0;
      step(w, { ...noInput(), x });
      hit += w.events.filter((e) => e.type === 'splat').length;
      w.events = [];
    }
    console.log('feet: crossed in', (t / 120).toFixed(1), 'splats', hit);
    expect(w.hero.u).toBeGreaterThan(15.5);
    expect(hit).toBe(0);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
});
describe('the climb', () => {
  it('has ground all the way to both walls', () => {
    for (const x of [-1, 1])
      for (const size of [JOURNEY_PINCHES, 5]) {
        const w = start('climb', size);
        let low = 9;
        go(w, 9, { x }, (q) => {
          low = Math.min(low, q.hero.y);
          return false;
        });
        expect(low).toBeGreaterThan(-0.05);
      }
  });
  const up = (cap: number, held: boolean, whole = true) => {
    const c = climb.CAPS[cap],
      w = start('climb', whole ? JOURNEY_PINCHES : 5);
    Object.assign(w.hero, { u: c.u, y: c.y + 1.2, vx: 0, vy: 0, on: null, mode: 'air' });
    let top = 0,
      hit = false;
    go(w, 2.5, { jump: held }, (q) => {
      hit ||= q.hero.vy > 2;
      if (hit) top = Math.max(top, q.hero.y);
      return hit && q.hero.vy < -1;
    });
    return top - c.y;
  };
  it('needs the big bounce when he is whole', () => {
    const a = [up(0, false), up(0, true), up(0, false, false), up(0, true, false)];
    console.log('cap: whole', a[0].toFixed(2), a[1].toFixed(2), 'alone', a[2].toFixed(2), a[3].toFixed(2));
    const need = [2.75 - climb.CAPS[0].y, 5.65 - climb.CAPS[1].y, 10.55 - climb.CAPS[2].y];
    console.log('needed', need.map((v) => v.toFixed(2)).join(' '));
    for (const n of need) {
      expect(a[1]).toBeGreaterThan(n + 0.25);
      expect(a[0]).toBeLessThan(n);
    }
  });
});
describe('the whole level', () => {
  it('goes from the canyon to the cup through all six places, with all of him', async () => {
    const mods: Record<string, any> = {
        canyon: await import('../src/journey/places/canyon/level'),
        cave: await import('../src/journey/places/cave/level'),
        shore: await import('../src/journey/places/shore/level'),
        rope,
        feet,
        climb,
      },
      w = createWorld(journey(ORDER.map((id) => ({ ...mods[id].level, start: { u: -4, y: 0.1 } }))));
    const h = w.hero,
      been: string[] = [],
      T0 = () => (w.t - 0).toFixed(0),
      on = (id: string) => h.shell === id,
      walk = (id: string, till: (w: World) => boolean = () => false) => {
        let still = 0,
          last = 0;
        for (let k = 0; k < 40 * 120 && on(id) && homeOf(w) < 1 && !till(w); k++) {
          const wait = mods.cave.isWatched(w); // in the cave: not a move while the big one looks
          still = !wait && Math.abs(h.u - last) < 0.002 ? still + 1 : 0;
          last = h.u;
          step(w, { ...noInput(), x: wait ? 0 : 1, jump: still > 60 });
          if (still > 100) still = 0;
          w.events = [];
        }
      };
    const to = (u: number) => go(w, 8, { x: Math.sign(u - h.u) }, () => Math.abs(h.u - u) < 0.06),
      spring = (x: number, till: (w: World) => boolean) => go(w, 2.2, { jump: true, x }, till);
    for (const id of ORDER) {
      go(w, 1.2);
      been.push(`${h.shell} ${T0()}`);
      expect(h.shell).toBe(id);
      if (id === 'rope') {
        to(2.95);
        go(w, 0.6);
        for (let n = 0; n < 4; n++) {
          go(w, 0.75, { throw: true, y: 1 });
          go(w, 1);
        }
        go(w, 2.5);
        go(w, 5, { x: 1 }, () => h.u > 6.2);
        go(w, 0.05, { call: true });
        go(w, 2.5);
        expect(h.size).toBe(JOURNEY_PINCHES);
        walk(id);
      } else if (id === 'feet') {
        for (let k = 0; k < 40 * 120 && on(id); k++) {
          const i = feet.FEET.findIndex((f) => h.u < f.u + f.half + 0.3),
            F = feet.FEET[i],
            p = F ? feet.step(w, i) : 0;
          step(w, {
            ...noInput(),
            x: F && h.u > F.u - F.half - 0.75 && h.u < F.u - F.half - 0.1 && !(p > 3.1 && p < 3.9) ? 0 : 1,
          });
          w.events = [];
        }
      } else if (id === 'climb') {
        const hop = (cap: number, x: number, land: string) => {
          const c = climb.CAPS[cap];
          for (let n = 0; n < 12 && h.on !== land; n++) {
            to(c.u - x * 1.5);
            go(w, 0.5, { x, jump: true }, () => h.y > c.y + 0.3 && Math.abs(h.u - c.u) < 0.5);
            go(w, 1.2, { jump: true }, () => h.vy > 6);
            go(w, 1.6, { jump: true, x }, () => h.on === land);
          }
          console.log(land, h.on, h.u.toFixed(1), h.y.toFixed(1), T0());
        };
        hop(0, 1, 't1');
        hop(1, -1, 't2');
        go(w, 4, { x: -1 }, () => h.u < -2.8);
        hop(2, 1, 't4');
        walk(id);
      } else {
        if (id === 'canyon') {
          // the way in: one wound-up throw into the dish pulls the plug, and he calls the pinch back
          to(0.5);
          go(w, 0.6, { throw: true, y: 1 });
          go(w, 2);
          go(w, 0.05, { call: true });
          go(w, 2.5);
        }
        if (id === 'shore') expect(solveShore(w)).toBe(true);
        else walk(id);
      }
    }
    console.log(been.join(' > '), 'home', w.t.toFixed(1));
    expect(homeOf(w)).toBe(1);
    expect(w.flags.brought).toBe(JOURNEY_PINCHES);
  });
});
