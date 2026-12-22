/** src/view/frieze.ts: drawings scratched into the wall that come alive as he runs past, hints, and the thumbprints. (CAST's.) */
import { TAU, clamp, damp, wrap, type Frame, type Shell, type Thing, type World } from '../types';
import { delta, wallAngle, wallR } from '../geom';
import type { Stage } from './stage';
import { Plate, type Drawing } from '../cast/scratch';
import { SCENES, type Scene } from '../cast/scenes';
import { HINTS, type Hint } from '../cast/hints';
import { MEMORIES, ORDER, memory, print } from '../cast/memories';

/**
 * How a frieze works. The strip has `n` places side by side and a drawing in each: a flip-book laid out along a wall.
 * travel: when he runs, every drawing sets off along the wall beside him, changing on every beat into the next one, like the goat on the old bowl.
 * stay: each drawing stays where it is and plays its own moment while he passes it.
 * When he stops they walk on to the nearest place and are scratches again.
 */
interface Strip { t: Thing; s: Shell; sc: Scene; n: number; d: number; R: number; span: number; k: number; bg: Plate; fg: Plate; alive: number; pos: number; at: number; dir: 1 | -1; built: string; lastU: number | null }
const sized = (d: Drawing, k: number): Drawing => (k === 1 ? d : d.map((s) => ({ ...s, w: s.w * (0.4 + 0.6 * k), p: s.p.map((v) => v * k) })));

