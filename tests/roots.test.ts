/** Root Road: a ridge does what a jump cannot, and nobody is left lying in a hole. */
import { expect, it } from 'vitest';
import * as roots from '../src/journey/places/roots/level';
import { go, to } from './players/hands';
import { leap, pull } from './players/pulling';
import { solve } from './players/roots';
import { alone, clay, everBy, hear, SIZES } from './waxbox';

it.each(SIZES)('can be done with %i pinches', (size) => {
  const w = alone(roots.level, undefined, undefined, size);
  expect(solve(w)).toBe(true);
  expect(clay(w)).toBe(size);
});
it('the bank, the gap and the last wall ask for a ridge: all of him cannot jump them', () => {
  const plain = { squash: 0, tries: 80 };
  expect(everBy(() => alone(roots.level, 9, 0), (w) => w.hero.y > roots.BANK.y - 0.1, plain)).toBe(false); // prettier-ignore
  expect(everBy(() => alone(roots.level, 21, roots.BANK.y), (w) => w.hero.on === 'rootsover', plain)).toBe(false); // prettier-ignore
  expect(everBy(() => alone(roots.level, 89, roots.LOW), (w) => w.hero.on === 'rootsend', plain)).toBe(false); // prettier-ignore
}, 30000);
it.each(SIZES)('nobody stays in the gap: %i pinches', (size) => {
  const w = alone(roots.level, 27, 0, size);
  to(w, roots.GAP[1] + 2.8);
  for (let n = 0; n < 4 && w.hero.y < roots.BANK.y - 0.05; n++) {
    pull(w, roots.GAP[0] + 0.8);
    leap(w, -1, 'rootsbank');
    if (w.hero.y < 2) to(w, roots.GAP[1] + 2.8);
  }
  expect(w.hero.on).toBe('rootsbank');
});
it('both hollows can be reached: one in the nook, one by a ridge the other way', () => {
  const a = alone(roots.level, 26, 0);
  to(a, roots.GAP[1] + 2.4);
  go(a, 1, { squash: true });
  expect(a.prints).toEqual(['print-roots1']);
  const w = alone(roots.level, 12.6, 0);
  pull(w, 0.3);
  leap(w, -1, 'rootsperch');
  expect(w.hero.on).toBe('rootsperch');
  to(w, -7.6);
  go(w, 1, { squash: true });
  expect(w.prints).toEqual(['print-roots2']);
});
it('off the high end of a ridge he flies, off the low end and at a walk he does not', () => {
  const w = alone(roots.level, 15.6, roots.BANK.y);
  pull(w, 21);
  const said = hear(w, 0.6, { x: 1 });
  expect(said.map((e) => e.type)).toContain('fling');
  go(w, 1);
  const flat = alone(roots.level, 15.6, roots.BANK.y);
  pull(flat, 20);
  go(flat, 0.5);
  expect(hear(flat, 1, { x: 1 }, (q) => !q.hero.on).map((e) => e.type)).not.toContain('fling');
});
it('fallen off the road he is back within seconds, whole', () => {
  const w = alone(roots.level, 76.5, roots.LOW, 9);
  go(w, 1, { squash: false });
  to(w, 81.8);
  go(w, 3, { x: 1 }, () => w.hero.mode === 'lost');
  go(w, 2);
  expect(w.hero.u).toBeCloseTo(76.2, 0);
  expect(clay(w)).toBe(13);
});
it('the leaves on the way sound as he flies by, each a little higher than the last', () => {
  const w = alone(roots.level, 55.4, roots.TOP),
    said = hear(w, 4, { x: 1, squash: true }, (q) => q.hero.u > roots.JUMP1[0] - 0.3);
  said.push(...hear(w, 1.6, { x: 1, jump: true }));
  const notes = said.filter((e) => e.type === 'ring').map((e) => e.n!);
  expect(notes.length).toBe(3);
  expect(notes).toEqual([...notes].sort((a, b) => a - b));
});
