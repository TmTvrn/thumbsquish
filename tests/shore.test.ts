/** The last stretch: it takes a throw and a big bounce to get home, it cannot be gone round, nothing is lost for good, and afterwards it all begins again. */
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import * as canyon from '../src/journey/places/canyon/level';
import * as shore from '../src/journey/places/shore/level';
import { MIRROR, friendsShown, mirrorStrength } from '../src/journey/places/shore/ending';
import { bounceUp, go, leaveOne, solveShore, toCup, walkTo } from './shoreplayer';

const SIZES = [1, 2, 5, 8, 13];
const at = (size: number) => {
  const w = createWorld(journey([shore.level]));
  w.hero.size = size;
  go(w, 0.4);
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
const play = (w: World, secs: number, input: (k: number) => Partial<Input>) => {
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...input(k) });
    w.events = [];
    if (homeOf(w) > 0) return false;
  }
  return true;
};

describe('the shore is not walked home', () => {
  it('holding right does not finish it', () => {
    for (const size of SIZES) {
      const w = at(size);
      expect(play(w, 20, () => ({ x: 1 }))).toBe(true);
      expect(w.flags.open).toBeFalsy();
    }
  });
  it('nor does mashing jump while he holds it', () => {
    for (const size of SIZES)
      for (const [every, held] of [
        [12, 6],
        [40, 20],
        [70, 50],
        [130, 110],
        [200, 190],
      ]) {
        const w = at(size);
        expect(play(w, 25, (k) => ({ x: 1, jump: k % every < held }))).toBe(true);
      }
  });
  it('nor, without a throw, does anything else he can do with all his clay on', () => {
    let seed = 11;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let n = 0; n < 120; n++) {
      const w = at([2, 5, 13][n % 3]);
      Object.assign(w.hero, { u: 3 + 9 * next(), y: 2.3 });
      let i: Partial<Input> = {},
        left = 0;
      expect(
        play(w, 8, () => {
          if (left-- <= 0) {
            left = 4 + Math.floor(next() * 60);
            i = { x: next() < 0.45 ? 1 : next() < 0.7 ? -1 : 0, jump: next() < 0.6, squash: next() < 0.2 };
          }
          return i;
        }),
      ).toBe(true);
    }
  });
  it('a throw alone leaves the knot on, and the cup shut', () => {
    for (const size of [2, 8, 13]) {
      const w = at(size);
      w.chunks.push({ id: 900, shell: 'shore', u: 5.8, y: 4.5, r: 1, vx: 0, vy: 0, state: 'fly', t: 0, on: null });
      go(w, 1.5);
      expect(w.chunks[0].on).toBe('hang');
      expect(w.flags.open).toBeFalsy();
      expect(toCup(w)).toBe(false);
    }
  });
  it('a big bounce alone lifts the lid only while he is up there', () => {
    for (const size of [2, 5, 13]) {
      const w = at(size);
      expect(bounceUp(w)).toBe(true);
      expect(w.flags.peg).toBe(1);
      expect(w.groups.lid.dy).toBeGreaterThan(2);
      expect(w.flags.open).toBeFalsy();
      expect(toCup(w)).toBe(false);
      expect(w.groups.lid.dy).toBeLessThan(0.1);
      expect(clay(w)).toBe(size);
    }
  });
});
describe('the shore is solved', () => {
  for (const size of SIZES)
    it(`by a big bounce and a pinch left behind, at size ${size}`, () => {
      const w = at(size);
      expect(solveShore(w)).toBe(true);
      go(w, 3);
      expect(w.flags.brought).toBe(size);
      expect(clay(w)).toBe(size);
    });
  it('with the throw first, and the bounce after', () => {
    const w = at(8);
    w.chunks.push({ id: 900, shell: 'shore', u: 6.4, y: 4.5, r: 1, vx: 0, vy: 0, state: 'fly', t: 0, on: null });
    w.hero.size = 7;
    go(w, 1.5);
    expect(bounceUp(w)).toBe(true);
    go(w, 0.5);
    expect(w.flags.open).toBe(1);
    expect(toCup(w)).toBe(true);
  });
  it('and what he left in the dish is his again when he calls, the lid staying up', () => {
    const w = at(13);
    bounceUp(w);
    leaveOne(w);
    go(w, 0.05, { call: true });
    go(w, 2.5);
    expect(w.hero.size).toBe(13);
    expect(w.flags.open).toBe(1);
    expect(toCup(w)).toBe(true);
  });
});
describe('and then it all begins again', () => {
  const whole = () => {
    const w = createWorld(journey([{ ...canyon.level }, shore.level]));
    Object.assign(w.hero, { shell: 'shore', u: -2, y: 0.1 });
    go(w, 0.4);
    return w;
  };
  it('through the hole in the end rock, but only once the cup is lit', () => {
    const w = whole();
    w.flags.plug = 1;
    walkTo(w, 16.3, 20);
    expect(w.hero.shell).toBe('shore');
    Object.assign(w.hero, { u: -2, y: 0.1 });
    w.hero.size = 9;
    w.chunks.push({ id: 900, shell: 'canyon', u: 0, y: 0.5, r: 1, vx: 0, vy: 0, state: 'fly', t: 0, on: null, n: 4 });
    expect(solveShore(w)).toBe(true);
    go(w, 2);
    go(w, 0.1, { jump: true });
    go(w, 2, { x: 1 });
    expect(go(w, 20, { x: 1 }, (q) => q.hero.shell === 'canyon' && !q.flags.again)).toBe(true);
    const fresh = createWorld(w.level);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    expect(w.hero.u).toBeLessThan(-1);
    expect(fresh.hero.u).toBe(-4);
    expect(w.chunks).toEqual([]);
    expect(w.flags).toEqual({});
    expect(homeOf(w)).toBe(0);
    for (const g in w.groups) expect(Math.abs(w.groups[g].dy)).toBeLessThan(0.01);
    expect(w.check.shell).toBe('canyon');
    // and the second time round is like the first
    Object.assign(w.hero, { shell: 'shore', u: -2, y: 0.1 });
    go(w, 0.4);
    expect(toCup(w)).toBe(false);
    expect(solveShore(w)).toBe(true);
  });
});

