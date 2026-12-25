import { describe, expect, it } from 'vitest';
import {
  CLEAR_LANE_HALF,
  createLitterState,
  stepLitterBeat,
  type LitterHeap,
} from '../src/journey/life/litter';

const HEAPS: LitterHeap[] = [
  { x: 0, y: 0, z: 0.1, kind: 'crumb', count: 8, spread: 0.8, seed: 1 },
  { x: 2, y: 0, z: 0.55, kind: 'pebble', count: 8, spread: 0.7, seed: 2 },
  { x: 4, y: 0, z: -0.75, kind: 'skin', count: 6, spread: 0.6, seed: 3 },
  { x: 6, y: 0, z: -0.9, kind: 'pod', count: 6, spread: 0.7, seed: 4 },
];

describe('ground litter (B-22)', () => {
  it('places all four kinds in wind-swept heaps strictly outside the center walkable path', () => {
    const pieces = createLitterState(HEAPS);
    expect(pieces).toHaveLength(28);
    for (const p of pieces) {
      expect(Math.abs(p.z)).toBeGreaterThanOrEqual(CLEAR_LANE_HALF);
      expect([p.x, p.y, p.z, p.rx, p.ry, p.rz, p.scale].every(Number.isFinite)).toBe(true);
    }
  });

  it('rolls nearby crumbs and pebbles on twos when he runs past without entering the center lane', () => {
    const pieces = createLitterState(HEAPS),
      pebble = pieces.find((p) => p.kind === 'pebble')!,
      startX = pebble.x,
      startRz = pebble.rz;

    // Hero runs right past the pebble heap
    for (let i = 0; i < 6; i++) {
      stepLitterBeat(pieces, { x: pebble.x - 0.2, y: 0, vx: 3.5 }, 1 / 12);
    }
    expect(pebble.x).toBeGreaterThan(startX + 0.05);
    expect(pebble.rz).not.toBe(startRz);
    for (const p of pieces) {
      expect(Math.abs(p.z)).toBeGreaterThanOrEqual(CLEAR_LANE_HALF);
      expect([p.x, p.y, p.z, p.vx, p.vz, p.rx, p.ry, p.rz].every(Number.isFinite)).toBe(true);
    }
  });
});
