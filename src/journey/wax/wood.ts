/** The old wood that can be eaten (places/gnaw): many pieces for the rules, one soft body for the eye. Whoever has some says so here: known(blocks). */
import type { Block } from '../../core/level';

const ALL: Block[] = [];
export const known = (some: Block[]) => {
  for (const b of some) if (!ALL.includes(b)) ALL.push(b);
};
/** How far inside the whole body a point lies, seen from the side (0 at its edge, at most 1.2); what lies below does not count, it stands on something. */
export function inWood(x: number, y: number): number {
  const E = 0.08,
    is = (u: number, v: number) => ALL.some((b) => u > b.u0 - E && u < b.u1 + E && v > b.y0 - E && v < b.y1 + E);
  let d = 1.2;
  for (let k = 0; k < 6; k++) {
    const c = Math.cos((k * Math.PI) / 5),
      s = Math.sin((k * Math.PI) / 5);
    for (let r = 0; r < d; r += 0.15)
      if (!is(x + c * r, y + s * r)) {
        d = r;
        break;
      }
  }
  return d;
}
