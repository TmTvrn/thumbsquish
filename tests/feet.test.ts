import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Ev, World } from '../src/core/world';
import { journey } from '../src/journey/level';
import * as feet from '../src/journey/places/feet/level';
import { JOURNEY_PINCHES } from '../src/rules/tuning';

const start = (at = feet.from, size = JOURNEY_PINCHES) => {
  const w = createWorld(journey([{ ...feet.level, start: at }]));
  w.hero.size = size;
  return w;
};
const go = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  const said: Ev[] = [];
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...i });
    said.push(...w.events);
    w.events = [];
    if (till?.(w)) break;
  }
  return said;
};
const taken = (w: World) => w.chunks.filter((l) => l.state === 'taken');

describe('under the feet', () => {
  it('holding right from the entrance is stamped on, however soon he sets off', () => {
    for (const size of [JOURNEY_PINCHES, 5])
      for (const wait of [0, 0.1, 0.3, 0.5]) {
        const w = start(feet.from, size);
        if (wait) go(w, wait);
        const said = go(w, 20, { x: 1 }, (q) => q.hero.u > 15.6);
        expect(said.map((e) => e.type)).toContain('splat');
      }
  });
  it('a stamp leaves pinches in the print, which he can go back for', () => {
    const F = feet.FEET[0],
      w = start({ u: F.u, y: 0.02 });
    go(w, 9, {}, (q) => taken(q).length > 0);
    const [l] = taken(w);
    expect(l.n).toBe(2);
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 2);
    go(w, 6, {}, (q) => q.hero.mode !== 'held' && !!q.hero.on);
    expect(taken(w).length).toBe(1);
    go(w, 0.1, { call: true });
    expect(taken(w).length).toBe(1); // calling does not bring it
    go(w, 6, { x: Math.sign(l.u - w.hero.u) }, (q) => !taken(q).length);
    expect(taken(w).length).toBe(0);
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
  it('warns about a second before each fall', () => {
    const w = start();
    let warned = -1;
    for (let k = 0; k < 9 * 120; k++) {
      const said = go(w, 1 / 120);
      if (said.some((e) => e.id === 'giant-warn' && e.u === feet.FEET[0].u)) warned = w.t;
      if (warned >= 0 && said.some((e) => e.type === 'thump' && e.u === feet.FEET[0].u)) {
        expect(w.t - warned).toBeGreaterThan(0.9);
        expect(w.t - warned).toBeLessThan(1.4);
        return;
      }
    }
    throw new Error('no thump');
  });
  it('is not heard from another place', () => {
    const w = createWorld(
      journey([
        { ...feet.level, id: 'away', shell: { ...feet.shell, id: 'away' }, things: [], rules: undefined },
        feet.level,
      ]),
    );
    const said = go(w, 9);
    expect(said.filter((e) => e.type === 'thump' || e.type === 'creak')).toEqual([]);
  });
});
