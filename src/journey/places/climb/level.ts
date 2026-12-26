/** Up the side of a sleeping big one, as the rules see it (built in grey: index.ts). First half: bouncy caps from terrace to terrace, hold jump; with his mass on him he needs every bit of it, without it he flies.
 * Second half: the sleeper breathes, and what he stands on goes up and down with it. A terrace on its chest is the lift, the breath out of a pore blows him up if he is light enough, and the cap on its brow reaches only at the top of a breath. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, smooth } from '../../../core/math';
import { springOn } from '../../../rules';
import { mindOf } from '../../../rules/mind';
import { bulkOf, gravityFor, jumpOf, launch } from '../../../rules/tuning';
import { check, land, ledge, wall, type Stretch, hollow } from '../../level/stretch';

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
/** Once, near the brow: the breath stops, a lid lifts a crack, and it sinks back into sleep. */
export const WAKE = { pause: 0.15, open: 0.65, hold: 1.9, shut: 2.75, end: 3.2 };
/** Effective breath 0..1: pauses while it nearly wakes, then eases back into sleep. */
export const wakeBreath = (w: World) => {
  const b = breath(w.t),
    wk = w.flags.wake;
  if (!wk || wk >= WAKE.end) return b;
  const held = w.flags.wakeB ?? b;
  if (wk < WAKE.hold) return held;
  const k = smooth(WAKE.hold, WAKE.end, wk);
  return held + (b - held) * k;
};

