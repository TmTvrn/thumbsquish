/** The Polisher: tall, white, no face. It makes everything perfect, and perfect things cannot move. The only smooth thing in the world: it glides evenly, never fidgets, never hurries.
 * Its light goes over the ground under it. Whoever stirs in it, and is soft, it picks up, polishes, and puts down tidily with the others. Whoever keeps still is let be; so is whoever is as perfect as it is.
 * It turns to what stirs: a pinch of clay that flies or has just come down draws the light over to it.
 * No drawing in here. All it knows is in `w.flags` under the name of its place. */
import { clamp, mix, smooth } from '../../core/math';
import type { World } from '../../core/world';
import { setMode } from '../../rules/mind';
import { T } from '../../rules/tuning';

export interface Polisher {
  /** where it stands, and the middle of its light */ u: number;
  /** the ground it stands on */ y: number;
  dir: number;
  /** its light, 0 out .. 1 on. Below 1 nothing is seen by it yet: that is the warning */ lit: number;
  /** how far it has noticed him, 0..1 */ notice: number;
  /** it sees nothing for so long */ blind: number;
  /** what stirred last, and how long it still cares */ fu: number;
  dwell: number;
  /** waits at the end of its round */ rest: number;
  /** seconds since it took him, 0: it has not; from where, and where to */ take: number;
  su: number;
  sy: number;
  tu: number;
  ty: number;
  /** which part of its round it is at */ post: number;
  /** how far it leans from being hit, 0..1 */ tilt: number;
  /** its body has gone */ gone: number;
}
const KEYS = ['u', 'y', 'dir', 'lit', 'notice', 'blind', 'fu', 'dwell', 'rest', 'take', 'su', 'sy', 'tu', 'ty', 'post', 'tilt', 'gone'] as const; // prettier-ignore

/** How long he may stir in the light before it has him. */
export const NOTICE = 0.42,
  /** Its light comes on over so long. */ WARNS = 0.9,
  /** So long it polishes a pinch of clay; */ DWELL = 6.4,
  /** ...and so much longer every further pinch in the same lump. */ LONGER = 0.9,
  /** How fast it goes to what stirs. */ QUICK = 7;
/** Picks him up, and lets him down: seconds. */
const LIFT = 0.4,
  LOWER = 0.35;

export const isOut = (w: World, shell: string) => w.flags[`${shell}_p_u`] !== undefined;
/** A copy to read, or to change and put back with `keepPolisher`. */
export function polisherOf(w: World, shell: string): Polisher {
  const p = {} as Polisher;
  for (const k of KEYS) p[k] = w.flags[`${shell}_p_${k}`] ?? 0;
  return p;
}
export function keepPolisher(w: World, shell: string, p: Polisher) {
  for (const k of KEYS) w.flags[`${shell}_p_${k}`] = p[k];
}
export const says = (w: World, shell: string, p: { u: number; y: number }, id: string, power = 1) =>
  w.events.push({ type: 'polisher', id, shell, u: p.u, y: p.y + 2, power });

