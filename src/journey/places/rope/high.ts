/**
 * The high road over the second machine at the rope lift: sculpted banded terracotta/ochre clay
 * shelves with pale trodden upper rims, tapered bone/clay brackets, and a curved organic clay
 * hint stalk rooted on the top bank. Uses `near()` and `bone()` from `./clay` so every piece
 * belongs to the painted rope cliffs, merged into just 2 draw calls.
 */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { boulder, join, noise, slab, strand } from '../../sculpt';
import { AT } from '../canyon/clay';
import { settle, tone } from '../canyon/shapes';
import { bone, near } from './clay';
import { HIGH, UP } from './level';

/** Hand-pressed banded terracotta shelf matching `tongue` in gear.ts, exact walkable top at `y`. */
function clayShelf(a: number, b: number, y: number, seed: number, frontZ: number, backZ: number, belly = 0.5) {
  const m = (a + b) / 2,
    w = b - a;
  const g = settle(
    slab({
      edge: [
        [a + 0.02, y - 0.14],
        [a + 0.12, y - 0.02],
        [a + 0.42, y],
        [m, y],
        [b - 0.42, y],
        [b - 0.12, y - 0.02],
        [b - 0.02, y - 0.14],
        [b - 0.28, y - belly * 0.78],
        [m + w * 0.14, y - belly],
        [m - w * 0.16, y - belly * 0.94],
        [a + 0.3, y - belly * 0.74],
      ],
      front: frontZ,
      back: backZ,
      round: 0.22,
      cell: 0.14,
      dents: 0.032,
      dent: 0.48,
      heave: 0.04,
      seed,
      band: (x, yy) => AT.ledge + Math.max(0, y - yy) * (1 + 0.4 * noise(x * 0.9, seed)),
    }),
    [
      [a, y],
      [b, y],
    ],
  );
  return tone(g, () => 1);
}

export function highRoad(): Group {
  const root = new Group();

  // ---- 1. Three sculpted banded terracotta clay shelves (merged into 1 draw, exact HIGH y-heights)
  // high3 sits slimmer & forward (front 0.44, back -0.18) so it clears the pulley cross-rope & clay banner at z = -0.75 cleanly.
  const shelves = HIGH.map(([, a, b, y], i) =>
    i === 2 ? clayShelf(a, b, y, 21 + i * 9, 0.44, -0.18, 0.34) : clayShelf(a, b, y, 21 + i * 9, 0.68, -0.68, 0.5),
  );
  const shelfMesh = new Mesh(join(shelves), near());
  shelfMesh.castShadow = false;
  shelfMesh.receiveShadow = true;
  shelfMesh.frustumCulled = false;
  root.add(shelfMesh);

  // ---- 2. Anchored curved bone/clay brackets + curved hint stalk (merged into 1 draw)
  const accents = [];

  // Curved terracotta-ochre hint stalk rooted on the top bank pointing up toward high1
  accents.push(
    tone(
      strand(
        [
          [9.22, UP - 0.02, -0.58],
          [9.3, UP + 0.68, -0.54],
          [9.44, UP + 1.32, -0.5],
          [9.58, UP + 1.78, -0.44],
        ],
        (t) => 0.075 * (1 - 0.55 * t) + 0.012 * Math.sin(t * 20),
        { sides: 8, step: 0.1, bark: 0.06, seed: 5 },
      ),
      (_x, y) => {
        const k = Math.min(1, Math.max(0, (y - UP) / 1.9));
        return [0.76 + 0.16 * k, 0.44 + 0.16 * k, 0.3 + 0.12 * k];
      },
    ),
  );
  // Warm clay bud cap at the tip of the hint stalk
  accents.push(
    tone(
      boulder([0.11, 0.14, 0.11], { seed: 7, rough: 0.1, detail: 8 }).translate(9.58, UP + 1.82, -0.44),
      () => [0.92, 0.5, 0.34],
    ),
  );

  // Solid bone-clay cantilever struts anchoring every perch into real geometry behind (zero dangling stubs):
  // - high1 -> right arching bone horn ([9.7, 5.2, -2.3])
  // - high2 -> red clay shoulder dome behind it ([14.4, 0.4, -7.2], front face at z ≈ -4.8)
  // - high3 -> twin outer struts into the two bridge bone horns (straddling the ochre banner at x = 16.82 cleanly)
  const struts: [number, number, number][][] = [
    [
      [9.65, HIGH[0][3] - 0.36, -0.35],
      [9.68, HIGH[0][3] - 0.58, -1.25],
      [9.65, HIGH[0][3] - 0.92, -2.25],
    ],
    [
      [12.85, HIGH[1][3] - 0.36, -0.4],
      [13.35, HIGH[1][3] - 0.85, -2.4],
      [13.9, HIGH[1][3] - 1.75, -4.95],
    ],
    [
      [15.9, HIGH[2][3] - 0.24, -0.14],
      [15.72, HIGH[2][3] - 0.46, -1.05],
      [15.55, HIGH[2][3] - 0.72, -1.98],
    ],
    [
      [18.12, HIGH[2][3] - 0.24, -0.14],
      [18.55, HIGH[2][3] - 0.46, -1.05],
      [18.92, HIGH[2][3] - 0.72, -1.98],
    ],
  ];
  for (let i = 0; i < struts.length; i++) {
    accents.push(
      tone(
        strand(struts[i], (t) => 0.13 * (0.85 + 0.3 * t), { sides: 7, step: 0.22, bark: 0.08, seed: 13 + i * 4 }),
        (_x, _y, z) => {
          const s = 0.68 + 0.26 * Math.min(1, Math.max(0, (z + 2.4) / 2.2));
          return [0.85 * s, 0.66 * s, 0.52 * s];
        },
      ),
    );
  }

  for (const a of accents)
    for (const k of Object.keys(a.attributes)) if (!['position', 'normal', 'color'].includes(k)) a.deleteAttribute(k);
  const accentMesh = new Mesh(join(accents), bone());
  accentMesh.castShadow = false;
  accentMesh.receiveShadow = true;
  accentMesh.frustumCulled = false;
  root.add(accentMesh);

  return root;
}
