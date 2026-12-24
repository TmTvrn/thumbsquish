/** The drawings scratched into the canyon show the thumbs' buttons as they are. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BLOB } from '../src/input/touch';
import { due, SPOTS, THUMBS } from '../src/journey/places/canyon/marks';

it('the thumb buttons in the clay have the shapes of the real ones', () => {
  const touch = readFileSync('src/input/touch.ts', 'utf8');
  expect([THUMBS.call.rim, THUMBS.jump.rim, THUMBS.throw.rim]).toEqual(BLOB);
  for (const { mark } of Object.values(THUMBS)) for (const d of mark.split(/(?<=\d)(?=M)/)) expect(touch).toContain(d);
});
it('there is one for each move the canyon asks for', () => {
  expect(SPOTS.map((s) => s.id)).toEqual(['go', 'hold', 'up', 'call']);
});
it('each plays its move through only while he is near and it is still to be done', () => {
  const w = (u: number, y: number, on: string, plug = 0, chunks: object[] = []) =>
    ({ hero: { shell: 'canyon', u, y, on }, flags: { plug }, chunks }) as any;
  expect(due('go', w(-4, 0, 'ground'))).toBe(true);
  expect(due('go', w(5, 0, 'bridge'))).toBe(false);
  expect(due('hold', w(-3, 0, 'ground'))).toBe(true);
  expect(due('hold', w(-3, 2.4, 'hang1'))).toBe(false);
  expect(due('up', w(1.2, 3.8, 'hang2'))).toBe(true);
  expect(due('up', w(1.2, 3.8, 'hang2', 1))).toBe(false);
  expect(due('call', w(1, 0, 'ground'))).toBe(false);
  expect(due('call', w(1, 0, 'ground', 1, [{ shell: 'canyon', state: 'stuck' }]))).toBe(true);
});
