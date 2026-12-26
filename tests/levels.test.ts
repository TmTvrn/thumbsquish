/** Every level after the first, from its first place to its end, by the buttons alone. A place without a player of its own (tests/players/<place>.ts) is only walked through. */
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { journey, LEVELS, nextAfter, PLACES, levelOf } from '../src/journey/level';
import { homeOf } from '../src/journey/level/cup';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { go, walkOut } from './players/hands';

it.each(LEVELS.slice(1).map((l) => [l.id, l.places] as const))(
  '%s: can be done from end to end',
  async (id, ids) => {
    const levels = await Promise.all(ids.map((p) => import(`../src/journey/places/${p}/level.ts`))),
      w = createWorld(
        journey(
          levels.map((m) => m.level),
          true,
        ),
      ),
      took: string[] = [];
    for (const [k, p] of ids.entries()) {
      go(w, 1.2);
      expect(w.hero.shell).toBe(p);
      const t = w.t,
        file = `./players/${p}.ts`,
        last = k === ids.length - 1,
        solve = existsSync(new URL(file, import.meta.url))
          ? (await import(file)).solve
          : last
            ? (q: typeof w) => go(q, 20, { x: 1 }, (z) => homeOf(z) >= 1)
            : walkOut;
      expect(solve(w), p).toBe(true);
      if (!last) expect(w.hero.size, p).toBe(JOURNEY_PINCHES);
      took.push(`${p} ${(w.t - t).toFixed(0)}`);
    }
    console.log(id, took.join(', '), '- all', w.t.toFixed(0));
    expect(homeOf(w)).toBe(1);
    // and on through the last hole: the level is over
    go(w, 0.3);
    expect(go(w, 25, { x: 1, jump: false }, (z) => !!z.flags.gone)).toBe(true);
  },
  60_000,
);
it('every place knows its level, and every level the next', () => {
  expect(new Set(PLACES).size).toBe(PLACES.length);
  for (const l of LEVELS) for (const p of l.places) expect(levelOf(p).id).toBe(l.id);
  expect(nextAfter('canyon')?.id).toBe('wax');
  expect(nextAfter('salt')?.id).toBe('home');
  expect(nextAfter('home')).toBeUndefined();
});
