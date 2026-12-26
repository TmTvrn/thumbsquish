/** One eye, as the creatures of the felt country have it: a wet ball with a coloured ring that opens and closes, one spark of light in it that stays where the light is, and a thick lid with a hem. */
// @ts-nocheck
import { Group, MeshPhysicalNodeMaterial, SphereGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { join, strand } from '../sculpt';
import { blend, once, put } from './wool';
const { atan, dot, float, mix, normalView, normalize, positionGeometry, smoothstep, uniform, vec3 } = TSL as any;

/** wide: how far its black has opened, as an angle (0.2 a pinprick, 0.6 all black). dizzy: 0..1, everything in it goes round. */
export function ball(ring = '#c98534', white = '#f0e4d0', wide = uniform(0.34), dizzy = uniform(0), turn = uniform(0)) {
  const m = new MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }),
    p = normalize(positionGeometry),
    a = p.z.clamp(-1, 1).acos().toVar(),
    round = atan(p.y, p.x).toVar(),
    fine = round.mul(23).sin().mul(0.5).add(round.mul(41).add(1).sin().mul(0.5)).toVar(),
    iris = mix(rgb(ring).mul(0.45), rgb(ring).mul(1.25), smoothstep(wide, wide.add(0.24), a).add(fine.mul(0.16))),
    // when all goes round: a spiral instead of a pupil
    coil = smoothstep(-0.15, 0.15, a.mul(17).add(round).sub(turn).sin()),
    calm = mix(
      rgb('#0c0708'),
      mix(
        mix(iris, rgb('#2c1512'), smoothstep(0.58, 0.68, a)),
        rgb(white).mul(mix(float(1), float(0.72), smoothstep(0.9, 1.5, a))),
        smoothstep(0.68, 0.74, a.add(fine.mul(0.012))),
      ),
      smoothstep(wide, wide.add(0.035), a),
    ),
    c = mix(calm, mix(rgb('#1a0d10'), rgb(white), coil), dizzy),
    spark = smoothstep(0.972, 0.982, dot(normalView, normalize(vec3(-0.34, 0.44, 0.83)))).add(
      smoothstep(0.991, 0.995, dot(normalView, normalize(vec3(0.3, -0.3, 0.9)))).mul(0.35),
    );
  m.colorNode = c;
  // (it has to be seen in the dusk too)
  m.emissiveNode = c.mul(0.22).add(vec3(1, 0.96, 0.88).mul(spark).mul(0.95));
  return { m, wide, dizzy, turn };
}
/** Half a lid, radius 1 for a ball of radius 1, its hem lying flat. It is turned round x: shut(0) is wide open, 1 is shut. */
export const lid = (color, hem, thick = 0.13) =>
  once(`lid${color}${hem}${thick}`, () => {
    const g = new SphereGeometry(1.13, 26, 11, 0, Math.PI * 2, 0, Math.PI * 0.5),
      ring = strand(
        Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2;
          return [Math.cos(a) * 1.11, 0, Math.sin(a) * 1.11];
        }),
        thick,
        { sides: 8, step: 0.1, closed: true, bark: 0.35 },
      );
    return join([blend(g, color), blend(ring, hem)]);
  });
export const shut = (k: number) => -0.95 + 1.62 * k;

/** The whole of it, radius r, looking along +z. */
export function eye(root, r: number, o: { ring?: string; white?: string; lid: string; hem: string; cover: any }) {
  const g = new Group(),
    b = ball(o.ring, o.white),
    apple = put(
      g,
      once('apple', () => new SphereGeometry(1, 36, 24)),
      b.m,
      false,
    ),
    skin = lid(o.lid, o.hem),
    upper = put(g, skin, o.cover);
  g.scale.setScalar(r);
  root.add(g);
  return {
    g,
    upper,
    /** x, y: where it looks, -1..1. lid: 0 wide open .. 1 shut. tilt: its lid hangs to one side. wide: its black. */
    set(x: number, y: number, shutBy: number, wide = 0.34, tilt = 0) {
      apple.rotation.set(-y * 0.72, x * 0.8, 0);
      upper.rotation.set(shut(shutBy), 0, 0);
      g.rotation.z = tilt;
      b.wide.value = wide;
    },
    spin(k: number, turn: number) {
      b.dizzy.value = k;
      b.turn.value = turn;
    },
  };
}
