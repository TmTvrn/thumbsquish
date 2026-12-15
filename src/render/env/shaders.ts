/**
 * src/render/env/shaders.ts — GLSL for the seabed bake, animated caustics and
 * screen-space god rays, plus a quad-mesh helper. Owner: environment agent.
 *
 * WebGL only (the app's default renderer). On WebGPU the env module uses
 * non-shader fallbacks instead (see index.ts).
 */

import { Geometry, Mesh, Shader, type Texture } from 'pixi.js';

const VERT = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
out vec2 vPos;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vPos = aPosition;
}
`;

const NOISE = /* glsl */ `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v;
}
vec2 hash2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
// Voronoi: x = distance to nearest feature, y = to second nearest.
vec2 voronoi(vec2 p) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return vec2(d1, d2);
}
`;

/** Finale searchlights: two cones from far above the stage, sweeping slowly. x/y = beam A/B. */
const BEAMS = /* glsl */ `
vec2 beams(vec2 sp, float t) {
  vec2 dv = sp - vec2(640.0, -520.0);
  float ang = atan(dv.x, dv.y);
  float dist = length(dv);
  float a1 = 0.36 * sin(t * 0.21);
  float a2 = -0.33 * sin(t * 0.16 + 1.9);
  float b1 = exp(-pow((ang - a1) / 0.05, 2.0)) + 0.6 * exp(-pow((ang - a1) / 0.012, 2.0));
  float b2 = exp(-pow((ang - a2) / 0.042, 2.0)) + 0.6 * exp(-pow((ang - a2) / 0.01, 2.0));
  float fall = 1.0 - smoothstep(500.0, 1500.0, dist);
  return vec2(b1, b2) * fall;
}
`;

/**
 * Seabed bake, base pass: gradient + normalised texture detail (or a
 * procedural pattern) and low-frequency mottling. The biome's floor art is
 * painted over it, then FINISH_FRAG lights and clamps the whole. Rendered
 * once per biome (per round) into a RenderTexture.
 */
const SEABED_FRAG = /* glsl */ `
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec3 uTexMean;
uniform float uTexStd;
uniform float uTexMix;
uniform vec2 uField;
uniform float uTile;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform float uDetail;
uniform float uChroma;
uniform float uStyle;
uniform float uSeed;
uniform vec3 uCrest;
uniform float uCrestMix;
${NOISE}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

// Procedural detail in -0.5..0.5 luminance units plus a hue offset.
vec4 procedural(vec2 w) {
  vec2 p = w / uTile * 4.0 + uSeed;
  float n = fbm(p * 0.7);
  if (uStyle < 0.5) {
    // Sand ripples.
    float r = sin((w.x * 0.55 + w.y) * 0.075 + n * 6.0 + fbm(p * 1.7) * 2.0);
    float grain = noise(w * 0.6) - 0.5;
    float r2 = sin((w.x * 0.3 - w.y) * 0.05 + n * 4.0 + 1.7);
    return vec4(vec3(0.07, 0.05, -0.01) * (0.6 + 0.4 * r), r * 0.14 + r2 * 0.05 + grain * 0.12 + (n - 0.5) * 0.3);
  } else if (uStyle < 1.5) {
    // Coral rubble: small voronoi pebbles.
    vec2 v = voronoi(p * 2.6);
    float peb = smoothstep(0.08, 0.0, v.y - v.x - 0.06);
    float body = 1.0 - smoothstep(0.18, 0.42, v.x);
    vec2 id = floor(p * 2.6);
    float tintSel = hash(id + 3.1);
    vec3 hue = tintSel > 0.7 ? vec3(0.12, -0.03, 0.05) : (tintSel > 0.45 ? vec3(0.1, 0.03, -0.04) : vec3(0.0));
    return vec4(hue * body, body * 0.12 - peb * 0.1 + (n - 0.5) * 0.3);
  } else if (uStyle < 2.5) {
    // Silt with sunken planks.
    float plank = smoothstep(0.03, 0.0, abs(fract(w.y / 46.0 + noise(vec2(w.x / 300.0, 0.0)) * 0.3) - 0.5) - 0.44);
    float grain = fbm(vec2(w.x * 0.02, w.y * 0.2)) - 0.5;
    float mask = smoothstep(0.48, 0.58, fbm(p * 0.5 + 3.0));
    float silt = sin(w.x * 0.02 + w.y * 0.045 + n * 5.0) * 0.06;
    return vec4(vec3(0.05, 0.02, -0.02) * mask, (n - 0.5) * 0.45 + silt + mask * (grain * 0.3 - plank * 0.32 + 0.06));
  }
  // Dark rock with cracks and glowing specks.
  vec2 v = voronoi(p * 1.4);
  float crack = smoothstep(0.06, 0.0, v.y - v.x);
  // Sparse, soft, round bioluminescent specks (one candidate per 18 px cell).
  vec2 sc = floor(w / 18.0);
  vec2 jit = 0.25 + 0.5 * hash2(sc + 7.3);
  float sd = length(fract(w / 18.0) - jit);
  float speck = smoothstep(0.15, 0.0, sd) * step(0.93, hash(sc + 1.9));
  speck *= 0.6 + 0.4 * hash(sc + 4.4);
  return vec4(vec3(-0.02, 0.06, 0.05) * speck * 3.0, (n - 0.5) * 0.4 - crack * 0.18 + speck * 0.42);
}

