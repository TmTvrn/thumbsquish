/** The Last Soft Thing: that the fight can be won with any amount of him, warns before everything it does, never gets stuck, and ends with everybody at home. */
import { describe, expect, it } from 'vitest';
import { level } from '../src/journey/places/polish/level';
import { FEED, FREE, GATHER, STROKE, givenOf, phaseOf, roundOf, wants } from '../src/journey/places/polish/boss';
import { RIDES } from '../src/journey/places/polish/home';
import { PIT, PLATES, SHELF } from '../src/journey/places/polish/land';
import { polisherOf } from '../src/journey/salt/polisher';
import { homeOf } from '../src/journey/level/cup';
import { journey } from '../src/journey/level';
import { createWorld } from '../src/rules';
import type { World } from '../src/core/world';
import { callAll, go, to } from './players/hands';
import { far, leap } from './players/flats';
import { setAt } from './players/shells';
import { put, take } from './players/salt';
import { beStruck, fightOn, giveAll, goHome } from './players/polish';

const P = (w: World) => polisherOf(w, 'polish');
function begin(size = 13, round = 0) {
  const w = createWorld(journey([level], true));
  go(w, 0.8);
  for (let k = 0; k < 60 && w.hero.size > size; k++) {
    go(w, 0.05, { throw: true });
    go(w, 0.45);
  }
  w.flags.po_round = round;
  if (round > 1) w.flags.po_ph = 2;
  return w;
}
const MIDDLE = (k: number) => (PLATES[k][0] + PLATES[k][1]) / 2;
describe('the last soft thing', () => {
  it.each([13, 8, 4, 1])('can be done with %i pinches on him and the rest lying about', (n) => {
    const w = begin(n);
    expect(fightOn(w)).toBe(true);
    expect(goHome(w)).toBe(true);
    expect(w.hero.size).toBe(13);
    expect(w.t).toBeLessThan(170);
  });
  it('soft, he cannot hurt it, and it takes nothing off him but time', () => {
    const w = begin();
    for (let k = 0; k < 30; k++) go(w, 1, { x: k % 6 < 3 ? 1 : -1, jump: k % 2 > 0 });
    expect(roundOf(w)).toBe(0);
    expect(w.hero.size).toBe(13);
  });
  it('the floor goes only under one that stands on it', () => {
    const w = put(begin(), (PLATES[0][0] + PLATES[0][1]) / 2, 0);
    // it is lured to the far end first
    go(w, 5, {}, () => w.hero.set > 0);
    if (P(w).u > PLATES[0][1] + 1) {
      go(w, 1, { squash: true });
      expect(roundOf(w)).toBe(0);
      expect(w.hero.y).toBeLessThan(-0.9);
    }
  });
  it('it draws itself up for more than a second before a stroke, and far enough away', () => {
    for (const r of [2, 3]) {
      const w = put(begin(13, r), 12.9, 0);
      expect(go(w, 12, {}, () => phaseOf(w) === GATHER)).toBe(true);
      const t = w.t;
      expect(Math.abs(P(w).u - w.hero.u)).toBeGreaterThan(9);
      if (r === 3) {
        // where he stands the white has sunk away: he has to see where it went, and even half a second late he gets there
        go(w, 0.6);
        expect(PLATES.map((_, k) => w.things.find((q) => q.def.id === `po_white${k}`)!.on)[1]).toBe(0);
        to(w, MIDDLE(w.flags.po_only));
      }
      go(w, 4, {}, () => phaseOf(w) === STROKE);
      expect(w.t - t).toBeGreaterThan(1);
      // and only when he comes after the warning into the white is he hard in time
      go(w, 6, {}, () => roundOf(w) > r);
      expect(roundOf(w)).toBe(r + 1);
    }
  });
  it('half warm the one with the eye sneezes, once, and that blows the other one back', () => {
    const w = put(begin(13, FEED), 24.4, 0);
    for (let k = 0; k < 60 && !w.flags.po_sneeze && roundOf(w) === FEED; k++) {
      if (w.hero.size < 2) callAll(w);
      go(w, 0.02, { x: 1 });
      go(w, 0.05, { throw: true });
      go(w, 0.45);
    }
    const t = w.flags.po_sneeze,
      u = P(w).u;
    expect(t).toBeGreaterThan(0);
    go(w, 1.2);
    expect(P(w).u).toBeLessThan(Math.max(3, u - 5));
    expect(giveAll(w)).toBe(true);
    expect(w.flags.po_sneeze).toBe(t);
  });
  it('soft in its way he is put on the shelf, and the hollow under the floor is shelter', () => {
    const w = put(begin(13, 2), 9.3, 0);
    expect(go(w, 15, {}, () => w.hero.mode === 'held')).toBe(true);
    go(w, 5, {}, () => w.hero.on === 'po_in');
    expect(w.hero.y).toBeCloseTo(SHELF, 1);
    const v = put(begin(13, 2), 9.3, PIT);
    expect(go(v, 15, {}, () => v.hero.mode === 'held')).toBe(false);
    // and out of it again
    expect(beStruck(v)).toBe(true);
  });
  it('what he gives is wiped off again when it gets there, never lost; and hard he can stand in its way', () => {
    const w = put(begin(13, FEED), 24.4, 0);
    for (let k = 0; k < 4; k++) {
      go(w, 0.02, { x: 1 });
      go(w, 0.05, { throw: true });
      go(w, 0.45);
    }
    expect(givenOf(w)).toBe(4);
    expect(go(w, 40, {}, () => givenOf(w) === 2)).toBe(true);
    expect(wants(w)).toBe(12);
    expect(giveAll(w)).toBe(true);
    const v = put(begin(13, FEED), 19, 0);
    let isTurned = false;
    for (let k = 0; k < 6 && !isTurned; k++) {
      setAt(v, 21.4, 5);
      isTurned = go(v, 2.2, {}, () => phaseOf(v) === 5 && v.hero.set > 0);
    }
    expect(isTurned).toBe(true);
  });
  it('called back to his stamp in the middle of the end, he still gets there', () => {
    const w = put(begin(13, FEED), 24.4, 0);
    expect(giveAll(w)).toBe(true);
    go(w, 6, {}, () => (w.flags.po_f ?? 0) > 2);
    w.hero.mode = 'lost';
    w.hero.modeT = 0;
    go(w, 3);
    expect(roundOf(w)).toBe(FREE);
    callAll(w);
    expect(w.hero.size).toBe(13);
    expect(goHome(w)).toBe(true);
  });
  it('the first print: under the shelf, for whoever has fallen through', () => {
    const w = put(begin(), 2, PIT);
    go(w, 6, { x: -1 }, () => w.hero.u < -3);
    to(w, -3.1);
    expect(take(w, 'print-polish1')).toBe(true);
    go(w, 6, { x: 1 }, () => w.hero.u > 4);
    go(w, 1, { jump: true });
    go(w, 1);
    expect(w.hero.y).toBeCloseTo(0, 1);
  });
  it('the second: up off its back in full run. It waits for him, and takes him up again', () => {
    const w = put(begin(13, FEED), 24.4, 0),
      h = w.hero;
    expect(giveAll(w)).toBe(true);
    go(w, 12, {}, () => roundOf(w) === FREE);
    expect(go(w, 12, {}, () => w.flags.po_ride === RIDES && h.u > 53)).toBe(true);
    go(w, 1.3, { x: 1, jump: true }, () => h.on === 'po_high');
    expect(h.on).toBe('po_high');
    to(w, 57);
    expect(take(w, 'print-polish2')).toBe(true);
    far(w, 60.8);
    go(w, 2, {}, () => h.on !== null);
    expect(go(w, 8, {}, () => w.flags.po_ride === RIDES)).toBe(true);
    expect(goHome(w)).toBe(true);
  });
  it('who would rather walk home may', () => {
    const w = put(begin(13, FEED), 24.4, 0);
    expect(giveAll(w)).toBe(true);
    go(w, 12, {}, () => roundOf(w) === FREE);
    callAll(w);
    for (let k = 0; k < 40 && w.hero.u < 73; k++) go(w, 1, { x: 1, jump: k % 3 === 0 });
    for (let k = 0; k < 9 && !homeOf(w); k++) {
      far(w, 73.6, 3);
      leap(w, 76, 'po_none', 1);
      go(w, 0.8);
    }
    expect(go(w, 5, {}, () => homeOf(w) >= 1)).toBe(true);
  });
});