export const shell: Shell = land('climb', {
  floor: -5,
  ledges: [
    {
      id: 'foot',
      path: [
        [-9, 0.02],
        [0, 0],
        [14, 0],
        [22, 0.04],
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
        [-7.2, 7.7],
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
      [-1.2, 14.2],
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
    // upper terrace under the bouncy stretch so a missed hop never drops him far, and a high lookout at the end
    ledge('bounce_bed', [
      [10.4, 16.6],
      [14.5, 16.6],
      [18.2, 16.6],
    ]),
    ledge('high_perch', [
      [18.0, 20.4],
      [20.6, 20.4],
    ]),
    // behind its right eyestalk: a side road found by whoever wonders why a light is there
    ledge('ear', [
      [6.0, 23.5],
      [7.6, 23.8],
      [9.4, 24.0],
      [11.0, 24.0],
    ]),
  ],
  blocks: [wall('left', -12, -7.2, -4, 32), wall('lower_right', 12.2, 24, -4, 15.8), wall('right', 21.2, 24, 15.8, 32)],
});
/** The caps: where, and how high their tops are. cap5 goes up and down with the breath (`group`). */
export const CAPS: { id: string; u: number; y: number; on: number; group?: string }[] = [
  { id: 'cap1', u: 4.9, y: 0.7, on: 0 },
  { id: 'cap2', u: 10.8, y: 3.5, on: 2.8 },
  { id: 'cap3', u: -4.7, y: 8.35, on: 7.6 },
  { id: 'cap4', u: 6.4, y: 14.9, on: 14.2 },
  { id: 'cap5', u: -4.3, y: 18.3, on: 17.6, group: 'flank' },
];
/** Soft, round, amber cushions on the upper terrace: first alone on the perch, then three with a rhythm. */
export const BOUNCES: {
  id: string;
  u: number;
  y: number;
  on: number;
  w: number;
  group?: string;
  kind: 'still' | 'give' | 'roll';
}[] = [
  { id: 'b1', u: 9.4, y: 17.85, on: 17.2, w: 1.65, kind: 'still' },
  { id: 'b2', u: 11.8, y: 18.2, on: 16.6, w: 1.6, group: 'b2', kind: 'give' },
  { id: 'b3', u: 14.3, y: 18.7, on: 16.6, w: 1.6, group: 'b3', kind: 'roll' },
  { id: 'b4', u: 16.8, y: 19.2, on: 16.6, w: 1.6, group: 'b4', kind: 'give' },
];
/** How far the rolling cushion rolls, and how fast. */
export const ROLL = { amp: 0.55, speed: 1.45 };
/** The pore it breathes out of. Standing on it as it does, he is blown up: as high as he is light. */
export const PORE = { u: 1.7, y: 14.2, half: 1.0, from: 0.5, to: 0.78 };
/** How high the breath throws him with so many pinches on. The high shoulder is 3.4 above the pore. */
export const puffOf = (size: number) => clamp(8 - 0.55 * size, 0.7, 5);

export const things: ThingDef[] = [
  hollow('climb', 1, 19.4, 20.4),
  hollow('climb', 2, 10.1, 24),
  check('climb', -3),
  check('climb', 1.2, 10.6, '2'),
  ...CAPS.map((c): ThingDef => ({
    id: c.id,
    kind: 'sponge',
    shell: 'climb',
    u: c.u,
    y: c.y - 0.35,
    w: 2.2,
    group: c.group,
  })),
  ...BOUNCES.map((b): ThingDef => ({
    id: b.id,
    kind: 'sponge',
    shell: 'climb',
    u: b.u,
    y: b.y - 0.35,
    w: b.w,
    group: b.group,
  })),
];
export const from = { u: -5.4, y: 0.02 },
  out = { u: 2.4, y: 23 };
/** The whole sleeper, seen once as he arrives: middle, height and distance, and for so long (the camera eases there and back). */
export const LOOK = { u: 2.5, y: 13, view: 56, secs: 2.4 };
/** From the perch: out over the land, once. */
export const VIEW = { u: 8, y: 15.5, view: 34, secs: 2.4 };
/** How long after arriving the door back to the cave stays shut, so a stray step left does not send him back. */
const DOOR_SHUT = 60;
/** He walks at a cap instead of jumping on it: its soft edge flips him up, and he comes down on top. So he learns what it is without being told. Flat, he slips by below. */
function edgeOfCap(w: World, m: ReturnType<typeof mindOf>) {
  const h = w.hero;
  if (h.shell !== 'climb' || h.mode !== 'ground' || !h.on || Math.abs(h.vx) < 0.8) return;
  for (const c of CAPS) {
    const G = c.group ? w.groups[c.group] : undefined,
      du = c.u + (G?.du ?? 0) - h.u,
      up = c.y + (G?.dy ?? 0) - h.y;
    if (Math.abs(du) > 0.95 || Math.abs(du) < 0.4 || du * h.vx < 0 || up < 0.3 || up > 0.95) continue;
    h.on = null;
    h.mode = 'air';
    h.vy = launch(gravityFor(jumpOf(h.size)), up + 0.45);
    h.vx = Math.sign(du) * Math.min(Math.abs(h.vx), 2.6);
    m.jumping = false;
    m.fullRise = true;
    w.events.push({ type: 'bounce', id: c.id, shell: 'climb', u: h.u, y: h.y, power: 0.3 });
    return;
  }
}
export function rules(w: World, dt: number) {
  const h = w.hero,
    m = mindOf(w);
  edgeOfCap(w, m);
  // keep the door back into the cave shut for a while after arriving at the sleeper
  if (h.shell === 'climb') {
    w.flags.cl_in = (w.flags.cl_in ?? 0) + dt;
    if (w.flags.cl_in < DOOR_SHUT && h.u < 0 && (!m.doorLock || m.doorLock === 'cave-climb')) {
      m.doorLock = 'cave-climb';
    }
  }
  // nearly wakes once, when he steps onto the brow: breath pauses, lid lifts a crack, never punishes
  if (h.shell === 'climb') {
    if (w.flags.wake === undefined && h.on === 'brow') {
      w.flags.wake = 0.001;
      w.flags.wakeB = breath(w.t);
      w.events.push({ type: 'gear', id: 'creak', shell: 'climb', u: h.u, y: h.y, power: 0.45 });
    } else if (w.flags.wake !== undefined && w.flags.wake < WAKE.end) {
      w.flags.wake = Math.min(WAKE.end, w.flags.wake + dt);
    }
  }
  const b = wakeBreath(w);
  for (const k of ['chest', 'flank'] as const) {
    const G = (w.groups[k] ??= { du: 0, dy: 0, vu: 0, vy: 0 }),
      next = RISE[k] * b;
    G.vy = (next - G.dy) / dt;
    G.dy = next;
  }
  // bouncy stretch: two give way sideways under him, one rolls gently back and forth
  for (const bnc of BOUNCES) {
    if (!bnc.group) continue;
    const G = (w.groups[bnc.group] ??= { du: 0, dy: 0, vu: 0, vy: 0 });
    if (bnc.kind === 'roll') {
      G.du = ROLL.amp * Math.sin(w.t * ROLL.speed);
      G.vu = ROLL.amp * ROLL.speed * Math.cos(w.t * ROLL.speed);
    } else if (bnc.kind === 'give') {
      let du = w.flags[`${bnc.id}u`] ?? 0,
        vu = w.flags[`${bnc.id}v`] ?? 0;
      const hit = h.shell === 'climb' && (m.spring?.id === bnc.id || h.on === bnc.id);
      if (hit) vu += (h.vx ? Math.sign(h.vx) : h.face || 1) * 14 * dt;
      vu += (-18 * du - 5.5 * vu) * dt;
      du = clamp(du + vu * dt, -0.55, 0.55);
      w.flags[`${bnc.id}u`] = du;
      w.flags[`${bnc.id}v`] = vu;
      G.du = du;
      G.vu = vu;
    }
  }
  const end = () => {
    if (w.shot?.shell === 'climb') w.shot = null;
  };
  if (h.shell !== 'climb') {
    delete w.flags.cl_in;
    delete w.flags.seen; // (deleted, not nought: a new round leaves no flags behind)
    delete w.flags.view;
    delete w.flags.wake;
    delete w.flags.wakeB;
    delete w.flags.b2u;
    delete w.flags.b2v;
    delete w.flags.b4u;
    delete w.flags.b4v;
    return end();
  }
  blow(w);
  // the sleeper is heard drawing breath, by whoever is up where that matters (silent while breath stops)
  const paused = !!w.flags.wake && w.flags.wake < WAKE.shut;
  if (!paused && h.y > 9 && phase(w.t) < phase(w.t - dt))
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
