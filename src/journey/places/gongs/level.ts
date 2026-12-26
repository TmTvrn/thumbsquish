/**
 * The Copper Grove: leaves that ring when clay hits them, and shells that gape for as long as they ring.
 *   1 one leaf, one shell, on safe ground: throw, and there is a step
 *   2 a chasm with three shells over it: one pinch does not ring long enough, several do. Under them a low road for whoever fell short, with a leaf and a shell of its own, and a hollow
 *   3 a leaf that hangs down in a cleft, on one rope with a dish: clay in the dish brings it up, and what is left of him makes it ring. Then up the shells before they shut
 *   4 two leaves that have to ring together: one he throws at, the other he flies into off a ridge. That wakes the great one, for good
 *   5 whoever a shell shuts on is chewed and spat out. The great one spits highest, and that is the way on
 */
import { weightAt } from '../../../rules';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { leaf, rings, runLeaves } from '../../wax/leaf';
import { lip, openOf, runShells, type ShellDef } from '../../wax/shells';

/** The banks: from where to where, and how high. */
export const B1 = { u0: 8, u1: 17, y: 2.5 },
  B2 = { u0: 30.2, u1: 44.6, y: 3.2 },
  B3 = { u0: 49.4, u1: 66.4, y: 8 },
  B4 = { u0: 69.8, u1: 80, y: 8 },
  LAST = { u0: 80, u1: 94, y: 15.6 },
  /** The low road, under the shells and the far bank: whoever falls short goes on there, more slowly. */ NOOK = {
    u0: 17,
    u1: 35.4,
    y: 0.6,
  },
  /** Under the shells by the high bank: soft, and one jump from where he began. */ SOFT = 2.1,
  /** The dish and the leaf on its rope: so many pinches bring it all the way up. */ DISH: [number, number] = [
    35.4, 37.8,
  ],
  DISH_Y = B2.y + 1.75,
  NEED = 4,
  LIFTS = 4,
  SINKS = 0.4,
  ROPE_LEAF = { u: 41.6, y: 1.1 };
const back1 = { u: 15.6, y: B1.y },
  back2 = { u: 43.2, y: B2.y };
export const SHELLS: ShellDef[] = [
  { id: 'gongs1', u: 6.7, y: 1.25, half: 1, leaves: ['gongsa'], spits: { u: 2, y: 0 } },
  { id: 'gongs2a', u: 19.7, y: 2.9, half: 1.05, leaves: ['gongsb'], spits: back1 },
  { id: 'gongs2b', u: 23.3, y: 3.5, half: 1.05, leaves: ['gongsb'], spits: back1 },
  { id: 'gongs2c', u: 26.9, y: 3.1, half: 1.05, leaves: ['gongsb'], spits: back1 },
  { id: 'gongsn', u: 28, y: 1.9, half: 1.1, leaves: ['gongsd'], spits: { u: 31, y: NOOK.y } },
  { id: 'gongs3a', u: 46, y: 4.4, half: 1.2, leaves: ['gongsc'], spits: back2 },
  { id: 'gongs3b', u: 47.9, y: 5.7, half: 1.2, leaves: ['gongsc'], spits: back2 },
  { id: 'gongs3c', u: 46.5, y: 7, half: 1.15, leaves: ['gongsc'], spits: back2 },
  // this one lies on its back: it spits straight up, to a shelf nobody can jump to
  { id: 'gongs3d', u: 43.5, y: 7.7, half: 0.95, leaves: ['gongsc'], spits: { u: 41.4, y: 12.6 } },
  { id: 'gongsgreat', u: 77, y: B4.y + 0.35, half: 1.7, leaves: ['gongse', 'gongsf'], spits: { u: 84.6, y: LAST.y, over: 3 }, wakes: true }, // prettier-ignore
];
const bank = (id: string, u0: number, u1: number, y0: number, y1: number) => ({
  ...wall(id, u0, u1, y0, y1),
  end: true,
});
/** What stands on nothing: only its top counts. */
const G = (id: string, u0: number, u1: number, y: number, group?: string) =>
  ledge(id, [[u0, y], [u1, y]], { group }); // prettier-ignore

