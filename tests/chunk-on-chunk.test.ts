import { expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import { journey } from '../src/journey/level';
import * as canyon from '../src/journey/places/canyon/level';

/** A small one falls on a big one, this far off its middle. Between 0.5 and 0.68 it once fell and took hold again in every step, for ever, and weighed nothing. */
it.each([0.3, 0.49, 0.55, 0.62, 0.67])(
  'a chunk that lands %f off the middle of a big one stays and sinks in',
  (off) => {
    const w = createWorld(journey([canyon.level]));
    Object.assign(w.hero, { u: -9, y: 0.06, size: 6 });
    const lump = { shell: 'canyon', vx: 0, vy: 0, on: null, china: false, wet: false, t: 0, state: 'fly' };
    w.chunks.push({ ...lump, id: 901, n: 6, u: -5, y: 0.05 } as never);
    for (let k = 0; k < 120; k++) step(w, noInput());
    expect(w.chunks[0].state).toBe('stuck');
    w.chunks.push({ ...lump, id: 902, n: 1, u: w.chunks[0].u + off, y: 1.6 } as never);
    for (let k = 0; k < 360; k++) step(w, noInput());
    expect(w.chunks.map((c) => [c.state, c.n])).toEqual([['stuck', 7]]);
  },
);
