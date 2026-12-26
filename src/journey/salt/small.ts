/** The small ones of the salt country in grey: a pebble of a body, one eye, two feet; and what becomes of them in the white. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import { DARK, kit } from '../places/grey-blocks';

/** `set(true)`: the white has it. */
export function small(root: Group, u: number, y: number, z: number, seed = 1, size = 1) {
  const g = new Group(),
    shell = new Group();
  kit(g).boulder('#54666b', 0, 0.3, 0, [0.34, 0.32, 0.3], seed, 0.08);
  kit(g).eye(0.06, 0.5, 0.2, 0.15, [0.2, 0, 1], 0);
  for (const s of [-1, 1]) kit(g).boulder(DARK, 0.16 * s, 0.04, 0.08, [0.12, 0.07, 0.14], seed + s, 0.05);
  over(shell, seed);
  shell.visible = false;
  g.add(shell);
  g.position.set(u, y, z);
  g.scale.setScalar(size);
  root.add(g);
  return { g, set: (on: boolean) => (shell.visible = on) };
}
const WHITE = { mat: { roughness: 0.3, emissive: '#9fb4c4', emissiveIntensity: 0.35 } };
/** Smooth and white all over, and still the shape of somebody. */
function over(g: Group, seed: number) {
  const K = kit(g);
  K.boulder('#f4f6f6', 0, 0.33, 0, [0.4, 0.38, 0.36], seed, 0.03, WHITE);
  K.boulder('#f4f6f6', 0.07, 0.56, 0.22, [0.2, 0.2, 0.2], seed, 0.01, WHITE);
  for (const s of [-1, 1]) K.boulder('#f4f6f6', 0.17 * s, 0.05, 0.1, [0.15, 0.09, 0.17], seed + s, 0.02, WHITE);
}
export function cased(root: Group, u: number, y: number, z: number, seed = 1, size = 1) {
  const g = new Group();
  over(g, seed);
  g.position.set(u, y, z);
  g.scale.setScalar(size);
  root.add(g);
  return g;
}
/** What was inside the Polisher: nobody ever saw anybody so small, so pale, or so worried. */
export function wee(root: Group) {
  const g = new Group(),
    body = new Group();
  const K = kit(body);
  K.boulder('#f0b7a4', 0, 0.24, 0, [0.25, 0.25, 0.23], 3, 0.06, {
    mat: { emissive: '#f0b7a4', emissiveIntensity: 0.25 },
  });
  for (const s of [-1, 1]) {
    K.eye(0.1 * s + 0.03, 0.36, 0.17, 0.1, [0.1, 0.1, 1], 0);
    K.boulder('#e09a86', 0.15 * s, 0.03, 0.05, [0.08, 0.05, 0.1], s + 2, 0.05);
  }
  g.add(body);
  root.add(g);
  g.visible = false;
  return { g, body };
}
