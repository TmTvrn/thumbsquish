/** The Pull. He presses and runs on wet wall, a ridge of clay rises under him and winds him up the pot. */
import { clamp, mix, smooth } from '../../core/math';
import type { Band, Ledge, Shell } from '../../core/level';
import type { World } from '../../core/world';
import { delta, ledgeY, within } from '../../core/geometry';
import { T, gravityFor, jumpOf } from '../tuning';
import { emit, itemOf, setMode, shellOf, type Mind, walkR } from '../mind';
import { blockAt, groundAt, headroom, isGone } from '../level/space';

/** The wet wall in front of him, if he could pull here. */
export const pullBand = (w: World, s: Shell): Band | undefined => {
  const h = w.hero;
  return s.bands.find(
    (b) =>
      (b.grow
        ? h.on !== null && (h.on === 'rim' || itemOf(w, h.on)?.item.group === 'rim')
        : h.y >= b.y0 - 0.3 && h.y <= b.y1 + 0.05) && within(s, b.u0, b.u1, h.u) !== null,
  );
};

export function endPull(w: World, m: Mind) {
  const h = w.hero;
  m.pulling = false;
  m.ridge = null;
  if (h.mode === 'pull') setMode(h, h.on ? (h.squash > 0.5 ? 'flat' : 'ground') : 'air');
  emit(w, 'pullEnd', h, { id: h.on ?? undefined, power: clamp(Math.abs(h.vx) / T.pullSpeed, 0, 1) });
}

/** The far end of a ridge in this direction. */
const tipOf = (l: Ledge, dir: number) => l.path[dir > 0 ? l.path.length - 1 : 0];

