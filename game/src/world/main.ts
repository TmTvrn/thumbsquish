/**
 * src/world/main.ts: the first level, six places (journey.ts, ORDER). (Director's.)
 * ?area=canyon|rope|feet|cave|climb|shore  start there, and load only that      ?still  stand still, driven through window.__g (tools/look.mjs)
 * ?hold  the painting's camera and pose      ?at=x,y  put him there      ?size=n  how many pinches he has with him (1..13)      ?fps
 * ?tex=512  painted pictures of this size (else by the screen)
 */
import { Group } from 'three/webgpu';
import { createWorld, step, DT } from '../sim';
import { noInput, type Ev, type Frame, type Input, type World } from '../types';
import { createInput } from '../input';
import { createHeroView } from '../view/hero';
import { createFx } from '../view/fx';
import type { Area, Live, Look } from './area';
import { createWorldStage } from './stage';
import { forgetPixels, loadStack } from './tex';
import { journey, ORDER } from './journey';
import { createSound } from './sound';

const Q = new URLSearchParams(location.search),
  only = Q.get('area'),
  still = Q.has('still'),
  LOAD: Record<string, () => Promise<{ area: Area }>> = {
    canyon: () => import('./canyon'),
    cave: () => import('./cave'),
    shore: () => import('./shore'),
    rope: () => import('./grey').then((m) => ({ area: m.ropeArea })),
    feet: () => import('./grey').then((m) => ({ area: m.feetArea })),
    climb: () => import('./grey').then((m) => ({ area: m.climbArea })),
  };
