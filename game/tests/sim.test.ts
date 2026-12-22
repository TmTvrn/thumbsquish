import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim';
import { noInput, type Input } from '../src/types';
import { pot } from '../src/level/pot';

const run = (w: ReturnType<typeof createWorld>, s: number, i: Partial<Input> = {}) => { const ev: string[] = []; for (let n = 0; n < s * 120; n++) { step(w, { ...noInput(), ...i }); ev.push(...w.events.map((e) => e.type)); w.events.length = 0; } return ev; };

describe('the first physics', () => {
  it('lands on the pan and runs', () => { const w = createWorld(pot); run(w, 0.5); expect(w.hero.on).toBe('pan'); const u = w.hero.u; run(w, 1, { x: 1 }); expect(w.hero.u - u).toBeGreaterThan(0.5); });
  it('jumps about as high as it says', () => { const w = createWorld(pot); run(w, 0.5); let top = 0; for (let n = 0; n < 120; n++) { step(w, { ...noInput(), jump: true }); top = Math.max(top, w.hero.y); } expect(top).toBeGreaterThan(2.2); expect(top).toBeLessThan(2.5); });
  it('throws a step up and stands on it, then calls it home', () => {
    const w = createWorld(pot); run(w, 0.5); run(w, 0.1, { throw: true, y: 1 }); run(w, 0.8, {}); expect(w.hero.size).toBe(4); expect(w.lumps[0].state).toBe('stuck');
    expect(w.lumps[0].y).toBeGreaterThan(1.6); run(w, 0.05, { call: true }); run(w, 1.5); expect(w.hero.size).toBe(5); expect(w.lumps.length).toBe(0);
  });
});
