/** Not made yet: flat ground, a way in and a way out (docs/levels.md says what it will be). */
import type { Shell, ThingDef } from '../../../core/level';
import { onward, settle } from '../../level/cup';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';

export const shell: Shell = land('polish', {
  floor: -5,
  ledges: [
    ledge('polishfloor', [
      [-10, 0],
      [16, 0],
    ]),
  ],
  blocks: [wall('left', -13, -9.6, -4, 14), wall('right', 15.4, 19, -4, 14)],
});
export const things: ThingDef[] = [check('polish', -6)];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 13.6, y: 0.02 };
export const level: Stretch = {
  id: 'polish',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,

  rules(w, dt) {
    settle(w, dt, { shell: 'polish', u: 9, y: 0.1, r: 0.95, rim: 0.3 });
    onward(w, { shell: 'polish', ...out });
  },
};
