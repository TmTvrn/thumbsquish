/**
 * The bellows down its back: three shells, one behind the other, and a stub before the tail. Each is one fan of ribs out of one root on the ridge: the middle rib stands up from the back, the outer ones spread to both sides and lie back along the body.
 * It is hollow behind like a cupped hand, and its edge is rolled over.
 * Laid anew on every beat, because they are what its breath is seen by: full they stand up round and wide, empty they lie folded on its back.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { clamp, smooth } from '../../core/math';
import { noise } from '../sculpt';

/** The root of each (x, y), how big it is, how many ribs. From the shoulders to the tail. */
export const FINS = [
  { x: 0.2, y: 2.64, size: 1.3, ribs: 11, seed: 1 },
  { x: -0.46, y: 2.1, size: 1.5, ribs: 13, seed: 4 },
  { x: -1.05, y: 1.45, size: 1.25, ribs: 11, seed: 7 },
  { x: -1.5, y: 0.8, size: 0.75, ribs: 7, seed: 9 },
];
/** Across it, and from the root to the edge. */
const M = 120,
  /** how far up the rows lie: close together where the edge rolls over */ UP = [0, 0.3, 0.58, 0.8, 0.93, 1],
  N = UP.length - 1,
  SIDE = (M + 1) * (N + 1);

export interface FinPose {
  /** 0 empty, flat on its back; 1 full */ puff: number;
  /** the edge hangs behind (+) or is blown forward (-) */ trail: number;
  /** torn: it only hangs there, down the side */ torn: number;
}

