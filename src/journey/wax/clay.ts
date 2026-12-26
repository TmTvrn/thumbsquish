/**
 * What the creatures and things of the second level are made of: one place for their colours, skins and eyes, so that everybody shares them.
 *   made(f, box, cell, paint)   a shape by distance (worlds/field.ts) as a mesh's geometry
 *   MINE.<name>()   a material, made once: 'hide' the slow one, 'copper' leaves and shells, 'lit' the same while it rings, 'amber' warm wax, 'pale' wax that has set, 'wet' mouths, 'bark' roots
 *   eyeball(), lid()   the eyes of everybody here: a ball that looks along +z, and a thick lid that turns round it (upper(), lower())
 *   limb(points, r)   a bent root
 */
// @ts-nocheck
import { BufferAttribute, LatheGeometry, Mesh, MeshPhysicalNodeMaterial, SphereGeometry, Vector2 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { hide, rgb } from '../materials/living';
import { bumps, heaps, net, skinned, step, type Field } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { amber, bark, press, speckled } from '../worlds/wax-surface';
const { float, mix, normalView, normalWorld, normalize, positionGeometry, positionView, pow, smoothstep, vec3 } =
  TSL as any;

export const made = (f: Field, box, cell: number, paint, shadow = 0.8) =>
  skinned(net(f, box[0], box[1], cell), f, paint, shadow);
export const put = (g, m, to, at = [0, 0, 0], shade = true) => {
  const q = new Mesh(g, m);
  q.position.set(...at);
  q.castShadow = q.receiveShadow = shade;
  to.add(q);
  return q;
};
/** How far from a ball that is not round. */
export const egg = (x, y, z, a, b, c) => {
  const k = Math.hypot(x / a, y / b, z / c),
    l = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return l < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / l;
};
/** How far from a straight piece with round ends, thinner toward the end. */
export const rod = (x, y, z, a, b, ra, rb = ra) => {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz)));
  return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - ra - (rb - ra) * t;
};
/** Colours laid on a shape that was not made by distance (a lathe, a ball). */
export function tinted(g, paint) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    c = new Float32Array(p.count * 4),
    o = { r: 1, g: 1, b: 1, mix: 0 };
  for (let i = 0; i < p.count; i++) {
    paint(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), o);
    c.set([o.r, o.g, o.b, o.mix], i * 4);
  }
  g.setAttribute('skin', new BufferAttribute(c, 4));
  g.deleteAttribute('uv');
  return g;
}

const [VERDIGRIS, DEEPGREEN, COPPER, DARKCOPPER, GLOW, PALE, CREAM, SHADE] = colours(
  '#8cbcab', '#477a70', '#b8683e', '#5e3226', '#f0a24e', '#e6cf9c', '#f3e4bd', '#b98f55'); // prettier-ignore
/** Copper that has grown green: bare where it is touched (ridges, edges), dark in its dents. `bare`: 0..1 there. */
export function verdigris(o, x, y, z, bare: number, deep = 0) {
  const n = heaps(x * 2.3, y * 2.3, z * 2.3 + 4),
    b = step(0.45, 0.75, bare + 0.35 * n);
  lay(o, DEEPGREEN, VERDIGRIS, step(-0.45, 0.35, n - deep));
  // where it has not gone green yet: brown patches, with copper in the middle of them
  const p = heaps(x * 1.5 + 9, y * 1.5, z * 1.5);
  over(o, DARKCOPPER, 0.9 * step(0.02, 0.22, p));
  over(o, COPPER, Math.max(b, 0.8 * step(0.2, 0.45, p)));
  o.mix = (1 - b) * (1 - 0.8 * step(0.05, 0.25, p));
}
/** The same while it rings: warm all over. */
export function ringing(o, x, y, z, bare: number) {
  lay(o, DARKCOPPER, COPPER, step(-0.35, 0.15, heaps(x * 3.3, y * 3.3, z * 3.3 + 4)));
  over(o, GLOW, step(0.25, 0.9, bare + 0.5 * heaps(x * 2.3, y * 2.3, z * 2.3 + 4)));
  o.mix = 0;
}
export { amber };
/** Wax that has set: pale, dull, a little brown in the folds. */
export const pale = (x, y, z, nx, ny, nz, o) => {
  lay(o, SHADE, PALE, step(-0.7, 0.1, bumps(x * 1.7, y * 1.7, z * 1.7) + 0.5 * ny));
  over(o, CREAM, step(0.35, 0.9, ny));
  o.mix = 0;
};

const kept = new Map(),
  once =
    (name, make) =>
    (...a) => {
      const key = name + a.join();
      if (!kept.has(key)) kept.set(key, make(...a));
      return kept.get(key);
    };
