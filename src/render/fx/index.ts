/**
 * src/render/fx/index.ts — one-shot effects driven by sim events: particles
 * (shards, splats, sparks, smoke, confetti), score popups, bounce rings,
 * explosions and shockwaves, splat/scorch decals, screen shake (moves
 * ctx.world), hit flash, vignette and bloom.
 *
 * Owner: bubbles+fx agent (src/render/fx/ and src/render/bubbles/).
 * Layers: fx (particles from particles.ts, crisp vector rings, celebration
 * fireworks), decals (splats, squish smears, fish bones, scorch), post
 * (vignette, flash, and the score popups: they sit outside the camera group
 * so the shockwave filter never warps their glyphs, but follow the camera's
 * shake and zoom); transform and filters on ctx.world are this module's
 * exclusive right (shake, punch zoom, shockwave filter).
 *
 * Bloom: additive particles, flares and the premultiplied "light" baked into
 * the bubble gloss/glow textures act as bloom on the bright highlights. It
 * costs nothing (no full-screen blur pass), which keeps 60 fps at 4K.
 *
 * Particles emit by rate × worldDt, never per tick (DESIGN fix 7).
 * World-space number popups come from 'points' only; 'callout' text is ui's.
 */

import { BlurFilter, Container, FillGradient, Graphics, Point, Rectangle, RenderTexture, Sprite, Text, TextStyle, type Texture } from 'pixi.js';
import { CELL, ENEMY_INFO, EXTRA_COLORS, FIELD_H, FIELD_W, FIELD_X, PALETTE, VIEW_H, VIEW_W } from '../../sim/constants';
import type { SimEventOf } from '../../sim/events';
import type { BiomeId, BubbleKind, Dir, EnemyKind, GameState, PrizeKind, Vec2 } from '../../sim/types';
import { canvasTexture, pixelTexture, prng, setBakeRenderer, smoothstep } from '../bubbles/raster';
import type { RenderContext, RenderModule } from '../context';
import * as E from './effects';
import { getParticles, rand, TAU } from './particles';
import { MAX_WAVES, ShockwaveFilter } from './shockwave';

const KIND_COLOR: Record<BubbleKind, number> = {
  white: 0xdff8ff,
  blue: 0x8cc2ff,
  purple: 0xf0a8ff,
  dyn: 0xffb59a,
  bigdyn: 0xffa070,
  jewel: PALETTE.jewel,
  egg: 0xfff3d6,
};

const PRIZE_COLOR: Record<PrizeKind, number> = {
  letter: 0xffffff,
  capture: 0x9feeff,
  invincible: 0xffd84a,
  bouncy: 0xb48cff,
  points: PALETTE.gold,
};

function fishColor(kind: EnemyKind | 'clawd'): number {
  return kind === 'clawd' ? PALETTE.clawd : ENEMY_INFO[kind].color;
}

interface Popup {
  text: Text;
  t: number;
  life: number;
  /** Spawn centre (arena px) and the drift over the popup's life. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Size at scale 1 (layout box, px). */
  w: number;
  h: number;
  spin: number;
  /** The box its whole flight covers (arena px), for stacking. */
  box: Box;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Decal {
  root: Container;
  sprites: Sprite[];
  t: number;
  life: number;
  /** Fully visible until `hold` seconds, then fades out by `life`. */
  hold: number;
  alpha: number;
  grow: number;
  sx: number;
  sy: number;
}

/** Crisp vector ring (ink edge under a bright stroke): shock fronts and big rings stay sharp at any radius. */
interface VRing {
  g: Graphics;
  x: number;
  y: number;
  t: number;
  delay: number;
  life: number;
  r0: number;
  r1: number;
  width: number;
  color: number;
  ink: number;
  alpha: number;
}

/** A queued celebration firework (world time). */
interface Show {
  t: number;
  x: number;
  y: number;
  color: number;
  size: number;
}

interface Wave {
  x: number;
  y: number;
  t: number;
  life: number;
  r1: number;
  strength: number;
}

/** Above this many canvas pixels the shockwave pass runs at a reduced resolution. */
const SHOCK_MAX_PX = 4_200_000;

// ------------------------------------------------------------------ textures

function splatTextures(): Texture[] {
  const out: Texture[] = [];
  for (let v = 0; v < 3; v++) {
    const rnd = prng(91 + v * 7);
    out.push(
      canvasTexture(80, 80, (g) => {
        g.fillStyle = '#fff';
        g.beginPath();
        const n = 20;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU;
          let r = 15 + rnd() * 8;
          if (i % 4 === 0) r += 5 + rnd() * 7;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        g.fill();
        for (let i = 0; i < 9; i++) {
          const a = rnd() * TAU;
          const d = 26 + rnd() * 10;
          g.beginPath();
          g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 2 + rnd() * 3.5, 1.6 + rnd() * 2.5, a, 0, TAU);
          g.fill();
        }
        // Darker core for depth.
        g.globalCompositeOperation = 'source-atop';
        const grad = g.createRadialGradient(-4, -4, 2, 0, 0, 26);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = grad;
        g.fillRect(-40, -40, 80, 80);
      }, 2),
    );
  }
  return out;
}

/** Cartoon fish skeleton left on a splat (white bones, ink outline). */
function boneTexture(): Texture {
  return canvasTexture(64, 32, (g) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const draw = (w: number, col: string) => {
      g.strokeStyle = col;
      g.fillStyle = col;
      g.lineWidth = w;
      // Spine.
      g.beginPath();
      g.moveTo(-16, 0);
      g.lineTo(13, 0);
      g.stroke();
      // Ribs.
      for (let i = 0; i < 4; i++) {
        const x = -9 + i * 6;
        const h = 7.5 - Math.abs(i - 1.2) * 1.2;
        g.beginPath();
        g.moveTo(x + 2, -h);
        g.quadraticCurveTo(x - 1, 0, x + 2, h);
        g.stroke();
      }
      // Tail fin.
      g.beginPath();
      g.moveTo(-16, 0);
      g.lineTo(-24, -7);
      g.moveTo(-16, 0);
      g.lineTo(-24, 7);
      g.stroke();
      // Head.
      g.beginPath();
      g.moveTo(13, -8);
      g.quadraticCurveTo(27, -6, 27, 0);
      g.quadraticCurveTo(27, 6, 13, 8);
      g.closePath();
      g.stroke();
    };
    draw(5.4, 'rgba(13,27,38,0.95)');
    draw(2.4, '#fbf6ea');
    // Head fill and a dizzy X eye.
    g.fillStyle = '#fbf6ea';
    g.beginPath();
    g.moveTo(14, -6.6);
    g.quadraticCurveTo(25.6, -5, 25.6, 0);
    g.quadraticCurveTo(25.6, 5, 14, 6.6);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(13,27,38,0.95)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(17.5, -3.5);
    g.lineTo(21, 0);
    g.moveTo(21, -3.5);
    g.lineTo(17.5, 0);
    g.stroke();
  }, 2);
}

