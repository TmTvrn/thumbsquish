/**
 * The canyon's low road for real (A-25): sculpted shaded limestone shelf, low-roof rock lintel, deep cool alcove,
 * petrol-teal canyon moss, a thumb-pressed clay lump waiting inside, a glowing translucent honey-amber bounce cap,
 * and a drooping canyon berry-stalk + pale edge stopping short as its hint.
 */
// @ts-nocheck
import { Group, Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mindOf } from '../../../rules/mind';
import { moss } from '../../life';
import { bell, facing, ray, rgb } from '../../materials/living';
import { matter } from '../../materials/matter';
import { boulder, join, noise, slab, spots, strand } from '../../sculpt';
import { LOW_CAP, LOW_FLOOR } from './level';
import { settle, tone } from './shapes';

const { float, mix, positionWorld, pow, smoothstep, vec3 } = TSL as any;

export function lowHollow() {
  const root = new Group(),
    put = (g, m, cast = false, to = root) => {
      const q = new Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      q.frustumCulled = false;
      to.add(q);
      return q;
    };

  // ---- 1. Sculpted shaded limestone hollow: floor shelf, low-roof lintel, recessed alcove wall, and short lip edge
  const floorGeo = settle(
    slab({
      edge: [
        [2.46, LOW_FLOOR],
        [6.74, LOW_FLOOR],
        [6.74, LOW_FLOOR - 0.52],
        [2.46, LOW_FLOOR - 0.52],
      ],
      front: 0.86,
      back: -1.0,
      round: 0.14,
      cell: 0.15,
      heave: 0.04,
      dents: 0.04,
      dent: 0.55,
      seed: 41,
    }),
    [
      [2.55, LOW_FLOOR],
      [6.65, LOW_FLOOR],
    ],
  );
  tone(floorGeo, (x, y, z, ny) => {
    const top = Math.max(0, Math.min(1, (ny - 0.45) / 0.45)),
      back = Math.max(0, Math.min(1, (-z - 0.1) / 0.9)),
      warm = 0.86 + 0.14 * noise(x * 1.4, z * 1.4, 3);
    // pale clean walkable limestone top; cool shaded slate-stone underside & back
    const r = (0.58 + 0.54 * top) * (1 - 0.25 * back) * warm,
      g = (0.63 + 0.46 * top) * (1 - 0.22 * back) * warm,
      b = (0.69 + 0.34 * top) * (1 - 0.16 * back) * warm;
    return [r, g, b];
  });

  const lintelGeo = slab({
    edge: [
      [3.84, -0.47],
      [4.66, -0.47],
      [4.66, LOW_FLOOR + 0.58],
      [3.84, LOW_FLOOR + 0.58],
    ],
    sharp: true,
    front: 0.72,
    back: -0.98,
    round: 0.09,
    cell: 0.14,
    heave: 0.03,
    dents: 0.035,
    dent: 0.5,
    seed: 42,
  });
  tone(lintelGeo, (x, y, z, ny) => {
    const under = ny < -0.3 ? 0.68 : 1,
      n = 0.9 + 0.1 * noise(x * 2.1, y * 2.1, 7);
    return [0.62 * under * n, 0.65 * under * n, 0.71 * under * n];
  });

  const backGeo = slab({
    edge: [
      [2.5, -0.34],
      [6.7, -0.34],
      [6.7, LOW_FLOOR - 0.42],
      [2.5, LOW_FLOOR - 0.42],
    ],
    front: -0.9,
    back: -1.24,
    round: 0.08,
    cell: 0.24,
    heave: 0.05,
    dents: 0.05,
    dent: 0.7,
    seed: 43,
  });
  tone(backGeo, (x, y) => {
    const h = Math.max(0, Math.min(1, (y - LOW_FLOOR) / 1.1)),
      s = (0.34 + 0.18 * (1 - h)) * (0.9 + 0.12 * noise(x * 1.6, y * 1.6, 5));
    return [s * 0.88, s * 0.95, s * 1.08];
  });

  // hint edge: pale limestone curb on the near walk that ends abruptly before the bridge
  const edgeGeo = slab({
    edge: [
      [1.72, 0.01],
      [2.46, -0.05],
      [2.46, -0.17],
      [1.72, -0.12],
    ],
    front: 0.86,
    back: 0.52,
    round: 0.05,
    cell: 0.14,
    heave: 0.015,
    dents: 0.02,
    dent: 0.4,
    seed: 44,
  });
  tone(edgeGeo, (x, y, z, ny) => (ny > 0.5 ? [1.14, 1.09, 1.0] : [0.74, 0.74, 0.76]));

  const stoneMat = matter({
    layer: 'ochre',
    tint: '#928a80',
    size: 1.7,
    rough: 0.76,
    bump: 1.5,
    contrast: 1.15,
    vertexColors: true,
  });
  put(join([floorGeo, lintelGeo, backGeo, edgeGeo]), stoneMat, false);

  // ---- 2. Petrol-teal canyon moss tucked along the shelf edge and lintel rim
  const mossG = moss(
    [
      ...spots(floorGeo, 140, (s) => s.n.y > 0.55 && s.p.x > 2.6 && s.p.x < 5.5 && (s.p.z > 0.32 || s.p.z < -0.38), 11),
      ...spots(lintelGeo, 60, (s) => s.n.z > 0.3 && s.p.y > LOW_FLOOR + 0.66, 13),
    ],
    { size: [0.11, 0.21], seed: 19 },
  );
  mossG.root.traverse((q) => {
    q.castShadow = false;
  });
  root.add(mossG.root);

  // ---- 3. The waiting clay-stone lump inside the hollow: thumb-pressed ochre-ivory pebble nestled in the alcove
  const lumpGeo = boulder([0.34, 0.26, 0.3], { seed: 17, rough: 0.14, scale: 1.0, detail: 22 });
  lumpGeo.translate(5.2, LOW_FLOOR + 0.22, -0.34);
  tone(lumpGeo, (x, y, z, ny) => {
    const s = 0.68 + 0.42 * Math.max(0, ny);
    return [s * 1.08, s * 1.01, s * 0.93];
  });
  put(
    lumpGeo,
    matter({
      layer: 'ochre',
      tint: '#b8987e',
      size: 1.0,
      rough: 0.72,
      bump: 1.4,
      vertexColors: true,
    }),
    false,
  );

  // ---- 4. Glowing translucent honey/amber bounce cap (same living amber shader as canyon/way.ts)
  const cap = new Group();
  cap.position.set(LOW_CAP.u, LOW_FLOOR, 0);
  root.add(cap);
  {
    const topH = 0.33,
      g = boulder([LOW_CAP.w / 2, topH, 0.48], { seed: 37, rough: 0.035, scale: 0.9, detail: 22 }),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      P.setY(i, y > 0 ? y : y * 0.12);
    }
    g.computeVertexNormals();
    const m = new MeshPhysicalNodeMaterial(),
      f = facing(),
      edge = pow(float(1).sub(f), 2.2),
      d = ray(vec3(LOW_CAP.u, LOW_FLOOR + 0.06, 0));
    m.colorNode = mix(rgb('#6e3206'), rgb('#c47012'), smoothstep(LOW_FLOOR, LOW_FLOOR + topH, positionWorld.y));
    m.roughness = 0.14;
    m.metalness = 0;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.08;
    m.emissiveNode = rgb('#ff9a2e')
      .mul(bell(d, float(0.27)).mul(0.95).add(0.14))
      .add(rgb('#ffc890').mul(edge).mul(0.45));
    m.transparent = true;
    m.opacityNode = float(0.72).add(edge.mul(0.28));
    put(g, m, false, cap);

    // caught seeds inside + clay collar ring around its base
    const collar = join(
      [
        boulder(0.055, { seed: 51, rough: 0.2, detail: 8 }).translate(-0.18, 0.12, 0.08),
        boulder(0.042, { seed: 52, rough: 0.2, detail: 8 }).translate(0.16, 0.15, -0.06),
        boulder(0.038, { seed: 53, rough: 0.2, detail: 8 }).translate(0.04, 0.09, 0.18),
        strand(
          Array.from({ length: 21 }, (_, i) => {
            const a = (i / 20) * Math.PI * 2;
            return [Math.cos(a) * (LOW_CAP.w / 2) * 1.02, 0.015, Math.sin(a) * 0.49];
          }),
          (t) => 0.045 + 0.01 * noise(t * 15, 3),
          { sides: 7, step: 0.09, bark: 0.25, seed: 8 },
        ),
      ].map((g) => (g.deleteAttribute('uv'), g.deleteAttribute('band'), g)),
    );
    put(collar, matter({ layer: 'ochre', tint: '#7b6b5c', size: 1.3, rough: 0.65, bump: 1.2 }), false, cap);
  }

  // ---- 5. Drooping canyon sprout hint at the lip: woody clay stalks arching downward toward the hollow
  const stalks = join([
    strand(
      [
        [2.3, -0.06, -0.58],
        [2.52, 0.34, -0.54],
        [2.82, 0.24, -0.48],
        [2.98, -0.18, -0.44],
      ],
      (t) => 0.058 - 0.02 * t,
      { sides: 8, step: 0.06, bark: 0.3, seed: 21 },
    ),
    strand(
      [
        [2.28, -0.06, -0.58],
        [2.44, 0.22, -0.46],
        [2.68, 0.06, -0.42],
        [2.78, -0.24, -0.38],
      ],
      (t) => 0.046 - 0.015 * t,
      { sides: 7, step: 0.06, bark: 0.3, seed: 22 },
    ),
  ]);
  put(stalks, matter({ layer: 'brick', tint: '#6e3d32', size: 1.2, rough: 0.72, bump: 1.5 }), false);

  const buds = join([
    boulder([0.11, 0.14, 0.11], { seed: 5, rough: 0.1, detail: 14 }).translate(2.98, -0.24, -0.44),
    boulder([0.085, 0.11, 0.085], { seed: 6, rough: 0.1, detail: 12 }).translate(2.78, -0.29, -0.38),
  ]);
  put(buds, matter({ layer: 'brick', tint: '#b8543a', size: 0.9, rough: 0.36, bump: 0.5 }), false);

  let squash = 0,
    speed = 0;
  return {
    root,
    update(w, f) {
      mossG.update(w, f);
      const h = w.hero,
        sp = mindOf(w).spring,
        down =
          sp?.id === 'lowCap'
            ? Math.max(0, Math.min(0.75, (LOW_CAP.top - h.y) / 0.33))
            : h.on === 'lowCap'
              ? 0.18
              : 0;
      for (const e of f.events) if (e.id === 'lowCap' && e.type === 'bounce') speed -= 7;
      speed += ((down - squash) * 190 - speed * 8) * f.dt;
      squash = Math.max(-0.35, Math.min(0.75, squash + speed * f.dt));
      cap.scale.set(1 + 0.22 * squash, 1 - squash, 1 + 0.22 * squash);
    },
  };
}
