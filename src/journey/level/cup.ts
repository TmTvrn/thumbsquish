/** Getting home: the cup at the end that is exactly his size, and the biggest chunk of him lying about (for shadows, plants and planks). */
import { damp } from '../../core/math';
import type { World } from '../../core/world';
import { emit, mindOf, setMode } from '../../rules/mind';
import { whistle } from '../../rules/clay/hand';
/** 0..1: how far he has sunk into the cup. */
export const homeOf = (w: World) => w.flags.home ?? 0;
/** The biggest chunk of him that lies in this place. */
export function biggestChunk(
  w: World,
  shell: string,
): { x: number; y: number; r: number; n: number; on: string | null } | null {
  let b = null as World['chunks'][number] | null;
  for (const l of w.chunks)
    if (l.shell === shell && (l.state === 'stuck' || l.state === 'fly') && (!b || (l.n ?? 1) > (b.n ?? 1))) b = l;
  return b && { x: b.u, y: b.y, r: 0.24 * (b.n ?? 1) ** 0.36, n: b.n ?? 1, on: b.on };
}
/** Into the cup from above (not while it is `shut`), all of him that he has with him; what still lies about comes after him (not what is 'taken'). Once he has sunk in, a jump or a fresh push to a side gets him out again: it stays lit. */
export function settle(
  w: World,
  dt: number,
  cup: { shell: string; u: number; y: number; r: number; rim: number; shut?: boolean },
) {
  const h = w.hero,
    m = mindOf(w),
    d = h.u - cup.u,
    push = Math.abs(m.prev.x) > 0.4 ? Math.sign(m.prev.x) : 0;
  if (h.shell !== cup.shell) return;
  if (h.act === 'home') {
    w.flags.home = Math.min(1, homeOf(w) + dt * 1.1);
    w.flags.brought = Math.max(w.flags.brought ?? 0, h.size);
    h.u = damp(h.u, cup.u, 9, dt);
    h.y = damp(h.y, cup.y, 11, dt);
    h.vx = h.vy = 0;
    h.squash = damp(h.squash, 0, 6, dt);
    h.mode = 'held';
    for (const l of w.chunks)
      if (l.state === 'home' && l.shell === h.shell && Math.hypot(l.u - h.u, l.y - h.y) < 0.9 && h.size < h.max) {
        h.size++;
        if ((l.n ?? 1) > 1) l.n!--;
        else l.n = 0;
        w.events.push({ type: 'absorb', shell: h.shell, u: h.u, y: h.y, n: h.size, id: String(l.id) });
      }
    w.chunks = w.chunks.filter((l) => l.n !== 0);
    const isFresh = push !== 0 && push !== w.flags.push; // not the way he was already holding
    w.flags.push = push;
    if (homeOf(w) >= 1 && (m.prev.jump || isFresh)) {
      h.act = null;
      setMode(h, 'air');
      h.y = cup.rim;
      h.vy = 8.5;
      w.flags.out = 1;
    }
    return;
  }
  if (w.flags.out) {
    if (Math.abs(d) > cup.r + 0.6) w.flags.out = 0;
    return;
  }
  if (cup.shut) return;
  if (
    Math.abs(d) < cup.r * 0.6 &&
    h.y < cup.rim + 0.12 &&
    h.vy <= 0.1 &&
    h.mode !== 'door' &&
    h.mode !== 'lost' &&
    h.mode !== 'held'
  ) {
    h.act = 'home';
    w.flags.push = push;
    h.mode = 'held';
    h.modeT = 0;
    h.on = null;
    h.wind = 0;
    h.aim = null;
    w.flags.home = Math.max(0.01, homeOf(w));
    if (w.chunks.some((l) => l.state === 'stuck' || l.state === 'fly')) {
      whistle(w, m);
      h.mode = 'held';
    }
    w.events.push({ type: 'home', shell: h.shell, u: cup.u, y: cup.y, n: h.size });
  }
}
/** The last hole of a level. Once the cup is lit (or `open` says so) he walks into it, and is gone: level/index.ts makes a new round of it, or the next level begins (main.ts). */
export function onward(w: World, hole: { shell: string; u: number; y: number }, open = homeOf(w) >= 1) {
  const h = w.hero;
  if (h.shell !== hole.shell || !open || h.act === 'home' || h.mode === 'door' || h.mode === 'lost' || w.flags.gone)
    return;
  if (h.u < hole.u - 0.4 || Math.abs(h.y - hole.y) > 1) return;
  mindOf(w).door = { from: { ...hole }, to: { ...w.level.start }, id: 'again' };
  setMode(h, 'door');
  h.vx = h.vy = 0;
  h.on = null;
  h.aim = null;
  w.flags.again = 1;
  emit(w, 'door', h, { id: 'again' });
}