function scorchTexture(): Texture {
  return pixelTexture(96, 96, (x, y, acc) => {
    const r = Math.hypot(x, y) / 46;
    if (r > 1) return;
    const a = Math.atan2(y, x);
    const rays = 0.75 + 0.25 * Math.sin(a * 9) * Math.sin(a * 5 + 1);
    const k = (1 - smoothstep(0.15, 1, r / rays)) * 0.7;
    acc[0] = 0.02 * k;
    acc[1] = 0.03 * k;
    acc[2] = 0.04 * k;
    acc[3] = k;
  }, 1.5);
}

function vignetteTexture(): Texture {
  return pixelTexture(160, 90, (x, y, acc) => {
    const px = (x / 80) * 1.05;
    const py = y / 45;
    const d = Math.hypot(px, py);
    // Starts past the arena corners (d ≈ 1.18 there → ~15 %), so it frames the screen without dimming actors.
    const v = smoothstep(0.95, 1.7, d) * 0.62;
    acc[0] = 0;
    acc[1] = 0.012 * v;
    acc[2] = 0.03 * v;
    acc[3] = v;
  }, 2);
}

function whiteTexture(): Texture {
  return pixelTexture(8, 8, (_x, _y, acc) => {
    acc[0] = acc[1] = acc[2] = acc[3] = 1;
  }, 1);
}

// ------------------------------------------------------------------ module

