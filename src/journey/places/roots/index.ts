/** Drawn in grey from its rules, until its scenery is made. */
import { drawLeaves } from '../../wax/grey';
import { drawMark } from '../../wax/mark';
import { greyAny } from '../grey-any';
import { kit } from '../grey-blocks';
import { level } from './level';

export const roots = greyAny(level, {
  hour: 'late',
  camera: { back: 22, up: 1.7 },
  more: (_, root, w) => {
    const leaves = drawLeaves(kit, root, w, 'roots'),
      // until he is up the first bank
      mark = drawMark(root, 'pull', { u: 2.4, y: -1, w: 5 }, (w) => w.hero.y < 2.4 && w.hero.u < 14);
    return (w, f) => {
      leaves(w, f);
      mark(w, f);
    };
  },
});
