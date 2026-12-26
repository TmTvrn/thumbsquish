/**
 * Something close to the eye (A-34): two or three big, soft, dark out-of-focus clay silhouettes
 * fastened to the outer edges/corners of the live camera's picture (with subtle clamped parallax lag).
 * Adapts automatically to camera pan, zoom, and upright phone aspect — never blocks him or a jump.
 * Exactly 1 draw call per place (joined, no shadow pass).
 */
import {
  BufferAttribute,
  Mesh,
  MeshBasicNodeMaterial,
  Vector4,
  type BufferGeometry,
  type PerspectiveCamera,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { boulder, join } from '../sculpt';
import { rgb } from '../materials/living';

const { attribute, cameraWorldMatrix, clamp, float, min, mix, normalLocal, positionLocal, smoothstep, uniform, vec4 } =
  TSL as any;

export type PlaceId = 'canyon' | 'rope' | 'feet' | 'chase' | 'cave' | 'climb' | 'crown' | 'shore';

interface ShapeDef {
  /** Corner anchor in camera NDC (-1..1). */
  ndcX: number;
  ndcY: number;
  /** Size as a fraction of min(halfW, halfH) so it stays in the corner on both 16:9 and 9:16 upright phone. */
  size: number;
  /** Shape proportions [rx, ry, rz] and sculpt seed. */
  scale: [number, number, number];
  seed: number;
  /** Parallax lag multiplier. */
  lag: number;
  /** Instead of one lump: balls [x, y, radius] of a plant so near that it is only colour. */
  balls?: [number, number, number][];
}

export interface Spec {
  dark: string;
  rim: string;
  shapes: ShapeDef[];
}

const SPECS: Record<PlaceId, Spec> = {
  canyon: {
    dark: '#26100b',
    rim: '#56291b',
    shapes: [
      { ndcX: -0.96, ndcY: -1.04, size: 0.44, scale: [1.15, 0.72, 0.45], seed: 11, lag: 1.0 },
      { ndcX: 0.96, ndcY: -1.03, size: 0.46, scale: [1.18, 0.7, 0.45], seed: 23, lag: 1.1 },
      { ndcX: 1.0, ndcY: 1.06, size: 0.36, scale: [1.1, 0.62, 0.45], seed: 37, lag: 0.85 },
    ],
  },
  rope: {
    dark: '#24110d',
    rim: '#4e271c',
    shapes: [
      { ndcX: -0.97, ndcY: -1.04, size: 0.43, scale: [1.15, 0.7, 0.45], seed: 13, lag: 1.0 },
      { ndcX: 0.97, ndcY: -1.04, size: 0.45, scale: [1.18, 0.68, 0.45], seed: 29, lag: 1.1 },
      { ndcX: -1.0, ndcY: 1.07, size: 0.35, scale: [1.08, 0.6, 0.45], seed: 41, lag: 0.85 },
    ],
  },
  feet: {
    dark: '#28130e',
    rim: '#542a1d',
    shapes: [
      { ndcX: -0.96, ndcY: -1.04, size: 0.44, scale: [1.16, 0.7, 0.45], seed: 17, lag: 1.0 },
      { ndcX: 0.97, ndcY: -1.03, size: 0.45, scale: [1.18, 0.7, 0.45], seed: 31, lag: 1.1 },
      { ndcX: 1.0, ndcY: 1.07, size: 0.35, scale: [1.1, 0.6, 0.45], seed: 47, lag: 0.85 },
    ],
  },
  chase: {
    dark: '#28120c',
    rim: '#58291b',
    shapes: [
      { ndcX: -0.96, ndcY: -1.04, size: 0.44, scale: [1.18, 0.7, 0.45], seed: 19, lag: 1.0 },
      { ndcX: 0.97, ndcY: -1.04, size: 0.45, scale: [1.16, 0.68, 0.45], seed: 35, lag: 1.1 },
      { ndcX: -1.0, ndcY: 1.07, size: 0.35, scale: [1.1, 0.6, 0.45], seed: 53, lag: 0.85 },
    ],
  },
  cave: {
    dark: '#100c14',
    rim: '#282132',
    shapes: [
      { ndcX: -0.97, ndcY: -1.04, size: 0.42, scale: [1.14, 0.68, 0.45], seed: 21, lag: 0.95 },
      { ndcX: 0.97, ndcY: -1.04, size: 0.42, scale: [1.14, 0.68, 0.45], seed: 33, lag: 1.05 },
      { ndcX: -0.99, ndcY: 1.06, size: 0.38, scale: [1.12, 0.64, 0.45], seed: 49, lag: 0.85 },
    ],
  },
  climb: {
    dark: '#111422',
    rim: '#2b334e',
    shapes: [
      { ndcX: -0.96, ndcY: -1.04, size: 0.44, scale: [1.16, 0.7, 0.45], seed: 25, lag: 1.0 },
      { ndcX: 0.96, ndcY: -1.03, size: 0.46, scale: [1.18, 0.7, 0.45], seed: 39, lag: 1.1 },
      { ndcX: 1.0, ndcY: 1.07, size: 0.35, scale: [1.1, 0.6, 0.45], seed: 55, lag: 0.85 },
    ],
  },
  crown: {
    dark: '#0c1224',
    rim: '#243050',
    shapes: [
      { ndcX: -0.97, ndcY: -1.04, size: 0.43, scale: [1.16, 0.68, 0.45], seed: 27, lag: 1.0 },
      { ndcX: 0.97, ndcY: -1.04, size: 0.44, scale: [1.16, 0.68, 0.45], seed: 43, lag: 1.1 },
      { ndcX: 1.0, ndcY: 1.07, size: 0.34, scale: [1.08, 0.58, 0.45], seed: 59, lag: 0.85 },
    ],
  },
  shore: {
    dark: '#090f1d',
    rim: '#1f2e4a',
    shapes: [
      { ndcX: -0.97, ndcY: -1.05, size: 0.38, scale: [1.12, 0.66, 0.45], seed: 31, lag: 0.95 },
      { ndcX: 0.98, ndcY: -1.06, size: 0.36, scale: [1.12, 0.64, 0.45], seed: 45, lag: 1.05 },
    ],
  },
};

/** Fixed camera-local depth inside every place's focus.near band (all places have focus.near[0] >= 8). */
const DEPTH = 6.2;

function tagAnchor(g: BufferGeometry, s: ShapeDef) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count,
    A = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) A.set([s.ndcX, s.ndcY, s.size, s.lag], i * 4);
  g.setAttribute('anchor', new BufferAttribute(A, 4));
  return g;
}

