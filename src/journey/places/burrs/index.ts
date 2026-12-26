/** Its rules, its land from worlds/felt.ts, and what lives there from felt/country.ts. */
import { burrView, swirl } from '../../felt/burr-view';
import { isGone } from '../../../rules/level/space';
import { curtain } from '../../felt/knit';
import { feltMore } from '../../felt/country';
import { hourly } from '../../felt/hours';
import { greyAny } from '../grey-any';
import { ALL, BURRS, FAR, GUSTS, HIGH, level, PIT, PUFFS, VEIL } from './level';

export const burrs = greyAny(level, {
  hour: 'dusk',
  ...hourly('burrs'),
  down: 6,
  camera: { stop: [-10, 113.6, PIT + 1.2, HIGH + 5] },
  more: feltMore(level, {
    gusts: Object.values(GUSTS),
    eye: [
      { u: 16, y: 5 },
      { u: FAR.u + 6, y: 6 },
    ],
    also: (K, root, w) => {
      const draw = burrView(root, w, 'burrs', ALL, { puffs: PUFFS, little: true }),
        hint = swirl(root, BURRS.knot),
        veil = curtain(
          root,
          level.shell.blocks.find((b) => b.id === VEIL),
        );
      return (now, f) => {
        draw(now, f);
        hint(now, f);
        veil(isGone(now, VEIL), f.dt);
      };
    },
  }),
});
