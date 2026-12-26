/** Drawings scratched into the wall that come alive as he runs past, hints, the count on heavy plates, and the thumbprints. */
import { TAU, clamp, damp, wrap } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { Shell } from '../../core/level';
import type { Thing, World } from '../../core/world';
import { delta, wallAngle, wallR } from '../../core/geometry';
import type { Stage } from '../../render/stage';
import { Book, Plate, SLIDE, ink, inTurn, type Drawing, type Ink } from '../cast/scratch';
import { SCENES, type Now, type Scene } from '../cast/scenes';
import { HINTS, tally, type Hint } from '../cast/hints';
import { bare, barsNear, room as fits, stretch, type Bar, type Box } from '../cast/walls';
import { FILMS, IDLE, ORDER, PRINT_Y, print, type Film } from '../cast/memories';

/**
 * How a frieze works. The strip has `n` places side by side and a drawing in each: a flip-book laid out along a wall.
 * travel: when he runs, every drawing sets off along the wall beside him, changing on every beat into the next one, like the goat on the old bowl.
 * stay: each drawing stays where it is and plays its own moment while he passes it.
 * When he stops they walk on to the nearest place and are scratches again.
 * Every page of the flip-book is worked out once, a page at a time while he comes nearer, and kept: turning them costs next to nothing. What is out of sight is not touched.
 */
const POSES = 12,
  MOMENTS = 24,
  QUIET = 3,
  SWELL = 1.2,
  TALLY = 1.35;
interface Strip {
  t: Thing;
  s: Shell;
  a: number;
  /** its middle: not quite where it was asked for, if something was in the way */ u: number;
  sc: Scene;
  n: number;
  d: number;
  R: number;
  span: number;
  k: number;
  ring: boolean;
  pl: Plate;
  alive: number;
  at: number;
  built: number;
  lastU: number;
  seen: boolean;
  pages: Map<number, Ink>;
  behind: Map<number, Ink>;
  todo: number;
  now: Now;
  slot: number;
}
interface HintAt {
  t: Thing;
  s: Shell;
  a: number;
  k: number;
  half: number;
  h: Hint;
  pages: Ink[];
  steps: number;
  pl: Plate;
  built: number;
  near: boolean;
  t0: number;
}
interface PrintAt {
  t: Thing;
  s: Shell;
  a: number;
  k: number;
  pl: Plate;
  built: number;
  since: number;
  film: Film;
  mark: Ink;
  mid: Ink | null;
  big: Ink | null;
  pages: Map<number, Ink>;
  wide: number;
  /** drawn the other way round, if there is something in front of the wall on her side */ flip: boolean;
  /** where the middle of the drawing is, from the middle of the print */ dx: number;
  dy: number;
  /** what its lines fill */ box: Box;
}
interface Count {
  t: Thing;
  s: Shell;
  a: number;
  pl: Plate;
  need: number;
  load: number;
  built: number;
  pop: number;
  pages: Map<number, Ink>;
}

/** What the lines of a film fill, from beginning to end. */
const known = new Map<Film, Box>();
function edges(f: Film): Box {
  let b = known.get(f);
  if (b) return b;
  b = { x0: -0.35, x1: 0.35, y0: -0.45, y1: 0.45 };
  for (let i = 0; i <= 11; i++)
    for (const l of f.draw((f.time * i) / 11, (i * 0.37) % 1))
      for (let j = 0; j < l.p.length; j += 2) {
        const x = l.p[j],
          y = l.p[j + 1];
        if (x < b.x0) b.x0 = x;
        if (x > b.x1) b.x1 = x;
        if (y < b.y0) b.y0 = y;
        if (y > b.y1) b.y1 = y;
      }
  known.set(f, b);
  return b;
}

