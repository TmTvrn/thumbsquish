/**
 * How the one with the eye acts: for every state of rules.ts the pose of this drawing (rig.ts bends the clay to it). After the action poses of the sheet, E1, and the pictures from outside the cave, E2.
 * Drawn on twos, each drawing for itself: what is evenly smooth looks dead. draw.ts lets the soft parts (fins, belly, lips, tongue) come after.
 * It wants him more than anything and never gets him: frightening for a second, then funny, then a little heartbreaking.
 */
import { clamp, smooth } from '../../core/math';
import { rest, type EyePose, type Pose } from './rig';
import {
  EAT,
  FLAT,
  GAG,
  GULP,
  IDLE,
  PANT,
  PEEL,
  RUN,
  SECONDS,
  SEE,
  SKID,
  SLEEP,
  SNAP,
  TURN,
  WEDGE,
  WEDGED,
  type Beast,
} from './rules';

/** What there is to know for a drawing. */
export interface Scene {
  b: Beast;
  /** the drawing's number */ n: number;
  /** 0..1, how worn out */ wear: number;
  mad: boolean;
  /** he: ahead of its middle, above its ground */ dx: number;
  dy: number;
  /** jammed: where its eye has got to in the crack, as dx and dy */ peep: { x: number; y: number };
  /** he is in the crack, out of its reach */ isGone: boolean;
}
/** The eye, and what it looks at. quick: how much of the way it goes in one drawing. */
export type Look = Omit<EyePose, 'yaw' | 'pitch'> & { at: 'him' | 'us' | 'food' | 'on'; quick: number };
export interface Act {
  q: Pose;
  e: Look;
}
type Fist = Pose['fist'][number];
const fist = (x: number, y = 0, turn = 0, flat = 0, wide = 0): Fist => [x, y, turn, flat, wide];
const pick = <T>(a: T[], i: number): T => a[((i % a.length) + a.length) % a.length];