export const MINE = {
  hide: once('hide', () =>
    skin(
      { layer: 'skin', size: 1.3, rough: 0.66, bump: 2, own: 0.35, contrast: 1.3 },
      { layer: 'bark', size: 1.7, rough: 0.9, bump: 1.1, own: 0.3, contrast: 0.8 },
      { local: true },
    ),
  ),
  copper: once('copper', () =>
    Object.assign(
      skin(
        { layer: 'copper', size: 0.9, rough: 0.33, bump: 1.5, own: 0.3 },
        { layer: 'copper', size: 0.8, rough: 0.72, bump: 1.2, own: 0.25 },
        { local: true, then: speckled },
      ),
      { metalness: 0.15 },
    ),
  ),
  lit: once('lit', () =>
    Object.assign(
      skin(
        { layer: 'copper', size: 0.9, rough: 0.24, bump: 1.2, own: 0.35 },
        { layer: 'copper', size: 0.9, rough: 0.3 },
        { local: true, lit: { color: '#ff8a2c', power: 0.17 } },
      ),
      { metalness: 0.2 },
    ),
  ),
  amber: once('amber', () => {
    const m = skin(
        { layer: 'jelly', size: 1.7, rough: 0.12, bump: 0.5, own: 0.3, contrast: 0.7 },
        { layer: 'jelly', size: 1.7, rough: 0.2 },
        { local: true, coat: 1, lit: { color: '#ff6a10', power: 0.2 } },
      ),
      // the light goes in on one side, is gathered, and comes out on the other
      out = pow(normalWorld.dot(normalize(vec3(0.62, -0.62, 0.3))).clamp(0, 1), 2.2);
    m.emissiveNode = m.emissiveNode.add(rgb('#ffa53a').mul(out).mul(0.75));
    return m;
  }),
  pale: once('pale', () =>
    skin(
      { layer: 'jelly', size: 1.9, rough: 0.5, bump: 0.9, own: 0.12, contrast: 0.4 },
      { layer: 'jelly', size: 1.9, rough: 0.5 },
      { local: true, coat: 0.25, lit: { color: '#c98a3a', power: 0.1 } },
    ),
  ),
  wet: once('wet', () =>
    skin(
      { layer: 'skin', size: 0.7, rough: 0.3, bump: 1, own: 0.2, contrast: 0.6 },
      { layer: 'skin', size: 0.7, rough: 0.5 },
      { local: true, coat: 0.7 },
    ),
  ),
  bark: once('bark', () =>
    skin(
      { layer: 'bark', size: 4, rough: 0.75, bump: 0.6, own: 0.15, contrast: 0.6 },
      { layer: 'moss', size: 1.6, rough: 0.95 },
    ),
  ),
  /** a root whose grain runs along it (land.ts, cord) */ root: once('root', () =>
    skin(
      { layer: 'bark', size: 3, rough: 0.82, bump: 0.45, own: 0.15, contrast: 0.5 },
      { layer: 'moss', size: 1.6, rough: 0.95 },
      { at: TSL.attribute('grain', 'vec3') },
    ),
  ),
  /** the same, enormous and far away */ farRoot: once('farRoot', () =>
    skin(
      { layer: 'bark', size: 9, rough: 0.92, bump: 0.5, own: 0.15, contrast: 0.5 },
      { layer: 'bark', size: 9, rough: 0.92 },
      { at: TSL.attribute('grain', 'vec3') },
    ),
  ),
  /** the wall far inside a hollow root: soft, no shine */ wall: once(
    'wall',
    () =>
    skin({ layer: 'bark', size: 7, rough: 0.95, bump: 0.5, own: 0.1, contrast: 0.45 }, { layer: 'bark', size: 7, rough: 0.95 }), // prettier-ignore
  ),
  rope: once('rope', () => hide({ layer: 'rope', tint: '#6b4a33', size: 0.9, rough: 0.95 })),
  /** an eye that looks along +z. `iris`: its colour. `wide`: how big the pupil is, in radians */
  eye: once('eye', (iris = '#8a5a26', wide = 0.42) => {
    const p = normalize(positionGeometry),
      a = p.z.clamp(-1, 1).acos().toVar(),
      m = hide({
        layer: 'eye',
        tint: '#efe0c4',
        size: 1.4,
        bump: 0.2,
        rough: 0.22,
        coat: 1,
        contrast: 0.5,
        then: (c) => {
          const rays = p.x.atan(p.y).mul(9).sin().mul(0.1).add(0.95),
            ring = mix(rgb(iris).mul(rays), rgb(iris).mul(0.35), smoothstep(wide + 0.12, wide + 0.3, a));
          return mix(
            rgb('#080606'),
            mix(ring, c, smoothstep(wide + 0.27, wide + 0.34, a)),
            smoothstep(wide - 0.03, wide + 0.03, a),
          );
        },
      });
    return m;
  }),
  /** spit, and clear wax: blown up like a ball */ bubble: once('bubble', () => {
    const m = new MeshPhysicalNodeMaterial(),
      f = normalView.dot(positionView.negate().normalize()).clamp(0, 1),
      edge = pow(float(1).sub(f), 2);
    m.colorNode = mix(rgb('#f0d8a4'), rgb('#fff0d0'), edge);
    m.emissiveNode = vec3(1, 0.75, 0.42).mul(edge).mul(0.25);
    m.roughness = 0.08;
    m.clearcoat = 1;
    m.transparent = true;
    m.depthWrite = false;
    m.opacityNode = edge.mul(0.75).add(0.14);
    return m;
  }),
};
/** `fine`: how many corners round it; less for small ones */
export const ball = once('ball', (fine = 28) => new SphereGeometry(1, fine, Math.round(fine * 0.64)));
/** A thick lid, for a ball of radius 1: half a shell with a rolled edge. The pole is up; turned round x it shuts (+) or opens (-). */
export const lid = once('lid', (kind: string, isUpper = 0, fine = 26) => {
  const p = [new Vector2(0, 1.17)],
    out = 1.17,
    inn = 1.02,
    N = Math.round(fine / 3);
  for (let i = 1; i <= N; i++) {
    const a = (i / N) * 1.5;
    p.push(new Vector2(Math.sin(a) * out, Math.cos(a) * out));
  }
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * Math.PI,
      m = (out + inn) / 2 + 0.015,
      r = 0.095;
    p.push(new Vector2(m + Math.cos(a) * r, 0.03 - Math.sin(a) * r));
  }
  const g = new LatheGeometry(p.reverse(), fine);
  return tinted(g, (x, y, z, ...q) => LIDS[kind](x, y + 0.12 * (1 - isUpper), z, ...q));
});
const [FLESH, FLESHDARK, LINE] = colours('#b57a63', '#7d4c40', '#2c100c'),
  [LIDROSE, LIDSHADE] = colours('#d79a80', '#94543f');
