/** One place of the salt by itself, for its tests: he comes in, or is put down somewhere, with some of his clay lying about. */
import type { Stretch } from '../../src/journey/level/stretch';
import { flat } from '../../src/journey/salt/white';
import { land } from '../../src/journey/level/stretch';
import { journey } from '../../src/journey/level';
import { createWorld, step } from '../../src/rules';
import { noInput, type Input } from '../../src/core/input';
import type { World } from '../../src/core/world';
import { go } from './hands';

const AFTER = {
  id: 'after',
  shell: land('after', { ledges: [flat('after_floor', -9, 9, 0)] }),
  things: [],
  start: { u: 0, y: 0 },
  from: { u: 0, y: 0.02 },
} as unknown as Stretch;

/** Comes in with this much of him; the rest he throws away first, and it lies there. */
export function enter(level: Stretch, size = 13): World {
  const w = createWorld(journey([level, AFTER], true));
  go(w, 0.8);
  for (let k = 0; k < 60 && w.hero.size > size; k++) {
    go(w, 0.05, { throw: true });
    go(w, 0.45);
  }
  return w;
}
/** Set down here, and what he was doing forgotten. */
export function put(w: World, u: number, y: number) {
  Object.assign(w.hero, { u, y: y + 0.05, vx: 0, vy: 0, on: null, mode: 'air', set: 0, glaze: 0 });
  go(w, 0.4);
  return w;
}
/** Lies down flat on what lies there, as one has to for a print. */
export const take = (w: World, print: string) => {
  go(w, 0.8, { squash: true });
  go(w, 0.2);
  return has(w, print);
};
export const has = (w: World, print: string) => w.prints.includes(print);
/** Holds this for so long, and says when what was heard, and when he was hurt. */
export function listen(w: World, secs: number, input: Partial<Input>, id: string) {
  let heard = -1;
  for (let k = 0; k < secs * 120; k++) {
    step(w, { ...noInput(), ...input });
    for (const e of w.events) {
      if (e.type === 'gear' && e.id === id && heard < 0) heard = w.t;
      if (e.type === 'hurt') return { heard, hurt: w.t };
    }
    w.events = [];
  }
  return { heard, hurt: Infinity };
}
