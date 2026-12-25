/** How it begins (`begin-1`, The Squish Wake-Up): ten wordless seconds in the canyon using existing acting (pressed/flat, peel, blink). Any key cuts it short at once. */
import type { Input } from '../../../core/input';
import { clamp } from '../../../core/math';
import type { World } from '../../../core/world';
import { emit, mindOf, setMode } from '../../../rules/mind';
import { openingOf } from '../../level/opening';

/** Total length of the opening beat, and its four moments (seconds). */
export const START_LEN = 10;
export const PEEL_AT = 2.8;
export const LOOK_R = 4.5;
export const TROT_AT = 6.0;
export const EASE_AT = 8.4;

/** True when the player is pressing any movement or action control. */
export const anyInput = (i: Input) =>
  Math.abs(i.x) > 0.1 || Math.abs(i.y) > 0.1 || i.jump || i.squash || i.throw || i.call;

/** How far into the wake-up beat we are (seconds). 0 when inactive. */
export const startOf = (w: World) => w.flags.start ?? 0;

/** Begin the 10-second Squish Wake-Up right where he starts in the canyon. */
export function beginStart(w: World) {
  const h = w.hero;
  w.flags.start = 0.001;
  w.flags.startDone = 0;
  Object.assign(h, {
    shell: 'canyon',
    vx: 0,
    vy: 0,
    face: 1,
    mode: 'held',
    on: 'ground',
    act: 'pressed',
    squash: 1,
    look: null,
  });
}

/** Cut the opening beat short immediately and hand full control back to the player. */
export function cutStart(w: World) {
  const h = w.hero,
    was = startOf(w);
  w.flags.start = 0;
  w.flags.startDone = 1;
  w.shot = null;
  h.look = null;
  if (h.act === 'pressed') h.act = null;
  h.squash = 0;
  if (was > 0 && was < PEEL_AT) {
    h.on = null;
    h.vy = Math.max(h.vy, 3.2);
    setMode(h, 'air');
    emit(w, 'peel', h, { power: 0.7 });
  } else if (h.mode === 'held') {
    setMode(h, h.on ? 'ground' : 'air');
  }
}

/** Advance the canyon wake-up beat by dt seconds. Safe to call every frame from canyon/index.ts or tests. */
export function startBeat(w: World, dt: number) {
  const h = w.hero;
  if (h.shell !== 'canyon') {
    if (startOf(w) > 0) {
      w.flags.start = 0;
      if (w.shot?.shell === 'canyon') w.shot = null;
    }
    return;
  }
  // Never fight the existing title-foot opening when it is active
  if (openingOf(w) > 0) return;

  const { prev } = mindOf(w);
  if (!startOf(w)) {
    if (w.flags.startDone) return;
    // Auto-start only on a genuine fresh canyon arrival at start.u (-4) with no keys held
    if (w.t < 0.25 && Math.abs(h.u + 4) < 0.35 && !anyInput(prev)) {
      beginStart(w);
    } else {
      w.flags.startDone = 1;
      return;
    }
  }

  // Any key cuts the opening short immediately
  if (anyInput(prev)) {
    cutStart(w);
    return;
  }

  const was = startOf(w),
    t = (w.flags.start = was + dt),
    now = (at: number) => was < at && t >= at;

  if (t >= START_LEN) {
    w.flags.start = 0;
    w.flags.startDone = 1;
    h.look = null;
    w.shot = null;
    if (h.mode === 'held') setMode(h, h.on ? 'ground' : 'air');
    return;
  }

  // ---- Beat 1 (0 .. 2.8s): squished flat as a pancake in the noon canyon clay
  if (t < PEEL_AT) {
    h.mode = 'held';
    h.act = 'pressed';
    h.squash = 1;
    h.vx = 0;
    h.vy = 0;
    h.face = 1;
    h.look = t > 1.3 && t < 2.5 ? { shell: 'canyon', u: h.u - 0.5, y: 6.5 } : null;
    w.shot = { shell: 'canyon', u: h.u + 0.55, y: h.y + 1.35, view: 11.2, rate: 3.0, cut: was < 0.02 };
    return;
  }

  // ---- Beat 2 (2.8 .. 6.0s): peels himself up and blinks nervously left and right
  if (now(PEEL_AT)) {
    h.act = null;
    h.squash = 0.25;
    h.on = null;
    h.vy = 5.4;
    h.face = 1;
    setMode(h, 'air');
    emit(w, 'peel', h, { power: 0.9 });
  }

  if (t < TROT_AT) {
    if (t > 3.3 && t < LOOK_R) {
      h.face = -1;
      h.look = { shell: 'canyon', u: h.u - 4.5, y: 2.2 };
    } else if (t >= LOOK_R) {
      h.face = 1;
      h.look = { shell: 'canyon', u: -1.8, y: 2.5 };
    }
  } else if (t < EASE_AT) {
    // ---- Beat 3 (6.0 .. 8.4s): cautious little trot forward toward the first amber cap
    h.face = 1;
    h.look = { shell: 'canyon', u: -2.5, y: 2.6 };
    h.vx = h.on && h.u < -3.3 ? 1.5 : 0;
  } else {
    // ---- Beat 4 (8.4 .. 10.0s): eager glance up at the hanging dish & seamless handoff
    h.face = 1;
    h.vx = 0;
    h.look = { shell: 'canyon', u: -2.4, y: 2.9 };
  }

  // Smooth camera glide out into the normal playing frame, releasing at 9.0s with no cut
  if (t < 9.0) {
    const k = clamp((t - PEEL_AT) / (9.0 - PEEL_AT), 0, 1);
    w.shot = {
      shell: 'canyon',
      u: h.u + 0.55 + 1.15 * k,
      y: 1.4 + 0.85 * k,
      view: 11.2 + 5.6 * k,
      rate: 2.2,
    };
  } else {
    w.shot = null;
  }
}
