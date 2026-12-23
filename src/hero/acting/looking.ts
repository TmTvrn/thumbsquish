/** What he looks at: each eye by itself, and never all of them at once. */
import type { Spot } from '../../core/level';
import type { World } from '../../core/world';
import { delta, walkR } from '../../core/geometry';
import { clamp, sstep } from '../body/skeleton.js';
import { L, M, R } from './performance.js';
import { eyeInfo } from '../body/rig.js';
import { MODEL, handAt, OPEN } from './words';
import type { Actor } from './state';

/** What catches his eye: [from how far, how much]. */
const NOTICE: Record<string, [number, number]> = {
  friend: [5, 3],
  finial: [9, 5],
  print: [3.4, 2.6],
  check: [2.5, 1],
  thumb: [9, 6],
  needle: [2.4, 2.2],
  wire: [3, 2.4],
  pedal: [4, 1],
  sponge: [2, 0.8],
};
/** Something he looks at, and where it is from his chest, in units. */
export interface Seen {
  x: number;
  y: number;
  kind: string;
  id: string;
}
export type Looking = ReturnType<typeof createLooking>;

export function createLooking(a: Actor) {
  const { G, S, random, mouth, put, fingers, gaze } = a;

  /** What deserves a look just now: what the story points at, then his own clay in the air, then the best of what is near. */
  function notice(w: World): Seen | null {
    const h = w.hero,
      s = w.level.shells[h.shell],
      radius = walkR(s, h.y),
      to = (o: Spot, dy: number) => ({ x: delta(s, o.u, h.u) * radius, y: o.y + dy - h.y - 0.7 });
    if (h.look && h.look.shell === h.shell) return { ...to(h.look, 0.4), kind: 'look', id: 'look' };
    for (const l of w.chunks)
      if (l.shell === h.shell && (l.state === 'fly' || l.state === 'home')) {
        const p = to(l, 0.1);
        return { ...p, kind: 'chunk', id: 'chunk' + l.id };
      }
    let best: Seen | null = null,
      bestPull = 0;
    for (const t of w.things) {
      const { kind, id } = t.def,
        [reach, pull] = NOTICE[kind] ?? [0, 0];
      if (!reach || t.shell !== h.shell || Math.abs(t.y - h.y) > 9 || (kind === 'print' && t.on)) continue;
      const at = to(t, kind === 'friend' ? 0.6 : 0.4),
        far = Math.sqrt(at.x * at.x + at.y * at.y);
      if (far < reach && pull / (1 + far) > bestPull) {
        bestPull = pull / (1 + far);
        best = { ...at, kind, id };
      }
    }
    return best;
  }
  /** Everyone looks at the same thing, but not at the same time, and one of them is always checking something else. */
  function look(w: World, dt: number, k: number, calm: boolean) {
    const h = w.hero,
      t = notice(w),
      ahead = h.face * (calm ? 0.35 : 0.62);
    if ((t ? t.id : null) !== S.targetId) {
      S.targetId = t ? t.id : null;
      S.targetFor = 0;
      if (t && calm) for (const q of S.wander) q.t = Math.min(q.t, 0.1);
    }
    S.target = t;
    S.targetFor += dt;
    for (let i = 0; i < 3; i++) {
      const W = S.wander[i];
      W.t -= dt;
      if (W.t <= 0) {
        W.t = 0.5 + random() * (i === 0 ? 1.2 : 2.4);
        W.a = (random() - 0.5) * (i === 0 ? 1.5 : 0.7);
        W.b = (random() - 0.45) * 0.5;
        W.off = random() < [0.4, 0.12, 0.22][i];
      }
      let a = ahead + W.a * (calm ? 0.8 : 0.25),
        b = W.b * (calm ? 0.8 : 0.3) - 0.03;
      if (t && S.targetFor > [0.0, 0.34, 0.17][i] && !(W.off && S.targetFor > 1 && calm)) {
        const ey = eyeInfo[i].c[1] * MODEL * k;
        a = clamp(Math.atan2(t.x - eyeInfo[i].c[0] * MODEL * k, 1.1), -0.95, 0.95);
        b = clamp(Math.atan2(t.y + 0.7 - ey, 1.2 + Math.abs(t.x) * 0.6), -0.4, 0.5);
      } else if (W.off && calm) {
        a = 0;
        b = 0;
      } // this one is looking at you
      gaze(i, a, b);
    }
    return t;
  }
  /** A ledge above him that is out of reach: how far along, and which one. */
  function overhead(w: World) {
    const h = w.hero,
      s = w.level.shells[h.shell],
      radius = walkR(s, h.y);
    let best: { x: number; id: string } | null = null,
      lowest = 1e9;
    for (const l of s.ledges) {
      if (l.id === h.on || l.group) continue;
      const n = l.path.length - 1,
        a = delta(s, l.path[0][0], h.u) * radius,
        b = delta(s, l.path[n][0], h.u) * radius,
        dy = l.path[0][1] - h.y;
      if (dy < 2 || dy > 5.5 || a > b || a > 1.2 || b < -1.2 || dy > lowest) continue;
      lowest = dy;
      best = { x: clamp(0, a, b), id: l.id };
    }
    return best;
  }
  /** A wire that cuts: he leans away from it, and one eye does not let go of it, whatever the rest of him is doing. */
  function waryOfWire(w: World) {
    const h = w.hero,
      s = w.level.shells[h.shell];
    let x = 0,
      y = 0,
      d = 2.5;
    for (let i = 0; i < w.things.length; i++) {
      const q = w.things[i];
      if (q.def.kind !== 'wire' || q.shell !== h.shell || Math.abs(q.y - h.y) > 2) continue;
      const a = delta(s, q.u, h.u) * walkR(s, h.y),
        r = Math.sqrt(a * a + (q.y - h.y) ** 2);
      if (r < d) {
        d = r;
        x = a;
        y = q.y - h.y;
      }
    }
    if (d >= 2.5) return;
    const f = Math.sign(x) || h.face,
      n = f > 0 ? 2 : 0,
      o = 2 - n,
      e = sstep(2.5, 1.7, d),
      calm = h.on && Math.abs(h.vx) < 0.6 && h.squash < 0.5;
    gaze(n, clamp(Math.atan2(x, 0.9), -0.95, 0.95), clamp((y - 0.4) * 0.6, -0.7, 0.4));
    const E = G.eye[n];
    E.up = 92;
    E.lo = 88;
    E.ball = 1 + 0.28 * e;
    E.pupil = -0.5 * e;
    S.blink[n] = Math.max(S.blink[n], 0.5);
    G.stalk[n].len += 0.3 * e;
    G.stalk[n].fz += f * 0.12 * e;
    if (!calm) {
      G.side -= f * 0.14 * e;
      return;
    }
    S.fid = null;
    S.nextFid = 1;
    const c = S.clock % 2.6;
    G.side = -f * 0.34 * e;
    G.sy *= 1 + 0.05 * e;
    for (let i = 0; i < 3; i++) if (i !== n) G.stalk[i].fz -= f * 0.3 * e;
    if (c < 1.5) {
      gaze(1, -f * 0.85, -0.25);
      gaze(o, f * 0.85, 0.25);
    } else {
      gaze(1, 0, 0);
      gaze(o, 0, 0.05);
    } // the other two look at each other, and then at us
    const j = f > 0 ? 1 : 0;
    put(0, L.hug);
    put(1, R.hug);
    put(j, handAt(j, f * 1.9, 2.4, 1.5, [f * 0.35, 0.9, 0.1], [f * 0.9, 0, 0.3]));
    fingers(j, OPEN, 0.2);
    mouth(M.press);
    if (e > 0.6) mouth(M.fret, 0.6);
  }
  /** Never all three together, and rarely: seen from afar a shut eye is only a purple ball. */
  function blinking(dt: number) {
    if (S.eyesWide) {
      S.eyesWide = false;
      for (let i = 0; i < 3; i++) S.blink[i] = Math.max(S.blink[i], 0.5 + i * 0.9);
    } else
      for (let i = 0; i < 3; i++) {
        S.blink[i] -= dt;
        if (S.blink[i] < 0) {
          if (S.blink[i] < -0.12) S.blink[i] = 2.6 + random() * 5;
          else if (G.eye[i].up > 30) {
            G.eye[i].up = -8;
            G.eye[i].lo = 8;
            G.eye[i].s *= 0.92;
          }
        }
      }
  }

  return { look, overhead, waryOfWire, blinking };
}
