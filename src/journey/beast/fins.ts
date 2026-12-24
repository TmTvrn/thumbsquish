/**
 * The bellows down its back: three folded fins, one behind the other, and a stub before the tail. Each is a fan of ribs out of one root on the ridge, cupped like a hand:
 * the middle ribs lie back along the body, those at the sides stand up. Laid anew on every beat, because they are what its breath is seen by: full they stand round and wide, empty they lie flat on its back.
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { clamp, smooth } from '../../core/math';
import { noise } from '../sculpt';

/** Where each grows (x, y), how big it is, how many ribs. From the shoulders to the tail. */
export const FINS = [
  { x: 0.32, y: 2.66, size: 1.34, ribs: 11, seed: 1, lean: -0.02 },
  { x: -0.42, y: 2.24, size: 1.46, ribs: 12, seed: 4, lean: 0 },
  { x: -1.08, y: 1.66, size: 1.26, ribs: 11, seed: 7, lean: 0.04 },
  { x: -1.74, y: 0.92, size: 0.62, ribs: 6, seed: 9, lean: 0.05 },
];
/** Across, and from the root to the edge. */
const M = 48,
  N = 9,
  SIDE = (M + 1) * (N + 1);

export interface FinPose {
  /** 0 empty, flat on its back; 1 full */ puff: number;
  /** the edge hangs behind (+) or is blown forward (-) */ trail: number;
  /** torn: it only hangs there, down the side */ torn: number;
}

export function fins() {
  const n = FINS.length * SIDE * 2,
    P = new Float32Array(n * 3),
    U = new Float32Array(n * 2),
    I = [];
  FINS.forEach((_, f) => {
    for (let s = 0; s < 2; s++)
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= M; i++) {
          const k = f * SIDE * 2 + s * SIDE + j * (M + 1) + i;
          U.set([i / M + f * 0.37, j / N], k * 2);
          if (i < M && j < N) {
            const a = k,
              b = k + 1,
              c = k + M + 1,
              d = c + 1;
            if (s) I.push(a, c, b, b, c, d);
            else I.push(a, b, c, b, d, c);
          }
        }
    // its edge is closed: the two sides meet all round
    const at = (s, i, j) => f * SIDE * 2 + s * SIDE + j * (M + 1) + i;
    for (let i = 0; i < M; i++)
      I.push(at(0, i, N), at(0, i + 1, N), at(1, i, N), at(1, i, N), at(0, i + 1, N), at(1, i + 1, N));
    for (let j = 0; j < N; j++) {
      I.push(at(0, 0, j), at(0, 0, j + 1), at(1, 0, j), at(1, 0, j), at(0, 0, j + 1), at(1, 0, j + 1));
      I.push(at(0, M, j), at(1, M, j), at(0, M, j + 1), at(1, M, j), at(1, M, j + 1), at(0, M, j + 1));
    }
  });
  const g = new BufferGeometry(),
    A = new BufferAttribute(P, 3);
  g.setAttribute('position', A);
  g.setAttribute('uv', new BufferAttribute(U, 2));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(I);
  const mid = new Float32Array(SIDE * 3),
    p = new Vector3(),
    du = new Vector3(),
    dv = new Vector3();
  return {
    geometry: g,
    /** move: takes a point of the resting back (and which fin) to where it is now. */
    lay(pose: FinPose[], move: (v: Vector3, fin: number) => void) {
      FINS.forEach((F, f) => {
        const { puff, trail, torn } = pose[f],
          full = clamp(puff, -0.1, 1.35),
          // backwards along the ridge, and out of it
          bx = -0.74 + F.lean,
          by = -0.67 - F.lean,
          nx = by,
          ny = -bx;
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= M; i++) {
            const v = j / N,
              u = (i / M) * 2 - 1,
              a = u * (1.5 + 0.55 * full),
              c = Math.cos(a),
              s = Math.sin(a),
              // the ribs: deep folds near the edge, none at the root. Between them the skin bellies out
              rib = Math.cos((u + 0.03 * noise(u * 3, F.seed, v)) * F.ribs * Math.PI),
              ruff = 0.03 * noise(u * 5 + F.seed, v * 2, 3) * v,
              long =
                F.size *
                (0.94 + 0.06 * c + 0.006 * rib + 0.07 * noise(u * 2.3 + F.seed * 3, 0.5)) *
                (1 - 0.5 * Math.abs(u) ** 3.2),
              t = Math.sin((v * Math.PI) / 2) ** 0.9,
              up = (1 - c) * (0.2 + 0.42 * full) + 0.24 + 0.42 * full + 0.1 * torn,
              cup = Math.sin(Math.PI * v) * (0.02 + 0.16 * full),
              curl = smooth(0.7, 1, v) * (0.1 + 0.1 * full);
            const back =
                long * t * (0.46 + 0.68 * c) * (1 - 0.18 * full) - 0.12 * Math.abs(s) * t + trail * v * v * 0.4,
              out =
                long * (t * up - cup * 0.5 + curl * 0.35) +
                0.042 * rib * v * (1.3 - 0.5 * full) * (1 - 0.6 * smooth(0.75, 1, v)) +
                ruff,
              wide = long * t * s * (0.52 + 0.24 * full) + 0.11 * u * (1 - v);
            let x = F.x + bx * back + nx * out,
              y = F.y + by * back + ny * out,
              z = wide * (1 + curl * 0.6);
            if (torn > 0) {
              // over it goes, to our side
              const h = torn * v;
              z = z * (1 - 0.3 * torn) + h * 0.75 * F.size;
              y -= h * h * 1.0 * F.size + 0.25 * h;
            }
            p.set(x, y, z);
            move(p, f);
            mid.set([p.x, p.y, p.z], (j * (M + 1) + i) * 3);
          }
        // two sides of it, a finger apart, and the edge rolled a little thicker
        const at = (o, i, j) => o.fromArray(mid, (clamp(j, 0, N) * (M + 1) + clamp(i, 0, M)) * 3),
          q = new Vector3();
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= M; i++) {
            at(du, i + 1, j).sub(at(q, i - 1, j));
            at(dv, i, j + 1).sub(at(q, i, j - 1));
            du.cross(dv).normalize();
            const v = j / N,
              thick = 0.06 * (1 - v) + 0.026 + 0.03 * smooth(0.7, 0.92, v) * (1 - 0.75 * smooth(0.93, 1, v));
            at(p, i, j);
            for (let s = 0; s < 2; s++) {
              const k = (f * SIDE * 2 + s * SIDE + j * (M + 1) + i) * 3,
                d = s ? -thick : thick;
              P[k] = p.x + du.x * d;
              P[k + 1] = p.y + du.y * d;
              P[k + 2] = p.z + du.z * d;
            }
          }
      });
      A.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
