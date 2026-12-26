/**
 * Where there is room on the wall. A drawing is brushed on bare clay: never across a hole, never into a ledge or through a block.
 * Everything that is in the way of one drawing is kept in the drawing's own units, x along the wall and y up it, from the place it belongs to.
 */
import { delta, wallR, wallTop } from '../../core/geometry';
import { TAU } from '../../core/math';
import type { Level, Shell } from '../../core/level';

/** r > 0: a round hole at (x0, y0). Otherwise a box. */
export interface Bar {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  r: number;
}
export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** How far down the wall a ledge is smeared: the clay ones reach far, a rule or a shard is thin. */
const under = (look: string | undefined, side: number) =>
  !look || look === 'ring' || look === 'handle'
    ? side > 0
      ? 0.92
      : 0.68
    : look === 'brush' || look === 'ruler' || look === 'string'
      ? 0.2
      : 0.32;
/** What is in the way within `reach` units of (u, y). Things that move are not: they pass in front. */
export function barsNear(level: Level, s: Shell, u: number, y: number, reach: number): Bar[] {
  const R = s.flat ? 1 : wallR(s, y),
    out: Bar[] = [],
    box = (u0: number, u1: number, y0: number, y1: number) => {
      const mid = delta(s, (u0 + u1) / 2, u) * R,
        h = ((u1 - u0) / 2) * R;
      for (const k of s.flat ? [0] : [-1, 0, 1]) {
        const x = mid + k * TAU * R;
        if (x - h < reach && x + h > -reach && y0 - y < reach && y1 - y > -reach)
          out.push({ x0: x - h, x1: x + h, y0: y0 - y, y1: y1 - y, r: 0 });
      }
    };
  for (const l of s.ledges) {
    if (l.group || l.look === 'none') continue;
    const p = l.path,
      strap = l.look === 'handle';
    for (let i = 0; i < p.length - 1;) {
      let j = i + 1;
      const T = strap && i > 4 && i < p.length - 5 ? 0.3 : under(l.look, s.side);
      /* the handle arches away from the wall */ while (j < p.length - 1 && Math.abs(p[j + 1][1] - p[i][1]) < 0.12) j++;
      box(
        p[i][0] - (i ? 0 : 0.12 / R),
        p[j][0] + (j === p.length - 1 ? 0.12 / R : 0),
        Math.min(p[i][1], p[j][1]) - T,
        Math.max(p[i][1], p[j][1]) + 0.03,
      );
      i = j;
    }
  }
  for (const b of s.blocks) if (!b.group && b.look !== 'none') box(b.u0 - 0.05 / R, b.u1 + 0.05 / R, b.y0, b.y1 + 0.03);
  for (const d of level.doors)
    if (d.id !== 'mouth')
      for (const q of [d.a, d.b])
        if (q.shell === s.id && !s.flat) {
          const x = delta(s, q.u, u) * R,
            Y = q.y + 0.42 - y;
          if (Math.abs(x) < reach + 1.3 && Math.abs(Y) < reach + 1.3) out.push({ x0: x, x1: x, y0: Y, y1: Y, r: 1.24 });
        }
  if (!s.flat && s.side > 0) {
    const t = wallTop(s, 0) - 0.72 - y;
    if (t < reach) out.push({ x0: -99, x1: 99, y0: t, y1: 99, r: 0 });
  } // and under the rim it ends
  return out;
}
/** How far (x, y) is from whatever is nearest. Less than nothing: inside it. */
export function gap(bars: Bar[], x: number, y: number): number {
  let d = 9;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    let q: number;
    if (b.r) q = Math.hypot(x - b.x0, y - b.y0) - b.r;
    else {
      const X = Math.max(b.x0 - x, x - b.x1),
        Y = Math.max(b.y0 - y, y - b.y1);
      q = X > 0 && Y > 0 ? Math.hypot(X, Y) : Math.max(X, Y);
    }
    if (q < d) d = q;
  }
  return d;
}
/** Does a box lie on bare wall, all of it? */
export function bare(bars: Bar[], q: Box, air = 0.05): boolean {
  for (const b of bars) {
    if (b.r) {
      const x = Math.max(q.x0 - b.x0, 0, b.x0 - q.x1),
        y = Math.max(q.y0 - b.y0, 0, b.y0 - q.y1);
      if (Math.hypot(x, y) < b.r + air) return false;
    } else if (q.x0 - air < b.x1 && q.x1 + air > b.x0 && q.y0 - air < b.y1 && q.y1 + air > b.y0) return false;
  }
  return true;
}
export interface Fit {
  k: number;
  dx: number;
  dy: number;
  flip: boolean;
  ok: boolean;
}
/**
 * Room for a drawing whose lines fill the box `q` (at scale 1, around its own middle): as big as it was meant, and where it was meant; or else smaller, or a little to the side.
 * It never lets go of the place it belongs to. soft: what it would rather not cover, and `mind`, how much that matters. loose: there is no room there at all, so somewhere near will have to do.
 */
