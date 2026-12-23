/** The journey's page: load, build, and then the loop. What the page's address can ask for is in options.ts. */
import { createInput, type Device } from '../input';
import type { Input } from '../core/input';
import { settings } from '../core/settings';
import { comeBack } from '../rules/hero/trouble';
import { mindOf } from '../rules/mind';
import { createGame, type Game, type Watcher } from './game';
import { homeOf } from './level/cup';
import { createMenu } from './menu';
import { stampedOff, readSave, writeSave, type Save } from './save';
import { createStage, type JourneyStage } from './stage';
import { forgetPixels, loadStack } from './materials/textures';
import { LOAD } from './places';
import { options } from './options';
import { createSound } from './sound';
type Sound = ReturnType<typeof createSound>;
import { filmed, putHim, strikePose } from './still';

const $ = (id: string) => document.getElementById(id);

function fitToWindow(stage: JourneyStage) {
  const fit = () => stage.size(innerWidth, innerHeight, options.dpr ?? Math.min(devicePixelRatio || 1, 2));
  fit();
  addEventListener('resize', fit);
}
/** Sound may only begin once somebody has touched something. */
function soundFor(target: Window) {
  const sound = createSound();
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) target.addEventListener(e, () => sound.unlock());
  return sound;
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
const HOW: Record<Device, string> = {
  keys: 'Arrows: walk. X: jump. Down: press flat. C: throw clay, hold it to throw far. Z: call it back.',
  pad: 'Stick: walk. A: jump. Down: press flat. X: throw clay, hold it to throw far. Y: call it back.',
  touch:
    'Left thumb: walk, pull down to press flat. Right thumb: jump. Small lumps: throw clay (hold: far), call it back.',
};
/** The first words over the picture, until he has walked, jumped and thrown: the way out of the canyon needs all three. */
function firstWords(input: ReturnType<typeof createInput>): Watcher {
  const how = $('how')!;
  let shown: Device | null = null,
    walked = false,
    jumped = false,
    thrown = false;
  how.hidden = false;
  return (w, f) => {
    if (walked && jumped && thrown) return;
    if (shown !== input.last) {
      shown = input.last;
      how.textContent = HOW[shown];
      how.classList.toggle('top', shown === 'touch'); // below are the thumbs
    }
    walked ||= w.hero.mode === 'ground' && Math.abs(w.hero.vx) > 0.5;
    jumped ||= f.events.some((e) => e.type === 'jump' || e.type === 'spring');
    thrown ||= f.events.some((e) => e.type === 'throw');
    if (walked && jumped && thrown) how.style.opacity = '0';
  };
}

