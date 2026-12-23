/** The journey while it runs: the world and its rules on one side, everything that draws or sounds it on the other. */
import { Group } from 'three/webgpu';
import { createWorld, step, DT } from '../rules';
import type { Input } from '../core/input';
import type { Frame } from '../core/frame';
import type { Ev, World } from '../core/world';
import { createHeroView } from '../hero/view';
import { createFx } from '../render/effects';
import { journey } from './level';
import type { Look, Place, PlaceView } from './places/place';
import { createSlices } from './slices';
import type { JourneyStage } from './stage';

/** Whoever wants to know about every picture: the sound, the gamepad's motor. */
export type Watcher = (w: World, f: Frame) => void;
/** A place as it is drawn: empty until it has been built. */
interface Scenery {
  place: Place;
  root: Group;
  /** its light, which the view may change */ look: Look;
  view: PlaceView | null;
}
const empty = (place: Place): Scenery => ({ place, root: new Group(), look: structuredClone(place.look), view: null });

export async function createGame(stage: JourneyStage, places: Place[], watchers: Watcher[] = []) {
  const w = createWorld(journey(places)),
    scenery = places.map(empty),
    slices = createSlices();
  let here = scenery[0],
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
    stage.light(s.look);
    const done = job();
    only(here);
    stage.light(here.look);
    return done;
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
  const actors = [await createHeroView(stage, w), createFx(stage, w)];
  await build(here);

  return {
    w,
    places,
    /** The places he has not come to yet, one after the other, while he plays. */
    async buildRest() {
      stage.busy = true;
      slices.hurry = false;
      for (const s of scenery) if (!s.view) await build(s);
      stage.busy = false;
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
      events.push(...w.events);
      w.events = [];
    },
    /** Everything seen goes to where it is dt later. snap: the camera is there at once. */
    show(dt: number, snap = false) {
      if (here.place.id !== w.hero.shell) {
        const next = scenery.find((s) => s.place.id === w.hero.shell);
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
