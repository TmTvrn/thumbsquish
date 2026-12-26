/** Drawn in grey from its rules, until its scenery is made. */
import { drawLeaves } from '../../wax/grey';
import { greyAny } from '../grey-any';
import { kit } from '../grey-blocks';
import { level } from './level';

export const roots = greyAny(level, {
  hour: 'late',
  camera: { back: 22, up: 1.7 },
  more: (_, root, w) => drawLeaves(kit, root, w, 'roots'),
});
