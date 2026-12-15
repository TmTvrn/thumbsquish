/**
 * src/render/env/index.ts — environment: background vista, full-bleed water,
 * seabed floor, animated caustics, god rays, ambient motes, decor props,
 * biome crossfades and the springy arena rim.
 *
 * Owner: environment agent (src/render/env/**, tools/process-art.mjs,
 * public/assets/img/**).
 *
 * Layers used
 *   background  water gradient (fills the letterbox), vista art, depth
 *               vignette, corona / aurora beyond the arena, distant fish,
 *               decor props (behind the arena and panel glass), rising motes
 *   seabed      baked floor per round (RenderTexture: base floor + the biome's
 *               painted floor art, see floorart.ts), hurry tint, springy rim
 *               (with a halo and, in the finale, circling bioluminescent trim)
 *   caustics    animated caustic light + bioluminescent pools + breathing
 *               floor lichen + hull light shafts + finale sonar ripple (one
 *               low-res RenderTexture, additive), vent plumes and drifting
 *               plankton
 *   post        god rays / finale sweeping beams (screen space, low-res
 *               RenderTexture, additive)
 *
 * Readability: every floor stays out of the entities' luminance band (see
 * biomes.ts) and low contrast; caustics, pools and plankton are additive and
 * sit under the entities. The only env light above the actors is the rays in
 * post, and over the arena it is scaled down (`rayInside`) so it never washes
 * out or desaturates an actor.
 *
 * Escalation: shallows (warm sun on sand, shells, kelp shadows) → reef (coral
 * gardens, rippled sand, dappled light) → wreck (deck planks, rusted plates,
 * portholes, light shafts through the hull, murk) → abyss (dark rock, vents,
 * breathing lichen and bioluminescent pools). The last round of a lap
 * (Abyssal Finale) adds the FINALE layer on top.
 *
 * Biome change (state.biome): the new biome's vista and floor fade in over
 * the old ones (TRANSITION seconds), decor crossfades, and every colour /
 * strength (caustics, rays, motes, rim) blends smoothly.
 *
 * Images are optional: every `vista_*`, `seabed_*` and `decor_*` has a
 * procedural fallback. On a non-WebGL renderer the shader effects fall back
 * to plain sprites (no caustics / rays).
 */

import { Container, Graphics, RenderTexture, RendererType, Sprite, Texture } from 'pixi.js';
import { BIOMES, FIELD_H, FIELD_W, FIELD_X, FIELD_Y, ROUND_COUNT, VIEW_H, VIEW_W } from '../../sim/constants';
import type { WallSide } from '../../sim/events';
import type { BiomeId, GameState } from '../../sim/types';
import type { RenderContext, RenderModule } from '../context';
import { DECOR_NAMES, FINALE, LOOKS, decorFor, lookFor, visitOf, type BiomeLook } from './biomes';
import { createDecorSet, decorTexture, type DecorSet } from './decor';
import { buildFloorArt, type FloorArt } from './floorart';
import { createRim } from './rim';
import { createSeabedBake, type SeabedBake } from './seabed';
import { FRAG, makeQuadMesh, quadGeometry } from './shaders';
import { canvasTexture, fishSilhouette, lerp, lerpColor, makeRng, rgb01, smoothstep, softDot } from './util';
import { vistaTexture } from './vista';

const TRANSITION = 1.8;

interface Slot {
  biome: BiomeId;
  /** Biome + visit (the second visit of a biome in a lap has its own look). */
  key: string;
  look: BiomeLook;
  k: number;
  ready: boolean;
  vista: Sprite;
  seabed: SeabedBake;
  decor: DecorSet | null;
  art: FloorArt | null;
  dead: boolean;
}

const COLOR_KEYS = [
  'caustic', 'rays', 'mote', 'mote2', 'rim', 'rimLight', 'rimDark', 'waterTop', 'waterBottom', 'fog', 'glowA', 'glowB', 'coronaColor',
  'glowEdge', 'shaftColor',
] as const;
const NUM_KEYS = [
  'causticStrength', 'rayStrength', 'rayInside', 'moteAlpha', 'moteCount', 'plankton', 'planktonAlpha', 'planktonSize',
  'glowStrength', 'rimGlow', 'corona', 'vignette', 'glowCentre', 'shaft',
] as const;

