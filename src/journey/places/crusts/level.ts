/** The Domes as the rules see them: the long one, up and down through three of them, and everything he knows with it. Rests between, and in each somebody small whom the white has caught.
 * The first: up over crust while the white rises like water, up a wall of the last soft clay there is, and out through the hole in the roof. The second: down its chimney, through one floor of shell after the other; and a slab that goes up when seven pinches of him lie elsewhere. Over crust between two winds. Down the outside of the third, into it, and out again on soft clay. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { body, crust, flat, lookOnce, runSharp, skin, thingOf, tideAt, tideLong, white, type Sharp, type Tide } from '../../salt/white'; // prettier-ignore

/** The roofs, and the terrace under the hole in the first. */
export const ROOF = 12.4,
  TERRACE = 9.7,
  /** the soft clay in the first dome begins here */ SOFT = 4.7,
  /** the way out of the second dome */ GATE = 4.2,
  NEED = 7,
  /** under the lid of the third: no deeper than up again in two turns, for he has done that once today */ CELLAR =
    -3.2;
/** It rises from the floor of the first dome, and sinks again. */
export const FLOOD: Tide = { id: 'cr_flood', away: 5.4, comes: 2.6, stays: 1.4, goes: 1.8 },
  FLOOD_HIGH = 4.4;
export const WINDS: Sharp[] = [
  { id: 'cr_wind1', shell: 'crusts', u0: 64.3, u1: 65.7, y0: GATE - 0.3, y1: GATE + 3.4, blows: 1.5, rests: 2.6, dir: [0.1, 1] }, // prettier-ignore
  { id: 'cr_wind2', shell: 'crusts', u0: 70.3, u1: 71.7, y0: GATE - 0.3, y1: GATE + 3.4, blows: 1.5, rests: 2.6, from: 1.4, dir: [-0.1, -1] }, // prettier-ignore
  { id: 'cr_wind3', shell: 'crusts', u0: 90, u1: 91.6, y0: 0, y1: 3.6, dir: [0.2, 1] },
];
/** The floors of shell in the chimney. */
export const FLOORS = [10.8, 8.4, 5.3, 3];
/** Small ones the white has caught. Whoever bursts beside one takes its shell along. */
export const CAUGHT: [u: number, y: number][] = [
  [3.4, 0],
  [25, ROOF],
  [59.5, GATE],
  [76.6, GATE],
];
/** So near he has to be. */
const NEAR = 2.9;

