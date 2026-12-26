import type { World } from '../../src/core/world';
import type { ClumsyHands } from './hands';

type Tick = ClumsyHands['tick'];
/** With TRACE=1: one line for each player, how long he was on what (from 4 s up); and for who did not get through, where he was every 2.5 s (what he stood on last @ u, y / pinches, mode). */
export function traced(w: World, h: ClumsyHands, play: (w: World, h: ClumsyHands) => boolean) {
  const on: Record<string, number> = {},
    way: string[] = [],
    tick: Tick = h.tick.bind(h);
  let last = '',
    n = 0;
  h.tick = (q, i) => {
    tick(q, i);
    const he = q.hero;
    last = he.on ?? last;
    on[last] = (on[last] ?? 0) + 1 / 120;
    if (++n % 300 === 0) way.push(`${last}@${he.u.toFixed(1)},${he.y.toFixed(1)}/${he.size}${he.mode[0]}`);
  };
  const ok = play(w, h),
    long = Object.entries(on).filter(([, secs]) => secs > 4);
  console.log(ok ? 'ok  ' : 'FAIL', w.hero.size, long.map(([k, secs]) => `${k} ${secs.toFixed(0)}`).join('  '));
  if (!ok) console.log(way.join(' '));
  return ok;
}
