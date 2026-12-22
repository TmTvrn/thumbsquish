/** src/cast/act.ts: small tools for acting on twos, and what every offcut has in common. */
import type { Object3D } from 'three/webgpu';
import { clamp } from '../types';

export type Mode = 'need' | 'see' | 'gift' | 'glad' | 'leave' | 'idle' | 'pedal' | 'cheer';
/** What an actor knows when it picks its next pose. t: seconds in this mode. look: toward him, -1..1 (+x right, +y up). vx, vy: how fast the story is moving it, units a second. */
export interface Cue { mode: Mode; t: number; beat: number; since: number; lookX: number; lookY: number; far: number; vx: number; vy: number; given: boolean; light: number; /** he is about as high up as they are */ level: boolean }
export interface Actor { root: Object3D; height: number; pose(c: Cue): void }

/** Key poses: [when, value, how]. how: 0 ease (default), 1 snap to it at once, 2 overshoot. Holds after the last. */
export function keys(t: number, ...k: [number, number, (0 | 1 | 2)?][]): number {
  if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i], x = (t - a[0]) / (b[0] - a[0]); if (b[2] === 1) return b[1]; const e = b[2] === 2 ? 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2 : x * x * (3 - 2 * x); return a[1] + (b[1] - a[1]) * e; } return k[k.length - 1][1];
}
/** 0..1: a bump in time, quick up and slow down. */
export const beatOf = (t: number, at: number, len = 0.5) => { const x = (t - at) / len; return x <= 0 || x >= 1 ? 0 : x < 0.25 ? x * 4 : 1 - ((x - 0.25) / 0.75) ** 0.6; };
export const wob = (t: number, k = 1) => Math.sin(t * 17 * k) * Math.exp(-t * 4.5);
export const cl = clamp;
export const rnd = (x: number) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
