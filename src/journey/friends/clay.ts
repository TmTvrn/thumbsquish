/** What the friends are made of: lumps cut into shape with a knife, faces of small parts that are swapped for others (as in a stop-motion film), and threads of his clay that run along their cracks. */
// @ts-nocheck
import {
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshPhysicalNodeMaterial,
  SphereGeometry,
  type BufferGeometry,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { matter } from '../materials/matter';
import { rgb } from '../materials/living';
import { boulder, dice, join, noise, strand, v3 } from '../sculpt';
const { attribute, float, mix, smoothstep, uniform } = TSL as any;

const lin = (c) => new Color(c);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Only what every part has, so that parts can be joined. */
const bare = (g: BufferGeometry) => {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
};
/** One colour all over, darker underneath. */
export function dyed(g, color, under = 0.25) {
  const c = lin(color),
    N = g.attributes.normal,
    a = new Float32Array(N.count * 3);
  for (let i = 0; i < N.count; i++) {
    const k = 1 - under * Math.max(0, -N.getY(i));
    a.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(a, 3));
  return bare(g);
}

export interface Hewn {
  seed: number;
  /** how many cuts */ cuts?: number;
  /** how unevenly deep they go */ uneven?: number;
  detail?: number;
  /** the colours of the cuts, one of them for each */ dyes: string[];
  /** a bowl pressed into it: where it points, how wide (radians), how deep (of its radius) */
  bowl?: { to: [number, number, number]; wide: number; deep: number };
  /** what is below its middle is this much flatter */ sits?: number;
}
/** An egg with radii r, cut to shape: every cut leaves a flat place. `on(dir)`: the point of its skin in that direction. */
export function hewn(r: [number, number, number], o: Hewn) {
  const d = dice(o.seed),
    n = o.cuts ?? 80,
    dirs = [],
    dyes = o.dyes.map(lin);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n,
      q = Math.sqrt(1 - y * y),
      a = i * 2.39996;
    dirs.push([
      v3(Math.cos(a) * q + (d() - 0.5) * 0.3, y + (d() - 0.5) * 0.3, Math.sin(a) * q + (d() - 0.5) * 0.3).normalize(),
      1 + (d() - 0.5) * 2 * (o.uneven ?? 0.04),
      dyes[Math.floor(d() * dyes.length)],
      0.88 + 0.24 * d(),
    ]);
  }
  const bowl = o.bowl && v3(...o.bowl.to).normalize();
  const skin = (v) => {
    let sum = 0,
      best = -1,
      who = null;
    for (const c of dirs) {
      const k = v.dot(c[0]) / c[1];
      if (k < 0.6) continue;
      sum += Math.exp(k * 300 - 270);
      if (k > best) ((best = k), (who = c));
    }
    let h = 300 / (Math.log(sum) + 270),
      dark = 0;
    if (bowl) {
      const a = Math.acos(Math.min(1, v.dot(bowl))) / o.bowl.wide;
      dark = smooth(1.0, 0.72, a);
      h *= 1 - o.bowl.deep * smooth(1, 0.5, a) + 0.05 * Math.exp(-(((a - 1.12) / 0.16) ** 2));
    }
    return [h, who, dark];
  };
  const place = (v, h) => v3(v.x * h * r[0], v.y * h * r[1] * (v.y < 0 ? (o.sits ?? 1) : 1), v.z * h * r[2]);
  const q = o.detail ?? 64,
    g = mergeVertices(
      new SphereGeometry(1, q, Math.round(q * 0.6)).deleteAttribute('uv').deleteAttribute('normal'),
      1e-5,
    ),
    P = g.attributes.position,
    C = new Float32Array(P.count * 3),
    v = v3(0, 0);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const [h, who, dark] = skin(v),
      p = place(v, h),
      k = who[3] * (1 - 0.95 * dark) * (0.92 + 0.08 * noise(v.x * 9, v.y * 9, v.z * 9));
    P.setXYZ(i, p.x, p.y, p.z);
    C.set([who[2].r * k, who[2].g * k, who[2].b * k], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(C, 3));
  g.computeVertexNormals();
  return { g, on: (x, y, z, out = 1) => (v.set(x, y, z).normalize(), place(v, skin(v)[0] * out)) };
}

