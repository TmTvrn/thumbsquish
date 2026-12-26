/** Drawn in grey from its rules, until its scenery is made. */
import { burrGrey, swirl } from '../../felt/burr-grey';
import { feltMore } from '../../felt/grey';
import { greyAny } from '../grey-any';
import { ALL, BURRS, FAR, GUSTS, HIGH, level, PIT, PUFFS } from './level';

export const burrs = greyAny(level, {
  hour: 'dusk',
  down: 6,
  camera: { stop: [-10, 113.6, PIT + 1.2, HIGH + 5] },
  more: feltMore(level, {
    gusts: Object.values(GUSTS),
    eye: [
      { u: 16, y: 5 },
      { u: FAR.u + 6, y: 6 },
    ],
    also: (K, root, w) => {
      const draw = burrGrey(K, root, w, 'burrs', ALL, { puffs: PUFFS, little: true }),
        hint = swirl(root, BURRS.knot);
      return (now, f) => {
        draw(now, f);
        hint(now, f);
      };
    },
  }),
});
