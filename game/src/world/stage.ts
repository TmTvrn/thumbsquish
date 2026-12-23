/** src/world/stage.ts: renderer, camera, light and finishing for the open world. Same shape as view/stage.ts, so that he and his lumps work here unchanged. (Director's.) */
// @ts-nocheck
import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  DepthTexture,
  DirectionalLight,
  Fog,
  Group,
  HalfFloatType,
  HemisphereLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicNodeMaterial,
  NodeMaterial,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  QuadMesh,
  RenderTarget,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, damp } from '../types';
import { place } from '../geom';
import { loadPrints } from '../view/clay';
import { LIGHT } from '../view/stage';
import type { Area, Look } from './area';
import { createPace } from './pace';
const {
  Fn,
  If,
  abs,
  dot,
  exp,
  float,
  fract,
  max,
  min,
  mix,
  normalize,
  perspectiveDepthToViewZ,
  positionLocal,
  renderOutput,
  screenUV,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} = TSL as any;
/** What each step down costs less of. */
export const STEPS = [
  { scale: 1, shadow: 2048, soft: 28 },
  { scale: 0.84, shadow: 1024, soft: 16 },
  { scale: 0.7, shadow: 1024, soft: 10 },
  { scale: 0.52, shadow: 768, soft: 0 },
];

/** More pixels than this (2560 x 1440) nobody can tell from fewer in a picture this soft, but the card has to paint them all. */
const MOST_PIXELS = 2560 * 1440;

