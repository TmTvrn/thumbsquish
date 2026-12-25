/** What the actor remembers from one drawing to the next. Times are in seconds. */
import type { Seen } from './looking';
import type { Pose, createWords } from './words';

/** Something of his own to do: [its name in idle.ts, how long, how often]. */
export type Fidget = [name: string, seconds: number, weight: number];

/** Seconds since each thing last happened; 99: not lately. */
export const newAges = () => ({
  jump: 99,
  land: 99,
  tear: 99,
  throw: 99,
  call: 99,
  hurt: 99,
  back: 99,
  empty: 99,
  shut: 99,
  haul: 99,
  pour: 99,
  string: 99,
  bump: 99,
  turn: 99,
  go: 99,
  stop: 99,
  sly: 99,
});
export type Ages = ReturnType<typeof newAges>;

/** What he holds: drawn by the chunks. Places are in his own units, from his feet. */
export const newHeld = () => ({
  on: false,
  p: [0, 0, 0],
  r: 0,
  from: null as number[] | null,
  dir: [1, 0, 0],
  squash: 0,
  root: undefined as number[] | undefined,
});

export const newState = () => ({
  /** His own clock, and how long this drawing stands. */
  clock: 0,
  dt: 1 / 12,
  /** Nobody has seen him yet: everything is put straight into place. */
  isNew: true,
  /** This drawing is a key: the body is put into it at once, and only the soft parts are left to catch up. */
  snap: true,
  /** 0..1: how much of a big soft body he is (sim/tune's bulkOf). */
  bulk: 0,
  /** How flat the pose wants him; for hero/body/big-body.js, which does the squashing of a big one. */
  press: 1,
  /** More that only a big one is asked: this much taller in the air; > 0 the top is the wide end; the top flung this far to the right. */
  stretch: 1,
  tip: 0,
  shear: 0,

  // ---- what he is doing, and for how long
  mode: '',
  modeFor: 0,
  act: null as string | null,
  actFor: 0,
  flatFor: 0,

  // ---- moving
  face: 1,
  /** Speeds at the last drawing; the last one that was fast; and which way he ran before he stopped. */
  lastVx: 0,
  lastVy: 0,
  fastVx: 0,
  ranTo: 0,
  /** Rounds of the gallop, and of the pull. */
  stride: 0,
  haulStride: 0,
  /** The jump was a big one. */
  isSprung: false,
  airFor: 0,
  fallFor: 0,
  /** The highest point since he left the ground, and how hard he came down: 0..1. */
  highest: 0,
  impact: 0,
  /** Seconds since he splatted (null: he has not); and whether it was a ledge that pressed him. */
  splat: null as number | null,
  underLedge: false,
  /** The edge he hauls himself over. */
  edgeY: 0,
  /** How fast the ground carries him up, eased, and how suddenly that changes. */
  rideSpeed: 0,
  rideJolt: 0,
  /** Tearing himself out of the glaze. */
  tugFor: 0,
  /** How deep his feet are under water, and how far he floats up. In units, and in his own units. */
  wet: 0,
  float: 0,

  // ---- hands
  aimFor: 0,
  throwDir: [1, 0],
  hand: 0,
  hasGrasped: false,
  /** Chunks on their way down him: seconds since each was swallowed. */
  gulps: [] as { u: number }[],

  // ---- eyes
  /** What he looks at. */
  target: null as Seen | null,
  targetId: null as string | null,
  targetFor: 0,
  /** Where each eye wanders by itself: until when, where to, and whether it looks at us instead. */
  wander: [0, 1, 2].map(() => ({ a: 0, b: 0, t: 0, off: false })),
  /** Seconds until each blinks. While eyesWide they do not. */
  blink: [1.2, 2.3, 3.1],
  eyesWide: false,

  // ---- standing about
  idleFor: 0,
  fid: null as Fidget | null,
  fidFor: 0,
  nextFid: 1.4,
  lastFid: null as Fidget | null,
  nearKind: null as string | null,
  /** The ledge he has already tried to reach, and which way it is. */
  sought: '',
  seekAt: 0,
  /** Seconds since he met somebody new. */
  greetFor: undefined as number | undefined,
  hasPoured: false,
});
export type State = ReturnType<typeof newState>;

/** What all his acting shares: the pose he is heading for, what he remembers, and the words. */
export interface Actor extends ReturnType<typeof createWords> {
  G: Pose;
  S: State;
  ago: Ages;
  held: ReturnType<typeof newHeld>;
  /** His old performance, so many seconds into it. */
  show: (t: number) => void;
  /** Always the same dice: the same level and the same hands give the same film. */
  random: () => number;
}
