/** The great shells: whoever lived in them has long gone. Half in the salt, higher than any dune, and the late light goes a little way through them. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { relief } from '../materials/matter';
import { bumps, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { nacre } from './clays';
const { attribute, clamp, dot, float, fwidth, mix, normalView, normalWorld, positionGeometry, positionView, pow, smoothstep, varying, vec3 } = TSL as any; // prettier-ignore

const [CREAM, ROSE, SEA, APRICOT, SALT, OLD] = colours('#f6e8db', '#e59f90', '#9bcfc9', '#d98663', '#f8f1e8', '#a98a7c'); // prettier-ignore
/**
 * One half of a shell, standing on its hinge at 0, 1 high, hollow toward us (z). ribs: how many folds; open: how far it fans out to each side; bowl: how deep; torn: how much of its rim is gone.
 */
export function fan({ ribs = 11, open = 1.25, bowl = 0.42, torn = 0.06, seed = 1, fine = 1 } = {}) {
  const U = Math.round(40 * fine),
    V = Math.round(ribs * 10 * fine),
    pos = [],
    col = [],
    idx = [],
    o = { r: 1, g: 1, b: 1, mix: 0 },
    rim = (v) => {
      const a = v * open;
      return (
        (0.96 + 0.045 * Math.cos(v * ribs * Math.PI) - 0.13 * v * v) *
        (1 - torn * Math.max(0, bumps(a * 3.1, seed, 1) + 0.6 * bumps(a * 8, seed, 3))) // where it broke
      );
    },
    at = (u, v, side) => {
      const a = v * open,
        r = u * rim(v),
        fold = Math.cos(v * ribs * Math.PI),
        thick = 0.012 + 0.022 * u * (1 - u ** 14),
        lift = 0.024 * fold * u * u + 0.012 * bumps(a * 4, r * 5, seed),
        z = bowl * (r * r * 1.15 - 0.55 * r) + 0.1 * bowl * v * v + lift + (side ? -thick : thick * 0.2);
      return [Math.sin(a) * r * 1.02, Math.cos(a) * r, z];
    };
  for (const side of [0, 1])
    for (let i = 0; i <= U; i++)
      for (let j = 0; j <= V; j++) {
        const u = Math.min(1, 0.02 + (0.98 * i) / U),
          v = (j / V) * 2 - 1,
          fold = Math.cos(v * ribs * Math.PI),
          // it grew ring by ring, and each year was another colour
          year = u * 7 + 0.12 * fold * u + 0.5 * bumps(v * 2.4, u * 3, seed),
          y = year - Math.floor(year);
        pos.push(...at(u, v, side));
        lay(o, CREAM, ROSE, 0.62 * step(0.25, 0.95, y) * (0.5 + 0.5 * bumps(year, 3, seed)) + 0.12);
        over(o, SEA, 0.42 * step(0.3, 0, y) * step(0.1, 0.5, u));
        over(o, APRICOT, 0.75 * step(0.42, 0.05, u));
        if (side) over(o, OLD, 0.7);
        over(o, SALT, 0.8 * step(0.955, 1, u) + 0.5 * step(0.86, 1, Math.abs(v)));
        const dark = (0.72 + 0.28 * step(-0.9, 0.4, fold)) * (0.45 + 0.55 * step(0, 0.45, u));
        col.push(o.r * dark, o.g * dark, o.b * dark, u);
      }
  const W = V + 1,
    n = (U + 1) * W,
    quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);
  for (let i = 0; i < U; i++)
    for (let j = 0; j < V; j++) {
      const a = i * W + j;
      quad(a, a + 1, a + W, a + W + 1);
      quad(n + a, n + a + W, n + a + 1, n + a + W + 1);
    }
  for (let j = 0; j < V; j++) quad(U * W + j, U * W + j + 1, n + U * W + j, n + U * W + j + 1);
  for (let i = 0; i < U; i++)
    for (const [j, f] of [
      [0, 0],
      [V, 1],
    ]) {
      // prettier-ignore
      const a = i * W + j;
      f ? quad(a, n + a, a + W, n + a + W) : quad(a, a + W, n + a, n + a + W);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('skin', new BufferAttribute(new Float32Array(col), 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // wound the way that looks at us
  const N = g.attributes.normal;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += N.getZ(i);
  if (sum < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}
let CLAY = null;
/** Mother-of-pearl by the yard: rings as fine as hair, colours that wander as he walks by, salt dust on what looks up, and at the rim it is so thin that it glows. */
export function shellClay() {
  if (CLAY) return CLAY;
  const m = new MeshPhysicalNodeMaterial({ roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
    q = varying(attribute('skin', 'vec4')),
    p = positionGeometry,
    u = q.w,
    f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1),
    s = u.mul(64).add(softNoise(p.mul(4)).mul(0.8)),
    clear = smoothstep(1, 0.2, fwidth(s)),
    ring = softNoise(vec3(s, p.x.mul(0.8), 3))
      .mul(clear)
      .toVar(),
    dust = smoothstep(0.35, 0.8, normalWorld.y.add(softNoise(p.mul(9)).mul(0.35)));
  m.colorNode = mix(
    q.rgb.mul(nacre(p.mul(vec3(2.4, 0.7, 2.4)), 0.6)).mul(ring.mul(0.07).add(1)),
    rgb('#fbf3ea'),
    dust.mul(0.85),
  );
  m.roughnessNode = mix(float(0.3), float(0.8), dust);
  m.normalNode = relief(ring.mul(0.007), normalView);
  m.emissiveNode = mix(rgb('#ff9468'), rgb('#ffd8b4'), u).mul(q.rgb).mul(pow(u, 3).mul(0.4).add(pow(f.oneMinus(), 2).mul(0.25)).add(0.05)); // prettier-ignore
  return (CLAY = m);
}
/** at: [form, u, y, z, how high, lean, turn, tip toward us] */
export function standing(root, forms, at: number[][], shade = false) {
  return at.map(([k, u, y, z, h, lean = 0, turn = 0, tip = 0]) => {
    const m = new Mesh(forms[k], shellClay());
    m.position.set(u, y, z);
    m.rotation.set(tip, turn, lean, 'YZX');
    m.scale.setScalar(h);
    m.castShadow = shade;
    m.receiveShadow = true;
    root.add(m);
    return m;
  });
}
