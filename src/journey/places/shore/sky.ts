/** The painted night, the moon behind its veil, far hills with a cold rim, mist lying between everything. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { join, boulder } from '../../sculpt';
import { look } from '../../materials/matter';
import { softFractal, softNoise } from '../../materials/noise';
import { slowPicture } from '../../materials/slow-picture';
import { picture } from '../../materials/textures';
import { NOW, hump, rgb } from './kit';
import { MOON } from './water';
const {
  attribute,
  clamp,
  dot,
  exp,
  float,
  fract,
  length,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  screenCoordinate,
  screenUV,
  sin,
  smoothstep,
  texture,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
export const NIGHT = '#1b263b';
/** The stretch of the night that can be seen: its left edge, its top, how wide and high, in units. */
const SHEET = { x: -120, top: 60, w: 256, h: 68 };
/** The clouds go by at less than a pixel a second: so often are they painted anew. */
const SKY_OFTEN = 2;
export async function sky(renderer) {
  const root = new Group(),
    P = positionWorld,
    pic = await picture('sky-shore'),
    g = new PlaneGeometry(420, 150, 1, 1);
  g.translate(4.7, 60, -152);
  // all of it is slow and far out of focus: painted into a small picture now and then, and only looked up on the screen
  const there = screenUV.mul(vec2(SHEET.w, -SHEET.h)).add(vec2(SHEET.x, SHEET.top)),
    v = clamp(there.y.add(8).div(92), 0.004, 0.996),
    t = texture(pic, vec2(there.x.div(250).add(0.42).add(NOW.t.mul(0.00035)), v)).rgb,
    lum = dot(t, vec3(0.25, 0.5, 0.25)),
    high = clamp(there.y.div(62), 0, 1),
    base = mix(rgb('#1d2940'), rgb('#080e1c'), smoothstep(0, 0.95, high)),
    veil = lum
      .sub(mix(float(0.04), float(0.004), smoothstep(0.05, 0.7, high)))
      .max(0)
      .toVar();
  const q = vec2(there.x.sub(MOON[0]), there.y.sub(MOON[1])),
    d = length(q).div(6),
    sea = hump('moss', q.div(17).add(0.31))
      .mul(0.5)
      .add(hump('skin', q.div(30).add(0.7)).mul(0.5)),
    disc = smoothstep(0.95, 1.02, d).oneMinus(),
    halo = exp(d.mul(d).mul(-0.32))
      .mul(0.03)
      .add(exp(d.mul(-0.62)).mul(0.035)); // pale and dim: he is what shines here
  const cl = softFractal(vec3(there.x.div(19).add(NOW.t.mul(0.004)), there.y.div(6.5), 3.1), 5, 2.1, 0.55).toVar(),
    near = exp(vec2(q.x.div(34), q.y.div(17)).length().pow(2).negate()),
    cloud = smoothstep(0.02, 0.38, cl).mul(near).toVar(); // ragged ones that the moon lights from behind
  const night = base.add(vec3(0.6, 0.86, 1.35).mul(veil.mul(1.35))).add(
    rgb('#8fa6d2').mul(
      disc
        .mul(smoothstep(-1.1, 1.3, q.y.div(6)).oneMinus().mul(0.75).add(0.3))
        .mul(smoothstep(0.3, 0.62, sea).mul(0.2).add(0.04))
        .mul(float(1).sub(veil.mul(6)).max(0.4))
        .mul(cloud.mul(0.35).oneMinus())
        .add(halo)
        .add(cloud.mul(exp(d.mul(-0.4)).mul(0.11).add(0.055))),
    ),
  );
  const film = slowPicture(renderer, vec4(night, 1), 1024, 272, SKY_OFTEN),
    m = new MeshBasicNodeMaterial(),
    grain = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5))
      .sub(0.5)
      .mul(0.0022);
  m.fog = false;
  m.depthWrite = false;
  m.colorNode = texture(film.texture, P.xy.sub(vec2(SHEET.x, SHEET.top)).div(vec2(SHEET.w, -SHEET.h))).rgb.add(grain);
  const s = new Mesh(g, m);
  s.renderOrder = 50; // after everything solid: only what nothing else has covered is painted
  s.frustumCulled = false;
  root.add(s);
  // far hills: round backs out of the water, cold light along the top
  const H = [
    [17.7, -4.2, -48, 7.6, 8, 5, 2],
    [3, -2.2, -60, 13, 2.9, 5, 3],
    [58, -7, -78, 30, 16, 8, 4],
    [-30, -5, -66, 20, 10, 6, 5],
    [34, -4, -56, 9, 5.6, 5, 6],
    [-14, -4, -90, 26, 9, 5, 7],
  ].map(([x, y, z, a, b, c, k]) => [boulder([a, b, c], { seed: k, rough: 0.07, scale: 0.9, detail: 56 }), [x, y, z]]);
  const hm = new MeshBasicNodeMaterial();
  hm.fog = false;
  const V = normalize(positionView.negate()),
    rim = pow(clamp(dot(normalView, V), 0, 1).oneMinus(), 1.7).mul(smoothstep(0.25, 0.95, normalWorld.y)),
    deep = smoothstep(40, 110, positionView.z.negate()),
    low = smoothstep(-1, 5.5, P.y).oneMinus();
  hm.colorNode = mix(rgb('#182134'), rgb('#1d283d'), deep.mul(0.7).add(low.mul(0.5)).min(1)).add(
    rgb('#7d9bd0')
      .mul(rim)
      .mul(mix(float(1.15), float(0.32), deep))
      .mul(hump('skin', P.xy.div(23)).mul(0.9).add(0.4)),
  );
  root.add(new Mesh(join(H), hm));
  // mist: long soft sheets, back to front
  const C = [],
    U = [],
    I = [],
    sheets = [
      [-82, 6, 90, 0.7],
      [-54, 3.8, 70, 0.6],
      [-36, 3.4, 55, 0.6],
      [-18.2, 3.6, 34, 1.9],
      [-16.5, 2.4, 32, 1.1],
      [-13, 1.1, 30, 0.3],
      [-5.5, 0.6, 22, 0.16],
    ];
  sheets.forEach(([z, h, w, k]) => {
    const nx = 24,
      ny = 6,
      o = C.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        C.push(4.7 + (i / nx - 0.5) * 2 * w, -1.1 + (j / ny) * h * 1.6, z);
        U.push(j / ny, k);
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = o + j * (nx + 1) + i,
          b = a + nx + 1;
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
  });
  const mg = new BufferGeometry();
  mg.setAttribute('position', new BufferAttribute(new Float32Array(C), 3));
  mg.setAttribute('fade', new BufferAttribute(new Float32Array(U), 2));
  mg.setIndex(I);
  const mm = new MeshBasicNodeMaterial();
  mm.fog = false;
  mm.transparent = true;
  mm.depthWrite = false;
  const f = attribute('fade', 'vec2'),
    n = varying(
      softNoise(vec3(positionLocal.x.mul(0.11).add(NOW.t.mul(0.05)), positionLocal.y.mul(0.35), positionLocal.z))
        .mul(0.5)
        .add(0.55),
    ),
    up = varying(f.x);
  mm.colorNode = rgb('#28344b');
  mm.opacityNode = smoothstep(0.1, 1, up)
    .oneMinus()
    .mul(smoothstep(0, 0.1, up).mul(0.6).add(0.4))
    .mul(n)
    .mul(varying(f.y))
    .clamp(0, 1);
  const mist = new Mesh(mg, mm);
  mist.renderOrder = 2;
  mist.frustumCulled = false;
  root.add(mist);
  film.keep(0);
  return { root, keep: film.keep };
}
