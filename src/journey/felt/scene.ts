/**
 * Everything round the way in the felt country: its sky, the hills behind, the hair over every edge, what grows, who walks far off, the way out, the level's name, and what is right before the eye.
 * The hour of a place is in hours.ts. What only one place has to show is its own: places/<name>/sight.ts, called here with a Sight to build with.
 */
// @ts-nocheck
import { Color } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { drifters, sprouts } from '../life';
import { foreground, nearPlants } from '../life/foreground';
import { levelOf } from '../level/levels';
import { hide } from '../materials/living';
import { dice, join } from '../sculpt';
import { gate } from '../worlds/shapes';
import type { Around, Paint } from '../worlds/world';
import { sight as burrs } from '../places/burrs/sight';
import { sight as gusts } from '../places/gusts/sight';
import { sight as nest } from '../places/nest/sight';
import { sight as threads } from '../places/threads/sight';
import { sight as tufts } from '../places/tufts/sight';
import { nameIn } from '../title';
import { combed, dyed } from './combed';
import { Hairs, hangings, type Tips } from './hang';
import { crestOf, ground, known, row } from './hills';
import { HOURS, type Hour } from './hours';
import { sky } from './sky';
import { fleece, many, once, put, rnd } from './wool';
const { attribute, exp, positionLocal, sin, uniform, vec3 } = TSL as any;

/** What a place's own sight is given. */
export interface Sight extends Around {
  hour: Hour;
  /** how high the way goes there, softly */ way(x: number): number;
  /** the crest of the hill in that row (0: the nearest) */ crest(i: number, x: number): number;
  /** paints what is far off, and of what it is made */ paint: Paint;
  far: any;
  tips: Tips;
}
export type Seen = ((w: World, f: Frame) => void) | void;
const SIGHTS: Record<string, (o: Sight) => Promise<Seen>> = { tufts, gusts, threads, burrs, nest };

/** The wind in what grows: its time goes on twos, and he pushes it aside. */
const BEAT = uniform(0),
  HE = uniform(vec3(0, 0, 0)),
  BLOWS = uniform(0);
/** A bunch of long hair that stands up and bows over at its ends, one unit high. */
const plume = (k: number) =>
  once(`plume${k}`, () => {
    const H = new Hairs();
    for (let i = 0; i < 64; i++) {
      const a = i * 2.4 + k,
        r = Math.sqrt((i + 0.5) / 64),
        fine = i % 3 === 0,
        h = (1.05 - 0.45 * r * r) * (0.75 + 0.4 * rnd(i + k * 9)),
        c = Math.cos(a) * r,
        s = Math.sin(a) * r,
        lean = 0.12 + 0.1 * rnd(k + 3),
        p = [];
      for (const t of [0, 0.4, 0.75, 1])
        p.push(c * (0.1 + 0.42 * t ** 1.7) + lean * t * t, h * (t - 0.22 * r * t ** 4) - 0.03, s * (0.08 + 0.3 * t ** 1.7)); // prettier-ignore
      const d = 0.62 + 0.3 * rnd(i + 5);
      H.add(p, [c * 0.4, 0.7, 0.6], [c * 0.5, 0.8, 0.5], fine ? 0.009 : 0.02, [0.5 * d, 0.42 * d, 0.42 * d], [1.12, 1.08, 1.02], 1); // prettier-ignore
    }
    const m = H.mesh({ add() {} }, null);
    return m.geometry;
  });
const swaying = (tint: string) =>
  once(`plumes${tint}`, () => {
    const m = fleece(tint, 0.55).clone(),
      t = attribute('skin', 'vec4').w,
      by = positionLocal.x.sub(HE.x),
      near = exp(by.mul(by).add(positionLocal.y.sub(HE.y).mul(positionLocal.y.sub(HE.y))).mul(-0.9)).mul(positionLocal.z.abs().mul(-0.45).exp()); // prettier-ignore
    m.positionNode = positionLocal.add(
      vec3(
        sin(BEAT.mul(0.23).add(positionLocal.x.mul(0.7)).add(positionLocal.z))
          .mul(0.07)
          .add(BLOWS.mul(0.35))
          .add(near.mul(by.sign()).mul(0.5))
          .mul(t.mul(t)),
        near.mul(-0.25).mul(t),
        0,
      ),
    );
    return m;
  });

