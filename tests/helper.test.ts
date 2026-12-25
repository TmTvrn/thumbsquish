import { describe, expect, it } from 'vitest';
import { createHelperState, stepHelperBeat, type Lesson } from '../src/journey/friends/helper/rules';

describe('Helper who becomes a wall drawing (B-17)', () => {
  it('leaps onto the wall when he approaches, splats flat, loops its moving drawing, and peels back when he leaves', () => {
    for (const lesson of ['spring', 'slam', 'throw', 'call'] as Lesson[]) {
      const s = createHelperState('canyon', 2, 0, lesson);
      expect(s.phase).toBe('wait');

      // Far away: waits on floor
      for (let i = 0; i < 6; i++) stepHelperBeat(s, 'canyon', -10);
      expect(s.phase).toBe('wait');
      expect(s.flat).toBe(0);

      // Hero approaches: leaps -> splats -> plays looping drawing
      const seen = new Set<string>();
      const frames = new Set<number>();
      for (let i = 0; i < 36; i++) {
        stepHelperBeat(s, 'canyon', 1.2);
        seen.add(s.phase);
        if (s.phase === 'draw') frames.add(s.frame);
      }
      expect(seen.has('leap'), lesson).toBe(true);
      expect(seen.has('splat'), lesson).toBe(true);
      expect(s.phase, lesson).toBe('draw');
      expect(s.flat, lesson).toBe(1);
      expect(frames.size, lesson).toBeGreaterThan(2);

      // Hero walks far away: peels back to wait
      for (let i = 0; i < 24; i++) stepHelperBeat(s, 'canyon', 15);
      expect(s.phase, lesson).toBe('wait');
      expect(s.flat, lesson).toBe(0);
    }
  });
});
