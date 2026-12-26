import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { pickUp, stampOff } from '../src/rules/clay/hand';
import { comeBack } from '../src/rules/hero/trouble';
import { mindOf } from '../src/rules/mind';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey, ORDER } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import type { Stretch } from '../src/journey/level/stretch';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as canyon from '../src/journey/places/canyon/level';
import * as rope from '../src/journey/places/rope/level';
import * as feet from '../src/journey/places/feet/level';
import * as chase from '../src/journey/places/chase/level';
import * as crown from '../src/journey/places/crown/level';
import * as cave from '../src/journey/places/cave/level';
import * as climb from '../src/journey/places/climb/level';
import * as steps from '../src/journey/places/steps/level';
import * as peep from '../src/journey/places/peep/level';
import * as shore from '../src/journey/places/shore/level';
import { lidOff } from './shoreplayer';

const L = { canyon, steps, rope, feet, chase, cave, peep, climb, crown, shore };
type Id = keyof typeof L;

const go = (w: World, secs: number, i: Partial<Input> = {}, see?: () => void) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    for (const e of w.events) said.push(e.type);
    w.events = [];
    see?.();
  }
  return said;
};
/** One place by itself, so that no hole takes him away. */
const at = (id: Id, u: number, y: number, size = JOURNEY_PINCHES) => {
  const l: Stretch = { ...L[id].level, start: { u, y } },
    w = createWorld(journey([l]));
  w.hero.size = size;
  if (id === 'canyon') {
    // the stone before the hollow is up already: he is set down behind it
    w.flags.plug = 1;
    w.groups.dish.dy = -canyon.DOWN;
    w.groups.plug.dy = canyon.UP;
  }
  go(w, 0.6);
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);

describe('walls', () => {
  it('walked into, leave him standing', () => {
    for (const size of [6, 9, 13]) {
      const w = at('canyon', 12.5, 1, size);
      let flat = 0;
      go(w, 2, { x: 1 }, () => (flat = Math.max(flat, w.hero.squash)));
      expect(w.hero.u).toBeGreaterThan(13);
      expect(flat).toBe(0);
    }
  });
  it('under a low roof still press him flat, and he creeps on', () => {
    const w = at('cave', -4.9, 0.1);
    w.flags.eye = cave.BORED; // who looks in (cave.test.ts) has lost interest: this is about the roof
    let flat = 0;
    go(w, 5, { x: 1 }, () => (flat = Math.max(flat, w.hero.squash)));
    expect(flat).toBeGreaterThan(0.3);
    expect(w.hero.u).toBeGreaterThan(2);
  });
});

/** Where to set him down near each end of each place: [u, y]. */
const ENDS: Record<Id, [number, number][]> = {
  canyon: [
    [-12, 0.2],
    [13, 1],
  ],
  rope: [
    [-8, 0.2],
    [36, rope.CREST + 0.2],
  ],
  steps: [
    [-8, 0.2],
    [75, 9.9],
  ],
  feet: [
    [-8, 0.2],
    [17, 0.2],
  ],
  cave: [
    [-4.9, 0.1],
    [5.5, -0.9],
    [7, 3],
  ],
  peep: [
    [-8, 0.2],
    [80.5, 14.7],
  ],
  climb: [
    [-6, 0.2],
    [11, 2.9],
  ],
  chase: [
    [-8, 0.2],
    [109, 0.2],
  ],
  crown: [
    [-8, 0.2],
    [22, 0.2],
  ],
  shore: [
    [-4, 0.2],
    [15, 1.3],
  ],
};

describe('the end walls of a place', () => {
  it.each([...ORDER])('%s: cannot be climbed out over, jumping at them for a minute', (id) => {
    const ends = L[id].level.shell.blocks.filter((b) => b.end),
      lo = Math.min(...ends.map((b) => b.u1)),
      hi = Math.max(...ends.map((b) => b.u0));
    for (const [u, y] of ENDS[id]) {
      const x = u < 0 ? -1 : 1;
      // a jump held long, and one tapped quickly
      for (const [every, held] of [
        [90, 60],
        [31, 20],
      ]) {
        const w = at(id, u, y);
        let out = '';
        for (let k = 0; k < 30 * 120 && !out; k++) {
          step(w, { ...noInput(), x, jump: k % every < held });
          w.events = [];
          const h = w.hero;
          const atEnd = h.u < lo + 0.8 || h.u > hi - 0.8;
          if (h.u < lo || h.u > hi || h.mode === 'lost' || (atEnd && h.mode === 'cling'))
            out = `${h.mode} at ${h.u.toFixed(2)},${h.y.toFixed(2)}`;
        }
        expect(out).toBe('');
      }
    }
  });
});

const intoCup = (w: World, i: Partial<Input> = {}) => {
  lidOff(w);
  Object.assign(w.hero, { u: 11.75, y: 3.2, vx: 0, vy: 0, on: null, mode: 'air' });
  go(w, 3, i);
};

describe('the cup', () => {
  it('keeps him while the way he came is still held, and lets go at a fresh push', () => {
    for (const x of [1, -1]) {
      const w = at('shore', -4, 0.2);
      intoCup(w, { x });
      expect(homeOf(w)).toBe(1);
      expect(w.hero.act).toBe('home');
      go(w, 0.2);
      go(w, 1.5, { x });
      expect(w.hero.act).not.toBe('home');
      expect(Math.sign(w.hero.u - 11.75)).toBe(x);
    }
  });
  it('counts what he has with him, not what is taken, however he calls', () => {
    const w = at('shore', -4, 0.2);
    stampOff(w, 4);
    const left = w.chunks[0].u;
    go(w, 1.5, { x: 1 });
    go(w, 0.1, { call: true });
    intoCup(w);
    go(w, 0.1, { call: true });
    go(w, 2);
    expect(w.flags.brought).toBe(JOURNEY_PINCHES - 4);
    expect(w.chunks).toMatchObject([{ state: 'taken', u: left, n: 4 }]);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
  });
});

describe('stamped clay', () => {
  it('never leaves him less than five, and is his again when he touches it', () => {
    const w = at('canyon', -3, 0.1); // the feet pick up by themselves
    expect(stampOff(w, 20)).toBe(JOURNEY_PINCHES - 5);
    expect(stampOff(w, 1)).toBe(0);
    pickUp(w);
    expect(w.hero.size).toBe(5);
    go(w, 1);
    w.events = [];
    pickUp(w);
    expect(w.events.map((e) => e.type)).toEqual(['absorb']);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    expect(w.chunks).toEqual([]);
  });
  it('stays where it is when he falls out of the world', () => {
    const w = at('feet', -5, 0.1);
    stampOff(w, 3);
    comeBack(w, mindOf(w));
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 3);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
  });
});
