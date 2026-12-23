/** What is where. Ground under feet, blocks in the way, room overhead, and how far out one must swing to stay clear of a shelf. */
import { TAU, clamp, mix, smooth, wrap } from '../../core/math';
import { clayOf, type World } from '../../core/world';
import type { Block, Clay, Ledge, Shell, Spot } from '../../core/level';
import { delta, within } from '../../core/geometry';
import { T, chunkHalf, chunkTop } from '../tuning';
import { emit, mindOf, nameOf, shellOf, walkR, type Mind } from '../mind';

/** Is this ledge or block there right now? Dry clay that has crumbled is not, for a while; nor is a ridge that has slumped. */
export const isGone = (w: World, id: string): boolean => {
  const m = mindOf(w);
  return (m.crumbled[id] ?? 0) > 0 || (m.slumping[id]?.t ?? 0) > 0.35;
};

const spans = new WeakMap<Ledge, [number, number, number]>();
/** Lowest and highest point of a ledge (kept, until points are added). */
function span(l: Ledge): [number, number, number] {
  let s = spans.get(l);
  if (s && s[2] === l.path.length && !l.id.startsWith('ridge')) return s;
  if (!s) spans.set(l, (s = [0, 0, 0]));
  const p = l.path;
  s[2] = p.length;
  if (l.id.startsWith('ridge')) {
    const a = p[0][1],
      b = p[p.length - 1][1];
    s[0] = Math.min(a, b) - 0.1;
    s[1] = Math.max(a, b) + 0.1;
    return s;
  } // a ridge only ever climbs one way
  s[0] = Infinity;
  s[1] = -Infinity;
  for (const q of p) {
    if (q[1] < s[0]) s[0] = q[1];
    if (q[1] > s[1]) s[1] = q[1];
  }
  return s;
}
/** geom.ledgeY, found by halving instead of walking along: this is asked hundreds of times a step. */
export function topAt(
  s: Shell,
  l: Ledge,
  u: number,
  pad = 0,
  near = Infinity,
  g?: World['groups'][string],
): number | null {
  const p = l.path,
    n = p.length,
    a = p[0][0],
    b = p[n - 1][0],
    v = u - (g?.du ?? 0);
  let best: number | null = null;
  for (let k = s.flat ? 0 : Math.ceil((a - pad - v) / TAU); (!s.flat || !k) && v + k * TAU <= b + pad; k++) {
    // (a flat place does not go round)
    const q = v + k * TAU;
    if (q < a - pad) break;
    const x = clamp(q, a, b);
    let lo = 1,
      hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (p[mid][0] < x) lo = mid + 1;
      else hi = mid;
    }
    const c = p[lo - 1],
      d = p[lo],
      y = mix(c[1], d[1], clamp((x - c[0]) / Math.max(1e-6, d[0] - c[0]), 0, 1)) + (g?.dy ?? 0);
    if (best === null || (near === Infinity ? y > best : Math.abs(y - near) < Math.abs(best - near))) best = y;
  }
  return best;
}
/** The shelves that could matter around here in the next moment (so that looking ahead stays cheap). The same list every time: use it at once. */
const around: Ledge[] = [];
export function shelvesNear(w: World, shell: string, u: number, y: number, reach: number): Ledge[] {
  const s = shellOf(w, shell),
    where = mindOf(w).ridgeShell,
    pad = 2.6 / walkR(s, y);
  around.length = 0;
  const see = (l: Ledge) => {
    const g = l.group ? w.groups[l.group] : undefined,
      sp = span(l),
      dy = g?.dy ?? 0;
    if (
      sp[1] + dy > y - reach &&
      sp[0] + dy < y + reach &&
      !isGone(w, l.id) &&
      (l.path[l.path.length - 1][0] - l.path[0][0] >= TAU ||
        within(s, l.path[0][0], l.path[l.path.length - 1][0], u - (g?.du ?? 0), pad) !== null)
    )
      around.push(l);
  };
  for (const l of s.ledges) see(l);
  for (const l of w.ridges) if ((where[l.id] ?? shell) === shell) see(l);
  return around;
}

