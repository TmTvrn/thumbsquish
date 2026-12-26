/**
 * Combed wool, as the land is made of it: hairs that hang down its sides and lie along its tops, light in their ends, dark between them.
 *   combed({...})     the material. It is told its colours by the attribute `skin` (worlds/field.ts); for far hills `skin.w` is how deep they stand in the mist
 *   dyed(wool)        how a country of these colours is painted: broad swathes over the hills, pale on what one can stand on
 */
// @ts-nocheck
import { MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { tri } from '../materials/three-sides';
import { softNoise } from '../materials/noise';
import { reliefSpan, slotOf } from '../materials/textures';
import { bumps, step } from '../worlds/field';
import { colours, lay, over } from '../worlds/shapes';
import type { Paint } from '../worlds/world';
const { attribute, clamp, dot, float, mix, normalGeometry, normalView, normalWorldGeometry, positionGeometry, positionView, positionWorld, pow, smoothstep, varying, vec3 } = TSL as any; // prettier-ignore

export function combed(
  o: {
    /** moves with the thing instead of lying in the world */ local?: boolean;
    /** how thick its hairs are (1), how long (1), how deep between them (1) */ size?: number;
    long?: number;
    deep?: number;
    /** light in its edges */ fuzz?: string;
    power?: number;
    /** the mist its foot stands in: far hills only */ mist?: string;
    /** light that comes through it from behind, by how high: (position) => 0..1 */ lit?: (p) => any;
  } = {},
) {
  const m = new MeshStandardNodeMaterial({ metalness: 0, roughness: 1 }),
    p = o.local ? positionGeometry : positionWorld,
    n = o.local ? normalGeometry : normalWorldGeometry,
    s = varying(attribute('skin', 'vec4')),
    size = o.size ?? 1,
    // it is not ruled with a comb: the hairs wander, and lie across each other a little
    w = softNoise(p.mul(0.45 / size)).toVar(),
    long = 0.62 / (o.long ?? 1),
    // the locks of the picture hang down its sides, and lie toward us on its top
    q = vec3(p.x.add(w.mul(0.5 * size)).add(p.y.mul(0.05)), p.y.mul(long), p.z.mul(-0.7).add(w.mul(0.3 * size))),
    at = float(slotOf('felt')),
    [low, span] = reliefSpan('felt'),
    A = tri(q.div(5.2 * size), n, at).a.toVar(),
    B = tri(q.add(vec3(w.mul(0.4), 0.7, 0.3)).div(3.1 * size), n, at).a.toVar(),
    a = A.sub(low).div(span),
    b = B.sub(low).div(span),
    h = clamp(a.mul(0.6).add(b.mul(0.4)), 0, 1.1).toVar(),
    f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1);
  let c = s.rgb.mul(mix(float(1 - 0.44 * (o.deep ?? 1)), float(1.2), smoothstep(0, 0.95, h)));
  // where one looks along it the ends of the hairs are full of light
  let e = rgb(o.fuzz ?? '#ffe6cf')
    .mul(s.rgb.add(0.12))
    .mul(pow(float(1).sub(f), 2.6))
    .mul(o.power ?? 0.55)
    // (a side seen from its edge has its hairs: a light all along it would look like cut card)
    .mul(float(1).sub(pow(n.x.abs(), 3).mul(0.8)));
  if (o.mist) {
    const k = clamp(s.w, 0, 1);
    e = mix(e, rgb(o.mist), k);
    c = c.mul(float(1).sub(k));
  }
  if (o.lit) e = e.add(o.lit(p).mul(s.rgb).mul(h.mul(0.7).add(0.5)));
  m.colorNode = c;
  m.emissiveNode = e;
  // (no relief worked out from the picture: hairs are as fine as the screen's own points, and it would only glitter)
  return m;
}

/** The colours of a country's wool: one main dye and its shadow, one pale and its shadow, what one stands on, and now and then a third. */
export interface Wool {
  main: string;
  deep: string;
  pale: string;
  dusk: string;
  top: string;
  third: string;
  /** how much of it is pale: -1 .. 1 */ much?: number;
  /** how broad the swathes are (1) */ wide?: number;
  /** how much there is of the third: -1 .. 1 */ thirds?: number;
}
/** Locks of wool: they hang down the sides, each a soft round fold. 0 between two, 1 on the back of one. (It must change slower than one goes, above all toward us: or the land folds over itself and is lit from within.) */
export const lock = (x, y, z) => {
  const s = lockAt(x, y, z),
    a = Math.abs((((s % 1) + 1) % 1) - 0.5) * 2;
  return 0.5 + 0.5 * Math.cos(a * Math.PI);
};
export const lockAt = (x, y, z) =>
  x * 0.85 + z * 0.3 + 1.4 * bumps(x * 0.22, y * 0.16, z * 0.18) + 0.15 * bumps(x, y * 0.4, z * 0.6);
/** Swathes that lie over the hills like a blanket: they come over the edge and run down, bending. */
export const band = (x, y, z) => {
  const s = x * 0.1 + y * (0.1 + 0.08 * bumps(x * 0.06, 3, 1)) - z * 0.1 + 0.8 * bumps(x * 0.1, y * 0.13, z * 0.15);
  return Math.sin(s * 6.28);
};
export function dyed(q: Wool): Paint {
  const [MAIN, DEEP, PALE, DUSK, TOP, THIRD] = colours(q.main, q.deep, q.pale, q.dusk, q.top, q.third),
    much = q.much ?? 0,
    wide = q.wide ?? 1;
  return (x, y, z, nx, ny, nz, o) => {
    const top = step(0.35, 0.8, ny + 0.2 * bumps(x * 1.3, y, z * 1.3)),
      b = band(x / wide, y / wide, z / wide) + much + 0.5 * bumps(x * 2.2, y * 0.35, z * 2.2),
      l = lock(x, y, z),
      pale = step(-0.05, 0.5, b),
      third = step(
        0.35,
        0.6,
        (q.thirds ?? 0) + bumps(x * 0.17 + 40, y * 0.12, z * 0.2) + 0.25 * bumps(x * 2.6, y * 0.4, z),
      );
    lay(o, MAIN, PALE, pale);
    over(o, THIRD, 0.92 * third * step(-0.35, 0.2, b));
    over(o, DEEP, 0.6 * (1 - step(0.05, 0.65, l)) * (1 - pale));
    over(o, DUSK, 0.6 * (1 - step(0.05, 0.65, l)) * pale);
    over(o, TOP, 0.94 * top);
    o.mix = 0;
  };
}
