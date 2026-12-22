import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim';
import { noInput, type Input, type World } from '../src/types';
import { journey } from '../src/world/journey';
import { addMass, massOf, HEART, MASS } from '../src/world/mass';
import { FULL, WHOLE } from '../src/sim/tune';
import * as canyon from '../src/world/canyon/level';
import * as cave from '../src/world/cave/level';
import * as shore from '../src/world/shore/level';
const all = [['canyon', canyon, -4], ['cave', cave, -3.6], ['shore', shore, -3.9]] as const, places = all.map(([id, l, u]) => ({ id, shell: l.shell, things: l.things, zones: [], doors: [], start: { u, y: 0.1 } }));
const fresh = (from = 0): World => { const w = createWorld(journey(places.slice(from))); addMass(w, places[from].id, places[from].start.u + 1.6, 0.1); return w; };
/** Behind it, and push: a jump back over it when he is on the wrong side, a hop when nothing moves. */
const pusher = () => { let stuck = 0, last = 0, hop = 0; return (w: World): Input => { const h = w.hero, m = massOf(w), i = noInput(); if (h.shell !== m.shell) { i.x = 1; return i; } if (m.x < h.u + 0.2) { i.x = -1; if (h.on || h.vy > 0) i.jump = true; return i; } i.x = 1; stuck = Math.abs(h.u - last) < 0.002 ? stuck + 1 : 0; last = h.u; if (stuck > 90) { hop = 30; stuck = 0; } if (hop-- > 0) i.jump = true; return i; }; };
const play = (w: World, secs: number, see?: (w: World) => void) => { const p = pusher(), said: string[] = []; for (let k = 0; k < secs * 120 && massOf(w).home < 1; k++) { step(w, p(w)); for (const e of w.events) said.push(e.type); see?.(w); w.events = []; } return said; };
describe('his mass', () => {
  it('can be pushed from the canyon all the way into the cup', () => { const w = fresh(), at: string[] = []; const said = play(w, 90, (q) => { if (at[at.length - 1] !== massOf(q).shell) at.push(massOf(q).shell); }); console.log('home after', w.t.toFixed(1), 's', at.join(' > ')); expect(at).toEqual(['canyon', 'cave', 'shore']); expect(said).toContain('home'); expect(massOf(w).home).toBe(1); });
  it('never ends up inside the ground, off the map or not a number', () => { for (let seed = 1; seed < 9; seed++) { const w = fresh(seed % 3); let r = seed * 7919, i = noInput(); for (let k = 0; k < 40 * 120; k++) { if (k % 30 === 0) { r = (r * 48271) % 2147483647; i = { ...noInput(), x: ((r >> 3) % 3) - 1 || 1, jump: (r >> 6) % 3 === 0, squash: (r >> 9) % 7 === 0, throw: (r >> 12) % 9 === 0 }; } step(w, i); w.events = []; const m = massOf(w); expect(Number.isFinite(m.x + m.y + w.hero.u + w.hero.y)).toBe(true); expect(Math.abs(m.x)).toBeLessThan(20); expect(m.y).toBeGreaterThan(-9); } } });
});