/** The corners of the later levels: a soft hill of the country's own clay, and round plants in the wind (worlds/stock.ts). */
export const nearPlants = (dark: string, rim: string): Spec => ({
  dark,
  rim,
  shapes: [
    { ndcX: -0.93, ndcY: -1.08, size: 0.4, scale: [1.3, 0.62, 0.45], seed: 11, lag: 1 },
    { ndcX: -0.9, ndcY: -0.92, size: 0.5, scale: [1, 1, 1], seed: 5, lag: 1.15, balls: [[-0.24, 0.12, 0.17], [0.05, 0.02, 0.2], [0.27, -0.16, 0.16]] }, // prettier-ignore
    { ndcX: 0.95, ndcY: -0.86, size: 0.5, scale: [1, 1, 1], seed: 23, lag: 1.2, balls: [[-0.22, -0.12, 0.2], [0.08, 0.18, 0.24], [0.24, -0.26, 0.2]] }, // prettier-ignore
    { ndcX: 1.02, ndcY: 0.95, size: 0.5, scale: [1, 1, 1], seed: 37, lag: 0.85, balls: [[0, 0.1, 0.17]] },
  ],
});
/** One joined mesh of 2-3 soft, dark, out-of-focus foreground clay shapes fastened to the camera's outer edges. */
export function foreground(id: PlaceId | Spec): Mesh {
  const { dark, rim, shapes } = typeof id === 'string' ? SPECS[id] : id;
  const parts = shapes.map((s) =>
    tagAnchor(
      s.balls
        ? join(
            s.balls.map(([x, y, r], i) =>
              boulder([r, r * 1.06, r], { seed: s.seed + i, rough: 0.06, detail: 12 }).translate(x, y, 0),
            ),
          )
        : boulder(s.scale, { seed: s.seed, rough: 0.14, scale: 0.65, detail: 14 }),
      s,
    ),
  );
  const uFrustum = uniform(new Vector4(2.65, 1.49, 0, 0));
  const m = new MeshBasicNodeMaterial();
  m.fog = false;
  m.transparent = true;
  m.depthWrite = false;
  const anchor = attribute('anchor', 'vec4'),
    halfW = uFrustum.x,
    halfH = uFrustum.y,
    S = min(halfW, halfH).mul(anchor.z),
    cx = anchor.x.add(uFrustum.z.mul(anchor.w)).mul(halfW),
    cy = anchor.y.add(uFrustum.w.mul(anchor.w)).mul(halfH),
    viewPos = vec4(
      cx.add(positionLocal.x.mul(S)),
      cy.add(positionLocal.y.mul(S)),
      float(-DEPTH).add(positionLocal.z.mul(S)),
      1,
    );
  m.positionNode = cameraWorldMatrix.mul(viewPos).xyz;
  const f = clamp(normalLocal.z, 0, 1);
  m.colorNode = mix(rgb(dark), rgb(rim), smoothstep(0.1, 0.9, normalLocal.y).mul(0.45));
  m.opacityNode = smoothstep(0.0, 0.62, f).mul(0.92);

  const mesh = new Mesh(join(parts), m);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 7;
  mesh.frustumCulled = false;

  let init = false,
    sx = 0,
    sy = 0;
  mesh.onBeforeRender = (_r, _s, camera) => {
    const cam = camera as PerspectiveCamera;
    const fov = ((cam.fov ?? 27) * Math.PI) / 180;
    const aspect = cam.aspect ?? 16 / 9;
    const h = DEPTH * Math.tan(fov * 0.5);
    const w = h * aspect;
    if (!init) {
      sx = cam.position.x;
      sy = cam.position.y;
      init = true;
    } else {
      sx += (cam.position.x - sx) * 0.14;
      sy += (cam.position.y - sy) * 0.14;
    }
    const lagX = Math.max(-0.055, Math.min(0.055, (sx - cam.position.x) * 0.14));
    const lagY = Math.max(-0.035, Math.min(0.035, (sy - cam.position.y) * 0.12));
    uFrustum.value.set(w, h, lagX, lagY);
  };
  return mesh;
}
