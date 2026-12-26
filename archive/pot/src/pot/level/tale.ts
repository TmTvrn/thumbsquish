/** What the story remembers about one game. Kept beside the world, not in it: views never need it. */
import type { Spot } from '../../core/level';
import type { Thing, World } from '../../core/world';
import { Player as P, shot, type Player, type Scene } from './play';

/** An offcut, as the story moves it. The thing in the world is written from this after every step. */
export interface Friend extends Spot {
  t: Thing;
  who: string;
  mode: string;
  modeT: number;
  given: boolean;
  home: number;
  trust: number;
  calm: number;
  spot: number;
  busy: boolean;
  doubt: number;
  near: number;
  scared: boolean;
}
export interface Finial {
  t: Thing;
  spot: Spot & { on: string };
  unseen: number;
  want: number;
  area: string;
  glazed: string[];
  still: number;
  met: number;
  laps: number;
  lastSide: number;
  bumped: number;
  done: boolean;
}
export interface Tale {
  scene: Player | null;
  tracks: Player[];
  friends: Friend[];
  finial: Finial;
  seen: Set<string>;
  zone: string;
  ride: { id: string; y: number } | null;
  /** what was held down a step ago, a bit for each key */ keys: number;
  /** he has pressed something during a scene and still holds it: it all goes quicker */ rush: boolean;
  wide: number;
  owed: boolean;
  press: number;
  hoist: number;
  load: number;
  air: number;
  running: boolean;
  ending: boolean;
  /** seconds he has stood still with no key down */ still: number;
  /** what his eyes are on while the camera shows it */ look: Spot | null;
}

const tales = new WeakMap<World, Tale>();
export const thing = (w: World, id: string): Thing => w.things.find((t) => t.def.id === id)!;
export function taleOf(w: World): Tale {
  let t = tales.get(w);
  if (t) return t;
  const f = thing(w, 'finial');
  t = {
    scene: null,
    tracks: [],
    seen: new Set(),
    zone: '',
    ride: null,
    keys: 0,
    rush: false,
    wide: Infinity,
    owed: false,
    press: 0,
    hoist: 0,
    load: 0,
    air: 0,
    running: false,
    ending: false,
    still: 0,
    look: null,
    friends: w.things
      .filter((x) => x.def.kind === 'friend')
      .map((x, k) => ({
        t: x,
        who: x.def.who!,
        shell: x.shell,
        u: x.u,
        y: x.y,
        mode: 'need',
        modeT: 0,
        given: false,
        home: -0.62 - 0.24 * k,
        trust: 0,
        calm: 0,
        spot: 0,
        busy: false,
        doubt: 0,
        near: 0,
        scared: false,
      })),
    finial: {
      t: f,
      spot: { shell: f.shell, u: f.u, y: f.y, on: 'shoulder' },
      unseen: 0,
      want: 13,
      area: 'far',
      glazed: [],
      still: 0,
      met: 0,
      laps: 0,
      lastSide: 0,
      bumped: 0,
      done: false,
    },
  };
  tales.set(w, t);
  return t;
}
export const play = (t: Tale, s: Scene, light = false) => {
  t.scene = new P(s, true, light);
};
export const track = (t: Tale, s: Scene) => {
  t.tracks.push(new P(s));
};
export const once = (t: Tale, id: string): boolean => (t.seen.has(id) ? false : (t.seen.add(id), true));
/**
 * Something he only happens to see. It never holds him: it begins when he has stood still for a third of a second, he stays in the picture,
 * and the moment he moves the camera is his again. True if it has begun. Each is shown once.
 */
export function glimpse(
  w: World,
  t: Tale,
  id: string,
  sec: number,
  show: () => { at: Spot; view: number; look?: Spot; rate?: number },
): boolean {
  if (t.scene || w.shot || t.still < 1 / 3 || !once(t, id)) return false;
  const { at, view, look, rate = 3 } = show();
  shot(w, at, view, { rate });
  const mine = w.shot;
  t.look = look ?? null;
  track(
    t,
    (function* () {
      yield { until: () => t.still === 0 || !!t.scene || w.shot !== mine, max: sec };
      t.look = null;
      if (w.shot === mine) {
        w.shot = null;
        w.hero.look = null;
      }
    })(),
  );
  return true;
}
