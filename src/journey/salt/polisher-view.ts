/** The Polisher, as seen (after art/thumbsquish/level/b4/idea1-after.jpg): one tall poured thing of white glaze that leans over what it works on, and where a face would be a smooth hollow in which one sees oneself. A hem of white runs along the ground with it.
 *  It moves evenly, on every picture, never on twos: that is what is wrong with it. In its light even the dust stands still.
 *  Where it is hit it cracks, and something warm shows in there. Once it is cracked all over (`cracks` 1) the evenness is gone too, and it jerks like everybody else. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, OctahedronGeometry, PlaneGeometry, MeshStandardNodeMaterial } from 'three/webgpu'; // prettier-ignore
import * as TSL from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { dice, join, strand } from '../sculpt';
import { bumps } from '../worlds/field';
import { porcelain } from './clays';
import { isOut, polisherOf } from './polisher';
const { exp, float, mix, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, uniform, uv, vec3 } = TSL as any; // prettier-ignore

/** Its spine, foot to head: x, y, and how thick. */
const SPINE = [
    [-0.45, 0, 1.6],
    [-0.52, 0.3, 1.74],
    [-0.55, 0.85, 1.62],
    [-0.42, 1.55, 1.34],
    [-0.1, 2.3, 1.05],
    [0.2, 3.05, 0.86],
    [0.3, 3.85, 0.78],
    [0.08, 4.65, 0.8],
    [-0.28, 5.3, 0.86],
    [-0.46, 5.88, 0.74],
    [-0.5, 6.24, 0.46],
    [-0.5, 6.4, 0.02],
  ],
  bell = (x) => Math.exp(-x * x);
