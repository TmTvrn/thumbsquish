/** src/sim/pull.ts: the Pull. He presses and runs on wet wall, a ridge of clay rises under him and winds him up the pot. */
import { clamp, mix, smooth, type Band, type Ledge, type Shell, type World } from '../types';
import { delta, ledgeY, within } from '../geom';
import { T, gravityFor, jumpOf } from './tune';
import { emit, itemOf, setMode, shellOf, type Mind, walkR } from './mind';
import { blockAt, groundAt, headroom, isGone } from './space';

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

/** The far end of a ridge in this direction, as an index into its path. */
const endOf = (l: Ledge, dir: number) => (dir > 0 ? l.path.length - 1 : 0);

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
  const there = groundAt(w, h.shell, h.u, half, h.y - 0.3, h.y + 0.45, m.ridge?.id),
    old = there ? w.ridges.find((r) => r.id === there.id) : undefined;
  if (
    there &&
    there.y >= h.y + Math.abs(moved) * rise * 0.5 - 0.004 &&
    headroom(w, h.shell, h.u, there.y, half - 0.01) > low + 0.02 &&
    (there.id !== h.on || there.slope * dir > rise * 0.6)
  ) {
    m.ridge = null;
    begin(there.id);
    if (old) {
      const e = old.path[endOf(old, dir)],
        left = delta(s, e[0], h.u) * dir;
      if (left < nose * 1.5 && there.slope * dir > 0.02) m.ridge = old;
    }
    if (!m.ridge) {
      ease(m, h.y, there.y);
      h.y = there.y;
      h.on = there.id;
      h.onClay = 'wet';
      h.slope = there.slope;
      return;
    }
  }
  if (!m.ridge) {
    const on = w.ridges.find((r) => r.id === h.on); // still standing on the end of one: carry on with it
    if (
      on &&
      Math.abs(delta(s, on.path[endOf(on, dir)][0], h.u)) < nose * 1.6 &&
      on.path[endOf(on, dir)][1] - on.path[endOf(on, -dir)][1] >= 0
    )
      m.ridge = on;
    else {
      const id = `ridge${m.nextId++}`,
        back = [h.u - (dir * 0.3) / R, h.y - 0.05] as [number, number],
        tip = [h.u + (dir * 0.02) / R, h.y] as [number, number];
      m.ridge = { id, path: dir > 0 ? [back, tip] : [tip, back], depth: T.ridgeDepth, clay: 'firm', look: 'ring' };
      w.ridges.push(m.ridge);
      m.ridgeShell[id] = h.shell;
      m.ridgeDir = dir;
      m.pulling = false;
      slumpOld(w, m);
    }
  }
  begin(m.ridge.id);
  // the ridge grows a nose ahead of him; he stands on what is already there
  const path = m.ridge.path;
  let tip = path[endOf(m.ridge, dir)];
  const uu = tip[0] + delta(s, h.u, tip[0]),
    ahead = (uu + dir * nose - tip[0]) * dir;
  if (ahead > 0 && !blockAt(w, h.shell, uu + dir * nose, tip[1] + 0.05, 0.02, low)) {
    let y = tip[1] + ahead * R * rise;
    const roof = headroom(w, h.shell, uu + dir * nose * 0.5, h.y, half + nose * R * 0.6);
    if (h.y + roof - low - 0.06 < y) y = Math.max(tip[1], Math.min(y, h.y + roof - low - 0.06));
    y = Math.min(y, band.y1);
    const before = path[dir > 0 ? path.length - 2 : 1],
      next: [number, number] = [uu + dir * nose, y];
    if (Math.abs(tip[0] - before[0]) > 0.05) {
      if (dir > 0) path.push(next);
      else path.unshift(next);
    } else {
      tip[0] = next[0];
      tip[1] = next[1];
    }
    tip = next;
  }
  const y = Math.min(
    ledgeY(s, m.ridge, h.u, half / R, h.y) ?? h.y,
    h.y + Math.max(0.02, headroom(w, h.shell, h.u, h.y, half - 0.01) - low),
  );
  // a shelf just overhead: the ridge tosses him up around its lip
  const over = groundAt(w, h.shell, h.u + (h.vx * 0.12) / R, half, y + 0.46, y + low + T.shelfThick + 0.12);
  if (
    over &&
    over.id !== m.ridge.id &&
    !itemOf(w, over.id)?.block &&
    !over.id.startsWith('lump') &&
    headroom(w, h.shell, h.u, over.y, half) > low + 0.05 &&
    headroom(w, h.shell, h.u, y, half) > over.y - y + low + 0.25
  ) {
    h.y = y;
    const from = h.on;
    h.vy = Math.sqrt(2 * gravityFor(jumpOf(h.size)) * (over.y - y + 0.3));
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
    return;
  }
  h.slope = ((y - h.y) / Math.max(1e-4, Math.abs(moved))) * dir;
  if (Math.abs(h.slope) > 0.8) h.slope = 0.8 * dir;
  ease(m, h.y + Math.abs(moved) * rise, y);
  h.y = y;
  h.on = m.ridge.id;
  h.onClay = 'wet';
}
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