export async function createWorldStage(canvas: HTMLCanvasElement) {
  const Q = new URLSearchParams(location.search),
    renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL: true, powerPreference: 'high-performance' });
  await renderer.init();
  await loadPrints();
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false;
  const scene = new Scene(),
    pot = new Group(),
    camera = new PerspectiveCamera(27, 1, 0.5, 400),
    sun = new DirectionalLight(),
    rim = new DirectionalLight(),
    sky = new HemisphereLight();
  scene.add(pot, sun, sun.target, rim, rim.target, sky);
  scene.background = new Color();
  scene.fog = new Fog(0, 1, 2);
  sun.castShadow = true;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  // ---- finishing: far and near things go soft by how far they really are; bright things glow; darker corners, a little grain
  const rt = (o = {}) => new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, ...o }),
    /** Three small floats in 32 bits, half the room of the usual four: this picture, four samples a pixel, is the biggest thing the card carries. Still called RGBA, or three leaves out the alpha that moss and rays are blended by. Some phones can only paint into the bigger kind. */
    light3 = renderer.backend.gl.getExtension('EXT_color_buffer_float') ? { internalFormat: 'R11F_G11F_B10F' } : {},
    film = rt({ samples: 4, depthBuffer: true, ...light3 }),
    half = rt(),
    soft = rt(),
    b0 = rt(light3),
    b1 = rt(light3);
  film.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
  const U = {
    near: uniform(new Vector2(0, 1)),
    far: uniform(new Vector2(50, 90)),
    size: uniform(0.012),
    cam: uniform(new Vector2(0.5, 400)),
    px: uniform(new Vector2(1, 1)),
    asp: uniform(1),
    bloom: uniform(new Vector2(0.3, 1)),
    gain: uniform(1),
    vig: uniform(0.5),
    seed: uniform(0),
  };
  const quad = (fn) => {
    const m = new NodeMaterial();
    m.depthTest = m.depthWrite = false;
    m.fragmentNode = Fn(fn)();
    return new QuadMesh(m);
  };
  const coc = (p) => {
    const z = perspectiveDepthToViewZ(texture(film.depthTexture, p).r, U.cam.x, U.cam.y).negate(),
      f = smoothstep(U.far.x, U.far.y, z),
      n = float(1).sub(smoothstep(U.near.x, U.near.y, z));
    return f.sub(n);
  }; // + behind, - in front
  const qHalf = quad(() => {
    const p = screenUV,
      o = U.px.mul(0.5),
      c = vec3(0).toVar();
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      c.addAssign(texture(film.texture, p.add(vec2(x, y).mul(o))).rgb.min(12));
    return vec4(c.mul(0.25), coc(p));
  });
  const clamp01 = (x) => x.clamp(0, 1);
  const softs = STEPS.map(({ soft: taps }) =>
    taps
      ? quad(() => {
          const p = screenUV,
            me = texture(half.texture, p).toVar(),
            sum = vec3(0).toVar(),
            all = float(0).toVar(),
            near = float(0).toVar(),
            turn = fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5)).mul(0.9);
          for (let i = 0; i < taps; i++) {
            const q = Math.sqrt((i + 0.5) / taps),
              a = turn.add(i * 2.39996),
              t = texture(half.texture, p.add(vec2(a.cos().div(U.asp), a.sin()).mul(U.size.mul(q)))).toVar(),
              far = smoothstep(q - 0.12, q + 0.12, min(t.a, me.a.max(0).add(0.02))),
              nr = smoothstep(q - 0.12, q + 0.12, t.a.negate()),
              k = max(far, nr).add(0.0001),
              w = k.div(dot(t.rgb, vec3(0.25)).add(1));
            sum.addAssign(t.rgb.mul(w));
            all.addAssign(w);
            near.addAssign(nr);
          }
          sum.addAssign(me.rgb.mul(0.02));
          all.addAssign(0.02);
          return vec4(sum.div(all), clamp01(near.mul(2.2 / taps)));
        })
      : null,
  );
  const bright = quad(() => {
    const p = screenUV,
      o = U.px.mul(3),
      c = vec3(0).toVar();
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const t = texture(half.texture, p.add(vec2(x, y).mul(o))).rgb,
        l = dot(t, vec3(0.3, 0.5, 0.2));
      c.addAssign(t.mul(smoothstep(U.bloom.y, U.bloom.y.mul(2.2), l)));
    }
    return vec4(c.mul(0.25), 1);
  });
  const G = [0.15, 0.135, 0.115, 0.085, 0.055, 0.03],
    blur = (src, x, y, k) =>
      quad(() => {
        const p = screenUV,
          c = texture(src.texture, p).rgb.mul(G[0]).toVar();
        for (let i = 1; i < G.length; i++)
          for (const s of [-1, 1])
            c.addAssign(
              texture(
                src.texture,
                p.add(
                  vec2(x, y)
                    .mul(U.px)
                    .mul(s * i * k),
                ),
              ).rgb.mul(G[i]),
            );
        return vec4(c, 1);
      });
  const steps = [blur(b0, 1, 0, 5), blur(b1, 0, 1, 5), blur(b0, 1, 0, 13), blur(b1, 0, 1, 13)];
  const finals = [true, false].map((dof) =>
    quad(() => {
      const p = screenUV,
        c = texture(film.texture, p).rgb.toVar();
      if (dof) {
        const s = texture(soft.texture, p),
          k = max(smoothstep(0.03, 0.3, coc(p).max(0)), s.a);
        c.assign(mix(c, s.rgb, k));
      }
      c.addAssign(texture(b0.texture, p).rgb.mul(U.bloom.x));
      const d = p.sub(0.5).mul(vec2(U.asp.min(1.6), 1));
      c.mulAssign(
        float(1)
          .sub(smoothstep(0.35, 1.05, d.length()).mul(U.vig))
          .mul(U.gain),
      );
      const o = renderOutput(vec4(c, 1), ACESFilmicToneMapping, SRGBColorSpace).rgb,
        g = fract(sin(dot(p.div(U.px).floor(), vec2(12.9898, 78.233)).add(U.seed)).mul(43758.5453)).sub(0.5);
      return vec4(o.add(g.mul(0.018)), 1);
    }),
  );
  let level = 0,
    W = 4,
    Hh = 4,
    dpr = 1,
    forced = false;
  const raw = renderer.render.bind(renderer),
    cost = { triangles: 0, calls: 0 },
    pass = (q, to) => {
      renderer.setRenderTarget(to);
      q.render(renderer);
    };
  const fit = () => {
    const s = STEPS[level],
      k = Math.min(dpr, Math.sqrt(MOST_PIXELS / (W * Hh))) * s.scale;
    renderer.setPixelRatio(k);
    renderer.setSize(W, Hh, false);
    const w = Math.max(2, Math.floor(W * k)),
      h = Math.max(2, Math.floor(Hh * k));
    film.setSize(w, h);
    half.setSize(w >> 1, h >> 1);
    soft.setSize(w >> 1, h >> 1);
    b0.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    b1.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    U.px.value.set(1 / w, 1 / h);
    U.asp.value = w / h;
    if (sun.shadow.mapSize.x !== s.shadow) {
      sun.shadow.mapSize.set(s.shadow, s.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  };
  const pace = createPace(STEPS.length, (step) => {
    level = step;
    fit();
  });
  let then = 0;
  /** Tells the pace how long the last picture took, if that says anything about the machine. */
  const measure = () => {
    const now = performance.now(),
      dt = then ? (now - then) / 1000 : 0;
    then = now;
    if (forced || Q.has('still')) return;
    if (document.hidden || dt <= 0 || dt > 1.5) pace.skip();
    else pace.took(dt);
  };
  renderer.render = (s, c) => {
    if (s !== scene || c !== camera) return raw(s, c);
    measure();
    renderer.info.reset();
    U.cam.value.set(camera.near, camera.far);
    renderer.setRenderTarget(film);
    raw(s, c);
    const dof = !!softs[level];
    pass(qHalf, half);
    if (dof) pass(softs[level], soft);
    pass(bright, b0);
    pass(steps[0], b1);
    pass(steps[1], b0);
    pass(steps[2], b1);
    pass(steps[3], b0);
    U.seed.value = (U.seed.value + 1.37) % 61;
    pass(finals[dof ? 0 : 1], null);
    cost.triangles = renderer.info.render.triangles;
    cost.calls = renderer.info.render.drawCalls;
  };

  const cam = { shell: '', a: 0, y: 2, view: 9, cut: 0 },
    at = new Vector3(),
    to = new Vector3(),
    dir = new Vector3(),
    T = new Vector3(),
    R = new Vector3(),
    V = new Vector3(),
    UP = new Vector3(0, 1, 0);
  let area: Area | null = null,
    lead = 0,
    shake = 0,
    shakeT = 9,
    thumps = 0,
    slam = false,
    held: [number[], number[], number] | null = null;
  const c3 = (c) => new Color(c),
    room = new Map();
  /** What shiny things see in this place. */
  function mirror(l: Look) {
    const s = new Scene(),
      m = new MeshBasicNodeMaterial();
    m.side = BackSide;
    m.fog = false;
    const y = normalize(positionLocal).y,
      [a, b, c] = [l.env.up, l.env.mid, l.env.down].map((q) => {
        const k = c3(q);
        return vec3(k.r, k.g, k.b);
      });
    m.colorNode = mix(mix(b, a, smoothstep(0, 0.7, y)), c, smoothstep(0, 0.5, y.negate()));
    s.add(new Mesh(new SphereGeometry(50, 32, 20), m));
    for (const k of l.env.cards) {
      const q = new MeshBasicNodeMaterial();
      q.color.copy(c3(k.color)).multiplyScalar(k.power);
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
    return t;
  }
  function light(l: Look) {
    dir.set(...l.key.dir).normalize();
    LIGHT.key.dir.copy(dir);
    LIGHT.key.color.copy(c3(l.key.color));
    LIGHT.key.power = l.key.power;
    LIGHT.rim.dir.set(...l.rim.dir).normalize();
    LIGHT.rim.color.copy(c3(l.rim.color));
    LIGHT.rim.power = l.rim.power;
    LIGHT.fill = l.sky.hero;
    sun.color.copy(LIGHT.key.color);
    sun.intensity = l.key.power;
    rim.color.copy(LIGHT.rim.color);
    rim.intensity = l.rim.power;
    rim.position.copy(LIGHT.rim.dir).multiplyScalar(20);
    sky.color.copy(c3(l.sky.up));
    sky.groundColor.copy(c3(l.sky.down));
    sky.intensity = l.sky.power;
    scene.environmentIntensity = l.env.power;
    scene.background.copy(c3(l.back));
    scene.fog.color.copy(c3(l.fog.color));
    scene.fog.near = l.fog.near;
    scene.fog.far = l.fog.far;
    {
      const d =
        held || !area || l.focus.moves
          ? 0
          : at.distanceTo(to) - Math.hypot(...area.painting.pos.map((v, i) => v - area.painting.to[i]));
      U.near.value.set(l.focus.near[0] + d, l.focus.near[1] + d);
      U.far.value.set(l.focus.far[0] + d, l.focus.far[1] + d);
    }
    U.size.value = l.focus.size;
    U.bloom.value.set(l.bloom.power, l.bloom.from);
    U.gain.value = l.exposure;
    U.vig.value = l.vignette;
    const span = clamp(at.distanceTo(to) * 0.62, 8, 26),
      s = sun.shadow.camera;
    if (Math.abs(s.right - span) > 0.5) {
      s.left = -span;
      s.right = span;
      s.top = span;
      s.bottom = -span;
      s.near = 1;
      s.far = 110;
      s.updateProjectionMatrix();
    }
    T.copy(to);
    R.crossVectors(UP, dir).normalize();
    V.crossVectors(dir, R);
    const g = (2 * span) / sun.shadow.mapSize.x,
      a = T.dot(R),
      b = T.dot(V);
    T.addScaledVector(R, Math.round(a / g) * g - a).addScaledVector(V, Math.round(b / g) * g - b);
    sun.target.position.copy(T);
    sun.position.copy(T).addScaledVector(dir, 45);
    sun.target.updateMatrixWorld();
  }
  const stage = {
    renderer,
    scene,
    camera,
    cam,
    pot,
    cost,
    U,
    enter(a: Area) {
      area = a;
      if (!room.has(a.id)) room.set(a.id, mirror(a.look));
      scene.environment = room.get(a.id);
      return room.get(a.id);
    },
    light,
    /** Hold the camera at a painting's place: [position, target, field of view]. null: follow him again. */
    hold(p) {
      held = p;
    },
    size(w, h, k) {
      W = w;
      Hh = h;
      dpr = k;
      camera.aspect = w / h;
      fit();
    },
    quality(q) {
      forced = q !== null;
      if (q !== null) {
        level = 2 - q;
        fit();
      }
    },
    level: () => Math.min(2, level),
    warm() {
      renderer.render(scene, camera);
    },
    follow(w, dt, snap = false) {
      const h = w.hero,
        c = area.camera,
        wide = clamp(1.5 / camera.aspect, 1, 1.75),
        back = (w.shot?.view ?? c.back) * wide;
      if (cam.shell !== h.shell) snap = true;
      cam.shell = h.shell;
      lead = snap
        ? h.face * 1.2
        : damp(lead, h.face * (1.2 + 3 * (h.wind ?? 0)) + h.vx * 0.16, h.wind > 0 ? 3.4 : 1.7, dt);
      const span = Math.tan((c.fov * Math.PI) / 360) * back * camera.aspect,
        x = w.shot
          ? w.shot.u
          : clamp(h.u + lead, Math.min(0, 0) + c.stop[0] + span, Math.max(c.stop[0] + span, c.stop[1] - span)),
        y = w.shot
          ? w.shot.y
          : clamp(h.y + c.up, c.stop[2], c.stop[3]) +
            clamp((1 - camera.aspect) / 0.5, 0, 1) * 0.3 * Math.tan((c.fov * Math.PI) / 360) * back; // held upright, the extra height goes to the sky, not to the dirt
      if (snap) {
        cam.a = x;
        cam.y = y;
        cam.view = back;
      } else {
        const r = w.shot?.rate ?? 6;
        cam.a = damp(cam.a, x, r, dt);
        cam.y = damp(cam.y, y, w.shot ? r : h.on ? 3.6 : h.vy < -5 ? 6 : h.vy > 8 ? 3.4 : 1.6, dt);
        cam.view = damp(cam.view, back, 2, dt);
      }
      if ((w.flags.thump ?? 0) !== thumps) {
        thumps = w.flags.thump ?? 0;
        if (h.shell === 'feet') {
          shake = 0.2;
          shakeT = 0;
        }
      }
      if (slam && h.on) {
        shake = 0.12;
        shakeT = 0;
      }
      slam = h.mode === 'slam';
      shakeT += dt;
      const j = shakeT < 0.6 ? -shake * Math.exp(-shakeT * 9) * Math.cos(shakeT * 34) : 0;
      if (held) {
        at.set(...held[0]);
        to.set(...held[1]);
        camera.fov = held[2];
      } else {
        to.set(cam.a, cam.y + j, 0);
        at.set(cam.a, cam.y + c.high + j, cam.view);
        camera.fov = c.fov;
      }
      camera.position.copy(at);
      camera.lookAt(to);
      camera.near = 1;
      camera.far = 260;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    onStage: (s, u, y, r) => new Vector3(...place(s, u, y, r)),
  };
  return stage;
}
export type WorldStage = Awaited<ReturnType<typeof createWorldStage>>;
