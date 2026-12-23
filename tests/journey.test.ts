import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import type { Stretch } from '../src/journey/level/stretch';
import { homeOf } from '../src/journey/level/cup';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as canyon from '../src/journey/places/canyon/level';
import * as cave from '../src/journey/places/cave/level';
import * as shore from '../src/journey/places/shore/level';
import { lidOff, solveShore } from './shoreplayer';
const start = (l: Stretch, u: number): Stretch => ({ ...l, start: { u, y: 0.1 } }),
  places = [start(canyon.level, -4), start(cave.level, -3.6), start(shore.level, -3.9)];
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
const run = (w: World, secs: number, i: Partial<Input> = {}, see?: (w: World) => void) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    for (const e of w.events) said.push(e.type);
    w.events = [];
    see?.(w);
  }
  return said;
};
const fresh = (size = JOURNEY_PINCHES, from = 0): World => {
  const w = createWorld(journey(places.slice(from)));
  w.hero.size = size;
  run(w, 0.4);
  return w;
};
const toss = (w: World, hold = 0.05) => [...run(w, hold, { throw: true }), ...run(w, 1.1)];
/** The canyon's way in: one wound-up throw into the dish pulls the plug, and he calls the pinch back. */
const unplug = (w: World) => {
  for (let k = 0; k < 8 * 120 && w.hero.u < 0.5; k++) run(w, 1 / 120, { x: 1 });
  run(w, 0.5);
  run(w, 0.6, { throw: true, y: 1 });
  run(w, 2);
  run(w, 0.05, { call: true });
  run(w, 2.5);
};
describe('he is one big soft body', () => {
  it('rolls all the way home, and all of him goes into the cup', () => {
    const w = fresh();
    let stuck = 0,
      last = 0,
      t = 0;
    const at: string[] = [];
    unplug(w);
    expect(w.flags.plug).toBe(1);
    while (w.hero.shell !== 'shore' && t++ < 90 * 120) {
      const h = w.hero;
      if (at.at(-1) !== h.shell) at.push(h.shell);
      const wait = cave.isWatched(w); // in the cave: not a move while the big one looks
      stuck = !wait && Math.abs(h.u - last) < 0.002 ? stuck + 1 : 0;
      last = h.u;
      step(w, { ...noInput(), x: wait ? 0 : 1, jump: stuck > 60 });
      if (stuck > 100) stuck = 0;
      w.events = [];
    }
    at.push(w.hero.shell);
    expect(solveShore(w)).toBe(true);
    console.log('home after', w.t.toFixed(1), at.join(' > '));
    expect(at).toEqual(['canyon', 'cave', 'shore']);
    expect(homeOf(w)).toBe(1);
    expect(w.flags.brought).toBe(JOURNEY_PINCHES);
  });
  it('gets out of the cup again, and what he left lying about there comes in after him', () => {
    const w = fresh(8, 2);
    lidOff(w);
    w.chunks.push({ id: 900, shell: 'shore', u: 9.5, y: 0.6, r: 1, vx: 0, vy: 0, state: 'fly', t: 0, on: null, n: 5 });
    Object.assign(w.hero, { u: 11.75, y: 3.2, vx: 0, vy: 0, on: null, mode: 'air' });
    run(w, 4);
    expect(homeOf(w)).toBe(1);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    run(w, 0.1, { jump: true });
    let out = false;
    run(w, 1.5, { x: -1 }, (q) => {
      out ||= q.hero.act !== 'home' && q.hero.u < 11;
    });
    expect(out).toBe(true);
  });
  it('throws off chunks, never the lot: each is one pinch, further when he winds up', () => {
    const reach = (hold: number) => {
      const w = fresh();
      let most = 0;
      run(w, hold, { throw: true });
      run(w, 1.5, {}, (q) => {
        for (const l of q.chunks) most = Math.max(most, l.u - q.hero.u);
      });
      expect(w.hero.size).toBe(JOURNEY_PINCHES - 1);
      expect(clay(w)).toBe(JOURNEY_PINCHES);
      return most;
    };
    const a = reach(0.05),
      b = reach(0.8);
    console.log('thrown', a.toFixed(2), b.toFixed(2));
    expect(b).toBeGreaterThan(a * 2);
  });
  it('chunks that land together run into one, and it goes back into him when he calls, or rolls over it', () => {
    const w = fresh(),
      said: string[] = [];
    for (let n = 0; n < 4; n++) said.push(...toss(w));
    run(w, 2);
    expect(said).toContain('merge');
    expect(w.chunks.length).toBe(1);
    expect(w.chunks[0].n).toBe(4);
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 4);
    run(w, 0.05, { call: true });
    run(w, 2.5);
    expect(w.chunks.length).toBe(0);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    toss(w);
    toss(w);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
    run(w, 1.2, { x: 1 });
    run(w, 1);
    expect(w.chunks.length).toBe(0);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
  it('can throw himself away down to the last pinch; then his hand is empty, and he does not whistle', () => {
    const w = fresh();
    for (let n = 0; n < JOURNEY_PINCHES - 1; n++) {
      run(w, 0.05, { throw: true });
      run(w, 0.8);
    }
    expect(w.hero.size).toBe(1);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
    const said = run(w, 0.3, { throw: true });
    expect(said).toContain('empty');
    expect(said).not.toContain('call');
  });
  it('gets slower and heavier with every pinch', () => {
    const far = (size: number) => {
      const w = fresh(size);
      Object.assign(w.hero, { u: -5 });
      const u = w.hero.u;
      run(w, 1, { x: 1 });
      return w.hero.u - u;
    };
    const a = [5, 9, 13].map(far);
    console.log('a second of going', a.map((v) => v.toFixed(2)).join(' '));
    expect(a[0]).toBeGreaterThan(a[1]);
    expect(a[1]).toBeGreaterThan(a[2]);
    expect(a[2]).toBeGreaterThan(2);
  });
  it('is never off the map, not a number, or short of clay', () => {
    for (let seed = 1; seed < 9; seed++) {
      const w = fresh(JOURNEY_PINCHES, seed % 3);
      let r = seed * 7919,
        i = noInput();
      for (let k = 0; k < 30 * 120; k++) {
        if (k % 30 === 0) {
          r = (r * 48271) % 2147483647;
          i = {
            ...noInput(),
            x: ((r >> 3) % 3) - 1 || 1,
            jump: (r >> 6) % 3 === 0,
            squash: (r >> 9) % 7 === 0,
            throw: (r >> 12) % 4 === 0,
            call: (r >> 15) % 9 === 0,
          };
        }
        step(w, i);
        w.events = [];
        expect(Number.isFinite(w.hero.u + w.hero.y)).toBe(true);
        expect(w.hero.y).toBeGreaterThan(-9);
        if (w.hero.mode !== 'lost') expect(clay(w)).toBeLessThanOrEqual(JOURNEY_PINCHES);
      }
    }
  });
});
