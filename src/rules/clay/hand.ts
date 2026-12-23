/** His hand on his own clay: tearing a pinch off, winding up, whistling, taking a chunk back in. sim/throw.ts says where it goes, sim/chunks.ts what it does out there. Clay is never lost. */
import { clamp } from '../../core/math';
import type { Input } from '../../core/input';
import type { Chunk, World } from '../../core/world';
import { delta } from '../../core/geometry';
import { POT_PINCHES, T, chunkHalf, rulesOf, scaleOf } from '../tuning';
import { emit, chunkMind, mindOf, nameOf, setMode, shellOf, walkR, type Mind } from '../mind';
import { goHome } from './chunks';
import { throwChunk } from './throw';

const isOut = (l: Chunk) => l.state === 'stuck' || l.state === 'fly';

/** The throw button, let go, throws where he aims; held, it winds up for a longer throw (or, without Rules.windsUp, whistles everything home). `isFree`: he can do as he is told. */
export function handleClay(w: World, m: Mind, i: Input, isFree: boolean, dt: number) {
  const h = w.hero,
    { windsUp } = rulesOf(w);
  m.upRecently = i.y > 0.4 ? 0.09 : Math.max(0, m.upRecently - dt); // letting go of up a moment too soon still aims up
  if (i.throw && !m.prev.throw) {
    m.throwHeld = 0;
    m.throwDone = false;
    if (windsUp && h.size <= 1 && isFree) {
      m.throwDone = true;
      emit(w, 'empty', h);
    }
  }
  if (i.throw && !m.throwDone) aim(w, m, i, dt);
  if (!i.throw && m.prev.throw && !m.throwDone && isFree && m.tearing < 0) {
    if (h.size > 1) {
      m.tearing = 0;
      m.throwAim = m.aimHeld;
      setMode(h, 'throw');
      emit(w, 'tear', h, { n: h.size });
    } else {
      h.aim = null;
      emit(w, 'empty', h);
    }
  }
  if (!i.throw && m.tearing < 0 && h.mode !== 'throw') {
    h.aim = null;
    h.wind = 0;
  }
  if (m.tearing >= 0 && (m.tearing += dt) >= T.tearTime) {
    m.tearing = -1;
    throwChunk(w, m);
    h.wind = 0;
  }
  if (h.mode === 'throw' && m.tearing < 0 && h.modeT > T.throwTime) {
    h.aim = null;
    setMode(h, h.on ? 'ground' : 'air');
  }
  if (i.call && !m.prev.call) {
    if (!windsUp || w.chunks.some(isOut)) whistle(w, m);
    else if (!w.chunks.some((l) => l.state === 'home')) emit(w, 'empty', h, { id: 'call' });
  }
  if (h.mode === 'call' && (h.modeT > 0.4 || !h.on)) setMode(h, h.on ? 'ground' : 'air');
  if (i.squash && h.squash > 0.9 && h.on && !m.swimming) takeIn(w, m);
}

/** While throw is held. */
function aim(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero;
  m.throwHeld += dt;
  m.aimHeld = m.upRecently > 0 ? 1 : i.y < -0.4 || i.squash ? -1 : 0;
  h.aim ??= { x: 0, y: 0 };
  h.aim.x = h.face;
  h.aim.y = m.aimHeld;
  if (rulesOf(w).windsUp) {
    const before = h.wind;
    h.wind = clamp((m.throwHeld - T.windAfter) / T.windTime, 0, 1);
    if (before === 0 && h.wind > 0) emit(w, 'wind', h);
    if (before < 1 && h.wind === 1) emit(w, 'wound', h);
    if (h.size <= 1) h.aim = null;
  } else if (m.throwHeld >= T.whistleTime && w.chunks.some(isOut)) {
    m.throwDone = true;
    h.aim = null;
    whistle(w, m);
  }
}

/** Calls everything home, one after the other. */
export function whistle(w: World, m: Mind) {
  const h = w.hero;
  let n = 0;
  for (const l of w.chunks) if (isOut(l)) goHome(m, l, 0.06 * n++);
  emit(w, 'call', h, { n });
  if (h.on && h.mode !== 'pull') setMode(h, 'call');
}

/** So long a stamped chunk lies before he can have it again. */
export const STAMPED = 0.5;

/** Takes n pinches off him, never below five, and leaves them as one 'taken' chunk at his feet: calling does not bring it. Returns how many went. */
export function stampOff(w: World, n: number): number {
  const h = w.hero,
    k = Math.min(n, h.size - POT_PINCHES);
  if (k <= 0) return 0;
  h.size -= k;
  // (`t`: when it was stamped)
  const l: Chunk = {
    id: mindOf(w).nextId++,
    shell: h.shell,
    u: h.u,
    y: h.y,
    r: h.r,
    vx: 0,
    vy: 0,
    state: 'taken',
    t: w.t,
    on: h.on,
    n: k,
  };
  w.chunks.push(l);
  return k;
}

/** A 'taken' chunk he touches is his again. */
export function pickUp(w: World) {
  const h = w.hero;
  if (h.mode === 'held' || h.mode === 'lost' || h.mode === 'door') return;
  const s = shellOf(w, h.shell),
    reach = T.half * scaleOf(h.size),
    l = w.chunks.find(
      (l) =>
        l.state === 'taken' &&
        l.shell === h.shell &&
        w.t - l.t >= STAMPED &&
        Math.abs(delta(s, h.u, l.u)) * walkR(s, h.y) < reach + chunkHalf(l.n) * 0.6 &&
        Math.abs(h.y - l.y) < 0.4,
    );
  if (!l) return;
  h.size = Math.min(h.max, h.size + (l.n ?? 1));
  w.chunks = w.chunks.filter((c) => c !== l);
  emit(w, 'absorb', h, { n: h.size, id: String(l.id) });
}

/** A fresh press on top of a chunk takes it back in. */
function takeIn(w: World, m: Mind) {
  const h = w.hero,
    s = shellOf(w, h.shell);
  for (const l of w.chunks) {
    if (l.state !== 'stuck' || l.shell !== h.shell || chunkMind(m, l).landedAtPress >= m.pressCount) continue;
    const isUnderFoot = h.on === nameOf(l);
    if (isUnderFoot || (Math.abs(delta(s, h.u, l.u)) * walkR(s, h.y) < 0.38 && Math.abs(h.y - l.y) < 0.3)) {
      goHome(m, l, 0);
      if (isUnderFoot) chunkMind(m, l).atOnce = true;
    }
  }
}
