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
  } else if (e.id?.startsWith('burr') || e.id?.startsWith('little')) return burrSound(b, e, o, t, g);
  else return false;
  return true;
}
/** Burrs: dry little voices, and a great deal of thread. The big one of the nest is the same, an octave down (`n`: how much deeper). */
function burrSound(b: Band, e: Ev, o: Say, t: number, g: number): boolean {
  const deep = e.n ? 0.55 : 1,
    it: Say = { pan: o.pan, tag: 'burr' },
    loud = e.n ? 1.3 * g : g;
  switch (e.id) {
    case 'burrsee': // hm?
      b.play('hmm', { ...it, gain: 0.5 * loud, rate: 1.5 * deep });
      break;
    case 'burrlock':
      b.play('creak', { ...it, gain: 0.6 * loud, rate: 1.5 * deep, k: 1 });
      break;
    case 'burrthrow':
      b.play('fling', { ...it, gain: 0.7 * loud, rate: 1.2 * deep });
      b.play('zip', { ...it, gain: 0.45 * loud, rate: 1.3 * deep, at: t + 0.03 });
      break;
    case 'burrgot':
      b.play('stick', { ...it, gain: 0.8 * loud, rate: 1.1 * deep });
      break;
    case 'burrstuck':
      b.play('knock', { ...it, gain: 0.6 * loud, rate: 1.5 * deep });
      b.play('creak', { ...it, gain: 0.4 * loud, rate: 1.7 * deep, at: t + 0.2 });
      break;
    case 'burrwriggle':
      b.play('squash', { ...it, gain: 0.5 * g, rate: 1.4 });
      break;
    case 'burrslip':
      b.play('pop', { ...it, gain: 0.8 * g, rate: 1.1, k: 0 });
      break;
    case 'burrhug':
      b.play('squash', { ...it, gain: 0.7 * loud, rate: 0.9 * deep });
      b.play('hmm', { ...it, gain: 0.5 * loud, rate: 1.1 * deep, at: t + 0.1 });
      break;
    case 'burrspit':
      b.play('bladder', { ...it, gain: 0.45 * loud, rate: 1.5 * deep });
      break;
    case 'burrhm':
      b.play('oh', { ...it, gain: 0.35 * loud, rate: 1.4 * deep });
      break;
    case 'burrwind': // tighter and tighter
      b.play('creak', { ...it, gain: 0.8 * loud, rate: (0.9 + (e.power ?? 0.3)) * deep, k: 2 });
      break;
    case 'burrtied':
    case 'burrknot':
      b.play('zip', { ...it, gain: 0.8 * loud, rate: 0.7 * deep });
      b.play('oh', { ...it, gain: 0.9 * loud, rate: 1.3 * deep, at: t + 0.12 });
      b.play('creak', { ...it, gain: 0.8 * loud, rate: 0.9 * deep, at: t + 0.3 });
      break;
    case 'burrsigh': // soft at last
      b.play('oh', { ...it, gain: 0.8 * loud, rate: 0.7 * deep });
      b.play('hmm', { ...it, gain: 0.7 * loud, rate: 0.6 * deep, at: t + 0.7 });
      break;
    case 'littlegot':
      b.play('yay', { ...it, gain: 0.35 * g, rate: 1.7 });
      break;
    case 'littleoh':
      b.play('oh', { ...it, gain: 0.35 * g, rate: 2 });
      break;
    default:
      return false;
  }
  return true;
}
