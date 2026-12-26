/** What one sees in Burr Hollow and nowhere else: a roof of long hair, light that falls through its cracks in slanting shafts, dust that hangs in them; and in the dark between the hills a few round eyes that shut when he looks. */
// @ts-nocheck
import { AdditiveBlending, DoubleSide, IcosahedronGeometry, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { eye } from '../../felt/eye';
import { Hairs } from '../../felt/hang';
import type { Sight } from '../../felt/scene';
import { blend, fleece, many, once, put, rnd } from '../../felt/wool';
import { combed } from '../../felt/combed';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { join, strand } from '../../sculpt';
import { bumps } from '../../worlds/field';
import { colours } from '../../worlds/shapes';
const { positionWorld, sin, smoothstep, uv, uniform, vec3 } = TSL as any;

const [PLUM, ROSE] = colours('#6a3442', '#a0605e'),
  BEAT = uniform(0),
  /** how a shaft leans */ LEAN = 0.42;
const light = () =>
  once('shaft', () => {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide }),
      q = uv(),
      edge = smoothstep(0, 0.45, q.x).mul(smoothstep(1, 0.55, q.x)),
      // streaks in it, that come and go
      in1 = softNoise(vec3(q.x.mul(7), positionWorld.x.mul(0.2), BEAT.mul(0.012))).mul(0.5).add(0.62), // prettier-ignore
      down = smoothstep(0, 0.5, q.y).mul(smoothstep(1, 0.8, q.y));
    m.blending = AdditiveBlending;
    m.fog = false;
    m.colorNode = rgb('#ffc7a0').mul(edge.mul(in1).mul(down).mul(0.5));
    return m;
  });
