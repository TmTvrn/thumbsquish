/** Burr Hollow, as the rules see it. Dim and quiet, and somebody is looking.
 * One burr that is busy with the wool that drifts by, and he finds out what it sees; two, with roofs to stand under; a shaft that only a burr can get him out of; two across from each other over a gap, whose threads he gets knotted into a bridge;
 * one he winds up in its own thread, in a coat of wool, once round it; and a long float among the drifting wool, where he is one of many. The littlest of them comes along. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { mindOf } from '../../../rules/mind';
import { burrOf, burrThing, runBurrs, type Burr, type Puffs } from '../../felt/burrs';
import { littleThing, runLittle } from '../../felt/little';
import { country, felt, print, wool, type Gust } from '../../felt/rules';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';

/** The road under the roofs, the bottom of the shaft, and the high road beyond it. */
export const Y0 = -1,
  PIT = -2.4,
  HIGH = 5.5,
  /** The end of it, beyond the last gap. */ FAR = { u: 99, y: 3.6 };
export const GUSTS: Record<'first' | 'last', Gust> = {
  first: { id: 'bu_first', u0: -4, u1: 17, y0: -0.2, y1: 4.4, x: 5, y: 0, period: 5.6, at: 0.8, blow: 2.6 },
  last: { id: 'bu_lastwind', u0: 84.6, u1: 101, y0: 0, y1: 12, x: 6, y: 0, period: 5.4, at: 0, blow: 3 },
};
export const PUFFS: Puffs[] = [
  { id: 'bu_puffa', gust: GUSTS.first, n: 2, y: 1.7 },
  { id: 'bu_puffb', gust: GUSTS.last, n: 5, y: HIGH + 1 },
];
export const BURRS = {
  first: { id: 'bu_burr1', u: 8, y: 4.2, r: 0.62, reach: 6.2, fling: [-4, 4] },
  // over the roofs
  left: { id: 'bu_burr2', u: 24.4, y: 3.8, r: 0.62, reach: 6.6, fling: [-4, 4] },
  right: { id: 'bu_burr3', u: 31.2, y: 3.8, r: 0.62, reach: 6.6, fling: [-4, 4] },
  // it wants him, and that is his way up
  lift: {
    id: 'bu_burr4',
    u: 42,
    y: 9.2,
    r: 0.85,
    reach: 13.5,
    fling: [12, 4.4],
    isKind: true,
    isKeen: true,
    aims: 1,
    minds: (w: World) => w.hero.y < HIGH - 0.6,
  },
  // the two over the gap
  near: { id: 'bu_burr5', u: 53, y: HIGH + 2.2, r: 0.62, reach: 7, fling: [-4, 4], mate: 'bu_burr6' },
  far: {
    id: 'bu_burr6',
    u: 65.4,
    y: HIGH + 2.2,
    r: 0.62,
    reach: 7.4,
    fling: [4, 4],
    mate: 'bu_burr5',
    // (past it he is past it: else it would have him by the wool he picks up further on)
    minds: (w: World) => w.hero.u < 66.4,
  },
  // the one he winds up
  knot: { id: 'bu_burr7', u: 74, y: HIGH + 2.4, r: 0.72, reach: 7.2, fling: [-4.5, 4] },
  last: { id: 'bu_burr8', u: 92, y: HIGH + 5, r: 0.8, reach: 8, fling: [-4, 4] },
} satisfies Record<string, Burr>;
export const ALL: Burr[] = Object.values(BURRS);
/** The stone in the middle of the gap, with a hollow in it for a pinch. The brave get over by it without any bridge, if neither of the two has them. */
export const STONE = { u: 59.2, y: HIGH - 0.5, r: 1.2 };
const TIED = 'bu_tied',
  AWAY = -90;
