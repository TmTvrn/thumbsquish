/**
 * Finds ways over the pot by trying them. A move is a small closed-loop controller (it watches the world and steers);
 * a move is possible if it works in a trial world that runs the real rules. So when the rules change, the ways change with them.
 */
import { createWorld, isGone, step, DT } from '../../rules';
import { jumpOf } from '../../rules/tuning';
import { delta, isOpen, ledgeY, walkR, within } from '../../core/geometry';
import { TAU } from '../../core/math';
import { noInput, type Input } from '../../core/input';
import type { Level } from '../../core/level';
import type { World } from '../../core/world';

export interface Node {
  shell: string;
  on: string;
  u: number;
  y: number;
}
export type Kind = 'walk' | 'jump' | 'spring' | 'step' | 'pull' | 'door' | 'crawl';
export interface Move {
  kind: Kind;
  run?: boolean;
  dir?: 1 | -1;
  to: Node;
}
export interface Edge {
  move: Move;
  end: Node;
  cost: number;
}
export const keyOf = (n: Node) =>
  `${n.shell}|${n.on}|${Math.round((n.shell === 'out' || n.shell === 'in' ? ((n.u % TAU) + TAU) % TAU : n.u) * 7)}`;

/** The level as it is this moment, without its story or anything that acts on its own. */
export function trialLevel(w: World): Level {
  const shells = Object.fromEntries(
    Object.entries(w.level.shells).map(([id, s]) => [
      id,
      { ...s, ledges: s.ledges.filter((l) => !isGone(w, l.id)), blocks: s.blocks.filter((b) => !isGone(w, b.id)) },
    ]),
  );
  return {
    ...w.level,
    shells,
    doors: [],
    zones: [],
    things: w.level.things.filter((t) => t.kind === 'sponge' || t.kind === 'water' || t.kind === 'slip'),
    script: undefined,
  };
}
/** Only what is near a place: trials run several times faster. */
function nearLevel(l: Level, n: Node): Level {
  const s = l.shells[n.shell];
  if (s.flat) return l;
  const R = walkR(s, n.y),
    ok = (u0: number, u1: number, y0: number, y1: number) =>
      y1 > n.y - 12 && y0 < n.y + 7 && within(s, u0, u1, n.u, 8 / R) !== null;
  return {
    ...l,
    shells: {
      ...l.shells,
      [n.shell]: {
        ...s,
        ledges: s.ledges.filter(
          (x) =>
            (x.group && x.group !== 'rim' && !x.id.startsWith('glaze')) ||
            ok(
              x.path[0][0],
              x.path[x.path.length - 1][0],
              Math.min(x.path[0][1], x.path[x.path.length - 1][1]),
              Math.max(x.path[0][1], x.path[x.path.length - 1][1]),
            ),
        ),
        blocks: s.blocks.filter((b) => ok(b.u0, b.u1, b.y0, b.y1)),
      },
    },
    things: l.things.filter((t) => t.shell === n.shell),
  };
}
export function trialWorld(w: World, level: Level, at: Node, size: number, vx = 0): World {
  const t = createWorld(level);
  t.t = w.t;
  t.clay = { ...w.clay };
  t.grow = w.grow;
  t.ridges = [...w.ridges];
  for (const g in w.groups) t.groups[g] = { ...w.groups[g], vu: 0, vy: 0 };
  Object.assign(t.hero, {
    shell: at.shell,
    u: at.u,
    y: at.y + 0.03,
    size,
    max: w.hero.max,
    vx,
    safe: 1e9,
    on: null,
    mode: 'air',
  });
  for (let k = 0; k < 6 || (k < 120 && at.on === 'water' && t.hero.on !== 'water'); k++) step(t, noInput());
  return t;
}

