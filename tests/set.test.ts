/** The move of level four: he sets (src/rules/hero/set.ts). On a little strip of its own. */
import { describe, expect, it } from 'vitest';
import { createWorld, hurt, step } from '../src/rules';
import { noInput, type Input } from '../src/core/input';
import type { Block, Ledge, ThingDef } from '../src/core/level';
import type { World } from '../src/core/world';
import { land, ledge, wall } from '../src/journey/level/stretch';
import { JOURNEY_RULES } from '../src/rules/tuning';

const strip = (o: { ledges?: Ledge[]; blocks?: Block[]; things?: ThingDef[]; u?: number; y?: number } = {}) =>
  createWorld({
    id: 'strip',
    name: '',
    start: { shell: 's', u: o.u ?? 0, y: o.y ?? 0.05 },
    shells: { s: land('s', { ledges: o.ledges ?? [ledge('floor', [[-30, 0], [40, 0]])], blocks: o.blocks ?? [] }) }, // prettier-ignore
    doors: [],
    things: o.things ?? [white(0, 40)],
    zones: [],
    rules: JOURNEY_RULES,
  });
const white = (u: number, w: number, y = 0, more: Partial<ThingDef> = {}): ThingDef => ({ id: `white${u}`, kind: 'white', shell: 's', u, y, w, ...more }); // prettier-ignore
const run = (w: World, secs: number, i: Partial<Input> = {}, till?: () => boolean) => {
  const said: string[] = [];
  for (let k = 0; k < secs * 120 && !till?.(); k++) {
    step(w, { ...noInput(), ...i });
    said.push(...w.events.map((e) => e.type));
    w.events = [];
  }
  return said;
};
const setNow = (w: World, i: Partial<Input> = {}) => run(w, 6, i, () => w.hero.set > 0);

describe('setting', () => {
  it('is heard and seen coming for more than a second, and moving keeps it off longer', () => {
    const still = strip(),
      said = setNow(still);
    expect(said.filter((e) => e === 'frost').length).toBe(4);
    expect(still.t).toBeGreaterThan(1.3);
    const moving = strip({ u: -15 });
    setNow(moving, { x: 1 });
    expect(moving.t).toBeGreaterThan(still.t * 1.8);
  });
  it('is cracked off by pressing flat', () => {
    const w = strip();
    run(w, 1.4);
    const g = w.hero.glaze;
    run(w, 0.2, { squash: true });
    expect(w.hero.glaze).toBeLessThan(g - 0.4);
  });
  it.each([13, 8, 4, 1])('sends whoever is running sliding on, faster and far, with %i pinches', (size) => {
    const w = strip({ things: [white(-18, 23)], u: -28 });
    w.hero.size = size;
    setNow(w, { x: 1 });
    const u = w.hero.u;
    expect(w.hero.set).toBeGreaterThan(0);
    expect(Math.abs(w.hero.vx)).toBeGreaterThan(4);
    run(w, 4, {}, () => !w.hero.set);
    expect(w.hero.u - u).toBeGreaterThan(5);
    expect(w.hero.glaze).toBe(0);
  });
  it('nothing hurts him while it lasts', () => {
    const w = strip();
    setNow(w);
    hurt(w, 1);
    expect(w.hero.size).toBe(13);
    expect(w.hero.mode).not.toBe('hurt');
  });
  it.each([13, 5, 1])('jump bursts it at once, half again as high as anything else he can do (%i)', (size) => {
    const high = (sets: boolean) => {
      const w = strip();
      w.hero.size = size;
      let top = 0;
      if (sets) setNow(w);
      else run(w, 0.2);
      run(w, 0.05);
      run(w, 1.2, { jump: true }, () => ((top = Math.max(top, w.hero.y)), false));
      return top;
    };
    expect(high(true)).toBeGreaterThan(high(false) * 1.6);
  });
  it('goes through brittle floors, one after the other, and lands standing', () => {
    const shelf = (id: string, y: number) => ledge(id, [[-3, y], [3, y]], { brittle: true }), // prettier-ignore
      w = strip({
        ledges: [ledge('top', [[-9, 8], [-3, 8]]), shelf('a', 6), shelf('b', 4), shelf('c', 2), ledge('floor', [[-9, 0], [9, 0]])], // prettier-ignore
        things: [white(-6, 5, 8)],
        u: -8,
        y: 8.05,
      });
    run(w, 1.2);
    const said = [...setNow(w, { x: 1 }), ...run(w, 3)];
    expect(said.filter((e) => e === 'shatter')).toHaveLength(3);
    expect(w.hero.on).toBe('floor');
    expect(w.hero.size).toBe(13);
  });
  it('standing still on one, he goes through it by coming down with all his weight', () => {
    const w = strip({ ledges: [ledge('a', [[-3, 2], [3, 2]], { brittle: true }), ledge('floor', [[-9, 0], [9, 0]])], things: [white(0, 4, 2)], y: 2.05 }); // prettier-ignore
    setNow(w);
    expect(w.hero.on).toBe('a');
    expect(run(w, 1.5, { squash: true })).toContain('shatter');
    expect(w.hero.on).toBe('floor');
  });
  it('soft, he only makes them ring', () => {
    const w = strip({ ledges: [ledge('a', [[-3, 0], [3, 0]], { brittle: true })], things: [], y: 3 }); // prettier-ignore
    expect(run(w, 2, { squash: true })).toContain('hollow');
    expect(w.hero.on).toBe('a');
  });
  it('comes back off shell, and off the end of a slope he flies on the way it pointed', () => {
    const w = strip({ blocks: [{ ...wall('pearl', 6, 7, 0, 3), clay: 'glazed' }], things: [white(0, 9)] });
    run(w, 1.35);
    setNow(w, { x: 1 });
    run(w, 1.5);
    expect(w.hero.vx).toBeLessThan(-2);
    const v = strip({
      ledges: [ledge('ramp', [[-9, 6], [-4, 6], [2, 1], [4, 1.2], [6, 2.4]], { clay: 'glazed' }), ledge('far', [[8, 0], [30, 0]])], // prettier-ignore
      things: [white(-7, 6, 6)],
      u: -7,
      y: 6.05,
    });
    run(v, 1.3);
    let top = 0;
    run(v, 4, { x: 1 }, () => ((top = Math.max(top, v.hero.u > 6 ? v.hero.y : 0)), v.hero.on === 'far'));
    expect(top).toBeGreaterThan(3.2);
    expect(v.hero.on).toBe('far');
    expect(v.hero.u).toBeGreaterThan(11);
  });
  it('sets his clay too, until he calls it', () => {
    const w = strip({ things: [white(4, 4)] });
    run(w, 0.05, { throw: true });
    run(w, 2);
    expect(w.chunks[0].china).toBe(true);
    run(w, 0.05, { call: true });
    run(w, 2);
    expect(w.hero.size).toBe(13);
  });
});
