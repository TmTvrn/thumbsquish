/** Tests for A-35: begin-1 (The Squish Wake-Up in canyon/start.ts) and end-3 (Home in the Warm Cup in shore/ending.ts). */
import { describe, expect, it } from 'vitest';
import { createWorld, DT, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import { journey } from '../src/journey/level';
import { beginOpening, openingOf } from '../src/journey/level/opening';
import * as canyon from '../src/journey/places/canyon/level';
import { PEEL_AT, START_LEN, beginStart, startBeat, startOf } from '../src/journey/places/canyon/start';
import * as shore from '../src/journey/places/shore/level';
import { END_LEN, endBeat, endOf } from '../src/journey/places/shore/ending';
import { solveShore } from './shoreplayer';

const freshCanyon = () => createWorld(journey([canyon.level]));

const tickCanyon = (w: ReturnType<typeof freshCanyon>, secs: number, input: Partial<Input> = {}) => {
  const said: string[] = [];
  const steps = Math.round(secs / DT);
  for (let k = 0; k < steps; k++) {
    step(w, { ...noInput(), ...input });
    startBeat(w, DT);
    said.push(...w.events.map((e) => e.type));
    w.events = [];
  }
  return said;
};

const tickShore = (w: ReturnType<typeof freshCanyon>, secs: number, input: Partial<Input> = {}) => {
  const steps = Math.round(secs / DT);
  for (let k = 0; k < steps; k++) {
    step(w, { ...noInput(), ...input });
    endBeat(w, DT);
    w.events = [];
  }
};

describe('A-35 begin-1 (canyon/start.ts — The Squish Wake-Up)', () => {
  it('starts flat, peels up, looks around, eases into play over 10s, and costs no clay', () => {
    const w = freshCanyon();
    tickCanyon(w, 0.5);
    expect(startOf(w)).toBeGreaterThan(0);
    expect(w.hero.act).toBe('pressed');
    expect(w.hero.squash).toBe(1);
    expect(w.shot?.shell).toBe('canyon');
    expect(w.shot!.view).toBeLessThan(12);

    // Past peel moment: peels up and emits peel
    const peeled = tickCanyon(w, PEEL_AT);
    expect(peeled).toContain('peel');
    expect(w.hero.act).toBeNull();
    expect(w.hero.mode).not.toBe('held');

    // Run through the rest of the 10 seconds
    tickCanyon(w, START_LEN);
    expect(startOf(w)).toBe(0);
    expect(w.shot).toBeNull();
    expect(w.hero.look).toBeNull();
    expect(w.hero.size).toBe(w.hero.max);
    expect(w.hero.u).toBeGreaterThan(-4);
    expect(w.hero.u).toBeLessThan(-3.0);
  });

  it('is cut short immediately by any key', () => {
    const keys: Partial<Input>[] = [
      { x: 1 },
      { x: -1 },
      { jump: true },
      { squash: true },
      { throw: true },
      { call: true },
    ];
    for (const key of keys) {
      const w = freshCanyon();
      beginStart(w);
      tickCanyon(w, 0.4);
      expect(startOf(w)).toBeGreaterThan(0);
      expect(w.hero.act).toBe('pressed');

      const said = tickCanyon(w, 0.05, key);
      expect(startOf(w)).toBe(0);
      expect(w.shot).toBeNull();
      expect(w.hero.act).toBeNull();
      expect(w.hero.mode).not.toBe('held');
      expect(said).toContain('peel');
    }
  });

  it('never interferes when level/opening.ts is active', () => {
    const w = freshCanyon();
    beginOpening(w);
    tickCanyon(w, 0.5);
    expect(openingOf(w)).toBeGreaterThan(0);
    expect(startOf(w)).toBe(0);
  });
});

describe('A-35 end-3 (shore/ending.ts — Home in the Warm Cup)', () => {
  const solvedShore = () => {
    const w = createWorld(journey([shore.level]));
    expect(solveShore(w)).toBe(true);
    return w;
  };

  it('holds the warm cup tableau, glides wider, and finishes cleanly at 10s', () => {
    const w = solvedShore();
    tickShore(w, 1.0);
    expect(endOf(w)).toBeGreaterThan(0);
    expect(w.shot?.shell).toBe('shore');
    const closeView = w.shot!.view;

    // Pulls wider into the peaceful night shore tableau
    tickShore(w, 5.5);
    expect(endOf(w)).toBeGreaterThan(6);
    expect(w.shot!.view).toBeGreaterThan(closeView + 2);

    // Finishes cleanly by 10s
    tickShore(w, END_LEN);
    expect(endOf(w)).toBe(0);
    expect(w.shot).toBeNull();
  });

  it('is cut short immediately by any fresh key press', () => {
    const keys: Partial<Input>[] = [
      { x: 1 },
      { x: -1 },
      { jump: true },
      { squash: true },
      { throw: true },
      { call: true },
    ];
    for (const key of keys) {
      const w = solvedShore();
      tickShore(w, 0.8);
      expect(endOf(w)).toBeGreaterThan(0);
      expect(w.shot?.shell).toBe('shore');

      tickShore(w, 0.05, key);
      expect(endOf(w)).toBe(0);
      expect(w.shot).toBeNull();
    }
  });
});
