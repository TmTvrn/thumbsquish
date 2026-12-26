/** Hush: that it can be done with any amount of him, that what is hidden can be had, that the light warns, and that being seen only costs time. */
import { describe, expect, it } from 'vitest';
import { GALLERY, HOPPER, level, POSTS, STUCK, TOP } from '../src/journey/places/hush/level';
import { polisherOf } from '../src/journey/salt/polisher';
import { step } from '../src/rules';
import { noInput } from '../src/core/input';
import type { World } from '../src/core/world';
import { callAll, go, to, walkOut } from './players/hands';
import { far } from './players/flats';
import { setAt } from './players/shells';
import { downAndOn, overCrust, sneak, solve, upTheRungs } from './players/hush';
import { enter, put, take } from './players/salt';

const P = (w: World) => polisherOf(w, 'hush');
/** Until it has him, holding this; and until it has put him down again. */
const caught = (w: World, x: number, secs = 20) => go(w, secs, { x }, () => w.hero.mode === 'held');
const putDown = (w: World) => go(w, 5, {}, () => w.hero.mode !== 'held' && w.hero.on !== null && !w.hero.set);

describe('Hush', () => {
  it('hard on the slide he knocks it sideways: it sways, and its light goes out for a moment', () => {
    const w = put(enter(level), 62, TOP);
    go(w, 6);
    go(w, 8, { x: 1 }, () => (w.flags.hu_bump ?? 0) > 0);
    expect(w.flags.hu_bump).toBeGreaterThan(0);
    go(w, 0.3);
    expect(polisherOf(w, 'hush').lit).toBeLessThan(0.5);
    expect(go(w, 6, { x: 1 }, () => w.hero.on === 'hu_far')).toBe(true);
    expect(w.hero.mode).not.toBe('held');
  });
  it.each([13, 8, 4, 1])('can be done with %i pinches on him and the rest lying about', (n) => {
    const w = enter(level, n);
    expect(solve(w)).toBe(true);
    expect(w.t).toBeLessThan(110);
    expect(w.hero.size).toBe(13);
  });
  it('the braver way: over all the crust in one go, close behind the light', () => {
    const w = put(enter(level), 22.4, 1.5),
      h = w.hero;
    go(w, 40, {}, () => P(w).lit >= 1 && P(w).dir > 0 && P(w).u - h.u > 3 && P(w).u - h.u < 4.5);
    const t = w.t;
    // it turns round at the end, just when he is over
    go(w, 8, { x: 1 }, () => h.u > 39.5);
    expect(h.mode).toBe('ground');
    expect(w.t - t).toBeLessThan(5);
    for (let n = 0; n < 5 && h.u < 45; n++) overCrust(w);
    expect(h.u).toBeGreaterThan(44.8);
  });
  it('its light is there for half a second before it sees anything, and it says so', () => {
    const w = enter(level);
    put(w, 22, 1.5);
    let turned = -1,
      full = -1;
    for (let k = 0; k < 8 * 120 && full < 0; k++) {
      step(w, noInput());
      for (const e of w.events) if (e.type === 'polisher' && e.id === 'turn') turned = w.t;
      if (turned > 0 && P(w).lit >= 1) full = w.t;
      w.events = [];
    }
    expect(full - turned).toBeGreaterThan(0.5);
  });
  it('whoever keeps still is let be; whoever stirs is put down with the others, and has lost nothing', () => {
    const w = put(enter(level), 7.4, 0);
    // under it, all the way there and back
    expect(go(w, 14, {}, () => w.hero.mode === 'held')).toBe(false);
    go(w, 20, {}, () => P(w).lit >= 1 && Math.abs(P(w).u - w.hero.u) < 1);
    expect(caught(w, -1)).toBe(true);
    const t = w.t;
    putDown(w);
    expect(w.t - t).toBeLessThan(6);
    expect(w.hero.u).toBeCloseTo(POSTS[0].shelf.u, 0);
    expect(w.hero.size).toBe(13);
  });
  it('set all the way through he may go where he likes', () => {
    const w = put(enter(level), 61.6, TOP);
    expect(downAndOn(w)).toBe(true);
  });
  it('the first print: in the white under it he waits until the light has gone by', () => {
    const w = put(enter(level), 1, 0);
    for (let n = 0; n < 5 && w.hero.on !== 'hu_niche'; n++) {
      sneak(w, 4.5);
      go(w, 20, {}, () => Math.abs(P(w).u - 4.5) > 4 && w.hero.set > 1);
      go(w, 1, { jump: true }, () => w.hero.on === 'hu_niche');
      go(w, 1);
    }
    to(w, 4.5);
    expect(take(w, 'print-hush1')).toBe(true);
  });
  it('the second: he lets it put him there', () => {
    const w = put(enter(level), 51, 1.5);
    go(w, 9, {}, () => P(w).lit >= 1 && P(w).u > 55);
    expect(caught(w, 1)).toBe(true);
    putDown(w);
    expect(w.hero.y).toBeGreaterThan(GALLERY - 0.1);
    to(w, 47.9);
    expect(take(w, 'print-hush2')).toBe(true);
    // and down again, and on
    expect(upTheRungs(w)).toBe(true);
  });
  it('a pinch that flies draws the light after it, and called home it comes along', () => {
    const w = put(enter(level), 51, 1.5);
    go(w, 9, {}, () => P(w).lit >= 1 && P(w).u > 55);
    go(w, 0.05, { x: -1 });
    go(w, 0.8, { throw: true });
    expect(go(w, 4, {}, () => P(w).u < 47)).toBe(true);
    callAll(w);
    expect(w.hero.size).toBe(13);
  });
  it('bursting beside the one that is stuck frees the way, and only that', () => {
    const w = put(enter(level), 92, 0.9);
    far(w, 97.8, 3);
    expect(w.hero.u).toBeLessThan(STUCK - 2);
    setAt(w, 96, 9);
    go(w, 0.3, { jump: true });
    expect(w.flags.hu_free).toBeGreaterThan(0);
    go(w, 6);
    expect(walkOut(w)).toBe(true);
  });
  it.each([
    ['in the hall', 11.5, 0],
    ['at the edge of the first crust', 22.9, 1.5],
    ['on the second stone', 40, 3.2],
    ['between the rungs and the wall', 59.4, 1.5],
    ['on the last rung', 57.5, 5.3],
  ])('is no trap: %s', (_s, u, y) => {
    for (const n of [13, 2]) {
      const w = put(enter(level, n), u, y);
      if (w.hero.u < 22) expect(sneak(w, 22.3)).toBe(true);
      if (w.hero.u < 44.8) expect(overCrust(w)).toBe(true);
      expect(upTheRungs(w)).toBe(true);
    }
  });
  it('the small one that hops is what the light finds first', () => {
    const w = enter(level);
    go(w, 3);
    expect(w.flags.hu_hopper).toBeFalsy();
    to(w, -4);
    go(w, 12, {}, () => !!w.flags.hu_hopper);
    expect(w.flags.hu_hopper).toBeGreaterThan(0);
    expect(w.hero.u).toBeLessThan(HOPPER.u - 9);
  });
});
