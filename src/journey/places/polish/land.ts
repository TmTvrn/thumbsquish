/** The Last Soft Thing: what it is made of, for the rules. A shelf he comes in on; the floor of three plates of shell over a hollow; the one with the eye at the end of it; and the way home, up into the morning. */
import type { Shell, ThingDef } from '../../../core/level';
import { check, land, ledge, wall } from '../../level/stretch';
import { body, flat, skin, white } from '../../salt/white';

/** The shelf he comes in on. It never comes here but to put him down. */
export const SHELF = 2.6,
  /** the hollow under the floor */ PIT = -1.2,
  /** the three plates */ PLATES: [number, number][] = [
    [0, 8.6],
    [8.6, 17.2],
    [17.2, 26],
  ],
  /** the one with the eye: its middle, while it is stuck */ STUCK = 30.2,
  /** the last terrace, and the cup on it */ HOME = 3.4,
  CUP = { u: 76, y: HOME + 0.03, r: 0.95, rim: HOME + 0.3 },
  /** where the big one lies down beside it */ REST = 70;
const WAY: [number, number][] = [
  [43.9, 0],
  [50, 1.6],
  [58, 1.9],
  [66, HOME],
  [92, HOME],
];
/** The ground of the way, for whoever runs along behind it. */
export function groundOf(u: number) {
  if (u <= WAY[0][0]) return 0;
  for (let i = 1; i < WAY.length; i++)
    if (u <= WAY[i][0]) {
      const [a, b] = [WAY[i - 1], WAY[i]];
      return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
    }
  return HOME;
}
export const shell: Shell = land('polish', {
  floor: -5,
  ledges: [
    flat('po_in', -10, 0, SHELF),
    flat('po_pit', -4.1, 26.1, PIT),
    ...PLATES.map(([a, b], k) => skin(`po_plate${k}`, a, b, 0)),
    flat('po_bank', 26, 44, 0),
    ledge('po_way', WAY),
    // one gets up there only from somebody's back
    flat('po_high', 54, 60, 6.3),
  ],
  blocks: [
    wall('left', -13, -9.6, -5, 14),
    wall('right', 90.4, 94, -5, 16),
    { ...body('po_inbody', -9.6, -4, -5, SHELF), end: true },
    { ...body('po_inroof', -4, 0, 0.5, SHELF), end: true },
    { ...body('po_bankbody', 26, 44, -5, 0), end: true },
    { ...wall('po_beast', STUCK - 2, STUCK + 1.6, 0, 12), group: 'po_beast', end: true, look: 'none' },
    wall('po_rim0', CUP.u - 1.4, CUP.u - 1.05, HOME - 1, HOME + 0.42),
    wall('po_rim1', CUP.u + 1.05, CUP.u + 1.4, HOME - 1, HOME + 0.42),
  ],
});
export const things: ThingDef[] = [
  check('polish', -5, SHELF),
  check('polish', 36, 0, '2'),
  check('polish', 67.4, HOME, '3'),
  ...PLATES.map(([a, b], k) => white(`po_white${k}`, 'polish', (a + b) / 2 - 1.9, (a + b) / 2 + 1.9, 0, 1.25)),
  // throws are bent towards it; only while it wants clay is it there
  { id: 'po_want', kind: 'plate', shell: 'polish', u: STUCK - 1.8, y: -90, w: 2, need: 13, model: 'none' },
  { id: 'print-polish1', kind: 'print', shell: 'polish', u: -3.1, y: PIT },
  { id: 'print-polish2', kind: 'print', shell: 'polish', u: 57, y: 6.3 },
];
export const from = { u: -7.2, y: SHELF + 0.02 },
  out = { u: 88, y: HOME + 0.02 };
