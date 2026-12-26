/** In grey: what only the second level has. Copper is green-blue here, so that nobody takes it for clay or wax. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { ROPE } from '../places/grey-blocks';
import { LEAF } from './leaf';

export const COPPER = '#4f9484',
  /** while it rings */ LIT = '#e8b04a';
/** The leaves of a place, each on its stalk: they swing while they ring. Returns what to do once a picture. */
export function drawLeaves(kitOf, root: Group, w: World, shell: string, stalk = 5) {
  const all = w.things
    .filter((t) => t.def.kind === 'leaf' && t.shell === shell)
    .map((t) => {
      const g = new Group(),
        K = kitOf(g),
        at = [0, stalk, 0];
      root.add(g);
      K.rope([[0, 0, 0], at], 0.045);
      const plate = (color) =>
        K.slab(color, [[0, -1.45], [0.62, -0.75], [0.5, 0], [0, 0.12], [-0.5, 0], [-0.62, -0.75]], -0.3, -0.42, [], { bevel: 0.05 }); // prettier-ignore
      for (const m of g.children) m.position.y += 0;
      const still = plate(COPPER),
        lit = plate(LIT);
      lit.visible = false;
      return { t, g, still, lit };
    });
  void ROPE;
  return (_: World, f: Frame) => {
    for (const { t, g, still, lit } of all) {
      const left = t.data.left ?? 0,
        since = f.beat / 12,
        a = left > 0 ? 0.24 * Math.min(1, left / 2) * Math.cos(since * 14) : 0.02 * Math.sin(since * 1.3 + t.u);
      g.position.set(t.u, t.y + LEAF.h, 0);
      g.rotation.z = a;
      // the light on it goes by fits and starts before it is over
      lit.visible = left > 0 && (left > 1 || f.beat % 3 !== 0);
      still.visible = !lit.visible;
    }
  };
}