type Look = Pick<BiomeLook, (typeof COLOR_KEYS)[number] | (typeof NUM_KEYS)[number]>;

function pickLook(l: BiomeLook): Look {
  const out = {} as Look;
  for (const key of COLOR_KEYS) out[key] = l[key];
  for (const key of NUM_KEYS) out[key] = l[key];
  return out;
}

const lookCache = new Map<string, Look>();
/** The (immutable) blendable look of a biome visit, cached so the per-frame blend allocates nothing. */
function lookOf(key: string, biome: BiomeId, visit: number): Look {
  let l = lookCache.get(key);
  if (!l) {
    l = pickLook(lookFor(biome, visit));
    lookCache.set(key, l);
  }
  return l;
}
const keyOf = (biome: BiomeId, visit: number): string => (visit ? `${biome}:${visit}` : biome);

function blendLook(out: Look, a: Look, b: Look, k: number): void {
  for (const key of COLOR_KEYS) out[key] = lerpColor(a[key], b[key], k);
  for (const key of NUM_KEYS) out[key] = lerp(a[key], b[key], k);
}

const MOTES = 120;
const PLANKTON = 90;
/** Vent plume puffs (abyss floor): per vent, and in all. */
const PUFFS_PER_VENT = 6;
const PUFFS = 24;

/** The last round of each lap is the finale. */
function isFinale(round: number): boolean {
  return round > 0 && round % ROUND_COUNT === 0;
}

/** Soft radial vignette (white alpha; tinted dark). */
function vignetteTexture() {
  return canvasTexture(320, 180, (g) => {
    const grd = g.createRadialGradient(160, 90, 40, 160, 90, 200);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 320, 180);
  });
}

