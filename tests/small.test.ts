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
      expect([c.x, c.y, c.rot, c.sx, c.sy, c.sz, c.glow, c.zOff].every(Number.isFinite)).toBe(true);
    }
  });

  it('freezes late and dodges out of a charging beast lane in four distinct ways (B-19)', () => {
    const items = createSmallState([
      { x: 5, y: 0, z: -0.4, kind: 'stack' },
      { x: 5, y: 0, z: -0.6, kind: 'flyer' },
      { x: 5, y: 0, z: -0.3, kind: 'jumper' },
      { x: 5, y: 0, z: -0.5, kind: 'glow' },
    ]);

    // Beast charging at x = 1 (4 units away): all freeze/tremble in notice, waiting late
    stepSmallBeat(items, { x: -10, y: 0, vx: 0, chunks: [], threat: { x: 1, y: 0, dir: 1, charging: true } });
    expect(items.every((c) => c.phase === 'notice')).toBe(true);

    // Beast closes to x = 3.2 (1.8 units away): all four dodge at the last split second
    stepSmallBeat(items, { x: -10, y: 0, vx: 0, chunks: [], threat: { x: 3.2, y: 0, dir: 1, charging: true } });
    expect(items.every((c) => c.phase === 'dodge')).toBe(true);

    // Step a few beats as beast barrels past at x = 6
    for (let i = 0; i < 4; i++) {
      stepSmallBeat(items, { x: -10, y: 0, vx: 0, chunks: [], threat: { x: 6, y: 0, dir: 1, charging: true } });
    }
    const stackTop = items.find((c) => c.kind === 'stack' && c.tier === 2)!,
      flyer = items.find((c) => c.kind === 'flyer')!,
      jumper = items.find((c) => c.kind === 'jumper')!,
      glow = items.find((c) => c.kind === 'glow')!;

    // Stack exploded apart sideways & out of lane
    expect(Math.abs(stackTop.x - stackTop.homeX)).toBeGreaterThan(0.5);
    expect(stackTop.zOff).toBeLessThan(-0.5);
    // Flyer zipped straight up high
    expect(flyer.y).toBeGreaterThan(2.5);
    // Jumper vaulted comically high & sideways
    expect(jumper.y).toBeGreaterThan(1.5);
    expect(jumper.zOff).toBeLessThan(-0.5);
    // Glow pancaked flat and snapped its light dark
    expect(glow.sy).toBeLessThan(0.35);
    expect(glow.glow).toBeLessThan(0.05);
    expect(glow.zOff).toBeLessThan(-0.5);
  });
});