async function boot() {
  const canvas = document.getElementById('c') as HTMLCanvasElement,
    [stage] = await Promise.all([
      createWorldStage(canvas),
      loadStack(Number(Q.get('tex')) || (still ? 1024 : undefined)),
    ]),
    areas = (await Promise.all((only ? only.split(',') : ORDER).map((n) => LOAD[n]()))).map((m) => m.area),
    first = areas[0];
  const level = journey(areas);
  const w = createWorld(level),
    input = createInput(window),
    look: Look[] = areas.map((a) => structuredClone(a.look)),
    roots = areas.map(() => new Group()),
    lives: Live[] = [];
  stage.scene.add(...roots);
  if (Q.get('size')) w.hero.size = Number(Q.get('size'));
  for (let i = 0; i < areas.length; i++) {
    const t0 = performance.now(),
      env = stage.enter(areas[i]);
    lives.push(await areas[i].build({ stage: stage as never, w, root: roots[i], env }));
    console.log(areas[i].id, 'built in', Math.round(performance.now() - t0), 'ms');
  }
  const views = [await createHeroView(stage as never, w), createFx(stage as never, w)];
  stage.enter(first);
  const fit = () => stage.size(innerWidth, innerHeight, Number(Q.get('dpr')) || Math.min(devicePixelRatio || 1, 2));
  fit();
  addEventListener('resize', fit);
  const sound = still ? null : createSound();
  if (sound) for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.unlock());
  let t = 0,
    acc = 0,
    then = performance.now(),
    events: Ev[] = [],
    here = first.id;
  const at = Q.get('at')?.split(',').map(Number),
    hold = Q.has('hold');
  const sim = (n: number, i: Input) => {
    for (let k = 0; k < n; k++) step(w, i);
    events.push(...w.events);
    w.events = [];
  };
  const show = (dt: number, snap = false) => {
    const k = Math.max(
        0,
        areas.findIndex((a) => a.id === w.hero.shell),
      ),
      a = areas[k];
    if (here !== a.id) {
      here = a.id;
      stage.enter(a);
      snap = true;
    }
    roots.forEach((r, i) => {
      r.visible = i === k;
    });
    stage.follow(w, dt, snap);
    lives[k].live?.(w, look[k]);
    stage.light(look[k]);
    const f: Frame = { t, dt, beat: Math.floor(t * 12 + 1e-6), cam: stage.cam, events };
    input.feel(events);
    for (const v of views) v.update(w, f);
    sound?.update(w, f);
    lives[k].update?.(w, f);
    events = [];
  };
  const draw = () => stage.renderer.render(stage.scene, stage.camera);
  /** Tells the renderer that a new picture begins, which it otherwise only learns from the screen: without this he is missing from the first one. */
  const fresh = () => (stage.renderer as any)._nodes?.nodeFrame?.update();
  /** Every place drawn once behind the loading cover, with nothing left out: all shaders are made now, and not at a door. */
  const warm = () => {
    const was: [any, boolean][] = [];
    stage.scene.traverse((o: any) => {
      was.push([o, o.frustumCulled]);
      o.frustumCulled = false;
    });
    for (let i = areas.length - 1; i >= 0; i--) {
      stage.enter(areas[i]);
      stage.light(look[i]);
      roots.forEach((r, k) => {
        r.visible = i === k;
      });
      fresh();
      draw();
    }
    for (const [o, c] of was) o.frustumCulled = c;
    stage.enter(first);
  };
  if (hold) {
    const p = first.painting;
    stage.hold([p.pos, p.to, p.fov]);
  }
  if (at || hold) {
    Object.assign(w.hero, {
      u: at?.[0] ?? first.painting.at?.[0] ?? 0,
      y: (at?.[1] ?? first.painting.at?.[1] ?? 0) + 0.05,
      vx: 0,
      vy: 0,
      on: null,
      mode: 'air',
    });
    if (!at && first.painting.pose) first.painting.pose(w);
  }
  /** Film frames: s seconds with these keys held. */
  const run = (s: number, i: Partial<Input> = {}) => {
    const n = Math.max(1, Math.round(s * 24));
    for (let k = 0; k < n; k++) {
      sim(Math.round(s / n / DT), { ...noInput(), ...i });
      t += s / n;
      show(s / n);
    }
  };
  const g = ((window as any).__g = { w, stage, areas, look, lives, roots, run, draw, ready: false });
  show(0, true);
  if (still) {
    stage.quality(2);
    if (hold && first.painting.act === 'run') {
      const to = w.hero.u;
      w.hero.u -= Number(Q.get('pose')) || 3.35;
      run(0.5);
      for (let i = 0; i < 40 && w.hero.u < to; i++) run(1 / 24, { x: 1 });
      w.hero.u = to;
      show(0, true);
    } else if (hold) {
      w.hero.act = first.painting.act;
      run(1.4);
    } else run(0.4);
    g.ready = true;
    return;
  }
  {
    const t0 = performance.now();
    warm();
    forgetPixels();
    show(0, true);
    fresh();
    draw();
    console.log('warmed up in', Math.round(performance.now() - t0), 'ms');
    then = performance.now();
  }
  const meter = Q.has('fps')
    ? document.body.appendChild(
        Object.assign(document.createElement('pre'), {
          style: 'position:fixed;left:8px;top:4px;margin:0;color:#fff;font:12px monospace',
        }),
      )
    : null;
  let ms = 16;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.1, (now - then) / 1000));
    /* (the first time stamp can be older than ours) */ then = now;
    t += dt;
    acc += dt;
    const n = Math.floor(acc / DT);
    acc -= n * DT;
    if (n) sim(n, input.read());
    show(dt);
    draw();
    ms += (dt * 1000 - ms) * 0.05;
    if (meter)
      meter.textContent = `${(1000 / ms).toFixed(0)} fps  ${stage.cost.triangles} tris  ${stage.cost.calls} calls`;
  };
  requestAnimationFrame(loop);
  g.ready = true;
}
boot()
  .then(() => {
    document.getElementById('wait')?.remove();
    const how = document.getElementById('how');
    if (!how || still) return;
    how.hidden = false;
    if (matchMedia('(pointer: coarse)').matches) how.remove();
    addEventListener(
      'keydown',
      () =>
        setTimeout(() => {
          how.style.opacity = '0';
        }, 2500),
      { once: true },
    );
  })
  .catch((e) => {
    console.error(e);
    const m = document.getElementById('wait');
    if (m) m.textContent = 'This needs a browser with WebGL 2.';
    (window as any).__g = { error: String(e?.stack ?? e) };
  });