export function room(
  bars: Bar[],
  soft: Box[],
  q: Box,
  want: number,
  least: number,
  side: number,
  turn = false,
  prefer = false,
  mind = 0.3,
  loose = false,
): Fit {
  let best: Fit = { k: want, dx: 0, dy: 0, flip: prefer, ok: false },
    top = -9;
  for (let k = want; k >= least - 1e-6; k -= 0.05)
    for (const flip of turn ? [false, true] : [false])
      for (let i = 0; i <= 90; i++) {
        const dx = ((i + 1) >> 1) * (i & 1 ? 0.1 : -0.1);
        if (Math.abs(dx) > side) break;
        const x0 = (flip ? -q.x1 : q.x0) * k + dx,
          x1 = (flip ? -q.x0 : q.x1) * k + dx;
        if (!loose && (x0 > 0.1 || x1 < -0.1)) continue;
        for (const dy of loose ? [0, 0.3, 0.6, 0.9, -0.3, -0.6, -0.9] : [0, 0.08, 0.16, 0.26, -0.1]) {
          const v = k * 1.6 - Math.abs(dx) * 0.22 - Math.abs(dy) * 0.5 - (flip === prefer ? 0 : 0.04);
          if (v <= top) continue;
          const B = { x0, x1, y0: q.y0 * k + dy, y1: q.y1 * k + dy };
          if (!bare(bars, B)) continue;
          let c = 0;
          for (const o of soft)
            c +=
              Math.max(0, Math.min(B.x1, o.x1) - Math.max(B.x0, o.x0)) *
              Math.max(0, Math.min(B.y1, o.y1) - Math.max(B.y0, o.y0));
          const V = v - mind * c;
          if (V > top) {
            top = V;
            best = { k, dx, dy, flip, ok: true };
          }
        }
      }
  return best;
}
/** The longest free stretch for a strip `long` units wide and `high` tall, inside its own width: [from, to, scale]. */
export function stretch(bars: Bar[], long: number, high: number, least = 0.6): { x0: number; x1: number; k: number } {
  let best = { x0: -long / 2, x1: long / 2, k: least },
    top = 0;
  const n = Math.max(1, Math.round(long / 0.1)),
    w = long / n;
  for (let k = 1; k >= least - 1e-6; k -= 0.05) {
    let from = 0;
    for (let i = 0; i <= n; i++) {
      const x = -long / 2 + i * w,
        free = i < n && bare(bars, { x0: x, x1: x + w, y0: -0.16, y1: high * k }, 0.03);
      if (!free) {
        const v = (i - from) * w * k ** 1.3;
        if (v > top + 1e-6) {
          top = v;
          best = { x0: -long / 2 + from * w, x1: x, k };
        }
        from = i + 1;
      }
    }
  }
  return best;
}
