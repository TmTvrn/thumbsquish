/** The top of the sleeper, as the rules see it (built in grey: index.ts). */
import type { Shell, ThingDef } from '../../../core/level';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
export const shell: Shell = land('crown', {
  floor: -5,
  ledges: [
    ledge('flat', [
      [-10, 0],
      [14, 0],
    ]),
  ],
  blocks: [wall('left', -13, -9.6, -4, 14), wall('right', 12.4, 16, -4, 14)],
});
export const things: ThingDef[] = [check('crown', -5)];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 11, y: 0.02 };
export const level: Stretch = { id: 'crown', shell, things, start: { u: -5, y: 0.1 }, from, out };
