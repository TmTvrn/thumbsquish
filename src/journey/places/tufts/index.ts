/** Its rules, its land from worlds/felt.ts, and what lives there from felt/country.ts. */
import { feltMore } from '../../felt/country';
import { greyAny } from '../grey-any';
import { DEWS, LOW, level, TOP } from './level';

export const tufts = greyAny(level, {
  hour: 'late',
  down: 7,
  camera: { stop: [-10, 121.2, LOW + 2.6, TOP.y + 4] },
  more: feltMore(level, {
    dews: DEWS,
    eye: [
      { u: 13, y: 3.4 },
      { u: 96, y: 1 },
    ],
  }),
});
