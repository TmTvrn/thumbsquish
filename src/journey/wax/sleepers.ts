/**
 * The shells that sleep, as seen (what they do: shells.ts). Two ribbed halves of copper gone green on a bent root, a fat pale tongue between them, and two small eyes at the corners of the mouth.
 * Shut, they breathe, mumble, and the eyes are closed. A leaf rings: one eye opens, then the other, up goes the lid, and the tongue is a step. About to shut the eyes droop and the lid trembles.
 * With somebody in the mouth: cheeks, and a look of great surprise.
 * One shape for all of them; the eyes of a whole place are one drawing.
 */
// @ts-nocheck
import { Group, InstancedMesh, Object3D } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { clamp } from '../../core/math';
import { bumps, heaps, melt, step, type Field } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { ball, bend, egg, lid, limb, made, MINE, put, rod, verdigris } from './clay';
import { chewing, openOf, yawns, type ShellDef } from './shells';

const HINGE = [0, -0.1, -0.78],
  /** its eyes, for a shell of half width 1 */ EYES = [
    [-0.62, 0, 0.86, 0.175],
    [0.66, 0.02, 0.82, 0.15],
  ],
  [TONGUE, ROSE, INSIDE, DARK] = colours('#e9c9a2', '#c98a70', '#a3705c', '#6b3c33');
/** Ribs fan out from the hinge: 1 on a rib, 0 between two. */
const ribs = (x: number, z: number) => 0.5 + 0.5 * Math.cos(Math.atan2(x, z + 1.35) * 13);
const rings = (x: number, y: number, z: number) =>
  Math.sin(Math.hypot(x, y, z + 0.9) * 13 + 0.8 * bumps(x * 2, y, z * 2));
const relief = (x, y, z) => 0.125 * ribs(x, z) ** 1.4 + 0.011 * rings(x, y, z) + 0.03 * heaps(x * 2, y * 2, z * 2);
const lower: Field = (x, y, z) => {
  const d = egg(x, y + 0.02, z + 0.02, 1.04 - 0.1 * step(-0.1, -0.6, y), 0.7, 0.92) - relief(x, y, z),
    a = d + 0.07,
    b = y + 0.03 - 0.12 * ribs(x, z) * step(0.3, 0.7, z) + 0.07;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.07;
};
const upper: Field = (x, y, z) => {
  const d = egg(x, y + 0.04, z + 0.02, 1.13, 0.8, 1.02) - relief(x + 0.02, y, z),
    a = d + 0.06,
    b = 0.03 - y + 0.12 * ribs(x, z) * step(0.3, 0.7, z),
    shut = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.06;
  return Math.max(shut, -egg(x, y + 0.04, z + 0.02, 0.95, 0.62, 0.86));
};
const greened = (x, y, z, nx, ny, nz, o) => {
  verdigris(o, x * 0.9, y * 0.9, z * 0.9 + 3, 0.8 * step(0.15, 0.03, Math.abs(y)) + 0.12 * ribs(x, z), 0.55 * step(0.4, 0, ribs(x, z))); // prettier-ignore
};
const lidPaint = (x, y, z, nx, ny, nz, o) => {
  greened(x, y, z, nx, ny, nz, o);
  const k = step(0.08, 0, egg(x, y + 0.04, z + 0.02, 0.95, 0.62, 0.86));
  if (k <= 0) return;
  over(o, DARK, k);
  over(o, INSIDE, k * step(-0.4, 0.5, bumps(x * 2, y * 2, z * 2)));
  o.mix += (1 - o.mix) * k;
};
/** Fat, and always a little out of its mouth: that is the step. */
const tongueF: Field = (x, y, z) => {
  let d = egg(x, y + 0.13, z - 0.02, 0.98, 0.17, 0.88);
  d = melt(d, egg(x - 0.03, y + 0.1, z - 0.62, 0.4, 0.15, 0.55), 0.12);
  d = melt(d, rod(x, y, z, [0.03, -0.1, 1.06], [0.06, -0.24, 1.12], 0.17, 0.2), 0.2);
  return d + 0.035 * Math.exp(-(((x - 0.04 * z) / 0.06) ** 2)) - 0.012 * heaps(x * 5, y * 3, z * 5);
};
const kept = {};
const G = (name, make) => (kept[name] ??= make());
const lowerG = () => G('lower', () => made(lower, [[-1.35, -0.95, -1.2], [1.35, 0.15, 1.2]], 0.088, greened)); // prettier-ignore
const upperG = () => G('upper', () => made(upper, [[-1.35, -0.15, -1.25], [1.35, 1, 1.25]], 0.088, lidPaint).translate(-HINGE[0], -HINGE[1], -HINGE[2])); // prettier-ignore
const tongueG = () =>
  G('tongue', () =>
    made(
      tongueF,
      [
        [-1.1, -0.6, -1],
        [1.1, 0.16, 1.5],
      ],
      0.09,
      (x, y, z, nx, ny, nz, o) => {
        // prettier-ignore
        lay(o, ROSE, TONGUE, step(-0.7, 0.5, ny) * (1 - 0.6 * Math.exp(-((x / 0.1) ** 2))));
        o.mix = 0;
      },
    ),
  );
/** Where a shell's root stands: [u, y], or nothing if it lies on the ground. */
type FootOf = (s: ShellDef) => [number, number] | null;