/** The loop as a player gets it: it can be paused, it keeps his place, and it says so when something is wrong. */
function play(stage: JourneyStage, game: Game, input: ReturnType<typeof createInput>, sound: Sound) {
  const { w } = game,
    meter = options.fps ? createMeter(stage) : null,
    keep = (more: Partial<Save>) => options.save && writeSave(more);
  let then = performance.now(),
    place = w.hero.shell,
    ended = false,
    begun = false,
    lost = false,
    built = false,
    redraw = false,
    /** what was held when the pause ended: not passed on until it has been let go */ stuck: (keyof Input)[] | null =
      [];

  const menu = createMenu({
    device: () => input.last,
    resume: () => goOn(),
    checkpoint() {
      const h = w.hero;
      h.act = null;
      h.wind = 0;
      comeBack(w, mindOf(w));
      goOn();
    },
    startOver() {
      keep({ place: null, stamped: 0 });
      location.reload();
    },
    changed: () => keep({ settings }),
    ask: () => pause(),
  });
  function pause() {
    if (menu.kind || lost) return;
    sound.pause(true);
    redraw = true;
    menu.pause();
  }
  function goOn() {
    menu.close();
    input.menu(); // the press that closed it must not open it again
    stuck = null;
    mindOf(w).throwDone = true; // a throw that was being wound up is dropped, not let fly
    sound.pause(false);
  }
  const read = (): Input => {
    const i = input.read(),
      down = (Object.keys(i) as (keyof Input)[]).filter((k) => i[k]);
    stuck = stuck ? stuck.filter((k) => down.includes(k)) : down;
    for (const k of stuck) (i as unknown as Record<string, unknown>)[k] = k === 'x' || k === 'y' ? 0 : false;
    if (down.length) {
      begun = true;
      if (input.last === 'pad') sound.unlock();
    }
    return i;
  };

  addEventListener('blur', () => begun && pause());
  document.addEventListener('visibilitychange', () => document.hidden && begun && pause());
  addEventListener('resize', () => (redraw = true));
  const canvas = stage.renderer.domElement;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // or it never comes back
    lost = true;
    sound.pause(true);
    menu.notice('The picture was lost. It may come back by itself.', [['Reload', () => location.reload()]]);
  });
  canvas.addEventListener('webglcontextrestored', reloadOnce);

  game.buildRest().then(
    () => {
      built = true;
      forgetPixels();
    },
    (e) => console.error(e),
  );
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.1, (now - then) / 1000)); // the first time stamp can be older than ours
    then = now;
    if (lost) {
      input.menu();
      return menu.pad(input.read());
    }
    if (menu.kind) {
      const i = input.read();
      if (input.last === 'pad' && i.jump) sound.unlock();
      if (input.menu() && menu.kind === 'pause') goOn();
      else menu.pad(i);
      // building draws other places on this canvas, so ours has to be painted over them again
      if (menu.kind && (redraw || !built)) {
        redraw = false;
        game.show(0);
        stage.draw();
      }
      return;
    }
    if (input.menu()) return pause();
    game.advance(dt, read);
    game.show(dt);
    stage.draw();
    meter?.(dt);
    if (w.hero.shell !== place) {
      place = w.hero.shell;
      keep({ place, stamped: stampedOff(w), settings });
    }
    if (homeOf(w) < 1) ended = false;
    else if (!ended) {
      ended = true;
      keep({ place: null, stamped: 0 }); // the next visit begins in the canyon again
    }
    const held = game.held;
    $('busy')!.hidden = held !== 'slow';
    if (held === 'slow') input.read(); // the pad is still looked at
    if (held === 'failed')
      menu.notice('The next place could not be built. Reload, and you start right at its door.', [
        ['Reload', () => location.reload()],
      ]);
    menu.mark(input.last === 'touch');
  });
}
/** By itself at most once a minute, so that a machine that keeps losing the picture is not sent round and round. */
function reloadOnce() {
  try {
    const then = Number(sessionStorage.getItem('thumbsquish-reload'));
    if (Date.now() - then < 60000) return;
    sessionStorage.setItem('thumbsquish-reload', String(Date.now()));
  } catch {
    return; // no way to count: leave it to the button
  }
  location.reload();
}

async function boot() {
  const { still, hold, at } = options,
    saved = readSave();
  Object.assign(settings, saved.settings);
  if (saved.settings.shake === undefined && matchMedia('(prefers-reduced-motion: reduce)').matches) settings.shake = 0;
  const [stage, places] = await Promise.all([
      createStage($('c') as HTMLCanvasElement),
      Promise.all(options.places.map((id) => LOAD[id]())),
      loadStack(options.textures ?? (still ? 1024 : undefined)),
    ]),
    input = createInput(window),
    watchers: Watcher[] = [(w, f) => input.feel(f.events, w.hero)],
    sound = still ? null : soundFor(window);
  if (sound) watchers.push((w, f) => sound.update(w, f));
  fitToWindow(stage);
  const game = await createGame(stage, places, watchers, options.save ? saved : undefined),
    { w } = game;
  if (options.size) w.hero.size = options.size;
  if (hold) stage.hold([places[0].painting.pos, places[0].painting.to, places[0].painting.fov]);
  if (hold || at) putHim(game);
  const tools = { w, stage, places, game, run: filmed(game), draw: stage.draw, ready: false };
  (window as any).__g = tools;
  game.show(0, true);
  if (still) {
    await game.buildRest();
    stage.quality(0);
    strikePose(game);
  } else {
    if (!options.save || w.hero.shell === 'canyon') watchers.push(firstWords(input));
    play(stage, game, input, sound!);
  }
  tools.ready = true;
}
/** It never got going. Only blame the browser when that is what it is. */
function failed(e: unknown) {
  console.error(e);
  (window as any).__g = { error: String((e as Error)?.stack ?? e) };
  const wait = $('wait');
  if (!wait) return;
  if (!document.createElement('canvas').getContext('webgl2')) {
    wait.textContent = 'This needs a browser with WebGL 2.';
    return;
  }
  wait.remove();
  const nothing = () => {},
    menu = createMenu({
      device: () => 'keys',
      resume: nothing,
      checkpoint: nothing,
      startOver: nothing,
      changed: nothing,
      ask: nothing,
    }),
    choices: [string, () => void][] = [['Reload', () => location.reload()]];
  if (options.save && readSave().place)
    choices.push([
      'Start from the canyon',
      () => {
        writeSave({ place: null, stamped: 0 });
        location.reload();
      },
    ]);
  menu.notice('Something went wrong while the game was being built.', choices);
}
boot()
  .then(() => $('wait')?.remove())
  .catch(failed);
