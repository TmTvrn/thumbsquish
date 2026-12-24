/** Up the side of a sleeping big one, as the rules see it (built in grey: index.ts). First half: bouncy caps from terrace to terrace, hold jump; with his mass on him he needs every bit of it, without it he flies.
 * Second half: the sleeper breathes, and what he stands on goes up and down with it. A terrace on its chest is the lift, the breath out of a pore blows him up if he is light enough, and the cap on its brow reaches only at the top of a breath. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, smooth } from '../../../core/math';
import { springOn } from '../../../rules';
import { mindOf } from '../../../rules/mind';
import { bulkOf } from '../../../rules/tuning';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';

/** One breath takes so long. */
export const BREATH = 5.2;
/** How full its chest is, 0..1, at time t: slowly in, held, slowly out, a rest. */
export const breath = (t: number) => {
  const p = (t / BREATH) % 1;
  return p < 0.38 ? smooth(0, 0.38, p) : p < 0.55 ? 1 : 1 - smooth(0.55, 0.9, p);
};
/** Where it is in the breath, 0..1: in until 0.38, out from 0.55. */
export const phase = (t: number) => (t / BREATH) % 1;
/** How far what rides on the breath goes up: the lift terrace on its chest, and the cap on its brow. */
export const RISE = { chest: 2.3, flank: 2 };