export const shell: Shell = land('gongs', {
  floor: -5,
  ledges: [
    G('gongsfloor', -10, B1.u0, 0),
    G('gongsnook', NOOK.u0, NOOK.u1, NOOK.y),
    G('gongssoft', B2.u1, B3.u0, SOFT),
    G('gongsdish', DISH[0], DISH[1], DISH_Y, 'gongsdish'),
    // a stub in the last cleft, so that whoever flew without the first leaf ringing can go back
    G('gongsstub', 67.4, 68.8, 7.2),
    G('gongsperch', 38.6, 42.6, 12.6),
    ...SHELLS.map(lip),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 34),
    bank('gongsb1', B1.u0, B1.u1, -6, B1.y),
    bank('gongsb2', B2.u0, B2.u1, 2.15, B2.y),
    bank('gongsb2u', NOOK.u1, B2.u1, -6, 2.2),
    bank('gongsb2n', NOOK.u0, NOOK.u1, -6, NOOK.y - 0.04),
    bank('gongssoftb', B2.u1, B3.u0, -6, SOFT - 0.04),
    bank('gongsb3', B3.u0, B3.u1, -6, B3.y),
    bank('gongsb4', B4.u0, B4.u1, -6, B4.y),
    bank('gongsb5', LAST.u0, LAST.u1, -6, LAST.y),
    wall('right', 91, 94.4, -4, 40),
  ],
  bands: [{ id: 'gongsw', u0: 54.4, u1: B3.u1, y0: B3.y, y1: B3.y + 4.4 }],
});
export const things: ThingDef[] = [
  check('gongs', -3.4),
  check('gongs', 10.4, B1.y, '2'),
  check('gongs', 32.4, B2.y, '3'),
  check('gongs', 50.8, B3.y, '4'),
  check('gongs', 72.4, B4.y, '5'),
  leaf('gongs', 'gongsa', 2.6, 2.1, 57),
  leaf('gongs', 'gongsb', 14.6, B1.y + 2.1, 60),
  leaf('gongs', 'gongsd', 32.4, NOOK.y + 1, 69),
  leaf('gongs', 'gongsc', ROPE_LEAF.u, ROPE_LEAF.y, 62, 'gongsrope'),
  leaf('gongs', 'gongse', 53.4, B3.y + 2.1, 64),
  leaf('gongs', 'gongsf', 68.5, 12.6, 67),
  // the way the great one spits him goes through these
  ...([[79, 16.4, 60], [80.4, 18, 64], [81.8, 18.6, 67], [83.2, 18, 72]] as const).map(([u, y, n], k) => leaf('gongs', `gongsx${k}`, u, y, n)), // prettier-ignore
  { id: 'gongsdish', kind: 'plate', shell: 'gongs', u: (DISH[0] + DISH[1]) / 2, y: DISH_Y + 0.25, w: DISH[1] - DISH[0], need: 12, group: 'gongsdish' }, // prettier-ignore
  { id: 'print-gongs1', kind: 'print', shell: 'gongs', u: 33.9, y: NOOK.y },
  { id: 'print-gongs2', kind: 'print', shell: 'gongs', u: 40.4, y: 12.6 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 88.4, y: LAST.y };

/** What lies in the dish. */
export const dishLoad = (w: World) =>
  weightAt(w, { shell: 'gongs', u: (DISH[0] + DISH[1]) / 2, y: DISH_Y + w.groups.gongsdish.dy }, DISH[1] - DISH[0]);
/**
 * The dish goes down and the leaf up, a bit for each pinch. He himself is always enough, however little there is of him,
 * and once nothing lies in it the leaf sinks again slowly. But when it has been all the way up its knot catches on the root, and there it stays: nobody has to do the same thing twice.
 */
function rope(w: World, dt: number) {
  const n = w.hero.on === 'gongsdish' ? 1 : clamp(dishLoad(w) / NEED, 0, 1),
    was = w.flags.gongsHad ?? 0,
    held = w.flags.gongsRope ?? 0,
    hangs = !!w.flags.gongsHangs,
    now = hangs ? damp(held, 1, 3, dt) : n > held ? damp(held, n, 3, dt) : Math.max(n, held - dt * 0.28),
    move = (id: string, dy: number) => {
      const g = (w.groups[id] ??= { du: 0, dy: 0, vu: 0, vy: 0 });
      g.vy = (dy - g.dy) / dt;
      g.dy = dy;
    };
  if (n !== was && w.hero.shell === 'gongs')
    w.events.push({ type: 'gear', id: n === 1 || n < was ? 'creak' : 'nod', shell: 'gongs', u: ROPE_LEAF.u, y: B2.y, power: 0.7 }); // prettier-ignore
  if (!hangs && now > 0.97 && n === 1) {
    w.flags.gongsHangs = 1;
    w.events.push({ type: 'gear', id: 'snap', shell: 'gongs', u: ROPE_LEAF.u, y: B2.y + 3, power: 0.8 });
  }
  w.flags.gongsHad = n;
  w.flags.gongsRope = now;
  move('gongsdish', -SINKS * now);
  move('gongsrope', LIFTS * now);
}
export const greatAwake = (w: World) => !!w.flags['awake-gongsgreat'];
/** When the great one wakes, the picture goes over to it for a moment. */
function look(w: World, dt: number) {
  const t = w.flags.gongsLook ?? 0;
  if (greatAwake(w) && t < 1.5) {
    w.flags.gongsLook = t + dt;
    w.shot = { shell: 'gongs', u: 74, y: 10.5, view: 24, keep: w.hero.u, rate: 5 };
  } else if (w.shot?.shell === 'gongs') w.shot = null;
}
export function rules(w: World, dt: number) {
  rope(w, dt);
  runLeaves(w, 'gongs', dt);
  runShells(w, 'gongs', SHELLS, dt);
  if (w.hero.shell === 'gongs') look(w, dt);
}
export { openOf, rings };
export const level: Stretch = {
  id: 'gongs',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
