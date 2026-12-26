import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { level, PULLS, loadOf, Y1 } from '../src/journey/places/threads/level';
import { put } from './players/felt-at';
import { go } from './players/hands';
it('x', () => {
  for (const u of [46, 47, 48, 49, 49.6, 50.4]) for (const wait of [0.3, 0.7]) {
    const w = put(level)(u, Y1), out: string[] = [];
    go(w, 0.1, { x: 1 }); go(w, 0.3);
    for (let n = 0; n < 11; n++) { go(w, 0.07, { throw: true }); go(w, wait); }
    go(w, 1);
    appendFileSync('shots/zz.txt', [u, wait, loadOf(w, PULLS[1]), w.chunks.map((c) => `${c.u.toFixed(1)},${c.y.toFixed(1)}:${c.n ?? 1}${c.on}`).join(' ')].join(' ') + '\n');
  }
});
