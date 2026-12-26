/** The Stamp Steps, in the canyon's own banded rock. The stones that are driven in are darker, redder and cracked on top, so that one sees at once what can be hit. */
// @ts-nocheck
import { rock } from '../../worlds/rock';
import { dressed } from '../../worlds/world';
import { drawMark } from '../../wax/mark';
import { DECK, driven, level } from './level';

export const steps = dressed(level, rock, {
  camera: { back: 20 },
  // the rock behind what is hollow: the low roof with its pocket, the room under the cliff, the chimney
  extra: [
    [0.6, 9.6, -2, 8.3, -2.3, -5],
    [32.6, 49, -2, 7.2, -2.4, -5],
    [39, 45, 5, 13, -2.2, -5],
  ],
  // how it is done is scratched into the rock in front of him, each move where it is first of use
  more(K, root) {
    const marks = [
      drawMark(root, 'crawl', { u: -1.4, y: -0.95 }, (w) => w.hero.u < 1.6),
      drawMark(root, 'spring', { u: 6.9, y: -0.95 }, (w) => w.hero.u > 5 && w.hero.u < 9 && w.hero.y < 2),
      drawMark(root, 'slam', { u: 15.45, y: DECK - 0.95, w: 2.9 }, (w) => w.hero.u > 9 && driven(w, 'one') < 1),
    ];
    return (w, f) => marks.forEach((m) => m(w, f));
  },
});
