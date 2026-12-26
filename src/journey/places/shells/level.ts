/** Mother-of-Pearl as the rules see it. One idea: what was a nuisance on the flats is what he wants here. He lets himself set, on purpose.
 * Down a little slope through salt so sharp that only shell stands it. Off a step, through a floor that only rings under a soft one. Into a great pearl that lies in his way, and it rolls off and fills a hole. Up, for bursting out throws him higher than he can jump, and further. Then the long curl, three shells one under the other, and off its lip into the air; and at last all of it in one go. */
import type { Block, Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { damp } from '../../../core/math';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { body, flat, runSharp, skin, white, type Sharp } from '../../salt/white';

/** Down there, where the floor of shell lets him through to. */
export const LOW = -3.2,
  /** every step of the way up: too high for him, not for him bursting */ RUNG = 2.7,
  TOP = LOW + 3 * RUNG,
  /** over the roof under which the pearl lay */ PERCH = 1.9,
  /** the last lap: where he lands after the long curl */ END = -6.7;
export const WINDS: Sharp[] = [
  { id: 'sh_wind1', shell: 'shells', u0: 15.4, u1: 17.4, y0: 0, y1: 3.2, dir: [0.25, 1] },
  { id: 'sh_wind2', shell: 'shells', u0: 106.4, u1: 108, y0: END - 1, y1: END + 3, dir: [-0.3, -1] },
];
/** The pearl: where it lies, how big, how far it rolls and how deep it falls (then its top is level with the floor). */
export const PEARL = { u0: 43.2, size: 1.6, roll: 4.7, hole: [47.7, 49.7] };
/** Shells that are shut, and open a crack to look when somebody comes by who is as perfect as they are. */
export const PEEPERS: [u: number, y: number][] = [
  [1.5, 0],
  [21, 0],
  [40.5, LOW],
  [58.6, TOP],
  [98, END],
  [120, END + RUNG],
];
/** The long curl: right, left, right, each a shell lower; and off its lip. */
export const CURL: [number, number][][] = [
  [
    [64, TOP],
    [65.5, TOP - 0.45],
    [70, TOP - 2.2],
    [76.6, TOP - 3.4],
  ],
  [
    [70, -2.7],
    [73.5, -2],
    [79, -0.4],
  ],
  [
    [67.3, -4.6],
    [70, -5.6],
    [75, -7],
    [80, -7.5],
    [83.6, -7.3],
    [86.6, -6.65],
    [87.4, -6.1],
  ],
];
const pearl = (b: Block): Block => ({ ...b, clay: 'glazed' });

export const shell: Shell = land('shells', {
  floor: -13,
  ledges: [
    flat('sh_in', -10, 5.1, 0),
    flat('sh_mound', 5, 7.65, 1.5),
    // shell: whoever sets up there does not stop before he is through the wind
    ledge(
      'sh_moundslope',
      [
        [7.6, 1.5],
        [9, 1.3],
        [13.6, 0],
      ],
      { clay: 'glazed' },
    ),
    flat('sh_lane', 13.5, 30.6, 0),
    // up two steps, and off the second one
    flat('sh_step1', 24, 27.1, 1.2),
    flat('sh_step2', 27, 30.6, 2.4),
    flat('sh_peg', 30.5, 31.7, 1.2),
    skin('sh_skin', 30.6, 36, 0),
    // under it
    flat('sh_low', 28, PEARL.hole[0], LOW),
    flat('sh_low2', PEARL.hole[1], 58.4, LOW),
    flat('sh_rung1', 52, 56.05, LOW + RUNG, { clay: 'glazed' }),
    flat('sh_rung1b', 56, 58.4, LOW + RUNG),
    // over there: only for one who slides off the end of the last one and bursts in the air
    flat('sh_rung2', 45.4, 49.3, PERCH),
    flat('sh_rung3', 50, 52, PERCH + 1.2),
    flat('sh_rung4', 52.8, 54.6, PERCH + 2.2),
    // whoever misses it is not down again
    flat('sh_catch', 48, 51, LOW + 1.9),
    flat('sh_top', 55.2, 64.05, TOP),
    ledge('sh_curl1', CURL[0], { clay: 'glazed' }),
    ledge('sh_curl2', CURL[1], { clay: 'glazed' }),
    ledge('sh_curl3', CURL[2], { clay: 'glazed' }),
    // only for one who bursts in the middle of the flight
    flat('sh_nest', 94.6, 101.6, END + 3),
    flat('sh_bank', 87.8, 103.1, END),
    // rough as far as the wind: whoever is not hard yet can still turn back
    ledge('sh_slope', [
      [103, END],
      [105.5, END - 0.7],
      [105.9, END - 0.72],
    ]),
    ledge(
      'sh_last',
      [
        [105.9, END - 0.72],
        [109, END - 1],
      ],
      { clay: 'glazed' },
    ),
    // and behind it, so that a soft one can stop and set before the screen
    flat('sh_pocket', 109, 116.4, END - 1),
    flat('sh_exit', 116.4, 126, END - 1 + RUNG),
  ],
  blocks: [
    wall('left', -13, -9.6, -5, 12),
    wall('right', 124.6, 128, -14, 10),
    body('sh_moundin', 5, 7.6, -1.1, 1.5),
    body('sh_step1in', 24, 27, 0, 1.2),
    body('sh_step2in', 27, 30.5, 0, 2.4),
    // the ground he walks on up here is thick, and there is no way on but down
    body('sh_deep', 13.5, 30.5, -1.1, 0),
    { ...body('sh_wall', 36, 39.5, LOW + 1.95, 5.5), end: true },
    { ...wall('sh_cellar', 25, 28, -5, -1.1), end: true },
    // a low roof, and the pearl under it fills the way
    { ...wall('sh_roof', 39.5, 45.5, LOW + 1.95, 5.5), end: true },
    { id: 'sh_pearl', group: 'sh_pearl', u0: PEARL.u0, u1: PEARL.u0 + PEARL.size, y0: LOW, y1: LOW + PEARL.size, depth: 2, clay: 'fired', look: 'own' }, // prettier-ignore
    { ...wall('sh_shaft', 58.4, 59.6, LOW - 2, TOP - 0.7), end: true },
    // the ends of the curl send him back
    pearl({ ...wall('sh_bump1', 79.2, 80.4, -0.6, 5), end: true }),
    pearl({ ...wall('sh_bump2', 65.8, 67.1, -5.6, -1.4), end: true }),
    { ...wall('sh_screen', 112.4, 113, END - 1, END + 6), clay: 'fired', brittle: true, look: 'own' },
    pearl({ look: 'none', ...body('sh_exitin', 116.4, 124.6, -13, END - 1 + RUNG), end: true }),
  ],
});
export const things: ThingDef[] = [
  check('shells', -6),
  check('shells', 21.6, 0, '2'),
  check('shells', 38, LOW, '3'),
  check('shells', 51, LOW, '4'),
  check('shells', 60, TOP, '5'),
  check('shells', 97, END, '6'),
  check('shells', 119, END - 1 + RUNG, '7'),
  white('sh_white1', 'shells', 5.2, 9.6, 1.1, 2, 1.2),
  // so strong that he goes over the edge set, whether he means to or not: the first time it shows him
  white('sh_white2', 'shells', 27.6, 30.6, 2.4, 7),
  white('sh_white3', 'shells', 39, 43.2, LOW, 1.7),
  // at the foot of every rung
  white('sh_white4', 'shells', 52.8, 55.4, LOW, 1.5),
  white('sh_white5', 'shells', 56.1, 58.3, LOW + RUNG, 2),
  white('sh_white7', 'shells', 60.2, 66, TOP - 0.6, 4.4, 1.3),
  // whoever came down the curl soft sets here, just before its lip
  white('sh_white8', 'shells', 77, 83.4, -7.5, 4),
  white('sh_white9', 'shells', 99.6, 105, END - 0.6, 1.9, 1.3),
  // and whoever came through the wind soft, before what only a hard one breaks
  white('sh_white11', 'shells', 109.3, 111.2, END - 1, 1.9),
  white('sh_white10', 'shells', 113.4, 116.4, END - 1, 1.2),
  { id: 'print-shells1', kind: 'print', shell: 'shells', u: 29.2, y: LOW },
  { id: 'print-shells2', kind: 'print', shell: 'shells', u: 100.4, y: END + 3 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 123, y: END - 1 + RUNG + 0.02 };

/** Struck by one as hard as itself the pearl rolls, and falls into the hole beyond it: then it is the bridge. `sh_roll`: how far it has come. */
function rollPearl(w: World, dt: number) {
  const G = w.groups.sh_pearl,
    before = { du: G.du, dy: G.dy };
  for (const e of w.events)
    if (e.type === 'strike' && e.id === 'sh_pearl' && (e.power ?? 0) > 2.6 && !w.flags.sh_push) {
      w.flags.sh_push = 1;
      w.events.push({ type: 'gear', id: 'creak', shell: 'shells', u: e.u, y: e.y, power: 0.7 });
      break;
    }
  if (!w.flags.sh_push) return;
  if (G.du < PEARL.roll) G.du = Math.min(PEARL.roll, G.du + 4.6 * dt);
  else if (G.dy > -PEARL.size) {
    const v = Math.min(9, (w.flags.sh_drop ?? 0) + 24 * dt);
    w.flags.sh_drop = v;
    G.dy = Math.max(-PEARL.size, G.dy - v * dt);
    if (G.dy === -PEARL.size)
      w.events.push({ type: 'gear', id: 'knock', shell: 'shells', u: PEARL.hole[0] + 1, y: LOW, power: 1 });
  }
  G.vu = (G.du - before.du) / dt;
  G.vy = (G.dy - before.dy) / dt;
}
/** How far the nearest peepers are open: they look at him while he is set. */
export function peepAt(w: World, k: number) {
  const [u, y] = PEEPERS[k],
    h = w.hero;
  return h.set > 0 && Math.hypot(h.u - u, h.y - y) < 7 ? 1 : 0;
}
export function rules(w: World, dt: number) {
  if (w.hero.shell !== 'shells') return;
  for (const q of WINDS) runSharp(w, q, dt);
  rollPearl(w, dt);
  // the first peeper that opens is heard
  PEEPERS.forEach((_, k) => {
    const key = `sh_peep${k}`,
      was = w.flags[key] ?? 0;
    w.flags[key] = damp(was, peepAt(w, k), 7, dt);
    if (was < 0.3 && w.flags[key] >= 0.3)
      w.events.push({ type: 'gear', id: 'nod', shell: 'shells', u: PEEPERS[k][0], y: PEEPERS[k][1], power: 0.5 });
  });
}
export const level: Stretch = {
  id: 'shells',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
