/** The boss on top of the sleeper: the stone falls when the clay is called back, it takes three blows, and nothing is ever lost. */
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { comeBack } from '../src/rules/hero/trouble';
import { mindOf } from '../src/rules/mind';
import type { World } from '../src/core/world';
import { journey } from '../src/journey/level';
import { EAT, FLAT, PANT, beastOf, set } from '../src/journey/beast/rules';
import * as crown from '../src/journey/places/crown/level';
import { callAll, go, to } from './players/hands';
import { load, onHump, solve, strike } from './players/crown';

const world = (size = 13) => {
  const w = createWorld(journey([crown.level]));
  w.hero.size = size;
  go(w, 0.4);
  return w;
};
const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);

describe('the stone', () => {
  it('is hoisted by clay in the dish and falls when it is called back, and nothing else', () => {
    const w = world();
    to(w, DISH_SIDE);
    load(w);
    go(w, 2);
    expect(crown.stoneY(w)).toBeGreaterThan(crown.STONE.rest + crown.STONE.hoist - 0.3);
    callAll(w);
    expect(crown.stoneY(w)).toBeCloseTo(crown.STONE.rest, 0);
    expect(crown.roundOf(w)).toBe(0);
    expect(clay(w)).toBe(13);
  });
  it('flattens it when it stands there, and the next round wants more', () => {
    const w = world();
    to(w, DISH_SIDE);
    load(w);
    go(w, 2);
    set(w, 'crown', crown.STONE.u, 1, PANT);
    go(w, 0.05, { call: true });
    go(w, 0.7);
    expect(beastOf(w, 'crown').s).toBe(FLAT);
    expect(crown.roundOf(w)).toBe(1);
    expect(crown.ROUNDS[1].need).toBe(3);
  });
  it('also comes down while it eats a pinch under it', () => {
    const w = world();
    to(w, DISH_SIDE);
    load(w);
    go(w, 2);
    set(w, 'crown', crown.STONE.u, 1, EAT);
    go(w, 0.05, { call: true });
    go(w, 0.7);
    expect(crown.roundOf(w)).toBe(1);
    expect(clay(w)).toBe(13);
  });
});
const DISH_SIDE = -2;

describe('the boss', () => {
  it('cannot be walked past: the fold shuts the way until the third blow', () => {
    for (const size of [13, 5, 1]) {
      const w = world(size);
      for (let k = 0; k < 40; k++) go(w, 1, { x: 1, jump: k % 2 === 0 });
      expect(w.hero.u, `size ${size}`).toBeLessThan(crown.GATE.u0);
    }
  });
  it('falls to three blows, and the way on opens', () => {
    const w = world();
    solve(w);
    expect(crown.isDone(w)).toBe(true);
    expect(w.hero.u).toBeGreaterThan(crown.GATE.u1);
    expect(w.hero.size).toBe(13);
    go(w, 5);
    expect(beastOf(w, 'crown').s).toBe(FLAT);
  });
  it('can be beaten from any size', () => {
    for (const size of [8, 5]) {
      const w = world(size);
      solve(w);
      expect(crown.isDone(w), `size ${size}`).toBe(true);
    }
  });
  it('keeps the rounds won when he goes back to the checkpoint, and none of his clay', () => {
    const w = world();
    to(w, DISH_SIDE);
    load(w);
    onHump(w);
    expect(strike(w)).toBe(true);
    comeBack(w, mindOf(w));
    go(w, 0.3);
    expect(crown.roundOf(w)).toBe(1);
    expect(clay(w)).toBe(13);
    expect(crown.stoneY(w)).toBeCloseTo(crown.STONE.rest, 0);
  });
  it('is as new in a new round of the game', () => {
    const w = world();
    solve(w);
    for (const k in w.flags) delete w.flags[k];
    expect(crown.roundOf(w)).toBe(0);
    expect(crown.stoneY(w)).toBe(crown.STONE.rest);
  });
});
