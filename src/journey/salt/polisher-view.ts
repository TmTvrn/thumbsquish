/** The Polisher in grey: a tall white tongue of a thing, leaning over what it works on, blank where a face would be; and its light on the ground. It moves evenly, never on twos: that is what is wrong with it. Once it is cracked all over (`cracks` 1) even that is gone, and it jerks like everybody else. */
// @ts-nocheck
import { BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu'; // prettier-ignore
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { DARK, kit } from '../places/grey-blocks';
import { isOut, polisherOf } from './polisher';

/** Its spine, foot to head: x, y, and how thick. */
const SPINE = [
  [-0.35, 0, 1.55],
  [-0.4, 0.5, 1.5],
  [-0.3, 1.2, 1.22],
  [-0.05, 2, 0.9],
  [0.25, 2.9, 0.68],
  [0.32, 3.8, 0.6],
  [0.15, 4.6, 0.66],
  [0.1, 5.2, 0.72],
  [0.25, 5.7, 0.62],
  [0.42, 6.05, 0.38],
  [0.5, 6.18, 0.02],
];
function skin() {
  const n = 40,
    m = 28,
    pos = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (SPINE.length - 1),
      k = Math.min(SPINE.length - 2, Math.floor(t)),
      f = t - k,
      at = (c) => {
        const [a, b, d, e] = [SPINE[Math.max(0, k - 1)][c], SPINE[k][c], SPINE[k + 1][c], SPINE[Math.min(SPINE.length - 1, k + 2)][c]]; // prettier-ignore
        return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
      },
      r = Math.max(0.01, at(2));
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2,
        toe = i < n * 0.16 ? 1 + 0.5 * Math.max(0, Math.cos(a)) ** 3 * (1 - i / (n * 0.16)) : 1;
      pos.push(at(0) + Math.cos(a) * r * toe, at(1), Math.sin(a) * r * 0.8);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const COLD = new Color('#e4f4ff'),
  HOT = new Color('#ffb066');
/** `halfAt`: how wide its light is now. `cracks`: how many it has, 0..1. `behind`: how far behind the way it glides. */
export function polisherView(root: Group, shell: string, halfAt: (w: World) => number, o = {}) {
  const { behind = -2.5, cracks = () => 0, ground = () => null, still = () => false } = o,
    all = new Group(),
    lean = new Group(),
    body = new Mesh(skin(), new MeshStandardNodeMaterial({ color: '#f6f5f1', roughness: 0.16, metalness: 0, emissive: '#9fb4c4', emissiveIntensity: 0.22, side: DoubleSide })), // prettier-ignore
    mat = (opacity) => new MeshBasicNodeMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false, fog: false }), // prettier-ignore
    beam = new Mesh(new BoxGeometry(1, 1, 0.1), mat(0.2)),
    floor = new Mesh(new BoxGeometry(1, 0.07, 1.7), mat(0.6)),
    edges = [-1, 1].map(() => new Mesh(new BoxGeometry(0.07, 1, 0.12), mat(0.7)));
  body.castShadow = body.receiveShadow = true;
  lean.add(body);
  // where it is hit it cracks, and something warm shows
  const lines = [
    [
      [0.6, 3.4],
      [0.2, 3],
      [0.45, 2.5],
      [0.1, 2.1],
    ],
    [
      [-0.9, 1.7],
      [-0.4, 1.5],
      [-0.5, 1],
      [0.1, 0.7],
      [0, 0.2],
    ],
    [
      [0.7, 4.9],
      [0.3, 4.6],
      [0.5, 4.2],
      [0, 3.9],
    ],
    [
      [0.9, 1.3],
      [0.5, 1.6],
      [0.7, 2],
      [0.2, 2.6],
    ],
  ].map((q) => {
    const g = new Group(),
      zAt = (y) => {
        const i = SPINE.findIndex((s) => s[1] >= y),
          [a, b] = [SPINE[Math.max(0, i - 1)], SPINE[Math.max(1, i)]];
        return 0.8 * (a[2] + ((b[2] - a[2]) * (y - a[1])) / (b[1] - a[1]));
      };
    for (const side of [1, -1])
      kit(g).tube(DARK, q.map(([x, y]) => [x, y, side * zAt(y) * Math.sqrt(Math.max(0.1, 1 - (x / 1.6) ** 2)) + 0.02 * side]), 0.075, { n: 24, mat: { emissive: '#ff8a3a', emissiveIntensity: 1.1 } }); // prettier-ignore
    lean.add(g);
    return g;
  });
  all.add(lean);
  root.add(all, beam, floor, ...edges);
  let turn = Math.PI,
    held = null;
  return {
    all,
    lean,
    update(w: World, f: Frame) {
      const p = polisherOf(w, shell),
        jerks = cracks(w) >= 1;
      all.visible = isOut(w, shell) && !p.gone;
      // broken, it is no smoother than anybody
      if (jerks && held && held.beat >> 1 === f.beat >> 1) p.u = held.u;
      else held = { u: p.u, beat: f.beat };
      turn += ((p.dir > 0 ? 0 : Math.PI) - turn) * Math.min(1, f.dt * 3);
      all.position.set(p.u, p.y, behind);
      lean.rotation.set(0, turn, 0);
      all.rotation.z = 0.38 * p.tilt * (p.dir > 0 ? 1 : -1);
      lines.forEach((g, i) => (g.visible = cracks(w) * lines.length > i + 0.01));
      const half = halfAt(w),
        isOn = all.visible && p.lit > 0.02,
        full = p.lit >= 1,
        y = (ground(w, p.u) ?? p.y) - 0.02,
        low = y - 3,
        high = 13;
      for (const m of [beam, floor, ...edges]) {
        m.visible = isOn && !still(w);
        m.material.color.copy(COLD).lerp(HOT, Math.min(1, p.notice * 1.3));
      }
      // only its edges first; then it is on
      beam.material.opacity = (full ? 0.2 : 0.05 * p.lit) + 0.25 * p.notice;
      beam.scale.set(half * 2, high, 1);
      beam.position.set(p.u, low + high / 2, -1.05);
      floor.visible = false;
      edges.forEach((m, i) => {
        m.scale.set(1, high, 1);
        m.position.set(p.u + (i ? 1 : -1) * half * (full ? 1 : p.lit), low + high / 2, -0.9);
        m.material.opacity = full ? 0.75 : f.beat % 2 ? 0.7 : 0.3;
      });
    },
  };
}
