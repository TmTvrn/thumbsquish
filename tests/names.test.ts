import { expect, it } from 'vitest';
import { journey, LEVELS } from '../src/journey/level';

/** The rules find a ledge, a block, a thing or a group by its name alone: two dishes called the same are one dish, and clay in the first falls through it. (The end walls hold nothing: nobody takes hold of them, and they are all alike.) */
it.each(LEVELS.map((l) => [l.id, l.places] as const))('%s: no two places use a name twice', async (_, ids) => {
  const levels = await Promise.all(ids.map((id) => import(`../src/journey/places/${id}/level.ts`))),
    { shells, things } = journey(levels.map((m) => m.level)),
    where = new Map<string, Set<string>>(),
    say = (name: string | undefined, at: string) => name && where.set(name, (where.get(name) ?? new Set()).add(at));
  for (const s of Object.values(shells)) {
    for (const x of [...s.ledges, ...s.blocks]) {
      say(x.id, s.id);
      say(x.group && `group ${x.group}`, s.id);
    }
  }
  for (const t of things) {
    say(t.id, t.shell);
    say(t.group && `group ${t.group}`, t.shell);
  }
  const twice = [...where]
    .filter(([name, at]) => at.size > 1 && !['left', 'right', 'up'].includes(name))
    .map(([name, at]) => `${name}: ${[...at].join(', ')}`);
  expect(twice).toEqual([]);
});
