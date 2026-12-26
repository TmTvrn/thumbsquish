/**
 * Wax that runs, in this level's places.
 *   falls (kind 'slip'): they run, rest, trickle for a moment as a warning, and run again. Whoever is in one is washed down, off a ridge too.
 *   drops (kind 'drop'): one swells, trembles, and lets go. It flattens him, off his ridge too, and a ridge it lands on is gone from there back. Nothing is torn off him.
 *   a drop that lands where it is cold sets, and is a step for a while: then it softens and is gone.
 * All of it is a sum of the time alone, so everybody who looks can learn it.
 */
import type { Ledge, ThingDef } from '../../core/level';
import type { Thing, World } from '../../core/world';
import { clamp, smooth } from '../../core/math';
import { emit, mindOf, setMode } from '../../rules/mind';
import { groundAt, heightOf } from '../../rules';
import { scaleOf, T } from '../../rules/tuning';

/** A fall: how long it runs, how long it rests, and how long of that it trickles first. */
export interface Fall {
  id: string;
  u: number;
  /** from here down to there */ top: number;
  low: number;
  w: number;
  on: number;
  off: number;
  at?: number;
}
export const TRICKLE = 0.8;
export const fall = (shell: string, f: Fall): ThingDef => ({
  id: f.id,
  kind: 'slip',
  shell,
  u: f.u,
  y: f.top,
  y1: f.low,
  w: f.w,
});
/** 0 rests, up to 0.3 trickles, 1 runs. */
export const runs = (f: Fall, t: number) => {
  const p = (((t + (f.at ?? 0)) % (f.on + f.off)) + f.on + f.off) % (f.on + f.off);
  return p < f.on ? 1 : p > f.on + f.off - TRICKLE ? 0.3 : 0;
};

export interface Drop {
  id: string;
  u: number;
  /** it hangs from here, and lands there */ y: number;
  to: number;
  period: number;
  at?: number;
  /** the step it sets into, where it is cold */ cold?: string;
}
/** It trembles for so long before it lets go, and falls with this. A set one stands for so long, and softens at the end of that. */
export const TREMBLE = 0.8,
  PULLS = 21,
  SET = { stands: 4.4, softens: 0.8, high: 1.15, half: 1.25 };
/** Half its width, when it is ripe. */
export const RIPE = 0.62;
export const dropFalls = (d: Drop) => Math.sqrt((2 * (d.y - d.to)) / PULLS);
export interface DropNow {
  /** 0..1: how big it has grown */ size: number;
  trembles: boolean;
  falls: boolean;
  /** its middle */ y: number;
  /** since it landed, in seconds */ landed: number;
}
/** Each round begins the moment one lets go. */
export function dropAt(d: Drop, t: number): DropNow {
  const p = (((t + (d.at ?? 0)) % d.period) + d.period) % d.period,
    falling = dropFalls(d);
  if (p < falling) return { size: 1, trembles: false, falls: true, y: d.y - (PULLS * p * p) / 2, landed: 99 };
  return {
    size: smooth(falling + 0.2, d.period - TREMBLE * 0.8, p),
    trembles: p > d.period - TREMBLE,
    falls: false,
    y: d.y,
    landed: p - falling,
  };
}
export const drop = (shell: string, d: Drop): ThingDef => ({ id: d.id, kind: 'drop', shell, u: d.u, y: d.y, y1: d.to });
/** What a drop sets into: only its top bears him, he can jump up through it. It is far below, until one has landed. */
export const setLedge = (d: Drop): Ledge => ({
  id: d.cold!,
  group: d.cold!,
  path: [
    [d.u - SET.half, d.to + SET.high - 0.04],
    [d.u, d.to + SET.high],
    [d.u + SET.half, d.to + SET.high - 0.04],
  ],
  depth: 2,
  clay: 'firm',
  look: 'own',
});
/** How much of a set one stands, 0..1. */
export const stands = (landed: number) =>
  landed > SET.stands ? 0 : 1 - smooth(SET.stands - SET.softens, SET.stands, landed) * 0.98;

const wax = (w: World, id: string, t: Thing, y = t.y, power = 0.7) =>
  w.events.push({ type: 'wax', id, shell: t.shell, u: t.u, y, power });

