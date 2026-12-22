/** src/view/frieze.ts: drawings scratched into the wall that come alive as he runs past, hints, the count on heavy plates, and the thumbprints. (CAST's.) */
import { TAU, clamp, damp, wrap, type Frame, type Shell, type Thing, type World } from '../types';
import { delta, wallAngle, wallR, wallTop } from '../geom';
import type { Stage } from './stage';
import { Book, Plate, SLIDE, ink, inTurn, type Drawing, type Ink } from '../cast/scratch';
import { SCENES, type Now, type Scene } from '../cast/scenes';
import { HINTS, tally, type Hint } from '../cast/hints';
import { FILMS, IDLE, ORDER, PRINT_Y, print, type Film } from '../cast/memories';

/**
 * How a frieze works. The strip has `n` places side by side and a drawing in each: a flip-book laid out along a wall.
 * travel: when he runs, every drawing sets off along the wall beside him, changing on every beat into the next one, like the goat on the old bowl.
 * stay: each drawing stays where it is and plays its own moment while he passes it.
 * When he stops they walk on to the nearest place and are scratches again.
 * Every page of the flip-book is worked out once, a page at a time while he comes nearer, and kept: turning them costs next to nothing. What is out of sight is not touched.
 */
const POSES = 12, MOMENTS = 24, QUIET = 3, SWELL = 1.2, TALLY = 1.35;
interface Strip { t: Thing; s: Shell; a: number; sc: Scene; n: number; d: number; R: number; span: number; k: number; ring: boolean; pl: Plate; alive: number; at: number; built: number; lastU: number; seen: boolean; pages: Map<number, Ink>; behind: Map<number, Ink>; todo: number; now: Now; slot: number }
interface HintAt { t: Thing; s: Shell; a: number; half: number; h: Hint; pages: Ink[]; steps: number; pl: Plate; built: number; near: boolean; t0: number }
interface PrintAt { t: Thing; s: Shell; a: number; k: number; pl: Plate; built: number; since: number; film: Film; mark: Ink; mid: Ink | null; big: Ink | null; pages: Map<number, Ink>; wide: number; /** drawn the other way round, if there is something in front of the wall on her side */ flip: boolean }
interface Count { t: Thing; s: Shell; a: number; pl: Plate; need: number; load: number; built: number; pop: number; pages: Map<number, Ink> }

