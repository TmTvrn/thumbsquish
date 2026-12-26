/** The journey's page: load, build, and then the loop. What the page's address can ask for is in options.ts. */
import { createInput } from '../input';
import type { Input } from '../core/input';
import { settings } from '../core/settings';
import { language, say } from './words';
import { comeBack } from '../rules/hero/trouble';
import { mindOf } from '../rules/mind';
import { createGame, type Game, type Watcher } from './game';
import { LEVELS, levelOf, nextAfter } from './level';
import { cards, news, timed } from './progress';
import { homeOf } from './level/cup';
import { createMenu } from './menu';
import { stampedOff, readSave, storage, writeSave, type Save } from './save';
import { createRace } from './race';
import { createGhost } from './ghost';
import { createStage, type JourneyStage } from './stage';
import { forgetPixels, loadStack } from './materials/textures';
import { LOAD } from './places';
import { options } from './options';
import { fall, rise } from './curtain';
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
/** The loop as a player gets it: it can be paused, it keeps his place, and it says so when something is wrong. */
function play(stage: JourneyStage, game: Game, input: ReturnType<typeof createInput>, sound: Sound) {
  const { w } = game,
    meter = options.fps ? createMeter(stage) : null,
    race = options.save ? createRace(storage()) : null,
    ghost = race && createGhost(stage, race),
    keep = (more: Partial<Save>) => options.save && writeSave(more);
  let then = performance.now(),
    place = w.hero.shell,
    stamped = stampedOff(w),
    backHeld = true,
    ended = false,
    begun = false,
    lost = false,
    gone = false,
    built = false,
    redraw = false,
    latched = false,
    pressed = false,
    jumped = false,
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
    levels: () => cards(readSave(), place, race?.times() ?? {}),
    choose(id) {
      // the very first place from its very beginning, with the title
      keep({ place: id === LEVELS[0].places[0] ? null : id, stamped: 0 });
      location.reload();
    },
    changed: () => keep({ settings }),
    ask: () => pause(),
  });
  function pause() {
    if (menu.kind || lost) return;
    sound.pause(true);
    redraw = backHeld = true;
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
    if (settings.latch) {
      // one press down, one press up; and whatever jumps lets go of itself
      if (i.squash && !pressed) latched = !latched;
      pressed = i.squash;
      if (jumped && !i.jump) latched = false;
      jumped = latched && i.jump;
      i.squash = latched;
      if (latched && !i.y) i.y = -1;
    }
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
      const isBack = input.back(),
        goesBack = isBack && !backHeld;
      backHeld = isBack;
      if (input.menu() && menu.kind === 'pause') goOn();
      else if (goesBack && menu.kind === 'pause') menu.back();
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
    const pass = dt * settings.speed;
    game.advance(pass, read);
    race?.watch(w);
    ghost?.update(w, { beat: Math.floor(w.t * 12) }, settings.race);
    game.show(pass);
    stage.draw();
    meter?.(dt);
    if (w.hero.shell !== place && !w.flags.again && !w.flags.gone) {
      place = w.hero.shell;
      stamped = stampedOff(w);
      keep({ place, stamped, settings });
    } else if (stampedOff(w) !== stamped) keep({ stamped: (stamped = stampedOff(w)) });
    if (options.save) news(w, place, keep);
    if (homeOf(w) < 1) ended = false;
    else if (!ended) {
      ended = true;
      const level = levelOf(place).id,
        done = readSave().done ?? {};
      done[level] = Math.max(done[level] ?? 0, w.flags.brought ?? 1);
      // the next visit begins with the next level, or with the first one again
      keep({ place: nextAfter(level)?.places[0] ?? null, stamped: 0, done, ...timed(w, level) });
    }
    if (w.flags.gone && !gone) {
      gone = true;
      sound.pause(true);
      fall(() => location.reload()); // a level is a page's whole life: nothing of the last one stays in memory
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
    saved = readSave(),
    level = levelOf(saved.place);
  Object.assign(settings, saved.settings);
  if (saved.settings.shake === undefined && matchMedia('(prefers-reduced-motion: reduce)').matches) settings.shake = 0;
  document.documentElement.lang = language();
  for (const [id, words] of [
    ['wait', 'One moment…'],
    ['busy', 'Building the next place'],
  ]) {
    const e = $(id);
    if (id === 'busy') e?.setAttribute('aria-label', say(words));
    else if (e) e.textContent = say(words);
  }
  const [stage, places] = await Promise.all([
      createStage($('c') as HTMLCanvasElement),
      Promise.all((options.places ?? level.places).map((id) => LOAD[id]())),
      loadStack(
        options.textures ?? (still ? 1024 : undefined),
        options.places ? levelOf(options.places[0]).id : level.id,
      ),
    ]),
    input = createInput(window),
    watchers: Watcher[] = [(w, f) => input.feel(f.events, w.hero)],
    sound = still ? null : soundFor(window);
  if (sound) watchers.push((w, f) => sound.update(w, f));
  fitToWindow(stage);
  const game = await createGame(
      stage,
      places,
      watchers,
      options.save ? saved : undefined,
      options.save, // (after the last level the page begins again, with the title)
    ),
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
    wait.textContent = say('This needs a browser with WebGL 2.');
    return;
  }
  wait.remove();
  const nothing = () => {},
    menu = createMenu({
      device: () => 'keys',
      resume: nothing,
      checkpoint: nothing,
      levels: () => [],
      choose: nothing,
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
  .then(() => {
    $('wait')?.remove();
    rise();
  })
  .catch(failed);
