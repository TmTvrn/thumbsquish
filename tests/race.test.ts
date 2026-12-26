import { describe, expect, it } from 'vitest';
import type { World } from '../src/core/world';
import { at, createRace, readRun } from '../src/journey/race';

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
/** Through roots at this speed, and out into drips. */
function run(s: ReturnType<typeof store>, speed: number, from = 'roots', to = 'drips') {
  const race = createRace(s),
    w = { t: 0, flags: {}, hero: { shell: from, u: 0, y: 0, squash: 0, size: 13 } } as unknown as World;
  race.watch(w);
  while (w.hero.u < 30) {
    w.t += 1 / 60;
    w.hero.u += speed / 60;
    race.watch(w);
  }
  w.hero.shell = to;
  race.watch(w);
  return { race, w };
}
describe('his best round', () => {
  it('is kept, and only a quicker one takes its place', () => {
    const s = store();
    run(s, 3);
    expect(readRun('roots', s)!.secs).toBeCloseTo(10, 1);
    run(s, 2);
    expect(readRun('roots', s)!.secs).toBeCloseTo(10, 1);
    run(s, 5);
    expect(readRun('roots', s)!.secs).toBeCloseTo(6, 1);
    expect(createRace(s).times()).toEqual({ roots: 6 });
  });
  it('is where he was at that time, and gone when it is through', () => {
    const s = store();
    run(s, 3);
    const r = readRun('roots', s)!;
    expect(at(r, 5)!.u).toBeCloseTo(15, 0);
    expect(at(r, 5)!.size).toBe(13);
    expect(at(r, 11)).toBeNull();
  });
  it('does not count when he goes back', () => {
    const s = store();
    run(s, 3, 'drips', 'roots');
    expect(s.m.size).toBe(0);
  });
  it('leaves out what is broken', () => {
    for (const bad of [
      '{',
      '{"v":1,"secs":4,"path":[1,2]}',
      '{"v":1,"secs":4,"path":[1,2,null]}',
      '{"v":0,"secs":4,"path":[1,2,3]}',
    ])
      expect(readRun('roots', { getItem: () => bad })).toBeNull();
  });
});
