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
/** The slow one: sleepy, wet, and all jaw. Nothing it says is angry. */
export function slow(b: Band, e: Ev, o: Say, t: number) {
  const g = o.gain ?? 1,
    p = e.power ?? 0.6,
    it: Say = { pan: o.pan, tag: 'giant' };
  if (e.id === 'wake') {
    b.play('hmm', { ...it, gain: 0.9 * g, rate: 0.42 });
    b.play('oh', { ...it, gain: 0.6 * g, rate: 0.5, at: t + 0.5 });
  } else if (e.id === 'plod') b.play('squash', { ...it, gain: 0.28 * g, rate: 0.5 });
  else if (e.id === 'bite') {
    b.play('tear', { ...it, gain: 0.7 * g, rate: 0.6 });
    b.play('crumble', { ...it, gain: 0.6 * g, rate: 0.85, at: t + 0.1 });
  } else if (e.id === 'gape') {
    // before it shuts on him: a long wet breath in
    b.play('peel', { ...it, gain: 0.9 * g, rate: 0.5 });
    b.play('oh', { ...it, gain: 1 * g, rate: 0.42, at: t + 0.05 });
  } else if (e.id === 'snap') {
    b.play('knock', { ...it, gain: 0.9 * p * g, rate: 0.6 });
    b.play('squash', { ...it, gain: 0.6 * p * g, rate: 0.55 });
  } else if (e.id === 'take') b.play('gulp', { ...it, gain: 0.9 * p * g, rate: 0.65 });
  else if (e.id === 'chew') b.play('gulp', { ...it, gain: 0.55 * p * g, rate: 0.8 });
  else if (e.id === 'burp' || e.id === 'spit') {
    b.play('pop', { ...it, gain: 0.8 * g, rate: 0.5 });
    b.play('oof', { ...it, gain: 0.9 * g, rate: e.id === 'burp' ? 0.38 : 0.5, at: t + 0.03 });
  } else if (e.id === 'sniff') {
    b.play('hmm', { ...it, gain: 0.55 * g, rate: 0.7 });
    b.play('hmm', { ...it, gain: 0.6 * g, rate: 0.8, at: t + 0.28 });
  } else if (e.id === 'turn') b.play('squash', { ...it, gain: 0.4 * g, rate: 0.6 });
  else if (e.id === 'plop') {
    b.play('land', { ...it, gain: 0.9 * g, rate: 0.5 });
    b.play('oof', { ...it, gain: 0.5 * g, rate: 0.45, at: t + 0.06 });
  } else if (e.id === 'coat') {
    // all that wax on it at once
    b.play('splat', { ...it, gain: 1.1 * g, rate: 0.55 });
    b.play('oof', { ...it, gain: 0.9 * g, rate: 0.4, at: t + 0.15 });
    b.dip(0.4, 0.9);
  } else if (e.id === 'yawn' || e.id === 'snore') {
    b.play('oh', { ...it, gain: 0.8 * g, rate: 0.36 });
    b.play('hmm', { ...it, gain: 0.6 * g, rate: 0.4, at: t + 0.8 });
  }
}