export function act(s: Scene): Act {
  const { b, n, wear } = s,
    t = b.t,
    q = rest(),
    e: Look = {
      x: 2.4,
      y: 3.05,
      z: 0.35,
      lid: 0.25,
      low: 0.2,
      pupil: 1,
      brow: 0,
      roll: -0.08,
      bend: 0.95,
      lead: 0,
      shiver: 0,
      wave: 0,
      phase: n * 1.05,
      swell: 1,
      at: 'him',
      quick: 0.6,
    },
    /** two drawings, each held for `hold` */ two = (hold: number) => Math.floor(n / hold) % 2;
  switch (b.s) {
    case SLEEP: {
      // breathes out for longer than in; its eye lies in the dust before it, half sunk in, and does not quite shut
      const k = n % 22,
        full = k < 8 ? smooth(0, 7, k) : 1 - smooth(8, 21, k);
      Object.assign(q, { high: 0.72 + 0.09 * full, wide: 1.16 - 0.05 * full, long: 1.05, lean: -0.04, chest: -0.2 });
      Object.assign(q, { open: 0.1 + (k > 9 && k < 15 ? 0.16 : 0), puff: 0.02 + 0.6 * full, belly: full, tail: 0.1 });
      q.fist = [fist(0.35, 0, 0, 0.3, 0.12), fist(0.1, 0, 0, 0.3, 0.1)];
      Object.assign(e, {
        x: 2.7,
        y: 0.34 + 0.04 * full,
        lid: 0.7,
        low: 0.5,
        brow: 0.3,
        bend: 1.0,
        roll: -0.12,
        at: 'us',
      });
      break;
    }
    case IDLE: {
      // it stands and looks for him, and shifts its weight
      const blink = n % 31 < 2,
        k = two(7);
      Object.assign(q, { high: k ? 1.01 : 0.985, puff: 0.7 + 0.2 * k, belly: 0.4 * k, chest: 0.03 * k, open: 0.42 });
      q.fist = [fist(0.05), fist(-0.12, n % 40 > 33 ? 0.12 : 0)];
      Object.assign(e, { lid: blink ? 0.95 : 0.3, low: blink ? 0.95 : 0.15, x: 2.45, y: 3.08 + 0.08 * k });
      break;
    }
    case SEE:
      if (t < 0.17) {
        // down first
        Object.assign(q, { high: 0.76, wide: 1.14, long: 1.04, open: 0.05, puff: 0, chest: -0.12 });
        Object.assign(e, { x: 2.1, y: 2.6, lid: 0.6, low: 0.6, brow: -0.3, bend: 1.0, quick: 0.9 });
      } else if (t < SECONDS.see - 0.17) {
        // up it goes: him! Its eye shoots up, everything it has opens
        const shake = n % 2;
        Object.assign(q, { lean: 0.3, y: 0.12, high: 1.1, wide: 0.93, chest: 0.24, rise: 0.12 });
        Object.assign(q, { open: 1.2 + 0.12 * shake, curl: 1, puff: 1.3, trail: 0.06 * shake, tail: -0.3 });
        q.fist = [fist(0.35, 0.95, 0.6, 0, 0.18), fist(0.1, 0.6, 0.4, 0, 0.12)];
        Object.assign(e, {
          x: 1.55,
          y: 5.1 + shake * 0.07,
          lid: -0.35,
          low: 0,
          pupil: t < 0.34 ? 0.42 : 1.5,
          bend: 0.5,
          lead: 0.2,
          quick: 0.9,
        });
      } else {
        // and down on its fists: go
        Object.assign(q, {
          lean: -0.12,
          x: 0.12,
          high: 0.82,
          wide: 1.1,
          long: 1.06,
          chest: -0.1,
          open: 0.7,
          puff: 0.5,
        });
        q.fist = [fist(-0.4, 0, 0, 0.2), fist(-0.65, 0, 0, 0.2)];
        Object.assign(e, { x: 2.7, y: 2.7, lid: 0.12, low: 0.3, brow: -0.45, pupil: 0.8, bend: 0.5 });
      }
      break;
    case RUN: {
      // it throws both fists out, comes down on them and drags the rest after. Six drawings a stride; worn out they come slower and never get off the ground
      const k = Math.floor((b.ran % 0.5) * 12 + 0.01) % 6,
        fly = 1 - 0.75 * wear;
      const at = (...v: number[]) => v[k];
      Object.assign(q, {
        lean: at(-0.13, -0.08, 0.03, 0.15, 0.09, -0.05) * fly,
        y: at(0, 0, 0.08, 0.55, 0.78, 0.42) * fly,
        x: at(0.1, 0.05, -0.05, -0.05, 0.05, 0.12),
        high: at(0.86, 0.8, 0.95, 1.05, 1.02, 0.96) - 0.1 * wear,
        long: at(0.98, 1.02, 1.05, 1.08, 1.05, 1.02),
        wide: at(1.12, 1.15, 1.02, 0.94, 0.95, 1.0),
        chest: at(-0.1, -0.05, 0.06, 0.14, 0.06, -0.08),
        open: at(0.42, 0.55, 0.75, 1.02, 1.12, 0.85) - 0.15 * wear,
        curl: s.mad ? 0.8 : 0.3,
        puff: at(0.5, 0.35, 0.55, 0.85, 1.05, 0.9),
        trail: at(-0.12, -0.05, 0.12, 0.25, 0.2, 0.05),
        tail: at(0.35, 0.1, -0.2, -0.35, -0.1, 0.25),
        loll: 0.5 * wear,
        wag: at(0.2, 0, -0.3, -0.5, -0.3, 0),
      });
      const up = (y: number) => y * fly;
      q.fist = [
        pick(
          [
            fist(0.62, 0, 0, 0.35),
            fist(0.25, 0, 0, 0.2),
            fist(-0.45, 0),
            fist(-0.42, up(0.5), -0.5),
            fist(0.35, up(0.82), 0.25),
            fist(0.72, up(0.5), 0.35),
          ],
          k,
        ),
        pick(
          [
            fist(0.4, up(0.12), 0.1),
            fist(0.12, 0, 0, 0.3),
            fist(-0.5, 0),
            fist(-0.72, up(0.25), -0.6),
            fist(-0.05, up(0.72), -0.1),
            fist(0.62, up(0.62), 0.3),
          ],
          k,
        ),
      ];
      q.nub = pick(
        [
          [
            [-0.3, 0.05],
            [-0.5, 0.05],
          ],
          [
            [0, 0],
            [-0.2, 0],
          ],
          [
            [0.6, 0],
            [0.4, 0],
          ],
          [
            [1.3, 0.1],
            [1.1, 0.1],
          ],
          [
            [1.0, 0.12],
            [1.4, 0.12],
          ],
          [
            [0.2, 0.1],
            [0.5, 0.1],
          ],
        ] as Pose['nub'][],
        k,
      );
      // the eye is thrown far ahead and the rest is pulled along behind its own look. The closer he is, the longer it gets
      const near = clamp(1 - (s.dx - 3) / 5, 0, 1);
      Object.assign(e, {
        x: 4.85 + at(-0.25, -0.1, 0, 0.25, 0.45, 0.15) + 0.35 * near * (1 - wear) - 1.5 * wear,
        y: (s.mad ? 3.0 : 3.2) + at(-0.12, -0.18, 0.02, 0.2, 0.28, 0.08) * fly - 1.4 * wear,
        lid: s.mad ? (n % 26 < 2 ? 0.9 : 0.05 - 0.3 * near) : 0.12 + 0.4 * wear,
        low: 0.25 + 0.2 * wear,
        brow: -0.4 * (1 - wear) + 0.35 * wear + 0.25 * near,
        pupil: 0.75 + 0.8 * near,
        roll: at(-0.12, -0.05, 0.06, 0.12, 0.05, -0.05),
        bend: 0.42 + 0.5 * wear,
        lead: 0.12,
        shiver: 0.35,
        // every stride sends a wave up the stalk: the body is highest in the fifth drawing, the root of the stalk in the sixth, the eye long after
        wave: 0.62 - 0.35 * wear,
        phase: ((k - 5) / 6) * Math.PI * 2 + Math.PI / 2,
        quick: 0.65,
      });
      break;
    }
    case TURN:
    case SKID: {
      // it stops, its eye does not
      const hard = t < 0.17;
      Object.assign(q, { lean: 0.2, x: -0.12, high: hard ? 0.84 : 0.94, wide: hard ? 1.12 : 1.04, chest: 0.06 });
      Object.assign(q, { open: 0.75, curl: 0.4, puff: 0.9, trail: -0.3, tail: 0.5, belly: 0.8 });
      q.fist = [fist(0.75, 0, -0.35, 0.15, 0.1), fist(0.52, 0, -0.3, 0.1, 0.08)];
      q.nub = [
        [-0.9, 0],
        [-0.7, 0],
      ];
      Object.assign(e, { x: t < 0.25 ? 3.7 : 2.9, y: hard ? 2.3 : 2.7, lid: -0.3, pupil: 0.6, bend: 0.7, quick: 0.8 });
      break;
    }
    case SNAP: {
      // pulls back, snaps, chews nothing
      const k = Math.floor(t * 6) % 3;
      Object.assign(q, {
        lean: pick([0.04, 0.3, -0.06], k),
        y: pick([0, 0.22, 0], k),
        chest: pick([0.1, 0.24, -0.12], k),
      });
      Object.assign(q, {
        high: pick([0.92, 1.08, 0.86], k),
        wide: pick([1.06, 0.95, 1.1], k),
        long: pick([0.95, 1.06, 1.03], k),
      });
      Object.assign(q, {
        open: pick([0.9, 1.3, 0.0], k),
        curl: 1,
        puff: pick([0.5, 1.1, 0.7], k),
        trail: pick([0.1, 0.2, -0.2], k),
      });
      q.x = pick([-0.15, 0.1, 0.05], k);
      q.fist = [fist(0.2, k === 1 ? 0.8 : 0, k === 1 ? 0.6 : 0), fist(k === 1 ? 0.35 : 0, 0, 0, 0.1)];
      if (s.isGone)
        // far in after him, as far as it goes
        Object.assign(e, {
          x: 3.4 + pick([0, 0.5, 0.75], k),
          y: 1.0 + (n % 2) * 0.05,
          lid: k === 2 ? 0.7 : 0,
          low: k === 2 ? 0.7 : 0.4,
          brow: -0.3,
          pupil: 1.4,
          bend: 0.5,
          wave: 0.35,
        });
      else
        Object.assign(e, {
          x: 2.4 + 0.3 * k,
          y: clamp(s.dy + 1.9, 3.1, 5) + pick([0, 0.25, -0.2], k),
          lid: pick([0.1, -0.1, 0.35], k),
          low: 0.35,
          brow: -0.55,
          pupil: 0.65,
          roll: pick([0.1, 0.2, -0.2], k),
          bend: 0.8,
        });
      break;
    }
    case PANT: {
      // slumped, tongue out. The bellows do the work: in (two drawings), out (four). Its eye hangs over the ground and looks up at him: please?
      const k = n % 7,
        full = pick([0.55, 1, 0.92, 0.6, 0.3, 0.1, 0.05], k),
        look = t > 1 && n % 40 < 26;
      Object.assign(q, { high: 0.72 + 0.1 * full, wide: 1.16 - 0.06 * full, long: 1.04, lean: -0.05, chest: -0.12 });
      Object.assign(q, {
        open: 0.72 + 0.16 * full,
        puff: 0.05 + 1.2 * full,
        trail: 0.1 - 0.2 * full,
        belly: 0.6 + full,
      });
      Object.assign(q, { loll: t < 0.12 ? 0.6 : 1, wag: pick([0.1, 0, -0.1, -0.05, 0.1, 0.22, 0.2], k), tail: 0.2 });
      q.fist = [fist(-0.12, 0, 0, 0.25, 0.2), fist(0.5, 0, 0, 0.25, 0.1)];
      Object.assign(e, {
        x: 2.95,
        y: 1.02 + 0.08 * full,
        lid: look ? 0.12 : 0.62,
        low: 0.4,
        brow: 0.5,
        pupil: 1.3,
        roll: -0.3,
        bend: 1.25,
        at: look ? 'him' : 'us',
      });
      break;
    }
    case EAT:
      if (t < 0.45) {
        Object.assign(q, { lean: -0.14, x: 0.15, chest: -0.25, open: 1.1, high: 0.95, puff: 0.3, trail: 0.2 });
        q.fist = [fist(0.3), fist(-0.2)];
        Object.assign(e, { x: 2.8, y: 2.4, lid: -0.3, pupil: 1.6, at: 'food', bend: 0.6 });
      } else {
        // it chews with its whole body
        const k = two(3);
        Object.assign(q, {
          high: k ? 0.95 : 0.87,
          wide: k ? 1.03 : 1.08,
          open: k ? 0.24 : -0.05,
          skew: k ? 0.12 : -0.1,
        });
        Object.assign(q, {
          lean: k ? 0.03 : -0.02,
          chest: k ? 0.05 : -0.04,
          puff: 0.5 + 0.25 * k,
          belly: 0.5 + 0.5 * k,
        });
        Object.assign(e, {
          x: 2.4,
          y: 3.6 + 0.08 * k,
          lid: 0.42,
          low: 0.55,
          brow: 0.12,
          roll: 0.22,
          at: 'us',
          bend: 0.95,
        });
        if (t < 0.6) Object.assign(e, { lid: 0.95, low: 0.95 });
      }
      break;
    case GULP: {
      // head back, down it goes, and it is content
      const k = t < 0.3 ? 0 : t < 0.6 ? 1 : 2;
      Object.assign(q, {
        lean: pick([0.24, -0.04, 0], k),
        chest: pick([0.3, -0.12, 0], k),
        high: pick([1.06, 0.82, 0.96], k),
      });
      Object.assign(q, {
        wide: pick([0.95, 1.16, 1.04], k),
        open: pick([0.6, -0.05, 0.05], k),
        belly: pick([0, 1.6, 0.8], k),
      });
      q.puff = pick([0.2, 1.1, 0.6], k);
      if (k === 0) Object.assign(e, { x: 2.2, y: 3.9, lid: 0.95, low: 0.95 });
      else Object.assign(e, { x: 2.4, y: 3.6, lid: 0.42, low: 0.55, brow: 0.12, roll: 0.22, at: 'us' });
      break;
    }
    case GAG: {
      const k = two(2);
      Object.assign(q, { lean: k ? -0.12 : 0.04, chest: k ? -0.3 : 0.15, high: k ? 0.86 : 1.0, wide: k ? 1.08 : 0.98 });
      Object.assign(q, {
        open: k ? 1.2 : 0.4,
        loll: k ? 0.75 : 0.35,
        puff: k ? 0 : 1.2,
        belly: k ? 0 : 1.5,
        press: k ? 0.88 : 1,
      });
      q.fist = [fist(0.3, 0, 0, 0.1, 0.1), fist(0.15, 0, 0, 0.1, 0.1)];
      Object.assign(e, { x: 2.6, y: 3.4 + 0.35 * k, lid: -0.35, pupil: 0.4, at: 'us', bend: 1.0 });
      break;
    }
    case FLAT: {
      // as flat as a dish, then a shiver. Only the eye still stands, and it sways
      const first = t < 0.2;
      Object.assign(q, {
        high: (first ? 0.17 : 0.2) + (t > 1.2 && n % 2 ? 0.015 : 0),
        wide: first ? 1.6 : 1.45,
        long: first ? 1.4 : 1.28,
      });
      Object.assign(q, { open: 0.35, puff: 0, loll: 0.9, wag: 0.3 });
      q.fist = [fist(0.75, 0, 0, 1, 0.45), fist(0.55, 0, 0, 1, 0.4)];
      Object.assign(e, {
        x: 2.35 + 0.25 * Math.sin(n * 0.7),
        y: 1.95,
        lid: t < 0.3 ? -0.35 : 0.3,
        low: 0.2,
        pupil: t < 0.3 ? 0.4 : 0.8,
        brow: 0.4,
        roll: 0.35 * Math.sin(n * 0.7),
        at: 'us',
        bend: 0.75,
        lead: 0,
      });
      break;
    }
    case PEEL: {
      // the middle comes loose first; then it pops up too high, and settles with a shudder
      const k = t / SECONDS.peel,
        odd = n % 2;
      if (k < 0.3) Object.assign(q, { high: 0.3 + k, wide: 1.35, long: 1.2, puff: 0.1, open: 0.3 });
      else if (k < 0.65)
        Object.assign(q, { high: 1.28, wide: 0.78, long: 0.86, y: 0.12, open: 0.9, puff: 1.2, chest: 0.12 });
      else
        Object.assign(q, {
          high: odd ? 0.93 : 1.05,
          wide: odd ? 1.08 : 0.96,
          lean: odd ? 0.06 : -0.05,
          skew: odd ? 0.2 : -0.2,
          puff: odd ? 1 : 0.3,
        });
      q.fist = k < 0.3 ? [fist(0.6, 0, 0, 0.8, 0.35), fist(0.45, 0, 0, 0.8, 0.3)] : [fist(0), fist(-0.1)];
      const shut = n % 6 < 2;
      Object.assign(e, {
        x: 1.8,
        y: 2 + 1.7 * clamp(k, 0, 1),
        lid: shut ? 0.9 : 0.1,
        low: shut ? 0.9 : 0.1,
        roll: odd ? 0.2 : -0.2,
      });
      break;
    }
    case WEDGE:
      wedge(s, q, e);
      break;
  }
  return { q, e };
}