/** Clay for all of a friend's parts; their colours are in the geometry. */
export const flesh = (o = {}) =>
  matter({
    layer: 'ochre',
    tint: '#ffffff',
    size: 1.1,
    bump: 0.8,
    contrast: 0.55,
    rough: 0.72,
    cavity: 0.35,
    by: 'local',
    vertexColors: true,
    ...o,
  });

/** Cracks: thin dark threads in the skin until `run` (0..1) has passed them, then his clay, thick and wet. Each: its points, and when it begins and ends to fill. */
export function cracks(list: { on: any[]; from: number; to: number; r?: number }[], run) {
  const parts = list.map(({ on, from, to, r = 0.02 }, i) => {
    const g = strand(on, (t) => r * (1 - 0.65 * t), { sides: 6, step: 0.05, bark: 0.5, seed: i + 1 }),
      U = g.attributes.uv,
      a = new Float32Array(U.count);
    let L = 0;
    for (let k = 0; k < U.count; k++) L = Math.max(L, U.getY(k));
    for (let k = 0; k < U.count; k++) a[k] = from + ((to - from) * U.getY(k)) / L;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('when', new BufferAttribute(a, 1));
    return g;
  });
  const m = new MeshPhysicalNodeMaterial({ metalness: 0 }),
    has = smoothstep(float(-0.05), float(0.03), run.sub(attribute('when', 'float')));
  m.colorNode = mix(rgb('#4a2d25'), rgb('#a3c80c'), has);
  m.roughnessNode = mix(float(0.9), float(0.32), has);
  m.emissiveNode = rgb('#5c7a06').mul(has).mul(0.35);
  m.positionNode = TSL.positionLocal.add(TSL.normalLocal.mul(mix(float(-0.014), float(0.012), has)));
  const mesh = new Mesh(join(parts), m);
  mesh.receiveShadow = true;
  return mesh;
}

