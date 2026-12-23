/** Small words for building the level. Places are given as (side, x, y): x units to the right of a side's middle. */
import { TAU } from '../../core/math';
import type { Clay, Ledge, Shell, ShellId, Spot } from '../../core/level';
import { walkR } from '../../core/geometry';

/** The four faces of the pot (docs/pot.md, "The map"). */
export const DOOR = 0,
  HANDLE = Math.PI / 2,
  DRY = Math.PI,
  SLIP = -Math.PI / 2;
/** The handle: one long run from the front of the belly to its back. */
export const HANDLE_FROM = [HANDLE - 0.74, 6.5] as const,
  HANDLE_TO = [HANDLE + 0.62, 11.0] as const;
/** The three boards of the shelf, by how many friends pushed. */
export const BOARDS = [32, 38, 44] as const;
/** The plate of the pedal: low enough to walk onto. */
export const TREAD = -15.67;
/** Where Finial stands on the rim. */
export const FINIAL_RIM = 3.4;

/** The way up the inside, ledge by ledge, from the water to the door with the lid. The moth sits on the next one. (u, y) on the shell `in`. */
export const WAY_IN: readonly (readonly [number, number])[] = [
  [1.15, 4.3],
  [2.3, 5.9],
  [1.15, 7.6],
  [0, 9.4],
  [1.2, 10.6],
  [2.4, 11.8],
  [3.55, 13.0],
  [4.7, 14.2],
  [6.05, 15.2],
  [1.03, 16.5],
  [2.06, 17.8],
  [3.02, 19.0],
  [3.9, 18.2],
];

export type Wall = Pick<Shell, 'id' | 'side' | 'profile' | 'flat'>;
export const kit = (wall: Wall, prefix = '') => {
  const s = wall as Shell,
    U = (side: number, x: number, y: number) => side + x / walkR(s, y);
  /** A ledge from u0 to u1 in radians, bent finely enough to follow the wall. */
  const arc = (
    id: string,
    u0: number,
    u1: number,
    y0: number,
    y1 = y0,
    clay: Clay = 'firm',
    more: Partial<Ledge> = {},
  ): Ledge => {
    const n = Math.max(2, Math.ceil((u1 - u0) / (s.flat ? 4 : 0.12)) + 1);
    return {
      id: prefix + id,
      path: Array.from(
        { length: n },
        (_, i) => [u0 + ((u1 - u0) * i) / (n - 1), y0 + ((y1 - y0) * i) / (n - 1)] as [number, number],
      ),
      depth: 1.15,
      clay,
      ...more,
    };
  };
  return {
    U,
    arc,
    /** The same, by side and units. */
    ledge: (
      id: string,
      side: number,
      x0: number,
      x1: number,
      y0: number,
      y1 = y0,
      clay: Clay = 'firm',
      more: Partial<Ledge> = {},
    ) => arc(id, U(side, x0, y0), U(side, x1, y1), y0, y1, clay, more),
    ring: (id: string, y: number, clay: Clay = 'firm', more: Partial<Ledge> = {}) => arc(id, 0, TAU, y, y, clay, more),
    block: (
      id: string,
      side: number,
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      clay: Clay = 'fired',
      look?: string,
      depth = 1.2,
    ) => ({
      id: prefix + id,
      u0: U(side, x0, (y0 + y1) / 2),
      u1: U(side, x1, (y0 + y1) / 2),
      y0,
      y1,
      depth,
      clay,
      look,
    }),
    at: (side: number, x: number, y: number): Spot => ({ shell: s.id as ShellId, u: U(side, x, y), y }),
  };
};
