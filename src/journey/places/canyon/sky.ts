/**
 * The sky and the sun's rays. No light falls on them and no fog. The colours are L1's own, on a coarse grid; the clouds are soft heaps of puffs, laid where L1 has them, drifting very slowly.
 * Clouds and rays are painted into small pictures now and then (../slow-picture.ts).
 */
// @ts-nocheck
import { AdditiveBlending, BufferAttribute, Color, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { seen } from './trace';
import { softNoise } from '../../materials/noise';
import { slowPicture } from '../../materials/slow-picture';
const {
  attribute,
  cameraPosition,
  clamp,
  dot,
  exp,
  float,
  fract,
  mix,
  positionWorld,
  screenUV,
  sin,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;
/** Solid things are drawn in this order: him and the ground first, a sky after all of them. */
const LAST = 50;
const T = Math.tan((13.5 * Math.PI) / 180),
  X = [0, 0.05, 0.15, 0.3, 0.5, 0.75, 1],
  Y = [0, 1 / 12, 1 / 6, 1 / 4, 1 / 3, 0.42, 0.55, 1]; // where the grid's columns and rows are, in the picture
const GRID = [
  'e4bf9e bfa28c 6c7174 5a6f77 48656f 375d6c 2e5565',
  'bc9c86 a89388 7a7f80 677d83 53707b 446674 325d6c',
  '8e8a85 8c8983 88847f 6c8186 5b7680 4e707d 416673',
  '8a8783 8a8884 87857f 6b8187 637b84 547783 4c6e7a',
  '8a8886 8b8784 8a8684 71848a 72868b 667f88 5c7780',
  '928986 908884 8c8684 8c8b8a 80888a 7a8589 6f7f86',
  '8a7a78 887876 86767a 86787c 7d777c 76747c 6c7078',
  '6e5a5c 6e5a5c 6c585c 6a585e 68585e 625660 5c545e',
];
/** Where on the picture (0..1, y down) a point far away lands. up: how steeply the camera looks up in this place (rise over run). Fixed to the camera's direction, so it never slides. */
const where = (up = 0) => {
  const d = positionWorld.sub(cameraPosition);
  return vec2(
    d.x
      .div(d.z.negate())
      .div(T * (16 / 9))
      .mul(0.5)
      .add(0.5),
    float(0.5).sub(
      d.y
        .div(d.z.negate())
        .add(0.0184 - up)
        .div(T)
        .mul(0.5),
    ),
  );
};
/** The part of the picture that has clouds in it: from here, this much, across and down. */
const CLOUDS = { x: -0.1, y: 0, w: 1.2, h: 0.46 };
/** Clouds and rays move by a hundredth of a picture in a second: so many times a second they are painted anew. */
const CLOUDS_OFTEN = 2,
  RAYS_OFTEN = 6;
/** Another hour: its own grid of colours, the clouds in and out of the light, and the colour of the rays. */
export function sky(renderer, o = {}) {
  const grid = (o.grid ?? GRID).map((r) => r.split(' ').map((c) => seen('#' + c))),
    g = new PlaneGeometry(2, 2, 72, 48),
    n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    time = uniform(0),
    find = (A, v) => {
      let i = 0;
      while (i < A.length - 2 && v > A[i + 1]) i++;
      const t = Math.min(1, Math.max(0, (v - A[i]) / (A[i + 1] - A[i])));
      return [i, t * t * (3 - 2 * t) * 0.5 + t * 0.5];
    };
  for (let k = 0; k < n; k++) {
    const x = (g.attributes.uv.getX(k) - 0.5) * 1.5 + 0.5,
      y = (0.5 - g.attributes.uv.getY(k)) * 1.3 + 0.5,
      [i, a] = find(X, x),
      [j, b] = find(Y, y),
      q = new Color()
        .copy(grid[j][i])
        .lerp(grid[j][i + 1], a)
        .lerp(new Color().copy(grid[j + 1][i]).lerp(grid[j + 1][i + 1], a), b);
    c.set([q.r, q.g, q.b], k * 3);
  }
  for (let k = 0; k <= 72; k++) g.attributes.position.setY(k, 6.2); // held upright, the picture looks far up: the top row reaches about 62 degrees above the horizon
  if (o.up) for (let k = n - 73; k < n; k++) g.attributes.position.setY(k, -4);
  if (o.up)
    for (let k = 0; k < n; k++) if (k % 73 === 0 || k % 73 === 72) g.attributes.position.setX(k, k % 73 ? 4 : -4);
  g.setAttribute('color', new BufferAttribute(c, 3));
  const m = new MeshBasicNodeMaterial(),
    p = varying(where(o.up)),
    pink = seen(o.lit ?? '#b18a82'),
    dusk = seen(o.shade ?? '#6d7079');
  m.fog = false;
  m.depthWrite = false;
  // clouds: soft heaps, each a few round puffs [x, y, half width, half height] on a sheet 1280 x 720, their edges pulled about by noise
  let col = attribute('color', 'vec3');
  const q = screenUV.mul(vec2(CLOUDS.w, CLOUDS.h)).add(vec2(CLOUDS.x, CLOUDS.y)).mul(vec2(1280, 720)),
    n1 = softNoise(vec3(q.x.div(42), q.y.div(30), time.mul(0.02))),
    n2 = softNoise(vec3(q.x.div(15), q.y.div(12), time.mul(0.03).add(7))),
    pull = q.add(vec2(n1.mul(8).add(n2.mul(6)), n2.mul(5).add(softNoise(vec3(q.y.div(30), q.x.div(36), 4)).mul(5))));
  const PUFFS = [
    [590, 176, 19, 11, 0.8],
    [608, 164, 17, 13, 1],
    [630, 150, 19, 17, 1.1],
    [654, 149, 17, 14, 1],
    [674, 160, 17, 13, 1],
    [694, 171, 18, 10, 0.8],
    [640, 172, 50, 11, 0.9],
    [650, 189, 90, 6, 0.6],
    [742, 182, 44, 6, 0.5],
    [560, 188, 34, 5, 0.45],
    [1036, 88, 34, 6, 0.6],
    [1062, 78, 18, 10, 0.8],
    [1084, 66, 19, 14, 1],
    [1106, 63, 15, 11, 0.9],
    [1128, 74, 19, 11, 0.9],
    [1156, 72, 17, 9, 0.8],
    [1110, 84, 64, 8, 0.8],
    [1210, 82, 60, 7, 0.55],
    [2, 210, 24, 14, 0.8],
    [30, 206, 18, 12, 0.8],
    [52, 217, 20, 9, 0.7],
    [20, 226, 62, 7, 0.7],
    [388, 254, 24, 10, 0.7],
    [414, 248, 18, 11, 0.7],
    [440, 257, 24, 8, 0.6],
    [420, 268, 80, 6, 0.6],
    [560, 272, 100, 3.5, 0.45],
    [700, 262, 120, 4, 0.45],
    [640, 292, 130, 4, 0.5],
    [900, 244, 70, 5, 0.5],
    [976, 252, 56, 6, 0.55],
    [960, 272, 90, 4, 0.45],
    [430, 300, 110, 4, 0.5],
    [330, 118, 70, 3.5, 0.25],
    [860, 210, 70, 3, 0.3],
    [1040, 200, 60, 3.5, 0.3],
  ];
  const thick = (q) => {
    let v = float(0);
    for (const [x, y, w, h, k] of PUFFS) {
      const d = vec2(
        q.x
          .sub(x)
          .sub(sin(time.mul(0.01).add(y)).mul(9))
          .div(w),
        q.y.sub(y).div(h),
      );
      v = v.add(exp(dot(d, d).mul(-1.1)).mul(k));
    }
    return v.add(n2.mul(0.2));
  };
  const all = thick(pull).toVar(),
    lit = all
      .sub(thick(pull.add(vec2(-5, -7))))
      .mul(1.5)
      .add(0.45)
      .clamp(0, 1), // brighter where it thins out toward the sun
    clouds = slowPicture(renderer, vec4(smoothstep(0.16, 0.85, all), lit, 0, 1), 768, 166, CLOUDS_OFTEN),
    cloud = texture(clouds.texture, p.sub(vec2(CLOUDS.x, CLOUDS.y)).div(vec2(CLOUDS.w, CLOUDS.h)));
  col = mix(col, mix(vec3(dusk.r, dusk.g, dusk.b), vec3(pink.r, pink.g, pink.b), cloud.y), cloud.x.mul(0.8));
  // the sun itself, where it stands low enough to be seen: [x, y on the picture, how big]
  if (o.sun) {
    const S = seen(o.sunColor ?? '#ffcf70'),
      d = p
        .sub(vec2(o.sun[0], o.sun[1]))
        .mul(vec2(16 / 9, 1))
        .length()
        .div(o.sun[2]);
    col = mix(col, vec3(S.r, S.g, S.b), smoothstep(0.9, 1.06, d).oneMinus()).add(
      vec3(S.r, S.g, S.b).mul(exp(d.mul(-0.42)).mul(0.3)),
    );
  }
  const grain = fract(sin(dot(p.mul(911), vec2(12.99, 78.23))).mul(43758.5)).sub(0.5);
  const here = where(o.up);
  m.colorNode = col.mul(grain.mul(0.03).add(1)).mul(
    varying(softNoise(vec3(here.x.mul(5), here.y.mul(9), 1)))
      .mul(0.03)
      .add(1),
  );
  const mesh = new Mesh(g, m),
    Z = 200;
  mesh.scale.set(T * (16 / 9) * Z * 1.5, T * Z * 1.3, 1);
  mesh.frustumCulled = false;
  mesh.renderOrder = LAST; // it fills the picture: only what nothing else has covered is painted
  // the rays: light in the dusty air between the far things and the near ones
  const r = new MeshBasicNodeMaterial(),
    s = varying(where()),
    v = s.sub(vec2(-0.05, -0.12)).mul(vec2(16 / 9, 1)),
    len = v.length(),
    ang = screenUV.x.sub(0.5).mul(2 * Math.PI),
    strength = softNoise(vec3(ang.mul(9), time.mul(0.05), 2))
      .mul(0.6)
      .add(softNoise(vec3(ang.mul(17), time.mul(0.04), 5)).mul(0.35))
      .add(0.6)
      .clamp(0, 1.4),
    beams = slowPicture(renderer, vec4(strength, 0, 0, 1), 1024, 1, RAYS_OFTEN), // one line of it, all the way round the sun
    beam = texture(
      beams.texture,
      vec2(
        v.x
          .atan(v.y)
          .div(2 * Math.PI)
          .add(0.5),
        0.5,
      ),
    ).x,
    warm = seen(o.warm ?? '#ffd4a8');
  r.fog = false;
  r.transparent = true;
  r.depthWrite = false;
  r.blending = AdditiveBlending;
  r.colorNode = vec3(warm.r, warm.g, warm.b).mul(
    exp(len.mul(-3.6))
      .mul(0.62)
      .mul(smoothstep(0.2, 1.25, beam).mul(0.55).add(0.2))
      .add(exp(len.mul(-9)).mul(0.35)),
  );
  const rays = new Mesh(new PlaneGeometry(2, 4).translate(0, 1, 0), r);
  rays.frustumCulled = false;
  rays.renderOrder = 20;
  const paint = (t) => {
    time.value = t;
    clouds.keep(t);
    beams.keep(t);
  };
  paint(0);
  return {
    root: [mesh, rays],
    update(cam, t) {
      paint(t);
      mesh.position.set(cam.x, cam.y + ((o.up ?? 0) - 0.0184) * Z, cam.z - Z);
      const D = cam.z + 8;
      rays.position.set(cam.x, cam.y - 0.0184 * D, -8);
      rays.scale.set(T * (16 / 9) * D * 1.6, T * D * 1.2, 1);
    },
  };
}
