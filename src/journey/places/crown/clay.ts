/** What the top of the sleeper is made of: pale moon-chalk limestone with seafoam-teal lichen on its cliff faces and creases, dark banded slate for the rig and stone, pale braided hemp, and warm amber accents. */
// @ts-nocheck
import { MeshPhysicalNodeMaterial, Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { contact } from '../../materials/contact';
import { facing, rgb } from '../../materials/living';
import { matter } from '../../materials/matter';
import { softNoise } from '../../materials/noise';
const { exp, float, mix, normalWorld, positionWorld, pow, smoothstep, uniform } = TSL as any;

/** Warm amber accents (cap, dish, exit mouth) that throw soft light onto the moon-chalk without extra real lights. */
export const CROWN_LAMPS = Array.from({ length: 3 }, () => new Vector4(0, -99, 0, 0));
const lamps = CROWN_LAMPS.map((v) => uniform(v));

export const lampLight = () => {
  let sum = float(0);
  for (const l of lamps) {
    const to = l.xyz.sub(positionWorld),
      d = to.length();
    sum = sum.add(
      exp(d.mul(-0.55))
        .mul(
          normalWorld
            .dot(to.div(d.max(0.01)))
            .mul(0.55)
            .add(0.5)
            .clamp(0, 1),
        )
        .mul(l.w),
    );
  }
  return rgb('#ff9e4a').mul(sum);
};

/** Moon-chalk limestone clay: clean pale walkable tops, crusty seafoam-teal lichen along cliff walls and creases. */
export function chalk(o: Record<string, any> = {}) {
  const m = matter({
    layer: 'shorestone',
    tint: '#d6d3cb',
    size: 2.5,
    by: 'local',
    bump: 1.55,
    rough: 0.84,
    cavity: 0.8,
    contrast: 1.05,
    vertexColors: true,
    ...o,
  });
  const lichenAmt = o.lichen ?? 1;
  if (lichenAmt > 0) {
    // patchy seafoam-teal lichen on vertical/sloped faces; clean pale moon-chalk on walkable tops
    const n1 = softNoise(positionWorld.mul(0.72)),
      n2 = softNoise(positionWorld.mul(2.3).add(7.1)),
      patch = smoothstep(0.18, 0.56, n1.mul(0.72).add(n2.mul(0.38))),
      side = smoothstep(0.84, 0.42, normalWorld.y),
      k = patch.mul(side).mul(0.78 * lichenAmt),
      teal = mix(rgb('#467972'), rgb('#6ea59a'), n2.mul(0.5).add(0.5).clamp(0, 1));
    m.colorNode = mix(m.colorNode, teal, k);
  }
  // clean bright moon-chalk rim along walkable tops
  const top = smoothstep(0.7, 0.94, normalWorld.y);
  m.colorNode = mix(m.colorNode, m.colorNode.mul(rgb('#ebe9e2')), top.mul(0.32)).mul(contact());
  m.emissiveNode = m.colorNode.mul(lampLight()).mul(2.0);
  return m;
}

/** Dark charcoal-slate banded clay for the rig frame, pulley wheels, and hanging cratered stone. */
export function slate(o: Record<string, any> = {}) {
  const m = matter({
    layer: 'shorestone',
    tint: '#4d5560',
    size: 1.8,
    by: 'local',
    bump: 1.65,
    rough: 0.78,
    cavity: 0.88,
    contrast: 1.18,
    vertexColors: true,
    ...o,
  });
  const lichenAmt = o.lichen ?? 0.45;
  if (lichenAmt > 0) {
    const n = softNoise(positionWorld.mul(1.6).add(3.3)),
      k = smoothstep(0.34, 0.68, n).mul(lichenAmt);
    m.colorNode = mix(m.colorNode, rgb('#4d837d'), k);
  }
  m.colorNode = m.colorNode.mul(contact());
  m.emissiveNode = m.colorNode.mul(lampLight()).mul(1.6);
  return m;
}

/** Deep indigo-slate clay for distant ridges and soft sculpted night clouds. */
export const farClay = (tint = '#233052') =>
  matter({
    layer: 'shorestone',
    tint,
    size: 8,
    by: 'local',
    bump: 0.6,
    rough: 0.95,
    cavity: 0.3,
    contrast: 0.7,
  });

/** Pale braided hemp rope. `below`: clips the vertical rope cleanly at the pulley wheel center. */
export const ropeMat = (below?: number) => {
  const m = matter({
    layer: 'rope',
    by: 'uv',
    size: 0.55,
    tint: '#cdc0a4',
    bump: 0.95,
    rough: 0.78,
    cavity: 0.8,
    contrast: 1.15,
  });
  if (below !== undefined) {
    m.maskNode = positionWorld.y.lessThan(below);
    m.maskShadowNode = positionWorld.y.lessThan(below);
  }
  return m;
};

/** Warm glowing amber accent for the dish rim and filled cup pips so the boss fight reads at a glance. */
export function amberAccent(power = 0.85) {
  const m = new MeshPhysicalNodeMaterial(),
    f = facing();
  m.colorNode = rgb('#b8681f');
  m.roughness = 0.25;
  m.clearcoat = 0.85;
  m.clearcoatRoughness = 0.14;
  m.emissiveNode = mix(rgb('#ff8224'), rgb('#ffd084'), pow(f, 2.2))
    .mul(pow(f, 1.3).mul(0.85).add(0.22))
    .mul(power);
  return m;
}
