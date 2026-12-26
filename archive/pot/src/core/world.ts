/** Everything that can change while playing. The rules write it, everybody else only reads. */
import type { Clay, Ledge, Level, ShellId, Spot, ThingDef } from './level';

export type HeroMode =
  | 'ground'
  | 'air'
  | 'flat' // squashed on the ground: low, slow, sticky
  | 'slam' // squashing in mid-air, on the way down
  | 'cling' // stuck to the side of something
  | 'pull' // running and pressing on a wet wall: a ridge is rising under him
  | 'throw'
  | 'call' // tearing off and throwing; whistling his chunks home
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
  /** Set all the way through: seconds left of it (Rules.sets). */
  set: number;
  /** A piece of acting the story asks for while he is `held`: 'asleep' 'wake' 'peek' 'wonder' 'gift' 'cheer' 'pretend' 'thumb' ... */
  act: string | null;
}

export interface Chunk extends Spot {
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
  chunks: Chunk[];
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
  /** Somebody he had better keep an eye on: where that one is (u), on his shell. A narrow picture makes room for both. */
  company?: number | null;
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
  /** What must stay in the picture beside him, however narrow it is: the shot moves over to it. */ keep?: number;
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
    | 'frost' // the white has climbed him a bit further
    | 'set'
    | 'burst' // hard all through; out of it again
    | 'shatter'
    | 'hollow' // something brittle broke; or only rang
    | 'strike' // set, he ran into this block: `id`, and vx as `power`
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

/** The clay of a ledge or block right now. */
export const clayOf = (w: World, l: { id: string; clay: Clay }): Clay => w.clay[l.id] ?? l.clay;