/** Trials take bigger steps than the game does. Whatever is chosen is tried once more from exactly where he stands before he does it. */
const COARSE = DT * 2;
/** Carries out one move by watching what happens. `over` once it has ended, well or not. */
export class Doing {
  t = 0;
  over = false;
  private phase = 0;
  private wait = 0;
  private chunk = 0;
  private lastU = 0;
  private slow = 0;
  private dir: 1 | -1;
  constructor(
    readonly m: Move,
    private dt = DT,
  ) {
    this.dir = m.dir ?? 1;
  }
  read(w: World): Input {
    const i = noInput(),
      h = w.hero,
      s = w.level.shells[h.shell],
      m = this.m;
    this.t += this.dt;
    this.wait += this.dt;
    if (h.shell !== m.to.shell && m.kind !== 'door') {
      this.over = true;
      return i;
    }
    const R = walkR(s, h.y),
      d = delta(s, m.to.u, h.u) * R,
      next = (p: number) => {
        this.phase = p;
        this.wait = 0;
      };
    const steer = (x: number, soft = 0.1) => {
        const ahead = x - (h.vx * Math.abs(h.vx)) / 60;
        i.x = Math.abs(ahead) < soft ? 0 : Math.sign(ahead);
      },
      dir = (Math.abs(d) < 0.05 ? this.dir : Math.sign(d)) as 1 | -1;
    if (this.t > 7) this.over = true;
    if (m.kind === 'walk') {
      steer(d, 0.14);
      if ((Math.abs(d) < 0.2 && Math.abs(h.vx) < 1.2) || (!h.on && this.t > 0.15)) this.over = true;
      if (h.vx === 0 && this.t > 0.6) this.over = true;
      return i;
    }
    if (m.kind === 'crawl') {
      i.squash = true;
      steer(d, 0.14);
      if (Math.abs(d) < 0.2) {
        i.squash = false;
        if (h.squash < 0.1 || this.wait > 4) this.over = true;
      } else if ((this.t > 0.8 && Math.abs(h.vx) < 0.05) || (!h.on && this.t > 0.15)) this.over = true;
      return i;
    }
    if (m.kind === 'door') {
      i.y = h.mode === 'door' ? 0 : 1;
      if (h.shell === m.to.shell && h.on) this.over = true;
      if (this.t > 3) this.over = true;
      return i;
    }
    if (m.kind === 'jump' || m.kind === 'spring') {
      if (this.phase === 0) {
        // on the ground: a run-up, or a good press
        if (m.kind === 'spring') {
          i.squash = true;
          if (this.wait > 0.32) next(1);
        } else if (!m.run) next(1);
        else {
          i.x = dir;
          const ahead = h.u + (dir * 0.3 + h.vx * this.dt * 2) / R;
          if (this.wait > 0.32 || !footing(w, ahead)) next(1);
        }
      }
      if (this.phase === 1) {
        i.squash = m.kind === 'spring';
        i.jump = true;
        if (m.run) i.x = dir;
        if (!h.on || this.wait > 0.12) next(2);
        return i;
      }
      if (this.phase === 2) {
        i.jump = h.vy > 0;
        steer(d);
        if (h.on && this.wait > 0.05) {
          i.x = 0;
          if (Math.abs(h.vx) < 0.8 || this.wait > 3) this.over = true;
        }
      }
      return i;
    }
    if (m.kind === 'step') {
      // one pinch up the wall, onto it, and on from there
      if (this.phase === 0) {
        i.x = h.face === m.dir ? 0 : m.dir!;
        if (h.face === m.dir && Math.abs(h.vx) < 0.3) {
          this.chunk = w.chunks.reduce((a, l) => Math.max(a, l.id), 0);
          next(1);
        }
      } else if (this.phase === 1) {
        i.y = 1;
        i.throw = this.wait < 0.1;
        if (this.wait > 0.16) next(2);
      } else {
        const l = w.chunks.find((x) => x.id > this.chunk && x.state === 'stuck');
        if (this.phase === 2) {
          if (l) next(3);
          else if (this.wait > 1.2) this.over = true;
        } else if (this.phase === 3) {
          if (!l) {
            this.over = !!h.on;
            return i;
          }
          i.jump = true;
          steer(delta(s, l.u, h.u) * R, 0.06);
          if (h.on === `chunk${l.id}`) {
            i.jump = false;
            next(4);
          } else if (h.on && this.wait > 0.2) this.over = true;
        } else if (this.phase === 4) {
          if (this.wait > 0.05) {
            i.jump = true;
            if (!h.on) next(5);
            if (this.wait > 0.4) this.over = true;
          }
        } else {
          i.jump = h.vy > 0;
          steer(d);
          if (h.on && this.wait > 0.05) {
            i.x = 0;
            if (Math.abs(h.vx) < 0.8) this.over = true;
          }
        }
      }
      return i;
    }
    // pull: run and press; at a dead end hop over it or turn round; jump off when the place is in reach
    const l = s.ledges.find((x) => x.id === m.to.on),
      g = l?.group ? w.groups[l.group] : undefined,
      y = l ? ledgeY(s, l, h.u + (this.dir * 1.0) / R, 0, h.y + 1.5, g) : null;
    if (this.phase === 0) {
      i.x = this.dir;
      i.squash = true;
      const moved = Math.abs(delta(s, h.u, this.lastU)) * R;
      this.lastU = h.u;
      this.slow = moved < 1.44 * this.dt && this.wait > 0.25 ? this.slow + this.dt : 0;
      if (h.on && y !== null && y - h.y > 0.1 && y - h.y < jumpOf(h.size) * 0.82 && this.t > 0.3) {
        next(1);
        return i;
      }
      if (this.slow > 0.1) {
        this.slow = 0;
        if (h.wall) next(3);
        else {
          this.dir = -this.dir as 1 | -1;
          this.wait = 0;
        }
      }
      if (h.mode !== 'pull' && this.wait > 0.5 && h.on && !h.wall) {
        this.dir = -this.dir as 1 | -1;
        this.wait = 0;
      }
    } else if (this.phase === 1) {
      i.x = this.dir;
      if (this.wait > 0.03) i.jump = true;
      if (!h.on) next(2);
    } else if (this.phase === 2) {
      i.jump = h.vy > 0;
      i.x = h.vy > 0 ? this.dir * 0.5 : 0;
      if (h.on) {
        i.x = 0;
        if (Math.abs(h.vx) < 0.8) this.over = true;
      }
    } else {
      i.jump = this.wait > 0.06;
      i.x = this.dir;
      if (this.wait > 0.12 && h.on) next(0);
      if (this.wait > 1.5) next(0);
    }
    if (this.t > 6.9) this.over = true;
    return i;
  }
}
/** Is there anything to stand on just there, at his height? */
function footing(w: World, u: number): boolean {
  const h = w.hero,
    s = w.level.shells[h.shell];
  for (const l of [...s.ledges, ...w.ridges]) {
    const y = ledgeY(s, l, u, 0, h.y, l.group ? w.groups[l.group] : undefined);
    if (y !== null && Math.abs(y - h.y) < 0.35) return true;
  }
  return s.blocks.some((b) => Math.abs(b.y1 - h.y) < 0.2 && within(s, b.u0, b.u1, u) !== null);
}
export const here = (w: World): Node => ({ shell: w.hero.shell, on: w.hero.on ?? '', u: w.hero.u, y: w.hero.y });

