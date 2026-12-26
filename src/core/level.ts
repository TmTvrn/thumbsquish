/**
 * What a level is made of. The rules walk on it, the views draw it, nobody changes it while playing.
 *
 * A place is (shell, u, y). A shell is one stretch of the level: in the journey a flat strip, in the pot its outside or its inside.
 *   u  on a flat shell simply x in units; on the pot the angle round it in radians, +u ALWAYS screen-right and unbounded: compare with wrap().
 *   y  height in units. 1 unit = Thumbsquish's height at five pinches.
 * Distances along a wall are in units: du = dx / walkR(shell, y), see geometry.ts.
 */
import type { World } from './world';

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
  /** Rules.sets: breaks when he comes down on it set all the way through. */
  brittle?: boolean;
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
  /** As on a ledge; from the side too. */
  brittle?: boolean;
  group?: string;
  look?: string;
  /** It ends a place: nothing to cling to, jump off or haul himself over. */
  end?: boolean;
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
    | 'white' // what stands in it is glazed: `w` wide, from y to y1, `s` how strong (Rules.sets)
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
  /** Where the two builds play differently (rules/tuning.ts: POT_RULES, the default, and JOURNEY_RULES). */
  rules?: Rules;
}

export interface Rules {
  /** Pinches of clay he is made of when he is whole. Above five he is a big soft body: slow to start and stop, and a low roof presses him flat by itself. */
  pinches: number;
  /** Holding throw winds up for a longer throw. Otherwise holding it whistles his chunks home, like the call button. */
  windsUp: boolean;
  /** Chunks that lie close run together, one that lands on another sinks into it, and one he walks into goes back into him. */
  chunksMerge: boolean;
  /** A springy thing holds him for a moment, and gives him everything back if jump is held. Otherwise it throws him at once. */
  springsHold: boolean;
  /** Running off the high end of a ridge he has pulled flicks him up and on: what is fast flies far. */
  ridgesFling: boolean;
  /** White ('white' things) creeps up him, and all the way through he sets: hero/set.ts. */
  sets: boolean;
}
