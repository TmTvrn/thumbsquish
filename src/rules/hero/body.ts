/** The body the rules move: how big it is right now, and what the parts of one step of moving it share. */
import { mix } from '../../core/math';
import type { Input } from '../../core/input';
import type { World } from '../../core/world';
import type { Mind } from '../mind';
import { T, scaleOf } from '../tuning';

/** His measures with this many pinches: half his width, his height standing and pressed flat. */
export const measuresOf = (size: number) => {
  const scale = scaleOf(size);
  return { scale, half: T.half * scale, tall: T.tall * scale, low: T.low * scale };
};
/** How tall he is right now. */
export const heightOf = (w: World) => mix(T.tall, T.low, w.hero.squash) * scaleOf(w.hero.size);

/** One step of moving him (index.ts fills it in from top to bottom, and hands it to press, walk and air). */
export interface Move extends ReturnType<typeof measuresOf> {
  input: Input;
  dt: number;
  /** Rising, with jump held. */
  gravity: number;
  /** Turns units along the wall into radians, at the height where the step began. */
  radius: number;
  /** 0..1: how far glaze has stiffened him. */
  stiff: number;
  /** He has just been knocked. */
  isHurt: boolean;
  /** Neither knocked nor lying on his face: he does what he is told. */
  isFree: boolean;
  /** Where he steers, -1..1; 0 while he is not free. */
  steer: number;
  /** He stood on something when the step began, and the group that moves it, if any. */
  wasGrounded: boolean;
  ride: World['groups'][string] | undefined;
  /** How tall he is, now that this step has pressed him flatter or let him up. */
  height: number;
  /** Low enough to crawl. */
  isFlat: boolean;
  /** Pressing and running on wet wall: a ridge rises under him. */
  isPulling: boolean;
  /** In falling slip. */
  inSlip: boolean;
}

/** Feet off the ground: remember where from. */
export function takeOff(w: World, m: Mind) {
  const h = w.hero;
  h.on = null;
  h.onClay = null;
  h.slope = 0;
  m.jumpedFrom = m.highest = h.y;
  m.lipHelped = false;
  m.wentUp = h.vy > 0;
}