export function drawShells(root: Group, all: ShellDef[], footOf: FootOf) {
  const n = all.length * 2,
    balls = new InstancedMesh(ball(16), MINE.eye('#b0682a', 0.5), n),
    lids = new InstancedMesh(lid('shell', 1, 16), MINE.hide(), n),
    under = new InstancedMesh(lid('shell', 0, 16), MINE.hide(), n),
    O = new Object3D();
  for (const m of [balls, lids, under]) {
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    root.add(m);
  }
  const parts = all.map((s, k) => {
    const g = new Group(),
      top = new Group(),
      deep = 0.86 + 0.16 * s.half,
      foot = footOf(s);
    g.position.set(s.u, s.y, 0);
    g.scale.set(s.half, deep, 1);
    root.add(g);
    g.add(top);
    put(lowerG(), MINE.copper(), g);
    top.position.set(...HINGE);
    put(upperG(), MINE.copper(), top);
    const tongue = put(tongueG(), MINE.wet(), g);
    tongue.castShadow = false;
    if (foot) {
      const [u, y] = foot,
        low = s.y - 0.5 * deep,
        way = k % 2 ? 1 : -1,
        h = low - y;
      put(
        limb(bend([[s.u, low, -0.25, 0.2], [s.u + 0.18 * way, low - 0.3 * h, -0.7, 0.13], [(s.u + u) / 2 - 0.25 * way, low - 0.65 * h, -1.05, 0.14], [u, y - 0.2, -1.15, 0.28]], 3), 0.12), // prettier-ignore
        MINE.bark(),
        root,
      );
    }
    return { s, g, top, tongue, deep, o: 0, v: 0, eye: [0, 0], since: 0, was: 0 };
  });
  let beat = -1;
  return (w: World, f: Frame) => {
    if (f.beat === beat) return;
    beat = f.beat;
    const odd = beat % 2 ? 1 : -1,
      h = w.hero;
    parts.forEach((p, k) => {
      const { s, g, top, tongue, deep } = p,
        open = openOf(w, s.id),
        sleepy = yawns(w, s.id),
        full = chewing(w, s.id),
        breath = Math.sin((beat + k * 9) * 0.16);
      p.since = open > 0.5 === p.was > 0.5 ? p.since + 1 : 0;
      p.was = open;
      // the lid flies up, goes too far, and comes back
      p.v = p.v * 0.45 + (open - p.o) * 0.6;
      p.o += p.v;
      if (open === 0 && p.o < 0.02) p.o = p.v = 0; // shut is shut
      const mumble = open === 0 && !full && (beat + k * 31) % 130 < 8 ? 0.05 * ((beat >> 1) % 2) : 0;
      top.rotation.x = -1.82 * p.o - (full ? 0.1 + 0.05 * odd : 0) - mumble - 0.02 * Math.max(0, breath) + (sleepy ? 0.13 * odd * p.o + 0.2 : 0); // prettier-ignore
      top.scale.set(
        1 + (full ? 0.07 * odd : 0),
        full ? 1.35 + 0.12 * odd : 1 + 0.03 * breath - 0.3 * clamp(p.o, 0, 1),
        1,
      );
      g.scale.set(s.half * (full ? 1.04 : 1), deep * (full ? 1.1 : 1 + 0.015 * breath), 1);
      g.position.x = s.u + (sleepy ? 0.035 * odd : 0);
      // shut, it has drawn back into the dark: whoever runs by there is in front of it
      g.position.z = full ? 0 : -1.7 * (1 - Math.min(1, Math.max(0, p.o) * 1.6));
      g.rotation.z = full ? 0.05 * odd : 0;
      tongue.visible = p.o > 0.04;
      for (let i = 0; i < 2; i++) {
        const [x, y, z, r] = EYES[i],
          // the second eye is always a little later
          awake = full ? 1.15 : p.o > 0.3 && p.since > 1 + i * 3 ? (sleepy ? 0.25 + 0.1 * i : beat % 53 === i * 2 ? 0 : 0.95) : p.since < 7 && p.o < 0.3 ? -0.15 : 0; // prettier-ignore
        p.eye[i] += (awake - p.eye[i]) * 0.65;
        const e = p.eye[i],
          up = 0.13 * clamp(p.o, 0, 1.1),
          size = r * (0.75 + 0.25 * s.half) * (1 + (full ? 0.18 : 0)),
          sx = s.u + x * s.half + g.position.x - s.u,
          sy = s.y + y * deep + up,
          px = clamp((h.u - sx) * 0.35, -0.7, 0.7),
          py = full ? 0.1 : clamp((h.y + 0.6 - sy) * 0.4, -0.5, 0.7);
        O.position.set(sx, sy, z + g.position.z);
        O.scale.setScalar(size);
        O.rotation.set(full ? 0 : -py, full ? 0.5 * (i ? -1 : 1) : px, 0);
        O.updateMatrix();
        balls.setMatrixAt(k * 2 + i, O.matrix);
        // shut, the two lids meet in a line that hangs a little, as on somebody who sleeps well
        O.rotation.set(0.42 - 1.05 * e, 0, (i ? -1 : 1) * 0.14);
        O.updateMatrix();
        lids.setMatrixAt(k * 2 + i, O.matrix);
        O.scale.setScalar(size * 0.97);
        O.rotation.set(0.4 + 0.45 * e, 0, Math.PI + (i ? -1 : 1) * 0.14);
        O.updateMatrix();
        under.setMatrixAt(k * 2 + i, O.matrix);
      }
    });
    balls.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = true;
  };
}
