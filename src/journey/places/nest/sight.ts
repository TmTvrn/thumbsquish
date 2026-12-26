/** What one sees in the Nest and nowhere else: a round cave, wound of wool from the outside in. Roll lies on roll, further and further back, and in the very middle it is warm and glows, slowly, like something that breathes. Before it hangs the one who made it. */
// @ts-nocheck
import { CircleGeometry, MeshBasicNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { combed } from '../../felt/combed';
import { Hairs } from '../../felt/hang';
import type { Sight } from '../../felt/scene';
import { blend, fleece, once, put, rnd } from '../../felt/wool';
import { rgb } from '../../materials/living';
import { join, strand } from '../../sculpt';
import { bumps } from '../../worlds/field';
import { C } from './boss';
const { attribute, exp, float, positionLocal, smoothstep, uniform, uv, vec2, varying } = TSL as any;

const GLOW = uniform(1),
  /** the middle of it all */ Y = 4.6,
  DYES = ['#b05c50', '#dcae84', '#8e4648', '#c98468', '#a8707a'];
export async function sight({ root, rest }: Sight) {
  // ---- the rolls: a snail's shell seen from within
  const warm = combed({ size: 1.1, long: 0.35, deep: 1.4, power: 0.7, lit: () => rgb('#ff9a4c').mul(varying(attribute('skin', 'vec4').w)).mul(GLOW) }); // prettier-ignore
  const arms = [0, 1, 2].map((q) => {
    const R = (t) => 13.4 * (1 - t) ** 0.9 + 3.1,
      z = (t) => -8.5 - 13 * t;
    return blend(
      strand(
        Array.from({ length: 260 }, (_, i) => {
          const t = i / 259,
            a = t * 6.283 * 2.35 + (q * 6.283) / 3,
            r = R(t) + 0.35 * bumps(t * 30, q, 2);
          return [C.u + Math.cos(a) * r * 1.16, Y + Math.sin(a) * r * 0.94, z(t) + 0.4 * bumps(t * 26, q, 7)];
        }),
        (t) => 1.55 * (1 - t) + 0.5 + 0.12 * bumps(t * 60, q, 3),
        { sides: 13, step: 0.66, bark: 0.2, seed: q + 3 },
      ),
      '#5c2a30',
      DYES[q],
      // dark between two rolls, light on the back of each
      (x, y, zz) => {
        const r = Math.hypot((x - C.u) / 1.16, (y - Y) / 0.94);
        return Math.min(1, Math.max(0, 0.55 + 0.5 * (zz + 8.5 + 13 * Math.max(0, 1 - ((r - 2.3) / 13.4) ** 1.11)) + 0.1 * bumps(x, y, zz))); // prettier-ignore
      },
      // the nearer the middle, the more it is lit from there
      (x, y) => Math.max(0, 1 - Math.hypot((x - C.u) / 1.16, (y - Y) / 0.94) / 13) ** 1.5 * 2.6,
    );
  });
  put(root, join(arms), warm, false);
  await rest();
  // ---- and the way in: long rolls that all run toward the light, and bend as they near it
  const lanes = [0, 1, 2, 3, 4, 5].map((q) => {
    const from = C.u - 52,
      to = C.u - 11;
    return blend(
      strand(
        Array.from({ length: 130 }, (_, i) => {
          const t = i / 129,
            k = t ** 3;
          return [from + (to - from) * t, -1.5 + 3.5 * q + 1.6 * Math.sin(t * 5 + q * 0.8) + (Y - 2 - 1.6 * q) * 0.35 * k + 0.5 * bumps(t * 9, q, 4), -12.5 - 1.4 * (q % 2) - 5 * k + 0.7 * bumps(t * 11, q, 8)]; // prettier-ignore
        }),
        (t) => 1.75 + 0.4 * bumps(t * 8, q, 3) + 0.12 * bumps(t * 40, q, 5),
        { sides: 14, step: 0.7, bark: 0.2, seed: q + 11 },
      ),
      '#4a2028',
      DYES[(q * 2) % 5],
      (x, y, z) => Math.min(1, Math.max(0, 0.5 + 0.42 * (z + 12.4 + 1.4 * (q % 2)) + 0.12 * bumps(x, y, z))),
      (x) => 0.1 + 0.9 * Math.max(0, 1 - (C.u - 9 - x) / 34) ** 1.6,
    );
  });
  put(root, join(lanes), warm, false);
  await rest();
  const glow = new MeshBasicNodeMaterial(),
    r = uv().sub(vec2(0.5, 0.5)).length().mul(2);
  glow.fog = false;
  glow.colorNode = rgb('#ffb35c').mul(exp(r.mul(r).mul(-1.6)).mul(1.15)).add(rgb('#a8431c')).mul(GLOW.mul(0.45).add(0.55)); // prettier-ignore
  const core = put(root, new CircleGeometry(5.4, 40), glow, false);
  core.position.set(C.u, Y, -22.6);
  // ---- hairs that stand into the light from the rolls
  const H = new Hairs();
  for (let i = 0; i < 700; i++) {
    const t = rnd(i) ** 0.8,
      a = 6.283 * rnd(i + 1),
      R = 13.4 * (1 - t) ** 0.9 + 1.2,
      l = 0.5 + 0.7 * rnd(i + 2),
      p = [];
    for (const k of [0, 0.5, 1]) {
      const b = a + 0.12 * k * (rnd(i + 3) - 0.5);
      p.push(C.u + Math.cos(b) * (R - l * k) * 1.16, Y + Math.sin(b) * (R - l * k) * 0.94, -8 - 13 * t + 0.5 * k);
    }
    H.add(p, [0, 0.3, 1], [0, 0, 1], 0.018 + 0.014 * t, [0.5, 0.2, 0.16], [1, 0.62 + 0.2 * t, 0.36], 1);
  }
  H.mesh(root, fleece('#ffffff', 0.7));
  let beat = -1;
  return (w: World, f: Frame) => {
    if (f.beat === beat) return;
    beat = f.beat;
    const s = Math.sin(w.t * 0.8);
    GLOW.value = 0.9 + 0.16 * s + 0.05 * Math.sin(f.beat * 1.9) * Math.sin(f.beat * 0.31);
  };
}
