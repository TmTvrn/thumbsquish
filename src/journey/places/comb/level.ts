/**
 * The Comb: everything he has learnt, and the slow one once more.
 *   1 off a ridge, through a leaf that hangs in his flight, onto the shells it has opened. (Or he rings it first, by hand)
 *   2 up a bank on a drop that has set, through a fall that rests
 *   3 the hollow under the comb: the slow one, three rounds (boss.ts)
 *   4 it snores, and what shut the comb flies up. Up the cells to the cup, and out through the last hole
 */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { onward, settle } from '../../level/cup';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { leaf, runLeaves } from '../../wax/leaf';
import { drop, fall, runWax, setLedge, type Drop, type Fall } from '../../wax/run';
import { lip, runShells, type ShellDef } from '../../wax/shells';
import { backs, slowOf } from '../../wax/slow';
import { bossThings, DEN, GREAT, HALL, isTucked, roundOf, runBoss, SHELLS as HIGH } from './boss';

export const RUNWAY = 9.4,
  SOFT = -1.1,
  BANK = { u0: 20, u1: 29, y: 3.4 },
  RIM = { u0: 29, u1: HALL.u0, y: 5.7 },
  CUP = { u: 83, y: 5.6 },
  LID = { u0: 72, u1: 73.2, up: 12 };
const back = { u: 6.6, y: 0 };
export const SHELLS: ShellDef[] = [
  { id: 'combs1', u: 13, y: 1.5, half: 1.75, leaves: ['combleaf'], spits: back },
  { id: 'combs2', u: 17.1, y: 2.4, half: 1.7, leaves: ['combleaf'], spits: back },
];
export const DROPS: Drop[] = [{ id: 'combdrop', u: 26.9, y: 11.5, to: BANK.y, period: 5, cold: 'combstep' }];
export const FALLS: Fall[] = [{ id: 'combf', u: 28.4, top: 14, low: BANK.y, w: 0.8, on: 1.5, off: 3.6 }];
const bank = (id: string, u0: number, u1: number, y0: number, y1: number) => ({
  ...wall(id, u0, u1, y0, y1),
  end: true,
});
const flat = (id: string, u0: number, u1: number, y: number) => ledge(id, [[u0, y], [u1, y]]); // prettier-ignore

export const shell: Shell = land('comb', {
  floor: -5,
  ledges: [
    ledge('combfloor', [
      [-10, 0],
      [RUNWAY, 0],
    ]),
    flat('combsoft', RUNWAY, BANK.u0, SOFT),
    flat('combshelf', 22.3, 25.2, 5.75),
    flat('combnook', 69.2, LID.u0, 5.3),
    flat('combcell1', 74, 76, 3.2),
    flat('combcell2', 76.4, 78.4, 4.4),
    ...DROPS.map(setLedge),
    ...[...SHELLS, ...HIGH].map(lip),
    ...backs(DEN.id),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 24),
    // soft wax lies in the first gap: whoever falls short climbs out and has another go
    bank('combedge', -9.6, RUNWAY, -6, -0.01),
    bank('combsoftb', RUNWAY, BANK.u0, -6, SOFT),
    bank('combbank', BANK.u0, BANK.u1, -6, BANK.y),
    bank('combrim', RIM.u0, RIM.u1, -6, RIM.y),
    bank('combhall', HALL.u0, 78.8, -6, HALL.y),
    { ...bank('comblid', LID.u0, LID.u1, HALL.y, 16), group: 'comblid' },
    bank('combtop', 78.8, 94, -6, CUP.y),
    wall('right', 91, 95, CUP.y - 1, 30),
  ],
  bands: [
    { id: 'combw1', u0: 0, u1: RUNWAY, y0: 0, y1: 3 },
    { id: 'combw2', u0: 36, u1: 70, y0: HALL.y, y1: HALL.y + 3.5 },
  ],
});
export const things: ThingDef[] = [
  check('comb', -3.4),
  check('comb', 21.4, BANK.y, '2'),
  check('comb', 32, RIM.y, '3'),
  check('comb', 36.4, HALL.y, '4'),
  check('comb', 75, 3.2, '5'),
  leaf('comb', 'combleaf', 10.6, 2.1, 57, undefined, 1.9),
  ...bossThings,
  ...DROPS.map((d) => drop('comb', d)),
  ...FALLS.map((f) => fall('comb', f)),
  // they sing as he goes up past them
  ...([[75, 5.6, 67], [77.4, 6.8, 71], [79.6, 8, 74], [86.6, 8, 79]] as const).map(([u, y, n], k) => leaf('comb', `combsong${k}`, u, y, n)), // prettier-ignore
  { id: 'print-comb1', kind: 'print', shell: 'comb', u: 23.4, y: 5.75 },
  { id: 'print-comb2', kind: 'print', shell: 'comb', u: 70.8, y: 5.3 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 89.2, y: CUP.y };

/** What shuts the comb: its snoring blows it open. */
function lid(w: World, dt: number) {
  const G = w.groups.comblid,
    opens = isTucked(w) && w.t - (w.flags.combSince ?? 0) > 2.4;
  if (!G) return;
  if (opens && !w.flags.combOpen) {
    w.flags.combOpen = w.t;
    w.events.push({ type: 'gear', id: 'snap', shell: 'comb', u: LID.u0, y: 4, power: 1 });
  }
  const dy = Math.min(LID.up, G.dy + (opens ? 9 * dt : 0));
  G.vy = (dy - G.dy) / dt;
  G.dy = dy;
}
/** In the hollow both of them are in the picture, and the leaf. */
function look(w: World) {
  const h = w.hero,
    b = slowOf(w, DEN.id),
    isIn = h.shell === 'comb' && h.u > RIM.u0 + 1 && h.u < LID.u1 && !(isTucked(w) && h.u > 62);
  w.company = isIn && !isTucked(w) ? b.u : null;
  if (isTucked(w) && isIn && w.t - (w.flags.combOpen ?? w.t) > 1.6) w.shot = null;
  else if (isIn) {
    const opened = isTucked(w) && w.t - (w.flags.combSince ?? 0) > 1.7,
      high = roundOf(w) === 2 ? 1 : 0;
    w.shot = opened
      ? { shell: 'comb', u: 70, y: 5.5, view: 25, keep: h.u, rate: 3 }
      : { shell: 'comb', u: h.u * 0.4 + HALL.at * 0.6, y: 6.1 + 0.7 * high, view: 30 + high, keep: h.u, rate: 3 };
  } else if (w.shot?.shell === 'comb') w.shot = null;
}
export function rules(w: World, dt: number) {
  if (w.hero.shell !== 'comb') return;
  // (the leaves first: the great one hangs from its group)
  runLeaves(w, 'comb', dt);
  runShells(w, 'comb', SHELLS, dt);
  // (the four in the hollow stay up in the dark until the leaf is out of reach without them)
  if (roundOf(w) >= 2) runShells(w, 'comb', HIGH, dt);
  else for (const s of HIGH) if (w.groups[s.id]) w.groups[s.id].dy = -70;
  runWax(w, 'comb', FALLS, DROPS);
  runBoss(w, dt);
  lid(w, dt);
  look(w);
  settle(w, dt, { shell: 'comb', u: CUP.u, y: CUP.y + 0.1, r: 0.95, rim: CUP.y + 0.3 });
  onward(w, { shell: 'comb', ...out });
}
export { GREAT, HALL };
export const level: Stretch = {
  id: 'comb',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  rules,
};
