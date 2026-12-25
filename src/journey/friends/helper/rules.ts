/**
 * Pure state machine for the Helper who splats itself on a wall and plays a moving drawing (B-17).
 * Phases: wait -> leap -> splat -> draw (loops a 4-frame stop-motion lesson) -> peel -> wait.
 * Zero text, zero UI signs: only spring, slam, throw, or call shown in its flattened body.
 */
import { clamp } from '../../../core/math';

export type Lesson = 'spring' | 'slam' | 'throw' | 'call';
export type HelperPhase = 'wait' | 'leap' | 'splat' | 'draw' | 'peel';

export interface HelperState {
  shell: string;
  /** Where it waits on the floor */
  homeU: number;
  homeY: number;
  /** Where it splats flat on the wall */
  wallU: number;
  wallY: number;
  wallZ: number;
  lesson: Lesson;
  phase: HelperPhase;
  t: number;
  x: number;
  y: number;
  z: number;
  /** 0 = plump dumpling, 1 = completely flat wall canvas */
  flat: number;
  /** Frame index (0..5) of the moving drawing inside its flat body */
  frame: number;
  /** How far back it stands on the floor (-0.4) */
  homeZ?: number;
  /** How long its leap takes (0.42), and how high it goes over the line (0.45) */
  leapFor?: number;
  leapUp?: number;
}

export function createHelperState(
  shell: string,
  homeU: number,
  homeY: number,
  lesson: Lesson = 'throw',
  wallY = homeY + 1.45,
  wallZ = -1.25,
): HelperState {
  return {
    shell,
    homeU,
    homeY,
    wallU: homeU + 0.35,
    wallY,
    wallZ,
    lesson,
    phase: 'wait',
    t: 0,
    x: homeU,
    y: homeY,
    z: -0.4,
    flat: 0,
    frame: 0,
  };
}

/** Step one beat (1/12s on twos) of the Helper. */
export function stepHelperBeat(s: HelperState, heroShell: string, heroU: number, dt = 1 / 12) {
  s.t += dt;
  const floor = s.homeZ ?? -0.4;
  const near = heroShell === s.shell && Math.abs(heroU - s.homeU) < 4.5,
    far = heroShell !== s.shell || Math.abs(heroU - s.homeU) > 6.5;

  if (s.phase === 'wait') {
    s.x = s.homeU;
    s.y = s.homeY + Math.abs(Math.sin(s.t * 4)) * (near ? 0.14 : 0.03);
    s.z = floor;
    s.flat = 0;
    if (near && s.t > 0.25) {
      s.phase = 'leap';
      s.t = 0;
    }
    return;
  }

  if (s.phase === 'leap') {
    const k = clamp(s.t / (s.leapFor ?? 0.42), 0, 1);
    s.x = s.homeU + (s.wallU - s.homeU) * k;
    s.y = s.homeY + (s.wallY - s.homeY) * k + Math.sin(k * Math.PI) * (s.leapUp ?? 0.45);
    s.z = floor + (s.wallZ - floor) * Math.min(1, k * 2.2); // first forward, clear of any corner
    s.flat = k * 0.35;
    if (k >= 1) {
      s.phase = 'splat';
      s.t = 0;
    }
    return;
  }

  if (s.phase === 'splat') {
    const k = clamp(s.t / 0.25, 0, 1);
    s.x = s.wallU;
    s.y = s.wallY;
    s.z = s.wallZ;
    s.flat = 0.35 + 0.65 * k;
    if (k >= 1) {
      s.phase = 'draw';
      s.t = 0;
      s.frame = 0;
    }
    return;
  }

  if (s.phase === 'draw') {
    s.x = s.wallU;
    s.y = s.wallY;
    s.z = s.wallZ;
    s.flat = 1;
    // 6-frame stop-motion loop advancing at 4 fps inside its flat body
    s.frame = Math.floor(s.t * 4) % 6;
    if (far && s.t > 1.2) {
      s.phase = 'peel';
      s.t = 0;
    }
    return;
  }

  // peel back down to floor
  const k = clamp(s.t / 0.5, 0, 1);
  s.x = s.wallU + (s.homeU - s.wallU) * k;
  s.y = s.wallY + (s.homeY - s.wallY) * k;
  s.z = s.wallZ + (floor - s.wallZ) * k;
  s.flat = 1 - k;
  if (k >= 1) {
    s.phase = 'wait';
    s.t = 0;
  }
}
