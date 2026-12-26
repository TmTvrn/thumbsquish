/** Its rules, its land from worlds/felt.ts, and what lives there from felt/country.ts. */
import { feltMore } from '../../felt/country';
import { hourly } from '../../felt/hours';
import { greyAny } from '../grey-any';
import { sleepers } from './sleepers';
import { GUSTS, level } from './level';

export const gusts = greyAny(level, {
  hour: 'late',
  ...hourly('gusts'),
  down: 7,
  camera: { stop: [-10, 139, 1.4, 20] },
  more: feltMore(level, {
    gusts: Object.values(GUSTS),
    eye: [
      { u: 53, y: 7 },
      { u: 118, y: 8.5 },
    ],
    also: sleepers,
  }),
});
