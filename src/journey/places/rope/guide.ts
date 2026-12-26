/** The helper at the rope lift: it waits before the first dish, leaps at the cliff when he comes, and shows there what the lift wants of him: throw a piece of yourself up, then call it. Whoever has watched it for a while has a friend. */
import type { World } from '../../../core/world';
import { createHelperState, stepHelperBeat, type HelperState } from '../../friends/helper/rules';

/** The cliff it draws on: too high for a spring jump from about nine pinches on. */
export const CLIFF = 3.8;
const all = new WeakMap<World, { s: HelperState; t: number; seen: number }>();
const mind = (w: World) => {
  let q = all.get(w);
  if (!q) {
    const s = createHelperState('rope', 0.5, 0, 'throw', CLIFF * 0.47, 1.86);
    Object.assign(s, { wallU: 7.5, homeZ: -1.05, z: -1.05, leapFor: 0.75, leapUp: 1.7 });
    all.set(w, (q = { s, t: 0, seen: 0 }));
  }
  return q;
};
export const guideOf = (w: World) => mind(w).s;
export function guide(w: World, dt: number) {
  if (w.hero.shell !== 'rope') return;
  const q = mind(w);
  q.t += dt;
  while (q.t >= 1 / 12) {
    q.t -= 1 / 12;
    const was = q.s.phase;
    stepHelperBeat(q.s, w.hero.shell, w.hero.u);
    if (q.s.phase === 'splat' && was === 'leap')
      w.events.push({ type: 'gear', id: 'snap', shell: 'rope', u: q.s.wallU, y: q.s.wallY, power: 0.8 });
    if (q.s.phase === 'draw' && (q.seen += 1 / 12) > 3 && !w.friends.includes('helper')) w.friends.push('helper');
  }
}
