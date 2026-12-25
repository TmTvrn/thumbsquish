import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import { journey } from '../src/journey/level';
import { level as canyon } from '../src/journey/places/canyon/level';
import { LADY, ladyOf } from '../src/journey/places/canyon/lady';
import { level as rope } from '../src/journey/places/rope/level';
import { guideOf } from '../src/journey/places/rope/guide';

const put = (w: any, u: number, y: number) => Object.assign(w.hero, { u, y, vx: 0, vy: 0 });

describe('the friends in the level (B-28)', () => {
  it('the rock lady: a pinch thrown from the bridge side wakes her, the stone goes up, he gets his pinch back', () => {
    const w = createWorld(journey([canyon]));
    put(w, 6.9, 0.7);
    for (let i = 0; i < 60; i++) step(w, noInput());
    expect(ladyOf(w).phase).toBe('dry');
    const size = w.hero.size;
    step(w, { ...noInput(), x: 1 });
    // a short press lobs it at her
    for (let i = 0; i < 12; i++) step(w, { ...noInput(), throw: true });
    for (let i = 0; i < 500; i++) step(w, noInput());
    expect(ladyOf(w).phase).toBe('glad');
    expect(w.friends).toEqual(['crust']);
    expect(w.flags.plug).toBe(1);
    expect(w.chunks.some((c) => c.state === 'given')).toBe(false);
    for (let i = 0; i < 400; i++) step(w, { ...noInput(), call: i < 200 });
    expect(w.hero.size).toBe(size);
  });
  it('nobody needs her: she only sits there when he walks by', () => {
    const w = createWorld(journey([canyon]));
    put(w, 7, 0.75);
    for (let i = 0; i < 240; i++) step(w, { ...noInput(), x: 1 });
    expect(w.hero.u).toBeGreaterThan(LADY.u);
    expect(w.friends).toEqual([]);
  });
  it('the helper leaps at the cliff when he comes and is his friend once he has watched it', () => {
    const w = createWorld(journey([rope]));
    for (let i = 0; i < 60; i++) step(w, noInput());
    put(w, -1, 0.1);
    for (let i = 0; i < 240; i++) step(w, noInput());
    expect(guideOf(w).phase).toBe('draw');
    for (let i = 0; i < 400; i++) step(w, noInput());
    expect(w.friends).toEqual(['helper']);
  });
});
