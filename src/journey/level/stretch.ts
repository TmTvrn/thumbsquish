/** One stretch of the level as the rules know it. Every places/<name>/level.ts makes one; index.ts joins them. */
import type { Block, Ledge, Shell, ThingDef } from '../../core/level';
import type { World } from '../../core/world';

export type Spot = { u: number; y: number };
export interface Stretch {
  id: string;
  shell: Shell;
  things: ThingDef[];
  /** Where he stands when the game begins here. */ start: Spot;
  /** Where he comes in from the stretch before, and where he leaves for the next. */ from?: Spot;
  out?: Spot;
  /** Ledge groups that hang or float: how far each sinks when he stands on it whole. */ sinks?: Record<string, number>;
  /** What goes on here by itself, once a step. */ rules?(w: World, dt: number): void;
}
/** A flat strip of ground: x is u, in units, and he walks at z = 0. */
export const land = (id: string, o: Partial<Shell>): Shell => ({
  id,
  side: 1,
  clay: 'firm',
  floor: -9,
  profile: [
    [-40, 1],
    [40, 1],
  ],
  flat: { x: 0, z: -1 },
  ledges: [],
  blocks: [],
  bands: [],
  ...o,
});
export const ledge = (id: string, path: [number, number][], more: Partial<Ledge> = {}): Ledge => ({
  id,
  path,
  depth: 2,
  clay: 'firm',
  ...more,
});
/** A block. The ones called left, right and up (the cave's upper end) close off a place: they cannot be climbed. */
export const wall = (id: string, u0: number, u1: number, y0: number, y1: number): Block => ({
  id,
  u0,
  u1,
  y0,
  y1,
  depth: 2,
  clay: 'firm',
  end: id === 'left' || id === 'right' || id === 'up',
});
/** A stamp he comes back to. A place may have several: `more` tells them apart. */
export const check = (shell: string, u: number, y = 0, more = ''): ThingDef => ({
  id: `check-${shell}${more}`,
  kind: 'check',
  shell,
  u,
  y,
});
/** A hollow in the clay with exactly his shape: a keepsake. He lies flat in it for a moment and it stays lit (life/hollows.ts draws it). Two in every place: `n` is 1 for whoever looks about, 2 for whoever tries something. */
export const hollow = (shell: string, n: 1 | 2, u: number, y: number, group?: string): ThingDef => ({
  id: `print-${shell}${n}`,
  kind: 'print',
  shell,
  u,
  y,
  group,
});
