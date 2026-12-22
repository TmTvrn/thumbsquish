/**
 * src/view/clay.ts: what clay looks like. One detail texture for the whole game, and two materials.
 * Exports are shared (pot, cast, fx): keep their shape, improve what is inside.
 */
import { Color, DoubleSide, MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { abs, attribute, cameraViewMatrix, clamp, dot, float, mix as tmix, modelWorldMatrix, normalize, normalLocal, positionLocal, pow, texture, varying, vec3, vec4 } from 'three/tsl';
// @ts-ignore plain JS, shared with the character
import { makeDetail } from '../../../thumbsquish/src/detail.js';

let shared: Texture | null = null;
/** Pores, creases, prints and mottling, tiling. xy: slope, z: height, w: mottling (all 0..1, 0.5 = flat). */
export const detail = (): Texture => (shared ??= makeDetail(1024) as Texture);

/** The slope of the detail texture laid on from three sides, as an object-space vector, plus height and mottling. `size`: units per repeat. */
function pressed(size: number) {
  const map = detail(), p: any = positionLocal.div(size), n = normalize(normalLocal), w0 = pow(abs(n), vec3(8)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar();
  const tx: any = texture(map, p.zy).toVar(), ty: any = texture(map, p.xz.add(0.37)).toVar(), tz: any = texture(map, p.xy.add(0.71)).toVar();
  const all = (k: 'z' | 'w') => tx[k].mul(w.x).add(ty[k].mul(w.y)).add(tz[k].mul(w.z)).mul(2).sub(1).toVar(), sx = tx.xy.mul(2).sub(1), sy = ty.xy.mul(2).sub(1), sz = tz.xy.mul(2).sub(1);
  return { n, height: all('z'), mottle: all('w'), slope: vec3(0, sx.y, sx.x).mul(w.x).add(vec3(sy.x, 0, sy.y).mul(w.y)).add(vec3(sz.x, sz.y, 0).mul(w.z)) };
}
const dent = (n: any, g: any, k: any): any => normalize(cameraViewMatrix.transformDirection((modelWorldMatrix as any).transformDirection(normalize(n.sub(g.sub(n.mul(dot(g, n))).mul(k))))));

export interface ClayLook { color?: number; /** 0 chalky .. 1 glassy */ gloss?: number; /** how deep the prints and pores are */ bump?: number; /** units per repeat of the detail, in the object's own space */ size?: number; /** multiply by the geometry's `color` attribute */ vertexColors?: boolean }
/** Clay for anything that is not the pot: characters, props, lumps. */
export function clay(o: ClayLook = {}): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), c = new Color(o.color ?? 0xc8794a), { n, height, mottle, slope } = pressed(o.size ?? 1.6), gloss = o.gloss ?? 0.15; let alb: any = vec3(c.r, c.g, c.b);
  if (o.vertexColors) alb = alb.mul(attribute('color', 'vec3')); m.colorNode = vec4(alb.mul(mottle.mul(0.16).add(1)).mul(height.mul(0.3).add(1)), 1);
  m.roughnessNode = clamp(float(0.86 - 0.74 * gloss).add(mottle.mul(0.08)), 0.06, 1); m.metalnessNode = float(0); m.normalNode = dent(n, slope, float(o.bump ?? 0.35)); return m;
}

/** The pot itself. Needs vertex attributes `clay` (vec4: how wet, dry, fired, glazed) and `occ` (float: 1 open, 0 deep in a corner). */
export function potClay(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), c = varying(attribute('clay', 'vec4')), occ = varying(attribute('occ', 'float')), p: any = positionLocal.div(3.1), map = detail();
  const { n, height, mottle, slope } = pressed(3.1), blot = mottle.mul(0.25).add(texture(map, p.xy.mul(0.21)).w.add(texture(map, p.zy.mul(0.17)).w).sub(1).mul(0.9)).toVar(), wet = c.x, dry = c.y, fired = c.z, glazed = c.w;
  let alb: any = vec3(0.36, 0.135, 0.062); alb = tmix(alb, vec3(0.13, 0.042, 0.02), wet); alb = tmix(alb, vec3(0.62, 0.41, 0.27), dry); alb = tmix(alb, vec3(0.62, 0.2, 0.07), fired); alb = tmix(alb, vec3(0.09, 0.3, 0.28), glazed);
  m.colorNode = vec4(alb.mul(blot.mul(0.3).add(1)).mul(height.mul(0.35).add(1)).mul(pow(occ, 1.2)), 1); m.aoNode = occ; m.metalnessNode = float(0);
  m.roughnessNode = clamp(float(0.66).sub(wet.mul(0.4)).add(dry.mul(0.3)).sub(glazed.mul(0.55)).add(blot.mul(0.16)), 0.08, 1);
  m.normalNode = dent(n, slope, float(0.42).sub(wet.mul(0.2)).sub(glazed.mul(0.36))); m.side = DoubleSide; return m;
}
