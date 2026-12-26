/** The Stamp Steps as the rules see them, between the canyon and the rope lift. One idea: what is pressed down here comes up there.
 * Old red stones stand in soft clay, two and two. Coming down hard on one drives it in, and the clay it pushes aside lifts its twin. So the whole place is about pressing: himself, flat, under a roof; himself, to spring; and a stone, with all his weight.
 * First in peace, a step for a wall that is too high. Then against the clock: the clay creeps back. Then he stands on the one he drives in, down a chimney. And last from high up, off an amber cap, and up from the twin with a spring.
 * Nobody can fall out of the world here. */
import type { Block, Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { check, hollow, land, wall, type Stretch } from '../../level/stretch';

const ID = 'steps',
  body = (id: string, u0: number, u1: number, y1: number, y0 = -7): Block => wall(id, u0, u1, y0, y1),
  stone = (id: string, u0: number, u1: number, y0: number, y1: number): Block => ({
    ...wall(id, u0, u1, y0, y1),
    group: id,
    look: 'stone',
  });
/** Two stones that hang together: `a` goes down by `down`, `b` comes up by `up`. A blow by all of him does `blow` of that. `back`: seconds until the clay begins to creep back, and how much of the way a second. */
export interface Twins {
  id: string;
  a: string;
  b: string;
  down: number;
  up: number;
  blow: number;
  back?: [wait: number, rate: number];
  /** past here it does not creep back all the way, or he would stand behind it and never get over: [u, how far in it stays] */ past?: [
    number,
    number,
  ];
}
export const DECK = 2.7,
  CLIFF = 6.8,
  CELLAR = 0.9,
  HALL = 5.2,
  TOP = 9.7;
export const TWINS: Twins[] = [
  { id: 'one', a: 'st_a1', b: 'st_b1', down: 1.5, up: 2, blow: 0.5 },
  { id: 'two', a: 'st_a2', b: 'st_b2', down: 1.2, up: 2.6, blow: 1, back: [3.2, 0.26] },
  { id: 'three', a: 'st_a3', b: 'st_b3', down: 6, up: 2.2, blow: 0.25 },
  { id: 'four', a: 'st_a4', b: 'st_b4', down: 2.4, up: 1.95, blow: 1, back: [3.4, 0.28], past: [56, 0.65] },
];
/** The amber caps: out of the pit, and under the highest stone. */
export const PIT_CAP = 27.95,
  CAP = 52.6;
export const shell: Shell = land(ID, {
  floor: -9,
  blocks: [
    wall('left', -13, -9.6, -7, 14),
    body('st_ground', -9.6, 9, 0),
    // the roof he has to go flat under; in its middle a pocket that goes up
    { ...wall('st_roof1', 1.5, 3.4, 0.62, 7.4), end: true },
    { ...wall('st_roof2', 3.4, 5, 4.1, 7.4), end: true },
    wall('st_roof3', 5, 7, 0.62, 2.2),
    { ...wall('st_roof4', 5, 7, 3.7, 7.4), end: true },
    wall('st_roof5', 6.75, 7, 2.2, 3.7),
    // too high for a jump, not for a spring
    body('st_deck', 9, 19.3, DECK),
    stone('st_a1', 12.2, 13.9, 1.4, DECK + 1.5),
    stone('st_b1', 17, 19, -0.6, DECK),
    body('st_cliff', 19.3, 27, CLIFF),
    stone('st_a2', 22.6, 24.4, 4.8, CLIFF + 1.2),
    // a hole he does not get out of by himself, but the cap does it
    body('st_pit', 27, 33.4, 4.2),
    stone('st_b2', 29.2, 31.3, 1.6, 4.2),
    // the chimney, and a room in its side
    wall('st_lid', 33.4, 38, 4.7, CLIFF),
    body('st_roomback', 33.4, 35.4, 4.7, 2.9),
    body('st_under', 33.4, 38, 2.9),
    stone('st_a3', 38, 40.2, 4.9, CLIFF),
    { ...wall('st_flue', 40.2, 43.6, 2.95, 12), end: true },
    body('st_cellar', 38, 48.3, CELLAR),
    stone('st_b3', 45.9, 48, -1.6, CELLAR),
    // the last one stands so high that only the cap brings him up there
    body('st_hall', 48.3, 61, HALL),
    stone('st_a4', 54.4, 56.4, HALL - 0.6, HALL + 2.9),
    stone('st_b4', 58.6, 60.7, 2.4, HALL),
    body('st_top', 61, 78, TOP),
    wall('right', 77.4, 81, 0, 22),
  ],
});
export const things: ThingDef[] = [
  check(ID, -6),
  check(ID, 10.4, DECK, '2'),
  check(ID, 20.6, CLIFF, '3'),
  check(ID, 34.6, CLIFF, '4'),
  check(ID, 42.5, CELLAR, '5'),
  check(ID, 49.6, HALL, '6'),
  check(ID, 64, TOP, '7'),
  // up in the pocket of the roof, for whoever springs where he was pressed flat; and in the side of the chimney, for whoever does not only look down
  hollow(ID, 1, 5.9, 2.2),
  hollow(ID, 2, 36.4, 2.9),
  { id: 'st_pitcap', kind: 'sponge', shell: ID, u: PIT_CAP, y: 4.2 + 0.12, w: 1.8 },
  { id: 'st_cap', kind: 'sponge', shell: ID, u: CAP, y: HALL + 0.12, w: 1.6 },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 75.4, y: TOP + 0.02 };

/** How far these twins are driven in, 0 to 1. */
export const driven = (w: World, id: string) => w.flags[`st_${id}`] ?? 0;
export function rules(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    isHere = h.shell === ID;
  for (const t of TWINS) {
    const A = w.groups[t.a],
      B = w.groups[t.b];
    if (!A || !B) continue;
    const k = `st_${t.id}`;
    let v = f[k] ?? 0,
      give = 0;
    if (isHere)
      for (const e of w.events) {
        const isA = e.id === t.a,
          isB = e.id === t.b;
        if (!isA && !isB) continue;
        if (e.type === 'slam' && (e.power ?? 0) > 0) {
          // the smaller he is, the oftener he has to
          const blow = t.blow * (h.size > 8 ? 1 : h.size > 3 ? 0.62 : 0.5);
          v = clamp(v + (isA ? blow : -blow), 0, 1);
          if (v > 0.99) v = 1;
          f[`${k}w`] = t.back?.[0] ?? 0;
          w.events.push({ type: 'gear', id: 'thump', shell: ID, u: h.u, y: h.y, power: v === 1 ? 1 : 0.7 });
          const twin = shell.blocks.find((b) => b.id === (isA ? t.b : t.a))!;
          w.events.push({
            type: 'gear',
            id: 'heave',
            shell: ID,
            u: (twin.u0 + twin.u1) / 2,
            y: twin.y1 + w.groups[twin.id].dy,
            power: 0.8,
          });
        } else if (e.type === 'land') give = (isA ? 1 : -1) * 0.16 * (0.4 + 0.6 * (h.size / 13)); // he only sat down on it: it gives a little, and so does its twin. Harder!
      }
    if (t.back && v > 0 && isHere) {
      const least = t.past && h.u > t.past[0] ? Math.min(v, t.past[1]) : 0;
      // the twin does not sink under his feet: it waits until he is off it
      if (h.on === t.b) f[`${k}w`] = Math.max(f[`${k}w`] ?? 0, 0.6);
      else if ((f[`${k}w`] = Math.max(0, (f[`${k}w`] ?? 0) - dt)) === 0) v = Math.max(least, v - t.back[1] * dt);
    }
    f[k] = v;
    f[`${k}g`] = give || (f[`${k}g`] ?? 0) * Math.exp(-5 * dt);
    const g = f[`${k}g`],
      a = damp(A.dy, -t.down * v - g, 13, dt),
      b = damp(B.dy, t.up * v + g, 9, dt);
    A.vy = (a - A.dy) / dt;
    A.dy = a;
    B.vy = (b - B.dy) / dt;
    B.dy = b;
  }
  // the first time a twin comes up he is shown it, if it is far off
  show(w, dt, isHere);
}
/** Where the twin stands that he should see. */
const SHOW: Record<string, [u: number, y: number, view: number]> = { three: [44.6, 3, 19] };
function show(w: World, dt: number, isHere: boolean) {
  const f = w.flags;
  if (!isHere) return;
  for (const id in SHOW) {
    const k = `st_${id}s`,
      t = f[k] ?? 0,
      [u, y, view] = SHOW[id];
    if (t > 2 || (t === 0 && driven(w, id) < 1)) continue;
    f[k] = t + dt;
    w.shot = t + dt > 2 ? null : { shell: ID, u: (u + w.hero.u) / 2, y, view, rate: 2.6, keep: w.hero.u };
  }
}
export const level: Stretch = { id: ID, shell, things, start: { u: -7.2, y: 0.1 }, from, out, rules };