/** Tries a move from a place. Null if it ends in nothing (still in the air, lost). */
export function attempt(w: World, level: Level, from: Node, size: number, m: Move): Edge | null {
  const t = trialWorld(w, level, from, size);
  if (t.hero.on !== from.on) return null;
  const d = new Doing(m, COARSE);
  let n = 0;
  while (!d.over && n++ < 450) {
    step(t, d.read(t), COARSE);
    t.events.length = 0;
    if (t.hero.mode === 'lost') return null;
  }
  for (let k = 0; k < 150 && !t.hero.on; k++) {
    step(t, noInput(), COARSE);
    if (t.hero.mode === 'lost') return null;
  } // walked off something: see where he lands
  const pool = level.things.find((x) => x.kind === 'water' && x.shell === t.hero.shell);
  if (pool && t.hero.y < pool.y - 0.35)
    for (let k = 0; k < 150 && t.hero.on !== 'water'; k++) step(t, noInput(), COARSE); // he bobs up again
  if (!t.hero.on || t.hero.on.startsWith('chunk')) return null;
  return { move: m, end: here(t), cost: n * COARSE };
}

export class Nav {
  private cache = new Map<string, { n: Node; out: Edge[] }>();
  level!: Level;
  /** Moves that have failed for real lately cost more. */
  fails = new Map<string, number>();
  /** Places he does not want to end up on. */ bar = new Set<string>();
  tried = 0;
  constructor(
    private w: World,
    readonly allow: Set<Kind> = new Set(['walk', 'jump', 'spring', 'step', 'pull', 'door', 'crawl']),
  ) {}
  /** What has changed since last time: forget only the moves near it. */
  private refresh() {
    const w = this.w;
    this.level = trialLevel(w);
    this.near.clear();
    const now = new Map<string, { v: string; shell: string; u: number; y: number }>();
    for (const [id, s] of Object.entries(w.level.shells)) {
      for (const l of s.ledges) {
        if (l.id.startsWith('glaze')) continue;
        const g = l.group ? w.groups[l.group] : undefined,
          m = l.path[l.path.length >> 1];
        now.set(l.id, {
          v: `${w.clay[l.id] ?? ''}${isGone(w, l.id) ? 'x' : ''}${g ? `${Math.round(g.dy * 5)},${Math.round(g.du * 9)}` : ''}`,
          shell: id,
          u: m[0] + (g?.du ?? 0),
          y: m[1] + (g?.dy ?? 0),
        });
      }
    }
    for (const d of w.level.doors)
      if (d.flag) now.set(d.id, { v: String(isOpen(w, d)), shell: d.a.shell, u: d.a.u, y: d.a.y });
    for (const [id, a] of now) {
      const b = this.state.get(id);
      if (!b || b.v === a.v) continue;
      const moved = a.u !== b.u || a.y !== b.y;
      for (const p of [a, b])
        for (const [k, c] of this.cache)
          if (
            c.n.on === id ||
            c.out.some((e) => e.end.on === id || e.move.to.on === id) ||
            (moved &&
              c.n.shell === p.shell &&
              Math.abs(c.n.y - p.y) < 6 &&
              Math.abs(delta(w.level.shells[p.shell], c.n.u, p.u)) < 1)
          )
            this.cache.delete(k);
    }
    this.state = now;
  }
  private state = new Map<string, { v: string; shell: string; u: number; y: number }>();
  private near = new Map<string, Level>();
  local(n: Node): Level {
    const k = `${n.shell}${Math.round(n.u * 3)},${Math.round(n.y)}`;
    let l = this.near.get(k);
    if (!l) this.near.set(k, (l = nearLevel(this.level, n)));
    return l;
  }