void main() {
  vec2 w = vPos;
  vec2 fp = w / uField;
  vec3 base = mix(uTop, uBottom, smoothstep(0.0, 1.0, fp.y));
  vec3 col = base;
  if (uHasTex > 0.5) {
    vec3 t = texture(uTex, w / uTile).rgb;
    // Luminance detail normalised to a common spread (0.1) so dark and bright
    // source textures read alike; soft-clipped so specks never pop.
    float dl = (luma(t) - luma(uTexMean)) * (0.1 / max(uTexStd, 0.02));
    dl = dl / (1.0 + abs(dl) * 2.5);
    vec3 dc = (t - uTexMean) - vec3(luma(t) - luma(uTexMean));
    col = base * (1.0 + dl * uDetail * 2.2) + dc * uChroma;
    // A touch of the texture's own colour at the floor's brightness.
    col = mix(col, t * (luma(base) / max(luma(uTexMean), 0.05)), uTexMix);
    // Duotone: crests warm (sand), troughs keep the water-tinted base.
    float k = 0.2 + 0.8 * smoothstep(-0.16, 0.14, dl);
    col = mix(col, mix(col, uCrest * (0.95 + dl * 0.5), k), uCrestMix);
  } else {
    vec4 pr = procedural(w);
    col = base * (1.0 + pr.a * uDetail * 1.3) + pr.rgb * uChroma * 2.0;
    float k = 0.25 + 0.6 * smoothstep(-0.3, 0.3, pr.a);
    col = mix(col, mix(col, uCrest * (0.95 + pr.a * 0.25), k), uCrestMix);
  }
  // Low-frequency mottling keeps big areas from looking flat.
  float m = fbm(w * 0.0045 + uSeed * 1.7);
  col *= 0.9 + 0.2 * m;
  // (Light, vignette, the luminance window and the sunken edge are applied
  // in the finish pass, after the biome's floor art is painted on top.)
  finalColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

/**
 * Seabed finish pass: samples the bake (base floor + the biome's painted
 * floor art), lights it (sun from above, radial vignette), soft-clips its
 * luminance into the biome's window, then sinks the edge and dimples the cell
 * corners. The window (uClamp = lo, loKnee, hiKnee, hi) keeps every pixel of
 * the floor art out of the actors' luminance band, however colourful it is.
 */
const FINISH_FRAG = /* glsl */ `
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform sampler2D uSrc;
uniform vec2 uField;
uniform float uEdge;
uniform float uVignette;
uniform vec4 uClamp;
uniform float uSeed;
${NOISE}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec2 w = vPos;
  vec2 fp = w / uField;
  vec3 col = texture(uSrc, vUV).rgb;
  // Sunlight from above: the top of the floor is a touch brighter.
  col *= 1.0 + 0.12 * (1.0 - smoothstep(0.0, 0.55, fp.y));
  // Deeper water: darker toward the corners (radial vignette).
  vec2 vq = (fp - 0.5) * vec2(1.0, uField.y / uField.x) * 2.0;
  col *= 1.0 - uVignette * smoothstep(0.25, 1.05, length(vq));
  // Luminance window: highlights roll off toward hi above hiKnee, shadows
  // toward lo below loKnee (exponential knees, hue kept).
  float l = luma(col);
  float t = l;
  if (l > uClamp.z) {
    float r = max(uClamp.w - uClamp.z, 0.001);
    t = uClamp.z + r * (1.0 - exp(-(l - uClamp.z) / r));
  }
  if (l < uClamp.y) {
    float r = max(uClamp.y - uClamp.x, 0.001);
    t = uClamp.y - r * (1.0 - exp(-(uClamp.y - l) / r));
  }
  col = l > 0.004 ? col * (t / l) : vec3(t);
  // Sunken edge: darken toward the rim.
  vec2 d = min(w, uField - w);
  float edge = min(d.x, d.y);
  col *= mix(uEdge, 1.0, smoothstep(0.0, 34.0, edge));
  // Faint dimples at cell corners hint at the grid without drawing one.
  vec2 cell = mod(w, 60.0);
  vec2 dc2 = min(cell, 60.0 - cell);
  col *= 1.0 - (1.0 - smoothstep(0.0, 4.0, length(dc2))) * 0.1;
  // Dither to avoid banding in the dark gradients.
  col += (hash(w * 1.37 + uSeed) - 0.5) / 255.0;
  finalColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

/**
 * Animated caustic light (additive). After joltz0r's classic tileable water
 * turbulence. Also draws the deep biomes' bioluminescent pools (two slowly
 * drifting noise fields, with the caustic pattern shimmering inside them)
 * and the finale's sonar ripple. Everything here sits UNDER the entities.
 */
const CAUSTIC_FRAG = /* glsl */ `
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform float uTime;
uniform vec3 uLight;
uniform float uStrength;
uniform vec2 uField;
uniform float uHurry;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
uniform float uGlow;
uniform float uRipple;
uniform float uBeam;
uniform vec3 uBeamA;
uniform vec3 uBeamB;
uniform vec2 uOrigin;
uniform vec3 uGlowEdge;
uniform float uGlowCentre;
uniform sampler2D uGlowMap;
uniform float uGlowMapK;
uniform float uShaft;
uniform vec3 uShaftCol;
${NOISE}
${BEAMS}
float caustic(vec2 uv, float t) {
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 2.0);
}
void main() {
  vec2 w = vPos;
  float c1 = caustic(w / 330.0 + vec2(0.0, uTime * 0.012), uTime * 0.38 + 23.0);
  float c2 = caustic(w / 215.0 + vec2(uTime * 0.01, 0.0) + 0.37, uTime * 0.31 + 7.0);
  float c = c1 * 0.62 + c2 * 0.38;
  // Light is strongest near the top of the field and fades a little lower down.
  float fade = mix(1.0, 0.55, smoothstep(0.0, 1.0, w.y / uField.y));
  // Keep caustics off the outer rim band.
  vec2 d = min(w, uField - w);
  float edge = smoothstep(0.0, 26.0, min(d.x, d.y));
  fade *= edge;
  vec3 col = uLight * c * uStrength * fade;
  col = mix(col, col * vec3(1.4, 0.7, 0.6), uHurry);
  if (uGlow > 0.0005) {
    // Bioluminescent pools: soft-edged blobs of light drifting across the
    // floor, brighter toward their hearts.
    vec2 q = w / 215.0;
    float a = fbm(q + vec2(uTime * 0.031, -uTime * 0.019));
    float b = fbm(q * 1.2 + vec2(-uTime * 0.024, uTime * 0.017) + 5.2);
    // (5-octave fbm clusters around 0.46 ± 0.14, so these thresholds are tight.)
    float pa = smoothstep(0.5, 0.58, a) * (0.7 + 0.3 * smoothstep(0.58, 0.72, a));
    float pb = smoothstep(0.52, 0.6, b) * (0.7 + 0.3 * smoothstep(0.6, 0.74, b));
    float breathe = 0.85 + 0.15 * sin(uTime * 0.85 + a * 7.0);
    // The caustic pattern shimmers inside the pools (living light).
    float shimmer = 0.7 + 0.6 * min(c, 1.0);
    // Where the actors play (the middle) the pools are dimmer and keep to
    // their own hues; the second colour turns to uGlowEdge toward the rim, so
    // e.g. violet light never sits under a violet fish in mid-board.
    vec2 cq = (w / uField - 0.5) * vec2(1.0, uField.y / uField.x) * 2.0;
    float rimK = smoothstep(0.7, 1.15, length(cq));
    vec3 gb = mix(uGlowB, uGlowEdge, rimK);
    vec3 pools = (uGlowA * pa + gb * pb * 0.8) * shimmer * breathe * mix(uGlowCentre, 1.0, rimK);
    col += pools * uGlow * mix(0.5, 1.0, edge);
  }
  if (uGlowMapK > 0.0005) {
    // The floor art's emissive map (lichen rings, vent mouths, fissures,
    // portholes) breathes, each patch on its own phase: living light.
    vec3 gm = texture(uGlowMap, w / uField).rgb;
    float ph = noise(w / 64.0 + 3.7) * 6.2832;
    float br = 0.55 + 0.45 * sin(uTime * 1.15 + ph);
    col += gm * br * uGlowMapK * edge;
  }
  if (uShaft > 0.0005) {
    // Light through gaps in the hull: slanted shafts that sway a little and
    // pulse, with dust drifting along them.
    float x = w.x + w.y * 0.42 + sin(uTime * 0.13) * 16.0;
    float id = floor(x / 170.0);
    float f = fract(x / 170.0);
    float on = step(0.28, hash(vec2(id, 4.1)));
    float cx = 0.5 + (hash(vec2(id, 9.7)) - 0.5) * 0.36;
    float wd = 0.06 + 0.07 * hash(vec2(id, 2.3));
    float band = exp(-pow((f - cx) / wd, 2.0)) + 0.35 * exp(-pow((f - cx) / (wd * 2.6), 2.0));
    float pulse = 0.6 + 0.4 * sin(uTime * (0.4 + 0.5 * hash(vec2(id, 1.3))) + id * 2.1);
    float dust = 0.6 + 0.4 * noise(vec2(x * 0.05, w.y * 0.02 - uTime * 0.35));
    float fadeY = mix(1.0, 0.45, w.y / uField.y);
    col += uShaftCol * band * on * pulse * dust * fadeY * uShaft * edge;
  }
  if (uRipple > 0.0005) {
    // Finale sonar: a ring of light sweeps out from the centre every 5 s.
    vec2 cp = w - uField * 0.5;
    float r = length(cp);
    float ph = mod(uTime, 5.0) / 5.0;
    float R = ph * 720.0;
    float ring = exp(-pow((r - R) / 26.0, 2.0)) * (1.0 - ph) * (1.0 - ph);
    float wob = 0.75 + 0.25 * sin(atan(cp.y, cp.x) * 6.0 + uTime * 1.3);
    col += mix(uGlowA, uGlowB, 0.5 + 0.5 * sin(uTime * 0.6)) * ring * wob * uRipple * edge;
  }
  if (uBeam > 0.0005) {
    // The finale's searchlights land on the floor (the same beams as in post,
    // which are masked over the arena): light under the actors, never over them.
    vec2 b = beams(w + uOrigin, uTime);
    float grain = 0.75 + 0.5 * min(c, 1.0);
    col += (uBeamA * b.x + uBeamB * b.y * 0.85) * grain * uBeam * mix(0.4, 1.0, edge);
  }
  finalColor = vec4(col, 0.0);
}
`;

/**
 * Screen-space light in `post` (additive): slanted sun shafts, and in the
 * finale two slow sweeping beams from far above. Over the arena everything
 * is scaled by uInside so the actors are never washed out.
 */
const RAYS_FRAG = /* glsl */ `
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform float uTime;
uniform vec3 uLight;
uniform float uStrength;
uniform vec4 uArena;
uniform float uInside;
uniform float uBeam;
uniform vec3 uBeamA;
uniform vec3 uBeamB;
float h1(float x) { return fract(sin(x * 91.17) * 43758.5453); }
float n1(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(h1(i), h1(i + 1.0), u);
}
${BEAMS}
void main() {
  vec2 w = vPos;
  // Over the arena (soft edge hidden under the rim) the light is scaled down.
  vec2 lo = smoothstep(uArena.xy - 4.0, uArena.xy + 22.0, w);
  vec2 hi = 1.0 - smoothstep(uArena.xy + uArena.zw - 22.0, uArena.xy + uArena.zw + 4.0, w);
  float inside = lo.x * lo.y * hi.x * hi.y;
  float x = w.x + w.y * 0.36;
  float rays = pow(n1(x * 0.010 + uTime * 0.045), 3.0);
  rays += 0.7 * pow(n1(x * 0.024 + 17.0 - uTime * 0.07), 4.0);
  rays += 0.45 * pow(n1(x * 0.047 + 3.0 + uTime * 0.1), 5.0);
  // Gentle shimmer along the shafts.
  rays *= 0.85 + 0.15 * sin(w.y * 0.012 - uTime * 0.8 + x * 0.003);
  float fade = 1.0 - smoothstep(-60.0, 700.0, w.y);
  fade *= fade;
  vec3 c = uLight * rays * fade * uStrength * mix(1.0, uInside, inside);
  if (uBeam > 0.0005) {
    // Finale searchlights: full strength around the arena, only a faint haze
    // over it (they land on the floor in the caustics layer instead).
    vec2 b = beams(w, uTime);
    vec2 dv = w - vec2(640.0, -520.0);
    float grain = 0.7 + 0.3 * n1(length(dv) * 0.018 - uTime * 0.9);
    // The accent beam (magenta) stays off the board entirely; the cyan one
    // only grazes it.
    c += (uBeamA * b.x * mix(1.0, 0.1, inside) + uBeamB * b.y * 0.85 * (1.0 - inside)) * grain * uBeam;
  }
  finalColor = vec4(c, 0.0);
}
`;

/**
 * Glow beyond the arena (background layer, behind the panels and the floor):
 * a corona hugging the arena rectangle. In the finale it ripples like an
 * aurora: curtains of cyan and violet travelling around the rim.
 */
const CORONA_FRAG = /* glsl */ `
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform float uTime;
uniform vec4 uArena;
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uStrength;
uniform float uAurora;
float h1(float x) { return fract(sin(x * 91.17) * 43758.5453); }
float n1(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(h1(i), h1(i + 1.0), u);
}
void main() {
  vec2 w = vPos;
  vec2 cen = uArena.xy + uArena.zw * 0.5;
  vec2 hs = uArena.zw * 0.5;
  vec2 q = abs(w - cen) - hs;
  // Signed distance to the arena rectangle (positive outside).
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float out1 = max(sd, 0.0);
  // Angle around the arena (periodic, so the travelling ripples have no seam).
  vec2 p = w - cen;
  float th = atan(p.y * hs.x / hs.y, p.x);
  float wave = 0.5 + 0.5 * sin(th * 7.0 - uTime * 0.9) * sin(th * 3.0 + uTime * 0.37);
  float curtain = 0.5 + 0.5 * sin(th * 23.0 + uTime * 0.8 + sin(th * 5.0 - uTime * 0.45) * 2.0);
  curtain *= curtain;
  float reach = 22.0 + 60.0 * uAurora * (0.4 + 0.6 * wave) + 30.0 * curtain * uAurora;
  float glow = exp(-out1 / reach) * step(-2.0, sd);
  float k = mix(1.0, 0.45 + 0.9 * wave + 0.5 * curtain, uAurora);
  vec3 col = mix(uColA, uColB, uAurora * (0.5 + 0.5 * sin(th * 2.0 - uTime * 0.25)));
  // Tall aurora curtains rising from the top edge into the strip above.
  float top = uArena.y - w.y;
  float curtains = uAurora * smoothstep(0.0, 6.0, top) * exp(-top / 120.0)
    * pow(n1(w.x * 0.013 + uTime * 0.22 + sin(w.y * 0.03 + uTime * 0.7) * 0.4), 3.0);
  col = col * glow * k * uStrength + mix(uColB, uColA, n1(w.x * 0.003 + uTime * 0.05)) * curtains * uStrength * 0.9;
  finalColor = vec4(col, 0.0);
}
`;

export type UniformValues = Record<string, { value: unknown; type: string }>;

export function quadGeometry(x: number, y: number, w: number, h: number): Geometry {
  return new Geometry({
    attributes: {
      aPosition: [x, y, x + w, y, x + w, y + h, x, y + h],
      aUV: [0, 0, 1, 0, 1, 1, 0, 1],
    },
    indexBuffer: [0, 1, 2, 0, 2, 3],
  });
}

export function makeQuadMesh(
  fragment: string,
  rect: { x: number; y: number; w: number; h: number },
  uniforms: UniformValues,
  textures: Record<string, Texture> = {},
): Mesh<Geometry, Shader> {
  const resources: Record<string, unknown> = { envUniforms: uniforms };
  for (const [k, t] of Object.entries(textures)) resources[k] = t.source;
  const shader = Shader.from({ gl: { vertex: VERT, fragment, name: 'env-quad' }, resources });
  return new Mesh({ geometry: quadGeometry(rect.x, rect.y, rect.w, rect.h), shader });
}

export const FRAG = { seabed: SEABED_FRAG, finish: FINISH_FRAG, caustic: CAUSTIC_FRAG, rays: RAYS_FRAG, corona: CORONA_FRAG };
