/** The shore as the rules see it. The numbers are the grey scene's (tools/pot/grey-scenes.ts, `shore`): what you see must sit exactly on them.
 * The last stretch is everything at once. A stone lid shuts the cup. It hangs on the same rope as the half moon, which is a dish: weigh it down and the lid goes up.
 * A knot holds the dish until he comes down on it out of a big bounce off the jelly. Then a piece of him left lying in it (or, when he is one pinch, he himself) holds the lid up for good. */
import type { Ledge, Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { weightAt } from '../../../rules';
import { mindOf, setMode, emit } from '../../../rules/mind';
import { edgeOfCap } from '../../level/caps';
import { check, land, ledge, wall, type Stretch, hollow } from '../../level/stretch';
import { homeOf, onward, settle } from '../../level/cup';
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
    wet(
      'hang',
      [
        [4.65, 4.12],
        [6.95, 4.16],
      ],
      { group: 'hang' },
    ), // sinks under whatever it bears, once its knot is off
    wet(
      'lid',
      [
        [10.6, 2.26],
        [12.9, 2.26],
      ],
      { group: 'lid' },
    ), // rests on the rim of the cup
  ],
  blocks: [wall('left', -9, -5.4, -2, 9), wall('right', 16.9, 19, -2, 14), wall('cup', 11.25, 12.82, 0.6, 1.98)],
});
/** The jelly, and its top. */
const JELLY = [{ id: 'jelly', u: 8.05, y: 0.78 }];
export const things: ThingDef[] = [
  hollow('shore', 1, 15.4, 1.22),
  hollow('shore', 2, 6.2, 4.15, 'hang'),
  check('shore', -2.6),
  { id: 'jelly', kind: 'sponge', shell: 'shore', u: 8.05, y: 0.78, w: 1.7 },
  { id: 'moonscale', kind: 'plate', shell: 'shore', u: 5.8, y: 4.14, w: 2.3, need: 1, group: 'hang' },
];
/** The half moon: its middle, top and width, and how far down it goes. The lid goes up as far as the dish goes down, times UP / DOWN. */
export const HANG = { u: 5.8, y: 4.14, w: 2.3 },
  DOWN = 0.6,
  UP = 2.4;
/** The hole in the end rock. Once the cup is lit it leads back to where it all begins. */
export const HOLE = { u: 16.1, y: 1.24 };
/** The cup is solid for him (block 'cup', ledge 'lip'): he walks over its mouth, he never drops out of sight inside it. Only his mass goes in. */
/** Where he comes out of the rock; the cup that wants his mass: the middle of its floor, how wide its mouth is, how high its rim. */
export const from = { u: -3.9, y: 0.02 },
  cup = { u: 11.75, y: 1.45, r: 0.95, rim: 2.1 };