const LIDS = {
  slow: (x, y, z, nx, ny, nz, o) => {
    lay(o, FLESHDARK, FLESH, step(0, 0.35, y + 0.15 * bumps(x * 3, y * 3, z * 3)));
    over(o, LINE, step(0.075, 0.035, y));
    o.mix = 0;
  },
  shell: (x, y, z, nx, ny, nz, o) => {
    // a crease over the edge, and a dark line where the two meet
    lay(o, LIDSHADE, LIDROSE, step(0.1, 0.4, y + 0.1 * bumps(x * 3, y * 3, z * 3)));
    over(o, LIDSHADE, 0.8 * Math.exp(-(((y - 0.52) / 0.06) ** 2)));
    over(o, LINE, step(0.13, 0.05, y));
    o.mix = 0;
  },
};
/** A bent root through these points: [x, y, z, r]. */
export function limb(points, cell = 0.22) {
  const lo = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k] - p[3])) - 0.5),
    hi = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k] + p[3])) + 0.5),
    f: Field = (x, y, z) => {
      let d = 99;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i];
        if (x < Math.min(a[0], b[0]) - 2.5 || x > Math.max(a[0], b[0]) + 2.5) continue;
        d = Math.min(d, rod(x, y, z, a, b, a[3], b[3]));
      }
      return d > 1 ? d : d - 0.3 * press(x * 1.3, y * 1.3, z * 1.3) * Math.min(1, points[0][3] * 1.5);
    };
  return made(f, [lo, hi], cell, bark, 0.7);
}
/** Smooth points between these, for limb(). */
export function bend(points, n = 5) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(
        b.map(
          (_, j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  }
  return [...out, points[points.length - 1]];
}

const [NIGHT, PLUM, DUST] = colours('#2a171d', '#54303a', '#8a6f62');
/** The inside of a hollow root, far behind him: folds of bark that go up or along, dark and dull, so that he stands out before it. `up`: they go up. light: how bright it is there (1). */
export async function hollow(
  to,
  rest,
  [u0, u1, y0, y1]: number[],
  z0: number,
  up = false,
  light: (x: number, y: number) => number = () => 1,
) {
  const fold = (x, y) => (up ? press(y * 0.45, x * 0.55, z0) : press(x * 0.45, y * 0.55, z0)),
    f: Field = (x, y, z) => (z - z0 - 1.1 * fold(x, y) + 0.5 - 3 * step(u0 + 6, u0, x)) * (x < u0 + 6 ? 0.5 : 0.7), // (at its left it comes round toward us)
    paint = (x, y, z, nx, ny, nz, o) => {
      const k = z - 3 * step(u0 + 6, u0, x);
      lay(o, NIGHT, PLUM, step(z0 - 1.2, z0 + 0.1, k));
      over(o, DUST, 0.5 * step(z0 - 0.4, z0 + 0.3, k) + 0.12);
      const l = light(x, y);
      ((o.r *= l), (o.g *= l), (o.b *= l));
      o.mix = 0;
    },
    CELL = 0.5,
    g = (v) => Math.floor(v / CELL) * CELL;
  for (let x = u0; x < u1; x += 12)
    for (let y = y0; y < y1; y += 12) {
      const m = put(made(f, [[g(x) - CELL, g(y) - CELL, g(z0 - 1.8)], [g(Math.min(u1, x + 12)) + CELL, g(Math.min(y1, y + 12)) + CELL, z0 + (x < u0 + 6 ? 3.9 : 0.9)]], CELL, paint, 0.9), MINE.wall(), to); // prettier-ignore
      m.castShadow = false;
      await rest?.();
    }
}