export function fins() {
  const sheets = FINS.length,
    n = sheets * SIDE * 2,
    P = new Float32Array(n * 3),
    U = new Float32Array(n * 2),
    I = [];
  for (let f = 0; f < sheets; f++) {
    const at = (s, i, j) => (f * 2 + s) * SIDE + j * (M + 1) + i,
      tri = (a, b, c) => I.push(a, b, c),
      { ribs, seed } = FINS[f];
    for (let s = 0; s < 2; s++)
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= M; i++) {
          // eight ribs to a picture
          U.set([((i / M) * ribs) / 8 + seed * 0.125, UP[j]], at(s, i, j) * 2);
          if (i === M || j === N) continue;
          const [a, b, c, d] = [at(s, i, j), at(s, i + 1, j), at(s, i, j + 1), at(s, i + 1, j + 1)];
          if (s) {
            tri(a, c, b);
            tri(b, c, d);
          } else {
            tri(a, b, c);
            tri(b, d, c);
          }
        }
    // its edge is closed: the two faces meet all round
    for (let i = 0; i < M; i++) {
      tri(at(0, i, N), at(0, i + 1, N), at(1, i, N));
      tri(at(1, i, N), at(0, i + 1, N), at(1, i + 1, N));
    }
    for (let j = 0; j < N; j++) {
      tri(at(0, 0, j), at(0, 0, j + 1), at(1, 0, j));
      tri(at(1, 0, j), at(0, 0, j + 1), at(1, 0, j + 1));
      tri(at(0, M, j), at(1, M, j), at(0, M, j + 1));
      tri(at(1, M, j), at(1, M, j + 1), at(0, M, j + 1));
    }
  }
  // its shadow needs a tenth of that
  const shade = [];
  for (let k = 0; k < sheets * 2; k++)
    for (const [low, high] of [
      [0, 2],
      [2, N],
    ])
      for (let i = 0; i < M; i += 5) {
        const [a, b, c, d] = [low, low, high, high].map((j, q) => k * SIDE + j * (M + 1) + i + (q % 2) * 5);
        if (k % 2) shade.push(a, c, b, b, c, d);
        else shade.push(a, b, c, b, d, c);
      }
  const g = new BufferGeometry(),
    A = new BufferAttribute(P, 3);
  g.setAttribute('position', A);
  g.setAttribute('uv', new BufferAttribute(U, 2));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(I);
  const mid = new Float32Array(SIDE * 3),
    p = new Vector3(),
    q = new Vector3(),
    du = new Vector3(),
    dv = new Vector3(),
    // what does not change from beat to beat
    fixed = FINS.map((F) =>
      Array.from({ length: SIDE }, (_, k) => {
        const u = (k % (M + 1)) / M,
          v = UP[Math.floor(k / (M + 1))];
        return [
          Math.sin(u * F.ribs * Math.PI * 2),
          noise(u * 4 + F.seed * 3 + 0.2, 0.5),
          noise(u * 10 + F.seed, v * 2, 3),
        ];
      }),
    );
  return {
    geometry: g,
    shade,
    /** move: takes a point of the resting back (and which fin) to where it is now. */
    lay(pose: FinPose[], move: (v: Vector3, fin: number) => void) {
      for (let f = 0; f < sheets; f++) {
        const F = FINS[f],
          { puff, trail, torn } = pose[f],
          full = clamp(puff, 0, 1.35),
          open = Math.min(1, 0.12 + 0.88 * full);
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= M; i++) {
            const k = j * (M + 1) + i,
              u = i / M,
              v = UP[j],
              [rib, wave, ruff] = fixed[f][k],
              // from one side over the ridge to the other
              w = (u * 2 - 1) * 1.62,
              c = Math.cos(w),
              out = Math.sin(w),
              long =
                F.size * (1 - 0.2 * out * out) * (0.92 + 0.2 * wave + 0.012 * rib) * (0.8 + 0.2 * Math.min(1, full)),
              // the edge rolls over, forward and down
              roll = smooth(0.8, 1, v),
              reach = (v - 0.08 * roll) * (1 + 1.5 * c * (1 - c) * open),
              bow = Math.sin(Math.PI * Math.min(1, v * 0.92)) * 0.2,
              up = c * open,
              // the middle rib stands up from the back; what does not stand lies back along the body
              bx = -0.36 * up - (0.8 + 0.3 * open) * (1 - up) - 0.25 * trail * v * c,
              by = 1.0 * up + (0.62 * open - 0.6) * (1 - up) + 0.1 * trail * v * c,
              fore = (bow + 0.12 * roll) * up,
              wavy = (0.02 * rib + 0.07 * (wave - 0.5)) * v * F.size * c;
            let x = F.x + long * (reach * bx + fore) - 0.8 * wavy,
              y = F.y + long * (reach * by - 0.06 * roll) + 0.5 * wavy,
              z =
                long * out * (0.12 + 0.72 * reach + bow * 0.7) +
                (0.024 * rib + 0.07 * (wave - 0.5)) * v * F.size * out +
                0.05 * ruff * v;
            if (torn > 0) {
              // over it goes, down its side
              const h = torn * v;
              z += h * 0.8 * F.size;
              y -= h * (0.5 + 0.5 * c) * F.size;
              x -= h * 0.12 * u;
            }
            p.set(x, y, z);
            move(p, f);
            mid[k * 3] = p.x;
            mid[k * 3 + 1] = p.y;
            mid[k * 3 + 2] = p.z;
          }
        // two faces of it, a finger apart, and the edge rolled thicker
        const at = (o, i, j) => o.fromArray(mid, (clamp(j, 0, N) * (M + 1) + clamp(i, 0, M)) * 3);
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= M; i++) {
            at(du, i + 1, j).sub(at(q, i - 1, j));
            at(dv, i, j + 1).sub(at(q, i, j - 1));
            du.cross(dv).normalize();
            const v = UP[j],
              thick = 0.05 * (1 - v) + 0.022 + 0.032 * smooth(0.72, 0.92, v) * (1 - 0.7 * smooth(0.95, 1, v));
            at(p, i, j);
            for (let s = 0; s < 2; s++) {
              const k = ((f * 2 + s) * SIDE + j * (M + 1) + i) * 3,
                d = s ? -thick : thick;
              P[k] = p.x + du.x * d;
              P[k + 1] = p.y + du.y * d;
              P[k + 2] = p.z + du.z * d;
            }
          }
      }
      A.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
