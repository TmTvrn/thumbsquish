import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim';
import { noInput, type Input, type World } from '../src/types';
import { journey } from '../src/world/journey';
import { addMass, massOf } from '../src/world/mass';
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
