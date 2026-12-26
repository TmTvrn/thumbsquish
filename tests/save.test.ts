import { describe, expect, it } from 'vitest';
import { achieved, cards } from '../src/journey/progress';
import { createWorld, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { World } from '../src/core/world';
import { JOURNEY_PINCHES } from '../src/rules/tuning';
import { journey } from '../src/journey/level';
import { comeBack } from '../src/rules/hero/trouble';
import { mindOf } from '../src/rules/mind';
import { KEY, readSave, resume, stampedOff, writeSave, type Store } from '../src/journey/save';
import * as canyon from '../src/journey/places/canyon/level';
import * as cave from '../src/journey/places/cave/level';
import * as shore from '../src/journey/places/shore/level';

const memory = (text?: string): Store => {
  const m = new Map<string, string>(text === undefined ? [] : [[KEY, text]]);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const NOTHING = { place: null, stamped: 0, settings: {} };

describe('what is kept', () => {
  it('comes back as it was written, and one part does not wipe the others', () => {
    const s = memory();
    writeSave({ place: 'cave', stamped: 2 }, s);
    writeSave({ settings: { volume: 0.4, muted: true, shake: 0, rumble: false } }, s);
    expect(readSave(s)).toEqual({
      place: 'cave',
      stamped: 2,
      settings: { volume: 0.4, muted: true, shake: 0, rumble: false },
    });
  });
  it('ignores broken or old data, and storage that is missing or throws', () => {
    for (const t of ['', '{', 'null', '7', '{"place":"cave"}', '{"v":0,"place":"cave"}'])
      expect(readSave(memory(t))).toEqual(NOTHING);
    expect(readSave(memory('{"v":1,"place":"moon","stamped":99,"settings":{"volume":"x","muted":1}}'))).toEqual(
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
    resume(w, places, { place: 'cave', stamped: 4, settings: {} });
    for (let k = 0; k < 360; k++) step(w, noInput());
    expect(w.hero.shell).toBe('cave');
    expect(w.hero.u).toBeCloseTo(cave.level.from!.u, 1);
    expect(w.check.shell).toBe('cave');
    expect(w.hero.size).toBe(9);
    expect(stampedOff(w)).toBe(4);
    comeBack(w, mindOf(w)); // a respawn does not give the missing ones back
    expect(w.hero.size).toBe(9);
  });
  it('does not cost him the clay he threw and left lying in an earlier place', () => {
    const go = (w: World, secs: number, i: Partial<Input> = {}) => {
      for (let k = 0; k < secs * 120; k++) step(w, { ...noInput(), ...i });
    };
    const w = createWorld(journey(places)),
      s = memory();
    resume(w, places, { place: 'cave', stamped: 2, settings: {} });
    go(w, 0.5);
    for (let n = 0; n < 4; n++) {
      go(w, 0.05, { throw: true });
      go(w, 0.9);
    }
    expect(w.hero.size).toBe(JOURNEY_PINCHES - 6);
    Object.assign(w.hero, { u: cave.level.out!.u - 1.2, y: cave.level.out!.y + 0.1, on: null });
    for (let k = 0; k < 1200 && w.hero.shell === 'cave'; k++) step(w, { ...noInput(), x: 1 });
    expect(w.hero.shell).toBe('shore');
    writeSave({ place: w.hero.shell, stamped: stampedOff(w) }, s);
    const v = createWorld(journey(places));
    resume(v, places, readSave(s));
    go(v, 0.5);
    expect(v.hero.shell).toBe('shore');
    expect(v.hero.size).toBe(JOURNEY_PINCHES - 2);
  });
  it('gives him everything back from a save of the first kind, which did not know what had been stamped off', () => {
    const w = createWorld(journey(places));
    resume(w, places, readSave(memory('{"v":1,"place":"cave","pinches":9,"settings":{}}')));
    expect(w.hero.shell).toBe('cave');
    expect(w.hero.size).toBe(JOURNEY_PINCHES);
  });
  it('leaves him in the canyon when there is nothing to go on from', () => {
    const w = createWorld(journey(places));
    resume(w, places, NOTHING);
    expect(w.hero.shell).toBe('canyon');
    expect(w.chunks).toHaveLength(0);
  });
});
describe('what is kept of what he has done', () => {
  const memory = (t: string): Store => ({ getItem: () => t, setItem: () => {} });
  it('places, hollows, times and keys come back, and nonsense does not', () => {
    const s = readSave(
      memory(
        JSON.stringify({
          v: 1,
          place: 'roots',
          reached: ['canyon', 'moon', 'canyon', 4],
          prints: ['print-canyon1', '<b>', 'print-canyon1'],
          best: { canyon: 301.5, moon: 3, wax: -1 },
          settings: { music: 0.4, noises: 7, speed: 0.1, gentle: true, keys: { jump: 'KeyG', fly: 'KeyF' } },
        }),
      ),
    );
    expect(s.reached).toEqual(['canyon']);
    expect(s.prints).toEqual(['print-canyon1']);
    expect(s.best).toEqual({ canyon: 301.5 });
    expect(s.settings).toEqual({ music: 0.4, gentle: true, keys: { jump: 'KeyG' } });
  });
  it('a level shows the places up to where he has been, and its hollows', () => {
    const [canyon, wax] = cards({ place: 'feet', stamped: 0, settings: {}, prints: ['print-rope1'] }, 'feet');
    expect(canyon.places.map((p) => p.id)).toEqual(['canyon', 'steps', 'rope', 'feet']);
    expect(canyon.places.map((p) => p.found)).toEqual([0, 0, 1, 0]);
    expect(wax.places).toEqual([]);
  });
  it('the list of what was achieved', () => {
    const none = { place: null, stamped: 0, settings: {} };
    expect(achieved(none)).toEqual([]);
    expect(achieved({ ...none, done: { canyon: 9 } })).toEqual(['home_canyon']);
    expect(achieved({ ...none, done: { canyon: 13 }, prints: ['print-rope1'] })).toEqual([
      'home_canyon',
      'whole_canyon',
      'first_hollow',
    ]);
  });
});
