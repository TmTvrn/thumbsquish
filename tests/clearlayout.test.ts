/**
 * tests/clearlayout.test.ts — the round-clear layout pick shared by ui (band +
 * tally) and fx (fireworks around them) keeps Clawd in view.
 */

import { describe, expect, it } from 'vitest';
import { FIELD_H, FIELD_W } from '../src/sim/constants';
import { type Box, pickClearLayout } from '../src/render/ui/clearlayout';

/** Clawd positions (arena px, one per cell) whose centre ends up under the band or the tally. */
function covered(finale: boolean): string[] {
  const bad: string[] = [];
  for (let y = 30; y < FIELD_H; y += 60) {
    for (let x = 30; x < FIELD_W; x += 60) {
      const L = pickClearLayout(finale, { x, y }, []);
      const under = (b: Box) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
      if (under(L.band) || under(L.tally)) bad.push(`${x},${y}`);
    }
  }
  return bad;
}

describe('pickClearLayout', () => {
  it('is deterministic and prefers the first layout on an empty board', () => {
    const a = pickClearLayout(false, null, []);
    expect(a.tallyX).toBe(0);
    expect(a).toEqual(pickClearLayout(false, null, []));
  });

  it('an ordinary clear never covers Clawd, wherever he stands', () => {
    expect(covered(false)).toEqual([]);
  });

  it('the taller finale banner covers Clawd only dead centre (2 of 165 cells)', () => {
    expect(covered(true)).toEqual(['450,210', '450,450']);
  });

  it('keeps clear of a pickup when it can', () => {
    const air = { x: 450, y: 120 };
    const L = pickClearLayout(false, { x: 100, y: 600 }, [air]);
    const under = (b: Box) => air.x > b.x0 && air.x < b.x1 && air.y > b.y0 && air.y < b.y1;
    expect(under(L.band) || under(L.tally)).toBe(false);
  });
});
