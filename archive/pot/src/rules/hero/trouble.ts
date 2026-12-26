/** What goes wrong for him, and how it ends: knocks, glaze creeping up him, falling out of the world and coming back, clay that has crumbled. */
import type { Spot } from '../../core/level';
import type { World } from '../../core/world';
import { delta } from '../../core/geometry';
import { T, rulesOf, scaleOf } from '../tuning';
import { arrive, emit, chunkMind, mindOf, setMode, shellOf, walkR, type Mind } from '../mind';
import { heightOf } from './body';
import { creep } from './set';
import { blockAt } from '../level/space';

/** Knock a pinch off him. It lies where it falls: he can have it back. */
export function hurt(w: World, from: number, id?: string) {
  const h = w.hero,
    m = mindOf(w);
  if (h.set > 0 && h.safe <= 0) {
    h.safe = 0.3; // hard as shell: it rings, and that is all
    return emit(w, 'tink', h, { id, clay: 'glazed', power: 0.8 });
  }
  if (h.safe > 0 || h.mode === 'lost' || h.mode === 'held' || h.mode === 'door') return;
  const s = shellOf(w, h.shell);
  h.safe = T.safeTime;
  const dir = delta(s, h.u, from) >= 0 ? 1 : -1;
  emit(w, 'hurt', h, { id, n: h.size });
  m.splatLeft = 0;
  m.pulling = false;
  m.ridge = null;
  if (h.size <= 1) {
    setMode(h, 'lost');
    emit(w, 'lost', h);
    return;
  }
  const l = {
    id: m.nextId++,
    shell: h.shell,
    u: h.u,
    y: h.y + 0.3 * scaleOf(h.size),
    r: h.r,
    vx: -dir * 2.5,
    vy: 6,
    state: 'fly' as const,
    t: 0,
    on: null,
  };
  w.chunks.push(l);
  chunkMind(m, l).out = m.out;
  h.size--;
  h.vx = dir * 4.4;
  h.vy = 6.5;
  h.on = null;
  h.onClay = null;
  m.coyote = 0;
  m.jumpedFrom = m.highest = h.y;
  m.lipHelped = true;
  m.borrowedSpeed = 0;
  m.jumping = m.fullRise = false;
  m.stepLeft = 0;
  setMode(h, 'hurt');
}
/** Lost: whole again, at the last checkpoint. */
export function comeBack(w: World, m: Mind) {
  const h = w.hero,
    c = w.check;
  w.chunks = w.chunks.filter((l) => l.state === 'given' || l.state === 'taken');
  m.chunks.clear();
  Object.assign(h, {
    shell: c.shell,
    u: c.u,
    y: c.y + 0.05,
    vx: 0,
    vy: 0,
    size: Math.max(1, h.max - w.chunks.reduce((n, l) => n + (l.state === 'taken' ? (l.n ?? 1) : 0), 0)),
    on: null,
    onClay: null,
    squash: 0,
    safe: 1.2,
    aim: null,
    wind: 0,
    act: null,
    look: null,
  });
  if (w.flags.fluff) w.flags.fluff = 0;
  if (rulesOf(w).sets) h.glaze = h.set = 0;
  m.warm = 0;
  m.door = m.way = m.spring = null; // from the menu he can be called back out of anything
  m.tearing = -1;
  arrive(m, h);
  setMode(h, 'air');
  emit(w, 'back', h);
}
/** Do his feet stand in the white that creeps out from Finial? */
export function frosted(w: World, at: Spot): boolean {
  const f = w.things.find((t) => t.def.kind === 'finial'),
    r = f?.data.frost;
  if (!f || typeof r !== 'number' || r <= 0 || f.shell !== at.shell || Math.abs(at.y - f.y) >= 0.7) return false;
  const s = shellOf(w, at.shell);
  return Math.abs(delta(s, at.u, f.u)) * walkR(s, at.y) < r;
}
/** The white climbs him only while he stands in it, not while he is on his way out, and goes the moment he is out. A full squash cracks it. */
export function frost(w: World, m: Mind, dt: number) {
  const h = w.hero,
    f = w.things.find((t) => t.def.kind === 'finial'),
    cracks = m.fullPress;
  m.fullPress = false;
  if (rulesOf(w).sets) return creep(w, m, cracks, dt);
  if (!f || typeof f.data.frost !== 'number' || h.mode === 'held' || h.mode === 'lost') return;
  if (cracks && h.glaze > 0.04) {
    h.glaze = Math.max(0, h.glaze - T.frost[2]);
    emit(w, 'crack', h, { power: 0.6, id: 'glaze' });
  }
  if (h.on && h.mode !== 'door' && frosted(w, h)) {
    const away = Math.abs(h.vx) > 0.3 && Math.sign(h.vx) === Math.sign(delta(shellOf(w, h.shell), h.u, f.u) || 1);
    if (!away) h.glaze = Math.min(1, h.glaze + T.frost[0] * (h.squash > 0.9 ? 0.25 : 1) * dt);
  } else h.glaze = Math.max(0, h.glaze - T.frost[1] * dt);
}

/** Crumbled clay grows back, but never around somebody. */
export function regrow(w: World, m: Mind, dt: number) {
  for (const id in m.crumbled) {
    if ((m.crumbled[id] -= dt) > 0) continue;
    m.crumbled[id] = 0;
    const h = w.hero,
      hit = blockAt(w, h.shell, h.u, h.y, T.half * scaleOf(h.size) - 0.01, heightOf(w)),
      chunk = w.chunks.some((l) => blockAt(w, l.shell, l.u, l.y, 0.2, 0.3)?.b.id === id);
    if (hit?.b.id === id || chunk) m.crumbled[id] = 0.15;
    else {
      delete m.crumbled[id];
      emit(w, 'regrow', w.hero, { id });
    }
  }
}
