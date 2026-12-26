/** What the second level sounds like: copper that rings, wax that swells and lets go, shells that open and shut. */
import type { Band, Say } from '../../audio/band';
import type { Ev } from '../../core/world';

export function wax(b: Band, e: Ev, o: Say, t: number) {
  const g = o.gain ?? 1,
    p = e.power ?? 0.6;
  if (e.type === 'ring') {
    const n = e.n ?? 60;
    b.play('clink', { ...o, gain: 0.3 * g, rate: 0.55 });
    b.note('rim', n, t, 0.5 * p * g, 3.2, o.pan);
    b.note('chime', n + 12, t + 0.01, 0.22 * p * g, 0, o.pan);
    b.note('cup', n + 7, t + 0.05, 0.12 * p * g, 0, o.pan);
  } else if (e.type === 'ringEnd') b.play('tap', { ...o, gain: 0.5 * g, rate: 0.7, k: 0 });
  else if (e.id === 'swell') {
    // it is about to let go
    b.play('squash', { ...o, gain: 0.5 * g, rate: 0.5 });
    b.play('creak', { ...o, gain: 0.4 * g, rate: 1.5, k: 2, at: t + 0.12 });
  } else if (e.id === 'let go') b.play('pop', { ...o, gain: 0.6 * g, rate: 0.6, k: 1 });
  else if (e.id === 'plop') {
    b.play('splat', { ...o, gain: (0.35 + 0.4 * p) * g, rate: 0.75 });
    b.play('low', { ...o, gain: 0.3 * p * g, rate: 0.9 });
  } else if (e.id === 'soften') b.play('creak', { ...o, gain: 0.4 * g, rate: 0.8, k: 1 });
  else if (e.id === 'gape') {
    b.play('peel', { ...o, gain: 0.7 * g, rate: 0.7 });
    b.play('oh', { ...o, gain: 0.4 * g, rate: 0.55, at: t + 0.12 });
  } else if (e.id === 'yawn')
    b.play('hmm', { ...o, gain: 0.7 * g, rate: 0.6 }); // sleepy again: it will shut
  else if (e.id === 'shut') {
    b.play('knock', { ...o, gain: 0.7 * g, rate: 0.7 });
    b.play('squash', { ...o, gain: 0.4 * g, rate: 0.7 });
  } else if (e.id === 'chew') b.play('gulp', { ...o, gain: 0.9 * g, rate: 0.6 });
  else if (e.id === 'spit') {
    b.play('pop', { ...o, gain: 0.9 * g, rate: 0.55 });
    b.play('fling', { ...o, gain: 0.6 * g, rate: 0.9 });
    b.play('oof', { ...o, gain: 0.6 * g, rate: 0.5, at: t + 0.05 });
  } else if (e.id === 'gush') b.play('squash', { ...o, gain: 0.6 * g, rate: 0.42 });
}
