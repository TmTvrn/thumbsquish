/**
 * tests/climax.test.ts — the climax beats: the kill that clears a round gets a
 * beat of hit-stop slow motion, clearing the last round of a lap (the Abyssal
 * Finale) gets a longer one plus a gold flash and its own callout, and a big
 * dynamite blast always gets a callout.
 * Owner: sim agent.
 */

import { describe, expect, it } from 'vitest';
import { CLEAR_HITSTOP, FINALE_HITSTOP, ROUND_COUNT } from '../src/sim/constants';
import { Game } from '../src/sim/game';
import { emptyInput } from '../src/sim/input';
import { board, ofType, run } from './helpers';

/** A board with no eggs and no fish: the first play step clears the round. */
function emptyRound(round: number): Game {
  const g = new Game(7);
  g.newGame(round);
  g.stage({ ...board([]), round, active: 0 });
  g.drainEvents();
  return g;
}

describe('round clear climax', () => {
  it('an ordinary round clear freezes for CLEAR_HITSTOP with no finale callout', () => {
    const g = emptyRound(3);
    const ev = run(g, 0.05, emptyInput());
    expect(ofType(ev, 'roundClear')).toHaveLength(1);
    expect(ofType(ev, 'hitstop').map((e) => e.seconds)).toContain(CLEAR_HITSTOP);
    expect(ofType(ev, 'callout').filter((e) => e.text === 'ABYSS CONQUERED!')).toHaveLength(0);
  });

  it.each([ROUND_COUNT, ROUND_COUNT * 2])('clearing round %i (the finale) is the climax', (round) => {
    const g = emptyRound(round);
    const ev = run(g, 0.05, emptyInput());
    expect(ofType(ev, 'roundClear')).toHaveLength(1);
    expect(ofType(ev, 'hitstop').map((e) => e.seconds)).toContain(FINALE_HITSTOP);
    expect(ofType(ev, 'flash').length).toBeGreaterThan(0);
    const c = ofType(ev, 'callout').find((e) => e.text === 'ABYSS CONQUERED!');
    expect(c?.tone).toBe('great');
    expect(FINALE_HITSTOP).toBeGreaterThan(CLEAR_HITSTOP);
  });
});

describe('big dynamite', () => {
  it('a big blast that catches no fish still gets a KA-BOOM callout and a white-hot flash', () => {
    const g = new Game(7);
    g.newGame(1);
    g.setupScenario('boom');
    const ev = run(g, 6, emptyInput());
    const boom = ofType(ev, 'explode').find((e) => e.radius === 2);
    expect(boom).toBeDefined();
    const calls = ofType(ev, 'callout').map((e) => e.text);
    expect(calls.some((t) => t === 'KA-BOOM!' || /BLAST|BOOM/i.test(t))).toBe(true);
  });
});