/** All the clay there is: in him, in the lump, and lying about. */
const clay = (w: World) => { const m = massOf(w); return (w.hero.size === WHOLE ? FULL : w.hero.size) + m.clay + w.lumps.length; };
const run = (w: World, secs: number, i: Partial<Input> = {}, see?: (w: World) => void) => { const said: string[] = []; for (let k = 0; k < secs * 120; k++) { step(w, { ...noInput(), ...i }); for (const e of w.events) said.push(e.type); w.events = []; see?.(w); } return said; };
const whole = () => { const w = createWorld(journey(places)); addMass(w, 'canyon', -4, 0.1, true); run(w, 0.4); return w; };
const apart = () => { const w = fresh(); run(w, 0.4); return w; };
describe('it is all him', () => {
  it('starts on him, is thrown off, further when he winds up, and goes back on', () => {
    const far = (hold: number) => { const w = whole(); run(w, hold, { throw: true }); const said = run(w, 1.6); expect(said).toContain('heave'); expect(w.hero.size).toBe(FULL); return massOf(w).x - w.hero.u; };
    const a = far(0.05), b = far(0.9); console.log('heaved', a.toFixed(2), b.toFixed(2)); expect(a).toBeGreaterThan(1); expect(b).toBeGreaterThan(a + 1);
    const w = whole(); run(w, 0.05, { throw: true }); run(w, 1); const m = massOf(w); while (m.x - w.hero.u > 1.1) run(w, 0.02, { x: 1 }); const said = run(w, 0.5, { call: true }); expect(said).toContain('wear'); expect(w.hero.size).toBe(WHOLE); expect(clay(w)).toBe(FULL + MASS);
  });
  it('a pinch thrown at it goes back in; a chunk bitten out of it makes him bigger; nothing is lost', () => {
    const w = apart(); expect(w.hero.size).toBe(FULL); const said: string[] = []; for (let n = 0; n < 4; n++) { said.push(...run(w, 0.05, { throw: true })); said.push(...run(w, 0.8)); } expect(said.filter((e) => e === 'merge').length).toBeGreaterThan(1); expect(w.hero.size).toBe(1); expect(clay(w)).toBe(FULL + MASS);
    expect(run(w, 0.3, { throw: true })).toContain('empty'); run(w, 0.2); run(w, 0.05, { call: true }); run(w, 2); while (massOf(w).x - w.hero.u > 1.2) run(w, 0.02, { x: 1 }); const ate = run(w, 2.5, { call: true }); expect(ate).toContain('bite'); expect(ate).toContain('absorb'); expect(ate).not.toContain('call'); expect(w.hero.size).toBe(WHOLE); expect(clay(w)).toBe(FULL + MASS); expect(massOf(w).clay).toBeGreaterThanOrEqual(HEART);
  });
  it('wound up, he throws much further, and an empty hand does not whistle', () => {
    const reach = (hold: number) => { const w = apart(); massOf(w).x = -12; w.hero.u = -4; let most = 0; run(w, hold, { throw: true }); run(w, 1.5, {}, (q) => { for (const l of q.lumps) most = Math.max(most, l.u - q.hero.u); }); return most; }; const a = reach(0.05), b = reach(0.8); console.log('thrown', a.toFixed(2), b.toFixed(2)); expect(b).toBeGreaterThan(a * 2);
  });
  it('gives him back a little, and everything when jump is held: before, during or a moment after', () => {
    const top = (from: number, to: number) => { const w = apart(), m = massOf(w); Object.assign(w.hero, { u: m.x, y: m.y + 1.95, vx: 0, vy: 0, on: null, mode: 'air' }); let hit = -1, most = 0, t = 0; for (let k = 0; k < 300; k++) { const i = noInput(); i.jump = hit >= 0 ? t - hit > from && t - hit < to : from < 0 && w.hero.vy < -5; step(w, i); t += 1 / 120; for (const e of w.events) if (e.type === 'dip' && hit < 0) hit = t; w.events = []; if (hit >= 0) most = Math.max(most, w.hero.y - m.y); if (hit >= 0 && t - hit > 1) break; } return most; };
    const low = top(9, 9), before = top(-1, 1), during = top(0.05, 1), late = top(0.17, 1); console.log('bounce', low.toFixed(2), before.toFixed(2), during.toFixed(2), late.toFixed(2)); expect(low).toBeLessThan(3.4); for (const q of [before, during, late]) expect(q).toBeGreaterThan(low + 2.2);
  });
  it('whole, he can walk it all the way home too', () => { const w = whole(); let stuck = 0, last = 0, t = 0; while (massOf(w).home < 1 && t++ < 90 * 120) { const h = w.hero; stuck = Math.abs(h.u - last) < 0.002 ? stuck + 1 : 0; last = h.u; step(w, { ...noInput(), x: 1, jump: stuck > 60 }); if (stuck > 100) stuck = 0; w.events = []; } console.log('whole, home after', (t / 120).toFixed(1), w.hero.shell, w.hero.u.toFixed(2)); expect(massOf(w).home).toBe(1); });
});
