/**
 * What the places that have no painting yet share: grey daylight, ground, and joining blocks that stand still into few draws.
 * They play like the finished ones; the paintings are made over pictures of exactly this (tools/look.mjs <place>).
 */
// @ts-nocheck
import { Mesh } from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { World } from '../../core/world';
import { mindOf } from '../../rules/mind';
import { WALK } from './grey-blocks';
import type { Look } from './place';

/** Plain daylight, so that only the shapes speak. */
export const greyLight = (back: string, key = 3.1): Look => ({
  key: { dir: [-0.5, 0.75, 0.6], color: '#ffffff', power: key },
  rim: { dir: [0.6, 0.5, -0.7], color: '#ffffff', power: 1.2 },
  sky: { up: '#ffffff', down: '#8a8a8a', power: 1.1, hero: 1 },
  env: { up: '#cfcfcf', mid: '#9a9a9a', down: '#555555', power: 0.5, cards: [] },
  fog: { color: back, near: 26, far: 110 },
  back,
  focus: { near: [0, 1], far: [900, 999], size: 0.001, moves: true },
  bloom: { power: 0, from: 2 },
  exposure: 1,
  vignette: 0.15,
});
/** The ground under a path: its top edge, and down to `to`. */
export const ground = (K, path, to, z0 = 1.6, z1 = -2.6) => {
  const a = path[0],
    b = path[path.length - 1];
  return K.slab(WALK, [...path, [b[0] - 0.05, to], [a[0] + 0.05, to]], z0, z1, [], { sharp: true });
};
/** The line of a ledge. */
export const ledgeLine = (l, id) => l.shell.ledges.find((q) => q.id === id).path;
/** Pieces of him that already lie somewhere, for a picture. */
export const layChunks = (w: World, shell, at) => {
  const m = mindOf(w);
  for (const [u, y, on] of at) {
    w.chunks.push({ id: m.nextId++, shell, u, y, r: 1, vx: 0, vy: 0, state: 'stuck', t: 1, on } as any);
  }
};

/** Blocks of one grey that stand still together become one: a few dozen draws instead of two hundred. What moves by itself says so (`userData.moves`). */
export async function joinStill(group, rest) {
  const alike = new Map();
  for (const m of [...group.children]) {
    if (m.isGroup) await joinStill(m, rest);
    if (!m.isMesh || m.userData.moves) continue;
    const kind = `${m.material.uuid} ${m.castShadow}`;
    alike.has(kind) ? alike.get(kind).push(m) : alike.set(kind, [m]);
  }
  for (const some of alike.values()) {
    if (some.length < 2) continue;
    await rest();
    const parts = some.map((m) => {
        m.updateMatrix();
        const g = m.geometry.clone().deleteAttribute('uv').applyMatrix4(m.matrix);
        if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
        return g;
      }),
      one = new Mesh(mergeGeometries(parts), some[0].material);
    one.castShadow = some[0].castShadow;
    one.receiveShadow = true;
    group.remove(...some);
    group.add(one);
    for (const g of [...parts, ...some.map((m) => m.geometry)]) g.dispose();
  }
}