export interface Ground {
  id: string;
  y: number;
  clay: Clay;
  slope: number;
  group?: string;
  sponge?: boolean;
}
/** The highest thing to stand on at u whose top is between `lo` and `hi`. */
export function groundAt(
  w: World,
  shell: string,
  u: number,
  half: number,
  lo: number,
  hi: number,
  skip?: string,
): Ground | null {
  const s = shellOf(w, shell),
    pad = half / walkR(s, hi),
    where = mindOf(w).ridgeShell;
  let best: Ground | null = null;
  for (let n = 0; n < s.ledges.length + w.ridges.length; n++) {
    const own = n < s.ledges.length,
      l = own ? s.ledges[n] : w.ridges[n - s.ledges.length];
    if (l.id === skip || (!own && (where[l.id] ?? shell) !== shell)) continue;
    const g = l.group ? w.groups[l.group] : undefined,
      sp = span(l),
      dy = g?.dy ?? 0;
    if (sp[0] + dy > hi || sp[1] + dy < lo || isGone(w, l.id)) continue;
    let y = topAt(s, l, u, pad * 0.45, hi, g);
    if (y !== null && y > hi + 1e-6) y = topAt(s, l, u, pad * 0.45, (lo + hi) / 2, g);
    if (y !== null && y <= hi + 1e-6 && y >= lo && (!best || y > best.y)) {
      const e = 0.04,
        a = topAt(s, l, u - e, pad, y, g) ?? y,
        b = topAt(s, l, u + e, pad, y, g) ?? y;
      best = { id: l.id, y, clay: clayOf(w, l), slope: clamp((b - a) / (2 * e * walkR(s, y)), -2, 2), group: l.group };
    }
  }
  for (const b of s.blocks) {
    if (b.id === skip) continue;
    const g = b.group ? w.groups[b.group] : undefined,
      y = b.y1 + (g?.dy ?? 0);
    if (
      y <= hi + 1e-6 &&
      y >= lo &&
      (!best || y > best.y) &&
      !isGone(w, b.id) &&
      within(s, b.u0 + (g?.du ?? 0), b.u1 + (g?.du ?? 0), u, pad - 0.012 / walkR(s, y)) !== null
    )
      best = { id: b.id, y, clay: clayOf(w, b), slope: 0, group: b.group };
  }
  for (const l of w.chunks)
    if (l.state === 'stuck' && !l.china && l.shell === shell) {
      const y = l.y + chunkTop(l.n),
        id = nameOf(l);
      if (
        id !== skip &&
        y <= hi + 1e-6 &&
        y >= lo &&
        (!best || y > best.y) &&
        Math.abs(delta(s, u, l.u)) * walkR(s, y) < chunkHalf(l.n) + half * 0.55
      )
        best = { id, y, clay: 'firm', slope: 0 };
    }
  for (const t of w.things)
    if (t.def.kind === 'sponge' && t.shell === shell) {
      const y = t.y + T.spongeTop;
      if (
        y <= hi + 1e-6 &&
        y >= lo &&
        (!best || y > best.y) &&
        Math.abs(delta(s, u, t.u)) * walkR(s, y) < (t.def.w ?? 2 * T.spongeHalf) / 2 + half * 0.45
      )
        best = { id: t.def.id, y, clay: 'firm', slope: 0, group: t.def.group, sponge: true };
    }
  return best;
}
/** The first block a box at (u, y) with this half width and height overlaps. v: u in the block's own turn. */
export function blockAt(
  w: World,
  shell: string,
  u: number,
  y: number,
  half: number,
  tall: number,
  skip?: string,
): { b: Block; dy: number; du: number; v: number } | null {
  const s = shellOf(w, shell);
  for (const b of s.blocks) {
    const g = b.group ? w.groups[b.group] : undefined,
      dy = g?.dy ?? 0;
    if (b.id === skip || y >= b.y1 + dy - 0.02 || y + tall <= b.y0 + dy + 0.02 || isGone(w, b.id)) continue;
    const du = g?.du ?? 0,
      v = within(s, b.u0 + du, b.u1 + du, u, half / walkR(s, y));
    if (v !== null) return { b, dy, du, v };
  }
  return null;
}
/** How far it is from these feet up to the first block overhead (Infinity: open sky, 0: inside one). */
export function headroom(w: World, shell: string, u: number, y: number, half: number): number {
  const s = shellOf(w, shell);
  let room = Infinity;
  for (const b of s.blocks) {
    const g = b.group ? w.groups[b.group] : undefined,
      dy = g?.dy ?? 0;
    if (b.y1 + dy - 0.02 <= y || b.y0 + dy - y >= room || isGone(w, b.id)) continue;
    if (within(s, b.u0 + (g?.du ?? 0), b.u1 + (g?.du ?? 0), u, half / walkR(s, y)) !== null)
      room = Math.max(0, b.y0 + dy - y);
  }
  return room;
}
/** From here to standing clear of a block on that side, in radians (signed). */
export const clearOf = (
  s: Shell,
  hit: { b: Block; du: number; v: number },
  half: number,
  y: number,
  side: 1 | -1,
): number =>
  side > 0 ? hit.b.u1 + hit.du + half / walkR(s, y) - hit.v : hit.b.u0 + hit.du - half / walkR(s, y) - hit.v;

