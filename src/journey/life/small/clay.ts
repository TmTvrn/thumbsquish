/** The bodies of the small ones (after level/b1): stack-pucks, nudge-pegs, wick-lumps, and rings that fly. One geometry a kind, its colours in it, so that a whole crowd is one draw. */
// @ts-nocheck
import { BufferAttribute, SphereGeometry, TorusGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { dyed, flesh, hewn } from '../../friends/clay';
import { rgb } from '../../materials/living';
import { boulder, join, noise, strand } from '../../sculpt';
const { attribute, uniform } = TSL as any;

const indexed = (g) => {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
};
/** An eye in a face that looks along z: ball, pupil, a heavy lid above and a thin one below. shut: 0 wide .. 1 */
const eye = (x: number, y: number, z: number, r: number, lid: string, shut: number, side = 0) => {
  const half = (up) => {
    const g = new SphereGeometry(r * 1.17, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    if (!up) g.rotateX(Math.PI);
    return indexed(dyed(g.rotateX(up ? -0.95 + 1.42 * shut : 0.55), lid, 0.1));
  };
  return [
    dyed(boulder(r, { rough: 0.01, detail: 14 }), '#efe3c8', 0.05),
    dyed(
      boulder([r * 0.5, r * 0.52, r * 0.2], { rough: 0.02, detail: 10 }).translate(side * r * 0.3, -r * 0.06, r * 0.88),
      '#120d0c',
      0,
    ),
    half(true),
    half(false),
  ].map((g) => g.translate(x, y, z));
};

/** How brightly the wick-lumps' mouths burn. */
export const WICK = uniform(1);

export function bodyFor(kind) {
  if (kind === 'stack') {
    // a flat puck with one weary eye in its rim (its colour comes with the place in the pile)
    const p = hewn([0.33, 0.125, 0.31], {
      seed: 6,
      cuts: 46,
      uneven: 0.05,
      dyes: ['#f4ece4', '#e6dcd2', '#fff8ee'],
      detail: 34,
    });
    // upright sides: pushed out to a round-cornered disc
    const P = p.g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = Math.min(1, Math.abs(P.getY(i)) / 0.125),
        r = Math.hypot(P.getX(i) / 0.33, P.getZ(i) / 0.31) || 1e-4,
        k = Math.min(1.6, (1 - y ** 5) ** 0.2 / Math.max(0.2, Math.sqrt(Math.max(0, 1 - y * y))));
      if (r > 0.25) P.setXYZ(i, P.getX(i) * k, P.getY(i), P.getZ(i) * k);
    }
    p.g.computeVertexNormals();
    return join([p.g.translate(0, 0.115, 0), ...eye(0.02, 0.125, 0.285, 0.062, '#e0d4c8', 0.5, 0.2)]);
  }
  if (kind === 'jumper') {
    // a peg, heavy below, one great eye near the top
    const p = hewn([0.25, 0.34, 0.24], {
        seed: 9,
        cuts: 90,
        uneven: 0.03,
        dyes: ['#c8643a', '#bd5a34', '#d27046'],
        detail: 36,
      }),
      P = p.g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const k = 1.12 - 0.62 * Math.max(0, P.getY(i) + 0.05);
      P.setXYZ(i, P.getX(i) * k, P.getY(i), P.getZ(i) * k);
    }
    p.g.computeVertexNormals();
    return join([p.g.translate(0, 0.33, 0), ...eye(0.02, 0.5, 0.165, 0.082, '#b4532f', 0.12)]);
  }
  if (kind === 'flyer') {
    // a ring of blue clay with two eyes on its rim and three beads on threads below
    const ring = new TorusGeometry(0.26, 0.085, 12, 30).rotateX(Math.PI / 2),
      P = ring.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + 0.03 * noise(P.getX(i) * 5, P.getZ(i) * 5, 2));
    ring.computeVertexNormals();
    return join([
      dyed(ring, '#6f96ab', 0.35),
      ...[-0.075, 0.075].flatMap((x) => eye(x, 0.075, 0.25, 0.045, '#5d8499', 0.2)),
      ...[
        [-0.2, 0.05, 0.3],
        [0.03, -0.24, 0.4],
        [0.21, 0.08, 0.27],
      ].flatMap(([x, z, l], i) => [
        dyed(strand([[x, 0, z], [x + 0.015, -l * 0.5, z], [x, -l, z]], 0.008, { sides: 5, step: 0.08 }), '#8fa9b3'), // prettier-ignore
        dyed(boulder(0.036, { seed: i + 2, detail: 9 }).translate(x, -l - 0.02, z), '#9db5bb'),
      ]),
    ]);
  }
  // the wick-lump: a squat dark stone in folds, and in its mouth a light
  const low = hewn([0.31, 0.17, 0.27], {
      seed: 14,
      cuts: 64,
      uneven: 0.05,
      dyes: ['#5d5751', '#524c48', '#6a625a'],
      detail: 34,
      sits: 0.8,
    }),
    top = hewn([0.24, 0.17, 0.215], {
      seed: 17,
      cuts: 60,
      uneven: 0.04,
      dyes: ['#5d5751', '#524c48', '#6a625a'],
      detail: 32,
    }),
    mouth = dyed(
      boulder([0.14, 0.036, 0.05], { seed: 3, rough: 0.12, detail: 16 }).translate(0, 0.262, 0.218),
      '#e08a2c',
      0,
    ),
    rest = [
      low.g.translate(0, 0.15, 0),
      top.g.translate(0, 0.37, -0.01),
      ...eye(-0.085, 0.425, 0.17, 0.05, '#4a4541', 0.24),
      ...eye(0.085, 0.425, 0.17, 0.05, '#4a4541', 0.24),
    ];
  for (const g of rest) g.setAttribute('lit', new BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  mouth.setAttribute('lit', new BufferAttribute(new Float32Array(mouth.attributes.position.count).fill(1), 1));
  return join([...rest, mouth]);
}
export function skinFor(kind) {
  const m = flesh({ size: 0.7, rough: kind === 'flyer' ? 0.5 : 0.74 });
  if (kind === 'glow') m.emissiveNode = rgb('#ff7a1c').mul(attribute('lit', 'float')).mul(WICK).mul(0.9);
  return m;
}
/** The three in a pile, from below: terracotta, ochre, terracotta. */
export const PILE = ['#b8614a', '#c2913f', '#b0705c'];
