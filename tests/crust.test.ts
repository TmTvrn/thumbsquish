import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import { journey } from '../src/journey/level';
import { backHoleOf, crustStretch } from '../src/journey/friends/crust/rules';

describe('Crust, the rock lady (B-16)', () => {
  it('stays dry and proud until a pinch lands in her back hole, then fills, wakes offended, helps, and settles glad', () => {
    const { stretch, crust } = crustStretch(2, 0);
    const w = createWorld(journey([stretch]));

    // Walk near without throwing: stays dry with proud squint
    for (let i = 0; i < 60; i++) step(w, { ...noInput(), x: 1 });
    expect(crust.phase).toBe('dry');
    expect(crust.vein).toBe(0);
    expect(crust.gift).toBe(0);

    // Put a pinch into the hole in her back
    const hole = backHoleOf(crust);
    w.chunks.push({
      id: 77,
      shell: 'canyon',
      u: hole.u,
      y: hole.y,
      vx: 0,
      vy: 0,
      n: 1,
      state: 'fly',
      on: null,
      t: 0,
    } as any);

    step(w, noInput());
    expect(crust.phase).toBe('filling');
    expect(w.chunks.find((c) => c.id === 77)?.state).toBe('given');

    // Calling clay back does NOT pull the given pinch out of her
    step(w, { ...noInput(), call: true });
    expect(w.chunks.find((c) => c.id === 77)?.state).toBe('given');

    // Lime runs through cracks -> waking (offended puff) -> helping (raises step) -> glad
    const seen = new Set<string>([crust.phase]);
    for (let i = 0; i < 420; i++) {
      step(w, noInput());
      seen.add(crust.phase);
    }
    expect(seen.has('filling')).toBe(true);
    expect(seen.has('waking')).toBe(true);
    expect(seen.has('helping')).toBe(true);
    expect(crust.phase).toBe('glad');
    expect(crust.vein).toBe(1);
    expect(crust.gift).toBe(1);
    expect(w.groups['crust-gift'].dy).toBeCloseTo(0, 2);
  });
});
