import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/rules';
import { noInput } from '../src/core/input';
import { journey } from '../src/journey/level';
import { comeBack } from '../src/rules/hero/trouble';
import { mindOf } from '../src/rules/mind';
import { KEY, pinchesOf, readSave, resume, writeSave, type Store } from '../src/journey/save';
import * as canyon from '../src/journey/places/canyon/level';
import * as cave from '../src/journey/places/cave/level';
import * as shore from '../src/journey/places/shore/level';

const memory = (text?: string): Store => {
  const m = new Map<string, string>(text === undefined ? [] : [[KEY, text]]);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const NOTHING = { place: null, pinches: null, settings: {} };

describe('what is kept', () => {
  it('comes back as it was written, and one part does not wipe the others', () => {
    const s = memory();
    writeSave({ place: 'cave', pinches: 11 }, s);
    writeSave({ settings: { volume: 0.4, muted: true, shake: 0, rumble: false } }, s);
    expect(readSave(s)).toEqual({
      place: 'cave',
      pinches: 11,
      settings: { volume: 0.4, muted: true, shake: 0, rumble: false },
    });
  });
  it('ignores broken or old data, and storage that is missing or throws', () => {
    for (const t of ['', '{', 'null', '7', '{"place":"cave"}', '{"v":0,"place":"cave"}'])
      expect(readSave(memory(t))).toEqual(NOTHING);
    expect(readSave(memory('{"v":1,"place":"moon","pinches":99,"settings":{"volume":"x","muted":1}}'))).toEqual(
      NOTHING,
    );
    const broken: Store = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
    };
    expect(readSave(broken)).toEqual(NOTHING);
    expect(() => writeSave({ place: 'cave' }, broken)).not.toThrow();
    expect(readSave(null)).toEqual(NOTHING);
  });
});

describe('going on where he was', () => {
  const places = [canyon.level, cave.level, shore.level];
  it('puts him at the way in, and the hole there does not take him back', () => {
    const w = createWorld(journey(places));
    resume(w, places, { place: 'cave', pinches: 9, settings: {} });
    for (let k = 0; k < 360; k++) step(w, noInput());
    expect(w.hero.shell).toBe('cave');
    expect(w.hero.u).toBeCloseTo(cave.level.from!.u, 1);
    expect(w.check.shell).toBe('cave');
    expect(w.hero.size).toBe(9);
    expect(pinchesOf(w)).toBe(9);
    comeBack(w, mindOf(w)); // a respawn does not give the missing ones back
    expect(w.hero.size).toBe(9);
  });
  it('counts what is still on its way home, not what lies about or was stamped off', () => {
    const w = createWorld(journey(places)),
      chunk = { shell: 'canyon', u: 0, y: 0, r: 0.2, vx: 0, vy: 0, t: 0, on: null };
    w.hero.size = 6;
    w.chunks.push(
      { ...chunk, id: 1, state: 'home', n: 3 },
      { ...chunk, id: 2, state: 'home' },
      { ...chunk, id: 3, state: 'stuck', n: 2 },
      { ...chunk, id: 4, state: 'taken' },
    );
    expect(pinchesOf(w)).toBe(10);
  });
  it('leaves him in the canyon when there is nothing to go on from', () => {
    const w = createWorld(journey(places));
    resume(w, places, NOTHING);
    expect(w.hero.shell).toBe('canyon');
    expect(w.chunks).toHaveLength(0);
  });
});
