/** Side roads under the feet, in grey blocks: a high perch only reached by riding the second foot up, and a deep print with raised rims and sheltered stones where he can lie flat as the foot comes down over him. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { DARK, kit, MID, WALK } from '../grey-blocks';
import { FEET, HIDE_DEPTH, HIDE_FOOT, ROOST, ROOST_Y } from './level';

export function sideRoads(): Group {
  const root = new Group(),
    K = kit(root);

  // ---- high perch beside foot #1: only reachable by riding the foot up while it is down
  K.slab(
    WALK,
    [
      [ROOST[0], ROOST_Y],
      [ROOST[1], ROOST_Y],
      [ROOST[1] - 0.16, ROOST_Y - 0.42],
      [ROOST[0] + 0.16, ROOST_Y - 0.42],
    ],
    0.78,
    -0.82,
    [],
    { bevel: 0.09, cast: false },
  );
  // a plain grey lump waiting on the perch
  K.boulder(WALK, (ROOST[0] + ROOST[1]) / 2 - 0.35, ROOST_Y + 0.26, -0.28, [0.34, 0.26, 0.3], 13, 0.16, {
    cast: false,
  });

  // ---- deep print under foot #3: recessed floor, raised mud rims, and two untouched pebbles inside so the picture says "hide flat here" before he needs it
  const F = FEET[HIDE_FOOT];
  // dark basin floor
  K.slab(
    DARK,
    [
      [F.u - 1.15, HIDE_DEPTH + 0.02],
      [F.u + 1.15, HIDE_DEPTH + 0.02],
      [F.u + 1.15, HIDE_DEPTH - 0.24],
      [F.u - 1.15, HIDE_DEPTH - 0.24],
    ],
    1.12,
    -1.08,
    [],
    { bevel: 0.05, sharp: true, cast: false },
  );
  // raised rims on both edges of the print (middle grey scenery)
  for (const side of [-1, 1]) {
    K.boulder(MID, F.u + side * 1.38, 0.06, 0.22, [0.42, 0.18, 0.92], side > 0 ? 7 : 4, 0.14, { cast: false });
  }
  // two small sheltered stones sitting undisturbed in the deep print behind the walk line
  K.boulder(WALK, F.u - 0.38, HIDE_DEPTH + 0.13, -0.58, [0.22, 0.14, 0.2], 9, 0.15, { cast: false });
  K.boulder(WALK, F.u + 0.44, HIDE_DEPTH + 0.11, -0.54, [0.18, 0.12, 0.18], 11, 0.15, { cast: false });

  return root;
}
