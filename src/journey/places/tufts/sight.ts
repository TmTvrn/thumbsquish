/** What one sees in Tuft Hills and nowhere else: early sun on a drop of dew at the end of every hair, one of the enormous ones going to its breakfast in a striped coat, and the mountain with the three stalks. */
// @ts-nocheck
import { IcosahedronGeometry, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { stalks } from '../../felt/hills';
import type { Sight } from '../../felt/scene';
import { many, once, put, rnd } from '../../felt/wool';
import { bigOne } from '../../life';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
const { clamp, dot, float, mix, normalView, normalize, positionGeometry, positionView, positionWorld, pow, sin, smoothstep, uniform, vec3 } = TSL as any; // prettier-ignore

const BEAT = uniform(0);
/** A drop: the light goes in above and comes out below; now and then one flashes. */
const dew = () =>
  once('dewdrop', () => {
    const m = new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
      f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1),
      below = smoothstep(-0.1, 1, dot(normalView, normalize(vec3(0.5, -0.7, 0.3)))),
      spark = smoothstep(0.86, 0.93, dot(normalView, normalize(vec3(-0.45, 0.5, 0.74)))),
      flash = pow(sin(BEAT.mul(0.11).add(positionWorld.x.mul(2.3)).add(positionWorld.y.mul(3.1))).mul(0.5).add(0.5), 14); // prettier-ignore
    m.colorNode = rgb('#7f96a8').mul(0.5);
    m.emissiveNode = mix(rgb('#ffe9d2'), rgb('#dbeaf2'), below)
      .mul(below.mul(0.6).add(pow(float(1).sub(f), 3).mul(0.4)))
      .add(vec3(1, 0.93, 0.8).mul(spark).mul(flash.mul(5).add(0.7)));
    return m;
  });
export async function sight({ root, lo, hi, tips, paint, far, rest }: Sight) {
  const at = [...tips].sort((a, b) => a[0] - b[0]),
    ball = new IcosahedronGeometry(1, 1);
  for (let i = 0; i < at.length; i += 90) {
    const some = at.slice(i, i + 90),
      m = many(root, ball, dew(), some.length, { still: true, shade: false });
    m.begin();
    some.forEach(([x, y, z], k) => {
      const r = 0.02 + 0.03 * rnd(k + i) ** 2;
      m.add(x, y - r * 0.6, z + 0.01, r, r * 1.25, r);
    });
    m.end();
  }
  await rest();
  const top = stalks(paint, (y) => 0.42 + 0.5 * Math.max(0, Math.min(1, (6 - y) / 9)));
  for (const [x, z, s] of [
    [30, -46, 1.05],
    [112, -44, 1.2],
  ]) {
    const m = put(root, top, far, false);
    m.position.set(x, 1.5, z);
    m.scale.setScalar(s);
  }
  await rest();
  // the enormous one, in wool of its own: broad stripes over its back
  const big = bigOne({ skin: 'clay', seed: 7, tints: ['#e6cdb0', '#e9d4ba', '#d8bfa8'] }),
    [body, , , , , , fur] = big.root.children[0].children,
    p = positionGeometry,
    stripe = smoothstep(-0.25, 0.25, sin(p.x.mul(0.95).add(p.y.mul(0.9)).add(softNoise(p.mul(0.5)).mul(1.6)).add(0.8)).add(softNoise(p.mul(vec3(2.4, 0.5, 2.4))).mul(0.45))); // prettier-ignore
  body.material.colorNode = body.material.colorNode.mul(mix(rgb('#ec8f98'), vec3(1, 1, 1), stripe));
  if (fur) fur.visible = false;
  big.root.scale.setScalar(1.02);
  big.root.position.set(lo + 11, -1.2, -31);
  big.walk = 0.35;
  root.add(big.root);
  return (w: World, f: Frame) => {
    BEAT.value = f.beat;
    big.update(w, f);
    // it goes his way, and never far from him
    const x = big.root.position.x;
    if (x < Math.min(hi, w.hero.u + 16)) big.root.position.x += big.speed * big.walk * 1.02 * f.dt;
  };
}
