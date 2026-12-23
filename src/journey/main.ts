/** The journey's page: load, build, and then the loop. What the page's address can ask for is in options.ts. */
import { createInput } from '../input';
import { createGame, type Watcher } from './game';
import { createStage, type JourneyStage } from './stage';
import { forgetPixels, loadStack } from './materials/textures';
import { LOAD } from './places';
import { options } from './options';
import { createSound } from './sound';
import { filmed, putHim, strikePose } from './still';

const $ = (id: string) => document.getElementById(id);

function fitToWindow(stage: JourneyStage) {
  const fit = () => stage.size(innerWidth, innerHeight, options.dpr ?? Math.min(devicePixelRatio || 1, 2));
  fit();
  addEventListener('resize', fit);
}
/** Sound may only begin once somebody has touched something. */
function soundFor(target: Window): Watcher {
  const sound = createSound();
  for (const e of ['pointerdown', 'keydown']) target.addEventListener(e, () => sound.unlock());
  return (w, f) => sound.update(w, f);
}
/** ?fps */
function createMeter(stage: JourneyStage) {
  const box = document.body.appendChild(document.createElement('pre'));
  box.style.cssText = 'position:fixed;left:8px;top:4px;margin:0;color:#fff;font:12px monospace';
  let ms = 16;
  return (dt: number) => {
    ms += (dt * 1000 - ms) * 0.05;
    box.textContent = `${(1000 / ms).toFixed(0)} fps  ${stage.cost.triangles} tris  ${stage.cost.calls} calls`;
  };
}
/** The keys, under the picture, until he has used them for a moment. */
function showKeys() {
  const how = $('how');
  if (!how) return;
  if (matchMedia('(pointer: coarse)').matches) return how.remove();
  how.hidden = false;
  addEventListener('keydown', () => setTimeout(() => (how.style.opacity = '0'), 2500), { once: true });
}

async function boot() {
  const { still, hold, at } = options,
    [stage, places] = await Promise.all([
      createStage($('c') as HTMLCanvasElement),
      Promise.all(options.places.map((id) => LOAD[id]())),
      loadStack(options.textures ?? (still ? 1024 : undefined)),
    ]),
    input = createInput(window),
    watchers: Watcher[] = [(_, f) => input.feel(f.events)];
  if (!still) watchers.push(soundFor(window));
  fitToWindow(stage);
  const game = await createGame(stage, places, watchers),
    { w } = game;
  if (options.size) w.hero.size = options.size;
  if (hold) stage.hold([places[0].painting.pos, places[0].painting.to, places[0].painting.fov]);
  if (hold || at) putHim(game);
  const tools = { w, stage, places, game, run: filmed(game), draw: stage.draw, ready: false };
  (window as any).__g = tools;
  game.show(0, true);
  if (still) {
    stage.quality(0);
    strikePose(game);
  } else {
    game.warm();
    forgetPixels();
    game.show(0, true);
    stage.fresh();
    stage.draw();
    const meter = options.fps ? createMeter(stage) : null;
    let then = performance.now();
    requestAnimationFrame(function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.1, (now - then) / 1000)); // the first time stamp can be older than ours
      then = now;
      game.advance(dt, input.read);
      game.show(dt);
      stage.draw();
      meter?.(dt);
    });
    showKeys();
  }
  tools.ready = true;
}
boot()
  .then(() => $('wait')?.remove())
  .catch((e) => {
    console.error(e);
    const wait = $('wait');
    if (wait) wait.textContent = 'This needs a browser with WebGL 2.';
    (window as any).__g = { error: String(e?.stack ?? e) };
  });