export async function sight({ root, lo, hi, way, crest, rest }: Sight) {
  // ---- the roof: layer behind layer, its edge going up and down
  const cover = fleece('#ffffff', 0.55),
    // it keeps its height over the highest ground round there
    roof = (x) => {
      let y = -9;
      for (let d = -12; d <= 12; d += 2) y = Math.max(y, way(x + d) - 0.02 * d * d);
      return y;
    };
  for (let x0 = lo - 8; x0 < hi + 8; x0 += 15) {
    const H = new Hairs(),
      n = 15 * 62;
    for (let i = 0; i < n; i++) {
      const k = i + Math.round(x0) * 7,
        x = x0 + ((i + rnd(k)) / n) * 15,
        layer = i % 3,
        z = -4.6 - 2.2 * layer - 1.2 * rnd(k + 1),
        s = x * 0.42 + layer * 0.37 + 0.8 * bumps(x * 0.5, layer, 6) + bumps(x * 0.2, layer, 3),
        in1 = Math.abs(s - Math.floor(s) - 0.5) * 2,
        // it hangs in tassels, long ones and short ones
        tip =
          7.4 + 0.45 * layer + roof(x) + 2.2 * bumps(x * 0.13, layer * 5, 8) + 0.8 * in1 ** 2 + 1.1 * rnd(k + 2) ** 2,
        long = 7 + 1.5 * rnd(k + 3),
        to = -(s - Math.floor(s) - 0.5) * 1.1,
        p = [];
      // (each lock has its own wave, its hairs go with it, not quite)
      const wave = Math.floor(s) * 2.7 + 0.5 * rnd(k + 6);
      for (const t of [0, 0.42, 0.58, 0.72, 0.85, 1])
        p.push(x + to * t * t + 0.16 * Math.sin(t * 13 + wave) * t, tip + long * (1 - t), z + 0.25 * Math.sin(t * 3));
      const c = layer === 2 ? ROSE : PLUM,
        d = 0.7 + 0.6 * rnd(k + 4);
      H.add(p, [0, 0.2, 1], [0, -0.3, 1], 0.02 + 0.034 * rnd(k + 5), c.map((v) => v * 0.75), c.map((v) => v * d * 1.5)); // prettier-ignore
    }
    H.mesh(root, cover);
    await rest();
  }
  // ---- and here and there a thick hank of it has reached the ground: twisted as it grew, wide where it ends
  const hanks = [];
  for (let u = lo - 4, i = 0; u < hi + 8; u += 9 + 8 * rnd(i + 60), i++) {
    const z = -13 - 9 * rnd(i + 40),
      y0 = way(u) - 6,
      y1 = Math.max(way(u) + 14, roof(u) + 8) + 12, // (up there the hair hides where it comes from)
      // narrow at its waist, wide where it stands and where it comes from
      girth = (t) => {
        const h = t * (y1 - y0);
        return 0.62 + 1.1 * Math.max(0, 1 - h / 9) ** 2 + 0.05 * Math.max(0, h - 11);
      },
      r = 0.55 + 0.5 * rnd(i + 50),
      sway = 1.6 * (rnd(i + 70) - 0.5);
    for (let q = 0; q < 3; q++)
      hanks.push(
        blend(
          strand(
            Array.from({ length: 48 }, (_, k) => {
              const t = k / 47,
                a = 0.48 * t * (y1 - y0) + q * 2.094 + i,
                wide = r * girth(t);
              return [u + sway * Math.sin(t * 4 + i) + Math.cos(a) * wide, y0 + (y1 - y0) * t, z + Math.sin(a) * wide];
            }),
            (t) => r * (0.1 + girth(t)),
            { sides: 9, step: 0.7, bark: 0.25, seed: i + q },
          ),
          q === 1 ? '#8a4f50' : '#5a2c3a',
          q === 1 ? '#c98d7c' : '#8a4650',
          (x, y, zz) => Math.min(1, Math.max(0, 0.5 + (zz - z) / (r * 3))),
          (x, y) => Math.min(0.85, 0.2 - z * 0.012 + 0.45 * Math.max(0, (y0 + 7 - y) / 7)),
        ),
      );
  }
  const far = once('hanks', () => combed({ size: 1.3, mist: '#a0665f', power: 0.6 }));
  for (let i = 0; i < hanks.length; i += 6) put(root, join(hanks.slice(i, i + 6)), far, false);
  await rest();
  // ---- the light
  const shafts = [];
  for (let u = lo + 4, i = 0; u < hi; u += 7 + 8 * rnd(i), i++) {
    const wide = 1.2 + 2.4 * rnd(i + 20),
      m = put(root, new PlaneGeometry(1, 1), light(), false);
    m.receiveShadow = false;
    m.scale.set(wide, 15, 1);
    m.rotation.z = LEAN;
    m.position.set(u, way(u) + 4.6, -2.6 - 3 * rnd(i + 7));
    m.renderOrder = 60;
    shafts.push([m.position.x, m.position.y, m.position.z, wide]);
  }
  const dust = once('dust', () => {
      const m = new MeshBasicNodeMaterial();
      m.colorNode = rgb('#ffd9b8').mul(sin(BEAT.mul(0.3).add(positionWorld.x.mul(5))).mul(0.4).add(0.9)); // prettier-ignore
      return m;
    }),
    motes = many(root, new IcosahedronGeometry(1, 0), dust, 150, { shade: false });
  // ---- somebody is looking
  const eyes = Array.from({ length: 9 }, (_, i) => {
    const x = lo + 9 + i * 13.5 + 4 * rnd(i),
      r = 0.2 + 0.14 * rnd(i + 2),
      its = eye(root, r, { ring: '#b07a34', white: '#d8bfae', lid: '#5e3048', hem: '#8f5468', cover: once('eyelid', () => combed({ local: true, size: 0.4 })) }); // prettier-ignore
    its.g.position.set(x, crest(0, x) + 0.15, -9.4);
    return { its, x, y: its.g.position.y, up: 1, shy: 0, i };
  });
  let beat = -1;
  return (w: World, f: Frame) => {
    if (f.beat === beat) return;
    beat = f.beat;
    BEAT.value = f.beat;
    const h = w.hero;
    motes.begin();
    for (const [j, [x, y, z, wide]] of shafts.entries()) {
      if (Math.abs(x - h.u) > 20) continue;
      for (let i = 0; i < 26; i++) {
        const k = j * 31 + i,
          q = ((rnd(k) + w.t * (0.008 + 0.012 * rnd(k + 1))) % 1) - 0.5,
          a = (rnd(k + 2) - 0.5) * wide * 0.8 + 0.25 * Math.sin(w.t * 0.3 + k),
          r = (0.012 + 0.022 * rnd(k + 3) ** 2) * Math.min(1, (0.5 - Math.abs(q)) * 8);
        motes.add(x + a + q * 13 * Math.sin(LEAN), y - q * 13 * Math.cos(LEAN), z + 0.3 + 0.5 * Math.sin(k), r);
      }
    }
    motes.end();
    for (const e of eyes) {
      const d = h.u - e.x;
      e.its.g.visible = Math.abs(d) < 22;
      if (!e.its.g.visible) continue;
      const sees = Math.sign(-d) === h.face && Math.abs(d) < 7 && Math.abs(h.vx) < 0.4;
      e.shy = sees ? 14 + e.i * 3 : Math.max(0, e.shy - 1);
      const blink = (f.beat + e.i * 17) % 61 < 2;
      e.up += ((e.shy ? 0 : 1) - e.up) * (e.shy ? 0.7 : 0.2);
      e.its.g.position.y = e.y - 0.5 * (1 - e.up);
      e.its.set(Math.max(-0.9, Math.min(0.9, d / 8)), -0.2, e.shy || blink ? 1 : 0.28 + 0.1 * (e.i % 3), 0.42);
    }
  };
}
