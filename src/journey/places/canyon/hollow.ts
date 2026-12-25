/** The low road under the sagging bridge, in grey blocks: a hollow only reached pressed flat or small, a plain lump waiting in it, an amber cap out, and a leaning plant + short edge as its hint. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { BOUNCE, DARK, kit, MID, WALK } from '../grey-blocks';
import { LOW_CAP, LOW_FLOOR } from './level';

export function lowHollow(): Group {
  const root = new Group(),
    K = kit(root, 0.35);

  // ---- the hollow floor (light grey: stand on)
  K.slab(
    WALK,
    [
      [2.48, LOW_FLOOR],
      [6.72, LOW_FLOOR],
      [6.72, LOW_FLOOR - 0.34],
      [2.48, LOW_FLOOR - 0.34],
    ],
    0.82,
    -0.95,
    [],
    { bevel: 0.08, cast: false },
  );

  // ---- low roof lintel (middle grey: scenery/wall, leaves a 0.58-tall slot)
  K.slab(
    MID,
    [
      [3.85, -0.48],
      [4.65, -0.48],
      [4.65, LOW_FLOOR + 0.58],
      [3.85, LOW_FLOOR + 0.58],
    ],
    0.72,
    -0.95,
    [],
    { bevel: 0.06, sharp: true, cast: false },
  );

  // ---- dark back niche so the hollow reads under the bridge
  K.slab(
    DARK,
    [
      [2.52, -0.32],
      [6.68, -0.32],
      [6.68, LOW_FLOOR - 0.2],
      [2.52, LOW_FLOOR - 0.2],
    ],
    -0.88,
    -1.18,
    [],
    { bevel: 0.06, cast: false },
  );

  // ---- the plain grey lump waiting in the hollow
  K.boulder(WALK, 5.2, LOW_FLOOR + 0.25, -0.34, [0.34, 0.26, 0.3], 17, 0.16, { cast: false });

  // ---- the amber bounce cap that lets him out onto the far bank
  K.boulder(BOUNCE, LOW_CAP.u, LOW_FLOOR + 0.14, 0, [LOW_CAP.w / 2, 0.24, 0.45], 11, 0.05, { cast: false });

  // ---- hint: a light-grey edge that stops short before the bridge + a middle-grey plant leaning down toward the hollow
  K.slab(
    WALK,
    [
      [1.75, 0.01],
      [2.46, -0.05],
      [2.46, -0.17],
      [1.75, -0.12],
    ],
    0.86,
    0.58,
    [],
    { bevel: 0.04, cast: false },
  );
  K.tube(
    MID,
    [
      [2.32, -0.06, -0.58],
      [2.55, 0.34, -0.54],
      [2.82, 0.24, -0.48],
      [2.98, -0.18, -0.44],
    ],
    0.055,
    { n: 24, cast: false },
  );
  K.boulder(MID, 2.98, -0.24, -0.44, [0.11, 0.14, 0.11], 5, 0.12, { cast: false });

  return root;
}
