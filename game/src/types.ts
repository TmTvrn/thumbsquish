/**
 * src/types.ts: the contract between everyone's code. Director-owned: propose changes, don't edit.
 *
 * THE WORLD IS A POT ON A WHEEL
 * - Everything lives on a shell: the outside or the inside of the pot. A place is (shell, u, y).
 *     u  angle around the pot in radians. +u is ALWAYS screen-right on the shell you are looking at. Unbounded: compare with wrap().
 *     y  height in units. 1 unit = Thumbsquish's height at full size. The wheel's top is y = 0.
 *   Distances along the wall are in units: du = dx / walkR(shell, y).
 * - The hero stays at the front of the picture and always shows his face. The pot turns under him.
 * - World axes for views: the wheel's axis is +y, the camera looks along -z. The `pot` group is turned by the view so that
 *   the camera angle `cam.a` (a wall angle, see wallAngle) faces the camera. The studio around it never turns.
 */

/** The five stages of clay. What a surface looks like IS its rule. */
export type Clay = 'wet' | 'firm' | 'dry' | 'fired' | 'glazed';
export type ShellId = 'out' | 'in' | (string & {});

export interface Spot {
  shell: ShellId;
  u: number;
  y: number;
}

export interface Shell {
  id: ShellId;
  /** 1: the outside of a pot (we see its near wall). -1: the inside (we see its far wall, the near wall is cut away). */
  side: 1 | -1;
  /** The wall's radius by height, bottom to top: [y, r]. Joined smoothly. */
  profile: [number, number][];
  /** The clay of the bare wall. */
  clay: Clay;
  /** Falling below this height loses you (back to the last checkpoint). */
  floor: number;
  /** The wall we can see ends here: [before the finale, after it]. `profile` covers the full-grown height. See World.grow. */
  top?: [number, number];
  /** Not part of the pot: a flat place standing still in the room (the shelf). u is then simply x in units, starting at `x`, and the back wall stands at `z`. */
  flat?: { x: number; z: number };
  ledges: Ledge[];
  blocks: Block[];
  bands: Band[];
}

/** Something to stand on that you can jump up through: a line of (u, y) points, left to right. A full ring spans 2π. */
export interface Ledge {
  id: string;
  path: [number, number][];
  /** How far it sticks out of the wall, in units. */
  depth: number;
  clay: Clay;
  /** Moves with this group (see World.groups). */
  group?: string;
  /** What it is made as, for the view: a finger-pulled ring (default), or a thing from the studio. */
  look?: 'ring' | 'rib' | 'brush' | 'ruler' | 'shelf' | 'string' | 'shard' | 'pan' | (string & {});
}

/** Solid from every side. */
export interface Block {
  id: string;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  depth: number;
  clay: Clay;
  group?: string;
  look?: string;
}

/** A stretch of soft wet wall. Hold squash and run on it and a ridge rises under you. `grow`: it is the rim itself, and the whole pot rises (World.grow). */
export interface Band {
  id: string;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  grow?: boolean;
}

/** A hole between two places. Walk into it and press up (or just fall in, if `auto`). */
export interface Door {
  id: string;
  a: Spot;
  b: Spot;
  r: number;
  auto?: boolean;
  flag?: string;
  /** a label's name: once that carries his thumb, the door stays open whatever the flag says */ stay?: string;
}

/** Anything placed in the level that is not ground. */
export interface ThingDef extends Spot {
  id: string;
  kind:
    | 'plate' // pressed while at least `need` pinches of clay stand on it -> flag
    | 'mover' // moves `group` by (du, dy): while `flag` is on, or back and forth every `period` seconds
    | 'sponge' // bouncy
    | 'needle' // knocks a pinch off you
    | 'wire' // a cutting wire that sweeps: slices a pinch off you
    | 'slip' // liquid clay running down the wall from y to y1, w wide: drags you down
    | 'water' // the water level inside the pot is y
    | 'print' // a child's thumbprint: squash yourself into it (collectable)
    | 'friend' // an offcut in need: `who`
    | 'finial' // she never moves
    | 'frieze' // scratched drawings that come alive as you run past: `art`, `frames`, `span`
    | 'check' // checkpoint
    | 'hint' // a scratched picture that shows a move: `art`
    | 'pedal' // the wheel's pedal, down on the floor
    | 'thumb' // the child's thumb
    | 'prop' // decoration: `model`
    | (string & {});
  need?: number;
  flag?: string;
  group?: string;
  du?: number;
  dy?: number;
  period?: number;
  y1?: number;
  w?: number;
  who?: string;
  art?: string;
  frames?: number;
  span?: number;
  model?: string;
  s?: number;
  turn?: number;
  /** hint 'where': the place this drawing speaks of (where the hole beside it comes out). */
  to?: Spot;
}

