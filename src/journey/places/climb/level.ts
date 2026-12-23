/** Up the side of a sleeping big one, as the rules see it (built in grey: index.ts). Bouncy caps from terrace to terrace: hold jump. With his mass on him he needs every bit of it; without it he flies. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, wall, type Stretch } from '../../level/stretch';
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
      ],
      depth: 2,
      clay: 'firm',
    },
  ],
  blocks: [wall('left', -12, -7.2, -4, 20), wall('right', 12.2, 16, -4, 20)],
});
/** The caps: where, and how high their tops are. */
export const CAPS = [
  { id: 'cap1', u: 4.9, y: 0.7, on: 0 },
  { id: 'cap2', u: 10.8, y: 3.5, on: 2.8 },
  { id: 'cap3', u: -4.7, y: 8.35, on: 7.6 },
];
export const things: ThingDef[] = [
  check('climb', -3),
  ...CAPS.map((c): ThingDef => ({ id: c.id, kind: 'sponge', shell: 'climb', u: c.u, y: c.y - 0.35, w: 1.7 })),
];
export const from = { u: -5.4, y: 0.02 },
  out = { u: 5.6, y: 10.6 };
/** The whole sleeper, seen once as he arrives: middle, height and distance, and for so long (the camera eases there and back). */
export const LOOK = { u: 2.5, y: 10.2, view: 44, secs: 2.4 };
export function rules(w: World, dt: number) {
  const h = w.hero,
    end = () => {
      if (w.shot?.shell === 'climb') w.shot = null;
    };
  if (h.shell !== 'climb') {
    w.flags.seen = 0;
    return end();
  }
  const t = w.flags.seen ?? 0;
  if (t >= LOOK.secs || h.mode === 'door') return;
  // arriving is coming in at the near end: not being put down somewhere else
  const jumps = h.on === null && h.vy > 1,
    throws = !!h.aim || h.mode === 'throw';
  if (jumps || throws || (t === 0 && (h.u > -2 || h.y > 1.5))) {
    w.flags.seen = LOOK.secs;
    return end();
  }
  w.flags.seen = t + dt;
  if (t + dt >= LOOK.secs) return end();
  w.shot = { shell: 'climb', u: LOOK.u, y: LOOK.y, view: LOOK.view };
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
