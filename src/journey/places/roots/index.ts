/** Root Road: the country alone (worlds/wax.ts), and the leaves he flies past. */
// @ts-nocheck
import { drawLeaves } from '../../wax/leaves';
import { greyAny } from '../grey-any';
import { level } from './level';

export const roots = greyAny(level, {
  hour: 'late',
  camera: { back: 22, up: 1.7 },
  more: (_, root, w) => drawLeaves(root, w, 'roots'),
});
