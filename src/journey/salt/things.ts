/** Things of the salt country that several places have, or that are too long for their own: towers the wind has cut, old red domes far off, the pearl, shells that look, and the dish that wants a weight. */
// @ts-nocheck
import { Group, Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { dyed } from '../friends/clay';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { boulder, join, strand } from '../sculpt';
import { bumps, heaps, melt, net, skinned, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import { skin } from '../worlds/skin';
import { mirrored, pearl } from './clays';
const { attribute, clamp, dot, float, mix, normalView, normalize, positionGeometry, positionView, pow, sin } =
  TSL as any;

const [WHITE, CREAM, PEACH, SHADE, RED, OLDRED, ROSE, SEA, HOLE] = colours('#f6ece2', '#ecd9c8', '#cf9c86', '#8a7f80', '#97402c', '#65281f', '#e8a596', '#9fcbc4', '#4a1c18'); // prettier-ignore
const lay3 = (g, m, shade = true) => {
  const q = new Mesh(g, m);
  q.castShadow = q.receiveShadow = shade;
  return q;
};
let OLD = null,
  CUT = null;
const oldClay = () => (OLD ??= skin({ layer: 'brick', size: 6, rough: 0.85, bump: 1.4 }, { layer: 'salt', size: 4, rough: 0.8, bump: 1 })); // prettier-ignore
const cutClay = () => (CUT ??= skin({ layer: 'salt', size: 5, rough: 0.9, bump: 0.6, own: 0.1, contrast: 0.4 }, { layer: 'salt', size: 8, rough: 0.9 })); // prettier-ignore

/** Stacks of salt far off, thin where the wind goes round them, each with a hat of what was harder. */
export async function towers(root, at: number[][], rest) {
  for (const [i, [x0, y0, z0, r, h]] of at.entries()) {
    const f = (x, y, z) => {
        const t = Math.min(1, Math.max(0, (y - y0) / h)),
          lean = 0.12 * h * t * t,
          waist = 1 - 0.52 * step(0.08, 0.55, t) + 0.34 * step(0.68, 0.86, t),
          ring = 0.09 * Math.sin(y * 2.3 + (x - x0) * 0.7 + i) + 0.16 * bumps(x * 0.5, y * 0.8, z * 0.5 + i),
          d = Math.hypot(x - x0 - lean, (z - z0) * 1.15) - r * (waist + ring * 0.8),
          e = y - (y0 + h + 0.4 * bumps(x * 0.4, 1, i));
        return (Math.hypot(Math.max(d + 0.6, 0), Math.max(e + 0.6, 0)) + Math.min(0, Math.max(d, e) + 0.6) - 0.6) * 0.7;
      },
      n = net(f, [x0 - r * 1.9, y0 - 1, z0 - r * 1.7], [x0 + r * 2.4, y0 + h + 1.4, z0 + r * 1.7], 0.42),
      g = skinned(
        n,
        f,
        (x, y, z, nx, ny, nz, o) => {
          lay(o, PEACH, CREAM, step(-0.5, 0.5, Math.sin(y * 2.3 + (x - x0) * 0.7 + i) + 0.6 * bumps(x, y, z)));
          over(o, SHADE, 0.3 * step(0.1, -0.7, ny));
          over(o, WHITE, 0.9 * step(0.3, 0.8, ny));
          o.mix = 0;
        },
        0.7,
      );
    root.add(lay3(g, cutClay(), false));
    await rest?.();
  }
}
/** The old red domes he goes through, seen from inside the salt: round, wound in ridges, frost lying on their shoulders, and a few holes that somebody looks out of, or not. */
export async function domes(root, at: number[][], rest) {
  for (const [i, [x0, y0, z0, r, h, deep]] of at.entries()) {
    const holes = [
        [-0.42, 0.52, 0.1],
        [-0.26, 0.68, 0.07],
        [0.35, 0.6, 0.085],
        [0.1, 0.34, 0.055],
      ].map(([a, b, s]) => [x0 + a * r, y0 + b * h, s * r]),
      wind = (x, y) =>
        (y - y0) * 0.27 + (x - x0) * 0.11 + 0.03 * (x - x0) ** 2 * 0.16 + 0.35 * bumps(x * 0.1, y * 0.1, i),
      f = (x, y, z) => {
        const X = (x - x0) / r,
          Y = (y - y0) / h,
          Z = (z - z0) / deep,
          k = Math.hypot(X, Y, Z),
          a = (((wind(x, y) % 1) + 1) % 1) * 2 - 1;
        let d =
          (k - 1) * Math.min(r, h, deep) * 0.9 -
          0.42 * (1 - a * a) ** 1 * 0.8 -
          0.4 * bumps(x * 0.18, y * 0.2, z * 0.2);
        for (const [a, b, s] of holes) {
          const q = Math.hypot(x - a, y - b) - s;
          d = -melt(-d, Math.max(q, z0 + deep * 0.45 - z), 0.6);
        }
        return d * 0.8;
      },
      n = net(f, [x0 - r - 1, Math.max(y0, -9), z0 - 1], [x0 + r + 1, y0 + h + 1.2, z0 + deep + 1.2], r > 16 ? 0.52 : 0.46), // prettier-ignore
      g = skinned(
        n,
        f,
        (x, y, z, nx, ny, nz, o) => {
          const a = (((wind(x, y) % 1) + 1) % 1) * 2 - 1;
          lay(
            o,
            OLDRED,
            RED,
            (0.35 + 0.65 * step(0.98, 0.5, Math.abs(a))) * (0.75 + 0.25 * heaps(x * 0.3, y * 0.3, z)),
          );
          let s = step(0.4, 0.95, ny * 0.9 + 0.35 * heaps(x * 0.35, y * 0.35, z * 0.35) - 0.15);
          s = Math.max(s, 0.45 * step(0.75, 0.98, Math.abs(a)) * step(-0.1, 0.5, ny + 0.4 * bumps(x * 0.4, y, z)));
          over(o, CREAM, s * 0.7);
          for (const [p, q, r2] of holes) over(o, HOLE, step(r2 * 1.02, r2 * 0.75, Math.hypot(x - p, y - q)));
          o.mix = s;
        },
        0.8,
      );
    root.add(lay3(g, oldClay(), false));
    await rest?.();
  }
}

/** The great pearl: not quite round, its skin in thin growths, all the colours lying deep in it; and him, upside down and small. */
export function bigPearl(r: number) {
  const g = boulder(r, { seed: 6, rough: 0.012, scale: 0.8, detail: 56 }),
    m = new MeshPhysicalNodeMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    f = clamp(dot(normalView, normalize(positionView.negate())), 0, 1),
    p = positionGeometry,
    n = softNoise(p.mul(1.6).add(softNoise(p.mul(3)).mul(0.4))),
    // growths, like the lines of a thumb; where they are one sees that it rolls
    line = sin(p.y.mul(9).add(p.x.mul(5)).add(n.mul(7))),
    t = f.mul(2.1).add(n.mul(0.9));
  m.colorNode = mix(rgb('#f7eadf'), mix(rgb('#f0a798'), rgb('#9fd2ca'), sin(t.mul(6.28)).mul(0.5).add(0.5)), pow(float(1).sub(f.mul(0.8)), 1.2).mul(1.1).add(0.15)).mul(line.mul(0.07).add(0.9)); // prettier-ignore
  m.emissiveNode = mix(rgb('#ffcfae'), rgb('#ffeede'), f).mul(pow(f, 2).mul(0.16).add(0.05)).add(mirrored(0.8));
  const ball = lay3(g, m);
  // three pits, as a pearl has, so that its turning is seen
  const pits = lay3(
    join([0.4, 2.2, 4.4].map((a, i) => dyed(boulder([0.13, 0.09, 0.04], { seed: i, detail: 12 }), '#b98f80', 0).rotateY(0.3).translate(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, r * 0.52))), // prettier-ignore
    PITS(),
    false,
  );
  ball.add(pits);
  return ball;
}
let pit = null;
const PITS = () => {
  if (pit) return pit;
  pit = new MeshPhysicalNodeMaterial({ roughness: 0.5 });
  pit.colorNode = attribute('color', 'vec3');
  return pit;
};

/** A shell that is shut, and opens a crack to look at whoever is as perfect as itself. Its eye is soft, and it is ashamed of that. */
let FAN = null;
export function peeper(seed: number) {
  if (!FAN) {
    // one half, its hinge behind at z = -0.55, its lip toward us
    const f = (x, y, z) => {
        const Z = z + 0.55,
          a = Math.atan2(x, Z + 0.35),
          k = Math.hypot(x * 0.92, Z) / (1.18 + 0.05 * Math.cos(a * 11)),
          rib = 0.05 * Math.cos(a * 11) * step(0.15, 0.7, k),
          dome = 0.42 * (1 - k * k) ** 1 * step(-0.05, 0.35, Z + 0.2) + rib,
          d = Math.max(y - Math.max(dome, -0.2), Math.max(dome, -0.2) - 0.11 - y);
        return Math.max(d * 0.6, (k - 1) * 0.7, -Z - 0.12) - 0.03;
      },
      n = net(f, [-1.4, -0.35, -0.9], [1.4, 0.6, 0.95], 0.062),
      g = skinned(n, f, (x, y, z, nx, ny, nz, o) => {
        const k = Math.hypot(x, z + 0.55);
        lay(o, CREAM, ROSE, step(-0.2, 0.9, Math.sin(k * 13 + bumps(x * 2, 1, z * 2))) * 0.7);
        over(o, SEA, 0.45 * step(0.4, 1, Math.sin(k * 6 + 2)));
        const crust = step(0.2, 0.75, ny + 0.6 * heaps(x * 2.4, y * 2, z * 2.4)) * step(1.15, 0.5, k);
        over(o, WHITE, 0.9 * crust);
        o.mix = crust;
      });
    const eyeClay = new MeshPhysicalNodeMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
    eyeClay.colorNode = attribute('color', 'vec3');
    const R = 0.27,
      ball = join([
        dyed(boulder(R, { rough: 0.02, detail: 24 }), '#f0e2cc', 0.15),
        dyed(
          boulder([R * 0.5, R * 0.52, R * 0.2], { rough: 0.02, detail: 14 }).translate(0, 0, R * 0.87),
          '#171110',
          0,
        ),
        dyed(boulder(R * 0.12, { rough: 0, detail: 8 }).translate(R * 0.18, R * 0.22, R * 1.04), '#fffaf2', 0),
      ]),
      flesh = dyed(boulder([0.62, 0.16, 0.42], { seed: 4, rough: 0.12, detail: 26 }), '#c07a6c', 0.3);
    FAN = { g, clay: pearl({ much: 0.6 }), ball, flesh, eyeClay };
  }
  const all = new Group(),
    top = new Group(),
    eye = lay3(FAN.ball, FAN.eyeClay, false),
    low = lay3(FAN.g, FAN.clay),
    up = lay3(FAN.g, FAN.clay);
  low.scale.set(1.02, -0.62, 1);
  low.position.y = 0.27;
  up.position.set(0, 0.02, 0.55);
  // its hinge is where it turns
  top.position.set(0, 0.3, -0.55);
  top.add(up);
  eye.position.set(0, 0.44, 0.22);
  const soft = lay3(FAN.flesh, FAN.eyeClay, false);
  soft.position.set(0, 0.28, 0.05);
  all.add(low, top, soft, eye);
  all.rotation.y = 0.35 * Math.sin(seed * 3.3);
  let now = 0,
    v = 0,
    x = 0;
  return {
    g: all,
    /** open: 0..1; dx, dy: where he is from here */ act(beat: number, open: number, dx: number, dy: number) {
      // it snaps: nothing, then all of it, a little too far
      const to = open > 0.25 ? 1 : 0;
      v = v * 0.4 + (to - now) * 0.5;
      now = Math.max(0, now + v);
      const blink = (beat + seed * 13) % 47 < 2 ? 0.45 : 1,
        // shut, it still breathes; and every so often it risks half a look
        peep = !to && (beat + seed * 29) % 97 < 8 ? 0.22 : 0;
      top.rotation.x = -Math.max(0.62 * now * blink, 0.62 * peep) - (to ? 0 : 0.015 * ((beat >> 3) % 2));
      eye.visible = soft.visible = now > 0.08 || peep > 0;
      eye.position.y = 0.36 + 0.13 * now;
      x += (Math.max(-1, Math.min(1, dx * 0.3)) - x) * 0.7;
      eye.rotation.set(-Math.max(-0.4, Math.min(0.5, dy * 0.2)), x - all.rotation.y, 0);
      // and it leans over to him, half off its place
      all.rotation.z = -0.1 * x * now;
    },
  };
}

/** The dish that wants a weight: a shallow bowl of shell let into the ground, and before it a string of beads on short stalks, one for each pinch. One more stands up for each that lies in it. */
export function scale(u: number, y: number, wide: number, need: number) {
  const g = new Group(),
    h = wide / 2,
    f = (x, yy, z) => {
      const r = Math.hypot(x / h, z / 0.95),
        rim = Math.hypot((r - 1) * 0.8, yy - 0.06) - 0.1 - 0.02 * bumps(x * 3, 1, z * 3),
        bowl = Math.abs(yy - 0.02 - 0.05 * r * r) - 0.03;
      return melt(rim, Math.max(bowl, (r - 1) * 0.8), 0.06);
    },
    dish = lay3(
      skinned(net(f, [-h - 0.3, -0.2, -1.2], [h + 0.3, 0.25, 1.2], 0.085), f, (x, yy, z, nx, ny, nz, o) => {
        const r = Math.hypot(x / h, z / 0.95);
        lay(o, CREAM, ROSE, 0.6 * step(-0.3, 0.9, Math.sin(r * 16)));
        over(o, SEA, 0.5 * step(0.2, 1, Math.sin(r * 9 + x * 2)));
        o.mix = step(0.93, 1.03, r) * 0.8;
        over(o, WHITE, o.mix * 0.6);
      }),
      pearl({ much: 0.9 }),
    ),
    stalk = join(
      [
        dyed(boulder(0.15, { rough: 0.05, detail: 18 }).translate(0, 0.3, 0), '#d98a63', 0.3),
        dyed(strand([[0, -0.25, 0], [0.02, 0.05, 0], [0, 0.2, 0]], (t) => 0.06 - 0.02 * t, { sides: 7, step: 0.06 }), '#8a5a4a'), // prettier-ignore
      ].map((q) => (q.index || q.setIndex(Array.from({ length: q.attributes.position.count }, (_, i) => i)), q)),
    ),
    beads = Array.from({ length: need }, (_, k) => {
      const m = lay3(stalk, PITS());
      m.scale.setScalar(0.82);
      m.position.set((k - (need - 1) / 2) * 0.42, 0, 1.15 + 0.05 * Math.sin(k * 3));
      g.add(m);
      return { m, now: 0, v: 0 };
    });
  dish.position.y = 0;
  g.add(dish);
  g.position.set(u, y, 0);
  return {
    g,
    act(beat: number, load: number) {
      beads.forEach((q, k) => {
        const to = k < load ? 1 : 0;
        q.v = q.v * 0.5 + (to - q.now) * 0.5;
        q.now += q.v;
        q.m.position.y = -0.32 + 0.3 * q.now;
        // the next one that is wanted looks up now and then
        if (k === load && beat % 26 < 3) q.m.position.y += 0.07;
        q.m.rotation.z = 0.12 * Math.sin(k * 2.1) + (to ? 0.05 * ((beat >> 2) % 2) : 0);
      });
    },
  };
}