/** He runs, pressing: the ridge under him grows by what `moved` along the wall is worth, and takes him up with it. */
export function raise(w: World, m: Mind, band: Band, moved: number, half: number, low: number) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    R = walkR(s, h.y),
    dir: 1 | -1 = h.vx >= 0 ? 1 : -1,
    speed = clamp(Math.abs(h.vx) / T.pullSpeed, 0, 1.2);
  const begin = (id: string) => {
    if (!m.pulling || m.ridgeDir !== dir) emit(w, 'pull', h, { id, power: speed });
    m.pulling = true;
    m.ridgeDir = dir;
    setMode(h, 'pull');
  };
  if (band.grow) {
    begin(band.id);
    if (s.top)
      w.grow = Math.min(1, w.grow + (Math.abs(moved) * T.growRise * mix(0.8, 1.25, speed)) / (s.top[1] - s.top[0]));
    return;
  }
  if (Math.abs(moved) < 1e-5) return;
  const rise = mix(T.pullRise[0], T.pullRise[1], speed) * (1 - smooth(band.y1 - 0.8, band.y1, h.y)),
    nose = T.pullNose / R;
  if (m.ridge && (m.ridgeDir !== dir || !w.ridges.includes(m.ridge) || isGone(w, m.ridge.id))) m.ridge = null;

  // something is already here that climbs at least as well: run up that. A ridge that ends just ahead is taken up again where it stopped
  const there = groundAt(w, h.shell, h.u, half, h.y - 0.3, h.y + 0.45, m.ridge?.id);
  if (
    there &&
    there.y >= h.y + Math.abs(moved) * rise * 0.5 - 0.004 &&
    headroom(w, h.shell, h.u, there.y, half - 0.01) > low + 0.02 &&
    (there.id !== h.on || there.slope * dir > rise * 0.6)
  ) {
    begin(there.id);
    const old = w.ridges.find((r) => r.id === there.id),
      left = old ? delta(s, tipOf(old, dir)[0], h.u) * dir : Infinity;
    m.ridge = old && left < nose * 1.5 && there.slope * dir > 0.02 ? old : null;
    if (!m.ridge) {
      ease(m, h.y, there.y);
      h.y = there.y;
      h.on = there.id;
      h.onClay = 'wet';
      h.slope = there.slope;
      return;
    }
  }
  m.ridge ??= standingOnTip(w, dir, nose) ?? newRidge(w, m, dir);
  begin(m.ridge.id);
  growNose(w, m.ridge, dir, nose, rise, band.y1, half, low);
  const y = Math.min(
    ledgeY(s, m.ridge, h.u, half / R, h.y) ?? h.y,
    h.y + Math.max(0.02, headroom(w, h.shell, h.u, h.y, half - 0.01) - low),
  );
  if (tossUp(w, m, y, half, low)) return;
  h.slope = ((y - h.y) / Math.max(1e-4, Math.abs(moved))) * dir;
  if (Math.abs(h.slope) > 0.8) h.slope = 0.8 * dir;
  ease(m, h.y + Math.abs(moved) * rise, y);
  h.y = y;
  h.on = m.ridge.id;
  h.onClay = 'wet';
}
/** The ridge he is still standing on the end of: he carries on with it. */
function standingOnTip(w: World, dir: 1 | -1, nose: number): Ledge | undefined {
  const h = w.hero,
    on = w.ridges.find((r) => r.id === h.on);
  if (!on) return;
  const tip = tipOf(on, dir),
    isNear = Math.abs(delta(shellOf(w, h.shell), tip[0], h.u)) < nose * 1.6;
  return isNear && tip[1] >= tipOf(on, -dir)[1] ? on : undefined;
}
function newRidge(w: World, m: Mind, dir: 1 | -1): Ledge {
  const h = w.hero,
    R = walkR(shellOf(w, h.shell), h.y),
    id = `ridge${m.nextId++}`,
    back: [number, number] = [h.u - (dir * 0.3) / R, h.y - 0.05],
    tip: [number, number] = [h.u + (dir * 0.02) / R, h.y],
    ridge: Ledge = { id, path: dir > 0 ? [back, tip] : [tip, back], depth: T.ridgeDepth, clay: 'firm', look: 'ring' };
  w.ridges.push(ridge);
  m.ridge = ridge;
  m.ridgeShell[id] = h.shell;
  m.ridgeDir = dir;
  m.pulling = false;
  slumpOld(w, m);
  return ridge;
}
/** The ridge grows ahead of him, never higher than `max` nor than the roof allows; he stands on what is already there. */
function growNose(
  w: World,
  ridge: Ledge,
  dir: 1 | -1,
  nose: number,
  rise: number,
  max: number,
  half: number,
  low: number,
) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    R = walkR(s, h.y),
    { path } = ridge,
    tip = tipOf(ridge, dir),
    u = tip[0] + delta(s, h.u, tip[0]),
    ahead = (u + dir * nose - tip[0]) * dir;
  if (ahead <= 0 || blockAt(w, h.shell, u + dir * nose, tip[1] + 0.05, 0.02, low)) return;
  const roof = h.y + headroom(w, h.shell, u + dir * nose * 0.5, h.y, half + nose * R * 0.6) - low - 0.06;
  let y = tip[1] + ahead * R * rise;
  if (roof < y) y = Math.max(tip[1], Math.min(y, roof));
  const next: [number, number] = [u + dir * nose, Math.min(y, max)],
    before = path[dir > 0 ? path.length - 2 : 1];
  if (Math.abs(tip[0] - before[0]) <= 0.05) [tip[0], tip[1]] = next;
  else if (dir > 0) path.push(next);
  else path.unshift(next);
}
/** A shelf just overhead: the ridge tosses him up around its lip. */
function tossUp(w: World, m: Mind, y: number, half: number, low: number): boolean {
  const h = w.hero,
    R = walkR(shellOf(w, h.shell), h.y),
    shelf = groundAt(w, h.shell, h.u + (h.vx * 0.12) / R, half, y + 0.46, y + low + T.shelfThick + 0.12);
  if (
    !shelf ||
    shelf.id === m.ridge!.id ||
    itemOf(w, shelf.id)?.block ||
    shelf.id.startsWith('chunk') ||
    headroom(w, h.shell, h.u, shelf.y, half) <= low + 0.05 ||
    headroom(w, h.shell, h.u, y, half) <= shelf.y - y + low + 0.25
  )
    return false;
  const from = h.on;
  h.y = y;
  h.vy = Math.sqrt(2 * gravityFor(jumpOf(h.size)) * (shelf.y - y + 0.3));
  h.on = null;
  h.onClay = null;
  m.jumpedFrom = m.highest = y;
  m.fullRise = true;
  m.jumping = false;
  m.lipHelped = false;
  m.wentUp = true;
  m.coyote = 0;
  endPull(w, m);
  emit(w, 'toss', h, { id: from ?? undefined });
  return true;
}
/** Small steps are eased in the picture. */
const ease = (m: Mind, from: number, to: number) => {
  if (Math.abs(to - from) > 0.035) m.stepLeft = clamp(m.stepLeft - (to - from), -T.stepHeight, T.stepHeight);
};

/** Only so many ridges stand at once. The oldest one he is not using sinks back into the wall. */
function slumpOld(w: World, m: Mind) {
  let up = 0;
  for (const r of w.ridges) if (!m.slumping[r.id]) up++;
  if (up <= T.ridges) return;
  const r = w.ridges.find((r) => !m.slumping[r.id] && r !== m.ridge && r.id !== w.hero.on);
  if (!r) return;
  const p = r.path[r.path.length >> 1];
  m.slumping[r.id] = { t: 0, depth: r.depth };
  emit(w, 'slump', { shell: m.ridgeShell[r.id] ?? w.hero.shell, u: p[0], y: p[1] }, { id: r.id });
}
/** Slumping ridges get thinner, then they are wall again. */
export function sinkRidges(w: World, m: Mind, dt: number) {
  for (const id in m.slumping) {
    const a = m.slumping[id],
      r = w.ridges.find((r) => r.id === id);
    a.t += dt;
    if (r) r.depth = a.depth * (1 - smooth(0, T.slumpTime, a.t));
    if (a.t >= T.slumpTime || !r) {
      if (r) w.ridges.splice(w.ridges.indexOf(r), 1);
      delete m.slumping[id];
      delete m.ridgeShell[id];
    }
  }
}
