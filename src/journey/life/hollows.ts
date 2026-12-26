// @ts-nocheck The hollows with his shape: a low nest of pressed clay in the colour of the ground, with three small dents where his eyes would lie.
// Found, it holds a warm light that breathes, and stays lit. The rules' part is the thing `print` (rules/level/things.ts); two in every place (level/stretch.ts, hollow).
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { matter } from '../materials/matter';
import { groundOf } from '../dirt';
import { fbm } from '../sculpt';
import { damp } from '../../core/math';
const { attribute, uniform, vec3, mix, float } = TSL;

/** Half its width and half its depth, in units: he lies in it with room to spare. */
const WIDE = 0.86,
  DEEP = 0.62;
/** How high it stands there (x to the side, z to the front, 1 is the rim), and how far inside it is. */
function shape(x: number, z: number, seed: number): [number, number] {
  let d = Math.hypot(x, z * 1.02);
  // three round dents behind: his stalks, laid back
  for (const [ex, ez, r] of [
    [-0.42, -0.62, 0.2],
    [0.02, -0.74, 0.23],
    [0.44, -0.58, 0.18],
  ])
    d = Math.min(d, 0.72 - Math.max(0, 1 - Math.hypot(x - ex, z - ez) / r) * 0.25);
  d += 0.05 * fbm(x * 2.3 + seed * 7, z * 2.3, seed);
  const rim = Math.exp(-(((d - 0.86) / 0.13) ** 2)),
    inside = 1 - Math.min(1, Math.max(0, (d - 0.6) / 0.2));
  // it leans back against its own rim, so that one can see into it from the front
  const back = Math.max(0, Math.min(1, (0.75 - z) / 1.5));
  return [0.03 + 0.62 * back * back + 0.13 * rim - 0.05 * inside, inside];
}
export function nest(seed: number) {
  const around = 60,
    rings = 26,
    pos = [],
    lit = [],
    idx = [];
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2,
        r = (j / rings) ** 0.85 * 1.16 * (1 + 0.05 * fbm(Math.cos(a) * 1.4, Math.sin(a) * 1.4, seed * 3)),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        [h, inside] = shape(x, z, seed);
      // the last rings turn over and go down into the ground
      pos.push(x * WIDE, j === rings ? -0.05 : j === rings - 1 ? h * 0.72 : h, z * DEEP);
      lit.push(inside);
    }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < around; i++) {
      const q = j * (around + 1) + i,
        o = q + around + 1;
      idx.push(q, q + 1, o, q + 1, o + 1, o);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('inside', new Float32BufferAttribute(lit, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function createHollows(stage, w) {
  const all = [];
  for (const [i, t] of w.things.entries()) {
    if (t.def.kind !== 'print') continue;
    const root = new Group(),
      glow = uniform(t.on ? 1 : 0),
      c = new Color(groundOf(t.def.shell)[0]).lerp(new Color('#cfa98a'), 0.22),
      m = matter({ layer: 'ochre', tint: '#' + c.getHexString(), size: 1.6, bump: 1.2, rough: 0.75, by: 'local' }),
      inside = attribute('inside', 'float');
    m.colorNode = mix(m.colorNode, m.colorNode.mul(0.5), inside);
    // a warm coal under thin clay; nothing at all until he has lain there
    m.emissiveNode = vec3(1, 0.42, 0.13).mul(inside.mul(inside)).mul(glow);
    m.side = DoubleSide;
    const mesh = new Mesh(nest(i + 1), m);
    mesh.receiveShadow = mesh.castShadow = true;
    root.add(mesh);
    root.visible = false;
    stage.scene.add(root);
    all.push({ t, root, glow, at: t.on ? -9 : 0 });
  }
  let beat = -1;
  return {
    update(w, f) {
      for (const q of all) {
        q.root.visible = q.t.def.shell === w.hero.shell;
        if (!q.root.visible) continue;
        q.root.position.set(q.t.u, q.t.y, -0.22);
        if (f.beat === beat) continue;
        // it flares when he has fitted, then breathes slowly, in drawings
        const lit = q.t.on ? 0.85 + 0.25 * Math.sin(f.beat / 7) : 0;
        q.glow.value = damp(q.glow.value, lit, q.t.on ? 3 : 8, 1 / 12);
        if (q.t.on && !q.was && f.t > 0.5) q.glow.value = 3.2;
        q.was = q.t.on;
      }
      beat = f.beat;
    },
  };
}
