/** The Salt Flats as the rules see them. One idea: here the ground does not wait for him, and the white does.
 * Crust, first over a hollow that hurts nobody, then over nothing, then upwards; and then down a shaft, where he has to wait for it to break. White that creeps up whoever keeps still, before a step that a stiff one does not get up. Then both, in time with each other.
 * Up a stack of salt, from where he sees far off the one thing that moves as nothing moves; and down again on the first long slide of his life. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { body, crust, flat, lookOnce, runTide, white, type Tide } from '../../salt/white';

/** The top of the shaft, and the hole in its wall. */
export const DEEP = 3.9,
  NOOK = 2;
/** Side by side, one after the other, from u on. */
const row = (id: string, u: number, n: number, wide: number, y: number, gap = 0) =>
  Array.from({ length: n }, (_, i) => crust(`${id}${i}`, u + i * (wide + gap), u + i * (wide + gap) + wide, y));

export const STEP = 2,
  HIGH = 7,
  /** where the slide begins and what it runs along */ SLIDE: [number, number][] = [
    [75, HIGH],
    [77, 6.5],
    [80, 5],
    [84, 2.9],
    [88, 1.75],
    [92, 1.5],
    [97, 1.6],
  ],
  /** in the stretch of crust between the two banks */ TIDE: Tide = {
    id: 'fl_tide',
    away: 4.4,
    comes: 1.3,
    stays: 1.1,
    goes: 1,
  };

export const shell: Shell = land('flats', {
  floor: -5.5,
  ledges: [
    flat('fl_shore', -10, 4, 0),
    // the first crust: under it a hollow no deeper than a hop
    crust('fl_first', 4, 6.4, 0),
    flat('fl_hollow', 3.9, 6.5, -0.8),
    flat('fl_stone1', 6.4, 9, 0),
    crust('fl_a0', 9, 10.9, 0),
    crust('fl_a1', 11.6, 13.5, 0.3),
    flat('fl_stone2', 14.1, 16.6, 0),
    // up, with nothing under it
    crust('fl_b0', 17.3, 19.1, 0.9),
    crust('fl_b1', 19.9, 21.7, 1.8),
    crust('fl_b2', 22.5, 24.3, 2.7),
    flat('fl_tower', 25, 27.25, DEEP),
    // and down again: here he has to let it break. Whoever looks about him on the way finds a hole in the wall
    crust('fl_s0', 27.2, 30.2, DEEP),
    crust('fl_s1', 27.2, 30.2, NOOK),
    flat('fl_nook', 24.9, 27.25, NOOK),
    flat('fl_stone3', 27.1, 40.1, 0),
    // out of reach of any jump but one
    flat('fl_shelf', 32.4, 35, 2.75),
    flat('fl_step', 40, 46, STEP),
    // the tide goes in and out over these; a stone in the middle to get one's breath
    ...row('fl_c', 46.4, 3, 1.8, STEP, 0.3),
    flat('fl_stone4', 52.9, 55.1, STEP),
    ...row('fl_d', 55.4, 3, 1.8, STEP, 0.3),
    flat('fl_bank', 61.9, 76, 1),
    // the stack: crust, stone, crust, stone
    crust('fl_e0', 63.6, 65.8, 2.2),
    flat('fl_e1', 66.6, 68.8, 3.4),
    crust('fl_e2', 63.8, 66, 4.6),
    flat('fl_e3', 66.8, 68.8, 5.8),
    flat('fl_look', 69.4, 75.05, HIGH),
    ledge('fl_slide', SLIDE, { clay: 'glazed' }),
    // the end of it hangs in the air a little, and he flies
    flat('fl_far', 98.5, 114, 0),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 18),
    wall('right', 113.4, 117, -4, 18),
    // whoever has fallen into the hollow, or onto the shelf, is stopped by these and hops out
    body('fl_shorebody', -10, 4, -5, 0),
    body('fl_lip', 6.5, 9, -5, 0),
    body('fl_towerfoot', 25, 27.2, -5, NOOK),
    { ...wall('fl_towerback', 24.6, 25, NOOK - 0.04, DEEP - 0.04), end: true },
    body('fl_towertop', 25, 27.2, DEEP - 0.36, DEEP),
    { ...wall('fl_shaft', 30.2, 31.2, 1.6, DEEP + 2.6), end: true },
    body('fl_stonebody', 27.2, 40, -5, 0),
    body('fl_stepbody', 40, 46, -5, STEP),
    body('fl_bankbody', 61.9, 70.2, -5, 1),
    { ...body('fl_stack', 70.2, 75, 0.9, HIGH), end: true },
    // a heap of old crust in his way: one as hard as he now is goes through it
    { ...body('fl_heap', 104.6, 105.5, 0, 0.8), clay: 'dry', brittle: true, look: 'own' },
  ],
});
export const things: ThingDef[] = [
  check('flats', -6),
  check('flats', 15.3, 0, '2'),
  check('flats', 32, 0, '3'),
  check('flats', 43.6, STEP, '4'),
  check('flats', 62.8, 1, '5'),
  check('flats', 71, HIGH, '6'),
  check('flats', 109, 0, '7'),
  white('fl_white', 'flats', 32.6, 39, 0),
  white('fl_tide', 'flats', 46.5, 61.5, STEP, 2),
  white('fl_top', 'flats', 71.9, 78.6, 5.5, 3, HIGH + 0.7 - 5.5),
  { id: 'print-flats1', kind: 'print', shell: 'flats', u: 25.9, y: NOOK },
  { id: 'print-flats2', kind: 'print', shell: 'flats', u: 33.4, y: 2.75 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 111.8, y: 0.02 };
/** From the stack: far out over the white, where something goes by. */
export const VIEW = { u: 79, y: 8, view: 30, secs: 3.2 };

export function rules(w: World, dt: number) {
  if (w.hero.shell !== 'flats') return;
  runTide(w, TIDE, dt);
  if (lookOnce(w, dt, 'fl_seen', 'flats', w.hero.on === 'fl_look', VIEW) && (w.flags.fl_seen ?? 0) <= dt)
    w.events.push({ type: 'gear', id: 'hum', shell: 'flats', u: 84, y: 8, power: 0.6 });
}
export const level: Stretch = {
  id: 'flats',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
