/** Dust: soft clouds that burst from under a foot, and crumbs that fly with them. Everything changes on the beat only. */
// @ts-nocheck
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';
import { attribute, float, length, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { clamp } from '../../../core/math';
import type { World } from '../../../core/world';
import { softNoise } from '../../materials/noise';
import { stone, tone } from '../canyon/shapes';
import { rgb } from '../../materials/living';
import * as level from './level';
const PUFFS = 12,
  BITS = 10,
  TRAIL = 3,
  /** dust that never settles, behind him, drifting with the wind */ HAZE = 16;
export function dust(root, crumbs) {
  const n = level.FEET.length * PUFFS + HAZE,
    a = new InstancedBufferAttribute(new Float32Array(n * 2), 2),
    g = new PlaneGeometry(2, 2),
    m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  a.setUsage(DynamicDrawUsage);
  g.setAttribute('how', a);
  const how = attribute('how', 'vec2'),
    q = uv().sub(0.5).mul(2),
    rag = softNoise(vec3(q.mul(2.1), how.y))
      .mul(0.42)
      .add(softNoise(vec3(q.mul(5), how.y.add(4))).mul(0.2));
  m.opacityNode = smoothstep(0.15, 1, length(q).add(rag)).oneMinus().mul(how.x);
  // the side to the sun is the bright one
  m.colorNode = mix(rgb('#a04a34'), rgb('#f59a72'), q.y.sub(q.x).mul(0.42).add(0.5).add(rag).clamp(0, 1)).mul(
    float(0.95),
  );
  const sg = new PlaneGeometry(2, 2);
  sg.rotateX(-Math.PI / 2 + 0.16);
  const sa = new InstancedBufferAttribute(new Float32Array(level.FEET.length * 2), 2),
    sm = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  sa.setUsage(DynamicDrawUsage);
  sg.setAttribute('how', sa);
  const show = attribute('how', 'vec2'),
    sq = uv().sub(0.5).mul(2),
    srag = softNoise(vec3(sq.mul(2.4), show.y)).mul(0.18);
  sm.opacityNode = smoothstep(1, 0.12, length(sq).add(srag)).mul(show.x);
  sm.colorNode = rgb('#1a0806');
  const shadows = new InstancedMesh(sg, sm, level.FEET.length),
    clouds = new InstancedMesh(g, m, n),
    bits = new InstancedMesh(
      tone(stone(1, 3, 6), () => 1),
      crumbs,
      level.FEET.length * BITS,
    ),
    at = new Matrix4();
  for (const q of [shadows, clouds, bits]) {
    q.frustumCulled = false;
    root.add(q);
  }
  shadows.renderOrder = 8;
  clouds.renderOrder = 15;
  const rnd = (k, s) => (((k * s) % 1) + 1) % 1;
  return (w: World) => {
    level.FEET.forEach((F, i) => {
      const p = level.step(w, i),
        t = p - level.DOWN,
        y0 = F.y ?? 0,
        sole = level.soleY(w, i);
      // soft dark warning patch on the ground under each foot, growing and darkening before impact
      const warn = clamp((p - level.WARN) / (level.FALL - level.WARN), 0, 1),
        drop = clamp((p - level.FALL) / (level.DOWN - level.FALL), 0, 1),
        near = clamp(1 - sole / (level.HIGH + level.GATHER), 0, 1),
        grow = p < level.DOWN ? 0.3 + 0.5 * warn + 0.2 * drop : Math.max(0.25, near),
        sr = F.half * (0.68 + 0.62 * grow),
        so = p < level.DOWN ? 0.28 + 0.48 * warn + 0.14 * drop : 0.24 + 0.62 * near;
      at.makeScale(sr, 1, F.half * (0.85 + 0.55 * grow));
      at.setPosition(F.u, y0 + 0.16, 0.15);
      shadows.setMatrixAt(i, at);
      sa.setXY(i, so, i * 2.3);
      for (let k = 0; k < PUFFS; k++) {
        const j = i * PUFFS + k,
          side = k % 2 ? 1 : -1,
          v = rnd(k, 0.37);
        let r = 0,
          x = 0,
          y = 0,
          o = 0;
        if (k < PUFFS - TRAIL) {
          // out from under it, all round
          const s = clamp(t / (1.1 + 0.5 * v), 0, 1),
            go = 1 - (1 - s) ** 3;
          if (t > 0 && s < 1) {
            r = 0.4 + (0.8 + 0.7 * v) * go;
            x = side * (F.half * 0.95 + (0.5 + 1.5 * v) * go);
            y = 0.1 + r * 0.45 + 0.5 * rnd(k, 0.61) * go;
            o = 0.85 * (1 - s) ** 1.3;
          }
        } else {
          // and what trickles off the sole as it goes up
          const s = clamp((p - 2.6 - 0.12 * (k - PUFFS)) / 1.5, 0, 1);
          if (s > 0 && s < 1) {
            r = 0.4 + 0.8 * s;
            x = (rnd(k, 0.73) - 0.5) * F.half * 1.7;
            y = Math.max(0.4, sole * 0.75 - 1.6 * s);
            o = 0.6 * Math.sin(Math.PI * s);
          }
        }
        // never a veil over him: in front of him it thins out
        const front = k % 3 === 0;
        if (front && Math.abs(F.u + x - w.hero.u) < r + 1.1) o *= 0.12;
        at.makeScale(r * 1.25, r, 1);
        at.setPosition(F.u + x, y0 + y, front ? 1.5 : -0.9 - 0.1 * k);
        clouds.setMatrixAt(j, at);
        a.setXY(j, o, k * 3.1 + i);
      }
      for (let k = 0; k < BITS; k++) {
        const side = k % 2 ? 1 : -1,
          v = rnd(k, 0.37),
          s = clamp(t / (0.55 + 0.25 * v), 0, 1),
          r = t > 0 && s < 1 ? 0.035 + 0.075 * rnd(k, 0.61) ** 2 : 0;
        at.makeRotationZ(k + s * 7).scale({ x: r, y: r, z: r });
        at.setPosition(
          F.u + side * (F.half * 1.02 + 1.5 * v * s),
          y0 + 0.05 + 4 * (0.4 + 0.9 * rnd(k, 0.23)) * s * (1 - s),
          0.4 + 1.1 * rnd(k, 0.53),
        );
        bits.setMatrixAt(i * BITS + k, at);
      }
    });
    for (let k = 0; k < HAZE; k++) {
      const v = rnd(k, 0.37),
        q = rnd(k * 0.618 + w.t * (0.006 + 0.004 * v), 1),
        r = 2.2 + 2.6 * v;
      at.makeScale(r * 2, r * 0.62, 1);
      at.setPosition(-16 + 70 * q, 0.7 + r * 0.25, -4.5 - 9 * rnd(k, 0.61));
      clouds.setMatrixAt(level.FEET.length * PUFFS + k, at);
      a.setXY(level.FEET.length * PUFFS + k, 0.3 * Math.min(1, 8 * q, 8 * (1 - q)), k * 3.1);
    }
    shadows.instanceMatrix.needsUpdate =
      sa.needsUpdate =
      clouds.instanceMatrix.needsUpdate =
      bits.instanceMatrix.needsUpdate =
      a.needsUpdate =
        true;
  };
}
