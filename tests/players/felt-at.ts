/** One place by itself: he is set down in it, and somebody presses anything. */
import { createWorld, step } from '../../src/rules';
import { noInput } from '../../src/core/input';
import type { World } from '../../src/core/world';
import { journey } from '../../src/journey/level';
import type { Stretch } from '../../src/journey/level/stretch';
import { go } from './hands';

/** `size` pinches is all there is of him. */
export const put =
  (level: Stretch) =>
  (u: number, y: number, size = 13) => {
    // (a place after it, so that walking out of it counts)
    const next = { id: 'after', shell: { ...level.shell, id: 'after' }, things: [], start: { u, y }, from: level.from },
      w = createWorld(journey([{ ...level, start: { u, y: y + 0.1 } }, next]));
    w.hero.size = w.hero.max = size;
    go(w, 0.4);
    return w;
  };
export const clay = (w: World) => w.hero.size + w.chunks.reduce((n, l) => n + (l.n ?? 1), 0);
/** Presses things at random, more to the right than not. */
export const mash = (w: World, secs: number, seed: number, right = 0.5) => {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    from = w.hero.u;
  let low = 99,
    far = 0,
    lost = 0;
  for (let t = 0; t < secs * 120;) {
    const i = {
      x: next() < right ? 1 : next() < 0.7 ? -1 : 0,
      jump: next() < 0.6,
      squash: next() < 0.15,
      throw: next() < 0.15,
      call: next() < 0.1,
    };
    for (let k = 4 + next() * 90; k-- > 0; t++) {
      step(w, { ...noInput(), ...i });
      lost += w.events.filter((e) => e.type === 'lost').length;
      w.events = [];
      low = Math.min(low, w.hero.y);
      far = Math.max(far, Math.abs(w.hero.u - from));
    }
  }
  return { low, far, lost };
};