export function createFriezes(stage: Stage, w: World) {
  const strips: Strip[] = [], hints: { t: Thing; s: Shell; h: Hint; k: number; pl: Plate; built: string; near: number; t0: number }[] = [], prints: { t: Thing; s: Shell; k: number; pl: Plate; built: string; shown: number; art: string }[] = [];
  const home = (s: Shell) => (s.flat ? stage.scene : stage.pot), rad = (s: Shell, y: number) => (s.flat ? 1 : wallR(s, y)); let nth = 0;
  for (const t of w.things) {
    const def = t.def, s = w.level.shells[t.shell];
    if (def.kind === 'frieze') {
      const R = rad(s, t.y), sc = SCENES[def.art ?? 'goat'] ?? SCENES.goat, span = s.flat ? def.span ?? 8 : Math.min(TAU, def.span ?? 1.8), n = Math.max(1, def.frames ?? sc.frames), L = span * R, d = L / n, k = (def.s ?? 1) * clamp(d / (sc.how === 'travel' ? 1.5 : 1.45), 0.45, 1), H = sc.height * k, ring = !s.flat && span > 6.2;
      const bg = new Plate(home(s), s, t.u, t.y, 1200 + Math.ceil(L * 520)), fg = new Plate(home(s), s, t.u, t.y, 3400 * (n + 1)); fg.mesh.renderOrder = 2;
      bg.slip(0, H * 0.5 - 0.1, L + (ring ? 0 : 1.0), H + 0.4); bg.keep(); strips.push({ t, s, sc, n, d, R, span, k, bg, fg, alive: 0, pos: 0, at: 0, dir: 1, built: '', lastU: null });
    } else if (def.kind === 'hint') { const h = HINTS[def.art ?? 'run'] ?? HINTS.run, k = def.s ?? 1, pl = new Plate(home(s), s, t.u, t.y, 5200); pl.slip(0, (h.h * k) / 2 - 0.06, h.w * k + 0.5, h.h * k + 0.42); pl.keep(); hints.push({ t, s, h, k, pl, built: '', near: 0, t0: 0 });
    } else if (def.kind === 'print') { const pl = new Plate(home(s), s, t.u, t.y + 0.56, 5200); prints.push({ t, s, k: def.s ?? 1, pl, built: '', shown: 0, art: def.art && MEMORIES[def.art] ? def.art : ORDER[nth % ORDER.length] }); nth++; }
  }
  /** Is this stretch of wall somewhere we can see? */
  const seen = (t: Thing, s: Shell, half: number, f: Frame) => f.cam.shell === t.shell && Math.abs(f.cam.y - t.y - 0.5) < f.cam.view * 0.5 + 2.2 && (s.flat ? true : half > 2 || Math.abs(wrap(wallAngle(s, t.u) - f.cam.a)) - half < 1.35);

  function strip(q: Strip, w: World, f: Frame) {
    const { t, s, sc, d, n, R } = q, h = w.hero, show = seen(t, s, s.flat ? 0 : q.span / 2, f); q.bg.mesh.visible = q.fg.mesh.visible = show; if (!show) { q.alive = 0; q.lastU = null; return; }
    const L = n * d, x = delta(s, h.u, t.u) * R, near = h.shell === t.shell && Math.abs(x) < L / 2 + 0.9 && h.y > t.y - 1.6 && h.y < t.y + sc.height * q.k + 1, run = near && Math.abs(h.vx) > 1.2;
    if (f.dt) q.alive = damp(q.alive, run ? 1 : 0, run ? 16 : 7, f.dt); if (run) q.dir = h.vx > 0 ? 1 : -1;
    const dx = q.lastU === null ? 0 : delta(s, h.u, q.lastU) * R; q.lastU = h.u;
    if (run && Math.abs(dx) < 1) q.pos += dx / d; else if (f.dt) { const to = q.alive > 0.2 ? (q.dir > 0 ? Math.ceil(q.pos - 0.2) : Math.floor(q.pos + 0.2)) : Math.round(q.pos); q.pos = damp(q.pos, to, 7, f.dt); if (Math.abs(q.pos - to) < 0.004) q.pos = to; } // settling: on to the nearest place, and still
    const awake = q.alive > 0.04 || q.pos % 1 !== 0, key = awake ? `${f.beat}` : `rest${q.dir}${sc.how === 'travel' ? '' : ''}`; if (key !== q.built) { q.built = key; q.at = q.pos; build(q, f, x, awake); }
    const slide = sc.how === 'travel' ? (q.pos - q.at) * d : 0; if (s.flat) q.fg.mesh.position.x = slide; else q.fg.mesh.rotation.y = (slide / R) * s.side; // in between two drawings the wall carries them smoothly on, so they keep pace with him
  }
  function build(q: Strip, f: Frame, x: number, awake: boolean) {
    const { sc, n, d, k, s } = q, L = n * d, ring = !s.flat && q.span > 6.2, boil = awake ? 1 + (f.beat % 7) : 0, depth = 0.66 + 0.34 * q.alive, half = L / 2, ends = (X: number) => (ring ? 1 : clamp((half + 0.35 - Math.abs(X)) / 0.45, 0, 1)), t = f.beat / 12; q.fg.clear(); q.bg.clear();
    if (sc.back) q.bg.draw(sized(sc.back({ L: L / k, n, d: d / k, t, alive: q.alive, pos: q.pos, dir: q.dir }), k), 0, 0, { depth: 0.62 + 0.2 * q.alive, only: ends });
    if (sc.how === 'travel') { const part = ((q.pos % 1) + 1) % 1; for (let i = part > 1e-3 && !ring ? -1 : 0; i < n; i++) { const sl = i + part, X = (sl + 0.5) * d - half; q.fg.draw(sized(sc.draw((sl + 0.5) / n, { dir: q.dir, i, n, L: L / k, t, alive: q.alive, p: part, here: false }), k), X, 0, { boil: boil && boil + ((i + 9) % 5), depth, fresh: q.alive, only: ends }); } }
    else for (let i = 0; i < n; i++) { const X = (i + 0.5) * d - half, p = clamp((x - X) / d + 0.5, 0, 1), here = awake && q.alive > 0.12 && p > 0 && p < 1, a = here ? q.alive : 0; q.fg.draw(sized(sc.draw((i + (here ? p : 0.5)) / n, { dir: q.dir, i, n, L: L / k, t, alive: a, p: here ? p : 0.5, here }), k), X, 0, { boil: here ? boil : 0, depth: 0.66 + 0.34 * a, fresh: a }); }
    q.bg.done(); q.fg.done();
  }
  const dist = (t: Thing, s: Shell, w: World) => (w.hero.shell === t.shell ? Math.hypot(delta(s, w.hero.u, t.u) * rad(s, t.y), w.hero.y - t.y) : 99);
  return {
    update(w: World, f: Frame) {
      for (const q of strips) strip(q, w, f);
      for (const q of hints) { // asleep until he comes near; then it shows him, over and over
        const show = seen(q.t, q.s, 0.25, f); q.pl.mesh.visible = show; if (!show) continue; const near = dist(q.t, q.s, w) < 2.9; if (near && !q.near) q.t0 = f.beat - Math.round(q.h.still * q.h.time * 12); q.near = near ? 1 : 0;
        const key = near ? `${f.beat}` : 'rest'; if (key === q.built) continue; q.built = key; const t = near ? (((f.beat - q.t0) / 12 / q.h.time) % 1 + 1) % 1 : q.h.still; q.pl.clear(); q.pl.draw(sized(q.h.draw(t), q.k), 0, 0, { boil: near ? 1 + (f.beat % 6) : 0, depth: near ? 1 : 0.72, fresh: near ? 0.8 : 0 }).done();
      }
      for (const q of prints) {
        const show = seen(q.t, q.s, 0.35, f); q.pl.mesh.visible = show; if (q.t.on >= 1 && q.shown < 1) q.shown = show ? Math.min(1, q.shown + f.dt / 2.8) : 1; if (!show) continue; // whatever he found while we were not looking is simply there
        const fresh = q.t.on >= 1 && q.shown < 1, key = q.t.on < 1 ? 'print' : fresh ? `${f.beat}` : 'done'; if (key === q.built) continue; q.built = key; q.pl.clear(); q.pl.draw(sized(print(), q.k), 0, 0, { depth: q.t.on < 1 ? 0.24 : 0.95, boil: fresh ? 1 + (f.beat % 5) : 0, fresh: q.t.on < 1 ? 0 : 1 }); if (q.t.on >= 1) q.pl.draw(sized(memory(q.art), q.k), 0, 0, { shown: fresh ? q.shown * 1.12 : 1, depth: 0.95, fresh: fresh ? 1 : 0.6 }); q.pl.done();
      }
    },
  };
}
