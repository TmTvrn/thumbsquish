/**
 * Finishing: the picture is painted into a film, then far and near things go soft by how far they really are, bright things glow, corners darken, and a little grain goes over all of it.
 * It costs what this machine can afford: see STEPS and pace.ts.
 */
// @ts-nocheck
import {
  ACESFilmicToneMapping,
  DepthTexture,
  HalfFloatType,
  NodeMaterial,
  QuadMesh,
  RenderTarget,
  SRGBColorSpace,
  UnsignedIntType,
  Vector2,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Look } from '../places/place';
const {
  Fn,
  dot,
  float,
  fract,
  max,
  min,
  mix,
  perspectiveDepthToViewZ,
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

export interface Finish {
  /** How the place wants it. `shift`: how much further off everything is than in its painting. */ set(
    look: Look,
    shift: number,
  ): void;
  size(w: number, h: number, dpr: number): void;
  /** Which of STEPS to use. */ step(n: number): void;
  draw(scene: Scene, camera: PerspectiveCamera): void;
  /** Makes the shaders for whatever is visible now, in the background. */ compile(
    scene: Scene,
    camera: PerspectiveCamera,
  ): Promise<void>;
}
export function createFinish(renderer: WebGPURenderer): Finish {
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
            // the whole ring of looks is turned a little from point to point: one sine and one cosine for all of them
            turn = fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5))
              .mul(0.9)
              .toVar(),
            c = turn.cos().toVar(),
            s = turn.sin().toVar(),
            wide = vec2(float(1).div(U.asp), 1).mul(U.size).toVar();
          for (let i = 0; i < taps; i++) {
            const q = Math.sqrt((i + 0.5) / taps),
              x = q * Math.cos(i * 2.39996),
              y = q * Math.sin(i * 2.39996),
              t = texture(half.texture, p.add(vec2(c.mul(x).sub(s.mul(y)), s.mul(x).add(c.mul(y))).mul(wide))).toVar(),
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
  const glow = [blur(b0, 1, 0, 5), blur(b1, 0, 1, 5), blur(b0, 1, 0, 13), blur(b1, 0, 1, 13)];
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
  const pass = (q, to) => {
    renderer.setRenderTarget(to);
    q.render(renderer);
  };
  let step = 0,
    width = 4,
    height = 4,
    dpr = 1;
  const fit = () => {
    const k = Math.min(dpr, Math.sqrt(MOST_PIXELS / (width * height))) * STEPS[step].scale,
      w = Math.max(2, Math.floor(width * k)),
      h = Math.max(2, Math.floor(height * k));
    renderer.setPixelRatio(k);
    renderer.setSize(width, height, false);
    film.setSize(w, h);
    for (const t of [half, soft]) t.setSize(w >> 1, h >> 1);
    for (const t of [b0, b1]) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    U.px.value.set(1 / w, 1 / h);
    U.asp.value = w / h;
  };
  return {
    set({ focus, bloom, exposure, vignette }, shift) {
      U.near.value.set(focus.near[0] + shift, focus.near[1] + shift);
      U.far.value.set(focus.far[0] + shift, focus.far[1] + shift);
      U.size.value = focus.size;
      U.bloom.value.set(bloom.power, bloom.from);
      U.gain.value = exposure;
      U.vig.value = vignette;
    },
    size(w, h, d) {
      width = w;
      height = h;
      dpr = d;
      fit();
    },
    step(n) {
      step = n;
      fit();
    },
    compile(scene, camera) {
      renderer.setRenderTarget(film);
      const done = renderer.compileAsync(scene, camera); // what is visible is written down before this returns
      renderer.setRenderTarget(null);
      return done;
    },
    draw(scene, camera) {
      const blurFar = softs[step];
      U.cam.value.set(camera.near, camera.far);
      renderer.setRenderTarget(film);
      renderer.render(scene, camera);
      pass(qHalf, half);
      if (blurFar) pass(blurFar, soft);
      pass(bright, b0);
      pass(glow[0], b1);
      pass(glow[1], b0);
      pass(glow[2], b1);
      pass(glow[3], b0);
      U.seed.value = (U.seed.value + 1.37) % 61;
      pass(finals[blurFar ? 0 : 1], null);
    },
  };
}
