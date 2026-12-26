/** The clays only the salt country has: mother-of-pearl that changes colour as he goes by, the white glaze of the perfect things (which mirrors him), and the ice of the crystals. */
// @ts-nocheck
import { MeshPhysicalNodeMaterial, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { skin } from '../worlds/skin';
const { attribute, clamp, cross, dot, float, floor, fract, mix, normalView, normalWorld, positionGeometry, positionView, positionWorld, cameraPosition, normalize, pow, reflect, sin, smoothstep, uniform, varying, vec3, } = TSL as any; // prettier-ignore

/** Which drawing it is: glints jump with it. */
export const BEAT = uniform(0);
/** Where he is, for whatever is smooth enough to mirror him. Far off: nobody there. */
export const HIM = uniform(new Vector3(0, -99, 0));

const facing = () => clamp(dot(normalView, normalize(positionView.negate())), 0, 1);
/** The colours that lie in mother-of-pearl: rose, cream, sea. They run as one looks along it. */
export const nacre = (p, much) => {
  const t = facing()
      .mul(2.3)
      .add(softNoise(p.mul(0.55)).mul(1.1))
      .add(softNoise(p.mul(vec3(1.7, 6, 1.7))).mul(0.28))
      .add(positionView.x.mul(0.05))
      .toVar(),
    a = sin(t.mul(6.28)).mul(0.5).add(0.5),
    b = sin(t.mul(6.28).add(2.2)).mul(0.5).add(0.5);
  return mix(vec3(1), mix(mix(rgb('#ffd9b0'), rgb('#f2938f'), a), rgb('#7fd0c8'), b.mul(0.75)).mul(1.35), much);
};
/** Mother-of-pearl for sculpted pieces (attribute `skin`). thin: light comes through it. */
export function pearl({ thin = 0, much = 0.75, local = true } = {}) {
  const m = skin(
    { layer: 'pearl', size: 1.8, rough: 0.16, bump: 0.14, own: 0.3, contrast: 0.35 },
    { layer: 'salt', size: 1, rough: 0.75, bump: 0.8 },
    {
      local,
      coat: 1,
      then: (c, h, w) => c.mul(mix(nacre(local ? positionGeometry : positionWorld, much), vec3(1), w)),
    },
  );
  m.clearcoatRoughness = 0.12;
  if (thin) {
    const f = facing();
    m.emissiveNode = mix(rgb('#ff9a72'), rgb('#ffd9b8'), pow(f, 1.5))
      .mul(thin)
      .mul(float(1.15).sub(f.mul(0.5)));
  }
  return m;
}
/** What a mirror-smooth thing shows of him: a green ball with violet eyes, small and bent, where the look bounces off to him. */
export function mirrored(power = 1) {
  const d = reflect(normalize(positionWorld.sub(cameraPosition)), normalWorld),
    ball = (at, r) => {
      const to = at.sub(positionWorld);
      return smoothstep(r, r * 0.55, cross(to, d).length()).mul(smoothstep(0, 0.5, dot(to, d)));
    },
    near = smoothstep(7, 2, HIM.sub(positionWorld).length());
  return rgb('#6f9a10')
    .mul(ball(HIM.add(vec3(0, 0.5, 0)), 0.75))
    .add(rgb('#5a2a86').mul(ball(HIM.add(vec3(0.1, 1.35, 0)), 0.3)))
    .mul(near)
    .mul(power);
}
/** The white glaze: smooth, deep, cold in the shade, with a breath of pearl where one looks along it, and veins as fine as hair. */
export function porcelain({
  veins = 0.5,
  mirror = 0.5,
  lit = 0.16,
  /** worked-in shadow is in the attribute `skin` */ shade = false,
} = {}) {
  const m = new MeshPhysicalNodeMaterial({ roughness: 0.13, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }),
    f = facing().toVar(),
    p = positionGeometry,
    n = softNoise(p.mul(vec3(0.9, 0.55, 0.9)).add(softNoise(p.mul(2.3)).mul(0.35))),
    vein = smoothstep(0.035, 0, n.abs())
      .mul(softNoise(p.mul(1.3).add(9)).mul(0.5).add(0.5))
      .mul(veins),
    rim = pow(float(1).sub(f), 2.2);
  m.colorNode = mix(rgb('#f5f0e8'), rgb('#b7a894'), vein);
  if (shade)
    m.colorNode = m.colorNode.mul(
      mix(rgb('#6f8f98'), vec3(1), smoothstep(0.25, 0.95, varying(attribute('skin', 'vec4')).x)),
    );
  let e = mix(rgb('#9fc3cc'), rgb('#f0b8a8'), smoothstep(-0.5, 0.9, normalWorld.y.add(softNoise(p.mul(0.7)).mul(0.6))))
    .mul(rim.mul(1.5).add(0.35))
    .mul(lit);
  if (mirror) e = e.add(mirrored(mirror));
  m.emissiveNode = e;
  return m;
}
/** Ice of salt: dark and blue where it comes out of the ground, white at its points (attribute `tip`, 0..1), and here and there, for one drawing, a facet flashes. */
export function ice({ flash = 2.4 } = {}) {
  const m = new MeshPhysicalNodeMaterial({ roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 }),
    t = varying(attribute('tip', 'float')),
    f = facing(),
    q = floor(positionWorld.mul(vec3(7, 5, 7))).add(floor(normalWorld.mul(3)).mul(7)),
    luck = fract(sin(dot(q, vec3(12.99, 78.23, 37.7)).add(floor(BEAT.div(3)).mul(0.731))).mul(43758.5));
  m.flatShading = true;
  m.colorNode = mix(rgb('#2f7788'), rgb('#f4fbfb'), smoothstep(0.05, 0.75, t));
  m.emissiveNode = mix(rgb('#1f6f86'), rgb('#cfeef2'), smoothstep(0.1, 1, t))
    .mul(pow(float(1).sub(f), 1.6).mul(0.5).add(0.13))
    .add(
      vec3(1, 0.97, 0.9)
        .mul(smoothstep(0.972, 0.99, luck))
        .mul(t)
        .mul(flash),
    );
  return m;
}