/** A stretch of the level that means something to the camera, the music or the story. */
export interface Zone {
  id: string;
  shell: ShellId;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  zoom?: number;
  music?: string;
  mood?: number;
}

export interface Level {
  id: string;
  name: string;
  start: Spot;
  shells: Record<string, Shell>;
  doors: Door[];
  things: ThingDef[];
  zones: Zone[];
  /** Story and quests: runs once per step, after the physics. */
  script?(w: World, dt: number): void;
  /** Where the two builds play differently (sim/tune.ts: POT_RULES, the default, and JOURNEY_RULES). */
  rules?: Rules;
}

export interface Rules {
  /** Pinches of clay he is made of when he is whole. Above five he is a big soft body: slow to start and stop, and a low roof presses him flat by itself. */
  pinches: number;
  /** Holding throw winds up for a longer throw. Otherwise holding it whistles his lumps home, like the call button. */
  windsUp: boolean;
  /** Lumps that lie close run together, one that lands on another sinks into it, and one he walks into goes back into him. */
  lumpsMerge: boolean;
  /** A springy thing holds him for a moment, and gives him everything back if jump is held. Otherwise it throws him at once. */
  springsHold: boolean;
}

export type HeroMode =
  | 'ground'
  | 'air'
  | 'flat' // squashed on the ground: low, slow, sticky
  | 'slam' // squashing in mid-air, on the way down
  | 'cling' // stuck to the side of something
  | 'pull' // running and pressing on a wet wall: a ridge is rising under him
  | 'throw'
  | 'call' // tearing off and throwing; whistling his lumps home
  | 'hurt'
  | 'door'
  | 'held' // knocked; going through a hole; the story has him
  | 'lost'; // fell out of the world

export interface Hero extends Spot {
  /** Distance from the wheel's axis, already smoothed for drawing. */
  r: number;
  vx: number;
  vy: number;
  /** Which way he is going: 1 = screen-right. */
  face: 1 | -1;
  mode: HeroMode;
  /** Seconds in this mode. */
  modeT: number;
  /** Pinches of clay he is made of, 1..max. The last pinch is himself. */
  size: number;
  max: number;
  /** 0 standing, 1 fully pressed flat. */
  squash: number;
  /** What he stands on (ledge or block id), its clay and its slope (dy/dx). */
  on: string | null;
  onClay: Clay | null;
  slope: number;
  /** Which way a cling wall is. */
  wall: 1 | -1 | 0;
  /** Where he is aiming, while the throw button is down. */
  aim: { x: number; y: number } | null;
  /** How far he has wound up for a throw, 0..1. */
  wind: number;
  /** Seconds he cannot be hurt again. */
  safe: number;
  /** Something he should look at, set by the story or by what is near. */
  look: Spot | null;
  /** 0 clay, 1 finished: how far Finial's glaze has crept up him. It stiffens and slows him. */
  glaze: number;
  /** A piece of acting the story asks for while he is `held`: 'asleep' 'wake' 'peek' 'wonder' 'gift' 'cheer' 'pretend' 'thumb' ... */
  act: string | null;
}

export interface Lump extends Spot {
  id: number;
  r: number;
  vx: number;
  vy: number;
  /** stuck: holding on somewhere. home: hopping back to him. taken: somebody has it. given: part of a friend now. */
  state: 'fly' | 'stuck' | 'home' | 'taken' | 'given';
  t: number;
  on: string | null;
  /** The mould it was pressed into, if any: it has this shape now. */
  shape?: string;
  wet?: boolean;
  /** How many pinches have run together in it (nothing: one). */
  n?: number;
  /** It touched Finial: glazed white, a pebble. Nothing stands on it, until he whistles it out of its shell. */
  china?: boolean;
}

