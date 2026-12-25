/**
 * Something close to the eye (A-34): two or three big, soft, dark out-of-focus clay silhouettes
 * between the camera and the way, at the edges only, to give every place deep foreground parallax.
 * Never in front of him or of a jump. Exactly 1 draw call per place (joined, no shadow pass).
 */
import { Mesh, MeshBasicNodeMaterial, type BufferGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { boulder, join } from '../sculpt';
import { rgb } from '../materials/living';

const { clamp, dot, mix, normalView, normalWorld, normalize, positionView, smoothstep } = TSL as any;

export type PlaceId = 'canyon' | 'rope' | 'feet' | 'chase' | 'cave' | 'climb' | 'crown' | 'shore';

interface Spec {
  dark: string;
  rim: string;
  /** [x, y, z, rx, ry, rz, seed] — placed at outer/bottom edges only, inside each place's focus.near band. */
  shapes: [number, number, number, number, number, number, number][];
}

const SPECS: Record<PlaceId, Spec> = {
  canyon: {
    dark: '#26100b',
    rim: '#56291b',
    shapes: [
      [-3.35, 0.02, 8.4, 1.55, 0.92, 0.8, 11],
      [3.55, -0.02, 8.5, 1.6, 0.92, 0.8, 23],
      [13.6, 0.35, 8.4, 1.6, 0.95, 0.8, 37],
    ],
  },
  rope: {
    dark: '#24110d',
    rim: '#4e271c',
    shapes: [
      [5.2, 4.2, 12.2, 2.25, 1.3, 0.95, 13],
      [14.9, 4.15, 12.3, 2.25, 1.3, 0.95, 29],
      [34.8, 8.2, 12.2, 2.2, 1.3, 0.95, 41],
    ],
  },
  feet: {
    dark: '#28130e',
    rim: '#542a1d',
    shapes: [
      [-3.3, 0.62, 9.4, 1.65, 0.85, 0.8, 17],
      [18.5, 0.6, 9.5, 1.7, 0.85, 0.8, 31],
      [41.5, 0.65, 9.4, 1.7, 0.85, 0.8, 47],
    ],
  },
  chase: {
    dark: '#28120c',
    rim: '#58291b',
    shapes: [
      [6.2, -0.02, 10.6, 1.9, 1.05, 0.85, 19],
      [42.0, -0.02, 10.7, 1.95, 1.05, 0.85, 35],
      [84.0, -0.02, 10.6, 1.95, 1.05, 0.85, 53],
    ],
  },
  cave: {
    dark: '#100c14',
    rim: '#282132',
    shapes: [
      [-6.0, -0.68, 7.2, 1.35, 0.92, 0.7, 21],
      [-5.8, 3.05, 7.2, 1.45, 0.9, 0.7, 33],
      [7.6, 2.95, 7.3, 1.4, 0.9, 0.7, 49],
    ],
  },
  climb: {
    dark: '#111422',
    rim: '#2b334e',
    shapes: [
      [-1.6, -0.22, 8.8, 1.65, 0.88, 0.8, 25],
      [5.75, -0.22, 8.8, 1.7, 0.88, 0.8, 39],
      [15.5, 11.4, 8.8, 1.65, 0.9, 0.8, 55],
    ],
  },
  crown: {
    dark: '#0c1224',
    rim: '#243050',
    shapes: [
      [-5.6, 1.25, 15.2, 2.35, 1.18, 1.0, 27],
      [5.85, 1.22, 15.3, 2.35, 1.18, 1.0, 43],
      [22.8, 1.25, 15.2, 2.35, 1.18, 1.0, 59],
    ],
  },
  shore: {
    dark: '#090f1d',
    rim: '#1f2e4a',
    shapes: [
      [1.95, -0.36, 8.5, 1.45, 0.82, 0.75, 31],
      [9.25, -0.38, 8.6, 1.5, 0.82, 0.75, 45],
    ],
  },
};

function clean(g: BufferGeometry) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return g;
}

/** One joined mesh of 2-3 soft, dark, out-of-focus foreground clay shapes at the edges of a place. */
export function foreground(id: PlaceId): Mesh {
  const { dark, rim, shapes } = SPECS[id];
  const parts = shapes.map(([x, y, z, rx, ry, rz, seed]) => {
    const g = boulder([rx, ry, rz], { seed, rough: 0.14, scale: 0.65, detail: 14 });
    g.translate(x, y, z);
    return clean(g);
  });
  const m = new MeshBasicNodeMaterial();
  m.fog = false;
  m.transparent = true;
  m.depthWrite = false;
  const f = clamp(dot(normalize(normalView), normalize(positionView.negate())), 0, 1);
  m.colorNode = mix(rgb(dark), rgb(rim), smoothstep(0.15, 0.95, normalWorld.y).mul(0.45));
  m.opacityNode = smoothstep(0.0, 0.56, f).mul(0.95);
  const mesh = new Mesh(join(parts), m);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 7;
  mesh.frustumCulled = false;
  return mesh;
}
