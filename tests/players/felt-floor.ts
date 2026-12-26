/** The ground under a spot, so that nobody is set down in a stone. */
import type { Stretch } from '../../src/journey/level/stretch';
export const floorOf = (level: Stretch, u: number, y: number): number => {
  let best = y,
    near = 1.6;
  for (const l of level.shell.ledges)
    for (let k = 1; k < l.path.length; k++) {
      const [a, b] = [l.path[k - 1], l.path[k]];
      if (u < a[0] || u > b[0]) continue;
      const at = a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
      if (Math.abs(at - y) < near) [best, near] = [at, Math.abs(at - y)];
    }
  return best + 0.02;
};