export function createFriezes(stage: Stage, w: World) {
  const strips: Strip[] = [], hints: HintAt[] = [], prints: PrintAt[] = [], counts: Count[] = [], books: Book[] = [], shared = new Map<string, Ink[]>(); let pot: Book | null = null, room: Book | null = null, nth = 0, slot = 1;
  const book = (s: Shell) => { if (s.flat) { if (!room) books.push((room = new Book(stage.scene, 9000))); return room; } if (!pot) books.push((pot = new Book(stage.pot))); return pot; }, rad = (s: Shell, y: number) => (s.flat ? 1 : wallR(s, y)), taken: { t: Thing; x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const t of w.things) {
    const def = t.def, s = w.level.shells[t.shell], a = wallAngle(s, t.u);
    if (def.kind === 'frieze') {
      const R = rad(s, t.y), sc = SCENES[def.art ?? 'goat'] ?? SCENES.goat, span = s.flat ? def.span ?? 8 : Math.min(TAU, def.span ?? 1.8), n = Math.max(1, def.frames ?? sc.frames), L = span * R, d = L / n, k = (def.s ?? 1) * clamp(d / (sc.how === 'travel' ? 1.5 : 1.45), 0.45, 1), H = sc.height * k, ring = !s.flat && span > 6.2, pl = new Plate(book(s), s, t.u, t.y, L / 2 + (ring ? 0.2 : 1.2), H + 0.5);
      strips.push({ t, s, a, sc, n, d, R, span, k, ring, pl, alive: 0, at: 0, built: -2, lastU: NaN, seen: false, pages: new Map(), behind: new Map(), todo: 0, now: { L: L / k, n, d: d / k, beat: 0, alive: 0, pos: 0, dir: 1 }, slot: sc.how === 'travel' ? 1 + (slot++ % (SLIDE.length - 1)) : 0 }); taken.push({ t, x0: -L / 2 - 0.5, x1: L / 2 + 0.5, y0: -0.3, y1: H });
    } else if (def.kind === 'hint') {
      const art = HINTS[def.art ?? 'run'] ? def.art ?? 'run' : 'run', h = HINTS[art], k = def.s ?? 1, W = h.w * k + 0.5, key = `${art}${k}`; let pages = shared.get(key); if (!pages) shared.set(key, (pages = []));
      hints.push({ t, s, a, half: W / 2 / rad(s, t.y), h, pages, steps: Math.max(2, Math.round(h.time * 12)), pl: new Plate(book(s), s, t.u, t.y, W / 2, h.h * k + 0.3), built: -2, near: false, t0: 0 }); taken.push({ t, x0: -W / 2, x1: W / 2, y0: -0.3, y1: h.h * k });
    } else if (def.kind === 'print') { const art = def.art && FILMS[def.art] ? def.art : ORDER[nth % ORDER.length], free = s.flat || s.side < 0 ? 9 : wallTop(s, 0) - 0.75 - t.y, k = Math.min(def.s ?? 1, Math.max(0.55, free / 2.4)), film = FILMS[art], side = film.side ?? 1; nth++;
      const shut = (x: number) => { const R = rad(s, t.y), y = t.y + 0.6; let n = 0; for (const b of s.blocks) if (y > b.y0 && y < b.y1 && Math.abs(delta(s, t.u, (b.u0 + b.u1) / 2) * R + x) < ((b.u1 - b.u0) / 2) * R + 0.35 * k) n++; for (const o of w.level.doors) for (const e of [o.a, o.b]) if (e.shell === t.shell && Math.abs(e.y + 0.5 - y) < o.r + 0.6 && Math.abs(delta(s, t.u, e.u) * R + x) < o.r + 0.5 * k) n += 2; return n; };
      prints.push({ t, s, a, k, pl: new Plate(book(s), s, t.u, t.y + PRINT_Y, 2.8 * k, 2.4 * k), built: -2, since: t.on >= 1 ? 99 : 0, film, flip: shut(side * 1.2 * k) > shut(-side * 1.2 * k), mark: ink(print(), k), mid: null, big: null, pages: new Map(), wide: 5 * k }); }
  }
  // what a heavy plate still wants is scratched on the wall beside it, on whichever side is free
  for (const t of w.things) {
    const need = Number(t.data.need ?? t.def.need ?? 1); if (t.def.kind !== 'plate' || need < 2) continue; const s = w.level.shells[t.shell], R = rad(s, t.y), half = (need * 0.42 * TALLY) / 2 + 0.2, off = (t.def.w ?? 1.4) / 2 + half + 0.1, y = t.y + 0.5;
    const free = (x: number, up: number) => taken.every((q) => q.t.shell !== t.shell || q.t.y + q.y0 > y + up + 0.7 || q.t.y + q.y1 < y + up - 0.2 || Math.abs(delta(s, t.u, q.t.u) * R + x - (q.x0 + q.x1) / 2) > half + (q.x1 - q.x0) / 2), tries = [[0, 1.15], [off, 0.2], [-off, 0.2], [off, 1.3], [-off, 1.3]], [x, up] = tries.find((q) => free(q[0], q[1])) ?? tries[0], u = t.u + x / R;
    counts.push({ t, s, a: wallAngle(s, u), pl: new Plate(book(s), s, u, y + up, half + 0.3, 1.2), need, load: 0, built: -2, pop: -99, pages: new Map() });
  }
  /** Is this stretch of wall somewhere we can see? */
  const seen = (t: Thing, s: Shell, a: number, half: number, f: Frame, up = 1) => {
    if (f.cam.shell !== t.shell || t.y - 0.3 > f.cam.y + f.cam.view * 0.56 || t.y + up < f.cam.y - f.cam.view * 0.56) return false; const wide = f.cam.view * 0.5 * stage.camera.aspect; if (s.flat) return Math.abs(t.u - f.cam.a) < wide + half + 0.5; if (half > 2.4) return true;
    const off = Math.max(0, Math.abs(wrap(a - f.cam.a)) - half); return off < 1.5 && Math.sin(off) * wallR(s, t.y) < wide * (s.side > 0 ? 1.02 : 1.5) + 0.3;
  };
  const dist = (t: Thing, s: Shell, w: World) => (w.hero.shell === t.shell ? Math.hypot(delta(s, w.hero.u, t.u) * rad(s, t.y), w.hero.y - t.y) : 99);

  // ---------------------------------------------------------------- friezes
  /** Page (i, m): what is drawn in place i when it is m steps on its way to the next (travel) or through its own moment (stay; -1: nobody is there). */
  function page(q: Strip, i: number, m: number, dir: 1 | -1): Ink {
    const key = ((i + 1) * 32 + m + 1) * (dir > 0 ? 1 : -1); let p = q.pages.get(key); if (p) return p; const { sc, n } = q, L = q.now.L;
    if (sc.how === 'travel') { const part = m / POSES, sl = (i + part + 0.5) / n; p = ink(sc.draw(sl, { dir, i, n, L, t: 0, alive: 1, p: part, here: false }), q.k); }
    else { const here = m >= 0, P = here ? m / MOMENTS : 0.5; p = ink(sc.draw((i + P) / n, { dir, i, n, L, t: P * 2, alive: here ? 1 : 0, p: P, here }), q.k); }
    q.pages.set(key, p); return p;
  }
  function behind(q: Strip, k: number): Ink | null { if (!q.sc.back) return null; let b = q.behind.get(k); if (!b) q.behind.set(k, (b = ink(q.sc.back({ L: q.now.L, n: q.n, d: q.now.d, k }), q.k))); return b; }
  /** One more page, ahead of time. */
  function ready(q: Strip) { const { n, sc } = q, tr = sc.how === 'travel', all = tr ? (n + 1) * POSES : n * MOMENTS, two = tr ? 2 : 1; if (q.todo >= all * two) return false; const j = q.todo % all, dir = q.todo < all ? 1 : -1; if (tr) page(q, Math.floor(j / POSES) - 1, j % POSES, dir); else page(q, Math.floor(j / MOMENTS), j % MOMENTS, 1); q.todo++; return true; }
  function strip(q: Strip, w: World, f: Frame): boolean {
    const { t, s, sc, d, n, R, now } = q, h = w.hero, show = seen(t, s, q.a, s.flat ? (q.span / 2) : q.span / 2, f, sc.height * q.k); q.pl.show(show); if (!show) { q.alive = 0; q.lastU = NaN; now.pos = Math.round(now.pos); q.seen = false; return false; }
    const L = n * d, x = delta(s, h.u, t.u) * R, near = h.shell === t.shell && Math.abs(x) < L / 2 + 0.9 && h.y > t.y - 1.6 && h.y < t.y + sc.height * q.k + 1, run = near && Math.abs(h.vx) > 1.2;
    if (f.dt) q.alive = damp(q.alive, run ? 1 : 0, run ? 16 : 7, f.dt); if (run) now.dir = h.vx > 0 ? 1 : -1;
    const dx = Number.isNaN(q.lastU) ? 0 : delta(s, h.u, q.lastU) * R; q.lastU = h.u;
    if (run && Math.abs(dx) < 1) now.pos += dx / d; else if (f.dt) { const to = q.alive > 0.2 ? (now.dir > 0 ? Math.ceil(now.pos - 0.2) : Math.floor(now.pos + 0.2)) : Math.round(now.pos); now.pos = damp(now.pos, to, 7, f.dt); if (Math.abs(now.pos - to) < 0.004) now.pos = to; } // settling: on to the nearest place, and still
    const awake = q.alive > 0.04 || now.pos % 1 !== 0, key = awake ? f.beat : now.dir > 0 ? -1 : -3; if (key !== q.built) { q.built = key; q.at = now.pos; build(q, f, x, awake); }
    if (q.slot) SLIDE[q.slot].x = s.flat ? (now.pos - q.at) * d : (((now.pos - q.at) * d) / R) * s.side; // in between two drawings the wall carries them smoothly on, so they keep pace with him
    return !awake;
  }
  function build(q: Strip, f: Frame, x: number, awake: boolean) {
    const { sc, n, d, k, pl, now } = q, L = n * d, half = L / 2, boil = awake ? 1 + (f.beat % 7) : 0, depth = 0.66 + 0.34 * q.alive, ends = q.ring ? 0 : half, dir = now.dir; now.beat = f.beat; now.alive = q.alive;
    if (!q.seen) { q.seen = true; pl.clear(); }
    if (!pl.k) { pl.slip(0, (sc.height * k) / 2 - 0.1, L + (q.ring ? 0 : 1.0), sc.height * k + 0.4).keep(); }
    pl.clear(); pl.slot = 0; const b = behind(q, awake && sc.which ? sc.which(now) : 0); if (b) pl.draw(b, 0, 0, 0, 0.62 + 0.2 * q.alive, 0, 1, ends); pl.back(); pl.slot = q.slot;
    if (sc.how === 'travel') { let part = ((now.pos % 1) + 1) % 1; if (part > 0.9995) part = 0; const m = Math.min(POSES - 1, Math.floor(part * POSES)); for (let i = part > 1e-3 && !q.ring ? -1 : 0; i < n; i++) pl.draw(page(q, i, m, dir), (i + part + 0.5) * d - half, 0, boil && boil + ((i + 9) % 5), depth, q.alive, 1, ends); }
    else for (let i = 0; i < n; i++) { const X = (i + 0.5) * d - half, p = clamp((x - X) / d + 0.5, 0, 1), here = awake && q.alive > 0.12 && p > 0 && p < 1, a = here ? q.alive : 0; pl.draw(page(q, i, here ? Math.min(MOMENTS - 1, Math.floor(p * MOMENTS)) : -1, 1), X, 0, here ? boil : 0, 0.66 + 0.34 * a, a); }
    pl.slot = 0; pl.done();
  }

  // ---------------------------------------------------------------- hints: asleep until he comes near; then they show him, over and over
  function hint(q: HintAt, w: World, f: Frame) {
    const show = seen(q.t, q.s, q.a, q.half, f, q.h.h); q.pl.show(show); if (!show) return; const near = dist(q.t, q.s, w) < 2.9, rest = Math.round(q.h.still * q.steps) % q.steps; if (near && !q.near) q.t0 = f.beat - rest; q.near = near;
    const key = near ? f.beat : -1; if (key === q.built) return; q.built = key; const i = near ? (((f.beat - q.t0) % q.steps) + q.steps) % q.steps : rest, k = q.t.def.s ?? 1; if (!q.pl.k) q.pl.slip(0, (q.h.h * k) / 2 - 0.06, q.h.w * k + 0.5, q.h.h * k + 0.42).keep();
    q.pl.clear().draw((q.pages[i] ??= ink(q.h.draw(i / q.steps), k)), 0, 0, near ? 1 + (f.beat % 6) : 0, near ? 1 : 0.72, near ? 0.8 : 0).done();
  }
  // ---------------------------------------------------------------- a heavy plate: as many lumps as it wants, and the ones it has are filled in
  function count(q: Count, f: Frame) {
    const load = clamp(Math.floor(Number(q.t.data.load ?? q.t.data.weight ?? 0) + 1e-3), 0, q.need); if (load !== q.load) { if (load > q.load) q.pop = f.beat; q.load = load; }
    const show = seen(q.t, q.s, q.a, 0.3, f, 1.5); q.pl.show(show); if (!show) return; const fresh = clamp(f.beat - q.pop, 0, 6), key = q.load * 8 + fresh; if (key === q.built) return; q.built = key; if (!q.pl.k) q.pl.slip(0, 0.22 * TALLY, q.need * 0.42 * TALLY + 0.8, 0.8 * TALLY).keep();
    let I = q.pages.get(key); if (!I) q.pages.set(key, (I = ink(tally(q.need, q.load, fresh / 6), TALLY))); q.pl.clear().draw(I, 0, 0, fresh < 6 ? 1 + fresh : 0, 1, fresh < 6 ? 1 : 0.4).done();
  }
  // ---------------------------------------------------------------- thumbprints: he presses himself in, and the wall remembers
  const still = new Map<Film, Ink>();
  function press(q: PrintAt, w: World, f: Frame): boolean {
    const show = seen(q.t, q.s, q.a, q.t.on >= 1 ? q.wide / 2 / rad(q.s, q.t.y) : 0.1, f, 3 * q.k), pl = q.pl; pl.show(show); if (q.t.on < 1) { q.since = 0; if (!show || q.built === -1) return show && dist(q.t, q.s, w) < 6; q.built = -1; pl.clear().draw(q.mark, 0, 0, 0, 0.17).done(); return dist(q.t, q.s, w) < 6; }
    if (!show) { q.since = 99; return false; } pl.over = true; if (!q.s.flat && q.s.side > 0) pl.cap = wallTop(q.s, w.grow) - 0.7 - q.t.y - PRINT_Y; const time = q.film.time; // whatever he found while we were not looking is simply there
    q.since += f.dt; const s = q.since, playing = s < time, beat = Math.floor(s * 12 + 1e-6), step = Math.floor(f.beat / QUIET) % IDLE, key = playing ? 1000 + beat : step; if (key === q.built) return false; q.built = key;
    // the print swells a little, a dark breath of slip spreads out from it, and the drawing begins
    if (!q.big) { q.big = ink(print(), q.k * SWELL); q.mid = ink(print(), q.k * (1 + SWELL) * 0.5); } const mid = playing && beat < 2, up = 0.5 * q.k * (SWELL - 1), spread = clamp(s / 0.55, 0.16, 1); pl.k = pl.n = 0; pl.keep();
    pl.slip(0, 0.46 * q.k, q.wide * (0.25 + 0.75 * spread * (2 - spread)), 2.5 * q.k, Math.min(0.94, 0.4 + s * 1.6)); pl.draw(mid ? q.mid! : q.big, 0, mid ? up / 2 : up, playing ? 1 + (beat % 5) : 0, 0.95, 1);
    if (s < 0.95) { let I = still.get(q.film); if (!I) still.set(q.film, (I = ink(inTurn(turned(q, q.film.draw(0, 0))), q.k * SWELL))); pl.draw(I, 0, up, 1 + (beat % 3), 0.95, 1, clamp((s - 0.12) / 0.75, 0, 1.12)); }
    else { const p = playing ? beat : 1000 + step; let I = q.pages.get(p); if (!I) q.pages.set(p, (I = leaf(q, p))); pl.draw(I, 0, up, playing ? 1 + (beat % 5) : 1 + (step % 3), playing ? 1 : 0.9, playing ? 1 : 0.5); if (!playing && q.pages.size > IDLE) for (const k of q.pages.keys()) if (k < 1000) q.pages.delete(k); }
    pl.done(); return false;
  }
  const turned = (q: PrintAt, d: Drawing) => { if (q.flip) for (const l of d) { const p = l.p; for (let i = 0; i < p.length; i += 2) p[i] = -p[i]; } return d; };
  const leaf = (q: PrintAt, p: number): Ink => ink(turned(q, p < 1000 ? q.film.draw(p / 12, (p / (IDLE * QUIET)) % 1) : q.film.draw(q.film.time, (p - 1000) / IDLE)), q.k * SWELL);
  /** He is standing by an unpressed print: get its film ready, a page at a time. */
  function wind(q: PrintAt): boolean { const n = Math.ceil(q.film.time * 12) + 1; for (let p = 11; p < n + IDLE; p++) { const k = p < n ? p : 1000 + p - n; if (!q.pages.has(k)) { q.pages.set(k, leaf(q, k)); return true; } } return false; }

  return {
    update(w: World, f: Frame) {
      let done = false; for (const q of strips) if (strip(q, w, f) && !done && f.dt) done = ready(q); for (const q of hints) hint(q, w, f); for (const q of counts) count(q, f); for (const q of prints) if (press(q, w, f) && !done && f.dt) done = wind(q);
      for (const b of books) b.bind();
    },
  };
}
export type { Drawing };
