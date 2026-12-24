import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import * as canyon from '../src/journey/places/canyon/level';
import * as rope from '../src/journey/places/rope/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
/** The canyon's two lessons, as the rules see them: the cap that throws him up, and the plug that the dish pulls open. */
const go = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    w.events = [];
    if (till?.(w)) return true;
  }
  return false;
};
const at = (u: number, y = 0.1, size = JOURNEY_PINCHES) => {
  const w = createWorld(journey([{ ...canyon.level, start: { u, y } }, rope.level]));
  w.hero.size = size;
  go(w, 0.6);
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
const sizes = Array.from({ length: JOURNEY_PINCHES }, (_, i) => i + 1);

describe('the cap', () => {
  const top = (held: boolean) => {
    const w = at(canyon.CAP.u, 1.5);
    go(w, 3, { jump: held });
    return w.hero.on;
  };
  it('does little by itself; with jump held it carries all of him onto the first ledge', () => {
    expect(top(false)).not.toBe('hang1');
    expect(top(true)).toBe('hang1');
  });
  it('can be walked up on, and jumped from with jump held', () => {
    const w = at(-4);
    go(w, 3, { x: 1 }, () => w.hero.on === 'cap');
    expect(w.hero.on).toBe('cap');
    go(w, 0.3);
    go(w, 3, { jump: true }, () => w.hero.on === 'hang1');
    expect(w.hero.on).toBe('hang1');
  });
});

describe('the way into the hollow', () => {
  it('is shut, at every size', () => {
    for (const size of sizes) {
      const w = at(8, 0.8, size);
      for (let n = 0; n < 6; n++) go(w, 1.2, { x: 1, jump: n % 2 === 0 });
      expect(w.hero.shell).toBe('canyon');
      expect(w.hero.u).toBeLessThan(canyon.DISH.u + 5.4);
    }
  });
  const thrown = (u: number, hold: number, i: Partial<Input> = {}, y = u > 2.4 ? 0.7 : 0.1, hop = false) => {
    const w = at(u, y);
    w.hero.face = 1;
    if (hop) go(w, 0.28, { jump: true });
    go(w, hold, { throw: true, ...i });
    go(w, 2.5);
    return !!w.flags.plug;
  };
  it('opens to a wound-up throw from a long stretch of the ground', () => {
    for (let u = -3.6; u <= 1.4; u += 0.2)
      expect(
        [0.6, 0.7, 0.8].some((hold) => thrown(u, hold, { y: 1 })),
        `from ${u.toFixed(1)}`,
      ).toBe(true);
  });
  it('opens to a pinch thrown in the air nearby, and to one thrown from the second ledge', () => {
    for (let u = -0.6; u <= 3; u += 0.4) expect(thrown(u, 0.05, {}, u > 2.4 ? 0.6 : 0.1, true)).toBe(true);
    for (const u of [0.3, 1.2, 2.4]) expect(thrown(u, 0.05, {}, 3.8)).toBe(true);
  });
  it('opens under his own weight at every size, and stays open', () => {
    for (const size of sizes) {
      const w = at(canyon.DISH.u, canyon.DISH.y + 0.3, size);
      go(w, 3);
      expect(w.flags.plug, `size ${size}`).toBe(1);
      go(w, 6, { x: 1 }, () => w.hero.on === 'far');
      go(w, 8, { x: 1 }, () => w.hero.shell === 'rope');
      expect(w.hero.shell, `size ${size}`).toBe('rope');
    }
  });
  it('keeps nothing: the clay comes back, and the plug stays up', () => {
    const w = at(0.6);
    go(w, 0.6, { throw: true, y: 1 });
    go(w, 2.5);
    expect(w.flags.plug).toBe(1);
    go(w, 0.05, { call: true });
    go(w, 3);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
    expect(w.groups.plug.dy).toBeGreaterThan(canyon.UP - 0.1);
    expect(clay(w)).toBe(JOURNEY_PINCHES);
  });
  it('falls shut again if the weight goes before it is up', () => {
    const w = at(canyon.DISH.u, canyon.DISH.y + 0.3);
    go(w, 0.25);
    expect(w.flags.plug).toBeFalsy();
    w.hero.u = 0;
    w.hero.y = 0.1;
    w.hero.on = null;
    go(w, 3);
    expect(w.groups.plug.dy).toBeLessThan(0.05);
  });
});

describe('the stone, heard and seen', () => {
  it('creaks as it sets off, knocks as it is caught, and is shown going up, once', () => {
    const w = at(canyon.DISH.u, canyon.DISH.y + 0.3),
      said: string[] = [];
    let shown = 0,
      longest = 0;
    for (let k = 0; k < 6 * 120; k++) {
      step(w, noInput());
      for (const e of w.events) if (e.type === 'gear') said.push(e.id!);
      w.events = [];
      if (w.shot) {
        expect(w.shot.keep).toBe(canyon.STONE);
        longest = Math.max(longest, ++shown / 120);
      }
    }
    // (he was set down in the dish before the first look: it had set off by then)
    expect(said).toEqual(['knock']);
    expect(longest).toBeGreaterThan(1.5);
    expect(longest).toBeLessThan(2.5);
    expect(w.shot).toBeNull();
    const q = at(1.2, 3.8);
    q.hero.face = 1;
    const heard: string[] = [];
    for (let k = 0; k < 5 * 120; k++) {
      step(q, { ...noInput(), throw: k < 6 });
      for (const e of q.events) if (e.type === 'gear') heard.push(e.id!);
      q.events = [];
    }
    expect(heard).toEqual(['creak', 'knock']);
  });
});
