/** The Breathing Hills, as the rules see them. Something big sleeps under every one, and breathes out through its pores: wind that comes and goes, and is seen in the fibres before it does.
 * A breath from behind carries a ball of fluff over a gap. One from the front blows it back: press the fluff off and walk. One from below lifts whoever is light: leave clay behind, hold jump, call it once he is up.
 * Then two of them in turn, a chimney with a side wind across its top, and at last the biggest nose of all. Fluff tickles. */
import { gravityFor, jumpOf, launch } from '../../../rules/tuning';
import { clamp, smooth } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { mindOf, setMode } from '../../../rules/mind';
import { country, isRound, net, print, wool, type Gust } from '../../felt/rules';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';

/** The terraces: what the first pore lifts him to, the far side of the two in turn, and the top of the chimney. */
export const T1 = 5.6,
  T2 = 6.4,
  T3 = 13,
  /** Where he comes down after it has sneezed. */ BED = { u: 116, y: 6 },
  /** Its nose: where he stands on it. */ NOSE = { u0: 82.4, u1: 89, y: 14 },
  /** A stone that hangs in his way across: whoever steers comes down on it. */ STONE = { u: 107, y: 12.4 };
export const shell: Shell = land('gusts', {
  floor: -5,
  ledges: [
    ledge('gu_start', [
      [-10, 0.1],
      [-4, 0],
      [3.3, 0],
    ]),
    ledge('gu_pit', [
      [3.3, -2.6],
      [11.3, -2.6],
    ]),
    ledge('gu_step', [
      [3.3, -1.3],
      [4.7, -1.3],
    ]),
    // against the wind
    ledge('gu_road', [
      [11.3, 0],
      [16, 0],
      [22, 0.5],
      [30, 0],
      [39, 0],
    ]),
    ledge('gu_look', [
      [27.8, 4.6],
      [31.6, 4.6],
    ]),
    ledge(
      'gu_t1',
      [
        [39, T1],
        [46, T1],
      ],
      { look: 'ground' },
    ),
    // two pores in turn, a net between them
    net('gusts', 'gu_net1', [51.4, T1 + 0.5], [54.8, T1 + 0.5]),
    ledge(
      'gu_t2',
      [
        [59.6, T2],
        [73.2, T2],
      ],
      { look: 'ground' },
    ),
    ledge(
      'gu_t3',
      [
        [73.2, T3],
        [78, T3],
        [82.2, NOSE.y],
      ],
      { look: 'ground' },
    ),
    // (it draws its own face: sleepers.ts)
    ledge(
      'gu_nose',
      [
        [82.2, NOSE.y],
        [NOSE.u1, NOSE.y],
      ],
      { look: 'own' },
    ),
    ledge('gu_stone', [
      [STONE.u - 1.6, STONE.y],
      [STONE.u + 1.6, STONE.y],
    ]),
    ledge('gu_bed', [
      [96, BED.y],
      [140, BED.y],
    ]),
  ],
  blocks: [
    wall('left', -13, -9.6, -8, 24),
    wall('right', 137.9, 142, -8, 40),
    { ...wall('gu_rock0', -9.6, 3.3, -8, -0.06), end: true },
    { ...wall('gu_rock1', 11.3, 39, -8, -0.06), end: true },
    { ...wall('gu_cliff1', 39, 46, -8, T1 - 0.06), end: true },
    { ...wall('gu_cliff2', 59.6, 73.2, -8, T2 - 0.06), end: true },
    { ...wall('gu_cliff3', 73.2, 82.2, -8, T3 - 0.06), end: true },
    { ...wall('gu_face', 82.2, NOSE.u1 - 0.6, -8, T3 - 0.4), end: true, look: 'own' },
    { ...wall('gu_rock4', 96, 139, -8, BED.y - 0.06), end: true },
  ],
});
/** The breaths, in the order he meets them. */
export const GUSTS: Record<'behind' | 'front' | 'up' | 'one' | 'two' | 'chimney' | 'across', Gust> = {
  behind: { id: 'behind', u0: 0.6, u1: 11.5, y0: -0.4, y1: 6, x: 6, y: 0, period: 5, at: 1, blow: 2.7 },
  front: { id: 'front', u0: 15.6, u1: 27, y0: -0.4, y1: 4.2, x: -11, y: 0, period: 5, at: 0, blow: 3.7 },
  up: { id: 'up', u0: 34, u1: 37.6, y0: -0.3, y1: 7.6, x: 0, y: 6, period: 4.8, at: 0.5, blow: 3.2 },
  one: { id: 'one', u0: 47, u1: 51.4, y0: -4, y1: 8.4, x: 0, y: 6.4, period: 5.2, at: 0, blow: 2.9 },
  two: { id: 'two', u0: 54.6, u1: 59, y0: -4, y1: 9, x: 0, y: 6.4, period: 5.2, at: 2.5, blow: 3.2 },
  chimney: { id: 'chimney', u0: 68.4, u1: 72.4, y0: T2 - 0.3, y1: 15.4, x: 0, y: 6.4, period: 5.4, at: 0, blow: 3.9 },
  across: { id: 'across', u0: 64, u1: 73.3, y0: 11.6, y1: 16.5, x: -5.2, y: 0, period: 4.4, at: 1, blow: 1.6 },
};
export const things: ThingDef[] = [
  check('gusts', -6, 0.04),
  wool('gu_wool1', 'gusts', -2.6, 0, 3),
  wool('gu_wool1b', 'gusts', 8.6, -2.6, 2.4),
  check('gusts', 12.8, 0, '2'),
  wool('gu_wool2', 'gusts', 21.6, 0.42, 1.7), // in the middle of the wind, where nobody wants it
  check('gusts', 29.6, 0, '3'),
  wool('gu_wool3', 'gusts', 32, 0, 2.6),
  print('gusts', 1, 29, 4.6),
  check('gusts', 41.4, T1, '4'),
  wool('gu_wool4', 'gusts', 43.6, T1, 2.6),
  check('gusts', 61.6, T2, '5'),
  wool('gu_wool5', 'gusts', 65.4, T2, 2.8),
  check('gusts', 74.8, T3, '6'),
  wool('gu_wool6', 'gusts', 77.4, T3, 2.6),
  print('gusts', 2, STONE.u, STONE.y),
  check('gusts', 122, BED.y, '7'),
];
export const from = { u: -7.2, y: 0.05 },
  out = { u: 137.2, y: BED.y };

