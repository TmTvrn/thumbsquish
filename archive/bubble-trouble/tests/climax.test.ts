/**
 * tests/climax.test.ts — the kill that clears a round gets a beat of hit-stop
 * slow motion; clearing Rock Bottom (the last round of a lap) a longer one.
 * Owner: sim agent.
 */

import { describe, expect, it } from 'vitest';
import { CLEAR_HITSTOP, FINALE_HITSTOP, ROUND_COUNT } from '../src/sim/constants';
import { Game } from '../src/sim/game';
import { emptyInput } from '../src/sim/input';
import { board, ofType, run } from './helpers';

/** A board with no eggs and no fish: the first play step clears the round. */
function clearRound(round: number) {
  const g = new Game(7);
  g.newGame(round);
  g.stage({ ...board([]), round, active: 0 });
  g.drainEvents();
  return run(g, 0.05, emptyInput());
}

describe('round clear climax', () => {
  it.each([
    [3, CLEAR_HITSTOP],
    [ROUND_COUNT, FINALE_HITSTOP],
    [ROUND_COUNT * 2, FINALE_HITSTOP],
  ])('clearing round %i holds for %f s', (round, seconds) => {
    const ev = clearRound(round);
    expect(ofType(ev, 'roundClear')).toHaveLength(1);
    expect(ofType(ev, 'hitstop').map((e) => e.seconds)).toEqual([seconds]);
  });

  it('Rock Bottom holds longest', () => expect(FINALE_HITSTOP).toBeGreaterThan(CLEAR_HITSTOP));
});
