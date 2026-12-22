/** src/view/frieze.ts: drawings scratched into the wall that come alive as he runs past, hints, and the thumbprints. (CAST's.) */
import { TAU, clamp, damp, wrap, type Frame, type Thing, type World } from '../types';
import { delta, walkR, wallAngle, wallR } from '../geom';
import type { Stage } from './stage';
import { Plate } from '../cast/scratch';
import { SCENES, type Scene } from '../cast/scenes';

/**
 * How a frieze works. The strip has `n` places side by side, and a drawing in each: a flip-book laid out along a wall.
 * travel: when he runs, every drawing sets off along the wall beside him, changing on every beat into the next one, like the goat on the old bowl.
 * stay: each drawing stays where it is and plays its own moment while he passes it.
 * When he stops they walk on to the nearest place and are scratches again.
 */
interface Strip { t: Thing; sc: Scene; n: number; d: number; bg: Plate; fg: Plate; alive: number; pos: number; at: number; dir: 1 | -1; built: string; u0: number; last: number }

export function createFriezes(stage: Stage, w: World) {
  const strips: Strip[] = [];
  for (const t of w.things) {
    if (t.def.kind !== 'frieze') continue; const s = w.level.shells[t.shell], R = s.flat ? 1 : wallR(s, t.y), sc = SCENES[t.def.art ?? 'goat'] ?? SCENES.goat, span = Math.min(TAU, t.def.span ?? 1.8), n = Math.max(1, t.def.frames ?? sc.frames), L = span * R, k = t.def.s ?? 1, parent = s.flat ? stage.scene : stage.pot;
    const bg = new Plate(parent, s, t.u, t.y, 9000), fg = new Plate(parent, s, t.u, t.y, 2600 * n), H = sc.height * k; fg.mesh.renderOrder = 2;
    bg.slip(0, H * 0.5 - 0.12, L + (span > 6.2 ? 0 : 1.1), H + 0.35); bg.keep(); strips.push({ t, sc, n, d: L / n, bg, fg, alive: 0, pos: 0, at: 0, dir: 1, built: '', u0: 0, last: -1 });
  }
  return {
    update(w: World, f: Frame) {
      const h = w.hero;
      for (const q of strips) {
        const { t, sc, n, d } = q, s = w.level.shells[t.shell], ring = (t.def.span ?? 0) > 6.2, away = s.flat ? 0 : Math.abs(wrap(wallAngle(s, t.u) - stage.cam.a)) - (t.def.span ?? 1.8) / 2, show = f.cam.shell === t.shell && (s.flat || ring || away < 1.5) && Math.abs(stage.cam.y - t.y) < stage.cam.view;
        q.bg.mesh.visible = q.fg.mesh.visible = show; if (!show) { q.alive = 0; continue; }
        const L = n * d, k = t.def.s ?? 1, x = delta(s, h.u, t.u) * (s.flat ? 1 : wallR(s, t.y)), near = h.shell === t.shell && Math.abs(x) < L / 2 + 0.9 && Math.abs(h.y - t.y - sc.height * 0.3) < 3, run = near && Math.abs(h.vx) > 1.2 && h.mode !== 'held';
        q.alive = f.dt ? damp(q.alive, run ? 1 : 0, run ? 14 : 7, f.dt) : q.alive; if (run) q.dir = h.vx > 0 ? 1 : -1;
        const dx = q.u0 === 0 ? 0 : wrap(h.u - q.u0) * (s.flat ? 1 : wallR(s, t.y)); q.u0 = h.u;
        if (run) q.pos += dx / d; else if (f.dt) { const to = q.alive > 0.2 ? (q.dir > 0 ? Math.ceil(q.pos - 0.15) : Math.floor(q.pos + 0.15)) : Math.round(q.pos); q.pos = damp(q.pos, to, 7, f.dt); if (Math.abs(q.pos - to) < 0.004) q.pos = to; }
        const awake = q.alive > 0.04, key = awake ? `${f.beat}` : `rest${q.pos.toFixed(2)}${q.dir}`; if (key !== q.built) { q.built = key; q.at = q.pos; this.build(q, f, x, awake, ring, k); }
        // in between two drawings the wall carries them smoothly on, so they keep pace with him
        const slide = sc.how === 'travel' ? (q.pos - q.at) * d : 0; if (s.flat) q.fg.mesh.position.x = slide; else q.fg.mesh.rotation.y = (slide / wallR(s, t.y)) * s.side;
      }
    },
    build(q: Strip, f: Frame, x: number, awake: boolean, ring: boolean, k: number) {
      const { sc, n, d } = q, L = n * d, boil = awake ? 1 + (f.beat % 7) : 0, depth = 0.62 + 0.38 * q.alive, ends = (X: number) => (ring ? 1 : clamp((L / 2 + 0.35 - Math.abs(X)) / 0.5, 0, 1)), scale = (dr: any[]) => (k === 1 ? dr : dr.map((s) => ({ ...s, p: s.p.map((v: number) => v * k) })));
      q.fg.clear(); q.bg.clear(); const turn = q.pos / n;
      if (sc.back) q.bg.draw(scale(sc.back({ L: L / k, n, d: d / k, t: f.beat / 12, alive: q.alive, pos: q.pos })), 0, 0, { depth: 0.6 + 0.2 * q.alive, only: ends }); void turn;
      if (sc.how === 'travel') { const shift = ((q.pos % n) + n) % n; for (let i = 0; i < n + (ring ? 0 : 1); i++) { let sl = i + shift - (ring ? 0 : 0); sl = ((sl % n) + n) % n; if (i === n) { if (shift % 1 < 1e-3) break; sl = (shift % 1) - 1; if (sl + n > n) sl = shift % 1 - 1; } const X = (sl + 0.5) * d - L / 2; q.fg.draw(scale(sc.draw((sl + 0.5) / n, { dir: q.dir, i, t: f.beat / 12, alive: q.alive })), X, 0, { boil: boil ? boil + i : 0, depth, fresh: q.alive, only: ends }); } }
      else for (let i = 0; i < n; i++) { const X = (i + 0.5) * d - L / 2, p = clamp((x - X) / d + 0.5, 0, 1), here = awake && p > 0 && p < 1, a = here ? q.alive : 0; q.fg.draw(scale(sc.draw(here ? (i + (q.dir > 0 ? p : p)) / Math.max(1, n) : (i + 0.5) / n, { dir: q.dir, i, t: f.beat / 12, alive: a, p: here ? p : 0.5 })), X, 0, { boil: here ? boil : 0, depth: 0.62 + 0.38 * a, fresh: a }); }
      q.bg.done(); q.fg.done();
    },
  };
}
export { walkR };
