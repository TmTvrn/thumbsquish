/** For the tests of the second level: one place by itself, him set down in it with so many pinches, and somebody who presses anything at all. */
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Ev, World } from '../src/core/world';
import { journey } from '../src/journey/level';
import type { Stretch } from '../src/journey/level/stretch';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { go } from './players/hands';

export const SIZES = [13, 8, 4, 1];
/** The place, and nothing after it but a bare floor to come out on. */
export const alone = (l: Stretch, u = l.start.u, y = l.start.y, size = JOURNEY_PINCHES) => {
  const beyond: Stretch = {
      id: 'beyond',
      shell: { ...l.shell, id: 'beyond' },
      things: [],
      start: l.start,
      from: l.from,
    },
    w = createWorld(journey([{ ...l, start: { u, y: y + 0.1 } }, beyond]));
  w.hero.size = size;
  go(w, 0.4);
  return w;
};
/** All of his clay that there is, on him or lying about. */
export const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
/** Holds these for so long and writes down what happened. */
export const hear = (w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) => {
  const said: (Ev & { t: number })[] = [];
  for (let k = 0; k < secs * 120 && !till?.(w); k++) {
    step(w, { ...noInput(), ...i });
    for (const e of w.events) said.push({ ...e, t: w.t });
    w.events = [];
  }
  return said;
};
/** Any buttons, for so long and so many times: is `goal` ever true? `bias`: how much of the time he runs that way. */
export const everBy = (
  make: () => World,
  goal: (w: World) => boolean,
  { tries = 60, secs = 8, squash = 0.25, throws = 0, bias = 1 } = {},
) => {
  let seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < tries; n++) {
    const w = make();
    let i: Partial<Input> = {},
      left = 0;
    for (let k = 0; k < secs * 120; k++) {
      if (left-- <= 0) {
        left = 4 + Math.floor(rnd() * 60);
        i = {
          x: rnd() < 0.7 ? bias : rnd() < 0.7 ? -bias : 0,
          jump: rnd() < 0.5,
          squash: rnd() < squash,
          throw: rnd() < throws,
          call: rnd() < throws / 4,
        };
      }
      step(w, { ...noInput(), ...i });
      w.events = [];
      if (goal(w)) return true;
    }
  }
  return false;
};
