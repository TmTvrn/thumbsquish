/** Root Road: the country alone (worlds/wax.ts), and the leaves he flies past. */
// @ts-nocheck
import { drawLeaves } from '../../wax/leaves';
import { drawMark } from '../../wax/mark';
import { greyAny } from '../grey-any';
import { level } from './level';

export const roots = greyAny(level, {
  hour: 'late',
  camera: { back: 22, up: 1.7 },
  // the last warm light from the left, and mauve air that swallows the far roots (the painting, look-1/L2)
  look: (l) => ({
    ...l,
    key: { ...l.key, color: '#ffd3aa', power: 3.9 },
    sky: { ...l.sky, up: '#c3b2b4', down: '#75505a', power: 1.3 },
    env: { ...l.env, up: '#aa9aa0', mid: '#c49c8c' },
    fog: { ...l.fog, color: '#b8978e' },
    back: '#b8978e',
  }),
  relight(w, l) {
    l.fog.near -= 4;
    l.fog.far -= 26;
  },
  more: (_, root, w) => {
    const leaves = drawLeaves(root, w, 'roots'),
      // until he is up the first bank
      mark = drawMark(root, 'pull', { u: 2.4, y: -1, w: 5 }, (w) => w.hero.y < 2.4 && w.hero.u < 14);
    return (w, f) => {
      leaves(w, f);
      mark(w, f);
    };
  },
});