/**
 * How far from the wall the middle of a round body must be at (u, y..y+tall) so that it is in front of every shelf there, not in it.
 * 0: nothing in the way. ahead: seconds from now (moving shelves will have moved). over: tops up to this far above the feet are ground, not obstacle.
 */
export function clearance(
  w: World,
  shell: string,
  u: number,
  y: number,
  tall: number,
  body: number,
  over: number,
  ahead = 0,
  blocks = false,
  skipChunk = -1,
  shelves = shelvesNear(w, shell, u, y, 3),
): number {
  const s = shellOf(w, shell),
    R = walkR(s, y);
  let need = 0;
  for (const l of shelves) {
    const g = l.group ? w.groups[l.group] : undefined,
      du = g ? g.du + g.vu * ahead : 0,
      dy = g ? g.dy + g.vy * ahead : 0,
      sp = span(l);
    if (sp[1] + dy <= y + over || sp[0] + dy - T.shelfThick >= y + tall || (ahead === 0 && isGone(w, l.id))) continue;
    const p = l.path,
      a = p[0][0],
      b = p[p.length - 1][0],
      ring = !s.flat && b - a >= TAU - 1e-3;
    if (!ring && within(s, a, b, u - du, body / R) === null && b - a < TAU) continue;
    for (let q = -2; q <= 2; q++) {
      const x = q * 0.5 * body * 0.96,
        uu = u - du + x / R,
        top = topAt(s, l, uu, 0, y - dy + tall / 2 + T.shelfThick / 2);
      if (top === null || top + dy <= y + over || top + dy - T.shelfThick >= y + tall) continue;
      let v = uu;
      if (!ring && !s.flat && b - a < TAU) v = (a + b) / 2 + wrap(uu - (a + b) / 2);
      const end = ring ? 1 : Math.max(0, Math.min(v - a, b - v)) * R,
        round = ring ? 1 : Math.sqrt(clamp(1 - (1 - clamp(end / 0.55, 0, 1)) ** 2, 0, 1)); // shelves are rounded off at their ends
      need = Math.max(need, l.depth * round + Math.sqrt(Math.max(0, body * body - x * x)) + 0.03);
    }
  }
  for (const l of w.chunks)
    if (
      l.state === 'stuck' &&
      l.shell === shell &&
      l.id !== skipChunk &&
      l.y + T.chunkTop > y + over &&
      l.y - 0.15 < y + tall
    ) {
      const x = Math.abs(delta(s, u, l.u)) * R,
        reach = 0.36 + body;
      if (x < reach)
        need = Math.max(
          need,
          Math.abs(l.r - rWall(s, l.y)) +
            0.3 * Math.sqrt(1 - Math.min(1, (x / reach) ** 2)) +
            Math.sqrt(Math.max(0, body * body - Math.max(0, x - 0.2) ** 2)),
        );
    }
  if (blocks) {
    const hit = blockAt(w, shell, u, y, body, tall);
    if (hit) need = Math.max(need, hit.b.depth + body + 0.03);
  }
  return need;
}
const rWall = (s: Shell, y: number) => walkR(s, y) - s.side * 0.62;

