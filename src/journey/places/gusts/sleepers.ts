/** In grey: the pores they breathe through, and the biggest of them, whose nose he stands on. It twitches, holds its breath, and sneezes. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { breathOf } from '../../felt/rules';
import { DARK } from '../grey-blocks';
import { GUSTS, NOSE, SNEEZE, sneezeOf } from './level';

export function sleepers(K, root: Group) {
  /** What `make` draws, in a group of its own round (x, y). */
  const apart = (x: number, y: number, make: () => void) => {
    const g = new Group(),
      before = new Set(root.children);
    make();
    for (const c of [...root.children]) if (!before.has(c)) g.add(c);
    g.position.set(x, y, 0);
    root.add(g);
    return g;
  };
  // pores in the ground, their lips open when they blow
  const pores = [
    [GUSTS.up, 0],
    [GUSTS.chimney, 6.4],
    [GUSTS.one, -3.4],
    [GUSTS.two, -3.4],
  ].map(([g, y]) => [
    g,
    apart((g.u0 + g.u1) / 2, y, () => {
      for (const s of [-1, 1]) K.boulder(0.34, s * 0.95, 0.04, -0.75, [0.62, 0.16, 0.6], 4 + s, 0.08);
      K.boulder(DARK, 0, 0.01, 0, [0.8, 0.05, 0.75], 2, 0.04);
    }),
  ]);
  // cheeks that blow along the road
  const cheeks = [
    [GUSTS.behind, -1.2, 1.5, 1],
    [GUSTS.front, 31.4, 2, -1],
  ].map(([g, x, y, s]) => [
    g,
    apart(x, y, () => {
      K.boulder(0.34, 0, 0, -3.4, [2.2, 1.9, 1.5], 7, 0.08);
      K.boulder(DARK, s * 1.9, -0.2, -2.9, [0.4, 0.5, 0.5], 3, 0.06);
      K.boulder(0.3, 0.4 * s, 0.8, -2.2, [0.7, 0.2, 0.4], 3, 0.06);
    }),
  ]);
  const face = apart(NOSE.u1, NOSE.y, () => {
    K.boulder(0.36, -1.6, -2.1, -0.4, [3.9, 2, 1.9], 6, 0.05); // the nose
    K.boulder(DARK, 1.6, -3.1, 0.7, [0.55, 0.42, 0.6], 3, 0.05); // and one of its holes
    K.boulder(0.33, -3.4, -4.6, -3.2, [5.6, 5.4, 3], 9, 0.06);
    K.boulder(0.3, 0.2, -6.6, -0.6, [2.6, 1.1, 1.9], 5, 0.06);
  });
  const lid = apart(80.6, NOSE.y + 1.6, () => {
    K.eye(0, 0, -3.4, 1.35, [0.5, -0.4, 0.8], 0.52);
  });
  let was = -1;
  return (w: World, f: Frame) => {
    if (f.beat === was) return;
    was = f.beat;
    for (const [g, m] of pores) {
      const b = breathOf(g, w.t);
      m.scale.set(1 + 0.25 * b.power, 1 + 1.2 * b.power + 0.5 * b.warn * (f.beat % 2), 1);
    }
    for (const [g, m] of cheeks) {
      const b = breathOf(g, w.t);
      m.scale.setScalar(1 + 0.28 * b.warn - 0.12 * b.power); // it draws breath, then lets go
    }
    const t = sneezeOf(w);
    let up = 0.05 * Math.sin(w.t * 1.2),
      lean = 0;
    if (t > 0 && t < SNEEZE.at) {
      const n = SNEEZE.ahs.filter((a) => t > a).length;
      lean = 0.07 * n + 0.02 * (f.beat % 2);
      up = 0.02 * (f.beat % 2);
    } else if (t > 0) lean = -0.22 * Math.max(0, 1 - (t - SNEEZE.at) / 1.2);
    face.position.y = NOSE.y + up * 0.3;
    face.rotation.z = lean * 0.35;
    lid.scale.y = t > 0 && t < SNEEZE.at ? 1.15 : 1;
    lid.rotation.z = lean;
  };
}
