/** The high road over the second machine at the rope lift, in grey blocks: reached only with a full spring jump from the top bank, with an upward-pointing grey reed below the first perch as its hint. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { kit, MID, WALK } from '../grey-blocks';
import { HIGH, UP } from './level';

export function highRoad(): Group {
  const root = new Group(),
    K = kit(root);

  // ---- three light-grey perches passing over the second machine to the far bank
  for (const [, a, b, y] of HIGH) {
    K.slab(
      WALK,
      [
        [a, y],
        [b, y],
        [b - 0.14, y - 0.36],
        [a + 0.14, y - 0.36],
      ],
      0.72,
      -0.72,
      [],
      { bevel: 0.09, cast: false },
    );
  }

  // ---- hint: a tall middle-grey reed rooted on the top bank directly under the first perch, curving up toward it
  K.tube(
    MID,
    [
      [9.25, UP + 0.04, -0.62],
      [9.32, UP + 0.72, -0.58],
      [9.46, UP + 1.32, -0.54],
      [9.56, UP + 1.72, -0.5],
    ],
    0.06,
    { n: 24, cast: false },
  );

  return root;
}