const along = (t: number, c: number) => {
  const s = Math.min(0.99999, Math.max(0, t)) * (SPINE.length - 1),
    k = Math.min(SPINE.length - 2, Math.floor(s)),
    f = s - k,
    [a, b, d, e] = [SPINE[Math.max(0, k - 1)][c], SPINE[k][c], SPINE[k + 1][c], SPINE[Math.min(SPINE.length - 1, k + 2)][c]]; // prettier-ignore
  return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
};
/** A point of its skin: t from foot to head, a round it (0: the way it faces). */
export function at(t: number, a: number): [number, number, number] {
  const y = along(t, 1),
    r = Math.max(0.015, along(t, 2)),
    c = Math.cos(a),
    s = Math.sin(a),
    // a toe before it, a long back behind, a fold that winds once up round it
    // it curls up off the ground, like something poured that changed its mind
    toe = 0.72 * bell((y - 0.62) / 0.4) * Math.max(0, c) ** 5,
    back = 0.2 * bell((y - 0.9) / 0.8) * Math.max(0, -c) ** 2,
    fold = 0.055 * Math.sin(a - y * 1.25 + 0.6) * bell((y - 2.4) / 2),
    // where a face would be
    ang = Math.atan2(s, c),
    face = -0.42 * bell(ang / 0.72) * bell((y - 5.33) / 0.5) + 0.05 * bell((Math.hypot(ang / 0.95, (y - 5.33) / 0.7) - 1.05) / 0.22); // prettier-ignore
  const q = r * (1 + toe + back + fold + face + 0.022 * bumps(c * 2.2 + 3, y * 1.1, s * 2.2));
  return [along(t, 0) + c * q, Math.max(0, y), s * q * 0.84];
}
function skin(n = 90, m = 64) {
  const pos = [],
    idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) pos.push(...at(i / n, (j / m) * Math.PI * 2));
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new BufferGeometry(),
    dark = [];
  // the shade that lies in the hollow, under the curl of its foot, and where it stands
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2,
        ang = Math.atan2(Math.sin(a), Math.cos(a)),
        y = along(i / n, 1),
        v =
          1 -
          0.62 * bell(ang / 0.55) * bell((y - 5.36) / 0.42) -
          0.3 * bell(ang / 0.9) * bell((y - 1.75) / 0.7) -
          0.5 * bell(y / 0.28);
      dark.push(v, v, v, 0);
    }
  g.setAttribute('skin', new BufferAttribute(new Float32Array(dark), 4));
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // where it closes behind, both edges have one slope
  const N = g.attributes.normal;
  for (let i = 0; i <= n; i++) {
    const a = i * (m + 1),
      b = a + m,
      q = [0, 1, 2].map((k) => N.getComponent(a, k) + N.getComponent(b, k)),
      l = Math.hypot(...q) || 1;
    for (const e of [a, b]) N.setXYZ(e, q[0] / l, q[1] / l, q[2] / l);
  }
  return g;
}
/** The hem: thin glaze that has run out all round it, in lobes. */
function hem() {
  const m = 96,
    pos = [],
    idx = [],
    rings = [
      [0.6, 0.16],
      [0.8, 0.13],
      [0.93, 0.1],
      [1, 0.055],
      [1.015, 0],
    ];
  for (const [k, y] of rings)
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a),
        r =
          k *
          (2.35 + 0.24 * bumps(c * 1.9 + 4, s * 1.9, 2) + 0.12 * bumps(c * 5, s * 5, 7) + 0.35 * Math.max(0, c) ** 2);
      pos.push(-0.25 + c * r, y, s * r * 0.8);
    }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('skin', new BufferAttribute(new Float32Array((pos.length / 3) * 4).fill(1), 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Cracks over its skin, in four lots: each starts at a blow and runs out in branches, thick where it was hit. */
function broken() {
  const BLOWS = [
    [0.4, 0.75],
    [0.17, 1.2],
    [0.64, 0.9],
    [0.86, 1.1],
  ];
  return BLOWS.map(([t0, a0], k) => {
    const d = dice(k + 21),
      parts = [],
      line = (t, a, dir, long, thick, depth) => {
        const pts = [];
        let q = dir;
        for (let i = 0; i <= long; i++) {
          const p = at(t, a);
          pts.push(p);
          // a branch goes off where the line bends
          if (depth < 2 && i > 1 && i < long && d() < 0.42) line(t, a, q + (d() < 0.5 ? 1 : -1) * (0.6 + 0.5 * d()), Math.ceil((long - i) * 0.8), thick * (1 - i / long) * 0.8, depth + 1); // prettier-ignore
          q += (d() - 0.5) * 1.5;
          const r = Math.max(0.3, along(t, 2));
          t = Math.min(0.96, Math.max(0.02, t + (Math.sin(q) * 0.27) / 6.4));
          a += (Math.cos(q) * 0.27) / r;
          q += (dir - q) * 0.35;
        }
        if (pts.length > 2) parts.push(strand(pts, (u) => thick * (1 - 0.9 * u) + 0.006, { sides: 5, step: 0.09, bark: 0.6, seed: k + depth })); // prettier-ignore
      };
    // seen from both sides, whichever way it faces
    for (const side of [1, -1]) for (let i = 0; i < 5; i++) line(t0, a0 * side, (i / 5) * 6.283 + d(), 5 + Math.floor(3 * d()), 0.05, 0); // prettier-ignore
    return join(parts);
  });
}
let SHAPES = null;
/** Its shape and clay, for whoever shows it far off. */
export const shapes = () => (SHAPES ??= { body: skin(), hem: hem(), cracks: broken(), clay: porcelain({ veins: 0.7, mirror: 1, lit: 0.1, shade: true }) }); // prettier-ignore
const COLD = new Color('#dff2f6'),
  HOT = new Color('#ff9a4a'),
  FLOW = uniform(0);
let HEM = null;
/** The hem's clay: slow lobes go round it, evenly. */
const flowing = () => {
  if (HEM) return HEM;
  HEM = porcelain({ veins: 0.2, mirror: 0.6, lit: 0.14 });
  const p = positionLocal,
    r = p.xz.length();
  HEM.positionNode = p.add(
    vec3(p.x, 0, p.z).mul(
      sin(p.x.mul(2.1).add(p.z.mul(2.7)).add(FLOW.mul(1.1)))
        .mul(0.035)
        .mul(smoothstep(1.2, 2.2, r)),
    ),
  );
  return HEM;
};
/** Where he is not to stir: a curtain of light from edge to edge of it, thickest on the ground, with clear hems; nothing of it above his jump. Its ground is a pool. */
function light() {
  const c = uniform(COLD.clone()),
    much = uniform(new Color(0, 0, 0)), // how much of the middle, how much of the edges, how wide it is
    m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }),
    y = uv().y,
    // a bell of light: as wide as it is as high as he jumps, then round, up to where it bows its head
    x = uv()
      .x.sub(0.5)
      .mul(2)
      .abs()
      .div(smoothstep(0.92, 0.3, y).mul(0.85).add(0.15).sqrt()),
    away = float(1).sub(x).mul(much.b),
    fades = pow(float(1).sub(y), 2.2).mul(smoothstep(0, 0.02, y)),
    rays = softNoise(vec3(positionWorld.x.mul(1.3), positionWorld.y.mul(0.05), 4))
      .mul(0.35)
      .add(0.8);
  m.colorNode = c;
  m.opacityNode = exp(away.mul(-9)).mul(much.g).mul(pow(float(1).sub(y), 3)).add(exp(away.mul(-1.6)).mul(0.5).add(0.5).mul(much.r).mul(rays)).mul(fades).mul(smoothstep(0, 0.12, away)).clamp(0, 0.9); // prettier-ignore
  const p = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }),
    z = uv().y.sub(0.5).mul(2).abs();
  p.colorNode = c;
  p.opacityNode = exp(away.mul(-7))
    .mul(much.g)
    .add(much.r.mul(1.5))
    .mul(smoothstep(1, 0.55, z))
    .clamp(0, 0.8);
  p.polygonOffset = true;
  p.polygonOffsetFactor = p.polygonOffsetUnits = -4;
  return { c, much, curtain: m, pool: p };
}
/** `halfAt`: how wide its light is now. `cracks`: how many it has, 0..1. `behind`: how far behind the way it glides. `tint`, `strong`: its light, where everything else is as pale as that. */
export function polisherView(root: Group, shell: string, halfAt: (w: World) => number, o = {}) {
  const { behind = -2.5, cracks = () => 0, ground = () => null, still = () => false, tint = COLD, strong = 1 } = o,
    S = shapes(),
    all = new Group(),
    lean = new Group(),
    body = new Mesh(S.body, S.clay),
    skirt = new Mesh(S.hem, flowing()),
    glow = uniform(1),
    hot = new MeshStandardNodeMaterial({ color: '#3a1712', roughness: 0.9 }),
    L = light(),
    curtain = new Mesh(new PlaneGeometry(1, 1), L.curtain),
    pool = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), L.pool),
    // the dust that stands still in it
    N = 46,
    dust = new InstancedMesh(new OctahedronGeometry(0.028, 0), new MeshBasicNodeMaterial({ color: '#ffffff', fog: false }), N), // prettier-ignore
    d = dice(9),
    luck = Array.from({ length: N }, () => [d(), d(), d(), d()]),
    M = new Matrix4();
  hot.emissiveNode = mix(rgb('#ff5a1e'), rgb('#ffc37a'), softNoise(positionGeometry.mul(3)).mul(0.5).add(0.5)).mul(
    glow,
  );
  body.castShadow = body.receiveShadow = skirt.receiveShadow = true;
  dust.frustumCulled = false;
  curtain.renderOrder = 58;
  pool.renderOrder = 57;
  lean.add(body);
  const lines = S.cracks.map((g) => {
    const q = new Mesh(g, hot);
    lean.add(q);
    return q;
  });
  all.add(lean);
  root.add(all, skirt, curtain, pool, dust);
  let turn = null,
    held = null,
    bent = 0,
    was = 0,
    pale = 0;
  return {
    all,
    lean,
    update(w: World, f: Frame) {
      const p = polisherOf(w, shell),
        jerks = cracks(w) >= 1;
      all.visible = skirt.visible = isOut(w, shell) && !p.gone;
      // broken, it is no smoother than anybody
      if (jerks && held && held.beat >> 1 === f.beat >> 1) p.u = held.u;
      else held = { u: p.u, beat: f.beat };
      // it faces the way it goes and a little toward us, so that one sees what is not there
      const to = p.dir > 0 ? -0.62 : Math.PI + 0.62;
      turn ??= to;
      turn += (to - turn) * Math.min(1, f.dt * 2.2);
      const speed = f.dt > 0 ? Math.max(-9, Math.min(9, (p.u - was) / f.dt)) : 0;
      was = p.u;
      bent += (speed - bent) * Math.min(1, f.dt * 2);
      all.position.set(p.u, p.y, behind);
      lean.rotation.set(0, turn, 0);
      all.rotation.z = 0.38 * p.tilt * (p.dir > 0 ? 1 : -1) - 0.011 * bent;
      skirt.position.set(p.u, p.y + 0.02, behind);
      skirt.rotation.y = turn;
      FLOW.value = f.t;
      const n = cracks(w) * lines.length;
      lines.forEach((g, i) => (g.visible = n > i + 0.01));
      glow.value = 0.9 + 0.12 * n + (f.beat % 5 === 0 ? 0.35 : 0) + 0.6 * p.notice;
      const half = halfAt(w),
        isOn = all.visible && p.lit > 0.02 && !still(w),
        full = p.lit >= 1,
        y = ground(w, p.u) ?? p.y,
        high = 8.5;
      curtain.visible = pool.visible = dust.visible = isOn;
      if (!isOn) return;
      pale += (Math.min(1, p.notice * 1.3) - pale) * Math.min(1, f.dt * 20);
      L.c.value.copy(tint).lerp(HOT, pale);
      // only its edges first, coming apart; then it is on
      const wide = half * (full ? 1 : 0.25 + 0.75 * p.lit);
      L.much.value.setRGB((full ? 0.34 + 0.24 * pale : 0.08 * p.lit) * strong, full ? 0.95 : 0.35 + 0.3 * p.lit, wide);
      curtain.scale.set(wide * 2, high, 1);
      curtain.position.set(p.u, y - 0.15 + high / 2, -1.05);
      pool.scale.set(wide * 2, 1, 4.4);
      pool.position.set(p.u, y + 0.045, -1.15);
      // each speck has its place in the world; the light only passes over it
      for (let i = 0; i < N; i++) {
        const [a, b, z, s] = luck[i],
          span = 8,
          u0 = a * span,
          x = u0 + span * Math.round((p.u - u0) / span),
          k = Math.abs(x - p.u) < wide - 0.05 ? 0.5 + s : 0;
        M.makeScale(k, k, k).setPosition(x, y + 0.3 + b * b * 5.5, -1 + z * 1.6);
        dust.setMatrixAt(i, M);
      }
      dust.instanceMatrix.needsUpdate = true;
    },
  };
}
