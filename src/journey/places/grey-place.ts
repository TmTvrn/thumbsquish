/**
 * What the places that have no painting yet share: light, ground, and joining blocks that stand still into few draws.
 * They play like the finished ones; the paintings are made over pictures of exactly this (tools/look.mjs <place>).
 */
// @ts-nocheck
import { Mesh } from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { World } from '../../core/world';
import { mindOf } from '../../rules/mind';
import { WALK } from './grey-blocks';
import type { Look } from './place';

/**
 * The light of the places that are still grey. The level runs from noon (canyon) to night (shore), so each hour has its own sun, haze and shadows:
 * the blocks stay grey, the light does not. `up` is the light from above, `mid` what is behind everything.
 */
const HOURS = {
  /** the rope: the sun has gone over to the left and throws long shadows */
  late: {
    sun: [-0.72, 0.52, 0.52],
    key: ['#ffe2b4', 3.5],
    rim: ['#ffc98a', 1.8],
    up: '#e9e4dc',
    down: '#8a6a55',
    sky: 1,
    back: '#d3bfa6',
    hero: 1,
  },
  /** the feet and the plain: red, low, thick with dust */
  red: {
    sun: [-0.86, 0.36, 0.5],
    key: ['#ffb67c', 3.9],
    rim: ['#ff8f52', 2.6],
    up: '#dcc0b4',
    down: '#74483c',
    sky: 0.9,
    back: '#c9906a',
    hero: 1,
  },
  /** the sleeper: he comes out of the rock and it is dark. The last warmth lies along one side */
  dusk: {
    sun: [-0.8, 0.34, 0.58],
    key: ['#e79a6c', 1.7],
    rim: ['#7f9be0', 3],
    up: '#54659c',
    down: '#3a3346',
    sky: 1.5,
    back: '#27304f',
    hero: 1.35,
  },
  /** its top: only the moon */
  night: {
    sun: [0.42, 0.72, 0.56],
    key: ['#bccdf4', 2.6],
    rim: ['#dfe6ff', 4],
    up: '#5a6ca6',
    down: '#3a3446',
    sky: 2.3,
    back: '#1f2b50',
    hero: 1.4,
  },
} as const;
/** How brightly whatever he can bounce on glows after dark. */
export const LAMP = 0.42;
const dark = (h: string) => h === 'dusk' || h === 'night';
export function greyLight(hour: keyof typeof HOURS): Look {
  const h = HOURS[hour],
    night = dark(hour);
  return {
    key: { dir: [...h.sun], color: h.key[0], power: h.key[1] },
    rim: { dir: [0.6, 0.5, -0.7], color: h.rim[0], power: h.rim[1] },
    sky: { up: h.up, down: h.down, power: h.sky, hero: h.hero },
    env: { up: h.up, mid: h.back, down: h.down, power: 0.5, cards: [] },
    fog: { color: h.back, near: 26, far: night ? 90 : 105 },
    back: h.back,
    focus: { near: [0, 1], far: [900, 999], size: 0.001, moves: true },
    // after dark the amber caps are lamps
    bloom: night ? { power: 0.4, from: 0.8 } : { power: 0, from: 2 },
    exposure: 1,
    vignette: night ? 0.35 : 0.2,
  };
}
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
