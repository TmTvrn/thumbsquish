/**
 * Who lives where: the small ones (small/) in each place, always beside his way, never on it (|z| > 0.6), and never where something has to be read.
 * They carry on with their own day; he only passes through it.
 */
import type { SmallSpot } from './small/rules';
export type Where = 'canyon' | 'feet' | 'chase' | 'climb' | 'shore';
const at = (kind: SmallSpot['kind'], x: number, y: number, z: number, seed: number): SmallSpot => ({
  kind,
  x,
  y,
  z,
  seed,
});
export const CROWD: Record<Where, SmallSpot[]> = {
  // the first pile stands where he learns to walk; the next one is across the bridge
  canyon: [at('stack', -1.5, 0.02, -0.95, 3), at('jumper', 0.6, 0, -0.95, 8)],
  feet: [
    at('jumper', -4.2, 0, -1.1, 5),
    at('stack', 2.6, 0, -1.1, 9),
    at('jumper', 14.2, 0, -1.15, 12),
    at('stack', 15.6, 0, -1.2, 4),
  ],
  // they notice it too, and later than he does
  chase: [
    at('jumper', 21.6, 0, -1.1, 2),
    at('stack', 27.4, 0, -1.1, 6),
    at('jumper', 44, 0, -1.1, 11),
    at('stack', 72.2, 0, -1.1, 15),
    at('jumper', 86.6, 0, -1.1, 7),
  ],
  climb: [
    at('glow', 0.6, 0, -0.9, 4),
    { ...at('flyer', 10.6, 4.1, -1.3, 6), toX: 7.6, toY: 6.9 },
    at('glow', 4.4, 10.6, -0.95, 9),
  ],
  shore: [at('glow', -3.4, 0.02, -0.95, 3), at('glow', 14.2, 1.2, -1.05, 8)],
};