export async function createEnv(ctx: RenderContext): Promise<RenderModule> {
  const renderer = ctx.app.renderer;
  const useShader = renderer.type === RendererType.WEBGL;

  // ------------------------------------------------------------ containers
  const bgRoot = new Container({ label: 'env.background' });
  const water = new Graphics();
  const vistaLayer = new Container({ label: 'env.vista' });
  const vistaShade = new Graphics();
  // Depth vignette over the vista (deeper biomes, darker edges).
  const vistaVignette = new Sprite(vignetteTexture());
  vistaVignette.tint = 0x01060c;
  // Corona / aurora beyond the arena (behind the floor and the panels).
  const coronaSprite = new Sprite();
  coronaSprite.blendMode = 'add';
  coronaSprite.visible = false;
  const fishLayer = new Container({ label: 'env.fish' });
  const decorLayer = new Container({ label: 'env.decor' });
  const moteLayer = new Container({ label: 'env.motes' });
  bgRoot.addChild(water, vistaLayer, vistaShade, vistaVignette, fishLayer, decorLayer, coronaSprite, moteLayer);
  ctx.layers.background.addChild(bgRoot);

  const seabedRoot = new Container({ label: 'env.seabed' });
  const floorLayer = new Container({ label: 'env.floor' });
  const hurryTint = new Graphics().rect(0, 0, FIELD_W, FIELD_H).fill(0xff3b2e);
  hurryTint.alpha = 0;
  const rim = createRim();
  seabedRoot.addChild(floorLayer, hurryTint, rim.root);
  ctx.layers.seabed.addChild(seabedRoot);

  const causticRoot = new Container({ label: 'env.caustics' });
  const causticSprite = new Sprite();
  causticSprite.blendMode = 'add';
  const snowLayer = new Container({ label: 'env.snow' });
  causticRoot.addChild(causticSprite, snowLayer);
  ctx.layers.caustics.addChild(causticRoot);

  const raysRoot = new Container({ label: 'env.rays' });
  const raysSprite = new Sprite();
  raysSprite.blendMode = 'add';
  raysRoot.addChild(raysSprite);
  ctx.layers.post.addChild(raysRoot);

  // ------------------------------------------------------------ shader effects
  let causticRT: RenderTexture | null = null;
  let raysRT: RenderTexture | null = null;
  let coronaRT: RenderTexture | null = null;
  const causticMesh = useShader
    ? makeQuadMesh(FRAG.caustic, { x: 0, y: 0, w: FIELD_W, h: FIELD_H }, {
        uTime: { value: 0, type: 'f32' },
        uLight: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        uStrength: { value: 0.2, type: 'f32' },
        uField: { value: new Float32Array([FIELD_W, FIELD_H]), type: 'vec2<f32>' },
        uHurry: { value: 0, type: 'f32' },
        uGlowA: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' },
        uGlowB: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' },
        uGlow: { value: 0, type: 'f32' },
        uRipple: { value: 0, type: 'f32' },
        uBeam: { value: 0, type: 'f32' },
        uBeamA: { value: new Float32Array(rgb01(FINALE.beamColor)), type: 'vec3<f32>' },
        uBeamB: { value: new Float32Array(rgb01(FINALE.floorBeamB)), type: 'vec3<f32>' },
        uOrigin: { value: new Float32Array([FIELD_X, FIELD_Y]), type: 'vec2<f32>' },
        uGlowEdge: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' },
        uGlowCentre: { value: 1, type: 'f32' },
        uGlowMapK: { value: 0, type: 'f32' },
        uShaft: { value: 0, type: 'f32' },
        uShaftCol: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
      }, { uGlowMap: Texture.WHITE })
    : null;
  const raysMesh = useShader
    ? makeQuadMesh(FRAG.rays, { x: 0, y: 0, w: VIEW_W, h: VIEW_H }, {
        uTime: { value: 0, type: 'f32' },
        uLight: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        uStrength: { value: 0.1, type: 'f32' },
        uArena: { value: new Float32Array([FIELD_X, FIELD_Y, FIELD_W, FIELD_H]), type: 'vec4<f32>' },
        uInside: { value: 0.3, type: 'f32' },
        uBeam: { value: 0, type: 'f32' },
        uBeamA: { value: new Float32Array(rgb01(FINALE.beamColor)), type: 'vec3<f32>' },
        uBeamB: { value: new Float32Array(rgb01(FINALE.accent)), type: 'vec3<f32>' },
      })
    : null;
  const coronaMesh = useShader
    ? makeQuadMesh(FRAG.corona, { x: 0, y: 0, w: VIEW_W, h: VIEW_H }, {
        uTime: { value: 0, type: 'f32' },
        uArena: { value: new Float32Array([FIELD_X, FIELD_Y, FIELD_W, FIELD_H]), type: 'vec4<f32>' },
        uColA: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        uColB: { value: new Float32Array(rgb01(FINALE.accent)), type: 'vec3<f32>' },
        uStrength: { value: 0, type: 'f32' },
        uAurora: { value: 0, type: 'f32' },
      })
    : null;
  const coronaU = coronaMesh ? (coronaMesh.shader!.resources as any).envUniforms.uniforms : null;
  const causticU = causticMesh ? (causticMesh.shader!.resources as any).envUniforms.uniforms : null;
  const causticRes = causticMesh ? (causticMesh.shader!.resources as any) : null;
  /** Emissive map currently bound to the caustics pass (floor art of the visible biome). */
  let glowMapTex: Texture | null = null;
  const raysU = raysMesh ? (raysMesh.shader!.resources as any).envUniforms.uniforms : null;

  // ------------------------------------------------------------ state
  const slots: Slot[] = [];
  let target: string | null = null;
  let targetLook: Look | null = null;
  const look: Look = pickLook(LOOKS.shallows);
  let lookFrom: Look = pickLook(LOOKS.shallows);
  let lookK = 1;
  let hurryAmt = 0;
  /** Finale layer (0..1), eased in/out when the round changes. */
  let finaleK = isFinale(ctx.getState().round) ? 1 : 0;
  let layoutDirty = true;
  let floorRes = 0;

  ctx.appEvents.on('resize', () => (layoutDirty = true));

  function floorResolution(): number {
    return Math.min(3, Math.max(1, Math.ceil(ctx.view.dpr * ctx.view.scale * 4) / 4));
  }

  // ------------------------------------------------------------ slots
  async function makeSlot(biome: BiomeId, visit: number): Promise<Slot> {
    const lk = lookFor(biome, visit);
    const vista = new Sprite();
    vista.anchor.set(0.5);
    vista.tint = lk.vistaTint;
    const seabed = createSeabedBake(renderer, lk, useShader);
    const slot: Slot = { biome, key: keyOf(biome, visit), look: lk, k: 0, ready: false, vista, seabed, decor: null, art: null, dead: false };
    const res = floorResolution();
    seabed.bake(null, res); // procedural right away; the texture and floor art replace it below
    // The floor art is laid out per round, so the two rounds of a biome differ.
    const [vtex, stex, decor, art] = await Promise.all([
      vistaTexture(ctx.assets, biome),
      ctx.assets.get(`seabed_${biome}`),
      createDecorSet(ctx.assets, biome, lk, decorFor(biome, visit)),
      buildFloorArt(ctx.assets, biome, ctx.getState().round, visit),
    ]);
    if (slot.dead) {
      decor.destroy();
      art?.destroy();
      return slot;
    }
    vista.texture = vtex;
    slot.art = art;
    if (stex || art) seabed.bake(stex, floorResolution(), art?.tex);
    slot.decor = decor;
    slot.ready = true;
    layoutDirty = true;
    return slot;
  }

  function attach(slot: Slot): void {
    vistaLayer.addChild(slot.vista);
    floorLayer.addChild(slot.seabed.sprite);
    if (slot.decor) decorLayer.addChild(slot.decor.root);
  }

  function destroySlot(slot: Slot): void {
    slot.dead = true;
    slot.vista.destroy();
    slot.seabed.destroy();
    slot.decor?.destroy();
    if (slot.art && causticRes && glowMapTex === slot.art.glow) {
      causticRes.uGlowMap = Texture.WHITE.source;
      glowMapTex = null;
    }
    slot.art?.destroy();
    slot.art = null;
  }

  async function setBiome(biome: BiomeId, visit: number, instant: boolean): Promise<void> {
    const key = keyOf(biome, visit);
    target = key;
    targetLook = lookOf(key, biome, visit);
    lookFrom = { ...look };
    lookK = instant ? 1 : 0;
    if (instant) blendLook(look, lookFrom, targetLook, 1);
    const slot = await makeSlot(biome, visit);
    if (slot.dead) return;
    if (target !== key) {
      // Superseded while loading.
      destroySlot(slot);
      return;
    }
    slot.k = instant ? 1 : 0;
    slots.push(slot);
    attach(slot);
    slot.vista.alpha = slot.k;
    slot.seabed.sprite.alpha = slot.k;
    if (slot.decor) slot.decor.root.alpha = slot.k;
  }

  // Preload every biome's art so round changes crossfade without a hitch.
  void (async () => {
    await ctx.assets.ready;
    const names = BIOMES.flatMap((b) => [`vista_${b}`, `seabed_${b}`]);
    await ctx.assets.load(names);
    await Promise.all(DECOR_NAMES.map((n) => decorTexture(ctx.assets, n)));
  })();

  const initial = ctx.getState();
  await setBiome(initial.biome, visitOf(initial.biome, initial.round), true);

  // ------------------------------------------------------------ motes and fish
  const rng = makeRng(424242);
  interface Mote {
    s: Sprite;
    x: number;
    y: number;
    speed: number;
    ph: number;
    size: number;
    tw: number;
  }
  // Pools are allocated once; the biome look decides how many are lit (the
  // boundary sprite fades, so count changes blend smoothly).
  const motes: Mote[] = [];
  for (let i = 0; i < MOTES; i++) {
    const s = new Sprite(softDot());
    s.anchor.set(0.5);
    moteLayer.addChild(s);
    motes.push({ s, x: rng() * VIEW_W, y: rng() * VIEW_H, speed: 6 + rng() * 18, ph: rng() * 6.28, size: 2 + rng() * 5, tw: 0.6 + rng() * 1.6 });
  }
  // Plankton / silt over the floor (caustics layer: under every entity).
  const snow: Mote[] = [];
  for (let i = 0; i < PLANKTON; i++) {
    const s = new Sprite(softDot());
    s.anchor.set(0.5);
    s.blendMode = 'add';
    snowLayer.addChild(s);
    snow.push({ s, x: rng() * FIELD_W, y: rng() * FIELD_H, speed: 3 + rng() * 7, ph: rng() * 6.28, size: 0.6 + rng() * 0.8, tw: 0.5 + rng() * 1.4 });
  }

  // Plumes of warm mineral water from the abyss vents (caustics layer, additive).
  const puffs: Array<{ s: Sprite; ph: number; life: number; drift: number }> = [];
  for (let i = 0; i < PUFFS; i++) {
    const s = new Sprite(softDot());
    s.anchor.set(0.5);
    s.blendMode = 'add';
    s.visible = false;
    snowLayer.addChild(s);
    puffs.push({ s, ph: (i % PUFFS_PER_VENT) / PUFFS_PER_VENT, life: 2.4 + rng() * 0.8, drift: (rng() - 0.5) * 14 });
  }

  const school: Array<{ s: Sprite; ox: number; oy: number; ph: number }> = [];
  let schoolX = -260;
  let schoolY = 180;
  let schoolDir = 1;
  for (let i = 0; i < 11; i++) {
    const s = new Sprite(fishSilhouette());
    s.anchor.set(0.5);
    const k = 0.35 + rng() * 0.25;
    s.scale.set(k);
    fishLayer.addChild(s);
    school.push({ s, ox: (rng() - 0.5) * 140, oy: (rng() - 0.5) * 56, ph: rng() * 6.28 });
  }

  // ------------------------------------------------------------ events
  const SIDE_FROM_DIR = (x: number, y: number): WallSide => (y < 0 ? 'top' : x > 0 ? 'right' : y > 0 ? 'bottom' : 'left');
  const offs = [
    ctx.events.on('wallThump', (e) => rim.thump(e.side, e.pos, 1)),
    ctx.events.on('impact', (e) => {
      if (e.wall) rim.thump(e.side ?? SIDE_FROM_DIR(e.dir.x, e.dir.y), e.pos, 0.6);
    }),
    ctx.events.on('explode', (e) => {
      const reach = (e.radius + 0.5) * 60;
      const s = e.radius === 2 ? 1.1 : 0.7;
      if (e.pos.y < reach) rim.thump('top', e.pos, s);
      if (FIELD_H - e.pos.y < reach) rim.thump('bottom', e.pos, s);
      if (e.pos.x < reach) rim.thump('left', e.pos, s);
      if (FIELD_W - e.pos.x < reach) rim.thump('right', e.pos, s);
    }),
    ctx.events.on('capture', () => rim.flash(1)),
    ctx.events.on('jewelsComplete', () => rim.flash(1.2)),
    ctx.events.on('roundClear', () => rim.flash(0.8)),
    ctx.appEvents.on('sourceReset', () => rim.reset()),
  ];

  // ------------------------------------------------------------ layout
  function layout(): void {
    const v = ctx.view.visible;
    // Bleed beyond the visible rect so camera shake / zoom never shows an edge.
    const bleed = 60;
    const x = v.x - bleed, y = v.y - bleed, w = v.w + bleed * 2, h = v.h + bleed * 2;
    water.clear();
    const bands = 32;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      water.rect(x, y + (h * i) / bands, w, h / bands + 1).fill(lerpColor(look.waterTop, look.waterBottom, k));
    }
    // Vista: cover the visible area, centred on the stage.
    for (const s of slots) {
      const tex = s.vista.texture;
      if (!tex || tex === Texture.EMPTY) continue;
      const k = Math.max(w / tex.width, h / tex.height, VIEW_W / tex.width, VIEW_H / tex.height) * 1.02;
      s.vista.scale.set(k);
      s.vista.position.set(v.x + v.w / 2, v.y + v.h / 2);
    }
    for (const s of slots) s.decor?.layout(v);
    // A gentle shade so the panel glass and HUD read over the vista.
    vistaShade.clear();
    vistaShade.rect(x, y, w, h).fill({ color: 0x020a12, alpha: 0.16 });
    vistaShade.rect(x, VIEW_H - 120, w, h).fill({ color: 0x020a12, alpha: 0.1 });
    vistaVignette.position.set(x, y);
    vistaVignette.width = w;
    vistaVignette.height = h;

    // Rebake floors if the resolution changed noticeably.
    const res = floorResolution();
    if (Math.abs(res - floorRes) > 0.2) {
      floorRes = res;
      for (const s of slots) {
        if (!s.ready) continue;
        const tex = ctx.assets.texture(`seabed_${s.biome}`);
        s.seabed.bake(tex, res, s.art?.tex);
      }
    }

    if (useShader) {
      const cres = Math.min(0.8, Math.max(0.4, 0.42 * ctx.view.dpr * ctx.view.scale));
      if (!causticRT || Math.abs(causticRT.source.resolution - cres) > 0.05) {
        causticRT?.destroy(true);
        causticRT = RenderTexture.create({ width: FIELD_W, height: FIELD_H, resolution: cres });
        causticSprite.texture = causticRT;
      }
      const rw = Math.ceil(v.w + 4), rh = Math.ceil(v.h + 4);
      if (!raysRT || raysRT.width !== rw || raysRT.height !== rh) {
        raysRT?.destroy(true);
        raysRT = RenderTexture.create({ width: rw, height: rh, resolution: 0.3 });
        raysSprite.texture = raysRT;
        raysMesh!.geometry = quadGeometry(v.x - 2, v.y - 2, rw, rh);
      }
      raysSprite.position.set(v.x - 2, v.y - 2);
      if (!coronaRT || coronaRT.width !== rw || coronaRT.height !== rh) {
        coronaRT?.destroy(true);
        coronaRT = RenderTexture.create({ width: rw, height: rh, resolution: 0.35 });
        coronaSprite.texture = coronaRT;
        coronaMesh!.geometry = quadGeometry(v.x - 2, v.y - 2, rw, rh);
      }
      coronaSprite.position.set(v.x - 2, v.y - 2);
    }
  }

  function setRgb(arr: Float32Array, c: number): void {
    arr[0] = ((c >> 16) & 255) / 255;
    arr[1] = ((c >> 8) & 255) / 255;
    arr[2] = (c & 255) / 255;
  }

  // ------------------------------------------------------------ update
  let lastWaterKey = '';
  let lastFxKey = '';

  return {
    update(dt: number, state: Readonly<GameState>) {
      const wdt = ctx.time.worldDt;
      const t = ctx.time.world;

      const visit = visitOf(state.biome, state.round);
      if (keyOf(state.biome, visit) !== target) void setBiome(state.biome, visit, false);

      // Transition progress (real time so it also completes while held).
      const top = slots[slots.length - 1];
      if (top && top.k < 1) {
        top.k = Math.min(1, top.k + dt / TRANSITION);
        const e = smoothstep(0, 1, top.k);
        top.vista.alpha = e;
        top.seabed.sprite.alpha = e;
        if (top.decor) top.decor.root.alpha = e;
        for (const s of slots) if (s !== top && s.decor) s.decor.root.alpha = Math.min(s.decor.root.alpha, 1 - e);
        lookK = top.k;
        if (top.k >= 1) {
          while (slots.length > 1) destroySlot(slots.shift()!);
        }
      }
      if (lookK <= 1 && targetLook) {
        blendLook(look, lookFrom, targetLook, smoothstep(0, 1, Math.min(1, lookK)));
      }
      const waterKey = `${look.waterTop}|${look.waterBottom}`;
      if (layoutDirty || waterKey !== lastWaterKey) {
        layout();
        layoutDirty = false;
        lastWaterKey = waterKey;
      }

      // Hurry: the floor flushes warm and the rim pulses.
      hurryAmt = Math.max(0, Math.min(1, hurryAmt + (state.hurry ? dt : -dt) * 1.5));
      hurryTint.alpha = hurryAmt * (0.05 + 0.05 * Math.sin(t * 5));

      // Finale layer eases in over ~2 s (real time, so it settles during holds).
      const finTarget = isFinale(state.round) ? 1 : 0;
      if (finaleK !== finTarget) finaleK = finTarget > finaleK ? Math.min(1, finaleK + dt * 0.5) : Math.max(0, finaleK - dt * 0.5);
      const fin = smoothstep(0, 1, finaleK);

      vistaVignette.alpha = look.vignette + fin * 0.12;

      const low = ctx.getApp().quality === 'low';
      rim.update(
        wdt,
        t,
        {
          band: look.rim,
          light: look.rimLight,
          dark: look.rimDark,
          glow: lerp(look.rimGlow, FINALE.rimGlow, fin),
          finale: fin,
          accent: FINALE.accent,
          accent2: FINALE.accent2,
        },
        hurryAmt,
        low,
      );
      for (const s of slots) s.decor?.update(wdt, t);

      // Caustics + pools, rays + beams, corona (shader → low-res render
      // textures). Frozen world time (pause, card hold) with a settled look
      // needs no re-render.
      const glow = look.glowStrength + fin * FINALE.glowBoost;
      const coronaS = lerp(look.corona, FINALE.corona, fin);
      // The floor art's emissive map: from whichever slot shows most (the new
      // floor fades in over the old one).
      const topA = top ? top.seabed.sprite.alpha : 1;
      let mapSlot: Slot | null = null;
      let mapV = 0;
      for (const s of slots) {
        const v = s === top ? topA : 1 - topA;
        if (s.art?.glow && v > mapV) {
          mapSlot = s;
          mapV = v;
        }
      }
      const mapTex = mapSlot?.art?.glow ?? null;
      if (causticRes && mapTex !== glowMapTex) {
        causticRes.uGlowMap = (mapTex ?? Texture.WHITE).source;
        glowMapTex = mapTex;
      }
      const lichenK = mapSlot ? mapSlot.look.lichen * mapV * (1 + FINALE.lichenBoost * fin) : 0;
      const fxKey = `${t}|${look.caustic}|${look.rays}|${look.causticStrength}|${look.rayStrength}|${hurryAmt}|${glow}|${fin}|${coronaS}|${lichenK}|${look.shaft}|${glowMapTex?.uid}|${causticRT?.uid}|${raysRT?.uid}|${coronaRT?.uid}`;
      const fxDirty = fxKey !== lastFxKey;
      lastFxKey = fxKey;
      if (fxDirty && causticMesh && causticRT) {
        causticU.uTime = t;
        setRgb(causticU.uLight as Float32Array, look.caustic);
        causticU.uStrength = look.causticStrength;
        causticU.uHurry = hurryAmt * 0.6;
        setRgb(causticU.uGlowA as Float32Array, look.glowA);
        setRgb(causticU.uGlowB as Float32Array, fin > 0 ? lerpColor(look.glowB, FINALE.glowB, fin) : look.glowB);
        setRgb(causticU.uGlowEdge as Float32Array, fin > 0 ? lerpColor(look.glowEdge, FINALE.glowEdge, fin) : look.glowEdge);
        causticU.uGlowCentre = lerp(look.glowCentre, FINALE.glowCentre, fin);
        causticU.uGlow = glow;
        causticU.uGlowMapK = lichenK;
        causticU.uShaft = look.shaft;
        setRgb(causticU.uShaftCol as Float32Array, look.shaftColor);
        causticU.uRipple = FINALE.ripple * fin;
        causticU.uBeam = FINALE.floorBeam * fin;
        renderer.render({ container: causticMesh, target: causticRT, clear: true, clearColor: [0, 0, 0, 0] });
      }
      if (fxDirty && raysMesh && raysRT) {
        raysU.uTime = t;
        setRgb(raysU.uLight as Float32Array, look.rays);
        raysU.uStrength = look.rayStrength;
        raysU.uInside = look.rayInside;
        raysU.uBeam = FINALE.beam * fin;
        renderer.render({ container: raysMesh, target: raysRT, clear: true, clearColor: [0, 0, 0, 0] });
      }
      coronaSprite.visible = !!coronaMesh && coronaS > 0.005;
      if (fxDirty && coronaSprite.visible && coronaRT) {
        coronaU.uTime = t;
        setRgb(coronaU.uColA as Float32Array, fin > 0 ? lerpColor(look.coronaColor, FINALE.accent2, fin) : look.coronaColor);
        coronaU.uStrength = coronaS;
        coronaU.uAurora = fin;
        renderer.render({ container: coronaMesh!, target: coronaRT, clear: true, clearColor: [0, 0, 0, 0] });
      }

      // Motes rising through the water behind everything.
      const v = ctx.view.visible;
      const moteN = (low ? 0.5 : 1) * lerp(look.moteCount, Math.max(look.moteCount, FINALE.moteCount), fin);
      const moteC2 = fin > 0.001 ? lerpColor(look.mote2, FINALE.accent, fin * 0.6) : look.mote2;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const on = Math.min(1, Math.max(0, moteN - i));
        m.s.visible = on > 0;
        if (!m.s.visible) continue;
        m.y -= m.speed * wdt;
        if (m.y < v.y - 20) {
          m.y = v.y + v.h + 20;
          m.x = v.x + rng() * v.w;
        }
        const sx = m.x + Math.sin(t * 0.7 + m.ph) * 10;
        m.s.position.set(sx, m.y);
        m.s.width = m.s.height = m.size;
        m.s.tint = i % 2 ? moteC2 : look.mote;
        m.s.alpha = on * look.moteAlpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * m.tw + m.ph)));
      }
      // Plankton drifting over the floor (under every entity): pale silt in
      // sunlit water, glowing cyan / violet specks in the deep.
      const plankN = (low ? 0.5 : 1) * lerp(look.plankton, Math.max(look.plankton, FINALE.plankton), fin);
      // (Over the board: the cyan partner, never the magenta accent.)
      const plankC2 = fin > 0.001 ? lerpColor(look.mote2, FINALE.accent2, fin * 0.7) : look.mote2;
      for (let i = 0; i < snow.length; i++) {
        const m = snow[i];
        const on = Math.min(1, Math.max(0, plankN - i));
        m.s.visible = on > 0;
        if (!m.s.visible) continue;
        m.y -= m.speed * wdt;
        m.x += Math.sin(t * 0.3 + m.ph) * 5 * wdt;
        if (m.y < 8) {
          m.y = FIELD_H - 8;
          m.x = 12 + rng() * (FIELD_W - 24);
        }
        m.s.position.set(m.x + Math.sin(t * 0.9 + m.ph * 3) * 3, m.y);
        const tw = 0.5 + 0.5 * Math.sin(t * m.tw + m.ph);
        m.s.width = m.s.height = look.planktonSize * m.size * (0.8 + 0.4 * tw);
        m.s.tint = i % 3 === 2 ? plankC2 : look.mote;
        const edge = Math.min(m.y, FIELD_H - m.y, m.x, FIELD_W - m.x) / 40;
        m.s.alpha = on * look.planktonAlpha * Math.min(1, edge) * (0.25 + 0.75 * tw);
      }

      // Vent plumes: soft puffs rising from each vent mouth of the visible floors.
      let pi = 0;
      for (const s of slots) {
        const vis = s === top ? topA : 1 - topA;
        if (!s.art || vis < 0.01) continue;
        for (const vent of s.art.vents) {
          for (let k = 0; k < PUFFS_PER_VENT && pi < puffs.length; k++, pi++) {
            const pf = puffs[pi];
            const u = (t / pf.life + pf.ph + vent.x * 0.0137) % 1;
            pf.s.visible = !low || k % 2 === 0;
            pf.s.position.set(vent.x + Math.sin(t * 1.7 + pf.ph * 9) * (2 + u * 5) + pf.drift * u, vent.y - u * 54);
            pf.s.width = pf.s.height = 6 + u * 22;
            pf.s.tint = 0x9ffff0;
            pf.s.alpha = vis * 0.22 * Math.min(1, u * 5) * (1 - u) * (1 - u);
          }
        }
      }
      for (; pi < puffs.length; pi++) puffs[pi].s.visible = false;

      // A distant school of fish drifting across the background.
      schoolX += schoolDir * 34 * wdt;
      if (schoolX > v.x + v.w + 260 || schoolX < v.x - 260) {
        schoolDir = -schoolDir;
        schoolY = v.y + 80 + rng() * Math.max(100, v.h - 220);
        schoolX = schoolDir > 0 ? v.x - 250 : v.x + v.w + 250;
      }
      const fishCol = lerpColor(look.waterBottom, 0x000000, 0.25);
      for (const f of school) {
        f.s.position.set(schoolX + f.ox, schoolY + f.oy + Math.sin(t * 2 + f.ph) * 4);
        f.s.scale.x = Math.abs(f.s.scale.x) * schoolDir;
        f.s.tint = fishCol;
        f.s.alpha = 0.5;
      }
    },
    reset() {
      rim.reset();
    },
    destroy() {
      for (const off of offs) off();
      for (const s of slots) destroySlot(s);
      slots.length = 0;
      causticRT?.destroy(true);
      raysRT?.destroy(true);
      coronaRT?.destroy(true);
      causticMesh?.destroy();
      raysMesh?.destroy();
      coronaMesh?.destroy();
      bgRoot.destroy({ children: true });
      seabedRoot.destroy({ children: true });
      causticRoot.destroy({ children: true });
      raysRoot.destroy({ children: true });
    },
  };
}