  edges(n: Node, size: number): Edge[] {
    const key = `${size}|${keyOf(n)}`,
      old = this.cache.get(key);
    if (old) return old.out;
    const local = this.local(n);
    const w = this.w,
      s = w.level.shells[n.shell],
      out: Edge[] = [],
      R = walkR(s, n.y),
      jump = jumpOf(size),
      tryIt = (m: Move) => {
        if (!this.allow.has(m.kind)) return false;
        this.tried++;
        const e = attempt(w, local, n, size, m);
        if (e?.end.on.startsWith('ridge') && !w.ridges.some((r) => r.id === e.end.on)) return false;
        if (e && keyOf(e.end) !== keyOf(n)) out.push(e);
        return !!e && e.end.on === m.to.on;
      };
    const tile = s.blocks.find((b) => b.id === n.on),
      own = tile
        ? {
            id: tile.id,
            group: tile.group,
            path: [
              [tile.u0, tile.y1],
              [tile.u1, tile.y1],
            ] as [number, number][],
            depth: 1,
            clay: tile.clay,
          }
        : [...s.ledges, ...w.ridges].find((l) => l.id === n.on),
      gOf = (l: { group?: string }) => (l.group ? w.groups[l.group] : undefined);
    if (own)
      for (const dir of [-1, 1] as const) {
        // along
        const a = own.path[0][0] + (gOf(own)?.du ?? 0) + 0.25 / R,
          b = own.path[own.path.length - 1][0] + (gOf(own)?.du ?? 0) - 0.25 / R,
          ring = b - a > 6 && !tile,
          k = ring ? n.u : within(s, a, b, n.u, 0.75 / R);
        if (k === null) continue;
        if (!ring && Math.abs((dir > 0 ? b : a) - k) * R < 0.9)
          tryIt({ kind: 'walk', to: { ...n, u: n.u + (dir * 1.7) / R } });
        const to = ring ? n.u + (dir * 1.2) / R : Math.min(b, Math.max(a, k + (dir * 1.0) / R));
        if (Math.abs(to - k) * R < 0.12) continue;
        const y = ledgeY(s, own, to, 0, n.y, gOf(own));
        if (y !== null) {
          const m: Move = { kind: 'walk', to: { shell: n.shell, on: n.on, u: to, y } };
          const past = k + (dir * 2.7) / R;
          if (blocked(w, n, past)) {
            const low = s.blocks.filter((q) => q.y0 > n.y + 0.1 && q.y0 < n.y + 0.9);
            if (low.length) tryIt({ kind: 'crawl', to: { ...m.to, u: ring ? past : Math.min(b, Math.max(a, past)) } });
          }
          if (blocked(w, n, to)) tryIt(m);
          else out.push({ move: m, end: m.to, cost: (Math.abs(to - k) * R) / 5 + 0.02 });
        }
      }
    if (n.on === 'water')
      for (const dir of [-1, 1] as const) tryIt({ kind: 'walk', to: { ...n, u: n.u + (dir * 1.4) / R } });
    const spots: { l: { id: string }; u: number; y: number }[] = []; // somewhere on everything near
    for (const l of s.ledges) {
      if (l.id === n.on || isGone(w, l.id) || l.id.startsWith('glaze')) continue;
      const g = gOf(l),
        a = l.path[0][0] + (g?.du ?? 0) + 0.45 / R,
        b = l.path[l.path.length - 1][0] + (g?.du ?? 0) - 0.45 / R;
      if (g && (Math.abs(g.vy) > 0.02 || Math.abs(g.vu) > 0.02)) continue;
      const mid = (a + b) / 2,
        v = s.flat ? n.u : mid + delta(s, n.u, mid),
        ring = b - a > 6,
        u = ring ? n.u : Math.min(b, Math.max(a, v)),
        y = ledgeY(s, l, u, 0, n.y + 1, g);
      if (y !== null) spots.push({ l, u, y });
      if (!ring && u === v)
        for (const x of [-1.5, 1.5]) {
          const q = Math.min(b, Math.max(a, v + x / R)),
            yq = ledgeY(s, l, q, 0, n.y + 1, g);
          if (yq !== null && Math.abs(q - u) * R > 0.8 && (y === null || y < n.y)) spots.push({ l, u: q, y: yq });
        }
    }
    for (const b of s.blocks) {
      if (b.id === n.on) continue;
      const mid = (b.u0 + b.u1) / 2,
        v = mid + delta(s, n.u, mid),
        p = Math.min(0.3 / R, (b.u1 - b.u0) / 2);
      spots.push({ l: b, u: Math.min(b.u1 - p, Math.max(b.u0 + p, v)), y: b.y1 });
    }
    for (const { l, u, y } of spots) {
      const dx = Math.abs(delta(s, u, n.u)) * R,
        dy = y - n.y,
        to: Node = { shell: n.shell, on: l.id, u, y };
      if (
        dx > 5.6 ||
        dy < -9 ||
        dy > 2.3 + jump ||
        w.level.things.some(
          (t) =>
            t.kind === 'needle' && t.shell === n.shell && Math.abs(t.y - y) < 1 && Math.abs(delta(s, t.u, u)) * R < 1.1,
        )
      )
        continue;
      let ok = false;
      if (dy < jump) {
        ok = tryIt({ kind: 'jump', to });
        if (!ok || dx > 2) ok = tryIt({ kind: 'jump', run: true, to }) || ok;
      }
      if (!ok && dy > 0.3 && dy < jump * 1.4) ok = tryIt({ kind: 'spring', to });
      if (!ok && dy > 1.5 && size > 1 && dx < 4) {
        const d = (delta(s, u, n.u) < 0 ? -1 : 1) as 1 | -1;
        if (!tryIt({ kind: 'step', dir: d, to })) tryIt({ kind: 'step', dir: -d as 1 | -1, to });
      }
    }
    for (const b of s.bands)
      if (!b.grow && n.y > b.y0 - 0.25 && n.y < b.y1 - 0.4 && within(s, b.u0, b.u1, n.u) !== null)
        for (const dir of [1, -1] as const)
          for (const l of s.ledges) {
            if (
              l.id === n.on ||
              l.path[0][1] < n.y + 1.5 ||
              l.path[0][1] > b.y1 + jump * 0.8 ||
              l.id.startsWith('glaze')
            )
              continue;
            tryIt({ kind: 'pull', dir, to: { shell: n.shell, on: l.id, u: l.path[0][0], y: l.path[0][1] } });
          }
    for (const d of w.level.doors)
      if (isOpen(w, d))
        for (const [a, b] of [
          [d.a, d.b],
          [d.b, d.a],
        ] as const)
          if (
            d.id === 'mouth'
              ? a === d.a && n.on === 'rim'
              : a.shell === n.shell && Math.hypot(delta(s, a.u, n.u) * R, a.y - n.y) < d.r * 0.75
          ) {
            const e = settle(w, this.level, b, size);
            if (e) out.push({ move: { kind: 'door', to: e }, end: e, cost: 1.1 });
          }
    this.cache.set(key, { n, out });
    return out;
  }
  /** Would this move work from exactly here, now? */
  check(n: Node, size: number, m: Move): Edge | null {
    this.refresh();
    return attempt(this.w, this.local(n), n, size, m);
  }
  /** The quickest way to somewhere, or null. */
  path(
    from: Node,
    size: number,
    goal: (n: Node) => boolean,
    budget = 4000,
    guess: (n: Node) => number = () => 0,
  ): Edge[] | null {
    this.refresh();
    this.cache.delete(`${size}|${keyOf(from)}`);
    const best = new Map<string, number>([[keyOf(from), 0]]),
      back = new Map<string, { e: Edge; from: string }>(),
      open: { n: Node; c: number; f: number }[] = [{ n: from, c: 0, f: guess(from) }],
      done = new Set<string>();
    while (open.length && budget-- > 0) {
      let b = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[b].f) b = i;
      const { n, c } = open.splice(b, 1)[0],
        k = keyOf(n);
      if (done.has(k)) continue;
      done.add(k);
      if (goal(n)) {
        const out: Edge[] = [];
        let q = k;
        while (back.has(q)) {
          const x = back.get(q)!;
          out.unshift(x.e);
          q = x.from;
        }
        return out;
      }
      for (const e of this.edges(n, size)) {
        if (this.bar.has(e.end.on)) continue;
        const q = keyOf(e.end),
          v =
            c +
            e.cost +
            (e.move.kind === 'step' ? 1.2 : e.move.kind === 'spring' ? 0.3 : 0.1) +
            4 * (this.fails.get(failKey(e, n)) ?? 0);
        if (v < (best.get(q) ?? Infinity)) {
          best.set(q, v);
          back.set(q, { e, from: k });
          open.push({ n: e.end, c: v, f: v + guess(e.end) });
        }
      }
    }
    return null;
  }
  /** Everywhere he can get to, and how. For the tests. */
  explore(from: Node[], size: number, max = 6000): Map<string, { n: Node; out: Edge[] }> {
    this.refresh();
    const all = new Map<string, { n: Node; out: Edge[] }>(),
      todo = [...from];
    while (todo.length && all.size < max) {
      const n = todo.pop()!,
        k = keyOf(n);
      if (all.has(k)) continue;
      const out = this.edges(n, size);
      all.set(k, { n, out });
      for (const e of out) todo.push(e.end);
    }
    return all;
  }
}
export const failKey = (e: Edge, from: Node) => `${from.on}>${e.move.kind}>${e.end.on}`;
function blocked(w: World, n: Node, to: number): boolean {
  const s = w.level.shells[n.shell],
    a = Math.min(n.u, to),
    b = Math.max(n.u, to),
    p = 0.45 / walkR(s, n.y);
  return s.blocks.some(
    (k) =>
      k.y1 > n.y + 0.05 &&
      k.y0 < n.y + 1 &&
      Math.abs(delta(s, (k.u0 + k.u1) / 2, (a + b) / 2)) < (k.u1 - k.u0) / 2 + (b - a) / 2 + p,
  );
}
function settle(w: World, level: Level, at: { shell: string; u: number; y: number }, size: number): Node | null {
  const t = createWorld(level);
  t.clay = w.clay;
  Object.assign(t.hero, { ...at, size, on: null, mode: 'air', vx: 0, vy: 0 });
  for (let k = 0; k < 400 && !t.hero.on; k++) step(t, noInput());
  return t.hero.on ? here(t) : null;
}
