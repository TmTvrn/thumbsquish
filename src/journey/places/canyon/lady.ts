/** The rock lady beyond the bridge: the first whom he can help. She sits with her back to whoever comes; a pinch into the bowl in it, and she wakes, gives a heave that sends the stone before the hollow up, tosses him his pinch back, and is his friend. Nobody needs her to go on. */
import type { World } from '../../../core/world';
import { createCrustState, stepCrust, type CrustState } from '../../friends/crust/rules';

/** Where she sits. */
export const LADY = { u: 8.05, y: 0.78, z: -1.2, yaw: 2.15 };
const all = new WeakMap<World, CrustState>();
export const ladyOf = (w: World) => {
  let c = all.get(w);
  if (!c) all.set(w, (c = createCrustState('canyon', LADY.u, LADY.y, 1)));
  return c;
};
export function lady(w: World, dt: number) {
  const c = ladyOf(w),
    was = c.phase;
  stepCrust(c, w, dt);
  if (c.phase === was) return;
  if (c.phase === 'helping') w.flags.plug = 1; // the catch lets go of the rope: up goes the stone
  if (c.phase !== 'glad') return;
  if (!w.friends.includes('crust')) w.friends.push('crust');
  // what he gave was only lent
  for (const l of w.chunks)
    if (l.state === 'given' && l.shell === 'canyon') {
      l.state = 'fly';
      l.t = 0;
      l.y += 0.35;
      l.vx = w.hero.u < l.u ? -2.2 : 2.2;
      l.vy = 5;
    }
}