describe('what is heard and shown there', () => {
  it('the knot snaps, the lid creaks as it moves and knocks as it is caught, and he is shown it once', () => {
    const w = at(8),
      heard: string[] = [];
    let shown = 0;
    const run = (secs: number, i: Partial<Input> = {}) => {
      for (let k = 0; k < secs * 120; k++) {
        step(w, { ...noInput(), ...i });
        for (const e of w.events) if (e.type === 'gear') heard.push(e.id!);
        w.events = [];
        if (w.shot) {
          expect(w.shot.keep).toBe(11.75);
          shown += 1 / 120;
        }
      }
    };
    // (set down in the dish as out of a big bounce, a pinch already lying there)
    w.chunks.push({ id: 900, shell: 'shore', u: 6.4, y: 4.5, r: 1, vx: 0, vy: 0, state: 'fly', t: 0, on: null });
    w.hero.size = 7;
    run(1.5);
    expect(heard).toEqual(['nod']);
    Object.assign(w.hero, { u: 5.4, y: 4.6, vy: -1, on: null, mode: 'air' });
    w.flags.sprung = 1;
    run(4);
    expect(heard[1]).toBe('snap');
    expect(heard).toContain('creak');
    expect(heard.filter((id) => id === 'creak').length).toBeLessThan(4);
    expect(heard.filter((id) => id === 'knock')).toHaveLength(1);
    expect(heard.filter((id) => id === 'snap')).toHaveLength(1);
    expect(shown).toBeGreaterThan(1.5);
    expect(shown).toBeLessThan(2.5);
    expect(w.shot).toBeNull();
  });
});

describe('the shore at the end: gathered friends and wet mirror-stone', () => {
  it('shows whoever he has helped, and gathers all three stand-ins once the cup is lit', () => {
    const w = at(JOURNEY_PINCHES);
    expect(friendsShown(w)).toBe(0);
    w.friends.push('crust');
    expect(friendsShown(w)).toBe(1);
    w.friends.push('helper', 'small');
    expect(friendsShown(w)).toBe(3);
    // standalone shore with no prior friends still celebrates once the cup is lit
    const solo = at(JOURNEY_PINCHES);
    expect(friendsShown(solo)).toBe(0);
    expect(solveShore(solo)).toBe(true);
    expect(friendsShown(solo)).toBe(3);
  });

  it('shows his faint reflection in the wet stone when he stands near it, and fades away when he leaves', () => {
    const w = at(JOURNEY_PINCHES);
    expect(mirrorStrength(w)).toBe(0);
    Object.assign(w.hero, { u: MIRROR.u, y: MIRROR.y });
    expect(mirrorStrength(w)).toBeGreaterThan(0.95);
    Object.assign(w.hero, { u: MIRROR.u - 4, y: MIRROR.y });
    expect(mirrorStrength(w)).toBe(0);
  });
});

