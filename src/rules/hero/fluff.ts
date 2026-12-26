/**
 * Clay is sticky. Where loose wool lies about (things of kind 'wool'), moving through it makes him a ball of fluff:
 *   he sinks slowly, slower still with jump held, and the less clay he has with him the slower;
 *   wind carries him (flags `windx`, `windy`, in units a second, set by the place he is in);
 *   he cannot slam: pressing in the air shakes the fluff off, and so does pressing flat, a low roof, or water.
 * `flags.fluff` is how much of it he wears, 0..1. A level without wool in it never gets here.
 */
import { clamp, mix } from '../../core/math';
import type { Level, ThingDef } from '../../core/level';
import type { World } from '../../core/world';
import { emit, type Mind } from '../mind';
import type { Move } from './body';

export const FLUFF = {
  /** Units he must come through wool until he is round. */ fill: 1.5,
  /** How deep wool lies. */ deep: 1.1,
  /** How fast he sinks with jump held: as one pinch, and whole. */ float: [1.15, 1.65] as const,
  /** Without: so many times that. */ letGo: 2.5,
  /** How fast a fall is caught, a second. */ caught: 34,
  /** He flies no faster than this by himself. */ steer: 4.2,
  /** From here on it bears him: a net of threads holds him, and he is seen as a ball. */ round: 0.5,
};
const wool = new WeakMap<Level, ThingDef[]>();
const woolOf = (w: World) => {
  let some = wool.get(w.level);
  if (!some) wool.set(w.level, (some = w.level.things.filter((t) => t.kind === 'wool')));
  return some;
};
export const fluffOf = (w: World) => w.flags.fluff ?? 0;
export const isRound = (w: World) => fluffOf(w) >= FLUFF.round;
/** 1: a single pinch, 0: whole. */
const lightness = (size: number) => 1 - clamp((size - 1) / 12, 0, 1);
/** How fast he sinks, all fluff. */
export const sinkOf = (size: number, held = true) =>
  mix(FLUFF.float[1], FLUFF.float[0], lightness(size)) * (held ? 1 : FLUFF.letGo);
/** How much of a wind takes him along: sideways in the air, sideways on his feet, and up. */
export const windOn = (size: number, fluff: number) => {
  const l = lightness(size);
  return {
    air: mix(0.1 + 0.25 * l, 0.6 + 0.4 * l, fluff),
    ground: mix(0.3 * l * l, 0.55 + 0.4 * l, fluff),
    up: fluff * (0.3 + 0.7 * l),
  };
};

/** Off with it, all at once. Returns whether there was any. */
export function shed(w: World, how = 'shake'): boolean {
  const had = fluffOf(w);
  if (had) w.flags.fluff = 0;
  if (had < 0.2) return false;
  emit(w, 'shed', w.hero, { power: had, id: how });
  return true;
}
/** Picking it up and losing it. Once a step, when he has been pressed flat or not. */
export function gather(w: World, m: Mind, q: Move) {
  const some = woolOf(w),
    h = w.hero;
  if (!some.length) return;
  if (h.squash >= 0.98 || m.swimming || q.inSlip) {
    shed(w, m.swimming || q.inSlip ? 'wet' : 'press');
    return;
  }
  const had = fluffOf(w);
  if (had >= 1 || !q.isFree) return;
  for (const t of some) {
    if (t.shell !== h.shell || Math.abs(h.u - t.u) > (t.w ?? 2) / 2 + 0.1) continue;
    if (h.y > t.y + FLUFF.deep || h.y + q.height < t.y - 0.1) continue;
    const now = Math.min(1, had + (Math.hypot(h.vx, h.on ? 0 : h.vy) * q.dt) / FLUFF.fill);
    w.flags.fluff = now;
    if (Math.floor(now * 4) > Math.floor(had * 4)) emit(w, 'fluff', h, { power: now, id: t.id });
    return;
  }
}
/** How fast the air takes him along sideways. */
export function drift(w: World, grounded: boolean): number {
  const x = w.flags.windx;
  if (!x) return 0;
  const k = windOn(w.hero.size, fluffOf(w));
  return x * (grounded ? (w.hero.squash > 0.5 ? 0 : k.ground) : k.air);
}
/** The speed he would fall with, `vy`, and what the fluff and the wind make of it. `before`: how fast he was a step ago. */
export function hover(w: World, q: Move, before: number, vy: number, rounded = fluffOf(w)): number {
  if (!rounded) return vy;
  const { size } = w.hero,
    sink = sinkOf(size, q.input.jump),
    to = (w.flags.windy ?? 0) * windOn(size, 1).up - sink,
    // half a coat only brakes half
    goal = rounded >= FLUFF.round ? to : mix(-13, to, rounded / FLUFF.round);
  if (vy >= goal) return vy;
  if (before >= goal) return goal;
  return Math.min(goal, before + FLUFF.caught * q.dt);
}
