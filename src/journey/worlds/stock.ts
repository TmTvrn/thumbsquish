/** What every country of the later levels needs, to be had in its own clay and colours: water, falls, springy caps, buttons, thorns, runs of something thick, and the scene round it all. */
// @ts-nocheck
import { Group, Mesh, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { levelOf } from '../level/levels';
import { nameIn } from '../title';
import { bigOne, drifters, sprouts } from '../life';
import { foreground, nearPlants } from '../life/foreground';
import { hide } from '../materials/living';
import { softNoise } from '../materials/noise';
import { dice, join, strand } from '../sculpt';
import { bumps, melt, net, skinned, step } from './field';
import { gate } from './shapes';
import { paintedSky } from './sky';
import type { Around, Paint } from './world';
const { positionWorld, time, vec3 } = TSL as any;

export const solid = (g, m) => {
  const q = new Mesh(g, m);
  q.castShadow = q.receiveShadow = true;
  return q;
};
/** A sheet of something wet, its surface at 0, that drifts slowly. look: as in materials/living.ts (hide) */
export function pool(x0: number, x1: number, look, drift = 0.12) {
  const q = new Mesh(
      new PlaneGeometry(x1 - x0, 40).rotateX(-Math.PI / 2),
      hide({ ...look, p: positionWorld.add(vec3(time.mul(drift), 0, 0)) }),
    ),
    g = new Group();
  q.position.set((x0 + x1) / 2, 0, -18.4);
  q.receiveShadow = true;
  g.add(q);
  return g;
}
/** For skin({ then }): lighter and darker streaks that run down, so fast. */
export const running =
  (speed: number, seed = 0, much = 0.35) =>
  (c) =>
    c.mul(
      softNoise(positionWorld.mul(vec3(3, 0.8, 1)).add(vec3(0, time.mul(speed), seed)))
        .mul(much)
        .add(1),
    );
/** One long pour with thick runs in it, wider where it lands. Its middle is at x = 0. */
export function pour(o: { wide: number; y0: number; y1: number; seed: number; cell?: number }, paint: Paint, m) {
  const { wide, y0, y1, seed: i, cell = 0.16 } = o,
    f = (x, y, z) => {
      const foot = step(0.8, 0, y - y0),
        run = 0.13 * Math.sin(x * 5 + i) + 0.1 * bumps(x * 2.2, y * 0.3, i),
        half = (wide / 2) * (0.86 + 0.1 * bumps(3, y * 0.7, i) + 0.25 * foot),
        e = Math.hypot(x / half, (z + 0.95) / (0.42 + run + 0.25 * foot)) - 1;
      return Math.max(e * 0.35, y - y1, y0 - y);
    };
  return solid(skinned(net(f, [-wide, y0 - 0.2, -1.9], [wide, y1 + 0.2, 0.2], cell), f, paint, 0.4), m);
}
/** What throws him up: a fat round cushion, w wide, its top a little above 0. */
export function cap(w: number, seed: number, paint: Paint, m, press = 0.03) {
  const f = (x, y, z) =>
    Math.max((Math.hypot(x / (w / 2), z / 0.95, (y + 0.12) / (y > -0.12 ? 0.42 : 0.3)) - 1) * 0.3, -0.42 - y) -
    press * bumps(x * 2 + seed, y * 2, z * 2);
  return solid(skinned(net(f, [-w / 2 - 0.3, -0.6, -1.3], [w / 2 + 0.3, 0.5, 1.3], 0.1), f, paint, 0.3), m);
}
/** What goes down under him. */
export function button(w: number, paint: Paint, m) {
  const f = (x, y, z) =>
    Math.max((Math.hypot(x / (w / 2), z / 0.75) - 1) * 0.6, y - 0.02 - 0.03 * bumps(x * 3, 1, z * 3), -0.12 - y);
  return solid(skinned(net(f, [-w / 2 - 0.2, -0.25, -1], [w / 2 + 0.2, 0.2, 1], 0.07), f, paint, 0.3), m);
}
/** What pinches him. */
export function thorns(seed: number, m) {
  const d = dice(seed + 3);
  return solid(
    join(
      Array.from({ length: 6 }, (_, i) =>
        strand(
          [
            [(i - 2.5) * 0.13, -0.1, (d() - 0.5) * 0.7],
            [(i - 2.5) * 0.17, 0.4 + d() * 0.3, (d() - 0.5) * 0.8],
          ],
          (t) => 0.09 * (1 - t) + 0.02,
          { sides: 7 },
        ),
      ),
    ),
    m,
  );
}
/** Something thick has run over the edges of the ground and hangs there in drops. */
export async function drips({ root, level, lo, hi, ground, free, rest }: Around, paint: Paint, m, often = 1) {
  const d = dice(level.id.length * 7 + level.id.charCodeAt(0)),
    runs = [];
  for (let u = lo + 3; u < hi - 3; u += (5 + 9 * d()) / often) {
    const y = ground(u);
    if (y < -20 || free(u, y + 0.6) < 0.3 || Math.abs(ground(u - 1.6) - y) > 0.1 || Math.abs(ground(u + 1.6) - y) > 0.1)
      continue;
    const n = 3 + Math.floor(d() * 3),
      f = (x, yy, z) => {
        let q = Math.max(
          (Math.hypot((x - u) / (0.55 * n * 0.5 + 0.3), (z - 1) / 0.75) - 1) * 0.5,
          Math.abs(yy - y - 0.03) - 0.09,
        );
        for (let k = 0; k < n; k++) {
          const X = u + (k - (n - 1) / 2) * 0.52,
            L = 0.5 + 1.9 * Math.abs(bumps(u * 3 + k * 1.7, k, 2)),
            r = 0.19 + 0.05 * bumps(k, u, 5),
            Y = Math.min(y - 0.02, Math.max(y - L, yy));
          q = melt(q, Math.hypot(x - X, yy - Y, z - 1.5) - r * (yy < y - L + 0.3 ? 1.25 : 1), 0.25);
        }
        return q;
      };
    runs.push(skinned(net(f, [u - 2.2, y - 3, 0.1], [u + 2.2, y + 0.4, 2.1], 0.11), f, paint, 0.4));
    await rest();
  }
  if (runs.length) root.add(solid(join(runs), m));
}
export interface Scene {
  /** materials/textures/sky-<sky>.webp, and its haze (sky.ts) */ sky?: 'wax' | 'dawn' | 'felt' | 'salt';
  haze?;
  /** ...or a sky of its own: a mesh, as sky.ts makes them, or one that moves (places/canyon/sky.ts) */ air?: any;
  gate: { press; paint: Paint; cover; rim: number; rimPaint: Paint; rimCover; size?: number };
  /** the round plants: colours of their balls and stalks; how thickly they stand (1; 0: none) */ plants: {
    ball: string[];
    stalk: string;
    often?: number;
  };
  /** the round plants right before the eye, blurred: in shadow, and where the light falls */ near: [string, string];
  /** the enormous one far off: its seed (none: 0), and its colours: body, head, legs */ big: number;
  bigTints?: [string, string, string];
  /** the small ones that fly: body, wings */ fly?: [string, string];
  /** the level's name stands where it begins: what it is made of (materials/living.ts, hide) */ name;
}
/** Sky, the way out, plants, the enormous one, and the small ones that fly. */
export async function scene({ root, w, stage, level, lo, hi, ground, free, rest }: Around, o: Scene) {
  const moving = o.air?.update ? o.air : null,
    air = moving ? null : (o.air ?? (await paintedSky(o.sky, o.haze))),
    d = dice(level.id.length * 5 + level.id.charCodeAt(1));
  root.add(...(air ? [air] : moving.root), foreground(nearPlants(...o.near)));
  if (level.out) {
    const { cover, rimCover, ...q } = o.gate,
      g = gate({ u: level.out.u, y: level.out.y, size: 5, ...q });
    root.add(solid(g.body, cover), solid(g.ring, rimCover));
  }
  await rest();
  // its name, where it begins: the letters stand behind the way, and he runs past them
  const mine = levelOf(level.id);
  let written = [0, 0];
  if (mine.places[0] === level.id) {
    // two rows of about the same length, the lower one behind the way, the upper one on it
    const words = mine.name.split(' '),
      cut = words.reduce(
        (best, _, i) => {
          const off = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
          return i && off < best.off ? { i, off } : best;
        },
        { i: 1, off: 99 },
      ).i,
      rows = [words.slice(cut).join(' '), words.slice(0, cut).join(' ')].filter(Boolean).map((r) => nameIn(r, 1.15)),
      wide = Math.max(...rows.map((r) => r.wide)),
      u = (level.start ?? level.from).u + 1.2;
    written = [u - wide / 2 - 0.6, u + wide / 2 + 0.6];
    rows.forEach((r, i) => r.geometry.translate(u, ground(u) - 0.05 + i * 1.18, -1.5));
    root.add(solid(join(rows.map((r) => r.geometry)), hide(o.name)));
    await rest();
  }
  const at = [];
  for (let u = o.plants.often === 0 ? hi : lo + 2; u < hi - 1; u += (2.6 + 6 * d()) / (o.plants.often ?? 1)) {
    const y = ground(u);
    if (y < -20 || free(u, y + 1.6) < 0.5 || (u > written[0] && u < written[1])) continue;
    const back = d() > 0.25;
    at.push({
      x: u,
      y: y - 0.05,
      z: back ? -1.7 - 1.1 * d() : 1,
      h: back ? 1.1 + 1.3 * d() : 0.5 + 0.25 * d(),
      seed: Math.floor(d() * 900),
      ball: 0.95,
    });
  }
  // a stretch at a time: what is out of the picture is not drawn
  const plants = [];
  for (let i = 0; i < at.length; i += 7) {
    const some = sprouts(at.slice(i, i + 7), 'berry', { ball: o.plants.ball, stalk: o.plants.stalk, detail: 20 });
    for (const m of some.root.children) {
      m.geometry.computeBoundingSphere();
      m.geometry.boundingSphere.radius += 1; // they bend
      m.frustumCulled = true;
    }
    root.add(some.root);
    plants.push({ ...some, u: at[i].x, u1: at[Math.min(i + 6, at.length - 1)].x });
    await rest();
  }
  let big = null;
  if (o.big) {
    big = bigOne({ skin: 'clay', seed: o.big, tints: o.bigTints });
    big.root.scale.setScalar(1.25);
    big.root.position.set(lo + 16, -1.6, -36);
    big.walk = 0.35;
    root.add(big.root);
  }
  const fly = drifters(
    Array.from({ length: Math.round((hi - lo) / 11) }, (_, i) => {
      const u = lo + 5 + i * 11 + 4 * d();
      return { x: u, y: Math.max(0, ground(u)) + 4 + 2 * d(), z: -2 - 5 * d(), s: 1 };
    }),
    'seed',
    o.fly,
  );
  root.add(fly.root);
  return (w, f) => {
    const c = stage.camera.position;
    if (air) air.position.set(c.x, c.y, c.z - 190);
    else moving.update(c, f.t);
    for (const p of plants) if (p.u < c.x + 20 && p.u1 > c.x - 20) p.update(w, f);
    fly.update(w, f);
    if (!big) return;
    big.update(w, f);
    if (big.root.position.x < hi) big.root.position.x += big.speed * big.walk * 1.25 * f.dt;
  };
}
