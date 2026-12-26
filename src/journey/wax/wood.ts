/** The old wood that can be eaten (places/gnaw): many pieces for the rules, for the eye one soft loaf for every run of them. Whoever has some says so here: known(blocks); woodOf(piece) is how far a point lies outside that piece. */
import type { Block } from '../../core/level';
import { bumps, heaps, step } from '../worlds/field';

type Run = [u0: number, y0: number, u1: number, y1: number];
const RUNS = new Map<string, Run>();
/** Pieces of one run have one name and a number behind it. */
const nameOf = (id: string) => id.replace(/[\d.-]+$/, '');
export function known(some: Block[]): Run[] {
  for (const b of some) {
    const r = RUNS.get(nameOf(b.id)) ?? [99, 99, -99, -99];
    RUNS.set(nameOf(b.id), [Math.min(r[0], b.u0), Math.min(r[1], b.y0), Math.max(r[2], b.u1), Math.max(r[3], b.y1)]);
  }
  // runs that stand on each other, equally wide, are one
  for (const a of RUNS.keys())
    for (const b of RUNS.keys()) {
      const p = RUNS.get(a)!,
        q = RUNS.get(b)!;
      if (p === q || p[0] !== q[0] || p[2] !== q[2] || Math.min(p[3], q[3]) - Math.max(p[1], q[1]) < -0.01) continue;
      const all: Run = [p[0], Math.min(p[1], q[1]), p[2], Math.max(p[3], q[3])];
      for (const [k, r] of RUNS) if (r === p || r === q) RUNS.set(k, all);
    }
  return [...new Set(RUNS.values())];
}
const out = (r: Run, x: number, y: number) => Math.max(r[0] - x, x - r[2], r[1] - y, y - r[3]);
/** Old holes somebody made long before: 0 .. 1 in the middle of one. */
export const pores = (x: number, y: number) =>
  step(0.36, 0.6, bumps(x * 1.08 + y * 0.8 + 4, y * 1.08 - x * 0.8, 2) + 0.12 * bumps(x * 2.9, y * 2.9, 6));
const ROUND = 0.8,
  FRONT = 1.2,
  BACK = -1.7;
export function woodOf(b: Block) {
  const run = RUNS.get(nameOf(b.id)) ?? [b.u0, b.y0, b.u1, b.y1],
    own: Run = [b.u0, b.y0, b.u1, b.y1],
    // it reaches into the next piece, so that no seam shows
    OVER = 0.16;
  return (x: number, y: number, z: number) => {
    const a = out(run, x, y) + ROUND,
      c = Math.max(z - FRONT, BACK - z) + ROUND,
      loaf = Math.hypot(Math.max(a, 0), Math.max(c, 0)) + Math.min(Math.max(a, c), 0) - ROUND,
      // thumbed and gnawed, but only where nobody walks
      front = step(0.35, 0.8, z);
    return Math.max(loaf + front * (0.42 * pores(x, y) - 0.34 * heaps(x * 0.55, y * 0.6, 3)), out(own, x, y) - OVER);
  };
}
/** How far inside its loaf a point lies, at most 1.2 */
export const deepIn = (b: Block) => {
  const run = RUNS.get(nameOf(b.id)) ?? ([b.u0, b.y0, b.u1, b.y1] as Run);
  return (x: number, y: number) => Math.min(1.2, Math.max(0, -out(run, x, y)));
};