/** Evenly there. True once it has arrived. */
export function glide(p: Polisher, to: number, speed: number, dt: number) {
  const d = to - p.u;
  if (Math.abs(d) > 0.3) p.dir = Math.sign(d);
  p.u += clamp(d, -speed * dt, speed * dt);
  return Math.abs(to - p.u) < 0.02;
}
/** Its light comes on, and is heard before it counts. */
export function light(w: World, shell: string, p: Polisher, on: boolean, dt: number) {
  if (on && p.lit === 0) says(w, shell, p, 'turn', 0.8);
  p.lit = clamp(p.lit + (on ? dt / WARNS : -dt / 0.3), 0, 1);
}
/** Does he stir? Set through, he is as smooth as it is. */
export const stirs = (w: World) => {
  const h = w.hero;
  return !(h.set > 0) && (Math.abs(h.vx) > 0.5 || (h.on === null && Math.abs(h.vy) > 0.5));
};
export const inLight = (w: World, p: Polisher, half: number) => p.lit > 0 && Math.abs(w.hero.u - p.u) < half + 0.2;
/** It looks. True: it has seen enough. */
export function sees(w: World, shell: string, p: Polisher, half: number, dt: number) {
  const h = w.hero,
    before = p.notice;
  p.blind = Math.max(0, p.blind - dt);
  // the shards that fly off him dazzle it
  if (h.set > 0) p.blind = Math.max(p.blind, 0.9);
  const isSeen =
    p.lit >= 1 && !p.blind && inLight(w, p, half) && !['held', 'lost', 'door', 'hurt'].includes(h.mode) && stirs(w);
  p.notice = clamp(p.notice + (isSeen ? dt / NOTICE : -dt / 0.7), 0, 1);
  if (before < 0.15 && p.notice >= 0.15) says(w, shell, p, 'notice', 0.7);
  return p.notice >= 1;
}
/** What flies draws it, and what has just come down. */
export function drawnBy(w: World, shell: string, p: Polisher, lo: number, hi: number, dwell = DWELL) {
  for (const l of w.chunks)
    if (l.shell === shell && (l.state === 'fly' || (l.state === 'home' && l.t > 0.1)) && l.u > lo - 4 && l.u < hi + 4) {
      p.fu = clamp(l.u, lo, hi);
      p.dwell = l.state === 'home' ? 0.7 : dwell + LONGER * ((l.n ?? 1) - 1);
    }
}
/** It has him: up he goes. */
export function take(w: World, shell: string, p: Polisher, shelf: { u: number; y: number }) {
  const h = w.hero;
  Object.assign(p, { take: 0.001, su: h.u, sy: h.y, tu: shelf.u, ty: shelf.y, notice: 0, dwell: 0 });
  setMode(h, 'held');
  h.act = null;
  h.on = null;
  h.onClay = null;
  h.vx = h.vy = 0;
  h.squash = 0;
  h.wall = 0;
  h.glaze = 1;
  h.set = T.set.time;
  says(w, shell, p, 'take');
}
/** While it has him it carries him over, evenly, and puts him down among the others. True as long as that goes on. */
export function carries(w: World, shell: string, p: Polisher, dt: number) {
  const h = w.hero;
  if (!p.take) return false;
  if (w.events.some((e) => e.type === 'back') || h.mode !== 'held') {
    p.take = 0;
    return false;
  }
  p.take += dt;
  const over = clamp(Math.abs(p.tu - p.su) / 13, 0.7, 1.9),
    k = smooth(0, 1, clamp((p.take - LIFT) / over, 0, 1)),
    up = smooth(0, 1, clamp(p.take / LIFT, 0, 1)),
    down = clamp((p.take - LIFT - over) / LOWER, 0, 1),
    high = Math.max(p.sy, p.ty) + 1.7;
  h.u = mix(p.su, p.tu, k);
  h.y = mix(mix(p.sy, high, up), p.ty + 0.04, smooth(0, 1, down));
  h.glaze = 1;
  h.set = T.set.time;
  glide(p, h.u, 18, dt);
  if (down < 1) return true;
  p.take = 0;
  p.blind = 2.6;
  p.rest = 0.6;
  h.set = 0.9;
  h.vx = h.vy = 0;
  h.safe = 1.5;
  setMode(h, 'air');
  says(w, shell, p, 'lower', 0.8);
  return false;
}
/** He keeps an eye on it while it is about. */
export function watchIt(w: World, shell: string, p: Polisher) {
  const h = w.hero,
    near = !p.gone && p.lit > 0 && Math.abs(p.u - h.u) < 9;
  if (near) h.look = { shell, u: p.u, y: p.y + 4 };
  else if (h.look?.shell === shell) h.look = null;
}

/** One stretch of its round. It is at the last of them that he has come to. */
export interface Post {
  /** he has got as far as this */ from: number;
  /** how far its light goes, and how wide it is to each side */ lo: number;
  hi: number;
  half: number;
  /** to and fro this fast; 0: it stays at `hi` */ speed: number;
  y: number;
  /** where it puts what it has polished */ shelf: { u: number; y: number };
  /** out of its light, however near */ shade?(u: number, y: number): boolean;
  /** nothing to do here: it keeps its light off */ off?: boolean;
}
export function rounds(w: World, shell: string, posts: Post[], dt: number) {
  const h = w.hero,
    p = polisherOf(w, shell);
  if (!isOut(w, shell)) Object.assign(p, { u: posts[0].hi, y: posts[0].y, dir: -1, post: 0 });
  if (carries(w, shell, p, dt)) return keepPolisher(w, shell, p);
  let k = 0;
  posts.forEach((q, i) => {
    if (h.u > q.from - (i <= p.post ? 1.2 : 0)) k = i;
  });
  if (k !== p.post) Object.assign(p, { post: k, dwell: 0, notice: 0, rest: 0, lit: Math.min(p.lit, 0.99) });
  const q = posts[k];
  p.y += clamp(q.y - p.y, -5 * dt, 5 * dt);
  if (p.u < q.lo - 0.1 || p.u > q.hi + 0.1) {
    // on its way to the next stretch
    light(w, shell, p, false, dt);
    glide(p, clamp(p.u, q.lo, q.hi), 11, dt);
  } else {
    light(w, shell, p, !q.off, dt);
    drawnBy(w, shell, p, q.lo, q.hi);
    p.dwell = Math.max(0, p.dwell - dt);
    if (p.dwell > 0) glide(p, p.fu, QUICK, dt);
    else if (!q.speed) glide(p, q.hi, 4, dt);
    else if (p.rest > 0) p.rest -= dt;
    else if (p.lit >= 1) {
      const to = p.dir > 0 ? q.hi : q.lo;
      if (glide(p, to, q.speed, dt)) {
        p.dir = -p.dir;
        p.rest = 0.7;
      }
    }
  }
  if (sees(w, shell, p, q.shade?.(h.u, h.y) ? -9 : q.half, dt)) take(w, shell, p, q.shelf);
  watchIt(w, shell, p);
  keepPolisher(w, shell, p);
}
