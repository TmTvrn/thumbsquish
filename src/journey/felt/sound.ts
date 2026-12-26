/** How the felt country sounds: wool, breath, thread and dew, played on the noises there are. */
import type { Ev } from '../../core/world';
import type { Band, Say } from '../../audio/band';

/** Plays what this event sounds like. False: it is none of the felt's. */
export function feltSound(b: Band, e: Ev, o: Say, t: number): boolean {
  const g = (o.gain ?? 1) * (0.5 + 0.5 * (e.power ?? 1)),
    big: Say = { pan: o.pan, tag: 'breath' };
  if (e.type === 'fluff') b.play('rub', { ...o, gain: 0.35 * g, rate: 1.5 + 0.35 * (e.power ?? 0) });
  else if (e.type === 'shed') {
    b.play('pop', { ...o, gain: 0.6 * g, rate: 0.8, k: 0 });
    b.play('rub', { ...o, gain: 0.55 * g, rate: 1.15, at: t + 0.03 });
    if (e.id === 'wet') b.play('squash', { ...o, gain: 0.4 * g, rate: 1.3 });
  } else if (e.type === 'drip') b.play('creak', { ...o, gain: 0.25 * g, rate: 1.6, k: 1 });
  else if (e.type !== 'gear') return false;
  // it draws breath, and a second later lets it go
  else if (e.id === 'breath') b.play('giantBreath', { ...big, gain: 0.3 * g, rate: 1.45 });
  else if (e.id === 'blow') b.play('giantBreath', { ...big, gain: 0.7 * g, rate: 0.95 });
  else if (e.id === 'ravel') b.play('zip', { ...o, gain: 0.3 * g, rate: 0.85 });
  else if (e.id === 'ah')
    b.play('oh', { pan: o.pan, tag: 'giant', gain: 0.9 * g, rate: 0.35 + 0.16 * (e.power ?? 0.5) });
  else if (e.id === 'sneeze') {
    b.play('slam', { pan: o.pan, tag: 'giant', gain: 0.8 * g, rate: 0.7 });
    b.play('bladder', { pan: o.pan, tag: 'giant', gain: 1 * g, rate: 0.6 });
    b.play('giantBreath', { ...big, gain: 1 * g, rate: 1.7, at: t + 0.05 });
    b.dip(0.4, 1.5);
  } else return false;
  return true;
}
