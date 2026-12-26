/** Rules.sets: he can set. White creeps up him, fast while he keeps still, slowly while he moves; pressing flat cracks it off. All the way through he is as hard as shell for a moment: nothing hurts him, he slides, and what is brittle breaks under him. Down makes him hop and come down on it with all his weight. Then he bursts out of it: by himself, or at once with jump, and that throws him higher than anything else he can do. */
import { clamp, mix } from '../../core/math';
import type { Ledge, Spot } from '../../core/level';
import type { World } from '../../core/world';
import { delta } from '../../core/geometry';
import { T, gravityFor, jumpOf, launch, speedOf } from '../tuning';
import { emit, itemOf, setMode, shellOf, walkR, type Mind } from '../mind';
import { groundAt } from '../level/space';
import { takeOff } from './walk';
import type { Move } from './body';

const S = T.set;
/** How strongly the white has hold of whatever is here, 0: not at all. A 'white' thing lies `w` wide round u, from its y up to y1. What moves it writes data.w, data.y1 or data.power. */
export function whiteAt(w: World, at: Spot): number {
  let most = 0;
  for (const t of w.things) {
    if (t.def.kind !== 'white' || t.shell !== at.shell) continue;
    const wide = (t.data.w as number) ?? t.def.w ?? 2,
      top = (t.data.y1 as number) ?? t.y + (t.def.y1 ?? t.def.y + 0.7) - t.def.y;
    if (at.y < t.y - 0.3 || at.y > top) continue;
    if (Math.abs(delta(shellOf(w, at.shell), at.u, t.u)) * walkR(shellOf(w, at.shell), at.y) < wide / 2)
      most = Math.max(most, (t.data.power as number) ?? t.def.s ?? 1);
  }
  return most;
}
/** Once a step, after he has moved. `cracks`: he has just gone fully flat. */
export function creep(w: World, m: Mind, cracks: boolean, dt: number) {
  const h = w.hero,
    before = h.glaze;
  chill(w);
  if (h.mode === 'lost') {
    h.glaze = h.set = 0;
    return;
  }
  if (h.mode === 'held' || h.mode === 'door') return;
  if (h.set > 0) {
    // on shell, and fast, he stays as he is: a long slide is not broken off
    const glides = Math.abs(h.vx) > S.glide && (h.onClay === 'glazed' || !h.on);
    if (!glides || h.set > S.least) h.set -= dt;
    h.glaze = 1;
    if (h.set <= 0) burst(w, m, false);
    return;
  }
  m.warm = Math.max(0, m.warm - dt);
  if (cracks && h.glaze > 0.04) {
    h.glaze = Math.max(0, h.glaze - S.crack);
    emit(w, 'crack', h, { power: 0.6, id: 'glaze' });
  }
  const white = m.warm > 0 || m.spring ? 0 : whiteAt(w, h);
  if (!white) {
    h.glaze = Math.max(0, h.glaze - S.fade * dt);
    return;
  }
  const moves = clamp(Math.abs(h.vx) / 3, 0, 1);
  h.glaze = Math.min(1, h.glaze + white * mix(S.still, S.moving, moves) * (h.squash > 0.9 ? 0.2 : 1) * dt);
  for (const [n, at] of [0.04, 0.36, 0.62, 0.84].entries())
    if (before < at && h.glaze >= at) emit(w, 'frost', h, { power: 0.3 + 0.23 * n, n });
  if (h.glaze >= 1) set(w, m);
}
/** All the way through. Whoever is going somewhere goes on, faster: the ground has let go of him. */
export function set(w: World, m: Mind) {
  const h = w.hero,
    x = m.prev.x,
    wants = Math.abs(x) > 0.2 ? Math.sign(x) : 0;
  h.set = S.time;
  h.glaze = 1;
  h.aim = null;
  h.wind = 0;
  h.wall = 0;
  m.tearing = -1;
  m.throwDone = true;
  m.jumpBuffer = 0;
  m.splatLeft = m.peelLeft = 0;
  if (wants) h.vx = wants * Math.max(Math.abs(h.vx) * 1.1, S.push);
  if (['throw', 'call', 'cling', 'hurt', 'flat'].includes(h.mode)) setMode(h, h.on ? 'ground' : 'air');
  emit(w, 'set', h, { power: 1 });
}
/** Out of it, and the shards fly. `jumps`: because he wanted to, and then it throws him up. */
export function burst(w: World, m: Mind, jumps: boolean) {
  const h = w.hero,
    grounded = h.on !== null || m.coyote > 0,
    dir = Math.sign(h.vx);
  h.set = h.glaze = 0;
  m.warm = S.warm;
  h.safe = Math.max(h.safe, 0.35);
  h.vy = Math.max(
    jumps || grounded ? 0 : h.vy,
    launch(gravityFor(jumpOf(h.size)), jumps ? jumpOf(h.size) * (grounded ? S.jump : S.jumpAir) : S.hop),
  );
  if (!jumps && !grounded) h.vy = Math.min(h.vy, 3);
  if (!jumps) h.vx *= 0.6;
  takeOff(w, m);
  // what he had above his own speed he keeps in the air
  m.borrowedSpeed = dir * Math.max(0, Math.abs(h.vx) - speedOf(h.size));
  m.jumping = false;
  m.fullRise = true;
  m.coyote = m.jumpBuffer = 0;
  m.jumpAge = 9;
  setMode(h, 'air');
  emit(w, 'burst', h, { power: jumps ? 1 : 0.5 });
}
/** Hard, on the ground, and pressing down: a short hop, and down with all his weight. */
export function stomp(w: World, m: Mind) {
  const h = w.hero;
  h.vy = launch(gravityFor(jumpOf(h.size)), S.stomp);
  h.vx *= 0.5;
  takeOff(w, m);
  m.fullRise = m.stomps = true;
  m.jumping = false;
  m.lipHelped = true;
  m.coyote = 0;
  setMode(h, 'air');
  emit(w, 'jump', h, { power: 0.3 });
}
/** How fast he goes this step, set: hardly any rubbing, all downhill. He can shove himself off, and lean a little. */
export function slide(w: World, q: Move) {
  const h = w.hero,
    { dt } = q;
  if (h.on) {
    const rubs = (h.onClay === 'glazed' ? S.rubs[0] : S.rubs[1]) * dt;
    h.vx -= clamp(h.vx, -rubs, rubs);
    h.vx -= clamp(h.slope, -1.6, 1.6) * S.downhill * dt;
  }
  // from standing he can shove himself off; once he goes, he only leans
  const shoves = h.on && h.vx * q.steer < S.push && h.vx * q.steer > -1;
  h.vx = clamp(h.vx + q.steer * (shoves ? S.shove : S.lean) * dt, -S.fastest, S.fastest);
}
/** Off the end of what he slid along: on in the direction it pointed. True when he has left it. */
export function offTheEnd(w: World, m: Mind, half: number): boolean {
  const h = w.hero,
    it = h.on ? itemOf(w, h.on) : undefined;
  if (!it || it.block || Math.abs(h.vx) < 2) return false;
  const l = it.item as Ledge,
    g = l.group ? w.groups[l.group] : undefined,
    p = l.path,
    right = h.vx > 0,
    end = p[right ? p.length - 1 : 0],
    before = p[right ? p.length - 2 : 1],
    past = (h.u - (end[0] + (g?.du ?? 0))) * Math.sign(h.vx);
  if (past < 0) return false;
  const slope = (end[1] - before[1]) / (end[0] - before[0]),
    vy = clamp(slope * h.vx, -9, 11);
  if (Math.abs(slope) < 0.08 || groundAt(w, h.shell, h.u, half, h.y - 0.12, h.y + 0.3, h.on!)) return false;
  takeOff(w, m);
  h.vy = vy;
  m.wentUp = vy > 0;
  m.lipHelped = true;
  m.coyote = T.coyote;
  m.fullRise = vy > 0;
  m.jumping = false;
  setMode(h, 'air');
  if (vy > 2) emit(w, 'toss', h, { power: clamp(vy / 9, 0, 1) });
  return true;
}
/** He has come down, or run, hard against this: does it break? It stays away for a while. */
export function smash(w: World, m: Mind, id: string, speed: number): boolean {
  const h = w.hero,
    it = itemOf(w, id)?.item;
  if (!it || !(it.brittle || w.clay[id] === 'dry' || it.clay === 'dry')) return false;
  if (!(h.set > 0) || speed < S.breaks) {
    if (it.brittle && speed > 1.5) emit(w, 'hollow', h, { id, power: clamp(speed / T.slamSpeed, 0.2, 1) }); // it rings hollow: something harder is wanted
    return false;
  }
  m.crumbled[id] = it.brittle ? S.mends : T.regrowTime;
  h.set = Math.max(h.set, S.least);
  emit(w, 'shatter', h, { id, power: clamp(speed / 12, 0.4, 1), clay: 'glazed' });
  return true;
}
/** His clay lying in the white sets too: a hard pebble until he calls it. It still weighs what it weighs. */
function chill(w: World) {
  for (const l of w.chunks)
    if (l.state === 'stuck' && !l.china && l.t > 0.5 && whiteAt(w, l) > 0) {
      l.china = true;
      emit(w, 'tink', l, { clay: 'glazed', power: 0.5 });
    }
}
