/** The journey while it runs: the world and its rules on one side, everything that draws or sounds it on the other. */
import { Group, type Object3D } from 'three/webgpu';
import { createWorld, step, DT } from '../rules';
import type { Input } from '../core/input';
import type { Frame } from '../core/frame';
import type { Ev, World } from '../core/world';
import { createHeroView } from '../hero/view';
import { createFx } from '../render/effects';
import { journey } from './level';
import type { Look, Place, PlaceView } from './places/place';
import type { JourneyStage } from './stage';

/** Whoever wants to know about every picture: the views, the sound, the gamepad's motor. */
export type Watcher = (w: World, f: Frame) => void;
/** One place, built. */
interface Built {
  place: Place;
  root: Group;
  view: PlaceView;
  /** its light, which the view may change */ look: Look;
}

async function build(place: Place, stage: JourneyStage, w: World): Promise<Built> {
  const root = new Group(),
    env = stage.enter(place),
    view = await place.build({ stage, w, root, env });
  stage.scene.add(root);
  return { place, root, view, look: structuredClone(place.look) };
}

export async function createGame(stage: JourneyStage, places: Place[], watchers: Watcher[] = []) {
  const w = createWorld(journey(places)),
    built: Built[] = [];
  for (const p of places) built.push(await build(p, stage, w));
  const views = [await createHeroView(stage, w), createFx(stage, w)];
  let here = built[0],
    events: Ev[] = [],
    t = 0,
    acc = 0;

  /** Only this place is there. */
  const only = (b: Built) => {
    here = b;
    stage.enter(b.place);
    for (const o of built) o.root.visible = o === b;
  };
  only(here);
  return {
    w,
    built,
    /** Lets this much time pass, in steps of the rules' own size. */
    advance(dt: number, input: () => Input) {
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
        only(built.find((b) => b.place.id === w.hero.shell) ?? built[0]);
        snap = true;
      }
      t += dt;
      stage.follow(w, dt, snap);
      here.view.relight?.(w, here.look);
      stage.light(here.look);
      const f: Frame = { t, dt, beat: Math.floor(t * 12 + 1e-6), cam: stage.cam, events };
      for (const v of views) v.update(w, f);
      for (const watch of watchers) watch(w, f);
      here.view.update?.(w, f);
      events = [];
    },
    /** Every place drawn once, with nothing left out: all shaders are made now, and not at a door. */
    warm() {
      const culled: Object3D[] = [];
      stage.scene.traverse((o) => {
        if (o.frustumCulled) culled.push(o);
        o.frustumCulled = false;
      });
      for (const b of [...built].reverse()) {
        only(b);
        stage.light(b.look);
        stage.fresh();
        stage.draw();
      }
      for (const o of culled) o.frustumCulled = true;
    },
  };
}
export type Game = Awaited<ReturnType<typeof createGame>>;
