/** The journey while it runs: the world and its rules on one side, everything that draws or sounds it on the other. */
import { Group } from 'three/webgpu';
import { createWorld, step, DT } from '../rules';
import type { Input } from '../core/input';
import type { Frame } from '../core/frame';
import type { Ev, World } from '../core/world';
import { resume, type Save } from './save';
import { createHeroView } from '../hero/view';
import { createFx } from '../hero/effects';
import { journey } from './level';
import { beginOpening } from './level/opening';
import { createDirt } from './dirt';
import { createHollows } from './life/hollows';
import { createTitle } from './title';
import type { Look, Place, PlaceView } from './places/place';
import { createSlices } from './slices';
import { settings } from '../core/settings';
import type { JourneyStage } from './stage';

/** Whoever wants to know about every picture: the sound, the gamepad's motor. */
export type Watcher = (w: World, f: Frame) => void;
/** A place as it is drawn: empty until it has been built. */
interface Scenery {
  place: Place;
  root: Group;
  /** its light, which the view may change */ look: Look;
  view: PlaceView | null;
  /** it could not be built, twice over */ failed?: boolean;
}
/** The gentle way: what was stamped or bitten off him lets go by itself after a moment, and can be called like any other. (Not what is still in a mouth, which is kept far below.) */
const giveUp = (w: World) => {
  for (const l of w.chunks) if (l.state === 'taken' && l.y > -20 && w.t - l.t > 3) l.state = 'stuck';
};
const empty = (place: Place): Scenery => ({ place, root: new Group(), look: structuredClone(place.look), view: null });

export async function createGame(
  stage: JourneyStage,
  places: Place[],
  watchers: Watcher[] = [],
  save?: Save,
  goesOn = false,
) {
  const w = createWorld(journey(places, goesOn)),
    scenery = places.map(empty),
    slices = createSlices(),
    /** not only some places, asked for by name */ isWhole = !!save;
  if (save) {
    resume(w, places, save);
    w.prints.push(...(save.prints ?? []));
    for (const t of w.things) if (t.def.kind === 'print' && w.prints.includes(t.def.id)) t.on = 1;
  }
  if (save && !save.place && places[0].id === 'canyon') beginOpening(w);
  const of = (id: string) => scenery.find((s) => s.place.id === id);
  let here = of(w.hero.shell) ?? scenery[0],
    events: Ev[] = [],
    t = 0,
    acc = 0,
    waiting = false;

  /** Only this place is there. */
  function only(s: Scenery) {
    for (const o of scenery) o.root.visible = o === s;
    stage.enter(s.place);
  }
  /** Lets go of the place he is in for a moment, to do something with another. */
  function meanwhileIn<T>(s: Scenery, job: () => T): T {
    only(s);
    try {
      stage.light(s.look);
      return job();
    } finally {
      only(here);
      stage.light(here.look);
    }
  }
  async function build(s: Scenery) {
    const view = await s.place.build({ stage, w, root: s.root, rest: slices.rest });
    stage.scene.add(s.root);
    s.root.visible = s === here;
    await slices.rest();
    await meanwhileIn(s, stage.compile);
    meanwhileIn(s, () => {
      stage.fresh();
      stage.draw(); // its shadows, and everything over to the card
    });
    s.view = view;
    performance.mark(`${s.place.id} ready`);
  }
  /** A place that fails is tried once more, from nothing. */
  async function attempt(s: Scenery) {
    for (let k = 0; k < 2; k++)
      try {
        return await build(s);
      } catch (e) {
        console.error(e);
        stage.scene.remove(s.root);
        s.root = new Group();
        s.look = structuredClone(s.place.look);
        if (k) {
          s.failed = true;
          throw e;
        }
      }
  }
  const actors = [await createHeroView(stage, w), createFx(stage, w), createDirt(w), createHollows(stage, w)];
  if (isWhole && places[0].id === 'canyon') actors.push(createTitle(stage));
  await attempt(here);

  return {
    w,
    places,
    /** The places he has not come to yet, one after the other, while he plays. */
    async buildRest() {
      stage.busy = true;
      slices.hurry = false;
      const left = (s?: Scenery) => !!s && !s.view && !s.failed;
      for (;;) {
        const wanted = of(w.hero.shell), // the one he stands at the door of comes first
          s = left(wanted) ? wanted : scenery.find(left);
        if (!s) break;
        slices.hurry = waiting;
        await attempt(s).catch(() => {}); // the others are still built
      }
      stage.busy = false;
    },
    /** He is through a door with nothing behind it yet ('slow'), or for good ('failed'). */
    get held(): 'slow' | 'failed' | null {
      return !waiting ? null : of(w.hero.shell)?.failed ? 'failed' : 'slow';
    },
    /** Lets this much time pass, in steps of the rules' own size. */
    advance(dt: number, input: () => Input) {
      if (waiting) return;
      acc += dt;
      const n = Math.floor(acc / DT + 1e-6);
      acc -= n * DT;
      if (!n) return;
      const i = input();
      for (let k = 0; k < n; k++) step(w, i);
      if (settings.gentle) giveUp(w);
      events.push(...w.events);
      w.events = [];
    },
    /** Everything seen goes to where it is dt later. snap: the camera is there at once. */
    show(dt: number, snap = false) {
      if (here.place.id !== w.hero.shell) {
        const next = of(w.hero.shell);
        waiting = !!next && !next.view;
        if (waiting) slices.hurry = true; // he is through the door already: the picture stands still until there is something behind it
        if (waiting || !next) return;
        slices.hurry = false;
        only((here = next));
        snap = true;
      }
      t += dt;
      stage.follow(w, dt, snap);
      here.view!.relight?.(w, here.look);
      stage.light(here.look);
      const f: Frame = { t, dt, beat: Math.floor(t * 12 + 1e-6), cam: stage.cam, events };
      for (const a of actors) a.update(w, f);
      for (const watch of watchers) watch(w, f);
      here.view!.update?.(w, f);
      events = [];
    },
  };
}
export type Game = Awaited<ReturnType<typeof createGame>>;