export async function createFx(ctx: RenderContext): Promise<RenderModule> {
  setBakeRenderer(ctx.app.renderer);
  const fx = getParticles(ctx);
  const root = new Container({ label: 'fx.root' });
  ctx.layers.fx.addChild(root);

  // Bloom: the additive particles are re-rendered into a quarter-resolution
  // texture, blurred there and added back on top. All of it happens at
  // ~1/16 of the pixels, so it costs next to nothing even at 5K, and only runs
  // while something is glowing.
  const BLOOM_RES = 0.25;
  const bloomA = RenderTexture.create({ width: FIELD_W, height: FIELD_H, resolution: BLOOM_RES, label: 'fx.bloomA' });
  const bloomB = RenderTexture.create({ width: FIELD_W, height: FIELD_H, resolution: BLOOM_RES, label: 'fx.bloomB' });
  const bloomBlur = new BlurFilter({ strength: 10, quality: 3 });
  const bloomSrc = new Sprite(bloomA);
  bloomSrc.filters = [bloomBlur];
  const bloom = new Sprite(bloomB);
  bloom.label = 'fx.bloom';
  bloom.blendMode = 'add';
  bloom.alpha = 0.55;
  bloom.visible = false;
  root.addChildAt(bloom, 0);

  // Decals sit at the bottom of the decal layer (under every contact shadow).
  const decalRoot = new Container({ label: 'fx.decals' });
  ctx.layers.decals.addChildAt(decalRoot, 0);
  const splatTex = splatTextures();
  const scorchTex = scorchTexture();
  const boneTex = boneTexture();
  const decals: Decal[] = [];
  const decalPool: Decal[] = [];

  // Crisp vector rings, above the particles.
  const ringRoot = new Container({ label: 'fx.rings' });
  root.addChild(ringRoot);
  const rings: VRing[] = [];
  const ringPool: Graphics[] = [];

  // Celebration fireworks queued by round clear / tally.
  const shows: Show[] = [];

  // Post: vignette + flash.
  const postRoot = new Container({ label: 'fx.post' });
  ctx.layers.post.addChildAt(postRoot, 0);
  const vignette = new Sprite(vignetteTexture());
  const flash = new Sprite(whiteTexture());
  flash.blendMode = 'add';
  flash.alpha = 0;
  postRoot.addChild(vignette, flash);
  let flashA = 0;
  let flashColor = 0xffffff;
  /** Set by 'explode' so the sim's flash in the same step burns warm (fire), whatever its colour. */
  let blastFlash = false;

  // Score popups: in `post` (on top of god rays and the flash), outside the
  // camera group so the shockwave filter never warps them; placed from arena
  // coords through the camera every frame, so they still shake and zoom.
  const popupRoot = new Container({ label: 'fx.popups' });
  ctx.layers.post.addChild(popupRoot);

  function layoutPost(): void {
    const v = ctx.view.visible;
    vignette.position.set(v.x, v.y);
    vignette.width = v.w;
    vignette.height = v.h;
    flash.position.set(v.x, v.y);
    flash.width = v.w;
    flash.height = v.h;
  }
  layoutPost();

  // Camera.
  const world = ctx.world;
  world.pivot.set(VIEW_W / 2, VIEW_H / 2);
  world.position.set(VIEW_W / 2, VIEW_H / 2);
  let trauma = 0;
  let kickX = 0;
  let kickY = 0;
  let kickVX = 0;
  let kickVY = 0;
  let zoom = 0;
  let zoomV = 0;

  // Shockwaves (WebGL only; WebGPU would need a WGSL twin, skip there).
  const glOk = (ctx.app.renderer as { name?: string }).name === 'webgl';
  const shock = glOk ? new ShockwaveFilter() : null;
  const waves: Wave[] = [];
  let filtered = false;
  const filterRect = new Rectangle();

  // Popups.
  const popups: Popup[] = [];
  const tmpA = new Point();
  const tmpB = new Point();
  const textPool: Text[] = [];
  const styles = new Map<string, TextStyle>();
  /**
   * Popup look by tier: plain kills are white, chain steps climb through
   * gold, orange and coral to hot pink, and big awards are rich gold. Bold
   * Fredoka, a heavy ink outline and a drop shadow so they read on any floor.
   */
  const TIERS: Array<{ size: number; top: number; bottom: number }> = [
    { size: 26, top: 0xffffff, bottom: 0xd8f4ff }, // 0: no chain (eggs, frozen fish, prizes)
    { size: 28, top: 0xffffff, bottom: 0xfff0c0 }, // chain 1
    { size: 33, top: 0xfff7c8, bottom: 0xffc93a }, // chain 2
    { size: 38, top: 0xffe7a8, bottom: 0xff9a2a }, // chain 3
    { size: 43, top: 0xffd2b8, bottom: 0xff5a3a }, // chain 4
    { size: 48, top: 0xffd6f4, bottom: 0xff3fae }, // chain 5+
    { size: 46, top: 0xfffbe0, bottom: 0xf5b21c }, // big award (≥ 1000)
  ];
  function style(tier: number): TextStyle {
    const key = String(tier);
    let st = styles.get(key);
    if (!st) {
      const t = TIERS[tier];
      st = new TextStyle({
        fontFamily: 'Fredoka',
        fontWeight: '700',
        fontSize: t.size,
        fill: new FillGradient({
          type: 'linear',
          start: { x: 0, y: 0 },
          end: { x: 0, y: 1 },
          colorStops: [
            { offset: 0.2, color: hexCss(t.top) },
            { offset: 0.85, color: hexCss(t.bottom) },
          ],
          textureSpace: 'local',
        }),
        stroke: { color: PALETTE.ink, width: Math.round(t.size * 0.2 + 2), join: 'round' },
        dropShadow: { color: 0x000000, alpha: 0.4, blur: 2, distance: 3, angle: Math.PI / 2 },
        letterSpacing: 1,
        padding: 4,
      });
      styles.set(key, st);
    }
    return st;
  }
  // Pop-in overshoot is drawn from a texture rendered this much sharper, so it never goes soft.
  const POPUP_RES = 1.3;

  ctx.appEvents.on('resize', () => {
    layoutPost();
    for (const p of popups) p.text.resolution = ctx.view.textResolution * POPUP_RES;
  });

  // ---------------------------------------------------------------- helpers

  const quality = () => ctx.getApp().quality;
  const amount = () => (quality() === 'low' ? 0.5 : 1);
  const isDark = (b: BiomeId) => b === 'abyss' || b === 'wreck';

  /**
   * A floor decal: one or more stacked sprites in a container that splashes
   * in, holds, then fades. Containers are pooled.
   */
  function addDecal(layers: Array<{ tex: Texture; color: number; scale?: number; x?: number; y?: number; rot?: number }>, x: number, y: number, rot: number, sx: number, sy: number, life: number, hold: number, alpha: number): void {
    if (decals.length >= 56) {
      const old = decals.shift()!;
      freeDecal(old);
    }
    const d = decalPool.pop() ?? { root: new Container({ label: 'fx.decal' }), sprites: [], t: 0, life: 1, hold: 0, alpha: 1, grow: 0.12, sx: 1, sy: 1 };
    for (const l of layers) {
      const sp = new Sprite(l.tex);
      sp.anchor.set(0.5);
      sp.tint = l.color;
      sp.scale.set(l.scale ?? 1);
      sp.position.set(l.x ?? 0, l.y ?? 0);
      sp.rotation = l.rot ?? 0;
      d.root.addChild(sp);
      d.sprites.push(sp);
    }
    d.root.position.set(x, y);
    d.root.rotation = rot;
    d.root.alpha = 0;
    d.root.scale.set(sx * 0.4, sy * 0.4);
    d.t = 0;
    d.life = life;
    d.hold = hold;
    d.alpha = alpha;
    d.grow = 0.12;
    d.sx = sx;
    d.sy = sy;
    decalRoot.addChild(d.root);
    decals.push(d);
  }
  function freeDecal(d: Decal): void {
    for (const sp of d.sprites) sp.destroy();
    d.sprites.length = 0;
    d.root.removeFromParent();
    if (decalPool.length < 24) decalPool.push(d);
    else d.root.destroy();
  }

  /** Splat on the floor where a fish burst: ink under fish colour, a light core, and its bones. */
  function splatDecal(pos: Vec2, dir: Dir, color: number, bones: boolean, big: number): void {
    const tex = splatTex[(Math.random() * splatTex.length) | 0];
    const tex2 = splatTex[(Math.random() * splatTex.length) | 0];
    const layers: Array<{ tex: Texture; color: number; scale?: number; x?: number; y?: number; rot?: number }> = [
      { tex, color: PALETTE.ink, scale: 1.14 },
      { tex, color: vivid(color) },
      { tex: tex2, color: lightenHex(color, 0.35), scale: 0.42, x: -4, y: -3, rot: rand(0, TAU) },
    ];
    if (bones) layers.push({ tex: boneTex, color: 0xffffff, scale: 0.62, rot: rand(-0.5, 0.5) + (Math.random() < 0.5 ? Math.PI : 0) });
    // Flattened against whatever stopped it: wide across the push, short along it.
    const rot = Math.atan2(dir.y, dir.x);
    addDecal(layers, pos.x, pos.y, rot, 0.78 * big, 1.3 * big, 7, 2.2, 0.95);
  }

  /** Short smear in the lane where a fish was caught (along the push). */
  function smearDecal(pos: Vec2, dir: Dir, color: number, chain: number): void {
    const tex = splatTex[(Math.random() * splatTex.length) | 0];
    const k = Math.min(chain, 5);
    const rot = Math.atan2(dir.y, dir.x);
    addDecal(
      [
        { tex, color: PALETTE.ink, scale: 1.12 },
        { tex, color: vivid(color) },
      ],
      pos.x, pos.y, rot, 1.05 + 0.08 * k, 0.6 + 0.05 * k, 4.5, 1.8, 0.85,
    );
  }

  function vring(x: number, y: number, r0: number, r1: number, life: number, width: number, color: number, opts: { delay?: number; ink?: number; alpha?: number } = {}): void {
    if (rings.length >= 24) {
      const old = rings.shift()!;
      old.g.clear();
      old.g.removeFromParent();
      ringPool.push(old.g);
    }
    const g = ringPool.pop() ?? new Graphics({ label: 'fx.ring' });
    g.clear();
    g.position.set(x, y);
    ringRoot.addChild(g);
    rings.push({ g, x, y, t: 0, delay: opts.delay ?? 0, life, r0, r1, width, color, ink: opts.ink ?? 0.55, alpha: opts.alpha ?? 1 });
  }

  function shockwave(pos: Vec2, radius: number, strength: number, life: number): void {
    // Pure decoration: skipped at 'low' quality (and on WebGPU, see above).
    if (!shock || quality() === 'low') return;
    if (waves.length >= MAX_WAVES) waves.shift();
    waves.push({ x: pos.x, y: pos.y, t: 0, life, r1: radius, strength });
  }

  // ------------------------------------------------------------ popups

  const ARENA_CX = VIEW_W / 2 - FIELD_X; // screen centre in arena px
  const MARGIN = 6;
  function boxOf(x: number, y: number, w: number, h: number): Box {
    return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
  }
  function flight(x: number, y: number, dx: number, dy: number, w: number, h: number): Box {
    const a = boxOf(x, y, w, h);
    const b = boxOf(x + dx, y + dy, w, h);
    return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
  }
  const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

  function popup(e: SimEventOf<'points'>): void {
    const big = e.points >= 1000;
    const tier = big ? 6 : Math.max(0, Math.min(5, e.chain));
    const text = textPool.pop() ?? new Text({ text: '', anchor: 0.5 });
    text.style = style(tier);
    text.text = e.points.toLocaleString('en-US');
    text.resolution = ctx.view.textResolution * POPUP_RES;
    text.anchor.set(0.5);
    text.scale.set(1);
    text.rotation = 0;
    // Layout box: the glyphs (the text's bounds include generous line height).
    const w = text.width - 4;
    const h = TIERS[tier].size * 0.95 + 6;
    // Just above the action, floating up and drifting a little away from the
    // middle of the screen (where banners and callouts live). ui keeps its
    // callouts clear of the band from 88 px above pos to 14 px below it, ±60 px
    // across, so the whole flight stays inside that band.
    const ox = e.pos.x;
    const oy = e.pos.y - 4;
    const away = ox >= ARENA_CX ? 1 : -1;
    const dx = away * 14;
    const dy = -28;
    // Stack: the first spot whose whole flight is clear of every live popup's
    // (in place, then stepping up like a staircase, then sideways).
    const live = popups.filter((p) => p.t < p.life * 0.9);
    const step = h * 0.9;
    const side = Math.min(w * 0.8, 60);
    const cands: Array<[number, number]> = [[0, 0], [0, -step], [away * side, 0], [away * side, -step], [-away * side, 0], [0, -step * 2], [-away * side, -step], [0, step], [0, -step * 3]];
    let px = ox;
    let py = oy;
    let box: Box | null = null;
    let first: { x: number; y: number; box: Box } | null = null;
    for (const [cx, cy] of cands) {
      // Keep the whole flight inside the arena.
      let x = ox + cx;
      let y = oy + cy;
      const fx0 = Math.min(0, dx) - w / 2 - MARGIN;
      const fx1 = Math.max(0, dx) + w / 2 + MARGIN;
      x = Math.max(-fx0, Math.min(FIELD_W - fx1, x));
      y = Math.max(h / 2 - dy + MARGIN, Math.min(FIELD_H - h / 2 - MARGIN, y));
      const b = flight(x, y, dx, dy, w + 6, h);
      if (!first) first = { x, y, box: b };
      if (live.every((p) => !hits(p.box, b))) {
        px = x;
        py = y;
        box = b;
        break;
      }
    }
    if (!box) {
      px = first!.x;
      py = first!.y;
      box = first!.box;
    }
    text.alpha = 0;
    popupRoot.addChild(text);
    popups.push({ text, t: 0, life: big ? 1.5 : 0.95 + Math.min(e.chain, 5) * 0.08, x: px, y: py, dx, dy, w, h, spin: rand(-1, 1), box });
    if (big) E.stars(fx, px, py, 8, 0xfff0b0, 34, { speed: 90, size: 0.55 });
    else if (e.chain >= 3) E.stars(fx, px, py, 2 + e.chain, TIERS[tier].bottom, w * 0.4, { speed: 70, size: 0.45 });
  }

  // ------------------------------------------------------------ celebrations

  const SHOW_COLORS = [0x8cc2ff, 0xf0a8ff, 0x7dffc6, 0xffd166, 0xff8a6a, 0x9ff0ff];
  /** Spots around the board (arena px): the sides and the top band, clear of ui's tally panel and banner. */
  function showSpot(i: number): { x: number; y: number } {
    switch (i % 4) {
      case 0:
        return { x: rand(80, 200), y: rand(90, 430) };
      case 1:
        return { x: rand(700, 820), y: rand(90, 430) };
      case 2:
        return { x: rand(220, 420), y: rand(70, 160) };
      default:
        return { x: rand(480, 680), y: rand(70, 160) };
    }
  }
  function celebrate(n: number, size: number, start: number, gap: number): void {
    const off = (Math.random() * 4) | 0;
    for (let i = 0; i < n; i++) {
      const at = showSpot(i + off);
      shows.push({ t: start + i * gap + rand(-0.05, 0.05), x: at.x, y: at.y, color: SHOW_COLORS[(i + off) % SHOW_COLORS.length], size: size * rand(0.85, 1.15) });
    }
    if (shows.length > 40) shows.splice(0, shows.length - 40);
  }

  // ---------------------------------------------------------------- events

  const offs: Array<() => void> = [];
  const on = <T extends Parameters<typeof ctx.events.on>[0]>(type: T, fn: (e: SimEventOf<T>) => void) => {
    offs.push(ctx.events.on(type, fn as never));
  };
  const state = () => ctx.getState();

  on('launch', (e) => E.pushPuff(fx, e.pos, e.dir));
  on('bounce', (e) => E.bounceBurst(fx, e.pos, e.dir, KIND_COLOR[e.kind]));
  on('impact', (e) => {
    E.impact(fx, e.pos, e.dir, e.wall ? 1.1 : 0.8);
    if (e.wall) {
      kickX += e.dir.x * 2.5;
      kickY += e.dir.y * 2.5;
    }
  });
  on('stop', (e) => {
    E.ring(fx, e.pos.x, e.pos.y, 20, 34, 0xe8fbff, 0.22, { alpha: 0.35 });
  });
  on('pop', (e) => {
    const col = KIND_COLOR[e.kind];
    // Bubbles burst by a blast pop with less light: a dozen full-strength
    // flashes on top of the fireball would wash the screen out.
    E.pop(fx, e.pos.x, e.pos.y, col, e.delay ?? 0, 1, e.cause === 'blast' ? 0.4 : 1);
    if (e.cause === 'blast') E.sparks(fx, e.pos.x, e.pos.y, 6, 0xffe0b0, [150, 320]);
    if (e.cause === 'enemy') E.dots(fx, e.pos.x, e.pos.y, 6, col, [60, 160], { size: [0.2, 0.4] });
  });
  on('bubbleKindChanged', (e) => {
    E.sparkle(fx, e.pos.x, e.pos.y, 0xffffff, 6, 18);
    E.ring(fx, e.pos.x, e.pos.y, 16, 40, 0xffffff, 0.3);
  });
  on('bubbleRelocated', (e) => {
    E.poof(fx, e.from.x, e.from.y);
    E.poof(fx, e.to.x, e.to.y);
    E.sparkle(fx, e.to.x, e.to.y, KIND_COLOR[e.kind], 5, 16);
  });
  on('clunk', (e) => {
    const hx = e.pos.x - e.dir.x * 26;
    const hy = e.pos.y - e.dir.y * 26;
    E.ring(fx, hx, hy, 6, 26, 0xb9c8d0, 0.22, { alpha: 0.6 });
    E.sparks(fx, hx, hy, 4, 0xc8d6de, [80, 160], { dir: { x: -e.dir.x, y: -e.dir.y }, spread: 1.2, size: 0.3 });
  });
  on('whiff', (e) => {
    for (let i = 0; i < 6; i++) {
      const s = rand(-1, 1);
      fx.emit({
        frame: 'dot', x: e.pos.x + e.dir.x * 20, y: e.pos.y + e.dir.y * 20, vx: e.dir.x * rand(60, 140) - e.dir.y * s * 50, vy: e.dir.y * rand(60, 140) + e.dir.x * s * 50,
        drag: 5, life: rand(0.2, 0.35), s0: rand(0.2, 0.35), s1: 0.05, color: E.WATER_LIGHT, alpha: 0.6,
      });
    }
    E.airBubbles(fx, e.pos.x + e.dir.x * 24, e.pos.y + e.dir.y * 24, 2, 6, [0.2, 0.35], [0.5, 0.8]);
  });
  on('inflate', (e) => {
    E.ring(fx, e.pos.x, e.pos.y, 46, 22, KIND_COLOR[e.kind], 0.3, { alpha: 0.8 });
    E.sparkle(fx, e.pos.x, e.pos.y, KIND_COLOR[e.kind], 5, 20);
    E.airBubbles(fx, e.pos.x, e.pos.y, 4, 14);
  });
  on('fuseLit', (e) => {
    E.flare(fx, e.pos.x - 4, e.pos.y - 18, 22, 0xffc070, 0.24, 1);
    E.sparks(fx, e.pos.x - 4, e.pos.y - 18, 14, 0xffd890, [120, 300], { size: 0.4, gravity: 200 });
    vring(e.pos.x, e.pos.y, 24, 70, 0.35, 4, 0xff7a2a, { alpha: 0.9 });
  });
  on('explode', (e) => {
    const big = e.radius === 2;
    E.explosion(fx, e.pos, e.radius, e.cells, amount());
    const reach = CELL * (e.radius + 0.5);
    addDecal([{ tex: scorchTex, color: 0xffffff }], e.pos.x, e.pos.y, rand(0, TAU), (reach * 2) / 96 * 0.9, (reach * 2) / 96 * 0.9, 5, 2, 0.75);
    // Crisp shock front: it sweeps past the footprint's corners (reach·√2) fast.
    vring(e.pos.x, e.pos.y, reach * 0.55, reach * 1.6, 0.34, big ? 14 : 10, 0xffd27a, { ink: 0.6 });
    shockwave(e.pos, reach * 2.6, big ? 16 : 12, big ? 0.75 : 0.6);
    const a = rand(0, TAU);
    kickX += Math.cos(a) * (5 + e.radius * 2.5);
    kickY += Math.sin(a) * (5 + e.radius * 2.5);
    zoomV += big ? 1.0 : 0.65;
    blastFlash = true;
    // The blast's own heat flash, in case the sim sends none.
    flashColor = 0xffa040;
    flashA = Math.max(flashA, big ? 0.32 : 0.24);
  });
  on('hatchWarn', (e) => {
    E.ring(fx, e.pos.x, e.pos.y, 24, 40, ENEMY_INFO[e.eggType].color, 0.35, { alpha: 0.6 });
  });
  on('eggCracked', (e) => {
    E.hatch(fx, e.pos, ENEMY_INFO[e.eggType].color);
  });
  on('hatch', (e) => {
    E.hatch(fx, e.pos, ENEMY_INFO[e.kind].color);
  });
  on('squish', (e) => {
    const col = fishColor(e.kind);
    const dark = isDark(state().biome);
    const k = Math.max(1, Math.min(6, e.chain));
    E.squish(fx, e.pos, e.dir, col, e.chain, dark, amount());
    // Crisp ink-edged ring, bigger each chain step.
    const rr = (52 + k * 12) * (dark ? 1.3 : 1);
    vring(e.pos.x, e.pos.y, 14, rr, 0.38, 5 + k, k >= 3 ? 0xffe7a0 : 0xf4fdff);
    if (dark) {
      // Read from across a dark arena: a wide light ring and a brief tinted flash.
      vring(e.pos.x, e.pos.y, 24, 160 + k * 22, 0.55, 6, E.lighten(col, 0.55), { delay: 0.03, ink: 0.35, alpha: 0.9 });
      flashColor = E.lighten(col, 0.6);
      flashA = Math.max(flashA, 0.13 + 0.03 * k);
    }
    smearDecal(e.pos, e.dir, col, e.chain);
    if (e.chain >= 3) zoomV += 0.25 + 0.05 * (k - 3);
  });
  on('splat', (e) => {
    const col = fishColor(e.kind);
    const dark = isDark(state().biome);
    E.splat(fx, e.pos, e.dir, col, dark);
    splatDecal(e.pos, e.dir, col, e.kind !== 'clawd', rand(0.95, 1.1));
  });
  on('enemyKilled', (e) => {
    const col = fishColor(e.kind);
    switch (e.cause) {
      case 'blast':
        E.dots(fx, e.pos.x, e.pos.y, 12, col, [80, 260], { size: [0.3, 0.6] });
        E.smoke(fx, e.pos.x, e.pos.y, 6, 0x1c2a30, { size: [0.3, 0.5], alpha: 0.5 });
        break;
      case 'frozen':
        E.sparks(fx, e.pos.x, e.pos.y, 12, 0xd8faff, [140, 320], { size: 0.45 });
        E.stars(fx, e.pos.x, e.pos.y, 8, 0xbff4ff, 16, { speed: 120 });
        E.ring(fx, e.pos.x, e.pos.y, 10, 44, 0xbff4ff, 0.3);
        E.dots(fx, e.pos.x, e.pos.y, 8, col, [60, 180]);
        break;
      case 'invincible':
        for (let i = 0; i < 5; i++) E.stars(fx, e.pos.x, e.pos.y, 2, EXTRA_COLORS[i], 12, { speed: 200 });
        E.ring(fx, e.pos.x, e.pos.y, 10, 50, 0xfff0a0, 0.3);
        E.dots(fx, e.pos.x, e.pos.y, 10, col, [80, 220]);
        break;
      default:
        E.pop(fx, e.pos.x, e.pos.y, col);
        E.dots(fx, e.pos.x, e.pos.y, 10, col, [80, 220]);
    }
    E.flare(fx, e.pos.x, e.pos.y, 20, 0xffffff, 0.15, 0.6);
  });
  on('trapFire', (e) => {
    E.ring(fx, e.pos.x + e.dir.x * 16, e.pos.y + e.dir.y * 16, 6, 22, 0xbff4ff, 0.22);
    E.airBubbles(fx, e.pos.x + e.dir.x * 16, e.pos.y + e.dir.y * 16, 3, 6, [0.2, 0.35], [0.4, 0.7]);
  });
  on('trapPop', (e) => E.pop(fx, e.pos.x, e.pos.y, 0xbff4ff, 0, 0.5));
  on('enemyTrapped', (e) => {
    E.ring(fx, e.pos.x, e.pos.y, 14, 38, 0xbff4ff, 0.3);
    E.sparkle(fx, e.pos.x, e.pos.y, 0xbff4ff, 5, 18);
  });
  on('stun', (e) => E.stars(fx, e.pos.x, e.pos.y - 10, 4, 0xfff0a0, 10, { speed: 90, size: 0.45 }));
  on('capture', (e) => {
    E.ring(fx, e.origin.x, e.origin.y, 20, 420, 0xbff4ff, 0.7, { thick: true, alpha: 0.55 });
    E.ring(fx, e.origin.x, e.origin.y, 20, 300, 0xffffff, 0.55, { delay: 0.08, alpha: 0.4 });
    const s = state();
    for (const id of e.enemyIds) {
      const en = s.enemies.find((x) => x.id === id);
      if (en) E.sparkle(fx, en.pos.x, en.pos.y, 0xbff4ff, 5, 16);
    }
  });
  on('release', (e) => E.poof(fx, e.pos.x, e.pos.y, 0xbff4ff, 5));
  on('enemyRelocated', (e) => {
    E.poof(fx, e.from.x, e.from.y);
    E.poof(fx, e.to.x, e.to.y);
  });
  on('wallThump', (e) => {
    const px = e.dir.y !== 0 ? 1 : 0;
    const py = e.dir.x !== 0 ? 1 : 0;
    const hx = e.pos.x + e.dir.x * 26;
    const hy = e.pos.y + e.dir.y * 26;
    for (let i = 0; i < 10; i++) {
      const s = rand(-1, 1);
      fx.emit({
        frame: 'dot', x: hx + px * s * 30, y: hy + py * s * 30, vx: -e.dir.x * rand(30, 120) + px * s * 60, vy: -e.dir.y * rand(30, 120) + py * s * 60,
        drag: 5, life: rand(0.3, 0.5), s0: rand(0.25, 0.5), s1: 0.05, color: 0xcfe9f0, alpha: 0.7,
      });
    }
    E.sparks(fx, hx, hy, 6, 0xe8fbff, [100, 240], { dir: { x: -e.dir.x, y: -e.dir.y }, spread: 1.3, size: 0.35 });
    kickX += e.dir.x * 3;
    kickY += e.dir.y * 3;
  });
  on('playerBlocked', (e) => {
    if (e.byBubbleId < 0) E.dots(fx, e.pos.x + e.dir.x * 20, e.pos.y + e.dir.y * 20, 3, E.WATER_LIGHT, [20, 60], { size: [0.15, 0.3], life: [0.2, 0.35] });
  });
  on('playerTrapped', (e) => {
    E.ring(fx, e.pos.x, e.pos.y, 12, 42, 0xbff4ff, 0.3);
    E.airBubbles(fx, e.pos.x, e.pos.y, 4, 10);
  });
  on('playerWriggle', (e) => {
    E.dots(fx, e.pos.x, e.pos.y, 3, 0xe8fbff, [60, 140], { size: [0.15, 0.3], offset: 16, life: [0.2, 0.3] });
  });
  on('playerFreed', (e) => E.pop(fx, e.pos.x, e.pos.y, 0xbff4ff, 0, 0.8));
  on('playerCrushed', (e) => {
    E.splat(fx, e.pos, e.dir, PALETTE.clawd);
  });
  on('playerDied', (e) => {
    E.dots(fx, e.pos.x, e.pos.y, 18, PALETTE.clawd, [80, 280], { size: [0.35, 0.7] });
    E.stars(fx, e.pos.x, e.pos.y, 8, 0xffe0c8, 18, { speed: 150 });
    E.ring(fx, e.pos.x, e.pos.y, 12, 60, 0xffc0a8, 0.4, { thick: true, alpha: 0.7 });
    E.flare(fx, e.pos.x, e.pos.y, 30, 0xffd0b8, 0.25, 0.8);
  });
  on('respawn', (e) => {
    E.ring(fx, e.pos.x, e.pos.y, 60, 16, 0xe8fbff, 0.4, { alpha: 0.8 });
    E.sparkle(fx, e.pos.x, e.pos.y, 0xffe8d8, 10, 24);
    E.airBubbles(fx, e.pos.x, e.pos.y + 10, 6, 16);
  });
  on('pickup', (e) => {
    const col = e.prize === 'letter' ? EXTRA_COLORS[Math.max(0, Math.min(4, e.letter))] : PRIZE_COLOR[e.prize];
    E.pop(fx, e.pos.x, e.pos.y, col, 0, 0.9);
    E.stars(fx, e.pos.x, e.pos.y, 10, col, 18, { speed: 180, size: 0.6 });
    E.ring(fx, e.pos.x, e.pos.y, 14, 58, col, 0.4, { thick: true, alpha: 0.7 });
    E.flare(fx, e.pos.x, e.pos.y, 26, col, 0.25, 0.9);
  });
  on('extraLife', (e) => {
    E.confetti(fx, e.pos.x, e.pos.y, 40);
    E.sparkle(fx, e.pos.x, e.pos.y, 0xfff0a0, 12, 30);
  });
  on('invincible', () => {
    const p = state().player.pos;
    for (let i = 0; i < 5; i++) E.ring(fx, p.x, p.y, 12, 70 + i * 10, EXTRA_COLORS[i], 0.5, { delay: i * 0.05, alpha: 0.8 });
    E.sparkle(fx, p.x, p.y, 0xfff0a0, 12, 24);
  });
  on('jewelTouch', (e) => {
    E.stars(fx, e.pos.x, e.pos.y, 5, PALETTE.jewel, 10, { speed: 100, size: 0.5 });
    E.flare(fx, e.pos.x, e.pos.y, 14, PALETTE.jewel, 0.2, 0.8);
  });
  on('jewelsComplete', (e) => {
    E.flare(fx, e.pos.x, e.pos.y, 60, 0xfff0c0, 0.4, 0.8, 140);
    E.sparkle(fx, e.pos.x, e.pos.y, 0xfff2b0, 16, 50);
    E.confetti(fx, e.pos.x, e.pos.y, 24);
    zoomV += 0.4;
  });
  on('points', (e) => {
    if (!e.quiet) popup(e);
  });
  on('shake', (e) => {
    trauma = Math.min(1, trauma + e.amount * 0.6);
  });
  on('flash', (e) => {
    // A blast flash always burns warm: fire, never a colour of the bubbles.
    flashColor = blastFlash ? 0xffa040 : e.color;
    flashA = Math.max(flashA, Math.min(0.6, e.alpha));
  });
  on('roundClear', (e) => {
    // Fireworks over the board that grow with the bonus (ui adds the banner and confetti on screen).
    const n = 6 + Math.min(8, Math.floor(e.bonus / 800)) + Math.min(3, Math.max(0, e.mult - 1));
    const size = 0.95 + Math.min(0.55, e.bonus / 10000);
    celebrate(n, size, 0.15, Math.max(0.16, 3 / n));
    const p = state().player.pos;
    vring(p.x, p.y, 20, 140, 0.6, 6, 0xfff0a0, { alpha: 0.9 });
    E.sparkle(fx, p.x, p.y, 0xfff2b0, 12, 30);
  });
  on('tallyDone', (e) => {
    if (e.big) {
      // The finale volley: several shells at once, then a second wave.
      celebrate(5, 1.3, 0, 0.07);
      celebrate(4, 1.1, 0.55, 0.12);
      vring(FIELD_W / 2, FIELD_H / 2, 60, 520, 0.9, 10, 0xffd166, { alpha: 0.85 });
    } else celebrate(2, 0.9, 0, 0.2);
  });

  ctx.appEvents.on('sourceReset', reset);

  function reset(): void {
    fx.clear();
    for (const p of popups) {
      p.text.removeFromParent();
      textPool.push(p.text);
    }
    popups.length = 0;
    for (const d of decals) freeDecal(d);
    decals.length = 0;
    for (const r of rings) {
      r.g.clear();
      r.g.removeFromParent();
      ringPool.push(r.g);
    }
    rings.length = 0;
    shows.length = 0;
    blastFlash = false;
    waves.length = 0;
    trauma = 0;
    kickX = kickY = kickVX = kickVY = 0;
    zoom = zoomV = 0;
    flashA = 0;
  }

  // ---------------------------------------------------------------- update

  return {
    update(dt: number, _state: Readonly<GameState>) {
      const wdt = ctx.time.worldDt;
      fx.step(wdt, ctx.time.frame);

      // Bloom pass (see above).
      // Skipped at 'low' adaptive quality (see QualityLevel).
      const glowing = fx.glowCount > 0 && ctx.getApp().quality !== 'low';
      if (glowing) {
        const r = ctx.app.renderer;
        r.render({ container: fx.glowContainer, target: bloomA, clear: true, clearColor: [0, 0, 0, 0] });
        r.render({ container: bloomSrc, target: bloomB, clear: true, clearColor: [0, 0, 0, 0] });
      }
      bloom.visible = glowing;

      blastFlash = false;

      // Celebration fireworks (world time: they wait in a pause).
      for (let i = shows.length - 1; i >= 0; i--) {
        const sh = shows[i];
        sh.t -= wdt;
        if (sh.t > 0) continue;
        shows.splice(i, 1);
        E.firework(fx, sh.x, sh.y, sh.color, sh.size, amount());
        vring(sh.x, sh.y, 12, 125 * sh.size, 0.6, 5, sh.color, { delay: 0.32, ink: 0.45 });
        vring(sh.x, sh.y, 8, 80 * sh.size, 0.45, 3, 0xffffff, { delay: 0.36, ink: 0.3, alpha: 0.85 });
      }

      // Vector rings: fast ease-out growth, thinning and fading as they go.
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.t += wdt;
        const g = r.g;
        if (r.t < r.delay) {
          g.visible = false;
          continue;
        }
        const k = (r.t - r.delay) / r.life;
        if (k >= 1) {
          g.clear();
          g.removeFromParent();
          ringPool.push(g);
          rings.splice(i, 1);
          continue;
        }
        g.visible = true;
        const e = 1 - (1 - k) ** 3;
        const rad = r.r0 + (r.r1 - r.r0) * e;
        const w = Math.max(1, r.width * (1 - 0.65 * k));
        const a = r.alpha * (1 - k * k);
        g.clear();
        if (r.ink > 0) g.circle(0, 0, rad).stroke({ width: w + 5, color: PALETTE.ink, alpha: a * r.ink });
        g.circle(0, 0, rad).stroke({ width: w, color: r.color, alpha: a });
      }

      // Decals: splash in, hold, fade.
      for (let i = decals.length - 1; i >= 0; i--) {
        const d = decals[i];
        d.t += wdt;
        if (d.t >= d.life) {
          freeDecal(d);
          decals.splice(i, 1);
          continue;
        }
        const g = Math.min(1, d.t / d.grow);
        const sw = 0.4 + 0.6 * (1 - (1 - g) ** 3);
        d.root.scale.set(d.sx * sw, d.sy * sw);
        d.root.alpha = d.alpha * Math.min(1, d.t * 20) * (1 - smoothstep(d.hold, d.life, d.t));
      }

      // Camera: trauma shake + spring kick + punch zoom (real dt so it settles in hit-stop too).
      trauma = Math.max(0, trauma - dt * 1.7);
      const s = trauma * trauma;
      const t = ctx.time.now;
      const ox = (Math.sin(t * 47.3) + Math.sin(t * 31.7 + 1.3) * 0.6) * 7 * s;
      const oy = (Math.cos(t * 41.1) + Math.cos(t * 23.9 + 0.7) * 0.6) * 7 * s;
      const rot = Math.sin(t * 37.7 + 2.1) * 0.0035 * s;
      let left = dt;
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 240);
        left -= h;
        kickVX += (-kickX * 260 - kickVX * 18) * h;
        kickVY += (-kickY * 260 - kickVY * 18) * h;
        kickX += kickVX * h;
        kickY += kickVY * h;
        zoomV += (-zoom * 300 - zoomV * 20) * h;
        zoom += zoomV * h * 0.1;
      }
      world.position.set(VIEW_W / 2 + ox + kickX, VIEW_H / 2 + oy + kickY);
      world.rotation = rot;
      // A hair of zoom while shaking so the edges never show.
      world.scale.set(1 + Math.max(0, zoom) + 0.012 * s + Math.min(0.006, (Math.abs(kickX) + Math.abs(kickY)) * 0.001));

      // Popups: pop in with overshoot, drift clear of the middle, fade (world
      // time: they freeze in a pause). Placed through the camera transform.
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.t += wdt;
        const k = p.t / p.life;
        if (k >= 1) {
          p.text.removeFromParent();
          textPool.push(p.text);
          popups.splice(i, 1);
          continue;
        }
        let sc: number;
        if (k < 0.08) sc = 0.45 + (1.25 - 0.45) * (k / 0.08);
        else if (k < 0.18) sc = 1.25 - 0.25 * ((k - 0.08) / 0.1);
        else sc = 1;
        const m = 1 - (1 - Math.min(1, k * 1.3)) ** 3;
        tmpA.set(p.x + p.dx * m, p.y + p.dy * m);
        ctx.arena.toGlobal(tmpA, tmpB);
        popupRoot.toLocal(tmpB, undefined, tmpA);
        p.text.position.set(tmpA.x, tmpA.y);
        p.text.scale.set(sc * world.scale.x);
        p.text.rotation = Math.sin(p.t * 9) * 0.035 * (1 - k) + p.spin * 0.02;
        p.text.alpha = Math.min(1, p.t * 30) * (1 - smoothstep(0.72, 1, k));
      }

      // Flash.
      flashA = Math.max(0, flashA - dt * (1.2 + flashA * 3));
      flash.alpha = flashA;
      flash.tint = flashColor;
      flash.visible = flashA > 0.003;

      // Shockwaves.
      if (shock) {
        for (let i = waves.length - 1; i >= 0; i--) {
          waves[i].t += wdt;
          if (waves[i].t >= waves[i].life) waves.splice(i, 1);
        }
        const active = waves.length > 0;
        if (active) {
          const scale = ctx.view.scale * world.scale.x;
          // Global px of the arena origin (filterArea = the visible rect, see below).
          for (let i = 0; i < MAX_WAVES; i++) {
            const w = waves[i];
            if (!w) {
              shock.setWave(i, 0, 0, 0, 0, 1);
              continue;
            }
            const k = w.t / w.life;
            const g = ctx.arena.toGlobal({ x: w.x, y: w.y });
            const r = w.r1 * (1 - (1 - k) ** 2.2) * scale;
            shock.setWave(i, g.x, g.y, r, w.strength * (1 - k) * ctx.view.scale, (18 + 26 * k) * scale);
          }
          // The filter must cover the whole visible world (a filter only draws
          // its own area). On huge canvases (5K) it runs at a capped
          // resolution instead, so an explosion, the busiest moment, never
          // costs a full-resolution extra pass of the whole screen.
          const v = ctx.view.visible;
          filterRect.x = v.x;
          filterRect.y = v.y;
          filterRect.width = v.w;
          filterRect.height = v.h;
          world.filterArea = filterRect;
          const rr = ctx.app.renderer.resolution;
          const px = ctx.app.renderer.width * ctx.app.renderer.height;
          shock.resolution = px > SHOCK_MAX_PX ? Math.max(1, rr * Math.sqrt(SHOCK_MAX_PX / px)) : rr;
          const o = world.toGlobal({ x: v.x, y: v.y });
          shock.setOrigin(Math.max(0, o.x), Math.max(0, o.y));
          if (!filtered) {
            world.filters = [shock];
            filtered = true;
          }
        } else if (filtered) {
          world.filters = null;
          world.filterArea = undefined as unknown as Rectangle;
          filtered = false;
        }
      }
    },
    reset,
    destroy() {
      for (const off of offs) off();
      reset();
      world.filters = null;
      root.destroy({ children: true });
      bloomSrc.destroy();
      bloomA.destroy(true);
      bloomB.destroy(true);
      decalRoot.destroy({ children: true });
      postRoot.destroy({ children: true });
      popupRoot.destroy({ children: true });
      for (const g of ringPool) g.destroy();
      for (const d of decalPool) d.root.destroy();
      for (const t of textPool) t.destroy();
    },
  };
}

function lightenHex(hex: number, k: number): number {
  return E.lighten(hex, k);
}

/** A splat colour that stays saturated on every floor (boost chroma, keep it mid-bright). */
function vivid(hex: number): number {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const m = (r + g + b) / 3;
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(m + (v - m) * 1.35)));
  return (c(r) << 16) | (c(g) << 8) | c(b);
}

function hexCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}
