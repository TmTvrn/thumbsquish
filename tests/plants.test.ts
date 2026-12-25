import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { journey } from '../src/journey/level';
import * as canyon from '../src/journey/places/canyon/level';
import { createPlantState, stepPlantsBeat, type PlantSpot } from '../src/journey/life/plants/rules';
import { createSpitterRule, stepSpitterRule } from '../src/journey/life/plants/spit';

const SPOTS: PlantSpot[] = [
  { x: 0, y: 0, z: -0.4, kind: 'puff' },
  { x: 3, y: 0, z: -0.5, kind: 'ring' },
  { x: 6, y: 0, z: -0.3, kind: 'cling' },
  { x: 9, y: 0, z: -0.4, kind: 'spit', aim: [4.2, 9.2] },
];

describe('reactive grey plants (B-9)', () => {
  it('each of the four kinds moves cleanly through rest, wind-up, and after on twos', () => {
    const items = createPlantState(SPOTS);
    expect(items).toHaveLength(6); // puff + 3 ring pillars + cling + spit

    // Far away: rest
    stepPlantsBeat(items, { x: -12, y: 0, vx: 0, landed: false });
    expect(items.every((p) => p.phase === 'rest')).toBe(true);

    // Puff: swells near him, deflates sharply when he lands beside it
    const puff = items.find((p) => p.kind === 'puff')!;
    stepPlantsBeat(items, { x: -1.5, y: 0, vx: 1, landed: false });
    expect(puff.phase).toBe('wind');
    expect(puff.sx).toBeGreaterThan(1.05);
    stepPlantsBeat(items, { x: -1.0, y: 0, vx: 0, landed: true });
    expect(puff.phase).toBe('after');
    expect(puff.sy).toBeLessThan(0.8);

    // Ring: row of 3 pillars nods in turn as he runs past
    const rings = items.filter((p) => p.kind === 'ring');
    stepPlantsBeat(items, { x: 2.5, y: 0, vx: 3, landed: false });
    expect(rings[0].phase).toBe('after');

    // Cling: sticks to him for several beats then drops off
    const cling = items.find((p) => p.kind === 'cling')!;
    stepPlantsBeat(items, { x: 5.5, y: 0, vx: 2.5, landed: false });
    expect(cling.clingFor).toBeGreaterThan(0);
    stepPlantsBeat(items, { x: 7.0, y: 0, vx: 2.5, landed: false });
    expect(cling.x).toBeGreaterThan(6.2);
    for (let i = 0; i < 14; i++) stepPlantsBeat(items, { x: 8.5, y: 0, vx: 2, landed: false });
    expect(cling.clingFor).toBe(0);
    expect(cling.phase).toBe('after');
  });

  it('cup-spitter swallows a thrown chunk, chews it, and spits it out in a high usable arc', () => {
    const w = createWorld(journey([{ ...canyon.level, start: { u: -4, y: 0.1 } }]));
    const sp = createSpitterRule('canyon', 4, 0, [3.8, 9.0]);
    w.chunks.push({
      id: 99,
      shell: 'canyon',
      u: 4.1,
      y: 0.5,
      vx: 2,
      vy: 0,
      n: 1,
      state: 'fly',
      on: null,
      t: 0,
    } as any);

    expect(stepSpitterRule(sp, w, 1 / 12)).toBe('wind');
    expect(sp.heldId).toBe(99);
    for (let i = 0; i < 5; i++) stepSpitterRule(sp, w, 1 / 12);
    expect(stepSpitterRule(sp, w, 1 / 12)).toBe('after');
    expect(sp.heldId).toBeNull();
    expect(w.chunks[0].vx).toBeCloseTo(3.8, 1);
    expect(w.chunks[0].vy).toBeCloseTo(9.0, 1);
  });
});
