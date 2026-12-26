/**
 * Root Road: the Pull, met by itself. Press down and run where the wax is warm, and a ridge rises under him.
 *   1 a bank too high to jump: one long ridge walks him up it. (A shelf over the way in: the same ridge the other way.)
 *   2 a gap too wide to jump: off the high end of a ridge he flies. Fallen in, he pulls himself out again; there is a nook down there.
 *   3 the hollow root: one ridge is the step for the next one, the other way, and up he goes to and fro.
 *   4 the slide: a tunnel where he can only be flat and the wax runs him through like a pip, off the ramp at its end, and again off the next, holding on all the way. The copper leaves he flies past ring.
 *   5 together with what he knows: off a ridge onto an amber cap, and from that to the top.
 */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { leaf, runLeaves } from '../../wax/leaf';

/** The bank he cannot jump. */
export const BANK = { u: 13.6, y: 2.9 },
  /** The gap, and what is beyond it. */ GAP: [number, number] = [24.6, 29.2],
  FAR = 3.9,
  /** The hollow root: where its far side stands, and how high that is. The shelf half way up. */ TRUNK = 48,
  SHELF = { u0: 33.4, u1: 38.9, y: 8.2 },
  TOP = 10.3,
  /** The slide: the tunnel, the ramp after it, and the two gaps. */ TUBE: [number, number] = [57, 66],
  JUMP1: [number, number] = [69.5, 74.3],
  LOW = 8.6,
  JUMP2: [number, number] = [82.5, 87.3],
  /** The last climb. */ END = { u: 105.2, y: 14.4 },
  CAP = { u: 101.2, y: 11.4 };
/** Banks have no hold on their sides: nobody hauls himself over what a ridge is for. */
const bank = (id: string, u0: number, u1: number, y0: number, y1: number) => ({
  ...wall(id, u0, u1, y0, y1),
  end: true,
});

export const shell: Shell = land('roots', {
  floor: -5,
  ledges: [
    ledge('rootsfloor', [
      [-10, 0.05],
      [-4, 0],
      [BANK.u, 0],
    ]),
    // over the way in: he passes under it before he knows how to get there
    ledge('rootsperch', [
      [-9.6, 4.75],
      [-3.4, 4.75],
    ]),
    ledge('rootsnook', [
      [GAP[0], 0],
      [GAP[1] + 3.6, 0],
    ]),
    ledge('rootsshelf', [
      [SHELF.u0, SHELF.y + 0.05],
      [SHELF.u1, SHELF.y],
    ]),
    // (just where he comes down if he runs, jumps at the end, and holds on)
    ledge('rootscap', [
      [CAP.u - 1.8, CAP.y - 0.7],
      [CAP.u + 1.8, CAP.y - 0.7],
    ]),
  ],
  blocks: [
    wall('left', -13, -9.6, -4, 30),
    bank('rootsbank', BANK.u, GAP[0], -6, BANK.y),
    bank('rootsover', GAP[1], TRUNK, 1.55, FAR),
    bank('rootsunder', GAP[1] + 3.6, TRUNK, -6, 1.6),
    // the near side of the hollow root hangs down: he walks in under it
    bank('rootsbark', SHELF.u0 - 1.2, SHELF.u0, 6.9, TOP + 4),
    bank('rootstrunk', TRUNK, JUMP1[0], -6, TOP),
    bank('rootslid', TUBE[0], TUBE[1], TOP + 0.74, TOP + 3.2),
    bank('rootsroad', JUMP1[1], JUMP2[0], -6, LOW),
    bank('rootslast', JUMP2[1], END.u, -6, LOW),
    bank('rootsend', END.u, 119, -6, END.y),
    wall('right', 115.4, 119, -4, 34),
  ],
  bands: [
    { id: 'rootsw1', u0: 0.4, u1: BANK.u, y0: 0, y1: BANK.y + 0.7 },
    { id: 'rootsw2', u0: 15.4, u1: GAP[0], y0: BANK.y, y1: BANK.y + 3.2 },
    { id: 'rootsw2b', u0: GAP[0], u1: GAP[1] + 3.6, y0: 0, y1: 1.7 },
    { id: 'rootsw3', u0: 36.4, u1: TRUNK, y0: FAR, y1: TOP + 0.9 },
    { id: 'rootsw4', u0: TUBE[0] - 1.6, u1: TUBE[1], y0: TOP, y1: TOP + 0.3 },
    { id: 'rootsw5', u0: TUBE[1], u1: JUMP1[0], y0: TOP, y1: TOP + 2.4 },
    { id: 'rootsw6', u0: JUMP1[1], u1: JUMP2[0], y0: LOW, y1: LOW + 2.8 },
    { id: 'rootsw7', u0: 89.6, u1: 96.6, y0: LOW, y1: LOW + 2.6 },
  ],
});
/** The leaves over the two gaps, lowest note first: they hang where he flies. */
const SONG: [number, number, number][] = [
  [70.6, 13.2, 55],
  [72.6, 13.7, 59],
  [74.4, 12.4, 62],
  [83.6, 12.2, 64],
  [85.6, 12.7, 67],
  [87.4, 11.4, 71],
];
export const things: ThingDef[] = [
  check('roots', -5),
  check('roots', 14.6, BANK.y, '2'),
  check('roots', 31.4, FAR, '3'),
  check('roots', 50, TOP, '4'),
  check('roots', 76.2, LOW, '5'),
  check('roots', 89.4, LOW, '6'),
  { id: 'print-roots1', kind: 'print', shell: 'roots', u: GAP[1] + 2.4, y: 0 },
  { id: 'print-roots2', kind: 'print', shell: 'roots', u: -7.6, y: 4.75 },
  { id: 'rootscap1', kind: 'sponge', shell: 'roots', u: CAP.u, y: CAP.y - 0.35, w: 3.4 },
  ...SONG.map(([u, y, note], k) => leaf('roots', `rootsleaf${k}`, u, y, note)),
];
export const from = { u: -7.2, y: 0.05 },
  out = { u: 112.6, y: END.y };

/** From the top of the hollow root, once: the whole way down that he is about to fly. */
const LOOK = { u: 71, y: 10.5, view: 40, secs: 2.6 };
function lookOut(w: World, dt: number) {
  const h = w.hero,
    t = w.flags.rootsLook ?? 0,
    here = h.shell === 'roots' && h.on === 'rootstrunk' && h.u < TUBE[0] - 1;
  if (t < LOOK.secs && (here || t > 0)) {
    w.flags.rootsLook = here && Math.abs(h.u - 52) < 4 && !h.aim ? t + dt : t > 0 ? LOOK.secs : 0;
    if (w.flags.rootsLook > 0 && w.flags.rootsLook < LOOK.secs) {
      w.shot = { shell: 'roots', u: LOOK.u - 6, y: LOOK.y, view: LOOK.view, keep: h.u };
      return;
    }
  }
  if (w.shot?.shell === 'roots') w.shot = null;
}
export function rules(w: World, dt: number) {
  if (w.hero.shell !== 'roots') return;
  runLeaves(w, 'roots', dt);
  lookOut(w, dt);
}
export const level: Stretch = {
  id: 'roots',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
