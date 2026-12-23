/** src/pot/level/keep.ts: what is worth keeping between two visits: who is mended, what was found, and where his last label stands. (Director's.) */
import type { World } from '../../types';
import { taleOf } from './tale';
import { outlines } from './pedal';

export interface Kept {
  v: 1;
  friends: string[];
  prints: string[];
  check: string | null;
  /** Every label he has stamped: the string can pull him back up to them. */ tags?: string[];
  met?: boolean; /* Finial has finished him once: from then on it costs him */
}
export const keep = (w: World): Kept => ({
  v: 1,
  friends: [...w.friends],
  prints: [...w.prints],
  check:
    w.things.find(
      (t) =>
        t.def.kind === 'check' && t.shell === w.check.shell && t.u === w.check.u && Math.abs(t.y - w.check.y) < 0.1,
    )?.def.id ?? null,
  tags: w.things.filter((t) => t.def.kind === 'check' && t.data.stamped).map((t) => t.def.id),
  ...(taleOf(w).seen.has('meeting') ? { met: true } : {}),
});
/** To be called on a new world, before its first step. */
export function restore(w: World, k: Kept) {
  const tale = taleOf(w),
    h = w.hero;
  for (const who of k.friends) {
    const f = tale.friends.find((x) => x.who === who);
    if (!f || f.given) continue;
    Object.assign(f, { given: true, busy: false, mode: 'idle', modeT: 0, trust: 1, shell: 'out', u: f.home, y: 0 });
    f.t.on = 1;
    Object.assign(f.t, { shell: 'out', u: f.home, y: 0 });
    w.friends.push(who);
    w.flags[who] = 1;
    if (who === 'slice') w.flags.free = 1;
    h.max = Math.max(1, h.max - 1);
  }
  for (const id of k.prints) {
    const t = w.things.find((x) => x.def.id === id && x.def.kind === 'print');
    if (t && !t.on) {
      t.on = 1;
      w.prints.push(id);
    }
  }
  for (const t of w.things)
    if (t.def.kind === 'check' && (k.tags?.includes(t.def.id) || t.def.id === k.check)) t.data.stamped = true;
  outlines(w, tale);
  h.size = h.max;
  const c = w.things.find((t) => t.def.id === k.check);
  if (c) {
    w.check = { shell: c.shell, u: c.u, y: c.y };
    Object.assign(h, w.check, { on: null, vx: 0, vy: 0, mode: 'air' });
    h.y += 0.02;
    c.on = 1;
  }
  for (const id of ['waking', 'far-finial', ...(k.met ? ['meeting'] : []), ...(k.friends.length ? ['asked'] : [])])
    tale.seen.add(id);
}

const KEY = 'thumbsquish.pot';
export const saved = {
  get(): Kept | null {
    try {
      const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
      return k && k.v === 1 && (k.friends.length || k.prints.length || k.check) ? k : null;
    } catch {
      return null;
    }
  },
  put(k: Kept) {
    try {
      localStorage.setItem(KEY, JSON.stringify(k));
    } catch {
      /* then not */
    }
  },
  forget() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing to forget */
    }
  },
};