export interface Thing {
  def: ThingDef;
  shell: ShellId;
  u: number;
  y: number;
  /** 0..1: how pressed, open, awake or done. */ on: number;
  t: number;
  data: Record<string, unknown>;
}

export interface World {
  /** Seconds since the start. */
  t: number;
  level: Level;
  hero: Hero;
  lumps: Lump[];
  /** Same order as level.things. */
  things: Thing[];
  /** Ledges he has pulled out of wet wall. Points are added while he runs. */
  ridges: Ledge[];
  /** How far each moving group is from where the level put it, and its speed (radians, units; per second). */
  groups: Record<string, { du: number; dy: number; vu: number; vy: number }>;
  flags: Record<string, number>;
  /** Clay that has changed: ledge or block id -> what it is now (Finial glazes what she stands on; water wets the dry). Read it with clayOf(). */
  clay: Record<string, Clay>;
  /** The finale: how far the unfinished pot has risen, 0..1. The group 'rim' rides on it. */
  grow: number;
  /** How hard the wheel is turning by itself, 0..1 (sound, wobble, wind). */
  spin: number;
  /** null: the picture simply follows him. A number: the wheel is turning on its own and THIS u faces us now, wherever he is. */
  front: number | null;
  /** The story has the camera: look here, showing this many units top to bottom. */
  shot: Shot | null;
  /** The hour: 0 deep night, 1 morning. */
  dawn: number;
  check: Spot;
  prints: string[];
  friends: string[];
  /** What happened since the last frame. The main loop hands these to views and audio, then empties the list. */
  events: Ev[];
}

/** cut: jump there instead of gliding. rate: how briskly it glides (default 2). */
export interface Shot extends Spot {
  view: number;
  cut?: boolean;
  rate?: number;
}

export interface Ev extends Spot {
  type:
    | 'jump'
    | 'land'
    | 'step'
    | 'squash'
    | 'spring'
    | 'slam'
    | 'cling'
    | 'tear'
    | 'throw'
    | 'stick'
    | 'slide'
    | 'call'
    | 'absorb'
    | 'hurt'
    | 'lost'
    | 'back'
    | 'plate'
    | 'door'
    | 'crumble'
    | 'splash'
    | 'bounce'
    | 'pull'
    | 'pullEnd'
    | 'print'
    | 'check'
    | 'friend'
    | 'finial'
    | 'say' // someone makes a noise: `who`, `mood`
    | 'cue' // the story asks for a camera or music moment: `id`
    | 'zone'
    | (string & {});
  /** How hard, how big, 0..1. */
  power?: number;
  id?: string;
  who?: string;
  mood?: string;
  clay?: Clay;
  n?: number;
}

/** What the player is holding down right now. The sim finds the edges itself. */
export interface Input {
  x: number;
  y: number;
  jump: boolean;
  squash: boolean;
  throw: boolean;
  call: boolean;
}
export const noInput = (): Input => ({ x: 0, y: 0, jump: false, squash: false, throw: false, call: false });

/** Handed to every view each frame. */
export interface Frame {
  /** Real seconds since boot, and since the last frame. */
  t: number;
  dt: number;
  /** Counts up 12 times a second: poses, boil and drawings change on this ("on twos"). Places and the camera stay smooth. */
  beat: number;
  cam: CamState;
  events: Ev[];
}
export interface CamState {
  shell: ShellId;
  /** The wall angle that faces the camera, the height it looks at, and how much of the world it shows, in units, top to bottom. */
  a: number;
  y: number;
  view: number;
  /** 0: outside, whole pot. 1: inside, near wall cut away. */
  cut: number;
}

/** The clay of a ledge or block right now. */
export const clayOf = (w: World, l: { id: string; clay: Clay }): Clay => w.clay[l.id] ?? l.clay;

export const TAU = Math.PI * 2;
/** An angle difference, brought into -π..π. */
export const wrap = (d: number): number => d - TAU * Math.round(d / TAU);
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent easing toward a target. */
export const damp = (cur: number, to: number, rate: number, dt: number): number =>
  to + (cur - to) * Math.exp(-rate * dt);
