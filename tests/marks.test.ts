/** The drawings scratched into the canyon show the thumbs' buttons as they are. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BLOB } from '../src/input/touch';
import { SPOTS, THUMBS } from '../src/journey/places/canyon/marks';

it('the thumb buttons in the clay have the shapes of the real ones', () => {
  const touch = readFileSync('src/input/touch.ts', 'utf8');
  expect([THUMBS.call.rim, THUMBS.jump.rim, THUMBS.throw.rim]).toEqual(BLOB);
  for (const { mark } of Object.values(THUMBS)) for (const d of mark.split(/(?<=\d)(?=M)/)) expect(touch).toContain(d);
});
it('there is one for each move the canyon asks for', () => {
  expect(SPOTS.map((s) => s.id)).toEqual(['go', 'hold', 'up', 'call']);
});