/** How many of the three stalks bloom for him, by how many pinches he sank into the cup with: all of him three. Never none. */
export const stalksFor = (brought: number) => (brought >= 13 ? 3 : brought >= 9 ? 2 : 1);
/** So many times he comes down on the dish, and its knot is off without a big bounce too. */
export const LOOSE = 3;
/** The knot, the dish and the lid. flags: `sprung` he is in the air off a big bounce, `peg` the knot is off, `open` the lid is caught up there for good. */
function lid(w: World, dt: number) {
  const D = w.groups.hang,
    L = w.groups.lid,
    h = w.hero;
  if (!D || !L) return;
  const here = h.shell === 'shore';
  let under = here ? h.on : null; // what bears him: a piece of himself lying in the dish is the dish
  for (let k = 0; under?.startsWith('chunk') && k < 6; k++)
    under = w.chunks.find((l) => `chunk${l.id}` === under)?.on ?? null;
  const inDish = under === 'hang';
  if (here) {
    if (w.events.some((e) => e.type === 'bounce' && e.shell === 'shore' && e.power === 1)) w.flags.sprung = 1;
    else if (h.on && under !== 'jelly' && !inDish) w.flags.sprung = 0;
    // out of a big bounce it goes at once; and every other time he comes down on it loosens it, a hard one more
    if (inDish && !w.flags.inDish)
      w.flags.loose = (w.flags.loose ?? 0) + (w.events.some((e) => e.type === 'slam') ? 2 : 1);
    w.flags.inDish = inDish ? 1 : 0;
    if (inDish && (w.flags.sprung || w.flags.loose >= LOOSE)) w.flags.peg = 1;
  }
  const at = { shell: 'shore', u: HANG.u, y: HANG.y + D.dy },
    n = weightAt(w, at, HANG.w),
    left = weightAt(w, at, HANG.w, false);
  if (w.flags.peg && (left >= 1 || (inDish && h.size === 1))) w.flags.open = 1;
  // (the knot still on: it only gives a little, to say that it would)
  const to = w.flags.open ? 1 : w.flags.peg ? clamp(n, 0, 1) : n > 0 ? 0.12 : 0,
    dy = damp(D.dy, -DOWN * to, 4.5, dt),
    up = -dy * (UP / DOWN);
  D.vy = (dy - D.dy) / dt;
  D.dy = dy;
  L.vy = (up - L.dy) / dt;
  L.dy = up;
  told(w, dt);
}
/** How long the picture shows him the lid as the knot flies off. */
const SHOW = 2.2;
/** The knot, the creak of the lid and its catch are heard; and on an upright phone, where the lid is out of the picture from the half moon, he is shown it once. */
function told(w: World, dt: number) {
  const h = w.hero,
    L = w.groups.lid,
    say = (id: string, u: number, y: number, power: number) =>
      w.events.push({ type: 'gear', id, shell: 'shore', u, y, power });
  if (w.flags.peg && !w.flags.snapped) {
    w.flags.snapped = 1;
    say('snap', 6.5, 5.45, 0.9);
  }
  // with the knot on, it gives a little under him or his clay and says: not yet
  if (!w.flags.peg && L.dy > 0.12 && !w.flags.nodded) {
    w.flags.nodded = 1;
    say('nod', HANG.u, HANG.y, 0.5);
  } else if (L.dy < 0.04) delete w.flags.nodded;
  // it groans as long as it is moving, not at every step
  if (w.flags.groan > 0) w.flags.groan -= dt;
  else if (w.flags.peg && Math.abs(L.vy) > 0.25) {
    w.flags.groan = 0.7;
    say('creak', cup.u, cup.rim + L.dy, Math.min(1, 0.4 + Math.abs(L.vy) * 0.2));
  }
  if (w.flags.open && !w.flags.caught && L.dy > UP - 0.06) {
    w.flags.caught = 1;
    say('knock', cup.u, cup.rim + L.dy, 1);
  }
  const t = w.flags.shown2 ?? 0;
  if (h.shell !== 'shore') {
    if (w.shot?.shell === 'shore') w.shot = null;
    return;
  }
  if (!w.flags.peg || t >= SHOW) return;
  w.flags.shown2 = t + dt;
  if (t + dt >= SHOW) {
    w.shot = null;
    return;
  }
  const u = Math.min(h.u, cup.u),
    view = clamp(((cup.u - u) / 2 + 1.3) / 0.24, 17, 25);
  w.shot = { shell: 'shore', u: (u + cup.u) / 2, y: 2.9, view, keep: cup.u, rate: 3 };
}
/** Is there still a lid on the cup? */
export const shut = (w: World) => !!w.groups.lid && !(w.flags.open && w.groups.lid.dy > UP / 2);
export const level: Stretch = {
  id: 'shore',
  shell,
  things,
  start: { u: -3.9, y: 0.1 },
  from,
  sinks: { raft: 0.05 },
  rules: (w, dt) => {
    edgeOfCap(w, 'shore', JELLY);
    lid(w, dt);
    settle(w, dt, { shell: 'shore', ...cup, shut: shut(w) });
    onward(w, { shell: 'shore', ...HOLE });
  },
};
