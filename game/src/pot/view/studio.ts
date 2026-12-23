/**
 * src/pot/view/studio.ts: the room behind. It is really built, out of simple shapes, lit by its lamp and its window, photographed once at load
 * far out of focus (round bokeh, real light), and hung up as three flat layers at different depths. Night and morning are two photographs.
 */
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HalfFloatType,
  LatheGeometry,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  NodeMaterial,
  OrthographicCamera,
  PlaneGeometry,
  PointLight,
  QuadMesh,
  RenderTarget,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type Object3D,
  type Texture,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame, World } from '../../types';
import { LAMP } from './stage';
import type { Stage } from '../../view/stage';
import { film } from './map';
import { rng } from '../../view/pot/util';
const {
  Fn,
  abs,
  attribute,
  positionGeometry,
  positionLocal,
  varying,
  float,
  fract,
  mix: tmix,
  positionWorld,
  screenUV,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} = TSL as any;

const GLAZES = [
  0x4f8f82, 0x1f5c96, 0xa8743a, 0xd8d2c2, 0x6e4632, 0x5a8f78, 0x3f719a, 0x8c6a48, 0x6d8898, 0xc9ae80, 0x3a3c46,
  0x86543c, 0xe4ded0, 0x2d6f78,
];
/** A turned pot out of a few numbers: [radius, height] pairs, smoothed. */
export function potShape(k: number, h: number, r: () => number): LatheGeometry {
  const S = [
      [
        [0.3, 0],
        [0.62, 0.22],
        [0.7, 0.5],
        [0.42, 0.76],
        [0.24, 0.88],
        [0.32, 1],
      ],
      [
        [0.34, 0],
        [0.5, 0.3],
        [0.55, 0.6],
        [0.5, 0.85],
        [0.42, 1],
      ],
      [
        [0.28, 0],
        [0.34, 0.1],
        [0.72, 0.5],
        [0.95, 1],
      ],
      [
        [0.3, 0],
        [0.66, 0.3],
        [0.5, 0.6],
        [0.16, 0.74],
        [0.14, 0.92],
        [0.2, 1],
      ],
      [
        [0.24, 0],
        [0.42, 0.35],
        [0.66, 0.72],
        [0.52, 0.9],
        [0.34, 0.95],
        [0.4, 1],
      ],
      [
        [0.42, 0],
        [0.46, 0.5],
        [0.46, 0.92],
        [0.4, 1],
      ],
    ][k % 6],
    w = h * (k % 6 === 2 ? 0.62 : 0.5) * (0.85 + 0.35 * r()),
    P: Vector2[] = [new Vector2(0.001, 0)];
  for (let i = 0; i < S.length - 1; i++)
    for (let t = 0; t < 5; t++) {
      const a = S[Math.max(0, i - 1)],
        b = S[i],
        c = S[i + 1],
        d = S[Math.min(S.length - 1, i + 2)],
        q = t / 5,
        f = (m: number) =>
          0.5 *
          (2 * b[m] +
            (c[m] - a[m]) * q +
            (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * q * q +
            (3 * b[m] - a[m] - 3 * c[m] + d[m]) * q * q * q);
      P.push(new Vector2(f(0) * w, f(1) * h));
    }
  const e = S[S.length - 1];
  P.push(new Vector2(e[0] * w, h), new Vector2(e[0] * w * 0.86, h * 0.99), new Vector2(e[0] * w * 0.8, h * 0.8));
  return new LatheGeometry(P, 28);
}

export function createStudio(stage: Stage) {
  const r = rng(41),
    mats = new Map<string, MeshStandardNodeMaterial>(),
    mat = (c: number, rough = 0.6, metal = 0) => {
      const k = `${c}/${rough}/${metal}`;
      let m = mats.get(k);
      if (!m) {
        m = new MeshStandardNodeMaterial({ color: c, roughness: rough, metalness: metal });
        m.side = DoubleSide;
        mats.set(k, m);
      }
      return m;
    };
  const far = new Scene(),
    near = new Scene(),
    sleeper = new Scene(),
    lampS = new Scene(),
    all = [far, near, sleeper, lampS];
  const add = (s: Object3D, g: any, m: any, x: number, y: number, z = 0, f?: (o: Mesh) => void) => {
      const o = new Mesh(g, m);
      o.position.set(x, y, z);
      f?.(o);
      s.add(o);
      return o;
    },
    box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
  const lamps: PointLight[] = [],
    moons: DirectionalLight[] = [],
    ambs: AmbientLight[] = [];
  for (const s of all) {
    const l = new PointLight(0xffb469, 1, 0, 1.6),
      l2 = new PointLight(0xffb469, 1, 0, 1.6),
      m = new DirectionalLight(0x86a8ff, 1),
      a = new AmbientLight(0x5a6c9c, 1);
    l.position.set(-15, LAMP.y - 3, 9);
    l2.position.set(s === sleeper ? -2 : -20, s === sleeper ? 14 : 9, s === sleeper ? 16 : 13);
    m.position.set(20, 12, 6);
    s.add(l, l2, m, a);
    lamps.push(l, l2);
    moons.push(m);
    ambs.push(a);
  }
  // ---- the wall, its window, shelf upon shelf of finished pots
  add(far, new PlaneGeometry(200, 140), mat(0x6a625c, 0.95), 0, 18, -6);
  const pane = new MeshBasicNodeMaterial(),
    day = uniform(0);
  pane.colorNode = Fn(() => {
    const y = uv().y,
      p = positionWorld,
      h = p.y,
      hill = float(20)
        .add(sin(p.x.mul(0.37)).mul(1.3))
        .add(sin(p.x.mul(0.9).add(2)).mul(0.5));
    let sky: any = tmix(vec3(2.1, 1.2, 0.5), vec3(1.95, 1.15, 0.72), smoothstep(22, 38, h));
    sky = tmix(sky, vec3(1.7, 0.9, 0.8), smoothstep(37, 44, h));
    sky = tmix(sky, vec3(0.8, 0.78, 1.0), smoothstep(44, 53, h)); // gold low down, pink above it, the last of the night on top
    const q = vec2(p.x.sub(30), p.y.sub(39.5)).length();
    sky = sky.add(vec3(3.2, 1.8, 0.65).mul(q.mul(q).div(-22).exp()));
    sky = tmix(sky, vec3(0.62, 0.42, 0.42), smoothstep(0.5, -0.5, h.sub(hill)));
    return tmix(vec3(0.2, 0.42, 1.15).mul(y.mul(1.1).add(0.3)), sky.mul(vec3(0.62, 0.55, 0.5)), day);
  })();
  const moonM = new MeshBasicNodeMaterial();
  moonM.colorNode = tmix(vec3(1.5, 2.0, 3.0), vec3(1.2, 0.72, 0.4), day);
  const HX = 26.5,
    HY = 44.6; // the high window, where the finished pots stand: the morning comes in here
  for (const i of [-1, 1])
    for (const j of [-1, 1]) add(far, new PlaneGeometry(6.4, 7), pane, HX + i * 3.7, HY + j * 4, -5.2);
  const WX = 21,
    WY = 25,
    PW = 7,
    PH = 9.4;
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      add(far, new PlaneGeometry(PW, PH), pane, WX + i * (PW / 2 + 0.55), WY + j * (PH / 2 + 0.55), -5.2);
  const paint = mat(0x6d6a66, 0.6);
  for (const [x, y, w, h] of [
    [WX, WY, 1.1, 21],
    [WX, WY, 17, 1.1],
    [WX - 8.3, WY, 1.5, 22],
    [WX + 8.3, WY, 1.5, 22],
    [WX, WY + 10.6, 18, 1.5],
    [WX, WY - 10.8, 19.5, 1.3],
  ])
    add(far, box(w, h, 1.4), paint, x, y, -4.8);
  for (const [x, y, w, h] of [
    [HX, HY, 1, 15.5],
    [HX, HY, 14, 1],
    [HX - 7.5, HY, 1.4, 17],
    [HX + 7.5, HY, 1.4, 17],
    [HX, HY + 8.2, 16.4, 1.4],
    [HX, HY - 8.4, 17.4, 1.2],
  ])
    add(far, box(w, h, 1.4), paint, x, y, -4.8);
  add(far, new SphereGeometry(1.25, 20, 14), moonM, WX + 3.6, WY + 5.2, -5.6);
  const wood = mat(0x7a4d2c, 0.7),
    pot = (s: Object3D, x: number, y: number, z: number, h: number) => {
      const k = Math.floor(r() * 6),
        g = GLAZES[Math.floor(r() * GLAZES.length)],
        m = mat(g, r() < 0.75 ? 0.22 : 0.7),
        o = add(s, potShape(k, h, r), m, x, y, z);
      if (k === 0 || k === 4)
        if (r() < 0.5) add(o, new TorusGeometry(h * 0.17, h * 0.035, 8, 18), m, h * 0.36, h * 0.66, 0);
    };
  for (const [y, k] of [
    [7, 0],
    [18.5, 1],
    [30, 2],
    [41.5, 3],
    [53, 4],
  ])
    for (const [x0, x1] of (y > 12 && y < 38
      ? [
          [-62, 9.5],
          [32.5, 62],
        ]
      : y > 38 && y < 50
        ? [
            [-62, 17.5],
            [35.5, 62],
          ]
        : [[-62, 62]]) as [number, number][]) {
      add(far, box(x1 - x0, 0.7, 6), wood, (x0 + x1) / 2, y - 0.35, -1.5);
      for (let x = x0 + 3; x < x1; x += 16) add(far, box(0.6, 3, 5), wood, x, y - 2, -2);
      let x = x0 + 1 + r() * 2;
      while (x < x1 - 2) {
        const h = 3 + r() * 5.2,
          w = h * 0.62;
        if (r() < 0.86) pot(far, x + w / 2, y, -1.5 + r() * 1.4, h);
        x += w + 0.4 + r() * 2.4;
      }
      void k;
    }
  for (let i = 0; i < 9; i++) {
    const x = -34 + i * 4.3 + r(),
      h = 3 + r() * 2.6;
    add(far, box(0.35, h, 0.3), mat([0x9a6a3a, 0x6d7a80, 0x503020][i % 3], 0.5), x, 5.6 - h / 2, 1.6);
    add(far, box(1 + r(), 1 + r(), 0.3), mat([0x8a7a60, 0x999c9c, 0x6a4028][(i * 2) % 3], 0.5), x, 5.4 - h, 1.6);
  } // tools hung under the lowest shelf
  add(far, new PlaneGeometry(200, 60), mat(0x4a3326, 0.75), 0, -16, 4, (o) => {
    o.rotation.x = -1.35;
  });
  // ---- the bench: bucket, jars, a radio with an amber eye
  const bench = mat(0x6b4427, 0.6);
  add(near, box(140, 1.1, 12), bench, 0, -3.4, 0);
  add(near, box(140, 3, 1), mat(0x4d3020, 0.7), 0, -5.4, 4.6);
  for (let x = -56; x < 60; x += 18) add(near, box(1.7, 14, 1.7), bench, x + 4, -11, 3.6);
  add(near, new CylinderGeometry(3.2, 2.6, 5.4, 28, 1, true), mat(0x8d9499, 0.35, 0.5), -17.5, -0.1, 0);
  add(near, new CircleGeometry(3.1, 28), mat(0x5a3a28, 0.2), -17.5, 1.7, 0, (o) => {
    o.rotation.x = -1.35;
  });
  add(near, new TorusGeometry(3.2, 0.16, 8, 30, 3.3), mat(0x9aa2a8, 0.3, 0.6), -17.5, 2.6, 0.4, (o) => {
    o.rotation.x = 0.4;
  });
  add(near, box(6.6, 4, 2.6), mat(0x7a3f24, 0.35), -9.6, -0.85, 0);
  add(near, box(6, 3.3, 0.2), mat(0xb9a27c, 0.7), -9.6, -0.85, 1.4);
  add(near, new CircleGeometry(1.15, 24), mat(0x3a2a20, 0.8), -11, -0.9, 1.6);
  add(
    near,
    new PlaneGeometry(2.2, 0.85),
    new MeshBasicNodeMaterial({ color: new Color(5.2, 2.1, 0.35) }),
    -8.3,
    -0.1,
    1.6,
  );
  for (const x of [-9, -7.6])
    add(near, new CylinderGeometry(0.33, 0.33, 0.3, 12), mat(0xd8c8a0, 0.4), x, -1.8, 1.6, (o) => {
      o.rotation.x = Math.PI / 2;
    });
  add(near, new CylinderGeometry(0.06, 0.06, 6, 6), mat(0xc0c4c8, 0.3, 0.8), -7, 3.6, 0, (o) => {
    o.rotation.z = -0.35;
  });
  for (let i = 0; i < 2; i++) {
    const x = [-25, 34][i];
    add(near, new CylinderGeometry(1.5, 1.4, 3.8, 20), mat([0xc8c2b0, 0x2f5f86][i], 0.25), x, -1, 0);
    for (let k = 0; k < 6; k++) {
      const h = 3.5 + r() * 3;
      add(
        near,
        new CylinderGeometry(0.1, 0.16, h, 6),
        mat([0xb0793f, 0x70402c, 0xcaa468][k % 3], 0.5),
        x + (r() - 0.5) * 2,
        1.8 + h / 2 - 1,
        0,
        (o) => {
          o.rotation.z = (r() - 0.5) * 0.5;
        },
      );
    }
  }
  for (let i = 0; i < 4; i++)
    add(
      near,
      new CylinderGeometry(3.4 - i * 0.2, 3.4 - i * 0.2, 0.55, 26),
      mat([0x9a7348, 0xa98458][i % 2], 0.8),
      41,
      -2.6 + i * 0.62,
      0,
    );
  pot(near, -32, -2.8, 0, 6);
  pot(near, -39, -2.8, 0, 4.4);
  pot(near, 27.5, -2.8, 0, 3.6);
  // ---- the Potter, asleep with a cheek on folded arms
  const shirt = mat(0x5d7ba6, 0.9),
    skin = mat(0xb98560, 0.6),
    hair = mat(0xb9b4aa, 0.8),
    ball = (R: number, x: number, y: number, z: number, m: any, sx = 1, sy = 1, sz = 1, rot = 0) =>
      add(sleeper, new SphereGeometry(R, 28, 18), m, x, y, z, (o) => {
        o.scale.set(sx, sy, sz);
        o.rotation.z = rot;
      });
  ball(6.2, 19, 2, -3, shirt, 1.25, 1.05, 0.9, -0.12);
  ball(4.2, 13.2, 3.3, -2, shirt, 1, 0.95, 0.9);
  ball(2.2, 10, -1.3, 1.5, shirt, 2.5, 0.95, 1, 0.06);
  ball(2, 17.5, -1.4, 2.4, shirt, 2.6, 0.9, 1, -0.05);
  ball(1.15, 5.6, -1.8, 2.2, skin, 1.4, 0.75, 1);
  ball(2.9, 9.5, 2.1, 1.2, skin, 1.08, 0.96, 1, 0.25);
  ball(3.05, 10.5, 3.2, 0.3, hair, 1.08, 0.88, 1, -0.3);
  ball(1.35, 12.9, 5.6, 0, hair);
  ball(0.6, 6.7, 1.7, 2.6, skin);
  ball(0.75, 10.9, 1.6, 3.6, skin, 0.7, 1.1, 0.6);
  // ---- the hanging lamp
  const enamel = mat(0x2f5a50, 0.3),
    LX = 0;
  add(lampS, new CylinderGeometry(0.09, 0.09, 30, 6), mat(0x222222), LX, 18, 0);
  add(lampS, new ConeGeometry(3.6, 2.9, 36, 1, true), enamel, LX, 1.6, 0);
  add(lampS, new CylinderGeometry(0.75, 0.95, 1.5, 20), mat(0x9a7a3a, 0.3, 0.7), LX, 3.3, 0);
  add(
    lampS,
    new CircleGeometry(3.45, 36),
    new MeshBasicNodeMaterial({ color: new Color(7, 4.4, 2) }),
    LX,
    0.12,
    0,
    (o) => {
      o.rotation.x = -1.2;
      o.scale.y = 0.55;
    },
  );
  add(lampS, new SphereGeometry(1.15, 18, 12), new MeshBasicNodeMaterial({ color: new Color(30, 21, 11) }), LX, 0.2, 1);

  // ---- photograph each layer and put it out of focus
  const R = stage.renderer,
    blur = new NodeMaterial();
  blur.depthTest = blur.depthWrite = false;
  const src = texture(null as any),
    rad = uniform(new Vector2());
  void src;
  const layer = (
    s: Scene,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    px: number,
    soft: number,
    dawn: number,
  ): Texture => {
    const W = Math.round((x1 - x0) * px),
      H = Math.round((y1 - y0) * px),
      opt = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const,
      A = new RenderTarget(W, H, { ...opt, samples: 4 }),
      B = new RenderTarget(W >> 1, H >> 1, { ...opt, depthBuffer: false }),
      C = new RenderTarget(W, H, { ...opt, depthBuffer: false }),
      cam = new OrthographicCamera(x0, x1, y1, y0, 0.1, 200);
    cam.position.set(0, 9, 60);
    cam.top = y1 - 9;
    cam.bottom = y0 - 9;
    cam.lookAt(0, 9, 0);
    cam.updateProjectionMatrix();
    day.value = dawn;
    for (let i = 0; i < lamps.length; i++) lamps[i].intensity = (i % 2 ? 190 : 330) * (1 - 0.97 * dawn);
    for (const m of moons) {
      m.intensity = 0.75 + 6.6 * dawn;
      m.color.setHex(dawn ? 0xffb972 : 0x86a8ff);
      if (dawn) m.position.set(24, 9, 9);
      else m.position.set(20, 12, 6);
    }
    for (const a of ambs) {
      a.intensity = 0.42 + 0.75 * dawn;
      a.color.setHex(dawn ? 0x8f9fd8 : 0x5a6c9c);
    }
    const old = R.getClearAlpha();
    R.setClearColor(0x000000, 0);
    R.setRenderTarget(A);
    (R as any)._nodes?.nodeFrame?.update();
    /* a new frame, or the lamps keep last picture's brightness */ R.render(s, cam);
    const pass = (from: Texture, to: RenderTarget, k: number, n: number) => {
      const m = new NodeMaterial();
      m.depthTest = m.depthWrite = false;
      rad.value.set((soft * px * k) / W, (soft * px * k) / H);
      m.fragmentNode = Fn(() => {
        const p = screenUV,
          sum = vec4(0).toVar();
        for (let i = 0; i < n; i++) {
          const a = i * 2.39996 + k,
            q = Math.sqrt((i + 0.5) / n);
          sum.addAssign(texture(from, p.add(vec2(Math.cos(a) * q, Math.sin(a) * q).mul(rad))));
        }
        return sum.div(n);
      })();
      R.setRenderTarget(to);
      new QuadMesh(m).render(R);
      m.dispose();
    };
    pass(A.texture, B, 1, 44);
    pass(B.texture, C, 0.3, 14);
    R.setRenderTarget(null);
    R.setClearColor(0x000000, old);
    A.dispose();
    B.dispose();
    return C.texture;
  };
  const dawnMix = uniform(0),
    clock = uniform(0),
    breath = uniform(0),
    dim = uniform(1),
    group = new Group();
  stage.scene.add(group);
  const hang = (
    s: Scene,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    px: number,
    soft: number,
    order: number,
    k = 1,
    fx?: (c: any, p: any) => any,
  ) => {
    const a = layer(s, x0, x1, y0, y1, px, soft, 0),
      b = layer(s, x0, x1, y0, y1, px, soft, 1),
      m = new MeshBasicNodeMaterial();
    m.transparent = order > -10;
    m.premultipliedAlpha = true;
    m.depthWrite = false;
    m.fog = false;
    const g = new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0),
      p = uv(),
      c = tmix(film(a, p), film(b, p), dawnMix).toVar();
    let rgb = c.rgb
      .mul(tmix(vec3(1), vec3(1.04, 0.86, 1.04), dawnMix.mul(dawnMix.oneMinus()).mul(3)))
      .mul(k)
      .mul(dim);
    if (fx) rgb = fx(rgb, positionWorld);
    m.fragmentNode = vec4(rgb, order > -10 ? c.a : 1);
    const q = new Mesh(g, m);
    q.position.z = z;
    q.renderOrder = order;
    q.frustumCulled = false;
    group.add(q);
    return q;
  };
  // rain runs down the panes: seen this far out of focus it is only the light that wavers
  hang(far, -64, 64, -30, 66, -36, 7, 0.85, -10, 1, (c, p) => {
    const inW = smoothstep(9.5, 7.5, p.x.sub(WX).abs()).mul(smoothstep(11.5, 9.5, p.y.sub(WY).abs())),
      w = sin(
        p.y
          .mul(0.5)
          .add(clock.mul(2.6))
          .add(sin(p.x.mul(0.9)).mul(2)),
      ).mul(sin(p.x.mul(1.3).add(sin(clock.mul(0.7)))));
    // the sun through a window we do not see, lying on the wall in panes
    const u = p.x.add(1).div(8.5),
      v = p.y.sub(45.2).sub(p.x.add(1).mul(0.16)).div(6.2),
      in1 = smoothstep(1.1, 0.8, abs(u))
        .mul(smoothstep(1.12, 0.8, abs(v)))
        .mul(smoothstep(0.04, 0.13, abs(u)).mul(0.6).add(0.4))
        .mul(smoothstep(0.03, 0.15, abs(v)).mul(0.6).add(0.4)),
      sun = dawnMix.mul(dawnMix),
      wash = smoothstep(-34, 16, p.x);
    return c.mul(w.mul(0.1).mul(inW).mul(float(1).sub(dawnMix)).add(1)).mul(
      tmix(
        vec3(1),
        vec3(0.72, 0.78, 0.95)
          .add(vec3(0.42, 0.26, 0).mul(wash))
          .add(vec3(2.1, 1.55, 0.7).mul(in1)),
        sun,
      ),
    );
  });
  hang(near, -52, 52, -19, 12, -22, 7, 0.6, -9, 1.15);
  const pq = hang(sleeper, -2, 30, -6, 13, -19, 9, 0.55, -8, 1.25),
    lq = hang(lampS, -7, 7, -4, 30, -8, 14, 0.42, -7);
  lq.position.x = -8.8;
  lq.position.y = LAMP.y;
  void fract;
  // ---- morning air: soft shafts behind the shelf, and dust that drifts through them. Two draws, and none at all by night
  const slant = 0.33,
    veil = new MeshBasicNodeMaterial();
  veil.transparent = true;
  veil.depthWrite = false;
  veil.blending = AdditiveBlending;
  const day2 = dawnMix.mul(dawnMix),
    q0: any = positionLocal,
    across = q0.y.sub(q0.x.mul(slant)),
    shafts = (s: any) => {
      const a = sin(s.mul(1.15).add(0.6)).mul(0.5).add(0.5),
        b = sin(s.mul(2.7).add(sin(clock.mul(0.11)).mul(0.5)))
          .mul(0.5)
          .add(0.5);
      return a.mul(a).mul(b.mul(0.5).add(0.5));
    };
  veil.fragmentNode = vec4(
    vec3(1, 0.6, 0.27)
      .mul(shafts(across))
      .mul(smoothstep(-15, 11, q0.x))
      .mul(smoothstep(15, 8, q0.x))
      .mul(smoothstep(8, 3, abs(q0.y)))
      .mul(day2)
      .mul(0.42),
    1,
  );
  const sheet = new Mesh(new PlaneGeometry(30, 16), veil);
  sheet.position.z = -5.4;
  sheet.renderOrder = -6;
  sheet.frustumCulled = false;
  sheet.visible = false;
  group.add(sheet);
  const NM = 70,
    mp = new Float32Array(NM * 12),
    ms = new Float32Array(NM * 16),
    mi: number[] = [];
  for (let i = 0; i < NM; i++) {
    const s = [r(), r(), r(), r()];
    for (let k = 0; k < 4; k++) {
      mp.set([k % 3 ? 1 : -1, k > 1 ? 1 : -1, 0], (i * 4 + k) * 3);
      ms.set(s, (i * 4 + k) * 4);
    }
    mi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const mg = new BufferGeometry();
  mg.setAttribute('position', new BufferAttribute(mp, 3));
  mg.setAttribute('seed', new BufferAttribute(ms, 4));
  mg.setIndex(mi);
  const mm = new MeshBasicNodeMaterial(),
    sd: any = attribute('seed', 'vec4'),
    mid = uniform(new Vector3()),
    corner: any = positionGeometry,
    mv: any = varying(vec4(), 'moteV');
  mm.transparent = true;
  mm.depthWrite = false;
  mm.blending = AdditiveBlending;
  mm.positionNode = Fn(() => {
    const B = vec3(15, 8, 5),
      drift = vec3(
        sin(clock.mul(0.13).add(sd.w.mul(40)))
          .mul(0.5)
          .sub(clock.mul(0.05)),
        sin(clock.mul(0.17).add(sd.x.mul(30)))
          .mul(0.35)
          .add(clock.mul(0.03)),
        sin(clock.mul(0.1).add(sd.y.mul(20))).mul(0.4),
      ),
      p = fract(sd.xyz.add(drift.sub(mid).div(B)))
        .sub(0.5)
        .mul(B)
        .toVar(),
      size = sd.w.mul(sd.w).mul(0.028).add(0.013).add(abs(p.z).mul(0.006));
    const edge = smoothstep(7.4, 5, abs(p.x)).mul(smoothstep(4, 2.6, abs(p.y)));
    mv.assign(
      vec4(
        corner.xy,
        edge
          .mul(
            shafts(p.y.sub(p.x.mul(slant)))
              .mul(0.85)
              .add(0.15),
          )
          .mul(
            sin(clock.mul(0.6).add(sd.z.mul(50)))
              .mul(0.3)
              .add(0.7),
          )
          .mul(float(0.018).div(size)),
        0,
      ),
    );
    return p.add(mid).add(vec3(corner.xy.mul(size), 0));
  })();
  mm.fragmentNode = vec4(
    vec3(1.5, 1.0, 0.5)
      .mul(smoothstep(1, 0.3, mv.xy.length()))
      .mul(mv.z)
      .mul(day2),
    1,
  );
  const motes = new Mesh(mg, mm);
  motes.renderOrder = 6;
  motes.frustumCulled = false;
  motes.visible = false;
  stage.scene.add(motes);
  let out = 1;
  return {
    update(w: World, f: Frame) {
      const s = w.level.shells[f.cam.shell],
        inside = s.side < 0;
      out += ((inside ? 0.16 : 1) - out) * (f.dt ? 1 - Math.exp(-f.dt * 5) : 1);
      dim.value = out;
      dawnMix.value = w.dawn;
      clock.value = f.t;
      sheet.visible = w.dawn > 0.15 && !inside;
      motes.visible = sheet.visible && stage.level() < 2;
      const c = stage.camera.position;
      mid.value.set(c.x, f.cam.y, f.cam.shell === 'shelf' ? 0.4 : 5);
      sheet.position.x = c.x;
      sheet.position.y = f.cam.y - 0.6;
      const b = Math.sin(f.t * 1.25),
        q = b > 0 ? Math.pow(b, 0.8) : -Math.pow(-b, 1.3);
      breath.value = q;
      pq.scale.set(1 + 0.006 * q, 1 + 0.028 * q, 1);
      pq.position.y = -0.03 * q;
    },
  };
}
