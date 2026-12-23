/**
 * Boot and the loop.
 * ?still          stand still, driven from outside through window.__g (tools/pot/shot.mjs)
 * &u= &y= &shell= &size= &face=   put him somewhere    &wait= seconds of sim first    &view= units top to bottom    &t= clock
 * &level=gym|cast try-out levels
 * ?bot            the bot plays      ?go  no lamp to switch on first      ?fps  shows how fast it runs
 */
import { createWorld, step, DT } from '../rules';
import { noInput, type Input } from '../core/input';
import type { Ev, World } from '../core/world';
import type { Frame } from '../core/frame';
import { pot } from './level/pot';
import { gym } from './level/gym';
import { castGym } from './cast/gym';
import { createBot } from './level/bot';
import { keep, restore, saved } from './level/keep';
import { createInput } from '../input';
import { createStage } from './view/stage';
import { createPotView } from './view/pot';
import { createStudio } from './view/studio';
import { createHeroView } from '../hero/view';
import { createFx } from '../render/effects';
import { createCast } from './view/cast';
import { createFriezes } from './view/frieze';
import { createAudio } from './audio';
import { createMirror } from '../render/mirror';
import { createTitle } from './view/title';
import { createUi } from './ui';

const Q = new URLSearchParams(location.search),
  num = (k: string, d: number) => (Q.has(k) ? Number(Q.get(k)) : d);
async function boot() {
  const canvas = document.getElementById('c') as HTMLCanvasElement,
    stage = await createStage(canvas),
    w = createWorld({ pot, gym, cast: castGym }[Q.get('level') ?? 'pot'] ?? pot),
    real = !Q.has('still') && !Q.has('bot') && !Q.has('level'),
    last = real ? saved.get() : null,
    input = Q.has('bot') ? createBot(w, { greet: Q.has('greet') }) : createInput(window),
    audio = createAudio(w),
    ui = createUi(w, {
      sound: (on) => {
        audio.muted = !on;
      },
      quiet: Q.has('still') || Q.has('bot') || Q.has('go'),
      again: !!last,
      forget: () => saved.forget(),
    });
  if (last) restore(w, last);
  const views: { update(w: World, f: Frame): void }[] = [
    createStudio(stage),
    createPotView(stage, w),
    createFriezes(stage, w),
    await createCast(stage, w),
    await createHeroView(stage, w),
    createFx(stage, w),
    createMirror(stage),
    createTitle(stage),
    audio,
    ui,
  ];
  const fit = () => stage.size(innerWidth, innerHeight, num('dpr', Math.min(devicePixelRatio || 1, 2)));
  fit();
  addEventListener('resize', fit);
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock());
  let t = num('t', 0),
    acc = 0,
    then = performance.now(),
    events: Ev[] = [];
  const sim = (n: number, i: Input | (() => Input)) => {
    for (let k = 0; k < n; k++) step(w, typeof i === 'function' ? i() : i);
    events.push(...w.events);
    if (real)
      for (const e of w.events)
        if (e.type === 'cue' && e.id === 'end') saved.forget();
        else if ((e.type === 'friend' || e.type === 'print' || e.type === 'check') && !w.flags.end) saved.put(keep(w));
    w.events = [];
  };
  const draw = (dt: number, snap = false) => {
    (input as { feel?(e: Ev[]): void }).feel?.(events);
    stage.follow(w, dt, snap);
    const f: Frame = { t, dt, beat: Math.floor(t * 12 + 1e-6), cam: stage.cam, events };
    for (const v of views) v.update(w, f);
    events = [];
    stage.renderer.render(stage.scene, stage.camera);
  };
  const set = (o: Partial<World['hero']>) => {
    Object.assign(w.hero, { on: null, vx: 0, vy: 0, mode: 'air' }, o);
    w.hero.r = 0;
    for (let k = 0; k < 40; k++) step(w, noInput());
    draw(0, true);
  };
  const o: Partial<World['hero']> = {};
  for (const k of ['u', 'y', 'size'] as const) if (Q.has(k)) o[k] = num(k, 0);
  if (Q.has('shell')) o.shell = Q.get('shell')!;
  if (Q.has('face')) o.face = num('face', 1) as 1 | -1;
  sim(Math.round(num('wait', 0.5) / DT), noInput());
  if (Object.keys(o).length) set(o);
  // for tools: moves the clock on in film frames so that acting, crumbs and camera all really play. run(s, null): the bot or the player steers
  const run = (s: number, i: Partial<Input> | null = {}, blind = false) => {
    const n = Math.max(1, Math.round(s * 24));
    for (let k = 0; k < n; k++) {
      sim(Math.round(s / n / DT), i ? { ...noInput(), ...i } : () => input.read());
      t += s / n;
      stage.follow(w, s / n);
      const f: Frame = { t, dt: s / n, beat: Math.floor(t * 12 + 1e-6), cam: stage.cam, events };
      for (const v of views) v.update(w, f);
      (window as any).__log?.push(...events);
      events = [];
    }
    if (!blind) draw(0);
  };
  const g = ((window as any).__g = {
    w,
    stage,
    audio,
    views,
    set,
    run,
    draw,
    sim: (s: number) => sim(Math.round(s / DT), () => input.read()),
    ready: false,
    warm: 0,
  });
  draw(0, true);
  if (!Q.has('still') || Q.has('warm')) {
    const t0 = performance.now();
    stage.warm();
    g.warm = Math.round(performance.now() - t0);
  }
  if (Q.has('still')) {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    g.ready = true;
    return;
  }
  const meter = Q.has('fps')
    ? document.body.appendChild(
        Object.assign(document.createElement('pre'), {
          style: 'position:fixed;left:8px;top:4px;margin:0;color:#fff;font:12px monospace',
        }),
      )
    : null;
  let ms = 16;
  // the key that switched the lamp on is not a jump; and a scene is skipped by holding any button for a moment, never by a stray press
  let fresh = true,
    held = 0;
  const steer = (dt: number): Input => {
    const i = input.read(),
      any = i.jump || i.squash || i.throw || i.call;
    if (fresh) {
      if (any) return noInput();
      fresh = false;
    }
    held = !any ? 0 : w.hero.mode === 'held' && !w.flags.end ? held + dt : Math.min(0, held);
    if (!any || held <= 0) ui.skipping(0);
    else if (held < 0.9) ui.skipping(held / 0.9);
    else {
      w.flags.skip = 1;
      held = -99;
      ui.skipping(0);
    }
    return i;
  };
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.1, (now - then) / 1000));
    then = now;
    ms += (dt * 1000 - ms) * 0.05;
    if (meter)
      meter.textContent = `${(1000 / ms).toFixed(0)} fps  ${stage.renderer.info.render.triangles} tris  ${stage.renderer.info.render.drawCalls} calls`;
    if (!ui.started) {
      t += dt;
      return draw(dt);
    }
    if (ui.paused) return draw(0); // before the lamp goes on he sleeps, but the night goes on
    t += dt;
    acc += dt;
    const n = Math.floor(acc / DT);
    acc -= n * DT;
    if (n) sim(n, steer(n * DT));
    draw(dt);
  };
  requestAnimationFrame(loop);
  g.ready = true;
}
boot()
  .then(() => document.getElementById('wait')?.remove())
  .catch((e) => {
    console.error(e);
    const m = document.getElementById('wait');
    if (m) m.textContent = 'This needs a browser with WebGL 2.';
    (window as any).__g = { error: String(e?.stack ?? e) };
  });
