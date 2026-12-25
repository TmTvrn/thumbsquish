/** Side roads under the feet, sculpted in the plain's own red-dust banded clay: a high roost perch with a pale trodden crust beside foot #1, and a deep oxblood-shaded print with pressed mud rims and sheltered clay stones under foot #3. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { boulder, join, noise, slab } from '../../sculpt';
import { settle, tone } from '../canyon/shapes';
import { pebble } from '../rope/clay';
import { near } from './land';
import { FEET, HIDE_DEPTH, HIDE_FOOT, ROOST, ROOST_Y } from './level';

export function sideRoads(): Group {
  const root = new Group(),
    put = (g, m) => {
      const q = new Mesh(g, m);
      q.castShadow = false;
      q.receiveShadow = true;
      q.frustumCulled = true;
      root.add(q);
      return q;
    };

  // ---- 1. Sculpted banded red-dust clay: high roost shelf + deep print basin & pressed mud rims (1 draw)
  const roostGeo = settle(
    slab({
      edge: [
        [ROOST[0], ROOST_Y - 0.22],
        [ROOST[0] + 0.08, ROOST_Y - 0.03],
        [ROOST[0] + 0.3, ROOST_Y],
        [ROOST[1] - 0.3, ROOST_Y],
        [ROOST[1] - 0.08, ROOST_Y - 0.03],
        [ROOST[1], ROOST_Y - 0.22],
        [ROOST[1] - 0.28, ROOST_Y - 0.56],
        [(ROOST[0] + ROOST[1]) / 2, ROOST_Y - 0.64],
        [ROOST[0] + 0.28, ROOST_Y - 0.56],
      ],
      front: 0.84,
      back: -0.9,
      round: 0.22,
      cell: 0.13,
      heave: 0.045,
      wave: 2.2,
      dents: 0.04,
      dent: 0.6,
      seed: 31,
      // band < 0.085 gives the pale trodden ochre crust on top, banded terracotta & brick below
      band: (x, y) => {
        const d = Math.max(0, ROOST_Y - y);
        return d < 0.1 ? d * 0.72 : 0.09 + (d - 0.1) * 2.4 + 0.08 * noise(x * 1.4, y * 1.4, 3);
      },
    }),
    [
      [ROOST[0], ROOST_Y],
      [ROOST[1], ROOST_Y],
    ],
  );
  tone(roostGeo, (x, y, z, ny) => (ny > 0.55 ? 1.08 : ny < -0.3 ? 0.62 : 0.88));

  // Tapered wind-carved clay hoodoo pillar & corbel behind the walking lane so the roost never floats in mid-air
  const mid = (ROOST[0] + ROOST[1]) / 2,
    spurGeo = slab({
      edge: [
        [mid - 0.76, ROOST_Y - 0.26],
        [mid + 0.76, ROOST_Y - 0.26],
        [mid + 0.52, ROOST_Y - 0.95],
        [mid + 0.36, ROOST_Y * 0.48],
        [mid + 0.58, 1.05],
        [mid + 0.96, -0.35],
        [mid - 0.96, -0.35],
        [mid - 0.62, 1.15],
        [mid - 0.38, ROOST_Y * 0.52],
        [mid - 0.54, ROOST_Y - 0.95],
      ],
      front: -0.58,
      back: -1.68,
      round: 0.24,
      cell: 0.18,
      heave: 0.06,
      wave: 1.9,
      dents: 0.05,
      dent: 0.65,
      seed: 37,
      band: (x, y) => 0.14 + Math.max(0, ROOST_Y - y) * 0.55 + 0.08 * noise(x * 1.3, y * 1.3, 7),
    });
  tone(spurGeo, (x, y, z, ny) => (ny > 0.35 ? 0.92 : ny < -0.3 ? 0.62 : 0.78) + 0.05 * noise(x * 1.5, y * 1.5, 4));

  const F = FEET[HIDE_FOOT];
  const basinGeo = slab({
    edge: [
      [F.u - 1.15, HIDE_DEPTH + 0.02],
      [F.u + 1.15, HIDE_DEPTH + 0.02],
      [F.u + 1.15, HIDE_DEPTH - 0.28],
      [F.u - 1.15, HIDE_DEPTH - 0.28],
    ],
    sharp: true,
    front: 1.12,
    back: -1.08,
    round: 0.06,
    cell: 0.18,
    heave: 0.02,
    dents: 0.025,
    dent: 0.5,
    seed: 34,
    // deep oxblood-shaded print interior so the shelter reads clearly before he steps in
    band: () => 2.2,
  });
  tone(basinGeo, (x, y, z) => 0.58 + 0.12 * noise(x * 2, z * 2, 5));

  const rims = [-1, 1].map((side) => {
    const r = boulder([0.46, 0.19, 0.94], { seed: side > 0 ? 7 : 4, rough: 0.14, scale: 1.1, detail: 16 });
    r.translate(F.u + side * 1.38, 0.05, 0.18);
    // warm ochre-terracotta pressed-out clay rim
    const B = r.attributes.band;
    if (B) for (let i = 0; i < B.count; i++) B.setX(i, 0.22);
    return tone(r, (x, y, z, ny) => (ny > 0.4 ? 1.04 : 0.78));
  });

  put(join([roostGeo, spurGeo, basinGeo, ...rims]), near());

  // ---- 2. Warm clay-stone lump waiting on the roost + two sheltered pebbles in the deep print (1 draw)
  const lump = boulder([0.34, 0.26, 0.3], { seed: 13, rough: 0.15, scale: 1.0, detail: 20 });
  lump.translate((ROOST[0] + ROOST[1]) / 2 - 0.35, ROOST_Y + 0.24, -0.28);
  tone(lump, (x, y, z, ny) => {
    const s = 0.74 + 0.36 * Math.max(0, ny);
    return [s * 1.06, s * 0.84, s * 0.68];
  });

  const p1 = boulder([0.22, 0.14, 0.2], { seed: 9, rough: 0.14, detail: 14 });
  p1.translate(F.u - 0.38, HIDE_DEPTH + 0.12, -0.58);
  tone(p1, (x, y, z, ny) => {
    const s = 0.72 + 0.32 * Math.max(0, ny);
    return [s * 1.02, s * 0.78, s * 0.64];
  });

  const p2 = boulder([0.18, 0.12, 0.18], { seed: 11, rough: 0.14, detail: 14 });
  p2.translate(F.u + 0.44, HIDE_DEPTH + 0.1, -0.54);
  tone(p2, (x, y, z, ny) => {
    const s = 0.72 + 0.32 * Math.max(0, ny);
    return [s * 1.0, s * 0.76, s * 0.62];
  });

  put(join([lump, p1, p2]), pebble());

  return root;
}