/** The lean-out: `rest` is where one wants to be; known trouble ahead (from `path`, seconds → clearance) is reached in one smooth arc, then a soft spring brings one back in. */
export function swing(
  who: { out: number; outSpeed: number },
  rest: number,
  path: (t: number) => number,
  dt: number,
  looks = 12,
): void {
  let want = 0,
    now = 0,
    pace = 7.5;
  for (let k = 0; k <= looks; k++) {
    const t = (k / looks) * T.leanAhead,
      need = path(t);
    if (k === 0) now = need;
    if (need > who.out && t > 0) pace = Math.max(pace, (need - who.out) / t);
    if (need > rest) want = Math.max(want, mix(rest, need, smooth(0, 1, 1 - t / T.leanAhead)));
  }
  const stiffness = 11,
    before = who.out;
  who.outSpeed += ((rest - who.out) * stiffness * stiffness - 2 * stiffness * who.outSpeed) * dt;
  let next = who.out + who.outSpeed * dt;
  if (want > next) next = Math.min(want, Math.max(next, before + pace * dt)); // a surprise is met briskly, never with a jump...
  if (now > next) next = now; // ...unless he would be in the clay
  if (next !== before + who.outSpeed * dt) who.outSpeed = clamp((next - before) / dt, -7, 7);
  who.out = next;
}

/** The slip (liquid clay running down the wall) that covers this place, if any. */
export const slipAt = (w: World, shell: string, u: number, y: number) =>
  w.things.find(
    (t) =>
      t.def.kind === 'slip' &&
      t.shell === shell &&
      y < t.y &&
      y > (t.def.y1 ?? 0) + t.y - t.def.y &&
      Math.abs(delta(shellOf(w, shell), u, t.u)) * walkR(shellOf(w, shell), y) < (t.def.w ?? 1) / 2,
  );
/** Free of blocks: a standing (or lying) body of this size fits here. */
export const fits = (w: World, shell: string, u: number, y: number, half: number, tall: number) =>
  !blockAt(w, shell, u, y, half - 0.01, tall);

/** Something solid has moved into him, or he has grown: the nearest place that is free. Returns false when he had to be moved far. */
export function unstick(w: World, m: Mind, half: number, low: number): boolean {
  const h = w.hero,
    s = shellOf(w, h.shell);
  for (let turn = 0; turn < 4; turn++) {
    const hit = blockAt(w, h.shell, h.u, h.y, half - 0.01, low, turn === 0 ? (h.on ?? undefined) : undefined);
    if (!hit) return true;
    const R = walkR(s, h.y),
      g = hit.b.group ? w.groups[hit.b.group] : undefined;
    let best: { u: number; y: number; d: number } | null = null;
    const way = (u: number, y: number, d: number) => {
      if ((!best || d < best.d) && fits(w, h.shell, u, y, half, low)) best = { u, y, d };
    };
    for (const side of [1, -1] as const) {
      const e = clearOf(s, hit, half, h.y, side);
      way(h.u + e, h.y, Math.abs(e) * R * (g && Math.sign(g.vu) === side ? 0.4 : 1));
    }
    way(h.u, hit.b.y1 + hit.dy, hit.b.y1 + hit.dy - h.y);
    way(h.u, hit.b.y0 + hit.dy - low - 0.01, h.y + low - hit.b.y0 - hit.dy);
    if (!best)
      for (let d = 0.25; d < 8 && !best; d += 0.25)
        for (const [x, y] of [
          [d, 0],
          [-d, 0],
          [0, d],
          [d, d],
          [-d, d],
          [0, -d],
        ] as const)
          if (h.y + y > s.floor + 0.5) way(h.u + x / R, h.y + y, d);
    if (!best) return false;
    const to = best as { u: number; y: number; d: number };
    if (to.d > 0.3) {
      emit(w, 'squeeze', h, { power: clamp(to.d, 0, 1) });
      h.on = null;
      h.onClay = null;
    }
    if (to.u !== h.u && Math.sign(to.u - h.u) !== Math.sign(h.vx)) h.vx = 0;
    if (to.y !== h.y) {
      h.vy = 0;
      m.stepLeft = 0;
    }
    h.u = to.u;
    h.y = to.y;
  }
  return false;
}

const apart = (w: World, a: Spot, b: Spot) =>
  Math.hypot(delta(shellOf(w, a.shell), a.u, b.u) * walkR(shellOf(w, a.shell), a.y), a.y - b.y);
/** Are these two places closer than d (along the wall)? */
export const near = (w: World, a: Spot, b: Spot, d: number) => a.shell === b.shell && apart(w, a, b) < d;
