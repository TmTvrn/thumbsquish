/**
 * The copper leaves, as seen (what they do: leaf.ts). Hammered copper that grew: thick, a little cupped, with the rings it grew in, gone turquoise in the wet and bare at its edges. Each hangs by its stem from a rope that goes up out of the picture.
 * While one rings its tarnish shines through warm, it swings and shivers, on twos; before it is over the shine goes by fits and starts.
 */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { bumps, heaps, melt, step, type Field } from '../worlds/field';
import { twine } from '../worlds/world';
import { made, MINE, put, ringing, rod, verdigris } from './clay';
import { LEAF } from './leaf';

const LONG = 1.5;
/** Half its width, so far down (0..1): broad and round, a drop that has been beaten flat. Nothing here is quite even. */
const wide = (t: number, side: number) =>
  t <= 0 || t >= 1 ? 0 : (side > 0 ? 0.72 : 0.67) * Math.sin(Math.PI * t ** 0.86) ** 0.56;
const edgeOf = (x: number, y: number) => {
  const t = (0.12 - y) / LONG;
  if (t < 0 || t > 1) return Math.max(t < 0 ? y - 0.12 : 0.12 - LONG - y, 0) + Math.abs(x) * 0.5 + 0.02;
  return (Math.abs(x) - wide(t, x) + 0.02 * bumps(y * 5, x > 0 ? 1 : 4, 2)) * 0.72;
};
/** How far from where it began to grow: a little below its stem, and not in the middle. */
const grown = (x: number, y: number) =>
  Math.max(0, Math.hypot((x - 0.06) * 1.05, y + 0.42 + 0.1 * x) + 0.02 * bumps(x * 3, y * 3, 6));
/** Where its middle lies: a shallow bowl that turns its hollow to us, its rim drawn up on one side. */
const midOf = (x: number, y: number) => {
  const r = grown(x, y);
  return 0.42 * r ** 2 - 0.16 * Math.exp(-((r / 0.2) ** 2)) + 0.1 * x * y;
};
/** 1 on the rings it grew in, like the rings of a tree: far apart in the middle, close at the rim. */
const veins = (x: number, y: number) => {
  const r = grown(x, y),
    q = (r / 0.75) ** 1.4 * 4.2,
    a = Math.abs(q - Math.round(q));
  return Math.max(step(0.2, 0.13, r), 0.8 * step(0.24, 0.06, a) * step(0.12, 0.22, r));
};
/** Beaten: round dents close to each other. */
const beaten = (x, y, z) => bumps(x * 6.5, y * 6.5, z * 3) + 0.4 * bumps(x * 13, y * 13, 5);
const leafF: Field = (x, y, z) => {
  const e = edgeOf(x, y),
    d = Math.abs(z - midOf(x, y)) * 0.85,
    thick = 0.045 + 0.04 * veins(x, y) + 0.045 * step(-0.12, -0.02, e),
    a = e + 0.045,
    b = d - thick + 0.045;
  let q = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.045;
  q -= 0.016 * beaten(x, y, z);
  // the stem comes over the top and takes hold of the rope
  q = melt(q, rod(x, y, z, [0, -0.3, 0.03], [0.02, 0.08, 0.05], 0.05, 0.05), 0.06);
  q = Math.min(q, rod(x, y, z, [0.02, 0.08, 0.05], [0.06, 0.2, -0.06], 0.05, 0.05));
  return Math.min(q, rod(x, y, z, [0.06, 0.2, -0.06], [-0.07, 0.14, -0.06], 0.05, 0.03));
};
const bare = (x, y, z) =>
  Math.max(
    step(-0.075, -0.02, edgeOf(x, y)),
    0.85 * veins(x, y),
    step(0, 0.12, y),
    0.4 * step(0.35, 0.8, beaten(x, y, z)),
  );
