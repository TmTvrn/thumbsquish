/** How it begins, as the rules see it: he stands there beside his own name, a big foot comes down on him, he pops back into shape, and off he goes. Drawn by ../title.ts. */
import type { World } from '../../core/world';
import { emit, mindOf, setMode } from '../../rules/mind';

/** Where he stands. */ export const AT = -5.6;
/** Seconds: the shadow, the foot down, up again, and he is his own master. */
export const SHADOW = 1.1,
  DOWN = 2.1,
  UP = 3.1,
  FREE = 3.35,
  OVER = 4.6;
/** How far along it is, in seconds. 0: there is none, or not any more. */
export const openingOf = (w: World) => w.flags.opening ?? 0;

export function beginOpening(w: World) {
  w.flags.opening = 0.001;
  Object.assign(w.hero, { shell: 'canyon', u: AT, y: 0.06, vx: 0, vy: 0, face: -1, mode: 'held', on: 'ground' });
}
export function opening(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    was = openingOf(w);
  if (!was) return;
  const { prev } = mindOf(w),
    /** who is in a hurry gets it faster */ rate = was < FREE && (prev.jump || Math.abs(prev.x) > 0.5) ? 2.5 : 1,
    t = (f.opening = was + dt * rate),
    now = (at: number) => was < at && t >= at,
    at = { shell: 'canyon', u: AT, y: 0 };
  w.shot = t < OVER - 0.9 ? { shell: 'canyon', u: -8.75, y: 2.5, view: 19, rate: 2.6, cut: was < 0.01 } : null;
  if (t < FREE) {
    h.mode = 'held';
    h.u = AT;
    h.look = t > SHADOW && t < DOWN ? { shell: 'canyon', u: AT - 0.4, y: 7 } : null;
  }
  if (now(SHADOW)) w.events.push({ type: 'creak', id: 'giant-warn', ...at });
  if (now(DOWN)) {
    h.act = 'pressed';
    f.thump = (f.thump ?? 0) + 1;
    w.events.push({ type: 'thump', id: 'giant', power: 1, ...at }, { type: 'splat', power: 1, ...at });
  }
  if (now(FREE)) {
    h.act = null;
    h.on = null;
    h.look = null;
    h.face = 1;
    h.vy = 7.5;
    setMode(h, 'air');
    emit(w, 'peel', h, { power: 1 });
  }
  if (t >= OVER || h.shell !== 'canyon') {
    f.opening = 0;
    w.shot = null;
  }
}