export const shell: Shell = land('climb', {
  floor: -5,
  ledges: [
    {
      id: 'foot',
      path: [
        [-9, 0.02],
        [0, 0],
        [14, 0],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 't1',
      path: [
        [6.3, 2.7],
        [9, 2.78],
        [12.4, 2.8],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 't2',
      path: [
        [3.2, 5.7],
        [6, 5.62],
        [9.0, 5.6],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 'road',
      path: [
        [-6, 7.7],
        [-4, 7.6],
        [-1, 6.8],
        [1.6, 5.95],
        [3.3, 5.7],
      ],
      depth: 2,
      clay: 'firm',
    },
    {
      id: 't4',
      path: [
        [-2.9, 10.5],
        [0, 10.6],
        [7, 10.6],
        [12.3, 10.6],
      ],
      depth: 2,
      clay: 'firm',
    },
    // the second half: the lift on its chest, the shoulder, the high shoulder, the brow and a perch to look out from
    ledge(
      'chest',
      [
        [8.9, 10.9],
        [12, 10.9],
      ],
      { group: 'chest' },
    ),
    ledge('t5', [
      [0.7, 14.2],
      [4, 14.2],
      [7.6, 14.2],
    ]),
    ledge('t6', [
      [-5.8, 17.6],
      [-3, 17.55],
      [0.2, 17.6],
    ]),
    ledge('brow', [
      [-2.5, 23],
      [2, 22.95],
      [5.4, 23],
    ]),
    ledge('perch', [
      [7.6, 17.2],
      [10.6, 17.2],
    ]),
  ],
  blocks: [wall('left', -12, -7.2, -4, 32), wall('right', 12.2, 16, -4, 32)],
});
/** The caps: where, and how high their tops are. cap5 goes up and down with the breath (`group`). */
export const CAPS: { id: string; u: number; y: number; on: number; group?: string }[] = [
  { id: 'cap1', u: 4.9, y: 0.7, on: 0 },
  { id: 'cap2', u: 10.8, y: 3.5, on: 2.8 },
  { id: 'cap3', u: -4.7, y: 8.35, on: 7.6 },
  { id: 'cap4', u: 6.4, y: 14.9, on: 14.2 },
  { id: 'cap5', u: -4.3, y: 18.3, on: 17.6, group: 'flank' },
];
/** The pore it breathes out of. Standing on it as it does, he is blown up: as high as he is light. */
export const PORE = { u: 1.7, y: 14.2, half: 0.75, from: 0.55, to: 0.72 };
/** How high the breath throws him with so many pinches on. The high shoulder is 3.4 above the pore. */
export const puffOf = (size: number) => clamp(8 - 0.55 * size, 0.7, 5);

export const things: ThingDef[] = [
  check('climb', -3),
  check('climb', 1.2, 10.6, '2'),
  ...CAPS.map((c): ThingDef => ({
    id: c.id,
    kind: 'sponge',
    shell: 'climb',
    u: c.u,
    y: c.y - 0.35,
    w: 1.7,
    group: c.group,
  })),
];
export const from = { u: -5.4, y: 0.02 },
  out = { u: 2.4, y: 23 };
/** The whole sleeper, seen once as he arrives: middle, height and distance, and for so long (the camera eases there and back). */
export const LOOK = { u: 2.5, y: 13, view: 56, secs: 2.4 };
/** From the perch: out over the land, once. */
export const VIEW = { u: 8, y: 15.5, view: 34, secs: 2.4 };
export function rules(w: World, dt: number) {
  const h = w.hero,
    b = breath(w.t),
    before = breath(w.t - dt);
  for (const k of ['chest', 'flank'] as const) {
    const G = (w.groups[k] ??= { du: 0, dy: 0, vu: 0, vy: 0 });
    G.vy = (RISE[k] * (b - before)) / dt;
    G.dy = RISE[k] * b;
  }
  const end = () => {
    if (w.shot?.shell === 'climb') w.shot = null;
  };
  if (h.shell !== 'climb') {
    delete w.flags.seen; // (deleted, not nought: a new round leaves no flags behind)
    delete w.flags.view;
    return end();
  }
  blow(w);
  // the sleeper is heard drawing breath, by whoever is up where that matters
  if (h.y > 9 && phase(w.t) < phase(w.t - dt))
    w.events.push({ type: 'gear', id: 'creak', shell: 'climb', u: h.u, y: h.y, power: 0.3 });
  if (perched(w, dt) || arrival(w, dt)) return;
  end();
}
function blow(w: World) {
  const h = w.hero,
    p = phase(w.t);
  if (p < PORE.from || p > PORE.to || h.mode === 'held' || h.mode === 'lost' || h.mode === 'door') return;
  if (!h.on || Math.abs(h.u - PORE.u) > PORE.half || Math.abs(h.y - PORE.y) > 0.1) return;
  const m = mindOf(w);
  if (m.spring) return;
  const high = puffOf(h.size) / (1 - 0.38 * bulkOf(h.size));
  springOn(w, m, 'pore', h.y, high, high, 0.12);
}
/** The whole sleeper as he arrives, until he jumps or throws. True while it holds the picture. */
function arrival(w: World, dt: number) {
  const h = w.hero,
    t = w.flags.seen ?? 0;
  if (t >= LOOK.secs || h.mode === 'door') return false;
  // arriving is coming in at the near end: not being put down somewhere else
  const jumps = h.on === null && h.vy > 1,
    throws = !!h.aim || h.mode === 'throw';
  if (jumps || throws || (t === 0 && (h.u > -2 || h.y > 1.5))) {
    w.flags.seen = LOOK.secs;
    return false;
  }
  w.flags.seen = t + dt;
  if (t + dt >= LOOK.secs) return false;
  w.shot = { shell: 'climb', u: LOOK.u, y: LOOK.y, view: LOOK.view };
  return true;
}
/** Up on the perch for the first time: the look out. */
function perched(w: World, dt: number) {
  const h = w.hero,
    t = w.flags.view ?? 0;
  if (t >= VIEW.secs) return false;
  if (h.on !== 'perch' && t === 0) return false;
  if (h.on !== 'perch') {
    w.flags.view = VIEW.secs;
    return false;
  }
  w.flags.view = t + dt;
  w.shot = { shell: 'climb', u: VIEW.u, y: VIEW.y, view: VIEW.view, keep: h.u };
  return true;
}
export const level: Stretch = {
  id: 'climb',
  shell,
  things,
  start: { u: -4.5, y: 0.1 },
  from,
  out,
  rules,
};