export const shell: Shell = land('crusts', {
  floor: -9,
  ledges: [
    flat('cr_in', -10, 27.1, 0),
    // up between the breaths of the white
    crust('cr_a0', 8, 10.4, 1.25),
    flat('cr_a1', 11.2, 13.4, 2.45),
    flat('cr_a2', 7.6, 10.6, 3.6),
    // under the soft wall, so that a slip costs a breath and not the whole way up: first firm, then only crust
    flat('cr_a3', 10.8, 18, SOFT),
    crust('cr_net0', 18, 21.2, SOFT),
    crust('cr_net1', 21.2, 24.4, SOFT),
    flat('cr_nook', 24.4, 27.1, 9.3),
    flat('cr_terrace', 8, 14.6, TERRACE),
    flat('cr_roof1', 9.6, 33.1, ROOF),
    ledge('cr_roof2', [
      [33, ROOF],
      [34.6, ROOF - 0.35],
      [35.6, ROOF - 0.5],
    ]),
    // the chimney
    ...FLOORS.map((y, k) => skin(`cr_floor${k}`, 35.5, 40.1, y)),
    flat('cr_alcove', 31.9, 35.6, 5.7),
    flat('cr_hall', 35.5, 57.1, 0),
    flat('cr_slab', 52.6, 55.6, 0, { group: 'cr_slab' }),
    flat('cr_gate', 55.8, 62.1, GATE),
    // over crust, between two winds
    ...[62.2, 64, 65.8].map((u, k) => crust(`cr_b${k}`, u, u + 1.7, GATE)),
    flat('cr_stone', 67.7, 69.5, GATE),
    ...[69.6, 71.4].map((u, k) => crust(`cr_c${k}`, u, u + 1.7, GATE)),
    flat('cr_rest', 73.3, 80.6, GATE),
    ledge(
      'cr_slide',
      [
        [80.5, GATE],
        [82.5, GATE - 0.6],
        [87, 1.2],
        [91.5, 0.15],
        [95, 0.1],
        [97, 0.55],
        [98, 1.15],
      ],
      { clay: 'glazed' },
    ),
    skin('cr_lid', 100.4, 111.1, -1),
    flat('cr_deep', 99, 111.1, CELLAR),
    flat('cr_out', 111, 121, 2.2),
  ],
  blocks: [
    wall('left', -13, -9.6, -5, 20),
    wall('right', 119.4, 123, -8, 16),
    body('cr_foot', -9.6, 27, -5, 0),
    // where the soft wall ends he bumps into something, and turns
    body('cr_nookin', 24.5, 27, SOFT, 9.3),
    // the left side of the chimney, open where the alcove is
    { ...body('cr_wall1', 27, 35.5, 8.4, ROOF), end: true },
    { ...wall('cr_wall2', 27, 31.9, 0, 8.4), end: true },
    { ...body('cr_wall3', 31.9, 35.5, 0, 5.7), end: true },
    body('cr_foot2', 35.5, 57, -5, 0),
    { ...wall('cr_chim', 40.1, 45, 3, ROOF + 1.6), end: true },
    { ...body('cr_gatein', 57, 62, -5, GATE), end: true },
    { ...wall('cr_side', 97.4, 99, -8, -0.2), end: true },
    { ...body('cr_outin', 111, 119.4, -8, 2.2), end: true },
  ],
  bands: [
    { id: 'cr_soft', u0: 15.2, u1: 24.4, y0: SOFT, y1: 9.6 },
    { id: 'cr_soft2', u0: 99.6, u1: 110.8, y0: CELLAR, y1: 1.9 },
  ],
});
export const things: ThingDef[] = [
  check('crusts', -6),
  check('crusts', 12.4, SOFT, '2'),
  check('crusts', 11, TERRACE, '3'),
  check('crusts', 28, ROOF, '4'),
  check('crusts', 47.5, 0, '5'),
  check('crusts', 60, GATE, '6'),
  check('crusts', 75, GATE, '7'),
  check('crusts', 109, CELLAR, '8'),
  check('crusts', 114, 2.2, '9'),
  white('cr_first', 'crusts', 2.2, 5.2, 0, 1.3),
  white('cr_flood', 'crusts', 6.6, 26.8, 0, 1.1, FLOOD_HIGH),
  white('cr_up', 'crusts', 8.2, 10, TERRACE, 1.6),
  white('cr_small', 'crusts', 23.8, 26.6, ROOF, 1.3),
  white('cr_edge', 'crusts', 31, 35.6, ROOF - 0.5, 3, 1.2),
  // whoever has gone soft between two floors sets again: up with jump, or on through with down
  white('cr_mist', 'crusts', 35.6, 40, 3, 0.8, 9),
  white('cr_alcovewhite', 'crusts', 34.6, 35.6, 5.7, 1.4),
  white('cr_dishwhite', 'crusts', 47.6, 49.6, 0, 1, 0.8),
  white('cr_gatewhite', 'crusts', 58.4, 60.8, GATE, 1.1),
  white('cr_restwhite', 'crusts', 75.6, 77.8, GATE, 1.1),
  white('cr_top', 'crusts', 78.4, 84, GATE - 1, 4.4, 1.7),
  // who comes to the wind soft is thrown back into this, and tries again hard
  white('cr_again', 'crusts', 85, 88.6, 0.8, 2.4, 1.6),
  { id: 'cr_dish', kind: 'plate', shell: 'crusts', u: 48.8, y: 0.02, w: 3, need: NEED, flag: 'cr_weight' },
  { id: 'cr_lift', kind: 'mover', shell: 'crusts', u: 54, y: 0, group: 'cr_slab', dy: GATE, flag: 'cr_weight', period: 2.6 }, // prettier-ignore
  { id: 'print-crusts1', kind: 'print', shell: 'crusts', u: 25.9, y: 9.3 },
  { id: 'print-crusts2', kind: 'print', shell: 'crusts', u: 32.8, y: 5.7 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 117.6, y: 2.22 };
/** Out on the roof: how far it still is, dome after dome. */
export const VIEW = { u: 46, y: 7, view: 42, secs: 2.8 };

export function rules(w: World, dt: number) {
  const h = w.hero;
  if (h.shell !== 'crusts') return;
  // the flood: its top goes up and down, not its edges
  const flood = thingOf(w, 'cr_flood')!,
    k = tideAt(FLOOD, w.t),
    p = w.t % tideLong(FLOOD);
  flood.on = k;
  flood.data.y1 = FLOOD_HIGH * k;
  flood.data.power = k > 0.04 ? (flood.def.s ?? 1) : 0;
  if (h.u < 27 && p >= FLOOD.away - 0.7 && p - dt < FLOOD.away - 0.7)
    w.events.push({ type: 'gear', id: 'hiss', shell: 'crusts', u: 16, y: 0, power: 0.7 });
  for (const q of WINDS) if (Math.abs(h.u - q.u0) < 16) runSharp(w, q, dt);
  // the slab says when it sets off, and when it is up
  const G = w.groups.cr_slab,
    up = G.dy > GATE - 0.05 ? 1 : 0;
  if (up !== (w.flags.cr_up ?? 0)) {
    w.flags.cr_up = up;
    if (up) w.events.push({ type: 'gear', id: 'knock', shell: 'crusts', u: 54, y: GATE, power: 0.8 });
  }
  for (const e of w.events)
    if (e.type === 'burst')
      CAUGHT.forEach(([u, y], n) => {
        if (w.flags[`cr_free${n}`] || Math.abs(e.u - u) > NEAR || Math.abs(e.y - y) > NEAR) return;
        w.flags[`cr_free${n}`] = w.t;
      });
  CAUGHT.forEach(([u, y], n) => {
    const since = w.t - (w.flags[`cr_free${n}`] || Infinity);
    if (since >= 0 && since < dt * 1.5) w.events.push({ type: 'friend', id: 'small', shell: 'crusts', u, y });
  });
  lookOnce(w, dt, 'cr_seen', 'crusts', h.on === 'cr_roof1' && h.u > 13, VIEW);
}
export const level: Stretch = {
  id: 'crusts',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
