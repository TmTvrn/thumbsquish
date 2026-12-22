/**
 * src/world/main.ts: canyon -> inside the rock -> shore. (Director's.)
 * ?area=canyon|cave|shore  start there, and load only that      ?still  stand still, driven through window.__g (tools/look.mjs)
 * ?hold  the painting's camera and pose      ?at=x,y  put him there      ?nomass      ?fps
 */
import { Group } from 'three/webgpu';
import { createWorld, step, DT } from '../sim';
import { damp, noInput, type Ev, type Frame, type Input, type Level, type World } from '../types';
import { weightAt } from '../sim';
import { createInput } from '../input';
import { createHeroView } from '../view/hero';
import { createFx } from '../view/fx';
import type { Area, Live, Look } from './area';
import { createWorldStage } from './stage';
import { loadStack } from './tex';
import { addMass, massView, massOf, rollMass } from './mass';
import { hollow } from './canyon/level';
import * as cave from './cave/level';
import * as shore from './shore/level';

const Q = new URLSearchParams(location.search), only = Q.get('area'), still = Q.has('still'), LOAD: Record<string, () => Promise<{ area: Area }>> = { canyon: () => import('./canyon'), cave: () => import('./cave'), shore: () => import('./shore') };
async function boot() {
  const canvas = document.getElementById('c') as HTMLCanvasElement, [stage] = await Promise.all([createWorldStage(canvas), loadStack()]), areas = (await Promise.all((only ? [only] : ['canyon', 'cave', 'shore']).map((n) => LOAD[n]()))).map((m) => m.area), first = areas[0], has = (id: string) => areas.some((a) => a.id === id);
  const sink: Record<string, number> = { dish: 0.62, raft: 0.05 }, cup = { shell: 'shore', ...shore.cup };
  const level: Level = {
    id: 'one', name: 'Canyon to Shore', start: { shell: first.id, ...first.start }, shells: Object.fromEntries(areas.map((a) => [a.id, a.shell])), things: areas.flatMap((a) => a.things), zones: areas.flatMap((a) => a.zones),
    doors: [...areas.flatMap((a) => a.doors), ...(has('canyon') && has('cave') ? [{ id: 'in', a: { shell: 'canyon', ...hollow }, b: { shell: 'cave', ...cave.from }, r: 0.55, auto: true }] : []), ...(has('cave') && has('shore') ? [{ id: 'on', a: { shell: 'cave', ...cave.out }, b: { shell: 'shore', ...shore.from }, r: 0.55, auto: true }] : [])],
    script(w: World, dt: number) { for (const g in sink) { const G = w.groups[g]; if (!G) continue; const s = w.level.shells, id = Object.keys(s).find((k) => s[k].ledges.some((l) => l.group === g))!, l = s[id].ledges.find((q) => q.group === g)!, x = (l.path[0][0] + l.path[l.path.length - 1][0]) / 2, m = massOf(w), n = weightAt(w, { shell: id, u: x, y: l.path[0][1] + G.dy }, l.path[l.path.length - 1][0] - l.path[0][0]) + (m?.on === g ? 8 : 0), y = damp(G.dy, -sink[g] * Math.min(1.6, n / 5), 3.2, dt); G.vy = (y - G.dy) / dt; G.dy = y; } rollMass(w, dt, cup); },
  };
  const w = createWorld(level), input = createInput(window), look: Look[] = areas.map((a) => structuredClone(a.look)), roots = areas.map(() => new Group()), lives: Live[] = []; stage.scene.add(...roots); if (!Q.has('nomass')) addMass(w, first.id, first.start.u + 1.6, first.start.y);
  for (let i = 0; i < areas.length; i++) { const t0 = performance.now(), env = stage.enter(areas[i]); lives.push(await areas[i].build({ stage: stage as never, w, root: roots[i], env })); console.log(areas[i].id, 'built in', Math.round(performance.now() - t0), 'ms'); }
  const mass = massView(); stage.scene.add(mass.root); const views = [await createHeroView(stage as never, w), createFx(stage as never, w)]; stage.enter(first);
  const fit = () => stage.size(innerWidth, innerHeight, Number(Q.get('dpr')) || Math.min(devicePixelRatio || 1, 2)); fit(); addEventListener('resize', fit);
  let t = 0, acc = 0, then = performance.now(), events: Ev[] = [], here = first.id; const at = Q.get('at')?.split(',').map(Number), hold = Q.has('hold');
  const sim = (n: number, i: Input) => { for (let k = 0; k < n; k++) step(w, i); events.push(...w.events); w.events = []; };
  const show = (dt: number, snap = false) => {
    const k = Math.max(0, areas.findIndex((a) => a.id === w.hero.shell)), a = areas[k]; if (here !== a.id) { here = a.id; stage.enter(a); snap = true; } roots.forEach((r, i) => { r.visible = i === k; });
    stage.follow(w, dt, snap); lives[k].live?.(w, look[k]); stage.light(look[k]); const f: Frame = { t, dt, beat: Math.floor(t * 12 + 1e-6), cam: stage.cam, events }; input.feel(events); mass.update(w, f.beat); for (const v of views) v.update(w, f); lives[k].update?.(w, f); events = [];
  };
  const draw = () => stage.renderer.render(stage.scene, stage.camera);
  if (hold) { const p = first.painting; stage.hold([p.pos, p.to, p.fov]); }
  if (at || hold) { Object.assign(w.hero, { u: at?.[0] ?? 0, y: (at?.[1] ?? 0) + 0.05, vx: 0, vy: 0, on: null, mode: 'air' }); if (massOf(w) && !at) { const m = massOf(w); if (first.id === 'canyon') m.x = -9; else { m.x = first.id === 'cave' ? 1.62 : 1.02; m.y = 0.05; } } }
  /** Film frames: s seconds with these keys held. */
  const run = (s: number, i: Partial<Input> = {}) => { const n = Math.max(1, Math.round(s * 24)); for (let k = 0; k < n; k++) { sim(Math.round(s / n / DT), { ...noInput(), ...i }); t += s / n; show(s / n); } };
  const g = ((window as any).__g = { w, stage, areas, look, lives, roots, run, draw, ready: false }); show(0, true);
  if (still) { stage.quality(2); if (hold && first.painting.act === 'run') { const m = massOf(w), mx = m?.x, to = w.hero.u; w.hero.u -= Number(Q.get('pose')) || 3.35; if (m) m.x = 99; run(0.5); for (let i = 0; i < 40 && w.hero.u < to; i++) run(1 / 24, { x: 1 }); w.hero.u = to; if (m) { m.x = mx!; m.y = 0.05; m.vx = m.vy = 0; } show(0, true); } else if (hold) { w.hero.act = first.painting.act; run(1.4); } else run(0.4); g.ready = true; return; }
  draw(); const meter = Q.has('fps') ? document.body.appendChild(Object.assign(document.createElement('pre'), { style: 'position:fixed;left:8px;top:4px;margin:0;color:#fff;font:12px monospace' })) : null; let ms = 16;
  const loop = (now: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - then) / 1000); then = now; t += dt; acc += dt; const n = Math.floor(acc / DT); acc -= n * DT; if (n) sim(n, input.read()); show(dt); draw(); ms += (dt * 1000 - ms) * 0.05; if (meter) meter.textContent = `${(1000 / ms).toFixed(0)} fps  ${stage.cost.triangles} tris  ${stage.cost.calls} calls`; }; requestAnimationFrame(loop); g.ready = true;
}
boot().then(() => document.getElementById('wait')?.remove()).catch((e) => { console.error(e); const m = document.getElementById('wait'); if (m) m.textContent = 'This needs a browser with WebGL 2.'; (window as any).__g = { error: String(e?.stack ?? e) }; });
