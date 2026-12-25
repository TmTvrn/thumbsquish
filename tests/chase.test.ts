/** The chase: it warns, it cannot be outrun over the long stretch from a standing start, a pinch stops it, and none of his clay is ever lost. */
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { comeBack } from '../src/rules/hero/trouble';
import { mindOf } from '../src/rules/mind';
import { noInput, type Input } from '../src/core/input';
import type { Ev, World } from '../src/core/world';
import { journey } from '../src/journey/level';
import {
  EAT,
  FRONT,
  GULP,
  IDLE,
  PANT,
  RUN,
  SEE,
  SLEEP,
  SNAP,
  WEDGE,
  WEDGED,
  beastOf,
  inBelly,
  set,
} from '../src/journey/beast/rules';
import * as cave from '../src/journey/places/cave/level';
import * as chase from '../src/journey/places/chase/level';
import { scaleOf } from '../src/rules/tuning';
import { speedOf } from '../src/rules/tuning';
import { go, callAll } from './players/hands';
import { dash, solve, waitForPant } from './players/chase';

const world = (u = -5, y = 0.1, size = 13) => {
  const w = createWorld(journey([{ ...chase.level, start: { u, y } }]));
  w.hero.size = size;
  go(w, 0.4);
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
/** Plays, and keeps what was said. */
const play = (w: World, secs: number, i: Partial<Input> = {}, see?: () => void) => {
  const said: Ev[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    said.push(...w.events);
    w.events = [];
    see?.();
  }
  return said;
};

describe('the one that gets tired', () => {
  it('is faster than he is at any size, and has to stop and pant', () => {
    for (let n = 1; n <= 13; n++) expect(chase.LAIR.speed).toBeGreaterThan(speedOf(n));
    expect(chase.LAIR.pant).toBeGreaterThanOrEqual(2.5);
  });
  it('sleeps until he is up on the long rock, and cannot reach him there', () => {
    const w = world();
    play(w, 8, { x: 1 });
    expect(beastOf(w, 'chase').s).toBe(SLEEP);
    const w2 = world(3, 1.6);
    const states = new Set<number>();
    play(w2, 14, {}, () => states.add(beastOf(w2, 'chase').s));
    expect(states.has(SEE) && states.has(RUN) && states.has(PANT)).toBe(true);
    expect(w2.hero.size).toBe(13);
  });
  it('rears up for most of a second before every run', () => {
    const w = world(3, 1.6);
    let seeing = 0,
      least = 9,
      last = 0,
      first = true;
    play(w, 14, {}, () => {
      const b = beastOf(w, 'chase');
      if (b.s === SEE) seeing += 1 / 120;
      if (b.s === RUN && last === SEE) {
        // (the first was half over when the watching began)
        if (!first) least = Math.min(least, seeing);
        first = false;
      }
      if (b.s !== SEE) seeing = 0;
      last = b.s;
    });
    expect(least).toBeGreaterThan(0.75);
    expect(least).toBeLessThan(9);
  });
  it('never stalls in IDLE when he perches close above it on a rock', () => {
    for (const [label, u] of [
      ['rock1 lip', 6.0],
      ['rock2', 18.5],
      ['rock3', 30.5],
    ] as const) {
      const w = world(u, 1.55);
      let maxIdle = 0,
        snaps = 0,
        pants = 0,
        prev = SLEEP;
      play(w, 14, {}, () => {
        const b = beastOf(w, 'chase');
        if (b.s === IDLE) maxIdle = Math.max(maxIdle, b.t);
        if (b.s === SNAP && prev !== SNAP) snaps++;
        if (b.s === PANT && prev !== PANT) pants++;
        prev = b.s;
      });
      expect(maxIdle, `${label} max IDLE`).toBeLessThan(1.5);
      expect(snaps, `${label} snaps`).toBeGreaterThanOrEqual(2);
      expect(pants, `${label} pants`).toBeGreaterThanOrEqual(2);
      expect(w.hero.size, `${label} safe`).toBe(13);
    }
  });
  it('catches him who just runs across the long bare stretch', () => {
    const w = world(31, 1.6);
    set(w, 'chase', 25, 1, IDLE, 1);
    dash(w, undefined, 8);
    expect(w.hero.size).toBeLessThan(13);
    expect(clay(w)).toBe(13);
  });
  it('lets him by who waits for it to pant', () => {
    const w = world(31.5, 1.6);
    set(w, 'chase', 25, 1, IDLE, 1);
    dash(w, waitForPant, 30, () => expect(w.hero.size).toBe(13));
    expect(w.hero.u).toBeGreaterThan(chase.CAP.u + 1);
  });
  it('stops to eat a pinch, and gives it up when he calls', () => {
    const w = world(40, 0.1);
    set(w, 'chase', 32, 1, RUN);
    go(w, 0.05, { x: -1, throw: true });
    const said = play(w, 1.2);
    expect(beastOf(w, 'chase').s).toBe(EAT);
    expect(said.filter((e) => e.type === 'hurt')).toEqual([]);
    expect(inBelly(w, 'chase').length).toBe(1);
    callAll(w);
    expect(inBelly(w, 'chase').length).toBe(0);
    expect(w.hero.size).toBe(13);
  });
  it('coughs up what it bit off where it next pants, and touching it gives it back', () => {
    const w = world(40, 0.1);
    set(w, 'chase', 36, 1, RUN);
    play(w, 0.8);
    expect(w.hero.size).toBe(11);
    expect(clay(w)).toBe(13);
    let at: number | null = null;
    play(w, 3, {}, () => {
      const l = w.chunks.find((q) => w.flags[`chase_b_out${q.id}`]);
      if (l) at = l.u;
    });
    expect(at).not.toBeNull();
    for (let k = 0; k < 40 && w.hero.size < 13; k++) play(w, 0.25, { x: Math.sign(at! - w.hero.u), jump: k % 4 < 2 });
    expect(clay(w)).toBe(13);
  });
  it('never takes him below five', () => {
    const w = world(40, 0.1, 5);
    set(w, 'chase', 36, 1, RUN);
    play(w, 1);
    expect(w.hero.size).toBe(5);
  });
  it('keeps no clay when he goes back to a checkpoint', () => {
    const w = world(40, 0.1);
    set(w, 'chase', 36, 1, RUN);
    play(w, 0.8);
    comeBack(w, mindOf(w));
    play(w, 0.1);
    expect(w.chunks).toEqual([]);
    expect(w.hero.size).toBe(13);
  });
  it('can be got through from any size', () => {
    for (const size of [13, 8, 5, 1]) {
      const w = world(-5, 0.1, size);
      dash(w, waitForPant);
      expect(w.hero.u, `size ${size}`).toBeGreaterThan(chase.out.u - 1);
      expect(w.hero.size).toBeGreaterThanOrEqual(Math.min(size, 5));
    }
  });
  it('is not got through unbitten without watching it', () => {
    const w = world();
    let low = 13;
    dash(w, undefined, 40, () => (low = Math.min(low, w.hero.size)));
    expect(low).toBeLessThan(13);
  });
  describe('once it has had enough', () => {
    /** From the last rock, running. `trip`: he stops for so long, once, in the middle of it. */
    const flee = (size: number, trip = 0) => {
      const w = world(54.4, 1.6, size);
      set(w, 'chase', 47, 1, PANT, 1);
      let least = 99,
        smashed = 0,
        bites = 0,
        stood = 0;
      dash(
        w,
        (q) => trip > 0 && q.hero.u > 78 && (stood += 1 / 120) < trip,
        22,
        () => {
          const b = beastOf(w, 'chase');
          if (chase.isMad(w) && b.s === RUN && w.hero.u < chase.CRACK.u)
            least = Math.min(least, w.hero.u - b.u - FRONT);
          smashed = Math.max(smashed, chase.STUMPS.filter((r) => w.flags[`chase_broke_${r.id}`]).length);
          if (b.s === GULP && b.t < 0.009) bites++;
        },
      );
      return { w, came: w.hero.u > chase.CRACK.u + 2, least, smashed, bites };
    };
    for (const size of [13, 8, 5, 1])
      it(`is right behind him all the way and never has him who does not falter, at size ${size}`, () => {
        const r = flee(size);
        expect(r.came).toBe(true);
        expect(r.bites).toBe(0);
        expect(r.least).toBeGreaterThan(0.7);
        expect(r.least).toBeLessThan(4);
        expect(r.smashed).toBe(chase.STUMPS.length);
      });
    it('has him who stands still, and lets him go on with all his clay in the end', () => {
      const r = flee(13, 3);
      expect(r.bites).toBeGreaterThan(0);
      expect(r.came).toBe(true);
      expect(clay(r.w)).toBe(13);
    });
    it('does not fit into the crack', () => {
      const w = world(105.2);
      w.flags.chase_mad = 1;
      set(w, 'chase', 96, 1, RUN);
      play(w, 6);
      expect(w.hero.size).toBe(13);
      expect(beastOf(w, 'chase').u).toBeLessThanOrEqual(chase.CRACK.u - FRONT);
    });
  });
  describe('in the crack, with it outside', () => {
    /** From the last rock into the crack and on into the cave. `x`: what the player holds in there; still until the way is open if 0. */
    const hide = (size: number, x: number, w = both(size)) => {
      const said: string[] = [];
      let into = 0,
        near = 99,
        door = -1,
        bites = 0;
      const size0 = w.hero.size;
      for (let k = 0; k < 40 * 120 && w.hero.shell === 'chase'; k++) {
        const b = beastOf(w, 'chase'),
          isIn = !!w.flags.chase_in,
          mayGo = b.s === WEDGE && b.t > WEDGED.end + 0.1,
          leaps =
            !isIn && chase.ROCKS.some((r) => r.u0 - w.hero.u > 0 && r.u0 - w.hero.u < 1.5 && w.hero.y < r.top - 0.3);
        if (leaps && w.hero.on) hold = 70;
        step(w, { ...noInput(), x: isIn && !mayGo ? x : 1, jump: hold-- > 0 });
        for (const e of w.events) {
          if (w.flags.chase_in && e.type === 'beast') said.push(e.id ?? '');
          if (e.type === 'hurt') bites++;
        }
        w.events = [];
        if (w.flags.chase_in && !into) into = w.t;
        if (into && w.hero.shell === 'chase') {
          // (until it is jammed its eye is up on its stalk, not in there)
          if (beastOf(w, 'chase').s === WEDGE)
            near = Math.min(near, w.hero.u - w.flags.chase_eye - 0.55 * scaleOf(w.hero.size));
          if (w.hero.mode === 'door' && door < 0) door = beastOf(w, 'chase').t;
        }
      }
      return { w, said, near, door, bites, took: w.t - into, same: w.hero.size === size0 };
    };
    let hold = 0;
    const both = (size: number) => {
      const w = createWorld(journey([{ ...chase.level, start: { u: 54.4, y: 1.6 } }, cave.level]));
      w.hero.size = size;
      hold = 0;
      set(w, 'chase', 47, 1, PANT, 1);
      return w;
    };
    const BEATS = ['slam', 'heave', 'again', 'stuck', 'lunge', 'gives'];
    for (const x of [1, 0, -1])
      it(`plays to its end and lets him out at every size, ${['going back', 'standing still', 'holding right'][x + 1]}`, () => {
        for (let size = 1; size <= 13; size++) {
          const r = hide(size, x),
            what = `size ${size}`;
          expect(r.w.hero.shell, what).toBe('cave');
          expect(
            r.said.filter((s) => BEATS.includes(s)),
            what,
          ).toEqual(BEATS);
          expect(r.door, what).toBeGreaterThanOrEqual(WEDGED.end);
          expect(r.took, what).toBeLessThan(4.5);
          expect(r.near, what).toBeGreaterThan(0.88); // (its eye with the lids on is that big)
          expect(r.bites, what).toBe(0);
          expect(r.same, what).toBe(true);
        }
      }, 60000);
    it('has him make himself small at the back of it, looking at the eye', () => {
      const w = both(13);
      let peeked = 0;
      dash(w, undefined, 40, () => {
        if (w.flags.chase_in && w.hero.act === 'peek' && w.hero.look) peeked += 1 / 120;
      });
      expect(peeked).toBeGreaterThan(1.5);
      expect(w.hero.act).not.toBe('peek');
    });
    it('begins anew after a checkpoint, and is shorter for him who has seen it', () => {
      const w = both(13);
      dash(w, () => beastOf(w, 'chase').s === WEDGE && beastOf(w, 'chase').t > WEDGED.end + 0.1, 25);
      expect(w.flags.chase_seen).toBe(1);
      comeBack(w, mindOf(w));
      play(w, 0.1);
      expect(w.flags.chase_in).toBeFalsy();
      expect(w.flags.chase_mad).toBeFalsy();
      expect(w.groups.chase_plug.dy).toBe(0);
      expect(w.shot).toBeNull();
      expect(w.hero.act).not.toBe('peek');
      expect(beastOf(w, 'chase').s).not.toBe(WEDGE);
      w.hero.u = 54.4;
      w.hero.y = 1.6;
      set(w, 'chase', 47, 1, PANT, 1);
      hold = 0;
      const r = hide(13, 1, w);
      expect(r.w.hero.shell).toBe('cave');
      expect(r.took).toBeLessThan(3);
      expect(r.said.filter((s) => BEATS.includes(s))).toEqual(['slam', 'lunge', 'gives']);
    });
  });
  it('can be solved, with all of him', () => {
    const w = world();
    solve(w);
    expect(w.hero.u).toBeGreaterThan(chase.out.u - 1);
    expect(w.hero.size).toBe(13);
  });
});

describe('one breath and the rolling shortcut', () => {
  it('after the second rock, he is safe on the overhang while the creature pancakes flat and peels itself up', () => {
    for (const size of [13, 1]) {
      const w = world((chase.BREATH.u0 + chase.BREATH.u1) / 2, chase.BREATH.y + 0.1, size);
      expect(w.hero.on, `size ${size}`).toBe('breath');
      set(w, 'chase', 15, 1, RUN);
      const states = new Set<number>();
      play(w, 5.5, {}, () => states.add(beastOf(w, 'chase').s));
      expect(states.has(11 /* FLAT */), `size ${size} flat`).toBe(true);
      expect(states.has(12 /* PEEL */), `size ${size} peel`).toBe(true);
      expect(w.hero.size, `size ${size}`).toBe(size);
    }
  });
  it('from the third rock, rolling down the glazed chute crosses the long bare stretch unbitten without waiting for it to pant', () => {
    for (const size of [13, 1]) {
      const w = world(31.6, 1.6, size);
      set(w, 'chase', 25, 1, RUN);
      // jump right from rock3 onto the top of the chute
      go(w, 0.05, { x: 1, jump: true });
      go(w, 1.2, { x: 1, jump: true }, (q) => q.hero.on === 'chute');
      expect(w.hero.on, `size ${size} on chute`).toBe('chute');
      let peakVx = 0;
      go(w, 4.5, { x: 1 }, (q) => {
        peakVx = Math.max(peakVx, q.hero.vx);
        return q.hero.u > 49.4;
      });
      expect(peakVx, `size ${size} rolling speed`).toBeGreaterThan(speedOf(size) + (size > 5 ? 0.5 : 0));
      // hop off the end of the chute onto rock4
      go(w, 1.5, { x: 1, jump: true }, (q) => q.hero.u > 52.2 && q.hero.y >= 1.45);
      expect(w.hero.u, `size ${size} reached rock4`).toBeGreaterThan(52.0);
      expect(w.hero.size, `size ${size} unbitten`).toBe(size);
    }
  });
});

