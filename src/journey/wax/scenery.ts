/** Puts the land of the second level round a place: pale roots over the edges of its ground, wax that ran over them, and behind it hills, arches and holes with light in them (land.ts), as hours.ts says for each. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { bigOne, sprouts } from '../life';
import { dice, join } from '../sculpt';
import { bumps, net, skinned, step } from '../worlds/field';
import { colours, lay, mountain, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { scene } from '../worlds/stock';
import { bark, copper, press } from '../worlds/wax';
import { made, MINE } from './clay';
import { sun } from './lobes';
import { arches, glowing, hills, peepers, pourOver, riding, rooted, spill, tops, windows } from './land';

let FAR = null,
  PEAK = null;
export const farCover = () =>
  (FAR ??= skin(
    { layer: 'bark', size: 9, rough: 0.92, bump: 0.6, own: 0.15, contrast: 0.6 },
    { layer: 'bark', size: 9, rough: 0.92 },
  ));
/** Pieces [geometry, u] that lie near each other are drawn together. */
export function gather(root, list, material, every = 15, shade = true) {
  const by = new Map();
  for (const [g, u] of list) {
    const k = Math.floor(u / every);
    (by.get(k) ?? by.set(k, []).get(k)).push(g);
  }
  for (const some of by.values()) {
    const m = new Mesh(some.length > 1 ? join(some) : some[0], material);
    m.castShadow = m.receiveShadow = shade;
    root.add(m);
  }
}
/** The bank behind the way that the soft wax comes over, and the wax. A strip that is lower than a step stays as it is. */
export function wall(b, put) {
  const H = b.y1 - b.y0;
  if (H < 1.2) return false;
  const W = b.u1 - b.u0,
    top = (u) => {
      const e = Math.min(u - b.u0 + 0.5, b.u1 + 0.5 - u);
      return (
        b.y1 -
        0.12 +
        0.32 * bumps(u * 0.32, b.u0, 1) +
        0.1 * bumps(u * 0.9, b.u0, 4) -
        0.45 * (1 - step(-0.2, 1.7, e)) ** 2
      );
    },
    face = (u, y) => -1.82 + 0.16 * bumps(u * 0.45, y * 0.3, b.u0) + 0.3 * step(b.y0 + 1.4, b.y0, y),
    f = (x, y, z) => {
      const q = Math.max(b.u0 - 0.35 - x, x - b.u1 - 0.35) + 1.1,
        e = y - top(x) + 1.1,
        a = Math.hypot(Math.max(q, 0), Math.max(e, 0)) + Math.min(Math.max(q, e), 0) - 0.55,
        c = Math.max(z - face(x, y), -3.9 - z) + 0.55,
        d = Math.hypot(Math.max(a, 0), Math.max(c, 0)) + Math.min(Math.max(a, c), 0) - 0.55;
      return Math.max(d - 0.3 * Math.min(0.08, press(x * 0.9, y * 0.9, z)), b.y0 - 0.4 - y) * 0.85;
    };
  put(made(f, [[b.u0 - 1.2, b.y0 - 0.5, -4.1], [b.u1 + 1.2, b.y1 + 0.8, -1.1]], 0.27, bark, 0.8), MINE.bark()); // prettier-ignore
  const m = put(pourOver(b, b.y0, top, face), this.soft.cover);
  m.castShadow = false;
  return true;
}
const [LOW, MID, HIGH] = colours('#6d4a4c', '#94776b', '#b39a86');
const peak = () => {
  if (PEAK) return PEAK;
  const p = mountain(0, -1, 0, 1),
    f = (x, y, z) => p(x, y, z) - 0.2 * bumps(x * 0.7, y * 1.2, z * 0.7);
  return (PEAK = skinned(net(f, [-7, -3, -7], [7, 13, 7], 0.4), f, (x, y, z, nx, ny, nz, o) => {
    lay(o, LOW, MID, step(-0.5, 0.6, Math.sin(y * 4.2) + bumps(x, y, z)));
    over(o, HIGH, 0.6 * step(0.2, 0.9, ny));
    o.mix = 0;
  }, 0.6)); // prettier-ignore
};
export async function dress(o, land, here) {
  const { root, lo, hi, ground, free, rest, level } = o,
    still = await scene(
      {
        ...o,
        free: (u, y) =>
          // nothing grows before the way out
          (level.out && Math.abs(u - level.out.u) < 3.2 && Math.abs(y - level.out.y) < 4) ||
          level.shell.bands.some((b) => u > b.u0 - 0.8 && u < b.u1 + 0.8 && y > b.y0 && y < b.y1 + 2)
            ? 0
            : free(u, y),
      },
      {
        sky: 'wax',
        haze: here.haze,
        gate: { press, paint: bark, cover: land.cover, rim: 0.34, rimPaint: copper, rimCover: MINE.copper() },
        plants: here.plants,
        big: 0,
        near: here.near ?? ['#84503a', '#f0b67c'],
        fly: ['#a5654a', '#d8b48a'],
        name: { layer: 'jelly', tint: '#e0a04c', size: 1.2, rough: 0.2, bump: 0.4, coat: 1, contrast: 0.3 },
      },
    ),
    all = tops(o),
    d = dice(level.id.length * 11 + level.id.charCodeAt(1));
  const ways = [];
  gather(root, rooted(all, level.id.charCodeAt(2), ways, press), MINE.root());
  await rest();
  // ---- wax over the edges
  const runs = [];
  for (const t of all) {
    if (t.deep < 1.6) continue;
    for (let u = t.u0 + 1.6 + 4 * d(); u < t.u1 - 1.6; u += (6.5 + 8 * d()) / (here.wax ?? 1)) {
      const wide = Math.min(1.1 + 2.1 * d(), t.u1 - u - 0.6, u - t.u0),
        y = t.y(u);
      if (Math.abs(t.y(u - wide / 2) - y) > 0.12 || Math.abs(t.y(u + wide / 2) - y) > 0.12) continue;
      runs.push([spill(u, y, wide, Math.min(t.deep - 0.4, (here.long ?? 2.2) * (0.75 + 0.5 * d())), Math.round(u * 7), press, riding(ways, u - wide, u + wide)), u]); // prettier-ignore
    }
  }
  gather(root, runs, land.set, 18);
  await rest();
  // ---- far away
  const N = Math.ceil((hi - lo) / 2) + 40,
    raw = Array.from({ length: N }, (_, i) =>
      Math.max(-1, ground(Math.min(hi - 1, Math.max(lo + 1, lo - 40 + i * 2)))),
    ),
    soft = raw.map((_, i) => {
      let s = 0;
      for (let k = -7; k <= 7; k++) s += raw[Math.min(N - 1, Math.max(0, i + k))];
      return s / 15;
    }),
    rise = (x) => {
      const t = Math.min(N - 1.01, Math.max(0, (x - lo + 40) / 2)),
        i = Math.floor(t);
      return 0.85 * (soft[i] + (soft[i + 1] - soft[i]) * (t - i));
    };
  for (const r of here.rows ?? []) {
    for (const g of hills(r, lo - 34, hi + 36, rise).list) root.add(new Mesh(g, farCover()));
    await rest();
  }
  for (const g of arches(here.arches ?? [])) root.add(new Mesh(g, MINE.farRoot()));
  for (const [x, y, z, s] of here.peaks ?? []) {
    const m = new Mesh(peak(), farCover());
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    root.add(m);
  }
  await rest();
  if (here.holes) {
    const [lips, lights] = windows(here.holes);
    gather(root, lips.map((g, i) => [g, here.holes[0].x]), here.holes[0].far ? MINE.farRoot() : MINE.root(), 30); // prettier-ignore
    gather(root, lights.map((g, i) => [g, here.holes[i].x]), glowing(), 30, false); // prettier-ignore
  }
  const look = peepers(root, here.eyes ?? []);
  const low = here.sun ? sun(root, o.stage, here.sun.at, here.sun.colour, here.sun.power) : null;
  let tall = null;
  if (here.bunches) {
    tall = sprouts(
      here.bunches.map(([x, z, h, seed, dy = 0]) => ({ x, y: ground(x) - 0.05 + dy, z, h, seed, ball: 1.15, n: 5 })),
      'berry',
      { ball: here.plants.ball, stalk: here.plants.stalk, detail: 22 },
    );
    root.add(tall.root);
  }
  let big = null;
  if (here.big) {
    big = bigOne({ skin: 'clay', seed: here.big.seed, tints: ['#8d7060', '#a58570', '#7a5c50'] });
    big.root.scale.setScalar(here.big.s);
    big.root.position.set(here.big.x, here.big.y, here.big.z);
    big.walk = 0.25;
    root.add(big.root);
  }
  return (w, f) => {
    still?.(w, f);
    look(w, f);
    low?.();
    tall?.update(w, f);
    if (!big) return;
    big.update(w, f);
    if (big.root.position.x < hi) big.root.position.x += big.speed * big.walk * here.big.s * f.dt;
  };
}