/** Ah. Ah. AH: so long it takes, from the first tickle; and it sneezes this hard: how high, how fast sideways, for how long. */
export const SNEEZE = { ahs: [0.15, 0.75, 1.35], at: 1.95, high: 4.6, wind: 9, secs: 3.2, rest: 3.4 };
/** Where it is in its sneeze: seconds since the first tickle. Below nought: it rests. */
export const sneezeOf = (w: World) => w.flags.gu_sneeze ?? 0;
function sneeze(w: World, dt: number) {
  const h = w.hero,
    t = sneezeOf(w),
    isThere = h.shell === 'gusts' && h.on === 'gu_nose' && h.u > NOSE.u0 - 0.2,
    // in the middle of a jump it gets him just as well
    isNear = h.shell === 'gusts' && h.u > NOSE.u0 - 0.6 && h.u < NOSE.u1 + 3 && h.y > NOSE.y - 1.5 && h.y < NOSE.y + 4,
    say = (id: string, power = 1) =>
      w.events.push({ type: 'gear', id, shell: 'gusts', u: NOSE.u1, y: NOSE.y, power, n: Math.round(t * 10) });
  if (t === 0) {
    if (isThere && isRound(w)) w.flags.gu_sneeze = dt;
    return;
  }
  const next = t + dt;
  w.flags.gu_sneeze = next;
  for (const [k, a] of SNEEZE.ahs.entries()) if (t < a && next >= a) say('ah', 0.5 + 0.25 * k);
  if (t < SNEEZE.at && next >= SNEEZE.at) {
    say('sneeze');
    if (isNear && h.mode !== 'lost') {
      const m = mindOf(w);
      h.on = null;
      h.vy = launch(gravityFor(jumpOf(h.size)), SNEEZE.high);
      h.vx = 6;
      setMode(h, 'air');
      m.jumping = m.wentUp = m.lipHelped = true;
      m.fullRise = true;
      m.highest = m.jumpedFrom = h.y;
      m.coyote = 0;
      w.flags.gu_flown = 1;
      w.flags.fluff = 1;
    }
  }
  const since = next - SNEEZE.at;
  if (since > 0 && since < SNEEZE.secs && h.shell === 'gusts' && h.u > NOSE.u0 && !h.on && h.y > 6)
    w.flags.windx = SNEEZE.wind * clamp((SNEEZE.secs - since) / 0.8, 0, 1);
  if (since > SNEEZE.rest) w.flags.gu_sneeze = 0;
}
/** Where he must see how high it goes before he jumps: between these, below that, the picture stands here. */
const WIDE: { u0: number; u1: number; below: number; at: [number, number, number] }[] = [
  { u0: 31.6, u1: 38.9, below: T1 - 0.2, at: [35.4, 3.5, 24] },
  { u0: 45.2, u1: 59.4, below: 12, at: [52.6, 6.6, 25] },
  { u0: 66.4, u1: 73, below: T3 - 0.2, at: [69.6, 10.2, 27] },
];
/** The picture draws back for the nose, and stays wide while he flies. */
function look(w: World) {
  const h = w.hero,
    t = sneezeOf(w),
    nose = smooth(0, 1, t),
    flies = h.shell === 'gusts' && !h.on && h.u > NOSE.u0 && h.y > 3 && (w.flags.gu_flown ?? 0) > 0;
  if (h.on && h.on !== 'gu_nose') w.flags.gu_flown = 0;
  if (flies) w.shot = { shell: 'gusts', u: Math.min(h.u + 5, 129), y: h.y - 2, view: 32, rate: 2, keep: h.u };
  else if (h.shell === 'gusts' && h.on === 'gu_nose' && nose > 0)
    w.shot = { shell: 'gusts', u: h.u - 1, y: NOSE.y - 0.5, view: 25, rate: 2, keep: h.u };
  else {
    const wide = h.shell === 'gusts' && WIDE.find((q) => h.u > q.u0 && h.u < q.u1 && h.y < q.below);
    if (wide) w.shot = { shell: 'gusts', u: wide.at[0], y: wide.at[1], view: wide.at[2], rate: 2, keep: h.u };
    else if (w.shot?.shell === 'gusts') w.shot = null;
  }
}
const ALL = Object.values(GUSTS);
export function rules(w: World, dt: number) {
  country(w, dt, 'gusts', { gusts: ALL });
  sneeze(w, dt);
  look(w);
}
export const level: Stretch = {
  id: 'gusts',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
