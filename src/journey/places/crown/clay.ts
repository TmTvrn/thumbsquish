/** What the top of the sleeper is made of: its own cracked stone, dark banded slate for the frame and the hanging stone, and warm amber. */
// @ts-nocheck
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { contact } from '../../materials/contact';
import { facing, rgb } from '../../materials/living';
import { matter } from '../../materials/matter';
import { lampLight, stony } from '../climb/clay';
import { STONE } from './level';
import { softNoise } from '../../materials/noise';
const { exp, float, mix, normalWorld, positionWorld, pow, smoothstep, uniform, vec3 } = TSL as any;

/** How hot the cracks are round the place where the stone comes down: 0 cold, 1 after the last blow. */
export const EMBER = uniform(0);
/** The sleeper's own old stone (climb/clay.ts), with the pale teal crust of high places down its sides. Where the stone has struck, light shows in the cracks. */
export function old(o: Record<string, any> = {}) {
  const n = softNoise(positionWorld.mul(2.3).add(7.1)),
    grown = smoothstep(0.14, 0.44, softNoise(positionWorld.mul(0.62)).mul(0.8).add(n.mul(0.42)))
      .mul(smoothstep(0.4, 0.86, normalWorld.y).oneMinus())
      .mul(0.7 * (o.lichen ?? 1)),
    away = positionWorld
      .sub(vec3(STONE.u, 0, 0))
      .mul(vec3(1, 1, 1.5))
      .length();
  return stony({
    tint: '#9aa2ae',
    tile: 17,
    crack: 0.6,
    coat: (c) => mix(c, mix(rgb('#3f6f6b'), rgb('#74a89d'), n.mul(0.5).add(0.5).clamp(0, 1)), grown),
    ...o,
    ...(o.ember ? { ember: smoothstep(0.3, EMBER.mul(5.2).add(0.6), away).oneMinus().mul(EMBER).mul(3.2) } : {}),
  });
}

/** Dark charcoal-slate banded clay for the rig frame, pulley wheels, and hanging cratered stone. */
export function slate(o: Record<string, any> = {}) {
  const m = matter({
    layer: 'shorestone',
    tint: '#5e6876',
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
    m.colorNode = mix(m.colorNode, rgb('#539088'), k);
  }
  const rim = pow(facing().oneMinus(), 2.3).mul(smoothstep(-0.25, 0.85, normalWorld.y).mul(0.72).add(0.28));
  m.colorNode = m.colorNode.mul(contact());
  m.emissiveNode = m.colorNode.mul(lampLight()).mul(1.6).add(rgb('#8ea9d8').mul(rim).mul(0.28));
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

/** Warm glowing amber accent for the dish rim and filled cup pips so the boss fight reads at a glance. */
export function amberAccent(power = 0.85) {
  const m = new MeshPhysicalNodeMaterial(),
    f = facing();
  m.colorNode = rgb('#b8681f');
  m.roughness = 0.25;
  m.clearcoat = 0.85;
  m.clearcoatRoughness = 0.14;
  m.emissiveNode = mix(rgb('#ff8224'), rgb('#ffd084'), pow(f, 2.2)).mul(pow(f, 1.3).mul(0.85).add(0.22)).mul(power);
  return m;
}
