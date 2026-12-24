/** From the canyon to the cup through every place, by the buttons alone, with all of him. And how long somebody takes who knows it all. */
import { expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { journey, ORDER } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { go } from './players/hands';
import { solveShore } from './shoreplayer';

it('can be done from end to end', async () => {
  const levels = await Promise.all(ORDER.map((id) => import(`../src/journey/places/${id}/level.ts`))),
    w = createWorld(journey(levels.map((m) => m.level))),
    took: string[] = [];
  for (const id of ORDER) {
    go(w, 1.2);
    expect(w.hero.shell).toBe(id);
    const t = w.t,
      { solve } = id === 'shore' ? { solve: solveShore } : await import(`./players/${id}.ts`);
    expect(solve(w), id).toBe(true);
    expect(w.hero.size, id).toBe(JOURNEY_PINCHES);
    took.push(`${id} ${(w.t - t).toFixed(0)}`);
  }
  console.log(took.join(', '), '- all', w.t.toFixed(0));
  if (process.env.TOOK)
    (await import('node:fs')).writeFileSync(process.env.TOOK, took.join(', ') + ' all ' + w.t.toFixed(0));
  expect(homeOf(w)).toBe(1);
  expect(w.flags.brought).toBe(JOURNEY_PINCHES);
});