/**
 * Too big for the crack. It hits the rock and flattens against it; heaves twice, everything it has behind one eye; finds that it is stuck; and tries once more, because he is right there.
 * The rock stands 2.1 ahead of its middle, the crack is low: so the head goes down and the mouth is pushed sideways against the stone.
 */
function wedge({ b, n, peep }: Scene, q: Pose, e: Look) {
  const t = b.t,
    k = n % 2,
    since = (at: number) => t - at;
  // how it stands between the pushes: head down, shoulders against the rock
  Object.assign(q, { x: -0.1, lean: -0.1, high: 0.84, wide: 1.1, long: 0.96, chest: -0.3, press: 0.94, rise: -0.08 });
  Object.assign(q, { open: 0.5, skew: 0.3, curl: 0.6, puff: 0.75, trail: -0.1, belly: 0.5 });
  // one fist on the ground, the other up against the stone
  q.fist = [fist(0.34, 0.02, 0.1, 0.1, 0.12), fist(0.52, 0.85, 1.1, 0.25, 0.05)];
  Object.assign(e, {
    x: peep.x,
    y: peep.y,
    z: 1.4,
    lid: 0,
    low: 0.2,
    pupil: 1.3,
    bend: 0.12,
    lead: 0.3,
    at: 'on',
    quick: 1,
    // all of it goes into the one eye: it fills the hole, as it does in the cave a moment later
    swell: 1.42,
  });
  /** digging with the little ones: they never reach */
  const dig = (fast: number) => {
    const j = Math.floor(n / fast) % 2;
    q.nub = [
      [j ? 1.5 : -0.5, j ? 0.16 : 0],
      [j ? -0.4 : 1.4, j ? 0 : 0.16],
    ];
    q.tail = j ? 0.35 : -0.3;
  };
  if (t < WEDGED.heave) {
    // the slam: three drawings like a cushion, then it springs back a little and settles
    const d = Math.floor(since(WEDGED.slam) * 12);
    if (d < 1) {
      Object.assign(q, {
        x: 0.05,
        lean: 0.02,
        press: 0.56,
        high: 1.1,
        wide: 1.26,
        long: 0.9,
        open: 1.1,
        puff: 0.1,
        trail: -0.55,
      });
      q.fist = [fist(0.45, 0.35, 0.8, 0.5, 0.3), fist(0.55, 0.95, 1.1, 0.5, 0.2)];
    } else if (d < 3) {
      Object.assign(q, {
        x: 0.02,
        press: 0.64,
        high: 1.03,
        wide: 1.22,
        long: 0.92,
        open: 0.25,
        puff: 0,
        trail: -0.4 + 0.3 * k,
      });
      q.fist = [fist(0.42, 0.25, 0.7, 0.4, 0.28), fist(0.55, 0.9, 1.1, 0.45, 0.2)];
    } else Object.assign(q, { x: -0.22, press: 0.98, high: 0.9, open: 0.6, puff: 0.7 });
    q.nub = [
      [1.6, 0.25],
      [1.3, 0.3],
    ];
  } else if (t < WEDGED.stuck) {
    // a heave: back on its rump and a breath, fins full; then all of it, and it trembles; then it gives way
    const second = t >= WEDGED.again,
      from = second ? WEDGED.again : WEDGED.heave,
      long = (second ? WEDGED.stuck : WEDGED.again) - from,
      p = since(from) / long;
    if (p < 0.28) {
      Object.assign(q, {
        x: -0.36,
        lean: 0.04,
        high: 0.8,
        long: 0.92,
        wide: 1.14,
        press: 1,
        chest: -0.3,
        open: 0.85,
        puff: 1.35,
        belly: 1.6,
      });
      q.fist = [fist(0.1, 0, 0, 0.15, 0.12), fist(0.46, 0.8, 1.0, 0.1)];
      q.nub = [
        [-0.8, 0],
        [-0.6, 0],
      ];
    } else if (p < 0.8) {
      const hard = second ? 1.3 : 1;
      Object.assign(q, {
        x: 0.06 + 0.03 * k,
        lean: -0.16,
        high: 0.8 - 0.04 * hard + 0.02 * k,
        long: 1.06,
        wide: 1.1 + 0.03 * k,
        press: 0.8 - 0.06 * hard,
        chest: -0.4 + 0.03 * k,
        rise: -0.1,
        open: k ? 0.12 : 0.2,
        skew: 0.42 + 0.08 * k,
        curl: 1.2,
        // flapping with the effort
        puff: k ? 0.95 : 0.2,
        trail: k ? 0.2 : -0.15,
      });
      q.fist = [fist(0.3 + 0.05 * k, 0, 0.15, 0.3, 0.16), fist(0.56, 0.95 + 0.05 * k, 1.15, 0.35, 0.05)];
      dig(second ? 1 : 2);
      e.shiver = 0.6;
      e.wave = 0.3;
      e.pupil = 0.8;
    } else {
      Object.assign(q, {
        x: -0.16,
        high: 0.78,
        open: 0.8,
        puff: 0.1,
        loll: second ? 0.35 : 0.1,
        belly: 1.2,
        skew: 0.15,
      });
      q.fist[0] = fist(0.3, 0, 0, 0.3, 0.15);
      e.shiver = 0.3;
    }
  } else if (t < WEDGED.lunge) {
    // hm. It does not go in. It does not go out either. It stops. It looks. It pulls, very gently
    const p = since(WEDGED.stuck) / (WEDGED.lunge - WEDGED.stuck);
    if (p < 0.4) Object.assign(q, { x: -0.16, high: 0.84, open: 0.06, skew: 0.06, curl: 0, puff: 0.6, belly: 0.4 });
    else {
      const tug = pick([0, 0.6, 1, 0.5], Math.floor((p - 0.4) * 11));
      Object.assign(q, {
        x: -0.18 - 0.2 * tug,
        long: 1 + 0.06 * tug,
        high: 0.86,
        open: 0.1,
        skew: -0.1 * tug,
        curl: 0,
        puff: 0.6 - 0.2 * tug,
      });
      Object.assign(q, { lean: 0.02 * tug, chest: -0.36 });
      q.nub = [
        [-0.5 * tug, 0],
        [0, 0],
      ];
    }
    q.fist = [fist(0.3, p > 0.55 && p < 0.8 ? 0.16 : 0, 0, 0.05, 0.12), fist(0.5, 0.75, 1.0, 0.1, 0.05)];
    Object.assign(e, { lid: 0.08, brow: 0.5, pupil: 1.4 });
  } else if (t > WEDGED.end + 0.35) {
    // that was all it had. It hangs in the crack, breathes, and looks after him
    const c = n % 9,
      full = pick([0.4, 0.9, 1, 0.8, 0.55, 0.3, 0.15, 0.05, 0], c);
    Object.assign(q, { x: -0.1, high: 0.74 + 0.07 * full, wide: 1.16 - 0.04 * full, press: 0.94, chest: -0.32 });
    Object.assign(q, {
      open: 0.5 + 0.12 * full,
      skew: 0.14,
      curl: 0,
      loll: 0.8,
      puff: 0.05 + 0.85 * full,
      belly: full,
    });
    q.fist = [fist(0.25, 0, 0, 0.35, 0.2), fist(0.5, 0.3, 0.6, 0.2, 0.1)];
    Object.assign(e, { lid: n % 37 < 2 ? 0.95 : 0.42, low: 0.35, brow: 0.7, pupil: 1.5, roll: -0.2 });
  } else {
    // but he is right there
    const d = Math.floor(since(WEDGED.lunge) * 12);
    if (d < 2) {
      Object.assign(q, {
        x: -0.42,
        lean: 0.06,
        high: 0.78,
        wide: 1.14,
        press: 1,
        chest: -0.26,
        open: 1.0,
        puff: 1.35,
        belly: 1.4,
      });
      q.fist = [fist(0.05, 0, 0, 0.1, 0.12), fist(0.42, 0.8, 0.9, 0.1)];
      q.nub = [
        [-1, 0],
        [-1, 0],
      ];
    } else {
      const j = d < 4;
      Object.assign(q, {
        x: j ? 0.16 : 0.08 + 0.03 * k,
        lean: -0.2,
        high: j ? 0.72 : 0.78,
        long: 1.1,
        wide: 1.16 + 0.03 * k,
        press: j ? 0.64 : 0.7,
        chest: -0.42,
        open: j ? 1.25 : 0.15 + 0.1 * k,
        skew: 0.55,
        curl: 1.4,
        puff: k ? 1.25 : 0.3,
        trail: k ? 0.25 : -0.3,
        tail: k ? 0.5 : -0.4,
      });
      q.fist = [fist(0.4, 0.05 * k, 0.2, 0.45, 0.24), fist(0.6, 1.0 + 0.06 * k, 1.2, 0.45, 0.1)];
      dig(1);
      e.shiver = 0.8;
      e.wave = 0.42;
      Object.assign(e, { lid: -0.3, pupil: 1.5 });
      // missed him: it winces, but never shuts it on the bare stalk
      if (t > WEDGED.end - 0.17) Object.assign(e, { lid: 0.62, low: 0.62, brow: -0.6, shiver: 0.4 });
    }
  }
  // flat only in the slam. Otherwise a heavy sack that leans on the rock, its mouth to us and never under its arm
  if (t < WEDGED.heave) return;
  q.high += 0.17;
  q.chest *= 0.4;
  q.fist[0][0] -= 0.42;
  if (t < WEDGED.stuck || t >= WEDGED.lunge) q.open = Math.max(q.open, 0.5);
}