/** What the last one has knitted across the road, and is itself knitted of. */
export const VEIL = 'bu_veil';
const roof = (n: number, u0: number, u1: number) => ({
  ...wall(`bu_roof${n}`, u0, u1, Y0 + 1.75, Y0 + 2.2),
  end: true,
});
export const shell: Shell = land('burrs', {
  floor: -8,
  ledges: [
    ledge('bu_start', [
      [-10, 0.1],
      [-5, 0],
      [16, 0],
    ]),
    ledge('bu_road', [
      [16, Y0],
      [36, Y0],
    ]),
    // a step on the way back up out of the shaft, and what is on the way up it
    ledge('bu_pit', [
      [29.6, PIT],
      [44, PIT],
    ]),
    // (of threads: it sees him through that)
    ledge(
      'bu_shelf',
      [
        [36.9, 3.4],
        [40.8, 3.4],
      ],
      { look: 'thread' },
    ),
    ledge(
      'bu_high',
      [
        [44, HIGH],
        [55, HIGH],
      ],
      { look: 'ground' },
    ),
    ledge(
      'bu_stone',
      [
        [STONE.u - STONE.r, STONE.y],
        [STONE.u + STONE.r, STONE.y],
      ],
      { look: 'ground' },
    ),
    ledge(
      'bu_tied',
      [
        [55, HIGH],
        [57, HIGH - 0.22],
        [61.4, HIGH - 0.22],
        [63.4, HIGH],
      ],
      { group: TIED, look: 'thread', depth: 0.6 },
    ),
    ledge(
      'bu_bank',
      [
        [63.4, HIGH],
        [86, HIGH],
      ],
      { look: 'ground' },
    ),
    ledge(
      'bu_far',
      [
        [FAR.u, FAR.y],
        [115, FAR.y],
      ],
      { look: 'ground' },
    ),
  ],
  blocks: [
    wall('left', -13, -9.6, -9, 24),
    wall('right', 112.7, 117, -9, 30),
    { ...wall('bu_rock0', -9.6, 16, -9, -0.06), end: true },
    { ...wall('bu_rock1', 16, 29.6, -9, Y0 - 0.06), end: true },
    // over a low hollow that opens into the shaft
    { ...wall('bu_lid', 29.6, 36, PIT + 0.62, Y0 - 0.06), end: true },
    { ...wall('bu_rock2', 29.6, 44, -9, PIT - 0.06), end: true },
    { ...wall('bu_cliff', 44, 55, -9, HIGH - 0.06), end: true },
    { ...wall('bu_pillar', STONE.u - STONE.r, STONE.u + STONE.r, -9, STONE.y - 0.06), end: true },
    { ...wall('bu_rock3', 63.4, 86, -9, HIGH - 0.06), end: true },
    { ...wall('bu_rock4', FAR.u, 113, -9, FAR.y - 0.06), end: true },
    roof(1, 19.2, 22.4),
    roof(2, 25.9, 29.7),
    roof(3, 33.2, 35.6),
    { ...wall(VEIL, 80.6, 81.2, HIGH, HIGH + 11), end: true, look: 'veil' },
  ],
});
export const things: ThingDef[] = [
  check('burrs', -6, 0.02),
  check('burrs', 14.6, 0, '2'),
  check('burrs', 34.4, Y0, '3'),
  print('burrs', 1, 31.4, PIT),
  print('burrs', 2, 38.2, 3.4),
  check('burrs', 47, HIGH, '4'),
  { id: 'bu_dish', kind: 'plate', shell: 'burrs', u: STONE.u, y: STONE.y + 0.05, w: 1.5, need: 1 },
  check('burrs', 65.6, HIGH, '5'),
  wool('bu_wool1', 'burrs', 68.6, HIGH, 2.4),
  felt('bu_felt1', 'burrs', 71, HIGH + 0.45, 1.8),
  felt('bu_felt2', 'burrs', 77.2, HIGH + 0.45, 1.8),
  check('burrs', 82, HIGH, '6'),
  wool('bu_wool2', 'burrs', 84.2, HIGH, 2.4),
  check('burrs', 102, FAR.y, '7'),
  littleThing('burrs', 106, FAR.y),
  ...ALL.map((b) => burrThing('burrs', b)),
];
export const from = { u: -7.2, y: 0.05 },
  out = { u: 112, y: FAR.y };
/** Where he must see more than what is round him: between these, the picture stands here. */
const WIDE: { u0: number; u1: number; above?: number; at: [number, number, number] }[] = [
  { u0: -8, u1: 15.5, at: [3.4, 2.9, 21] },
  { u0: 17, u1: 35, at: [26.6, 2.4, 22] },
  { u0: 36, u1: 44, at: [41.4, 4, 30] },
  { u0: 50, u1: 64, above: 2, at: [58.6, 6.6, 23] },
  { u0: 67.4, u1: 80.5, at: [74, 8.2, 22] },
  { u0: 85, u1: 99, above: 0, at: [92, 6.6, 27] },
];
function look(w: World) {
  const h = w.hero,
    wide = h.shell === 'burrs' && WIDE.find((q) => h.u > q.u0 && h.u < q.u1 && h.y > (q.above ?? -9));
  if (wide) {
    const [u, y, view] = wide.at;
    w.shot = { shell: 'burrs', u: u + 0.25 * (h.u - u), y, view, rate: 2, keep: h.u };
  } else if (w.shot?.shell === 'burrs') w.shot = null;
}
export const isTied = (w: World, b: Burr) => burrOf(w, b).phase === 'tied';
export function rules(w: World, dt: number) {
  country(w, dt, 'burrs', { gusts: Object.values(GUSTS) });
  runBurrs(w, dt, 'burrs', ALL, PUFFS);
  runLittle(w, dt, 'burrs');
  const G = w.groups[TIED];
  G.dy = isTied(w, BURRS.near) && isTied(w, BURRS.far) ? 0 : AWAY;
  G.vy = 0;
  // wound up, it has pulled its own knitting undone
  if (isTied(w, BURRS.knot)) {
    if (!w.flags.bu_open && w.hero.shell === 'burrs')
      w.events.push({ type: 'gear', id: 'snap', shell: 'burrs', u: 81, y: HIGH + 2, power: 0.8 });
    w.flags.bu_open = 1;
    mindOf(w).crumbled[VEIL] = 0.5;
  }
  look(w);
}
export const level: Stretch = {
  id: 'burrs',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
