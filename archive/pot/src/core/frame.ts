/** One picture: when it is, where the camera is, and what has happened since the last. */
import type { ShellId } from './level';
import type { Ev } from './world';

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
