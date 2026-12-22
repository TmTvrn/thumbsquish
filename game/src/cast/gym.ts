/** src/cast/gym.ts: a try-out level to look at the cast and the drawings (?level=cast). (CAST's.) */
import { pot } from '../level/pot';
import { TAU, type Level } from '../types';
const out = pot.shells.out, ring = (id: string, y: number, depth = 1.4) => ({ id, path: Array.from({ length: 60 }, (_, i) => [(i / 59) * TAU, y] as [number, number]), depth, clay: 'firm' as const });
export const castGym: Level = {
  ...pot, id: 'cast', doors: [], zones: [], script: undefined,
  shells: { ...pot.shells, out: { ...out, ledges: [out.ledges[0], ring('r1', 5), ring('r2', 10)], blocks: [], bands: [] } },
  things: [
    { id: 'goat', kind: 'frieze', art: 'goat', shell: 'out', u: 0, y: 5.35, frames: 5, span: 2.0 },
  ],
};