/** Lumps of wool so near that they are only colour. */
const lumps = (dark, rim, kind) => ({
  dark,
  rim,
  shapes:
    kind === 'hanging'
      ? [
          { ndcX: -0.9, ndcY: -1.12, size: 0.6, scale: [1.5, 0.55, 0.45], seed: 11, lag: 1 },
          { ndcX: -1.02, ndcY: 0.98, size: 0.6, scale: [0.62, 1.05, 0.45], seed: 19, lag: 1.1 },
          { ndcX: 0.98, ndcY: 1.1, size: 0.62, scale: [1.2, 0.62, 0.45], seed: 37, lag: 0.85 },
        ]
      : [
          { ndcX: -0.92, ndcY: -1.13, size: 0.62, scale: [1.6, 0.55, 0.45], seed: 14, lag: 1 },
          { ndcX: 1.0, ndcY: -1.1, size: 0.5, scale: [1.3, 0.6, 0.45], seed: 31, lag: 1.15 },
        ],
});

export async function scene(o: Around, land) {
  const { root, w, stage, level, lo, hi, ground: high, free, rest } = o,
    hour = HOURS[level.id],
    way = ground(o),
    d = dice(level.id.length * 5 + level.id.charCodeAt(1)),
    far = once(`far${level.id}`, () => combed({ size: 2.1, long: 1.5, deep: 1.2, mist: hour.mist, power: 0.3 })),
    paint = dyed(hour.far ?? hour.wool),
    tips: Tips = [],
    air = await sky(hour.air);
  root.add(air);
  const [dark, rim, kind] = hour.near;
  if (kind !== 'none') root.add(foreground(kind === 'berries' ? nearPlants(dark, rim) : lumps(dark, rim, kind)));
  // ---- the hills
  const mane = { Hairs, cover: fleece('#ffffff', 0.45) };
  known(level.id, hour.rows, way);
  for (const r of hour.rows) await row(o, r, way, paint, far, mane);
  // ---- hair over every edge
  const [thick, long] = hour.hair ?? [1, 1];
  await hangings(o, { paint: land.paint, dish: land.dish.paint, press: land.press, thick, long, tips });
  // ---- the way out
  if (level.out) {
    const g = gate({ u: level.out.u, y: level.out.y, size: 5, whole: true, press: land.press, paint: land.paint, rim: 0.55, rimPaint: land.dish.paint }); // prettier-ignore
    put(root, g.body, land.cover);
    put(root, g.ring, land.cover);
    await rest();
  }
  // ---- its name, where the level begins: he runs past the letters
  const mine = levelOf(level.id);
  let written = [0, 0];
  if (mine.places[0] === level.id) {
    const rows = mine.name.split(' ').reverse().map((r) => nameIn(r, 1.15)), // prettier-ignore
      wide = Math.max(...rows.map((r) => r.wide)),
      u = (level.start ?? level.from).u + 1.2;
    written = [u - wide / 2 - 0.6, u + wide / 2 + 0.6];
    rows.forEach((r, i) => r.geometry.translate(u, high(u) - 0.05 + i * 1.18, -1.5));
    put(root, join(rows.map((r) => r.geometry)), hide({ layer: 'felt', tint: '#a83f4a', size: 2.4, rough: 0.97, bump: 0.1 })); // prettier-ignore
    await rest();
  }
  const clear = (u, y) => y > -20 && free(u, y + 1.6) > 0.5 && !(u > written[0] && u < written[1]),
    busy = (u) => level.things.some((t) => t.w && Math.abs(t.u - u) < t.w / 2 + 0.5);
  // ---- round plants, in twos and threes with room between
  const [often, balls, stalk] = hour.berries ?? [0],
    plants = [],
    at = [];
  if (often)
    for (let u = lo + 3; u < hi - 1; u += (7 + 9 * d()) / often) {
      const n = 1 + Math.floor(3 * d() * d() * 1.4),
        front = d() < 0.2;
      for (let k = 0; k < n; k++) {
        const x = u + k * (0.9 + 0.5 * d()),
          y = high(x);
        if (!clear(x, y) || busy(x)) continue;
        at.push({ x, y: y - 0.05, z: front ? 0.95 : -1.8 - 1.1 * d(), h: front ? 0.4 + 0.2 * d() : k ? 0.7 + 0.5 * d() : 1.2 + 1.3 * d(), seed: Math.floor(d() * 900), ball: 0.8 + 0.3 * d(), lean: 0.3 * (d() - 0.5) }); // prettier-ignore
      }
    }
  for (let i = 0; i < at.length; i += 7) {
    const some = sprouts(at.slice(i, i + 7), 'berry', { ball: balls, stalk, detail: 18 });
    for (const m of some.root.children) {
      m.geometry.computeBoundingSphere();
      m.geometry.boundingSphere.radius += 1; // they bend
      m.frustumCulled = true;
    }
    root.add(some.root);
    plants.push({ ...some, u: at[i].x, u1: at[Math.min(i + 6, at.length - 1)].x });
    await rest();
  }
  // ---- plumes: bunches of long hair, a big one and small ones round it
  const [grown, tint, tall] = hour.plumes ?? [0];
  if (grown) {
    const spots = [];
    for (let u = lo + 1; u < hi - 1; u += (3 + 8 * d()) / grown) {
      const n = 2 + Math.floor(4 * d()),
        front = d() < 0.25;
      for (let k = 0; k < n; k++) {
        const x = u + (k ? (d() - 0.5) * 2.4 : 0),
          y = high(x);
        if (!clear(x, y) || (front && busy(x)) || Math.abs(high(x + 0.3) - high(x - 0.3)) > 0.3) continue;
        const h = tall * (front ? 0.32 + 0.15 * d() : k ? 0.45 + 0.35 * d() : 0.85 + 0.4 * d());
        spots.push([x, y - 0.03, front ? 1.02 : -1.15 - 1.7 * d(), h, k + spots.length]);
      }
    }
    for (let c = Math.floor(lo / 20); c <= hi / 20; c++) {
      const some = spots.filter((s) => Math.floor(s[0] / 20) === c);
      if (!some.length) continue;
      const m = many(root, plume(c % 3), swaying(tint), some.length, { still: true, shade: false });
      m.begin();
      for (const [x, y, z, h, k] of some) m.add(x, y, z, k % 2 ? h : -h, h, h);
      m.end();
    }
  }
  await rest();
  // his prints are pressed into wool here, not into clay
  (stage.earth ??= {})[level.id] = new Color(hour.wool.top).multiplyScalar(0.9).toArray();
  // ---- small ones that fly
  const fly = drifters(
    Array.from({ length: Math.round((hi - lo) / 17) }, (_, i) => {
      const u = lo + 5 + i * 17 + 9 * d();
      return { x: u, y: Math.max(0, way(u)) + 3.6 + 2.6 * d(), z: -2.5 - 6 * d(), s: 0.8 + 0.4 * d() };
    }),
    'seed',
    hour.fly ?? ['#e3cbb0', '#f4ece0'],
  );
  root.add(fly.root);
  const own = await SIGHTS[level.id]({ ...o, hour, way, paint, far, tips, crest: (i, x) => crestOf(hour.rows[i], way)(x) }); // prettier-ignore
  return (w: World, f: Frame) => {
    const c = stage.camera.position,
      h = w.hero;
    air.position.set(c.x, c.y, c.z - 190);
    BEAT.value = f.beat;
    HE.value.set(h.u, h.y, 0);
    BLOWS.value += (Math.max(-1, Math.min(1, (w.flags.windx ?? 0) / 8)) - BLOWS.value) * 0.1;
    for (const p of plants) if (p.u < c.x + 20 && p.u1 > c.x - 20) p.update(w, f);
    fly.update(w, f);
    own?.(w, f);
  };
}
