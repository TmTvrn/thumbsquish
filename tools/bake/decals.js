/** Where fingers pressed him: [near this point of the rest pose, facing, half width, half height, turn, cell]. The last ones are small, and get reworked between poses. */
import { ARMS, EYES, TAIL, TEETH, add, mul, VF, unit, DEG } from '../../src/hero/body/skeleton.js';
const pol = (az, y, r = 1.7) => [Math.sin(az * DEG) * r, y, Math.cos(az * DEG) * r],
  out = (az, up = 0.1) => unit([Math.sin(az * DEG), up, Math.cos(az * DEG)]);
const onCup = (i, a, tilt) => {
    const e = EYES[i],
      d = unit(add(add(mul(e.right, Math.cos(a)), mul(e.up, Math.sin(a))), mul(e.face, tilt)));
    return [add(e.c, mul(d, e.R * 1.15)), d];
  },
  onTail = (s, dn) => [add(add(TAIL.root, mul(TAIL.dir, TAIL.base + s)), mul(VF, 0.3)), unit(add(VF, [0, dn, 0]))];
export const DECALS = [
  [pol(66, 2.2), out(66), 0.24, 0.33, 0.5, 0],
  [pol(2, 0.85), out(2), 0.29, 0.4, -0.35, 4],
  [pol(-38, 0.95), out(-38), 0.22, 0.31, 0.8, 7],
  [pol(28, 2.75, 1.2), out(28, 0.5), 0.2, 0.27, -0.9, 2],
  [pol(150, 1.5), out(150), 0.28, 0.38, 0.3, 1],
  [pol(-125, 1.6), out(-125), 0.27, 0.37, -0.5, 0],
  [pol(100, 0.8), out(100), 0.25, 0.34, 0.2, 5],
  [...onCup(1, 2.35, 0.9), 0.17, 0.24, 0.9, 2],
  [...onCup(2, 0.55, 0.9), 0.16, 0.22, -0.7, 7],
  [...onCup(0, 2.6, 0.8), 0.13, 0.18, 0.4, 4],
  [...onCup(1, -0.7, 0.8), 0.15, 0.21, -0.4, 0],
  [...onTail(1.15, 0.2), 0.17, 0.23, 1.1, 3],
  [...onTail(2.35, -0.2), 0.14, 0.2, 0.4, 7],
  [add(TEETH[0].c, mul(TEETH[0].z, 0.14)), TEETH[0].z, 0.17, 0.23, 0.35, 4],
  [add(add(ARMS[0].root, mul(ARMS[0].dir, 1.1)), mul(ARMS[0].palm, -0.33)), mul(ARMS[0].palm, -1), 0.18, 0.25, 1.3, 2],
  [add(add(ARMS[1].root, mul(ARMS[1].dir, 1.0)), mul(ARMS[1].palm, -0.33)), mul(ARMS[1].palm, -1), 0.19, 0.26, 1.2, 0],
];
export const HEROES = DECALS.length;
for (const [az, y, r] of [
  [33, 0.7, 0.15],
  [82, 1.45, 0.13],
  [-62, 2.2, 0.12],
  [-12, 2.85, 0.11],
  [118, 2.1, 0.14],
  [-85, 0.9, 0.14],
  [-18, 1.5, 0.13],
  [-160, 1.4, 0.14],
])
  DECALS.push([pol(az, y, y > 2.5 ? 1.2 : 1.6), out(az), r, r * 1.35, az * 0.7, (DECALS.length * 5) % 8]);
