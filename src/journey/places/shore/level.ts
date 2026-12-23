/** The shore as the rules see it. The numbers are the grey scene's (tools/pot/grey-scenes.ts, `shore`): what you see must sit exactly on them. */
import type { Ledge, Shell, ThingDef } from '../../../core/level';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { settle } from '../../level/cup';
const wet = (id: string, path: [number, number][], more: Partial<Ledge> = {}) =>
  ledge(id, path, { clay: 'wet', ...more });
export const shell: Shell = land('shore', {
  floor: -2.6,
  ledges: [
    wet('shelf', [
      [-7, 0.03],
      [1, 0],
      [2, -0.12],
      [2.4, -0.27],
    ]),
    wet(
      'raft',
      [
        [2.42, -0.28],
        [6.1, -0.28],
      ],
      { group: 'raft' },
    ),
    wet('bank', [
      [6.1, -0.3],
      [7.2, -0.12],
      [8.4, 0.12],
      [9.8, 0.72],
      [10.7, 1.12],
      [12.9, 1.18],
      [17, 1.25],
    ]),
    wet('ramp', [
      [9.0, 0.36],
      [9.6, 0.8],
      [10.62, 1.98],
    ]),
    wet('lip', [
      [10.6, 1.98],
      [12.8, 1.98],
    ]),
    wet('hang', [
      [4.65, 4.12],
      [6.95, 4.16],
    ]),
  ],
  blocks: [wall('left', -9, -5.4, -2, 9), wall('right', 16.4, 19, -2, 14), wall('cup', 11.25, 12.82, 0.6, 1.98)],
});
export const things: ThingDef[] = [
  check('shore', -2.6),
  { id: 'jelly', kind: 'sponge', shell: 'shore', u: 8.05, y: 0.78, w: 1.7 },
];
/** The cup is solid for him (block 'cup', ledge 'lip'): he walks over its mouth, he never drops out of sight inside it. Only his mass goes in. */
/** Where he comes out of the rock; the cup that wants his mass: the middle of its floor, how wide its mouth is, how high its rim. */
export const from = { u: -3.9, y: 0.02 },
  cup = { u: 11.75, y: 1.45, r: 0.95, rim: 2.1 };
/** How many of the three stalks light for him, by how many pinches he sank into the cup with. Never none. */
export const stalksFor = (brought: number) => (brought > 10 ? 3 : brought > 5 ? 2 : 1);
export const level: Stretch = {
  id: 'shore',
  shell,
  things,
  start: { u: -3.9, y: 0.1 },
  from,
  sinks: { raft: 0.05 },
  rules: (w, dt) => settle(w, dt, { shell: 'shore', ...cup }),
};
