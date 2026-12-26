/** The Copper Grove: a step for as long as it rings, and a mouth that spits. */
import { expect, it } from 'vitest';
import * as gongs from '../src/journey/places/gongs/level';
import { ringLeft } from '../src/journey/wax/leaf';
import { YAWN } from '../src/journey/wax/shells';
import { callAll, go, to } from './players/hands';
import { solve, toss } from './players/gongs';
import { hopTo, pull } from './players/pulling';
import { alone, clay, everBy, hear, SIZES } from './waxbox';

const at = (u: number, y: number, size = 13) => alone(gongs.level, u, y, size);

it.each(SIZES)('can be done with %i pinches', (size) => {
  const w = at(-7, 0, size);
  expect(solve(w)).toBe(true);
  expect(clay(w)).toBe(size);
});
it('a shell yawns for more than half a second before it shuts', () => {
  const w = at(-1.4, 0);
  toss(w, 1, (q) => ringLeft(q, 'gongsa') > 1);
  const said = hear(w, 6).filter((e) => e.type === 'wax'),
    t = (id: string) => said.find((e) => e.id === id)!.t;
  expect(t('shut') - t('yawn')).toBeGreaterThan(0.8);
  expect(YAWN).toBeGreaterThan(0.8);
});
it('whoever is still on it is chewed, and put back where he came from, whole', () => {
  const w = at(-1.4, 0);
  toss(w, 1, (q) => ringLeft(q, 'gongsa') > 1);
  to(w, 4.7);
  hopTo(w, 6.7);
  expect(w.hero.on).toBe('gongs1');
  const said = hear(w, 8, {}, (q) => q.hero.on === 'gongsfloor');
  expect(said.map((e) => e.id)).toEqual(expect.arrayContaining(['yawn', 'chew', 'spit']));
  expect(w.hero.on).toBe('gongsfloor');
  callAll(w);
  expect(clay(w)).toBe(13);
});
it('one pinch does not ring long enough for the chasm; and he falls soft, and gets out again', () => {
  const w = at(10.8, gongs.B1.y);
  toss(w, 1, (q) => ringLeft(q, 'gongsb') > 1);
  to(w, 16.6);
  for (const u of [19.7, 23.3, 26.9]) if (w.hero.on !== 'gongsfloor' && w.hero.y > 2) hopTo(w, u);
  go(w, 4, {}, (q) => q.hero.on === 'gongsb1' || q.hero.y < 1);
  expect(w.hero.u).toBeLessThan(gongs.B2.u0);
});
it.each(SIZES)('out of the hollow under the bank there is a way: %i pinches', (size) => {
  const w = at(33.9, gongs.NOOK.y, size);
  go(w, 1, { squash: true });
  expect(w.prints).toEqual(['print-gongs1']);
  for (let n = 0; n < 5 && w.hero.y < gongs.B2.y - 0.1; n++) {
    to(w, 31.6);
    go(w, 1, { x: 1, jump: true }, (q) => ringLeft(q, 'gongsd') > 0);
    go(w, 1, {}, (q) => !!q.hero.on);
    to(w, 29.3);
    hopTo(w, 27.3);
    hopTo(w, 30.9);
  }
  expect(w.hero.on).toBe('gongsb2');
});
it('the shell that lies on its back spits him up to where nobody can jump', () => {
  const w = at(44, gongs.B2.y);
  w.things.find((q) => q.def.id === 'gongsc')!.data.left = 6;
  go(w, 0.4);
  for (const u of [46.2, 48.2, 46, 43.5]) hopTo(w, u);
  expect(w.hero.on).toBe('gongs3d');
  hear(w, 7, {}, (q) => q.hero.on === 'gongsperch');
  expect(w.hero.on).toBe('gongsperch');
  to(w, 40.4);
  go(w, 1, { squash: true });
  expect(w.prints).toEqual(['print-gongs2']);
});
it('the great one wakes only when both ring, and then it stays awake', () => {
  const w = at(54, gongs.B3.y);
  pull(w, 70, (q) => q.hero.u > gongs.B3.u1 - 0.2);
  go(w, 1, { x: 1 }, (q) => q.hero.u > 67);
  go(w, 2, { x: 1 }, (q) => !!q.hero.on);
  expect(gongs.greatAwake(w)).toBe(false);
  // and there is a way back over
  to(w, 70.4);
  hopTo(w, 68.1);
  hopTo(w, 65.6);
  expect(w.hero.on).toBe('gongsb3');
  for (const id of ['gongse', 'gongsf']) w.things.find((q) => q.def.id === id)!.data.left = 2;
  go(w, 4);
  expect(gongs.greatAwake(w)).toBe(true);
});
it('asleep, nothing here is a way: jumping about gets nobody over the chasm or out of the last bank', () => {
  expect(everBy(() => at(16, gongs.B1.y, 1), (w) => w.hero.u > gongs.B2.u0 && !w.flags['open-gongs2a'] && w.hero.y > 3, { tries: 20, secs: 8 })).toBe(false); // prettier-ignore
  expect(
    everBy(
      () => at(78, gongs.B4.y),
      (w) => w.hero.y > gongs.LAST.y - 0.5,
      { tries: 20 },
    ),
  ).toBe(false);
}, 60000);
