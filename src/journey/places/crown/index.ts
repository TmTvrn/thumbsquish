/** Crown, in grey blocks. What may be stood on is in level.ts. */
// @ts-nocheck
import { kit } from '../grey-blocks';
import { greyLight, ground, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

export const crown: Place = {
  ...level.level,
  look: greyLight('#bdbdbd'),
  painting: { file: '', pos: [2, 3.7, 20.6], to: [2, 3.25, 0], fov: 28, act: 'run', at: [2, 0] },
  camera: { back: 18.5, up: 2.7, high: 0.4, fov: 27, stop: [-9.4, 12.2, 2.4, 7] },
  async build({ root, rest }) {
    ground(kit(root), ledgeLine(level, 'flat'), -7);
    await joinStill(root, rest);
    return {};
  },
};