export function createFriezes(stage: Stage, w: World) {
  const strips: Strip[] = [],
    hints: HintAt[] = [],
    prints: PrintAt[] = [],
    counts: Count[] = [],
    books: Book[] = [],
    shared = new Map<string, Ink[]>();
  let pot: Book | null = null,
    room: Book | null = null,
    nth = 0,
    slot = 1;
  const book = (s: Shell) => {
      if (s.flat) {
        if (!room) books.push((room = new Book(stage.scene, 9000)));
        return room;
      }
      if (!pot) books.push((pot = new Book(stage.pot)));
      return pot;
    },
    rad = (s: Shell, y: number) => (s.flat ? 1 : wallR(s, y)),
    taken: { t: Thing; x0: number; x1: number; y0: number; y1: number }[] = [];
  /** The wall around a place: what is in the way there, and which drawings are there already. */
  const wall = (t: Thing, s: Shell, reach: number): Bar[] => barsNear(w.level, s, t.u, t.y, reach),
    others = (t: Thing, s: Shell): Box[] => {
      const R = rad(s, t.y),
        out: Box[] = [];
      for (const q of taken)
        if (q.t.shell === t.shell && q.t !== t) {
          const x = delta(s, q.t.u, t.u) * R,
            y = q.t.y - t.y;
          if (Math.abs(x) < 9 && Math.abs(y) < 6) out.push({ x0: x + q.x0, x1: x + q.x1, y0: y + q.y0, y1: y + q.y1 });
        }
      return out;
    };
  const stuff = (t: Thing, s: Shell): Box[] => {
    const R = rad(s, t.y),
      out: Box[] = [];
    for (const q of w.things)
      if (q.shell === t.shell && (q.def.kind === 'slip' || q.def.kind === 'wire')) {
        const x = delta(s, q.u, t.u) * R,
          h = q.def.kind === 'slip' ? (q.def.w ?? 1) / 2 : 0.9;
        out.push({ x0: x - h, x1: x + h, y0: (q.def.y1 ?? q.y) - t.y, y1: q.y + 0.8 - t.y });
      }
    return out;
  }; // liquid clay and wires run over it
  // the hints first: they have to be where they are of use. Then the strips, in what is left. Then the prints, whose wall is asked for last
  for (const kind of ['hint', 'frieze', 'print'])
    for (const t of w.things) {
      const def = t.def,
        s = w.level.shells[t.shell];
      if (def.kind !== kind) continue;
      if (kind === 'frieze') {
        const R = rad(s, t.y),
          sc = SCENES[def.art ?? 'goat'] ?? SCENES.goat,
          want = s.flat ? (def.span ?? 8) : Math.min(TAU, def.span ?? 1.8),
          n0 = Math.max(1, def.frames ?? sc.frames),
          ring = !s.flat && want > 6.2,
          unit = sc.how === 'travel' ? 1.5 : 1.45,
          k0 = (def.s ?? 1) * clamp((want * R) / n0 / unit, 0.45, 1),
          bars = ring || s.flat ? [] : wall(t, s, (want * R) / 2 + 2);
        const f = bars.length
            ? stretch([...bars, ...others(t, s).map((q) => ({ ...q, r: 0 }))], want * R, sc.height * k0)
            : { x0: (-want * R) / 2, x1: (want * R) / 2, k: 1 },
          L = f.x1 - f.x0,
          mid = (f.x0 + f.x1) / 2,
          k = k0 * f.k,
          n = ring ? n0 : clamp(Math.round(L / (unit * k)), 1, n0 + 2),
          d = L / n,
          u = t.u + mid / R,
          a = wallAngle(s, u),
          H = sc.height * k,
          pl = new Plate(book(s), s, u, t.y, L / 2 + (ring ? 0.2 : 1.2), H + 0.5);
        pl.bars = bars.map((q) => ({ ...q, x0: q.x0 - mid, x1: q.x1 - mid }));
        strips.push({
          t,
          s,
          a,
          u,
          sc,
          n,
          d,
          R,
          span: L / R,
          k,
          ring,
          pl,
          alive: 0,
          at: 0,
          built: -2,
          lastU: NaN,
          seen: false,
          pages: new Map(),
          behind: new Map(),
          todo: 0,
          now: { L: L / k, n, d: d / k, beat: 0, alive: 0, pos: 0, dir: 1 },
          slot: sc.how === 'travel' ? 1 + (slot++ % (SLIDE.length - 1)) : 0,
        });
        taken.push({ t, x0: f.x0 - 0.3, x1: f.x1 + 0.3, y0: -0.3, y1: H });
      } else if (kind === 'hint') {
        const art = HINTS[def.art ?? 'run'] ? (def.art ?? 'run') : 'run',
          h = HINTS[art],
          want = def.s ?? 1,
          bars = wall(t, s, 4),
          B = { x0: -h.w / 2, x1: h.w / 2, y0: -0.14, y1: h.h },
          near = others(t, s),
          f0 = fits(bars, near, B, want, 0.6 * want, 1.3, false, false, 0.9),
          f = f0.ok ? f0 : fits(bars, near, B, want, 0.6 * want, 2.8, false, false, 0.9, true),
          k = f.k,
          W = h.w * k + 0.5,
          R = rad(s, t.y),
          u = t.u + f.dx / R,
          key = `${art}${k.toFixed(2)}${def.to ? t.def.id : ''}`;
        let pages = shared.get(key);
        if (!pages) shared.set(key, (pages = []));
        const pl = new Plate(book(s), s, u, t.y + f.dy, W / 2, h.h * k + 0.3);
        pl.bars = bars.map((q) => ({ ...q, x0: q.x0 - f.dx, x1: q.x1 - f.dx, y0: q.y0 - f.dy, y1: q.y1 - f.dy }));
        hints.push({
          t,
          s,
          a: wallAngle(s, u),
          k,
          half: W / 2 / R,
          h,
          pages,
          steps: Math.max(2, Math.round(h.time * 12)),
          pl,
          built: -2,
          near: false,
          t0: 0,
        });
        taken.push({ t, x0: f.dx - W / 2, x1: f.dx + W / 2, y0: f.dy - 0.3, y1: f.dy + h.h * k });
      } else {
        const art = def.art && FILMS[def.art] ? def.art : ORDER[nth % ORDER.length],
          film = FILMS[art],
          want = def.s ?? 1;
        nth++;
        const q = edges(film),
          bars = s.flat ? [] : wall(t, s, 5).map((b) => ({ ...b, y0: b.y0 - PRINT_Y, y1: b.y1 - PRINT_Y }));
        const lift = (b: Box[]) => b.map((o) => ({ ...o, y0: o.y0 - PRINT_Y, y1: o.y1 - PRINT_Y })),
          soft = lift([...others(t, s), ...stuff(t, s)]),
          B = { x0: q.x0 * SWELL, x1: q.x1 * SWELL, y0: q.y0 * SWELL, y1: q.y1 * SWELL },
          f0 = fits(bars, soft, B, want, 0.38, 2.2, true),
          f = f0.ok ? f0 : fits(bars, soft, B, want, 0.45, 4.4, true, false, 0.3, true),
          k = f.k,
          K = k * SWELL,
          box = {
            x0: (f.flip ? -q.x1 : q.x0) * K + f.dx,
            x1: (f.flip ? -q.x0 : q.x1) * K + f.dx,
            y0: q.y0 * K + f.dy,
            y1: q.y1 * K + f.dy,
          },
          pl = new Plate(book(s), s, t.u, t.y + PRINT_Y, Math.max(-box.x0, box.x1) + 0.4, box.y1 + 0.4);
        pl.bars = bars;
        prints.push({
          t,
          s,
          a: wallAngle(s, t.u),
          k,
          pl,
          built: -2,
          since: t.on >= 1 ? 99 : 0,
          film,
          flip: f.flip,
          dx: f.dx,
          dy: f.dy,
          box,
          mark: ink(print(), want),
          mid: null,
          big: null,
          pages: new Map(),
          wide: 2 * Math.max(-box.x0, box.x1),
        });
      }
    }
  // what a heavy plate still wants is scratched on the wall beside it, on whichever side is free
  for (const t of w.things) {
    const need = Number(t.data.need ?? t.def.need ?? 1);
    if (t.def.kind !== 'plate' || need < 2) continue;
    const s = w.level.shells[t.shell],
      R = rad(s, t.y),
      half = (need * 0.42 * TALLY) / 2 + 0.2,
      off = (t.def.w ?? 1.4) / 2 + half + 0.1,
      y = t.y + 0.5;
    const around = wall(t, s, 4),
      free = (x: number, up: number) =>
        bare(around, { x0: x - half, x1: x + half, y0: 0.5 + up - 0.18, y1: 0.5 + up + 0.7 }) &&
        taken.every(
          (q) =>
            q.t.shell !== t.shell ||
            q.t.y + q.y0 > y + up + 0.7 ||
            q.t.y + q.y1 < y + up - 0.2 ||
            Math.abs(delta(s, t.u, q.t.u) * R + x - (q.x0 + q.x1) / 2) > half + (q.x1 - q.x0) / 2,
        ),
      tries = [
        [0, 1.15],
        [off, 0.2],
        [-off, 0.2],
        [off, 1.3],
        [-off, 1.3],
      ],
      [x, up] = tries.find((q) => free(q[0], q[1])) ?? tries[0],
      u = t.u + x / R,
      pl = new Plate(book(s), s, u, y + up, half + 0.3, 1.2);
    pl.bars = barsNear(w.level, s, u, y + up, half + 1.5);
    counts.push({ t, s, a: wallAngle(s, u), pl, need, load: 0, built: -2, pop: -99, pages: new Map() });
  }
  /** Is this stretch of wall somewhere we can see? */
  const seen = (t: Thing, s: Shell, a: number, half: number, f: Frame, up = 1) => {
    if (f.cam.shell !== t.shell || t.y - 0.3 > f.cam.y + f.cam.view * 0.56 || t.y + up < f.cam.y - f.cam.view * 0.56)
      return false;
    const wide = f.cam.view * 0.5 * stage.camera.aspect;
    if (s.flat) return Math.abs(t.u - f.cam.a) < wide + half + 0.5;
    if (half > 2.4) return true;
    const off = Math.max(0, Math.abs(wrap(a - f.cam.a)) - half);
    return off < 1.5 && Math.sin(off) * wallR(s, t.y) < wide * (s.side > 0 ? 1.02 : 1.5) + 0.3;
  };
  const dist = (t: Thing, s: Shell, w: World) =>
    w.hero.shell === t.shell ? Math.hypot(delta(s, w.hero.u, t.u) * rad(s, t.y), w.hero.y - t.y) : 99;

  // ---------------------------------------------------------------- friezes
  /** Page (i, m): what is drawn in place i when it is m steps on its way to the next (travel) or through its own moment (stay; -1: nobody is there). */
  function page(q: Strip, i: number, m: number, dir: 1 | -1): Ink {
    const key = ((i + 1) * 32 + m + 1) * (dir > 0 ? 1 : -1);
    let p = q.pages.get(key);
    if (p) return p;
    const { sc, n } = q,
      L = q.now.L;
    if (sc.how === 'travel') {
      const part = m / POSES,
        sl = (i + part + 0.5) / n;
      p = ink(sc.draw(sl, { dir, i, n, L, t: 0, alive: 1, p: part, here: false }), q.k);
    } else {
      const here = m >= 0,
        P = here ? m / MOMENTS : 0.5;
      p = ink(sc.draw((i + P) / n, { dir, i, n, L, t: P * 2, alive: here ? 1 : 0, p: P, here }), q.k);
    }
    q.pages.set(key, p);
    return p;
  }
  function behind(q: Strip, k: number): Ink | null {
    if (!q.sc.back) return null;
    let b = q.behind.get(k);
    if (!b) q.behind.set(k, (b = ink(q.sc.back({ L: q.now.L, n: q.n, d: q.now.d, k }), q.k)));
    return b;
  }
  /** One more page, ahead of time. */
  function ready(q: Strip) {
    const { n, sc } = q,
      tr = sc.how === 'travel',
      all = tr ? (n + 1) * POSES : n * MOMENTS,
      two = tr ? 2 : 1;
    if (q.todo >= all * two) return false;
    const j = q.todo % all,
      dir = q.todo < all ? 1 : -1;
    if (tr) page(q, Math.floor(j / POSES) - 1, j % POSES, dir);
    else page(q, Math.floor(j / MOMENTS), j % MOMENTS, 1);
    q.todo++;
    return true;
  }
  function strip(q: Strip, w: World, f: Frame): boolean {
    const { t, s, sc, d, n, R, now } = q,
      h = w.hero,
      show = seen(t, s, q.a, s.flat ? q.span / 2 : q.span / 2, f, sc.height * q.k);
    q.pl.show(show);
    if (!show) {
      q.alive = 0;
      q.lastU = NaN;
      now.pos = Math.round(now.pos);
      q.seen = false;
      return false;
    }
    const L = n * d,
      x = delta(s, h.u, q.u) * R,
      near = h.shell === t.shell && Math.abs(x) < L / 2 + 0.9 && h.y > t.y - 1.6 && h.y < t.y + sc.height * q.k + 1,
      run = near && Math.abs(h.vx) > 1.2;
    if (f.dt) q.alive = damp(q.alive, run ? 1 : 0, run ? 16 : 7, f.dt);
    if (run) now.dir = h.vx > 0 ? 1 : -1;
    const dx = Number.isNaN(q.lastU) ? 0 : delta(s, h.u, q.lastU) * R;
    q.lastU = h.u;
    if (run && Math.abs(dx) < 1) now.pos += dx / d;
    else if (f.dt) {
      const to =
        q.alive > 0.2 ? (now.dir > 0 ? Math.ceil(now.pos - 0.2) : Math.floor(now.pos + 0.2)) : Math.round(now.pos);
      now.pos = damp(now.pos, to, 7, f.dt);
      if (Math.abs(now.pos - to) < 0.004) now.pos = to;
    } // settling: on to the nearest place, and still
    const awake = q.alive > 0.04 || now.pos % 1 !== 0,
      key = awake ? f.beat : now.dir > 0 ? -1 : -3;
    if (key !== q.built) {
      q.built = key;
      q.at = now.pos;
      build(q, f, x, awake);
    }
    if (q.slot) SLIDE[q.slot].x = s.flat ? (now.pos - q.at) * d : (((now.pos - q.at) * d) / R) * s.side; // in between two drawings the wall carries them smoothly on, so they keep pace with him
    return !awake;
  }
  function build(q: Strip, f: Frame, x: number, awake: boolean) {
    const { sc, n, d, k, pl, now } = q,
      L = n * d,
      half = L / 2,
      boil = awake ? 1 + (f.beat % 7) : 0,
      depth = 0.66 + 0.34 * q.alive,
      ends = q.ring ? 0 : half,
      dir = now.dir;
    now.beat = f.beat;
    now.alive = q.alive;
    if (!q.seen) {
      q.seen = true;
      pl.clear();
    }
    if (!pl.k) {
      pl.slip(0, (sc.height * k) / 2 - 0.1, L + (q.ring ? 0 : 0.7), sc.height * k + 0.4).keep();
    }
    pl.clear();
    pl.slot = 0;
    const b = behind(q, awake && sc.which ? sc.which(now) : 0);
    if (b) pl.draw(b, 0, 0, 0, 0.62 + 0.2 * q.alive, 0, 1, ends);
    pl.back();
    pl.slot = q.slot;
    if (sc.how === 'travel') {
      let part = ((now.pos % 1) + 1) % 1;
      if (part > 0.9995) part = 0;
      const m = Math.min(POSES - 1, Math.floor(part * POSES));
      for (let i = part > 1e-3 && !q.ring ? -1 : 0; i < n; i++)
        pl.draw(
          page(q, i, m, dir),
          (i + part + 0.5) * d - half,
          0,
          boil && boil + ((i + 9) % 5),
          depth,
          q.alive,
          1,
          ends,
        );
    } else
      for (let i = 0; i < n; i++) {
        const X = (i + 0.5) * d - half,
          p = clamp((x - X) / d + 0.5, 0, 1),
          here = awake && q.alive > 0.12 && p > 0 && p < 1,
          a = here ? q.alive : 0;
        pl.draw(
          page(q, i, here ? Math.min(MOMENTS - 1, Math.floor(p * MOMENTS)) : -1, 1),
          X,
          0,
          here ? boil : 0,
          0.66 + 0.34 * a,
          a,
        );
      }
    pl.slot = 0;
    pl.done();
  }

  // ---------------------------------------------------------------- hints: asleep until he comes near; then they show him, over and over
  function hint(q: HintAt, w: World, f: Frame) {
    const show = seen(q.t, q.s, q.a, q.half, f, q.h.h);
    q.pl.show(show);
    if (!show) return;
    const near = dist(q.t, q.s, w) < 2.9,
      rest = Math.round(q.h.still * q.steps) % q.steps;
    if (near && !q.near) q.t0 = f.beat - rest;
    q.near = near;
    const key = near ? f.beat : -1;
    if (key === q.built) return;
    q.built = key;
    const i = near ? (((f.beat - q.t0) % q.steps) + q.steps) % q.steps : rest,
      k = q.k;
    if (!q.pl.k) q.pl.slip(0, (q.h.h * k) / 2 - 0.06, q.h.w * k + 0.5, q.h.h * k + 0.42).keep();
    q.pl
      .clear()
      .draw(
        (q.pages[i] ??= ink(q.h.draw(i / q.steps, q.t.def.to), k)),
        0,
        0,
        near ? 1 + (f.beat % 6) : 0,
        near ? 1 : 0.72,
        near ? 0.8 : 0,
      )
      .done();
  }
  // ---------------------------------------------------------------- a heavy plate: as many chunks as it wants, and the ones it has are filled in
  function count(q: Count, f: Frame) {
    const load = clamp(Math.floor(Number(q.t.data.load ?? q.t.data.weight ?? 0) + 1e-3), 0, q.need);
    const stays = Math.min(load, Math.floor(Number(q.t.data.stays ?? load) + 1e-3));
    if (load !== q.load) {
      if (load > q.load) q.pop = f.beat;
      q.load = load;
    }
    const show = seen(q.t, q.s, q.a, 0.3, f, 1.5);
    q.pl.show(show);
    if (!show) return;
    const fresh = clamp(f.beat - q.pop, 0, 6),
      key = (q.load * 8 + stays) * 8 + fresh;
    if (key === q.built) return;
    q.built = key;
    if (!q.pl.k) q.pl.slip(0, 0.22 * TALLY, q.need * 0.42 * TALLY + 0.8, 0.8 * TALLY).keep();
    let I = q.pages.get(key);
    if (!I) q.pages.set(key, (I = ink(tally(q.need, q.load, fresh / 6, stays), TALLY)));
    q.pl
      .clear()
      .draw(I, 0, 0, fresh < 6 ? 1 + fresh : 0, 1, fresh < 6 ? 1 : 0.4)
      .done();
  }
  // ---------------------------------------------------------------- thumbprints: he presses himself in, and the wall remembers
  const still = new Map<Film, Ink>();
  function press(q: PrintAt, w: World, f: Frame): boolean {
    const show = seen(q.t, q.s, q.a, q.t.on >= 1 ? q.wide / 2 / rad(q.s, q.t.y) : 0.1, f, 3 * q.k),
      pl = q.pl;
    pl.show(show);
    if (q.t.on < 1) {
      q.since = 0;
      if (!show || q.built === -1) return show && dist(q.t, q.s, w) < 6;
      q.built = -1;
      pl.clear().draw(q.mark, 0, 0, 0, 0.17).done();
      return dist(q.t, q.s, w) < 6;
    }
    if (!show) {
      q.since = 99;
      return false;
    }
    pl.over = true;
    const time = q.film.time; // whatever he found while we were not looking is simply there
    q.since += f.dt;
    const s = q.since,
      playing = s < time,
      beat = Math.floor(s * 12 + 1e-6),
      step = Math.floor(f.beat / QUIET) % IDLE,
      key = playing ? 1000 + beat : step;
    if (key === q.built) return false;
    q.built = key;
    // the print swells a little, a dark breath of slip spreads out from it, and the drawing begins
    if (!q.big) {
      q.big = ink(print(), q.k * SWELL);
      q.mid = ink(print(), q.k * (1 + SWELL) * 0.5);
    }
    const mid = playing && beat < 2,
      up = q.dy,
      X = q.dx,
      b = q.box,
      spread = clamp(s / 0.55, 0.16, 1);
    pl.k = pl.n = 0;
    pl.keep();
    const g = 0.25 + 0.75 * spread * (2 - spread);
    pl.slip(
      ((b.x0 + b.x1) / 2) * g,
      ((b.y0 + b.y1) / 2) * g,
      (b.x1 - b.x0 + 0.7) * g,
      (b.y1 - b.y0 + 0.62) * g,
      Math.min(0.94, 0.4 + s * 1.6),
    );
    pl.draw(mid ? q.mid! : q.big, mid ? X / 2 : X, mid ? up / 2 : up, playing ? 1 + (beat % 5) : 0, 0.95, 1);
    if (s < 0.95) {
      let I = still.get(q.film);
      if (!I) still.set(q.film, (I = ink(inTurn(turned(q, q.film.draw(0, 0))), q.k * SWELL)));
      pl.draw(I, X, up, 1 + (beat % 3), 0.95, 1, clamp((s - 0.12) / 0.75, 0, 1.12));
    } else {
      const p = playing ? beat : 1000 + step;
      let I = q.pages.get(p);
      if (!I) q.pages.set(p, (I = leaf(q, p)));
      pl.draw(I, X, up, playing ? 1 + (beat % 5) : 1 + (step % 3), playing ? 1 : 0.9, playing ? 1 : 0.5);
      if (!playing && q.pages.size > IDLE) for (const k of q.pages.keys()) if (k < 1000) q.pages.delete(k);
    }
    pl.done();
    return false;
  }
  const turned = (q: PrintAt, d: Drawing) => {
    if (q.flip)
      for (const l of d) {
        const p = l.p;
        for (let i = 0; i < p.length; i += 2) p[i] = -p[i];
      }
    return d;
  };
  const leaf = (q: PrintAt, p: number): Ink =>
    ink(
      turned(q, p < 1000 ? q.film.draw(p / 12, (p / (IDLE * QUIET)) % 1) : q.film.draw(q.film.time, (p - 1000) / IDLE)),
      q.k * SWELL,
    );
  /** He is standing by an unpressed print: get its film ready, a page at a time. */
  function wind(q: PrintAt): boolean {
    const n = Math.ceil(q.film.time * 12) + 1;
    for (let p = 11; p < n + IDLE; p++) {
      const k = p < n ? p : 1000 + p - n;
      if (!q.pages.has(k)) {
        q.pages.set(k, leaf(q, k));
        return true;
      }
    }
    return false;
  }

  return {
    update(w: World, f: Frame) {
      let done = false;
      for (const q of strips) if (strip(q, w, f) && !done && f.dt) done = ready(q);
      for (const q of hints) hint(q, w, f);
      for (const q of counts) count(q, f);
      for (const q of prints) if (press(q, w, f) && !done && f.dt) done = wind(q);
      for (const b of books) b.bind();
    },
  };
}
export type { Drawing };
