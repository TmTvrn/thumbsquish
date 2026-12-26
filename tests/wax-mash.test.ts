/** The second level under somebody who presses anything at all, for minutes: he never leaves the world, nothing throws, nobody is held or shut in for good, and none of his clay goes missing. */
import { expect, it } from 'vitest';
import { step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Stretch } from '../src/journey/level/stretch';
import { alone, clay } from './waxbox';

const PLACES = ['roots', 'drips', 'gongs', 'gnaw', 'comb'] as const;
const level = async (id: string): Promise<Stretch> => (await import(`../src/journey/places/${id}/level.ts`)).level;
const cases = PLACES.flatMap((id) => [13, 5, 1].map((size) => [id, size] as const));

it.each(cases)(
  '%s with %i pinches',
  async (id, size) => {
    const l = await level(id),
      left = l.shell.blocks.find((b) => b.id === 'left')!,
      right = Math.max(...l.shell.blocks.map((b) => b.u1)),
      // set down at every stamp there is, so that every beat gets its share
      from = [l.start, ...l.things.filter((t) => t.kind === 'check').slice(1)];
    let seed = 7 + size;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (const at of from) {
      const w = alone(l, at.u, at.y, size),
        h = w.hero,
        all = clay(w);
      let i: Partial<Input> = {},
        hold = 0,
        dead = 0,
        lost = 0;
      for (let k = 0; k < 90 * 120 && h.shell === id; k++) {
        if (hold-- <= 0) {
          hold = 3 + Math.floor(rnd() * 70);
          i = {
            x: rnd() < 0.55 ? 1 : rnd() < 0.75 ? -1 : 0,
            y: rnd() < 0.15 ? 1 : 0,
            jump: rnd() < 0.45,
            squash: rnd() < 0.3,
            throw: rnd() < 0.25,
            call: rnd() < 0.08,
          };
        }
        step(w, { ...noInput(), ...i });
        // (set back, or home in the cup by pure luck: both give him all his clay again)
        if (w.events.some((e) => e.type === 'back' || e.type === 'doorOut')) lost++;
        w.events = [];
        const where = `${id} from ${at.u} at ${w.t.toFixed(1)} s: ${h.u.toFixed(1)}, ${h.y.toFixed(1)} ${h.mode}`;
        if (!Number.isFinite(h.u + h.y + h.vx + h.vy)) expect.fail(`not a number: ${where}`);
        if (h.u < left.u0 || h.u > right || h.y > 60 || h.y < l.shell.floor - 14) expect.fail(`out of it: ${where}`);
        // held, lost or lying there is over some time
        dead = ['held', 'lost', 'door'].includes(h.mode) ? dead + 1 : 0;
        if (dead > 6 * 120 && h.act !== 'home') expect.fail(`has hold of him for good: ${where}`);
      }
      if (h.shell === id && !lost) expect(clay(w)).toBe(all);
    }
  },
  120000,
);
