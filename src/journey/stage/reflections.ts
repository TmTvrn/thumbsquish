/** What shiny things see in a place: a dome of its sky, and a few bright cards. Painted once. */
// @ts-nocheck
import {
  BackSide,
  Color,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Look } from '../places/place';
const { mix, normalize, positionLocal, smoothstep, vec3 } = TSL as any;

export function reflections(renderer: WebGPURenderer, { env }: Look): Texture {
  const s = new Scene(),
    m = new MeshBasicNodeMaterial();
  m.side = BackSide;
  m.fog = false;
  const y = normalize(positionLocal).y,
    [a, b, c] = [env.up, env.mid, env.down].map((q) => {
      const k = new Color(q);
      return vec3(k.r, k.g, k.b);
    });
  m.colorNode = mix(mix(b, a, smoothstep(0, 0.7, y)), c, smoothstep(0, 0.5, y.negate()));
  s.add(new Mesh(new SphereGeometry(50, 32, 20), m));
  for (const k of env.cards) {
    const q = new MeshBasicNodeMaterial();
    q.color.copy(new Color(k.color)).multiplyScalar(k.power);
    q.fog = false;
    const e = new Mesh(new PlaneGeometry(k.size[0] * 10, k.size[1] * 10), q);
    e.position
      .set(...k.dir)
      .normalize()
      .multiplyScalar(10);
    e.lookAt(0, 0, 0);
    s.add(e);
  }
  const g = new PMREMGenerator(renderer),
    t = g.fromScene(s, 0.01).texture;
  for (const o of s.children) (o.geometry.dispose(), o.material.dispose());
  return t;
}
