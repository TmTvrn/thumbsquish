import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { settings } from '../src/core/settings';
import { controlsFor, JOBS } from '../src/journey/controls';
import { LANGUAGES, say, WORDS } from '../src/journey/words';

afterEach(() => void (settings.lang = ''));
const gaps = (text: string) => [...text.matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join(); // prettier-ignore

describe('the few words', () => {
  it('are there in every language, with the same gaps', () => {
    for (const [english, row] of Object.entries(WORDS)) {
      expect(row, english).toHaveLength(LANGUAGES.length);
      for (const text of row) {
        expect(text.trim(), english).not.toBe('');
        expect(gaps(text), `${english}: ${text}`).toBe(gaps(english));
      }
    }
  });
  it('cover all that the panel says', () => {
    const src = ['menu', 'main', 'progress', 'controls'].map((f) => readFileSync(`src/journey/${f}.ts`, 'utf8')).join();
    for (const m of src.matchAll(/(?:say|button|check|slider|page|notice)\(\s*'((?:[^'\\]|\\.)+)'/g))
      if (m[1] !== '. . .') expect(WORDS, m[1]).toHaveProperty([m[1]]);
    for (const [, name] of JOBS) expect(WORDS).toHaveProperty([name]);
    settings.lang = 'en';
    for (const d of ['keys', 'pad', 'touch'] as const)
      for (const [a, b] of controlsFor(d)) {
        expect(WORDS).toHaveProperty([a]);
        settings.lang = 'ja';
        expect(say(b), b).not.toBe(d === 'keys' ? a : '');
        settings.lang = 'en';
      }
  });
  it('put the numbers where they belong', () => {
    settings.lang = 'ja';
    expect(say('{0} of {1} came home', 7, 13)).toBe('13のうち7が帰宅');
    settings.lang = 'xx';
    expect(say('Go on')).toBe('Go on');
  });
});
