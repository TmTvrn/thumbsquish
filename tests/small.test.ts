import { describe, expect, it } from 'vitest';
import { createSmallState, stepSmallBeat, type SmallSpot } from '../src/journey/life/small/rules';

const SPOTS: SmallSpot[] = [
  { x: 0, y: 0, z: -0.4, kind: 'stack' },
  { x: 3, y: 0, z: -0.6, kind: 'flyer', toX: 6.5, toY: 1.0 },
  { x: 7, y: 0, z: -0.3, kind: 'jumper' },
  { x: 10, y: 0, z: -0.5, kind: 'glow' },
];

describe('small grey-lump creatures (B-8)', () => {
  it('notice him before he arrives, perform their one act, and settle after', () => {
    const items = createSmallState(SPOTS);
    expect(items).toHaveLength(6); // 3 stack discs + flyer + jumper + glow

    // Far away: all rest
    stepSmallBeat(items, { x: -12, y: 0, vx: 0, chunks: [] });
    expect(items.every((c) => c.phase === 'rest')).toBe(true);

    // Approach stack: notices first, then tumbles on bump, then restacks
    stepSmallBeat(items, { x: -2.2, y: 0, vx: 2, chunks: [] });
    expect(items[0].phase).toBe('notice');
    stepSmallBeat(items, { x: -0.5, y: 0, vx: 3, chunks: [] });
    expect(items[0].phase).toBe('act');
    for (let i = 0; i < 36; i++) stepSmallBeat(items, { x: -10, y: 0, vx: 0, chunks: [] });
    expect(items[0].phase).toBe('rest');

    // Flyer: notices, glides ahead to toX, waits in after
    const flyer = items.find((c) => c.kind === 'flyer')!;
    stepSmallBeat(items, { x: 0.2, y: 0, vx: 2, chunks: [] });
    expect(flyer.phase).toBe('notice');
    stepSmallBeat(items, { x: 2.2, y: 0, vx: 2, chunks: [] });
    expect(flyer.phase).toBe('act');
    for (let i = 0; i < 16; i++) stepSmallBeat(items, { x: 2.2, y: 0, vx: 0, chunks: [] });
    expect(flyer.phase).toBe('after');
    expect(flyer.x).toBeCloseTo(6.5, 1);

    // Jumper: notices then vaults up
    const jumper = items.find((c) => c.kind === 'jumper')!;
    stepSmallBeat(items, { x: 4.5, y: 0, vx: 2, chunks: [] });
    expect(jumper.phase).toBe('notice');
    stepSmallBeat(items, { x: 6.1, y: 0, vx: 2, chunks: [] });
    expect(jumper.phase).toBe('act');
    stepSmallBeat(items, { x: 6.1, y: 0, vx: 2, chunks: [] });
    expect(jumper.y).toBeGreaterThan(0.2);

    // Glow lump: shyly dims beside him, brightens after
    const glow = items.find((c) => c.kind === 'glow')!;
    stepSmallBeat(items, { x: 7.2, y: 0, vx: 2, chunks: [] });
    expect(glow.phase).toBe('notice');
    stepSmallBeat(items, { x: 9.2, y: 0, vx: 1, chunks: [] });
    expect(glow.glow).toBeLessThan(0.3);
    for (let i = 0; i < 18; i++) stepSmallBeat(items, { x: 2, y: 0, vx: 0, chunks: [] });
    expect(glow.glow).toBeGreaterThan(0.8);
  });

  it('reacts to thrown clay chunks with finite transforms', () => {
    const items = createSmallState(SPOTS);
    stepSmallBeat(items, { x: -12, y: 0, vx: 0, chunks: [{ x: 7.1, y: 0.2, vx: 4, vy: 0 }] });
    const jumper = items.find((c) => c.kind === 'jumper')!;
    expect(jumper.phase).toBe('act');
    for (const c of items) {
      expect([c.x, c.y, c.rot, c.sx, c.sy, c.sz, c.glow].every(Number.isFinite)).toBe(true);
    }
  });
});
