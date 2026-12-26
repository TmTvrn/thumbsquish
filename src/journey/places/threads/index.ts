/** Its rules, its land from worlds/felt.ts, and what lives there from felt/country.ts. */
import { feltMore } from '../../felt/country';
import { hourly } from '../../felt/hours';
import { greyAny } from '../grey-any';
import { spools } from './spools';
import { level, RUNS, Y2 } from './level';

export const threads = greyAny(level, {
  hour: 'red',
  ...hourly('threads', 10, 140),
  down: 6,
  camera: { stop: [-11, 151, -1, Y2 + 4.5] },
  more: feltMore(level, {
    ravels: Object.values(RUNS),
    eye: [
      { u: 9, y: 5 },
      { u: 124, y: 1.6 },
    ],
    also: spools,
  }),
});