const kept = {};
const BOX = [[-0.85, -1.55, -0.3], [0.85, 0.35, 0.75]]; // prettier-ignore
const still = () =>
  (kept.still ??= made(leafF, BOX, 0.047, (x, y, z, nx, ny, nz, o) => verdigris(o, x, y, z, bare(x, y, z), 0.4 * heaps(x * 6, y * 6, z)), 0.5)); // prettier-ignore
/** The same shape in its other colours: only the paint is kept twice. */
const lit = () => {
  if (kept.lit) return kept.lit;
  const g = still().clone(),
    p = g.attributes.position,
    c = g.attributes.skin,
    o = { r: 0, g: 0, b: 0, mix: 0 };
  for (let i = 0; i < p.count; i++) {
    ringing(o, p.getX(i), p.getY(i), p.getZ(i), bare(p.getX(i), p.getY(i), p.getZ(i)));
    c.setXYZW(i, o.r, o.g, o.b, 0);
  }
  return (kept.lit = g);
};
const ropes = new Map();
const ropeOf = (long: number) => {
  const n = Math.ceil(long);
  if (!ropes.has(n)) ropes.set(n, twine([0, 0.1, -0.03], [0.001, n, -0.25]));
  return ropes.get(n);
};
/** The leaves of a place. `ropeLong`: how long the rope of this one is, if it does not go up out of the picture. Returns what to do once a picture. */
export function drawLeaves(root: Group, w: World, shell: string, ropeLong: (id: string) => number = () => 18) {
  const all = w.things
    .filter((t) => t.def.kind === 'leaf' && t.shell === shell)
    .map((t, k) => {
      const g = new Group(),
        size = t.def.s ?? 1,
        m = put(still(), MINE.copper(), g);
      root.add(g);
      m.position.z = -0.24 * size; // clay that sticks to it is seen on it
      const line = put(ropeOf(ropeLong(t.def.id)), MINE.rope(), g);
      m.scale.set(size * (k % 2 ? -1 : 1), size, size);
      return { t, g, m, line, turn: 0.5 * Math.sin(k * 2.4 + 0.6), hit: 99, struck: t.data.struck ?? 0, a: 0, b: 0 };
    });
  let beat = -1;
  return (_: World, f: Frame) => {
    const isNew = f.beat !== beat;
    beat = f.beat;
    for (const q of all) {
      const { t, g, m, line } = q;
      g.position.set(t.u, t.y + LEAF.h * (t.def.s ?? 1), 0);
      if (!isNew) continue;
      const left = t.data.left ?? 0,
        struck = t.data.struck ?? 0,
        side = beat % 2 ? 1 : -1;
      if (struck !== q.struck) q.hit = 0;
      q.struck = struck;
      q.hit++;
      const loud = left > 0 ? Math.min(1, 0.25 + left / 3) : 0,
        blow = left > 0 ? Math.max(0, 1 - q.hit / 9) : 0,
        // the blow throws it round; then it trembles, less and less
        a = left > 0 ? (0.16 * loud + 0.3 * blow) * Math.cos(q.hit * 1.17) : 0.035 * Math.sin(beat * 0.11 + t.u),
        b = left > 0 ? (0.22 * loud + 0.9 * blow) * Math.sin(q.hit * 1.9) : 0.12 * Math.sin(beat * 0.07 + t.u * 2);
      q.a += (a - q.a) * (left > 0 ? 1 : 0.35);
      q.b += (b - q.b) * (left > 0 ? 1 : 0.35);
      m.rotation.set(0.1 * q.b, q.turn * (left > 0 ? 0.4 : 1) + q.b, q.a);
      line.rotation.z = -0.06 * q.a;
      line.rotation.y = q.b * 0.5;
      const s = t.def.s ?? 1,
        w_ = 1 + 0.045 * loud * side;
      m.scale.set(Math.sign(m.scale.x) * s * w_, s / w_, s);
      const isLit = left > 0 && (left > 1 || beat % 3 !== 0);
      m.material = isLit ? MINE.lit() : MINE.copper();
      m.geometry = isLit ? lit() : still();
    }
  };
}