/** The ridge he stands on is no longer there for him, and down he goes. */
function offRidge(w: World, vy: number) {
  const h = w.hero,
    m = mindOf(w);
  h.on = null;
  h.onClay = null;
  h.y -= 0.16;
  h.vy = Math.min(h.vy, vy);
  h.vx *= 0.3;
  m.pulling = false;
  m.ridge = null;
  m.coyote = 0;
  m.jumping = m.fullRise = false;
  m.jumpedFrom = m.highest = h.y;
  setMode(h, 'air');
}
function runFall(w: World, t: Thing, f: Fall) {
  const now = runs(f, w.t),
    was = (t.data.run as number) ?? now,
    h = w.hero,
    isHere = h.shell === t.shell;
  t.data.run = now;
  t.on = now;
  t.y = now === 1 ? t.def.y : t.def.y - 1000; // resting, it is nowhere
  if (now !== was && now > 0 && isHere) wax(w, now === 1 ? 'gush' : 'swell', t, clamp(h.y, f.low, f.top));
  // off a ridge, and off the slow one's back
  if (now < 1 || !isHere || !h.on || !(h.on.startsWith('ridge') || h.on.includes('slow'))) return;
  const y = h.y + 0.3;
  if (Math.abs(h.u - f.u) >= f.w / 2 || y >= f.top || y <= f.low) return;
  // just off the ground there is nowhere to be washed to
  if (!groundAt(w, t.shell, h.u, 0.2, h.y - 0.7, h.y - 0.05, h.on)) offRidge(w, -5);
}
function runDrop(w: World, t: Thing, d: Drop) {
  const h = w.hero,
    m = mindOf(w),
    now = dropAt(d, w.t),
    isHere = h.shell === t.shell && h.mode !== 'lost' && h.mode !== 'door',
    was = (t.data.now as DropNow) ?? now;
  t.data.now = now;
  if (now.trembles && !was.trembles && isHere) wax(w, 'swell', t);
  if (now.falls && !was.falls) {
    t.data.spent = false;
    if (isHere) wax(w, 'let go', t);
  }
  if (now.falls && !t.data.spent) {
    const half = T.half * scaleOf(h.size),
      isOver = Math.abs(h.u - d.u) < RIPE * 0.75 + half * 0.8;
    if (isHere && isOver && now.y - 0.4 < h.y + heightOf(w) && now.y > h.y) {
      // on top of him: squish
      t.data.spent = true;
      emit(w, 'flattened', h, { id: d.id, power: 0.8 });
      wax(w, 'plop', t, h.y + 0.5, 1);
      if (!h.on || h.on.startsWith('ridge')) {
        breakRidge(w, h.on);
        offRidge(w, -9);
      } else {
        h.squash = 1;
        h.vx = 0;
        m.splatLeft = T.splatTime * 0.7;
        m.splatFor = 0;
        m.splatPoked = false;
      }
    } else {
      const under = w.ridges.find(
        (r) =>
          (m.ridgeShell[r.id] ?? t.shell) === t.shell &&
          !m.slumping[r.id] &&
          r.path[0][0] < d.u &&
          r.path[r.path.length - 1][0] > d.u &&
          Math.abs(heightAt(r.path, d.u) - (now.y - 0.45)) < 0.3,
      );
      if (under) {
        t.data.spent = true;
        if (h.on !== under.id || !cut(under, d.u, h.u)) breakRidge(w, under.id);
        wax(w, 'plop', t, now.y, 0.8);
      }
    }
  }
  if (!now.falls && was.falls && !t.data.spent && isHere) wax(w, 'plop', t, d.to, 0.5);
  if (d.cold) setting(w, t, d, now, was);
}
const heightAt = (p: [number, number][], u: number) => {
  let k = 1;
  while (k < p.length - 1 && p[k][0] < u) k++;
  const [a, b] = [p[k - 1], p[k]];
  return a[1] + ((b[1] - a[1]) * (u - a[0])) / Math.max(1e-6, b[0] - a[0]);
};
/** He is on it already past the drop: only what is behind him goes. */
function cut(r: Ledge, u: number, his: number): boolean {
  const side = Math.sign(his - u),
    edge = u + side * (RIPE + 0.1);
  if ((his - edge) * side < 0.3) return false;
  const keep = r.path.filter((q) => (q[0] - edge) * side > 0.02),
    at: [number, number] = [edge, heightAt(r.path, edge)];
  if (!keep.length) return false;
  r.path = side > 0 ? [at, ...keep] : [...keep, at];
  return true;
}
function breakRidge(w: World, id: string | null) {
  const r = id && w.ridges.find((q) => q.id === id),
    m = mindOf(w);
  if (!r || m.slumping[r.id]) return;
  m.slumping[r.id] = { t: 0.2, depth: r.depth };
  const p = r.path[r.path.length >> 1];
  emit(w, 'slump', { shell: m.ridgeShell[r.id] ?? w.hero.shell, u: p[0], y: p[1] }, { id: r.id });
}
/** Something heavy or wet comes down at u: whatever ridge stands there is gone, or, if he is on it and past it already, only what is behind him. */
export function washRidges(w: World, shell: string, u: number) {
  for (const r of [...w.ridges])
    if ((mindOf(w).ridgeShell[r.id] ?? shell) === shell && r.path[0][0] < u && r.path[r.path.length - 1][0] > u)
      if (w.hero.on !== r.id || !cut(r, u, w.hero.u)) breakRidge(w, r.id);
}
/** Where it is cold: it stands there, softens, and has run away. */
function setting(w: World, t: Thing, d: Drop, now: DropNow, was: DropNow) {
  const G = w.groups[d.cold!],
    there = !now.falls && !t.data.spent ? stands(now.landed) : 0,
    dy = there > 0 ? (there - 1) * SET.high : -60;
  if (!G) return;
  G.vy = 0; // (it is not something that comes down on whoever stands under it)
  G.dy = dy;
  t.on = there;
  const soft = SET.stands - SET.softens;
  if (now.landed >= soft && was.landed < soft && !t.data.spent && w.hero.shell === t.shell) wax(w, 'soften', t, d.to);
}
/** All the running wax of a place, once a step. */
export function runWax(w: World, shell: string, falls: Fall[], drops: Drop[]) {
  for (const t of w.things) {
    if (t.shell !== shell) continue;
    if (t.def.kind === 'slip') {
      const f = falls.find((q) => q.id === t.def.id);
      if (f) runFall(w, t, f);
    } else if (t.def.kind === 'drop') {
      const d = drops.find((q) => q.id === t.def.id);
      if (d) runDrop(w, t, d);
    }
  }
}
