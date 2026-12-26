/** Its rules, its land from worlds/felt.ts, and what lives there from felt/country.ts. */
import { feltMore } from '../../felt/country';
import { hourly } from '../../felt/hours';
import { greyAny } from '../grey-any';
import { big } from './big';
import { BREATH } from './boss';
import { level, LOW, TOP } from './level';

export const nest = greyAny(level, {
  hour: 'night',
  ...hourly('nest'),
  down: 6,
  camera: { stop: [-10, 50, LOW + 3, TOP + 3] },
  more: feltMore(level, { gusts: BREATH, also: big }),
});
