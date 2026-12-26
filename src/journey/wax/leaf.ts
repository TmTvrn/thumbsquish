/**
 * Leaves of hammered copper that grow on long stalks here. Clay that hits one sticks to it and makes it ring; the more, the longer. Calling the clay back stops it at once.
 * He may ring one himself, by flying into it. What sleeps near a leaf (shell.ts, and the last places) is open for as long as it rings.
 * Nobody stands on a leaf and nothing is stopped by it.
 */
import type { ThingDef } from '../../core/level';
import type { Chunk, Thing, World } from '../../core/world';
import { clamp } from '../../core/math';
import { chunkMind, mindOf } from '../../rules/mind';
import { heightOf } from '../../rules';

/** How long it rings for the first pinch, how much longer for each one after it, and at most. In seconds.
 * `body`: when he flies into it himself; `small`: how much longer if he is tiny. A pebble makes it sing, a lump damps it. */
export const RING = { first: 4, more: 1.8, most: 14, body: 3.2, small: 2.4 };
/** Half its width and height, for clay and for him. */
export const LEAF = { w: 0.42, h: 0.72 };
/** `s`: so many times as big. `note`: what it sounds like, as the number of a key on a piano. */
export const leaf = (shell: string, id: string, u: number, y: number, note = 60, group?: string, s = 1): ThingDef => ({
  id,
  kind: 'leaf',
  s,
  shell,
  u,
  y,
  need: note,
  group,
});
const thing = (w: World, id: string) => w.things.find((t) => t.def.id === id)!;
/** Seconds it will still ring. */
export const ringLeft = (w: World, id: string) => (thing(w, id)?.data.left as number) ?? 0;
export const rings = (w: World, id: string) => ringLeft(w, id) > 0;
const isAt = (t: Thing, o: { u: number; y: number }, more = 0) =>
  Math.abs(o.u - t.u) < LEAF.w * (t.def.s ?? 1) + more && Math.abs(o.y - t.y) < LEAF.h * (t.def.s ?? 1) + more;

function strike(w: World, t: Thing, secs: number, power: number) {
  t.data.left = Math.min(RING.most, Math.max((t.data.left as number) ?? 0, 0) + secs);
  t.data.struck = w.t;
  w.events.push({ type: 'ring', id: t.def.id, shell: t.shell, u: t.u, y: t.y, n: t.def.need, power });
}
/** Clay that comes by takes hold of it, and goes where it goes. Returns how many pinches hang on it. */
function holdClay(w: World, t: Thing): number {
  let n = 0;
  const m = mindOf(w),
    hangs = (t.data.clay as Chunk[]) ?? [];
  t.data.clay = w.chunks.filter((l) => {
    if (l.shell !== t.shell) return false;
    const isOld = hangs.includes(l) && l.state === 'stuck';
    if (!isOld && !(l.state === 'fly' && isAt(t, { u: l.u, y: l.y + 0.1 }, 0.12))) return false;
    if (!isOld) {
      l.state = 'stuck';
      l.t = 0;
      l.vx = l.vy = 0;
      l.on = 'wall';
      Object.assign(chunkMind(m, l), { grip: null, borneFor: 0, riseGravity: 0, sunk: 0 });
      w.events.push({ type: 'stick', id: t.def.id, shell: t.shell, u: l.u, y: l.y, clay: 'fired', power: 0.6 });
    }
    l.u = clamp(l.u, t.u - 0.25, t.u + 0.25);
    l.y = clamp(
      l.y + (t.y - ((t.data.y as number) ?? t.y)),
      t.y - LEAF.h * (t.def.s ?? 1),
      t.y + LEAF.h * (t.def.s ?? 1),
    );
    n += l.n ?? 1;
    return true;
  });
  t.data.y = t.y;
  return n;
}
/** Every leaf of a place, once a step. */
export function runLeaves(w: World, shell: string, dt: number) {
  const h = w.hero;
  for (const t of w.things) {
    if (t.def.kind !== 'leaf' || t.shell !== shell) continue;
    const had = (t.data.had as number) ?? 0,
      n = holdClay(w, t),
      left = (t.data.left as number) ?? 0;
    const fast = Math.hypot(h.vx, h.vy) > 2.5 && !h.on && h.mode !== 'lost' && h.mode !== 'door',
      touches = h.shell === shell && isAt(t, { u: h.u, y: h.y + heightOf(w) / 2 }, 0.35),
      body = RING.body + RING.small * (1 - h.size / 13);
    if (n > had) for (let k = had; k < n; k++) strike(w, t, k === 0 || left <= 0 ? RING.first : RING.more, 0.8);
    else if (n < had && left > 0) {
      // called back: a hand laid on it. (Taken along as he flew through it: that rings it again)
      t.data.left = Math.min(left, touches && !h.on ? body : 0.3);
      w.events.push({ type: 'ringEnd', id: t.def.id, shell, u: t.u, y: t.y, power: 0.5 });
    }
    t.data.had = n;
    if (touches && fast && !t.data.near) strike(w, t, Math.max(0, body - ((t.data.left as number) ?? 0)), 1);
    // (whoever only walks up to it has not rung it yet)
    t.data.near = touches && (fast || !!t.data.near);
    t.data.left = Math.max(0, ((t.data.left as number) ?? 0) - dt);
    t.on = clamp((t.data.left as number) / 1.2, 0, 1);
  }
}
