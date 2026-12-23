/**
 * src/world/life/skin.ts: the materials of living things. Like matter.ts, but the picture is stuck to the shape BEFORE it bends, so nothing swims when a thing sways.
 *   hide(...)    a painted clay stuck to its shape      ray(...)  how close our look passes by a point: the light inside clear things is made of this
 */
// @ts-nocheck
import { Color, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LAYERS, MEAN, type Layer } from '../tex';
import { relief, tri } from '../matter';
const {
  attribute,
  cameraPosition,
  clamp,
  cross,
  dot,
  exp,
  float,
  mix,
  normalGeometry,
  normalView,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  vec3,
} = TSL as any;
export const rgb = (c) => {
  const k = new Color(c);
  return vec3(k.r, k.g, k.b);
};
export interface Hide {
  layer: Layer;
  tint: string;
  size?: number;
  bump?: number;
  rough?: number;
  coat?: number;
  contrast?: number;
  /** a number per vertex, 0 dark .. 1 light: worked-in shadow */ shade?: boolean;
  /** another place to look the picture up at */ p?: any;
  /** last word on the colour: (colour, height) => colour */ then?: (c, h) => any;
}
export function hide(o: Hide) {
  const m = o.coat ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial(),
    size = o.size ?? 2,
    mean = MEAN[o.layer].map((v) => Math.max(0.004, v ** 2.2)),
    t = tri((o.p ?? positionGeometry).div(size), normalGeometry, float(LAYERS.indexOf(o.layer))).toVar(),
    r = t.rgb.add(0.03).div(vec3(...mean.map((v) => v + 0.03)));
  let c = mix(vec3(1), mix(vec3(dot(r, vec3(0.333))), r, 0.65), o.contrast ?? 1).mul(rgb(o.tint));
  if (o.shade) c = c.mul(attribute('shade', 'float'));
  if (o.then) c = o.then(c, t.a);
  m.metalness = 0;
  m.colorNode = c;
  m.roughnessNode = clamp(float(o.rough ?? 0.8).add(t.a.sub(0.5).mul(0.3)), 0.08, 1);
  m.normalNode = relief(t.a.mul((o.bump ?? 1) * size * 0.012), normalView);
  if (o.coat) {
    m.clearcoat = o.coat;
    m.clearcoatRoughness = 0.3;
  }
  return m;
}
/** The way we look, and how far that line passes from a point (all in world units). */
export const sight = () => normalize(positionWorld.sub(cameraPosition));
export const ray = (c, d = sight()) => cross(c.sub(cameraPosition), d).length();
export const bell = (d, r) => exp(d.div(r).pow(2).negate());
export const facing = () => clamp(dot(normalView, normalize(TSL.positionView.negate())), 0, 1);
export const upward = () => clamp(TSL.normalWorld.y, -1, 1);
