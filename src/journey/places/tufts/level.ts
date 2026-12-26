/** Tuft Hills, as the rules see them. Loose wool sticks to him: a ball of fluff floats.
 * Down a long step, softly; over a gap too wide for clay; over a net that only fluff can walk on; through a net, by pressing it all off; nets under falling dew; up over deep felt; and one long glide out over the whole country.
 * Whoever falls lands in the lower road, which always leads back to wool or on. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { country, felt, isRound, net, print, wool, type Dew } from '../../felt/rules';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';

/** The second valley, and the road under it. */
export const VALLEY = -0.6,
  UNDER = -4.2,
  LOW = -7.6,
  /** The top he glides off, where the far side is, and the pillar only a light one gets to. */ TOP = { u: 84, y: 7.4 },
  FAR = { u: 105, y: -1.6 },
  PILLAR = { u: 100, y: 4.8 };
export const shell: Shell = land('tufts', {
  floor: -12.6,
  ledges: [
    ledge(
      'tu_hill',
      [
        [-10, 0.1],
        [-5, 0],
        [-1, 0.2],
        [3, 1.1],
        [5, 1.5],
        [6.5, 1.5],
      ],
      { look: 'ground' },
    ),
    ledge(
      'tu_valley',
      [
        [6.5, VALLEY],
        [13, VALLEY - 0.1],
        [18, VALLEY],
      ],
      { look: 'ground' },
    ),
    // the first gap: soft ground below, and steps back up to the wool
    ledge(
      'tu_pit1',
      [
        [18, -3.2],
        [22.5, -3.2],
      ],
      { look: 'ground' },
    ),
    ledge('tu_step1', [
      [18, -1.9],
      [19.3, -1.9],
    ]),
    ledge(
      'tu_bank2',
      [
        [22.5, VALLEY],
        [27, VALLEY],
      ],
      { look: 'ground' },
    ),
    // the first net, over a pit like that one
    net('tufts', 'tu_net1', [27, VALLEY], [33, VALLEY]),
    ledge(
      'tu_pit2',
      [
        [27, -3.2],
        [33, -3.2],
      ],
      { look: 'ground' },
    ),
    ledge('tu_step2', [
      [27, -1.9],
      [28.3, -1.9],
    ]),
    ledge('tu_bank3', [
      [33, VALLEY],
      [36.2, VALLEY],
    ]),
    // the second one ends at a wall: the way goes on below it
    net('tufts', 'tu_net2', [36.2, VALLEY], [44, VALLEY]),
    ledge('tu_under', [
      [33.9, UNDER],
      [48, UNDER],
      [52.5, UNDER],
    ]),
    ledge('tu_back2', [
      [36.4, -2.4],
      [37.6, -2.4],
    ]),
    // nets one above the other under the dew, and the low road
    net('tufts', 'tu_net3', [52.5, UNDER + 0.1], [57, UNDER + 0.4]),
    net('tufts', 'tu_net4', [58.4, UNDER + 1], [63.4, UNDER + 1.4]),
    net('tufts', 'tu_net5', [64.8, UNDER + 2.1], [69.4, UNDER + 2.4]),
    // whoever falls need not go back: wool, a cushion, and nets on up at this end too
    net('tufts', 'tu_net6', [66.8, LOW + 3.1], [69.4, LOW + 3.1]),
    net('tufts', 'tu_net7', [63.4, LOW + 4.4], [66, LOW + 4.4]),
    ledge('tu_low', [
      [52.5, LOW],
      [60, LOW],
      [69.4, LOW],
    ]),
    ledge('tu_low1', [
      [52.5, LOW + 1.2],
      [55, LOW + 1.2],
    ]),
    ledge('tu_low2', [
      [52.5, LOW + 2.35],
      [53.8, LOW + 2.35],
    ]),
    // up over deep felt
    ledge(
      'tu_bank4',
      [
        [69.4, -1.7],
        [79, -1.7],
      ],
      { look: 'ground' },
    ),
    ledge('tu_up1', [
      [77.2, 1],
      [83.6, 1],
    ]),
    ledge('tu_up2', [
      [69.8, 3.8],
      [79, 3.8],
    ]),
    ledge('tu_up2b', [
      [66.6, 5.3],
      [69.2, 5.3],
    ]),
    ledge('tu_top', [
      [75.4, 6.5],
      [79.5, TOP.y],
      [TOP.u, TOP.y],
    ]),
    // the bowl under the long glide: a slow road through it, up the steps at its end
    ledge('tu_bowl', [
      [84, -5.2],
      [94, -5.6],
      [105, -5.2],
    ]),
    ledge('tu_out1', [
      [102.6, -4.1],
      [105, -4.1],
    ]),
    ledge('tu_out2', [
      [103.7, -2.9],
      [105, -2.9],
    ]),
    ledge('tu_pillar', [
      [PILLAR.u - 1.2, PILLAR.y],
      [PILLAR.u + 1.2, PILLAR.y],
    ]),
    ledge(
      'tu_far',
      [
        [FAR.u, FAR.y],
        [122, FAR.y],
      ],
      { look: 'ground' },
    ),
  ],
  blocks: [
    wall('left', -13, -9.6, -8, 20),
    wall('right', 120.3, 124.6, -14, 26),
    { ...wall('tu_rock0', -9.6, 6.5, -14, -0.7), end: true },
    { ...wall('tu_rock1', 6.5, 18, -14, VALLEY - 0.15), end: true },
    { ...wall('tu_rock2', 22.5, 27, -14, VALLEY - 0.06), end: true },
    { ...wall('tu_rib', 33, 33.9, -14, VALLEY - 0.06), end: true },
    { ...wall('tu_knoll', 44, 48, UNDER + 1.75, 7.4), end: true },
    { ...wall('tu_rock5', 47, 52.5, -14, UNDER - 0.06), end: true },
    { ...wall('tu_rock6', 69.4, 84, -14, -1.76), end: true },
    // (whoever steers too far left up there does not go all the way down again)
    { ...wall('tu_rim', 69.2, 69.8, 3.3, 5.24), end: true },
    { ...wall('tu_face', 83.5, 84, -1.7, TOP.y - 0.06), end: true },
    { ...wall('tu_rock7', 105, 122, -14, FAR.y - 0.06), end: true },
  ],
});
export const DEWS: Dew[] = [
  { id: 'tu_dew1', u: 54.3, y: 0.8, to: UNDER + 0.3, period: 3.4, at: 0 },
  { id: 'tu_dew2', u: 60.9, y: 1.6, to: UNDER + 1.3, period: 3.4, at: 1.1 },
  { id: 'tu_dew3', u: 67.2, y: 2.6, to: UNDER + 2.2, period: 3, at: 0.4 },
];
export const things: ThingDef[] = [
  check('tufts', -6, 0.02),
  wool('tu_wool1', 'tufts', 1.4, 0.7, 3.6),
  check('tufts', 10, VALLEY, '2'),
  wool('tu_wool2', 'tufts', 14, VALLEY - 0.1, 3),
  wool('tu_wool3', 'tufts', 24.9, VALLEY, 2.4),
  check('tufts', 34.6, VALLEY, '3'),
  wool('tu_wool3b', 'tufts', 30.8, -3.2, 2.4), // whoever fell before he understood
  print('tufts', 1, 34.9, UNDER),
  check('tufts', 49, UNDER, '4'),
  wool('tu_wool4', 'tufts', 50.8, UNDER, 2.4),
  wool('tu_wool4b', 'tufts', 61.4, LOW, 2.6),
  felt('tu_felt0', 'tufts', 65.4, LOW + 0.45, 2),
  check('tufts', 70.6, -1.7, '5'),
  felt('tu_felt1', 'tufts', 75.6, -1.2, 2.4),
  felt('tu_felt2', 'tufts', 81.6, 1.5, 2.4),
  felt('tu_felt3', 'tufts', 72.4, 4.3, 2.4),
  check('tufts', 78.6, 7.12, '6'),
  wool('tu_wool5', 'tufts', 81.2, TOP.y, 3),
  print('tufts', 2, PILLAR.u, PILLAR.y),
  check('tufts', 107, FAR.y, '7'),
];
export const from = { u: -7.2, y: 0.05 },
  out = { u: 119.6, y: FAR.y };
/** Out over the country: the picture opens as long as he floats there. */
function open(w: World) {
  const h = w.hero,
    floats = h.shell === 'tufts' && h.u > TOP.u + 0.5 && h.u < FAR.u && !h.on && h.y > -3.1 && isRound(w);
  if (floats) w.shot = { shell: 'tufts', u: h.u + 4, y: h.y - 1.6, view: 31, rate: 1.6, keep: h.u };
  else if (w.shot?.shell === 'tufts') w.shot = null;
}
export function rules(w: World, dt: number) {
  country(w, dt, 'tufts', { dews: DEWS });
  open(w);
}
export const level: Stretch = {
  id: 'tufts',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
