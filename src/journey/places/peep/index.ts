/** The Peepholes, deep in the canyon's rock, after L5: round holes with the evening behind them, and one eye that goes from hole to hole (eye.ts). */
// @ts-nocheck
import { inside, veil } from '../../worlds/rock';
import { bumps, step } from '../../worlds/field';
import { colours } from '../../worlds/shapes';
import { dressed } from '../../worlds/world';
import { eye } from './eye';
import { doing, HOLES, isWatched, level, LOOKS, suspects } from './level';

const [RIM, GLOW] = colours('#c07a2e', '#e8a04a');
/** How wide each hole is. The last one lets all of it in. */
export const WIDE = HOLES.map((_, i) => (i === HOLES.length - 1 ? 1.75 : 1.2));

export const peep = dressed(level, inside, {
  camera: { back: 16.5, high: 0.8 },
  extra: [[-26, 108, -9, 27, -2.3, -4.4]],
  // (and behind the way out it is only dark)
  holes: [...HOLES.map((q, i) => [q.u, q.y, WIDE[i]]), [86, 16.4, 2]],
  // a lip of ochre round every hole, worn pale by whoever leans in there
  over(x, y, z, nx, ny, nz, o) {
    if (z > -1.7) return;
    for (const [i, q] of HOLES.entries()) {
      const e = Math.hypot(x - q.u, y - q.y) - WIDE[i] + 0.16 * bumps(x * 1.1, y * 1.1, i);
      if (e > 1.2) continue;
      veil(o, RIM, 0.95 * step(0.85, 0.55, e));
      veil(o, GLOW, 0.7 * step(0.25, -0.1, e));
    }
  },
  relight(w, L) {
    // seen: its light is on him
    const on = isWatched(w) ? 0.5 + 0.5 * suspects(w) : doing(w) === LOOKS ? 0.2 : 0;
    L.sky.hero += (1.05 + 0.5 * on - L.sky.hero) * 0.2;
  },
  more: (K, root) => eye(root, WIDE),
});
