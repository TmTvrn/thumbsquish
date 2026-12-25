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
function clayShelf(a: number, b: number, y: number, seed: number, backZ: number) {
  const m = (a + b) / 2,
    w = b - a;
  const g = settle(
    slab({
      edge: [
        [a + 0.02, y - 0.16],
        [a + 0.12, y - 0.02],
        [a + 0.42, y],
        [m, y],
        [b - 0.42, y],
        [b - 0.12, y - 0.02],
        [b - 0.02, y - 0.16],
        [b - 0.28, y - 0.4],
        [m + w * 0.14, y - 0.52],
        [m - w * 0.16, y - 0.48],
        [a + 0.3, y - 0.38],
      ],
      front: 0.68,
      back: backZ,
      round: 0.24,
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
  // high3 sits slightly forward (backZ = -0.48) so it clears the wooden pulley wheels at z = -0.75 / -0.95.
  const shelves = HIGH.map(([, a, b, y], i) => clayShelf(a, b, y, 21 + i * 9, i === 2 ? -0.48 : -0.68));
  const shelfMesh = new Mesh(join(shelves), near());
  shelfMesh.castShadow = false;
  shelfMesh.receiveShadow = true;
  shelfMesh.frustumCulled = false;
  root.add(shelfMesh);

  // ---- 2. Organic tapered clay/bone clinging brackets + curved hint stalk (merged into 1 draw)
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

  // Small tapered bone/clay underside ribs curving back from each shelf toward the horns behind
  const ribs: [number, number, number, number][] = [
    [9.45, HIGH[0][3] - 0.38, -0.32, -0.92],
    [12.85, HIGH[1][3] - 0.4, -0.36, -1.1],
    [17.0, HIGH[2][3] - 0.4, -0.26, -0.82],
  ];
  for (let i = 0; i < ribs.length; i++) {
    const [rx, ry, z0, z1] = ribs[i];
    accents.push(
      tone(
        strand(
          [
            [rx, ry, z0],
            [rx + (i === 0 ? -0.18 : 0.12), ry - 0.24, (z0 + z1) / 2],
            [rx + (i === 0 ? -0.35 : 0.22), ry - 0.56, z1],
          ],
          (t) => 0.12 * (1 - 0.35 * t),
          { sides: 7, step: 0.14, bark: 0.08, seed: 13 + i * 4 },
        ),
        (_x, _y, z) => {
          const s = 0.72 + 0.22 * Math.min(1, Math.max(0, (z + 1.1) / 0.9));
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