export interface Face {
  /** how far apart, how high, how far out the eyes are; their size */ eyes: {
    x: number;
    y: number;
    z: number;
    r: number;
  };
  skin: string;
  lid: string;
  lips: string;
  blush: string;
  /** where mouth and cheeks are */ mouth: { y: number; z: number; w: number };
  /** little pinches on the outer end of her lids */ lashes?: boolean;
}
export type Mood = 'proud' | 'oh' | 'glad';
/** A face: two eyes with heavy lids, brows, cheeks, and three mouths of which one is in place. */
export function face(o: Face, clay) {
  const root = new Group(),
    { x, y, z, r } = o.eyes,
    put = (g, m, to = root, cast = false) => {
      const q = new Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      to.add(q);
      return q;
    },
    shine = new MeshPhysicalNodeMaterial({
      color: '#efe4cc',
      roughness: 0.34,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    }),
    black = new MeshPhysicalNodeMaterial({ color: '#17110f', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const eyes = [-1, 1].map((s) => {
    const e = new Group();
    e.position.set(s * x, y, z);
    e.rotation.y = s * 0.24;
    root.add(e);
    put(boulder(r, { seed: s + 4, rough: 0.02, detail: 22 }), shine, e);
    const pupil = put(boulder([r * 0.47, r * 0.5, r * 0.2], { seed: s + 7, rough: 0.04, detail: 14 }), black, e),
      half = (up) => {
        const g = new SphereGeometry(r * (up ? 1.2 : 1.13), 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
        if (!up) g.rotateX(Math.PI);
        // a thick hem, so it is clay and no eggshell
        const hem = strand(
          Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return [Math.cos(a) * r * 1.13, 0, Math.sin(a) * r * 1.13];
          }),
          r * 0.13,
          { sides: 6, step: 0.03, closed: true, bark: 0.3 },
        );
        const parts = [dyed(g, o.lid), dyed(hem, o.lid)];
        if (up && o.lashes)
          for (const [a, l] of [
            [0.5, 0.5],
            [0.2, 0.62],
            [-0.12, 0.5],
          ])
            parts.push(
              dyed(
                strand(
                  [
                    [s * Math.cos(a) * r * 1.15, 0, Math.sin(a) * r * 1.15],
                    [s * Math.cos(a) * r * (1.3 + l * 0.6), r * 0.12, Math.sin(a) * r * (1.25 + l * 0.6)],
                    [s * Math.cos(a) * r * (1.3 + l), r * 0.42, Math.sin(a) * r * (1.2 + l)],
                  ],
                  (t) => r * (0.12 - 0.07 * t),
                  { sides: 5, step: 0.03 },
                ),
                o.lips,
              ),
            );
        for (const q of parts)
          if (!q.index) q.setIndex(Array.from({ length: q.attributes.position.count }, (_, i) => i));
        return put(join(parts), clay, e);
      },
      upper = half(true),
      lower = half(false);
    lower.rotation.x = 0.5;
    const brow = put(
      dyed(
        strand(
          [
            [-r * 1.15, 0, 0],
            [0, r * 0.3, r * 0.22],
            [r * 1.15, 0, 0],
          ],
          (t) => r * (0.3 - 0.12 * Math.abs(t - 0.5)),
          { sides: 8, step: 0.03, bark: 0.4, seed: s + 3 },
        ),
        o.skin,
      ),
      clay,
      e,
    );
    return { s, e, pupil, upper, lower, brow };
  });
  const M = o.mouth,
    lip = (pts, thick) => dyed(strand(pts, thick, { sides: 8, step: 0.03, bark: 0.25 }), o.lips),
    mouths: Record<Mood, Mesh> = {
      proud: put(
        join([
          lip([[-M.w, -0.035, -0.03], [-M.w * 0.4, 0.006, 0], [0, -0.008, 0.012], [M.w * 0.4, 0.006, 0], [M.w, -0.035, -0.03]], 0.018), // prettier-ignore
          lip(
            [
              [-M.w * 0.42, -0.038, 0.0],
              [0, -0.05, 0.016],
              [M.w * 0.42, -0.038, 0.0],
            ],
            0.02,
          ),
        ]),
        clay,
      ),
      oh: put(
        join([
          dyed(strand(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 6.283) * M.w * 0.42, Math.sin((i / 12) * 6.283) * M.w * 0.5, 0]), 0.022, { sides: 7, step: 0.03, closed: true }), o.lips), // prettier-ignore
          dyed(boulder([M.w * 0.42, M.w * 0.5, 0.02], { detail: 12, rough: 0.02 }), '#2a1213'),
        ]),
        clay,
      ),
      glad: put(
        join([
          lip([[-M.w * 1.15, 0.045, -0.045], [-M.w * 0.6, -0.012, 0], [0, -0.034, 0.012], [M.w * 0.6, -0.012, 0], [M.w * 1.15, 0.045, -0.045]], 0.02), // prettier-ignore
          lip(
            [
              [-M.w * 0.4, -0.056, 0.0],
              [0, -0.075, 0.012],
              [M.w * 0.4, -0.056, 0.0],
            ],
            0.018,
          ),
        ]),
        clay,
      ),
    };
  for (const m of Object.values(mouths)) m.position.set(0, M.y, M.z);
  put(
    join([
      ...[-1, 1].map(
        (s) =>
        dyed(boulder([r * 0.75, r * 0.56, r * 0.2], { seed: s + 9, rough: 0.05, detail: 14 }), o.blush).translate(s * (x + r * 0.95), M.y + r * 0.62, M.z - 0.1), // prettier-ignore
      ),
      dyed(boulder([r * 0.4, r * 0.38, r * 0.42], { seed: 21, rough: 0.05, detail: 14 }), o.skin).translate(
        0,
        (y + M.y) / 2 + 0.01,
        M.z + 0.012,
      ),
    ]),
    clay,
  );
  return {
    root,
    /** lid 0 wide open .. 1 shut; look -1..1 to the side and up; brow: -1 worried .. 1 cross */
    set(q: { lid: number; lookX: number; lookY: number; brow: number; mood: Mood }) {
      for (const { s, pupil, upper, brow } of eyes) {
        upper.rotation.x = -0.95 + 1.42 * q.lid;
        const a = q.lookX * 0.5 - s * 0.24,
          b = q.lookY * 0.35 - 0.08;
        pupil.position.set(Math.sin(a) * r * 0.9, Math.sin(b) * r * 0.9, Math.cos(a) * Math.cos(b) * r * 0.9);
        pupil.rotation.set(-b, a, 0);
        brow.position.set(0, r * (1.42 - 0.34 * q.lid + (q.mood === 'oh' ? 0.3 : 0)), r * 0.62);
        brow.rotation.z = s * 0.36 * q.brow;
      }
      for (const k in mouths) mouths[k].visible = k === q.mood;
    },
  };
}
export { bare, smooth };
export const running = () => uniform(0);
