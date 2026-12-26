/** What the salt country is made of, for the rules: white that lies, breathes or falls; salt so sharp that only shell stands it; and short words for the ground. */
import type { Block, Ledge, ThingDef } from '../../core/level';
import type { World } from '../../core/world';
import { clamp, smooth } from '../../core/math';
import { hurt } from '../../rules';
import { T, scaleOf } from '../../rules/tuning';
import { ledge, wall } from '../level/stretch';

/** Level ground from a to b. */
export const flat = (id: string, a: number, b: number, y: number, more: Partial<Ledge> = {}): Ledge =>
  ledge(
    id,
    [
      [a, y],
      [b, y],
    ],
    more,
  );
/** Salt crust: it bears him for a moment. */
export const crust = (id: string, a: number, b: number, y: number) => flat(id, a, b, y, { clay: 'dry', look: 'own' });
/** A skin of shell: it rings under him, and breaks only when he is as hard as it is. */
export const skin = (id: string, a: number, b: number, y: number) =>
  flat(id, a, b, y, { clay: 'fired', brittle: true, look: 'own' });
/** Something solid under a ledge, with its top a hair lower so that the ledge is what he stands on. */
export const body = (
  id: string,
  u0: number,
  u1: number,
  y0: number,
  top: number,
  more: Partial<Block> = {},
): Block => ({
  ...wall(id, u0, u1, y0, top - 0.04),
  ...more,
});
/** White from a to b on the ground at y, `high` deep; `s`: how strong. */
export const white = (id: string, shell: string, a: number, b: number, y: number, s = 1, high = 0.7): ThingDef => ({
  id,
  kind: 'white',
  shell,
  u: (a + b) / 2,
  y,
  w: b - a,
  y1: y + high,
  s,
});
export const thingOf = (w: World, id: string) => w.things.find((t) => t.def.id === id);

/** White that comes and goes like breath: away, creeping in from both ends, there, going. All in seconds. */
export interface Tide {
  id: string;
  away: number;
  comes: number;
  stays: number;
  goes: number;
  /** seconds it is ahead of the clock */ from?: number;
}
export const tideLong = (q: Tide) => q.away + q.comes + q.stays + q.goes;
/** How far in it is, 0..1, at this time. */
export function tideAt(q: Tide, t: number) {
  const p = (t + (q.from ?? 0)) % tideLong(q);
  if (p < q.away) return 0;
  if (p < q.away + q.comes) return smooth(0, 1, (p - q.away) / q.comes);
  if (p < q.away + q.comes + q.stays) return 1;
  return 1 - smooth(0, 1, (p - q.away - q.comes - q.stays) / q.goes);
}
/** Moves it, and says so half a second before it sets out. */
export function runTide(w: World, q: Tide, dt: number) {
  const t = thingOf(w, q.id);
  if (!t) return;
  const k = tideAt(q, w.t),
    p = (w.t + (q.from ?? 0)) % tideLong(q);
  t.on = k;
  t.data.w = (t.def.w ?? 2) * k;
  const says = q.away - 0.6;
  if (p >= says && p - dt < says)
    w.events.push({ type: 'gear', id: 'hiss', shell: t.shell, u: t.u, y: t.y, power: 0.6 });
}

/** Sharp salt on the wind. It takes a pinch off whoever is soft; off shell it only rings. */
export interface Sharp {
  id: string;
  shell: string;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  /** seconds it blows, and rests; without them it never stops */ blows?: number;
  rests?: number;
  from?: number;
  /** which way it blows, for the picture */ dir?: [number, number];
}
/** So long before it blows it is heard, and the first grains are seen. */
export const SHARP_WARNS = 0.8;
/** 1: it blows. Between 0 and 1: it is about to. */
export function sharpAt(q: Sharp, t: number) {
  if (!q.blows || !q.rests) return 1;
  const p = (t + (q.from ?? 0)) % (q.blows + q.rests);
  return p >= q.rests ? 1 : clamp((p - q.rests + SHARP_WARNS) / SHARP_WARNS, 0, 0.99);
}
export function runSharp(w: World, q: Sharp, dt: number) {
  const h = w.hero,
    now = sharpAt(q, w.t),
    before = sharpAt(q, w.t - dt),
    say = (id: string, power: number) =>
      w.events.push({ type: 'gear', id, shell: q.shell, u: (q.u0 + q.u1) / 2, y: (q.y0 + q.y1) / 2, power });
  if (now > 0 && before === 0) say('hiss', 0.7);
  if (now === 1 && before < 1) say('gust', 1);
  if (now < 1 || h.shell !== q.shell || h.mode === 'lost' || h.mode === 'held' || h.mode === 'door') return;
  const half = T.half * scaleOf(h.size) * 0.75;
  if (h.u + half > q.u0 && h.u - half < q.u1 && h.y + 0.5 > q.y0 && h.y < q.y1)
    // back the way he came: never through it
    hurt(w, h.vx > 0.1 ? h.u + 1 : h.vx < -0.1 ? h.u - 1 : (q.u0 + q.u1) / 2, q.id);
}
/** Once in a visit the picture goes somewhere by itself, for so long, until he jumps. True while it is there. */
export function lookOnce(
  w: World,
  dt: number,
  key: string,
  shell: string,
  isTime: boolean,
  at: { u: number; y: number; view: number; secs: number },
) {
  // prettier-ignore
  const h = w.hero,
    t = w.flags[key] ?? 0;
  if (h.shell !== shell || t >= at.secs || (t === 0 && !isTime)) return false;
  w.flags[key] = h.mode === 'lost' || (t > 0.8 && h.on === null && h.vy > 1) ? at.secs : t + dt;
  if (w.flags[key] >= at.secs) {
    if (w.shot?.shell === shell) w.shot = null;
    return false;
  }
  w.shot = { shell, u: at.u, y: at.y, view: at.view, rate: 3 };
  return true;
}
