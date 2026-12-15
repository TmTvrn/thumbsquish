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
 *
 * Peaks: the camera "punches" (a held zoom toward a focus, real time) on big
 * blasts, chains of 3+ and, hardest, on the blow that clears a round, where
 * radial speed lines (post) converge on the last kill and a second particle
 * pool stepped on REAL time plays the celebration at full speed over the
 * hit-stop slow motion. The fx layer is clipped to the arena, so rings and
 * fireworks never spill over the side panels.
 */

import { BlurFilter, Container, FillGradient, Graphics, Point, Rectangle, RenderTexture, Sprite, Text, TextStyle, type Texture } from 'pixi.js';
import { CELL, ENEMY_INFO, EXTRA_COLORS, FIELD_H, FIELD_W, FIELD_X, FIELD_Y, PALETTE, ROUND_COUNT, VIEW_H, VIEW_W } from '../../sim/constants';
import type { SimEventOf } from '../../sim/events';
import { lerpPos } from '../../sim/grid';
import type { BiomeId, BubbleKind, Dir, EnemyKind, GameState, PrizeKind, Vec2 } from '../../sim/types';
import { canvasTexture, lerpColor, pixelTexture, prng, setBakeRenderer, smoothstep } from '../bubbles/raster';
import type { RenderContext, RenderModule } from '../context';
import * as E from './effects';
import { getParticles, Particles, rand, TAU } from './particles';
import { MAX_WAVES, ShockwaveFilter } from './shockwave';
import { pickClearLayout } from '../ui/clearlayout';

const GOLD = 0xffd166;
/** White-hot colour of a big blast's first flash frame (the sim sends it). */
const WHITE_HOT = 0xfff1dc;
const FIRE_FLASH = 0xffa040;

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
  /** Real seconds left of a quick fade-out (round clear hush), or -1. */
  out: number;
  /** Scale on top of the pop-in (the finale's squish popups are bigger). */
  boost: number;
  /** Finale squish popups: a gold trim drawn behind the number, and a small "FINALE" tag above it. */
  back: Text | null;
  tag: Text | null;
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
  /** 0..1: how long a bubble has sat on it (covered decals fade faster and lighter). */
  cover: number;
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
  /** Runs on real time (celebrations keep their speed through hit-stop slow motion). */
  real: boolean;
}

/** A queued celebration firework (real time; waits in a pause). */
interface Show {
  t: number;
  x: number;
  y: number;
  color: number;
  size: number;
  /** Seconds from launch to burst (≈0: bursts in place). */
  climb: number;
  /** Vector shock rings with the burst (off for the finale's quiet edge shells). */
  rings: boolean;
}

interface Wave {
  x: number;
  y: number;
  t: number;
  life: number;
  r1: number;
  strength: number;
  real: boolean;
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

/** A thin band hugging the arena frame (the finale's kill pulse: the board interior stays untouched). */
function rimBandTexture(): Texture {
  return pixelTexture(150, 110, (x, y, acc) => {
    const px = Math.abs(x) / 75;
    const py = Math.abs(y) / 55;
    const d = Math.max(px, py) * 0.75 + Math.hypot(px, py) * 0.25;
    const v = smoothstep(0.86, 1.0, d);
    acc[0] = acc[1] = acc[2] = acc[3] = v;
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
  // Everything in the fx layer is clipped to the arena frame AS SEEN ON SCREEN
  // (the mask lives in screen space, in the post layer, so a zoomed camera
  // never lets rings or fireworks spill over the side panels): blast shock
  // rings and fireworks hit the arena frame instead. The shared particle root
  // (bubbles emits into it too) moves under the clip.
  const clip = new Container({ label: 'fx.clip' });
  const clipMask = new Graphics({ label: 'fx.clipMask' }).rect(FIELD_X - 3, FIELD_Y - 3, FIELD_W + 6, FIELD_H + 6).fill({ color: 0xffffff });
  clip.mask = clipMask;
  ctx.layers.fx.addChild(clip);
  clip.addChild(fx.root);
  const root = new Container({ label: 'fx.root' });
  clip.addChild(root);
  /**
   * Celebration particles (round clear, finale fireworks, the final-blow
   * burst): a second pool stepped on REAL time, so the celebration bursts at
   * full speed while the world hangs in the clear's hit-stop slow motion.
   */
  const celeb = new Particles();
  celeb.root.label = 'fx.celebration';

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

  // Crisp vector rings, above the particles; then the celebration pool on top.
  const ringRoot = new Container({ label: 'fx.rings' });
  root.addChild(ringRoot, celeb.root);
  const rings: VRing[] = [];
  const ringPool: Graphics[] = [];

  // Celebration fireworks queued by round clear / tally.
  const shows: Show[] = [];

  // Post: vignette, speed lines (final blow), flash.
  const postRoot = new Container({ label: 'fx.post' });
  ctx.layers.post.addChildAt(postRoot, 0);
  const vignette = new Sprite(vignetteTexture());
  const flash = new Sprite(whiteTexture());
  flash.blendMode = 'add';
  flash.alpha = 0;
  // Radial speed lines converging on the final blow (screen space, clipped to the arena).
  const lines = new Graphics({ label: 'fx.speedLines' });
  const linesMask = new Graphics({ label: 'fx.speedLinesMask' }).rect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H).fill({ color: 0xffffff });
  lines.mask = linesMask;
  lines.visible = false;
  /**
   * The Abyssal Finale's kill pulse: a thin dark band that throbs in at
   * the arena frame on every finale kill (the middle stays clear, so the
   * flattened fish still reads), so the round's kills land heavier.
   */
  const rimPulse = new Sprite(rimBandTexture());
  rimPulse.label = 'fx.finalePulse';
  rimPulse.position.set(FIELD_X, FIELD_Y);
  rimPulse.width = FIELD_W;
  rimPulse.height = FIELD_H;
  rimPulse.tint = 0x0a0418;
  rimPulse.alpha = 0;
  rimPulse.visible = false;
  let rimA = 0;
  /** ...and a hot gold edge light on top of it (additive), so the pulse reads as a celebration, not damage. */
  const rimGold = new Sprite(rimPulse.texture);
  rimGold.label = 'fx.finaleGold';
  rimGold.position.set(FIELD_X, FIELD_Y);
  rimGold.width = FIELD_W;
  rimGold.height = FIELD_H;
  rimGold.tint = 0xffc23a;
  rimGold.blendMode = 'add';
  rimGold.alpha = 0;
  rimGold.visible = false;
  let rimGA = 0;
  postRoot.addChild(vignette, rimPulse, rimGold, clipMask, linesMask, lines, flash);
  let flashA = 0;
  let flashColor = 0xffffff;
  /** The flash covers the whole screen (a big blast's white-hot frame) or just the arena frame (the rest). */
  let flashFull = false;
  /** Real seconds left of a big blast's white-hot first flash frame (then it burns warm). */
  let hotT = 0;
  /** Set by 'explode' so the sim's flash in the same step burns warm (fire), whatever its colour. */
  let blastFlash = false;
  /** Speed lines: strength follows the camera punch that started them. */
  let linesOn = false;
  let linesPeak = 1;
  let linesColor = 0xffffff;
  let linesRedraw = 0;
  /** Where the lines converge (arena px). */
  let linesX = 0;
  let linesY = 0;
  let linesInner = 150;

  // Final blow: the last kill's position (arena px) and when it happened (real s).
  const lastKill = { x: FIELD_W / 2, y: FIELD_H / 2, t: -99 };
  const noteKill = (p: Vec2) => {
    lastKill.x = p.x;
    lastKill.y = p.y;
    lastKill.t = ctx.time.now;
  };
  /** Ongoing celebration volleys through a round clear (real time). */
  const volley = { on: false, next: 0, left: 0, every: 0.45, n: 1, size: 1, finale: false };
  /** Open spots (arena px) for fireworks this clear, and the last few used. */
  const spots: Vec2[] = [];
  const recentSpots: Vec2[] = [];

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
    if (flashFull) {
      flash.position.set(v.x, v.y);
      flash.width = v.w;
      flash.height = v.h;
    } else {
      flash.position.set(FIELD_X, FIELD_Y);
      flash.width = FIELD_W;
      flash.height = FIELD_H;
    }
  }
  layoutPost();
  /** Start (or strengthen) a flash; `full` = whole screen, else the arena frame only. */
  function flashOn(color: number, alpha: number, full = false): void {
    flashColor = color;
    flashA = Math.max(flashA, alpha);
    if (full !== flashFull) {
      flashFull = full;
      layoutPost();
    }
  }

  // Camera.
  const world = ctx.world;
  world.pivot.set(VIEW_W / 2, VIEW_H / 2);
  world.position.set(VIEW_W / 2, VIEW_H / 2);
  let trauma = 0;
  let kickX = 0;
  let kickY = 0;
  let kickVX = 0;
  let kickVY = 0;
  /**
   * Camera punch: a quick zoom toward a focus (stage px) that snaps in with a
   * little overshoot, holds, then eases back. Real time, so a punch held
   * through hit-stop slow motion reads as a held breath. One at a time: a
   * weaker punch never cuts a stronger one short.
   */
  const punchS = { on: false, t: 0, from: 0, peak: 0, attack: 0.07, hold: 0, release: 0.3, pull: 1 };
  let focusX = VIEW_W / 2;
  let focusY = VIEW_H / 2;
  let focusTX = focusX;
  let focusTY = focusY;
  let punchZ = 0;
  /**
   * The punch zoom happens INSIDE a fixed window: `world` only ever shakes
   * (a few px), while the zoom scales the arena's action layers (danger,
   * decals, entities, bubbleOverlay, fx) about the focus, clamped so they
   * always cover the arena and masked to the arena rect. The floor, the arena
   * rim (seabed) and the side panels never scale, so the frame stays intact
   * and nothing slides under a panel.
   */
  const zoomLayers: Container[] = [ctx.layers.danger, ctx.layers.decals, ctx.layers.entities, ctx.layers.bubbleOverlay, ctx.layers.fx];
  const zoomMasks = zoomLayers.map((_, i) =>
    new Graphics({ label: `fx.zoomMask${i}` }).rect(1, 1, FIELD_W - 2, FIELD_H - 2).fill({ color: 0xffffff }),
  );
  // The masks join the arena (unzoomed, so they hold the frame's rect) only
  // while assigned: a mask is never drawn, a loose white rect would be.
  let zoomMasked = false;
  /** The current content zoom (1 = none) and the arena-local layer transform. */
  let contentZ = 1;
  function setZoomMasks(on: boolean): void {
    if (on === zoomMasked) return;
    zoomMasked = on;
    for (let i = 0; i < zoomLayers.length; i++) {
      if (on) {
        ctx.arena.addChild(zoomMasks[i]);
        zoomLayers[i].mask = zoomMasks[i];
      } else {
        zoomLayers[i].mask = null;
        zoomMasks[i].removeFromParent();
      }
    }
  }
  function resetZoomLayers(): void {
    setZoomMasks(false);
    contentZ = 1;
    for (const l of zoomLayers) {
      l.pivot.set(0, 0);
      l.position.set(0, 0);
      l.scale.set(1);
    }
  }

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
  /** The finale's gold trim: the same number with a fat gold stroke and an ink shadow, drawn behind it. */
  function trimStyle(tier: number): TextStyle {
    const key = 'trim' + tier;
    let st = styles.get(key);
    if (!st) {
      const t = TIERS[tier];
      const ink = Math.round(t.size * 0.2 + 2);
      st = new TextStyle({
        fontFamily: 'Fredoka',
        fontWeight: '700',
        fontSize: t.size,
        fill: GOLD,
        stroke: { color: 0xffc23a, width: ink + 9, join: 'round' },
        dropShadow: { color: 0x2a1400, alpha: 0.85, blur: 3, distance: 3, angle: Math.PI / 2 },
        letterSpacing: 1,
        padding: 10,
      });
      styles.set(key, st);
    }
    return st;
  }
  const tagStyle = new TextStyle({
    fontFamily: 'Fredoka',
    fontWeight: '700',
    fontSize: 15,
    fill: new FillGradient({
      type: 'linear',
      start: { x: 0, y: 0 },
      end: { x: 0, y: 1 },
      colorStops: [
        { offset: 0.2, color: '#fff6c8' },
        { offset: 0.9, color: hexCss(0xffb21c) },
      ],
      textureSpace: 'local',
    }),
    stroke: { color: 0x2a1000, width: 5, join: 'round' },
    dropShadow: { color: 0x000000, alpha: 0.45, blur: 2, distance: 2, angle: Math.PI / 2 },
    letterSpacing: 3,
    padding: 4,
  });
  function freePopup(p: Popup): void {
    p.text.removeFromParent();
    textPool.push(p.text);
    if (p.back) {
      p.back.removeFromParent();
      textPool.push(p.back);
    }
    if (p.tag) {
      p.tag.removeFromParent();
      textPool.push(p.tag);
    }
  }
  // Pop-in overshoot is drawn from a texture rendered this much sharper, so it never goes soft.
  const POPUP_RES = 1.3;

  ctx.appEvents.on('resize', () => {
    layoutPost();
    for (const p of popups) {
      p.text.resolution = ctx.view.textResolution * POPUP_RES;
      if (p.back) p.back.resolution = p.text.resolution;
      if (p.tag) p.tag.resolution = p.text.resolution;
    }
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
    const d = decalPool.pop() ?? { root: new Container({ label: 'fx.decal' }), sprites: [], t: 0, life: 1, hold: 0, alpha: 1, grow: 0.12, sx: 1, sy: 1, cover: 0 };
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
    d.cover = 0;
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

  function vring(x: number, y: number, r0: number, r1: number, life: number, width: number, color: number, opts: { delay?: number; ink?: number; alpha?: number; real?: boolean } = {}): void {
    if (rings.length >= 36) {
      const old = rings.shift()!;
      old.g.clear();
      old.g.removeFromParent();
      ringPool.push(old.g);
    }
    const g = ringPool.pop() ?? new Graphics({ label: 'fx.ring' });
    g.clear();
    g.position.set(x, y);
    ringRoot.addChild(g);
    rings.push({ g, x, y, t: 0, delay: opts.delay ?? 0, life, r0, r1, width, color, ink: opts.ink ?? 0.55, alpha: opts.alpha ?? 1, real: !!opts.real });
  }

  function shockwave(pos: Vec2, radius: number, strength: number, life: number, real = false): void {
    // Pure decoration: skipped at 'low' quality (and on WebGPU, see above).
    if (!shock || quality() === 'low') return;
    if (waves.length >= MAX_WAVES) waves.shift();
    waves.push({ x: pos.x, y: pos.y, t: 0, life, r1: radius, strength, real });
  }

  // ------------------------------------------------------------ camera punch

  function punchLevel(): number {
    const p = punchS;
    if (!p.on) return 0;
    if (p.t < p.attack) {
      // Snap in with a little overshoot (ease-out-back).
      const u = p.t / p.attack;
      const c = 1.9;
      const e = 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
      return p.from + (p.peak - p.from) * e;
    }
    const r = p.t - p.attack - p.hold;
    if (r <= 0) return p.peak;
    const u = Math.min(1, r / p.release);
    return p.peak * (1 - u * u * (3 - 2 * u));
  }

  /**
   * Zoom the camera by `peak` (0.1 = 10 %) toward `pos` (arena px), hold for
   * `hold` real seconds, then ease back over `release`. `pull` leans the
   * camera so the focus drifts toward the screen centre while zoomed.
   */
  function punch(peak: number, pos: Vec2, hold: number, release: number, pull = 1): void {
    const cur = punchLevel();
    if (punchS.on && peak < cur) return;
    const idle = cur < 0.004;
    punchS.on = true;
    punchS.t = 0;
    punchS.from = cur;
    punchS.peak = peak;
    punchS.attack = 0.07;
    punchS.hold = hold;
    punchS.release = release;
    punchS.pull = pull;
    focusTX = FIELD_X + pos.x;
    focusTY = FIELD_Y + pos.y;
    if (idle) {
      focusX = focusTX;
      focusY = focusTY;
    }
  }

  /** Recent squishes (arena px, real time): a chain's punch keeps all of them in view. */
  const squishes: Array<{ x: number; y: number; dx: number; dy: number; t: number }> = [];
  function noteSquish(p: Vec2, d: Dir): void {
    if (squishes.length >= 12) squishes.shift();
    squishes.push({ x: p.x, y: p.y, dx: d.x, dy: d.y, t: ctx.time.now });
  }

  /**
   * Where a chain's punch zooms toward (arena px): the chain's centre, pushed
   * out toward the arena edge when the chain runs near one, so every splat,
   * ring and popup of the chain (and the bubble still carrying the last fish)
   * stays inside the arena window after a zoom of `peak`. Zooming about a
   * point ON the edge keeps that edge fixed, so nothing near it is cut off.
   */
  function chainFocus(peak: number, at: Vec2): Vec2 {
    let x0 = at.x;
    let x1 = at.x;
    let y0 = at.y;
    let y1 = at.y;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const q of squishes) {
      if (ctx.time.now - q.t > 1.2) continue;
      // The squish, the popup above it and where the bubble carries the fish.
      x0 = Math.min(x0, q.x - 52, q.x + q.dx * 60 - 30);
      x1 = Math.max(x1, q.x + 52, q.x + q.dx * 60 + 30);
      y0 = Math.min(y0, q.y - 84, q.y + q.dy * 60 - 30);
      y1 = Math.max(y1, q.y + 34, q.y + q.dy * 60 + 30);
      sx += q.x;
      sy += q.y;
      n++;
    }
    if (n === 0) return at;
    const m = 10;
    const axis = (a: number, b: number, c: number, size: number) => {
      a = Math.max(0, a);
      b = Math.min(size, b);
      // Screen pos of q after the zoom (about f): q + peak * (q - f).
      const lo = b - (size - m - b) / peak;
      const hi = a + (a - m) / peak;
      const f = lo <= hi ? Math.max(lo, Math.min(hi, c)) : (lo + hi) / 2;
      return Math.max(0, Math.min(size, f));
    };
    return { x: axis(x0, x1, sx / n, FIELD_W), y: axis(y0, y1, sy / n, FIELD_H) };
  }

  /** Radial speed lines converging on `pos` (arena px) while the current punch holds. */
  function speedLines(pos: Vec2, color: number, inner: number): void {
    linesOn = true;
    linesPeak = Math.max(0.001, punchS.peak);
    linesColor = color;
    linesInner = inner;
    linesRedraw = 0;
    linesX = pos.x;
    linesY = pos.y;
  }

  function drawLines(): void {
    const n = quality() === 'low' ? 34 : 64;
    const R = 1700;
    // Centre: the kill's screen position through the current camera.
    tmpA.set(linesX, linesY);
    ctx.layers.fx.toGlobal(tmpA, tmpB);
    postRoot.toLocal(tmpB, undefined, tmpA);
    const cx = tmpA.x;
    const cy = tmpA.y;
    lines.clear();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.05, 0.05);
      const w = rand(0.004, 0.012);
      const r0 = linesInner * rand(1, 1.8);
      const c = Math.cos(a);
      const s = Math.sin(a);
      lines.poly([
        cx + c * r0, cy + s * r0,
        cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R,
        cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R,
      ]);
    }
    lines.fill({ color: linesColor, alpha: 1 });
  }

  // ------------------------------------------------------------ celebration spots

  /** The firework spots for this round clear: open water clear of ui's band and panel and of Clawd. */
  function computeSpots(finale: boolean): void {
    spots.length = 0;
    recentSpots.length = 0;
    const s = state();
    // ui places its band and tally with the same pick (src/render/ui/clearlayout.ts).
    const p = lerpPos(s.player, ctx.time.alpha, { x: 0, y: 0 });
    const L = pickClearLayout(finale, s.player.state !== 'dead' ? p : null, s.airs.map((a) => lerpPos(a, ctx.time.alpha, { x: 0, y: 0 })));
    const band = L.band;
    const panel = L.tally;
    hushPopups(band);
    // Shells burst ~115 px wide: keep their centres off the arena frame.
    for (let y = 90; y <= FIELD_H - 100; y += 44) {
      for (let x = 105; x <= FIELD_W - 105; x += 50) {
        if (y > band.y0 - 30 && y < band.y1 + 24) continue;
        if (x > panel.x0 - 34 && x < panel.x1 + 34 && y > panel.y0 - 34 && y < panel.y1 + 28) continue;
        if (Math.hypot(x - p.x, y - p.y) < 120) continue;
        spots.push({ x, y });
      }
    }
  }

  /**
   * The finale's firework spots: the arena's corners and edges only (a band
   * ~110 px deep along the frame), away from Clawd, so the centre (the title
   * lockup) and the board stay clean.
   */
  function edgeSpots(): void {
    const s = state();
    const p = lerpPos(s.player, ctx.time.alpha, { x: 0, y: 0 });
    const alive = s.player.state !== 'dead';
    const all = spots.slice();
    spots.length = 0;
    const D = 115;
    for (let y = 80; y <= FIELD_H - 80; y += 40) {
      for (let x = 85; x <= FIELD_W - 85; x += 45) {
        const edge = x < D || x > FIELD_W - D || y < D || y > FIELD_H - D;
        if (!edge) continue;
        if (alive && Math.hypot(x - p.x, y - p.y) < 150) continue;
        if (hushBand && hits(hushBand, { x0: x - 60, y0: y - 60, x1: x + 60, y1: y + 60 })) continue;
        spots.push({ x, y });
        // Corners count double (they get picked more).
        if ((x < D || x > FIELD_W - D) && (y < D || y > FIELD_H - D)) spots.push({ x, y });
      }
    }
    if (!spots.length) for (const c of all) spots.push(c);
  }

  /** A spot far from the last few bursts (spreads volleys across the screen). */
  function pickSpot(): Vec2 {
    if (!spots.length) return { x: rand(80, FIELD_W - 80), y: rand(70, 200) };
    let best = spots[0];
    let bestScore = -1;
    for (let i = 0; i < 7; i++) {
      const c = spots[(Math.random() * spots.length) | 0];
      let d = 900;
      for (const r of recentSpots) d = Math.min(d, Math.hypot(c.x - r.x, c.y - r.y));
      const score = d + rand(0, 70);
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    recentSpots.push(best);
    if (recentSpots.length > 5) recentSpots.shift();
    return { x: best.x + rand(-14, 14), y: best.y + rand(-12, 12) };
  }

  // ------------------------------------------------------------ popups

  const ARENA_CX = VIEW_W / 2 - FIELD_X; // screen centre in arena px
  /** Popups keep this far inside the arena frame (arena px). */
  const MARGIN = 16;
  function boxOf(x: number, y: number, w: number, h: number): Box {
    return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
  }
  function flight(x: number, y: number, dx: number, dy: number, w: number, h: number): Box {
    const a = boxOf(x, y, w, h);
    const b = boxOf(x + dx, y + dy, w, h);
    return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
  }
  const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

  /** Popup fade-out time on round clear (real s). */
  const HUSH_FADE = 0.18;
  /** Through a round clear: the headline's band (arena px); no popup may sit under it. */
  let hushBand: Box | null = null;
  /** The Abyssal Finale's clear is playing (fx keeps itself restrained under ui's title). */
  let finaleHush = false;
  function hushPopups(band: Box): void {
    hushBand = { x0: band.x0 - 30, y0: band.y0 - 24, x1: band.x1 + 30, y1: band.y1 + 24 };
    // Only what would sit under the headline fades; the rest of the chain's
    // popups (the climax's 200 / 400 / 800) play out at full strength. The
    // finale's quiet clear hushes them all.
    // ui holds its band back while the chain's callout reads, so a regular
    // clear lets them hold a beat before fading.
    for (const p of popups) if (p.out < 0 && (finaleHush || hits(hushBand, p.box))) p.out = HUSH_FADE + (finaleHush ? 0 : 0.35);
  }

  function popup(e: SimEventOf<'points'>): void {
    // Through a clear, nothing may float up under the centre headline.
    if (hushBand && hits(hushBand, { x0: e.pos.x - 70, y0: e.pos.y - 90, x1: e.pos.x + 70, y1: e.pos.y + 24 })) return;
    const big = e.points >= 1000;
    const tier = big ? 6 : Math.max(0, Math.min(5, e.chain));
    // The Abyssal Finale's squish popups: bigger, and lifted clear of the rings over the catch.
    const fin = e.chain >= 1 && state().round % ROUND_COUNT === 0;
    const boost = fin ? 1.55 : 1;
    const text = textPool.pop() ?? new Text({ text: '', anchor: 0.5 });
    text.style = style(tier);
    text.text = e.points.toLocaleString('en-US');
    text.resolution = ctx.view.textResolution * POPUP_RES;
    text.anchor.set(0.5);
    text.scale.set(1);
    text.rotation = 0;
    // Layout box: the glyphs (the text's bounds include generous line height).
    const w = (text.width - 4) * boost;
    const h = (TIERS[tier].size * 0.95 + 6) * boost;
    // Just above the action, floating up and drifting a little away from the
    // middle of the screen (where banners and callouts live). ui keeps its
    // callouts clear of the band from 88 px above pos to 14 px below it, ±60 px
    // across, so the whole flight stays inside that band.
    const ox = e.pos.x;
    const oy = e.pos.y - (fin ? 62 : 4);
    const away = ox >= ARENA_CX ? 1 : -1;
    const dx = away * 14;
    const dy = -28;
    // Stack: the first spot whose whole flight is clear of every live popup's
    // (in place, then stepping up like a staircase, then sideways).
    const live = popups.filter((p) => p.t < p.life * 0.9);
    // Resting bubbles (cheap boxes a little inside the glass): a popup would rather not sit on one.
    const st = state();
    const rest: Box[] = [];
    // (Squish chains keep their staircase over the lane: only lone awards are nudged.)
    if (e.chain === 0) for (const b of st.bubbles) {
      if (b.moving) continue;
      if (Math.abs(b.pos.x - ox) > 150 || Math.abs(b.pos.y - oy) > 170) continue;
      rest.push({ x0: b.pos.x - 20, y0: b.pos.y - 20, x1: b.pos.x + 20, y1: b.pos.y + 20 });
    }
    // ...nor on Clawd's face.
    if (e.chain === 0 && st.player.state === 'alive') rest.push({ x0: st.player.pos.x - 24, y0: st.player.pos.y - 22, x1: st.player.pos.x + 24, y1: st.player.pos.y + 18 });
    let clearOfPopups: { x: number; y: number; box: Box } | null = null;
    const step = h * 0.9;
    const side = Math.min(w * 0.8, 60);
    const cands: Array<[number, number]> = [[0, 0], [0, -step], [away * side, 0], [away * side, -step], [-away * side, 0], [0, -step * 2], [-away * side, -step], [0, step], [0, -step * 3]];
    let px = ox;
    let py = oy;
    let box: Box | null = null;
    let first: { x: number; y: number; box: Box } | null = null;
    for (let ci = 0; ci < cands.length; ci++) {
      const [cx, cy] = cands[ci];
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
        if (!clearOfPopups) clearOfPopups = { x, y, box: b };
        // Only the first few spots may move it off a bubble (it stays by its catch).
        const settle = { x0: b.x0, y0: b.y0 + (b.y1 - b.y0) * 0.5, x1: b.x1, y1: b.y1 };
        if (rest.every((r) => !hits(r, settle))) {
          px = x;
          py = y;
          box = b;
          break;
        }
      }
      // Nudging off a bubble may only take it a step from its catch.
      if (clearOfPopups && ci >= 2) break;
    }
    if (!box && clearOfPopups) {
      px = clearOfPopups.x;
      py = clearOfPopups.y;
      box = clearOfPopups.box;
    }
    if (!box) {
      px = first!.x;
      py = first!.y;
      box = first!.box;
    }
    text.alpha = 0;
    let back: Text | null = null;
    let tag: Text | null = null;
    if (fin) {
      // Gold-trimmed number with a small FINALE tag riding on top.
      back = textPool.pop() ?? new Text({ text: '', anchor: 0.5 });
      back.style = trimStyle(tier);
      back.text = text.text;
      back.resolution = text.resolution;
      back.anchor.set(0.5);
      back.rotation = 0;
      back.alpha = 0;
      tag = textPool.pop() ?? new Text({ text: '', anchor: 0.5 });
      tag.style = tagStyle;
      tag.text = 'FINALE';
      tag.resolution = text.resolution;
      tag.anchor.set(0.5);
      tag.rotation = 0;
      tag.alpha = 0;
      popupRoot.addChild(back);
    }
    popupRoot.addChild(text);
    if (tag) popupRoot.addChild(tag);
    popups.push({ text, t: 0, life: (big ? 1.5 : 0.95 + Math.min(e.chain, 5) * 0.08) * (fin ? 1.15 : 1), x: px, y: py, dx, dy, w, h, spin: rand(-1, 1), box, out: -1, boost, back, tag });
    if (fin) E.stars(fx, px, py, 5, GOLD, w * 0.45, { speed: 80, size: 0.55 });
    if (big) E.stars(fx, px, py, 8, 0xfff0b0, 34, { speed: 90, size: 0.55 });
    else if (e.chain >= 3) E.stars(fx, px, py, 2 + e.chain, TIERS[tier].bottom, w * 0.4, { speed: 70, size: 0.45 });
  }

  // ------------------------------------------------------------ celebrations

  const SHOW_COLORS = [0x8cc2ff, 0xf0a8ff, 0x7dffc6, 0xffd166, 0xff8a6a, 0x9ff0ff];
  /** The finale's shells: mostly gold, with hot pink and aqua. */
  const FINALE_COLORS = [GOLD, 0xff7ad9, GOLD, 0x7dffe0, 0xffe9a8, 0xffa24a];
  let colorI = 0;
  /** Queue `n` shells `gap` s apart from `start` (real s). climb ≈ 0 bursts in place. */
  function celebrate(n: number, size: number, start: number, gap: number, climb = 0.32, finale = false): void {
    const pal = finale ? FINALE_COLORS : SHOW_COLORS;
    for (let i = 0; i < n; i++) {
      const at = pickSpot();
      shows.push({ t: start + i * gap + rand(-0.03, 0.03), x: at.x, y: at.y, color: pal[colorI++ % pal.length], size: size * rand(0.85, 1.15), climb, rings: !finale });
    }
    if (shows.length > 40) shows.splice(0, shows.length - 40);
  }

  /** Real seconds for celebrations: full speed through hit-stop, stopped in a pause or a card hold. */
  const showDt = (dt: number) => (ctx.time.paused || ctx.time.held ? 0 : dt);

  /**
   * The final blow: the camera punches in on the last kill and holds through
   * the hit-stop slow motion, speed lines converge on it, and a burst of light
   * and stars goes off there. The Abyssal Finale (round % 8 === 0) is the
   * biggest moment in the game: gold shock rings, a gold flash and fireworks
   * across the whole arena that keep going through the clear.
   */
  function finalBlow(e: SimEventOf<'roundClear'>): void {
    const finale = e.round % ROUND_COUNT === 0;
    const recent = ctx.time.now - lastKill.t < 1.5;
    const at = recent ? { x: lastKill.x, y: lastKill.y } : { ...state().player.pos };
    const low = quality() === 'low';
    const amt = amount();
    // Camera: in through the slow motion (0.28 s, finale 0.55 s), then back.
    // (Toward a focus that keeps the whole closing chain, its splats and popups in the window.)
    const peak = finale ? 0.12 : 0.1;
    punch(peak, recent ? chainFocus(peak, at) : at, finale ? 0.62 : 0.36, finale ? 0.75 : 0.55, 2.2);
    trauma = Math.min(1, trauma + (finale ? 0.25 : 0.12));
    if (finale) finaleHush = true;
    computeSpots(finale);
    if (finale) {
      // The finale stays clean: ui owns the headline over a dimmed board, so fx
      // gives the last kill one burst and two crisp gold rings, a soft warm
      // flash (no full-board wash, no sunburst), and fireworks only along the
      // arena's edges and corners, clear of the title and the hero.
      finaleHush = true;
      E.finalBlow(celeb, at.x, at.y, GOLD, false, amt * 0.8);
      vring(at.x, at.y, 22, 250, 0.6, 8, GOLD, { real: true, ink: 0.12 });
      vring(at.x, at.y, 16, 170, 0.5, 4, 0xfff4d0, { delay: 0.07, real: true, ink: 0, alpha: 0.85 });
      flashOn(GOLD, 0.16);
      edgeSpots();
      celebrate(low ? 2 : 4, 1.0, 0.04, 0.08, 0.02, true);
      volley.on = true;
      volley.finale = true;
      volley.every = low ? 0.7 : 0.5;
      volley.n = 1;
      volley.size = 0.95;
      volley.next = 0.5;
      volley.left = 4.5;
      return;
    }
    speedLines(at, 0xffffff, 140);
    E.finalBlow(celeb, at.x, at.y, 0xffd98a, false, amt);
    vring(at.x, at.y, 20, 230, 0.55, 10, 0xffe7a0, { real: true, ink: 0.5 });
    vring(at.x, at.y, 14, 160, 0.45, 5, 0xffffff, { delay: 0.05, real: true, ink: 0.3, alpha: 0.9 });
    flashOn(0xfff6e0, 0.22);
    {
      // Fireworks that grow with the bonus: two at once, then volleys all through the tally.
      const big = Math.min(1, e.bonus / 8000);
      celebrate(2, 0.95 + 0.3 * big, 0.06, 0.1, 0.05);
      volley.on = true;
      volley.finale = false;
      volley.every = (low ? 0.75 : 0.5) - 0.12 * big;
      volley.n = 1 + (big > 0.5 && !low ? 1 : 0) + (e.mult > 2 && !low ? 1 : 0);
      volley.size = 0.95 + 0.35 * big;
      volley.next = 0.3;
      volley.left = 4.6;
    }
    const p = state().player.pos;
    vring(p.x, p.y, 20, 140, 0.6, 6, 0xfff0a0, { alpha: 0.9, real: true });
    E.sparkle(celeb, p.x, p.y, 0xfff2b0, 12, 30);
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
    // Zoom punch on the blast: short, so the board is back before the smoke clears.
    punch(big ? 0.09 : 0.05, e.pos, big ? 0.14 : 0.06, big ? 0.4 : 0.28, 0.8);
    blastFlash = true;
    // The blast's own heat flash, in case the sim sends none.
    flashOn(FIRE_FLASH, big ? 0.32 : 0.24, big);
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
    noteKill(e.pos);
    const col = fishColor(e.kind);
    const s = state();
    const dark = isDark(s.biome);
    const finale = s.round % ROUND_COUNT === 0;
    const k = Math.max(1, Math.min(6, e.chain));
    E.squish(fx, e.pos, e.dir, col, e.chain, dark, amount(), finale);
    noteSquish(e.pos, e.dir);
    if (finale) {
      // The finale's squishes land heavier WITHOUT covering the catch: thin
      // rings centred behind the bubble's travel that start outside the
      // bubble and race outward (faint by the time they cross the flattened
      // fish), a dark + gold band pulse at the frame, a short shake and
      // only a light tinted flash (a full-arena wash would hide the fish).
      const bx = e.pos.x - e.dir.x * 30;
      const by = e.pos.y - e.dir.y * 30;
      vring(bx, by, 58, 190 + k * 24, 0.42, 4, k >= 3 ? 0xffe7a0 : 0xf4fdff, { ink: 0.3, alpha: 0.75 });
      vring(bx, by, 70, 280 + k * 30, 0.6, 3, GOLD, { delay: 0.06, ink: 0.25, alpha: 0.6 });
      vring(bx, by, 80, 360 + k * 30, 0.75, 2, E.lighten(col, 0.55), { delay: 0.12, ink: 0, alpha: 0.45 });
      flashOn(E.lighten(col, 0.5), 0.08 + 0.02 * k);
      rimA = Math.min(0.88, Math.max(rimA, 0.72 + 0.04 * k));
      rimGA = Math.min(0.75, Math.max(rimGA, 0.55 + 0.05 * k));
      // A bright gold starburst ringing the catch (streaks start outside the pancake).
      E.finaleBurst(fx, e.pos, e.dir, k, amount());
      trauma = Math.min(1, trauma + 0.18);
    } else {
      // Crisp ink-edged ring, bigger each chain step.
      const rr = (52 + k * 12) * (dark ? 1.3 : 1);
      vring(e.pos.x, e.pos.y, 14, rr, 0.38, 5 + k, k >= 3 ? 0xffe7a0 : 0xf4fdff);
      if (dark) {
        // Read from across a dark arena: a wide light ring and a brief tinted flash.
        vring(e.pos.x, e.pos.y, 24, 160 + k * 22, 0.55, 6, E.lighten(col, 0.55), { delay: 0.03, ink: 0.35, alpha: 0.9 });
        flashOn(E.lighten(col, 0.6), 0.13 + 0.03 * k);
      }
    }
    smearDecal(e.pos, e.dir, col, e.chain);
    // Chain of three or more: a short zoom punch on the catch.
    if (e.chain >= 3) {
      const peak = 0.055 + 0.012 * Math.min(3, k - 3);
      punch(peak, chainFocus(peak, e.pos), 0.14, 0.34, 0.6);
    }
  });
  on('splat', (e) => {
    if (e.kind !== 'clawd') noteKill(e.pos);
    const col = fishColor(e.kind);
    const dark = isDark(state().biome);
    E.splat(fx, e.pos, e.dir, col, dark);
    splatDecal(e.pos, e.dir, col, e.kind !== 'clawd', rand(0.95, 1.1));
  });
  on('enemyKilled', (e) => {
    noteKill(e.pos);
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
    punch(0.04, e.pos, 0.1, 0.35, 0.6);
  });
  on('points', (e) => {
    if (!e.quiet) popup(e);
  });
  on('shake', (e) => {
    trauma = Math.min(1, trauma + e.amount * 0.6);
  });
  on('flash', (e) => {
    const a = Math.min(finaleHush ? 0.16 : 0.6, e.alpha);
    if (blastFlash) {
      // A blast flash burns warm (fire, never a colour of the bubbles); a big
      // blast's white-hot flash gets its own full-screen first frame before it warms.
      const hot = e.color === WHITE_HOT || e.alpha >= 0.4;
      if (hot) hotT = 0.075;
      flashOn(FIRE_FLASH, a, hot || flashFull);
    } else flashOn(e.color, a);
  });
  on('roundClear', (e) => finalBlow(e));
  on('tallyDone', (e) => {
    if (finaleHush) {
      celebrate(quality() === 'low' ? 1 : 3, 1.0, 0, 0.12, 0.25, true);
      return;
    }
    if (e.big) {
      // A big cash-out: several shells at once, then a second wave.
      celebrate(5, 1.3, 0, 0.07, 0.32, volley.finale);
      celebrate(4, 1.1, 0.55, 0.12, 0.32, volley.finale);
      vring(FIELD_W / 2, FIELD_H / 2, 60, 520, 0.9, 10, GOLD, { alpha: 0.85, real: true });
    } else celebrate(2, 0.9, 0, 0.2);
  });

  ctx.appEvents.on('sourceReset', reset);

  function reset(): void {
    fx.clear();
    celeb.clear();
    volley.on = false;
    spots.length = 0;
    recentSpots.length = 0;
    punchS.on = false;
    punchZ = 0;
    focusX = focusTX = VIEW_W / 2;
    focusY = focusTY = VIEW_H / 2;
    linesOn = false;
    lines.visible = false;
    hotT = 0;
    lastKill.t = -99;
    hushBand = null;
    finaleHush = false;
    for (const p of popups) freePopup(p);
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
    flashA = 0;
    rimA = 0;
    rimGA = 0;
    squishes.length = 0;
  }

  // ---------------------------------------------------------------- update

  return {
    update(dt: number, s: Readonly<GameState>) {
      const wdt = ctx.time.worldDt;
      const cdt = showDt(dt);
      fx.step(wdt, ctx.time.frame);
      celeb.step(cdt, ctx.time.frame);

      // Bloom pass (see above).
      // Skipped at 'low' adaptive quality (see QualityLevel).
      const glowing = fx.glowCount + celeb.glowCount > 0 && ctx.getApp().quality !== 'low';
      if (glowing) {
        const r = ctx.app.renderer;
        r.render({ container: fx.glowContainer, target: bloomA, clear: true, clearColor: [0, 0, 0, 0] });
        if (celeb.glowCount > 0) r.render({ container: celeb.glowContainer, target: bloomA, clear: false });
        r.render({ container: bloomSrc, target: bloomB, clear: true, clearColor: [0, 0, 0, 0] });
      }
      bloom.visible = glowing;

      blastFlash = false;

      // Volleys through the round clear (real time), until the next round's intro.
      if (s.phase !== 'clear') {
        hushBand = null;
        finaleHush = false;
      }
      if (volley.on) {
        if (s.phase !== 'clear') volley.on = false;
        else {
          volley.left -= cdt;
          volley.next -= cdt;
          if (volley.next <= 0 && volley.left > 0.6) {
            celebrate(volley.n, volley.size, 0, 0.09, volley.finale ? rand(0.18, 0.3) : 0.32, volley.finale);
            volley.next += volley.every * rand(0.85, 1.15);
          }
          if (volley.left <= 0) volley.on = false;
        }
      }

      // Celebration fireworks (real time: full speed through hit-stop, they wait in a pause).
      for (let i = shows.length - 1; i >= 0; i--) {
        const sh = shows[i];
        sh.t -= cdt;
        if (sh.t > 0) continue;
        shows.splice(i, 1);
        const rise = sh.climb > 0.06 ? 110 : 0;
        E.firework(celeb, sh.x, sh.y, sh.color, sh.size, amount(), rise, sh.climb);
        if (sh.rings) {
          vring(sh.x, sh.y, 12, 125 * sh.size, 0.6, 5, sh.color, { delay: sh.climb, ink: 0.45, real: true });
          vring(sh.x, sh.y, 8, 80 * sh.size, 0.45, 3, 0xffffff, { delay: sh.climb + 0.04, ink: 0.3, alpha: 0.85, real: true });
        }
      }

      // Vector rings: fast ease-out growth, thinning and fading as they go.
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.t += r.real ? cdt : wdt;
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
        // Through the finale's clear the closing chain's world rings fade fast and
        // lose their ink edge (dark concentric rings read as murk behind the title).
        const hush = finaleHush && !r.real;
        const a = r.alpha * (1 - k * k) * (hush ? 0.3 : 1);
        g.clear();
        if (r.ink > 0 && !hush) g.circle(0, 0, rad).stroke({ width: w + 5, color: PALETTE.ink, alpha: a * r.ink });
        g.circle(0, 0, rad).stroke({ width: w, color: r.color, alpha: a });
      }

      // Decals: splash in, hold, fade.
      for (let i = decals.length - 1; i >= 0; i--) {
        const d = decals[i];
        // A decal a bubble sits on reads as clutter under the glass: it pales
        // and runs out three times faster once covered.
        let under = false;
        const dx0 = d.root.position.x;
        const dy0 = d.root.position.y;
        for (const b of s.bubbles) {
          const ex = b.pos.x - dx0;
          const ey = b.pos.y - dy0;
          if (ex * ex + ey * ey < 36 * 36) {
            under = true;
            break;
          }
        }
        d.cover = Math.max(0, Math.min(1, d.cover + (under ? wdt * 3 : -wdt * 1.5)));
        d.t += wdt * (1 + 2 * d.cover);
        if (d.t >= d.life) {
          freeDecal(d);
          decals.splice(i, 1);
          continue;
        }
        const g = Math.min(1, d.t / d.grow);
        const sw = 0.4 + 0.6 * (1 - (1 - g) ** 3);
        d.root.scale.set(d.sx * sw, d.sy * sw);
        d.root.alpha = d.alpha * Math.min(1, d.t * 20) * (1 - smoothstep(d.hold, d.life, d.t)) * (1 - 0.6 * d.cover);
      }

      // Camera: trauma shake + spring kick + punch zoom (real dt so it settles in hit-stop too;
      // frozen while paused so a pause never drifts the view).
      const camDt = ctx.time.paused ? 0 : dt;
      trauma = Math.max(0, trauma - camDt * 1.7);
      const shk = trauma * trauma;
      const t = ctx.time.now;
      const ox = (Math.sin(t * 47.3) + Math.sin(t * 31.7 + 1.3) * 0.6) * 7 * shk;
      const oy = (Math.cos(t * 41.1) + Math.cos(t * 23.9 + 0.7) * 0.6) * 7 * shk;
      const rot = Math.sin(t * 37.7 + 2.1) * 0.0035 * shk;
      let left = camDt;
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 240);
        left -= h;
        kickVX += (-kickX * 260 - kickVX * 18) * h;
        kickVY += (-kickY * 260 - kickVY * 18) * h;
        kickX += kickVX * h;
        kickY += kickVY * h;
      }
      if (punchS.on) {
        punchS.t += camDt;
        if (punchS.t >= punchS.attack + punchS.hold + punchS.release) punchS.on = false;
      }
      punchZ = punchLevel();
      const fk = 1 - Math.exp(-camDt * 14);
      focusX += (focusTX - focusX) * fk;
      focusY += (focusTY - focusY) * fk;
      // World: shake only (a hair of zoom while shaking so the screen edges never show).
      const Zw = 1 + 0.012 * shk + Math.min(0.006, (Math.abs(kickX) + Math.abs(kickY)) * 0.001);
      world.pivot.set(VIEW_W / 2, VIEW_H / 2);
      world.position.set(VIEW_W / 2 + ox + kickX, VIEW_H / 2 + oy + kickY);
      world.rotation = rot;
      world.scale.set(Zw);
      // Content zoom (arena px) about the focus, leaning it toward the arena
      // centre a little, but never so far that the zoomed content stops
      // covering the arena rect (so its edges never pull in from the frame).
      const Z = 1 + punchZ;
      const zx = Z - 1;
      const fX = focusX - FIELD_X;
      const fY = focusY - FIELD_Y;
      if (zx > 0.0015) {
        const lean = punchZ * punchS.pull;
        let tx = (FIELD_W / 2 - fX) * lean;
        let ty = (FIELD_H / 2 - fY) * lean;
        if (s.player.state !== 'dead') {
          // Never zoom Clawd out of the arena window.
          const hx = fX + tx + Z * (s.player.pos.x - fX);
          const hy = fY + ty + Z * (s.player.pos.y - fY);
          // Keep him at least M px inside the arena (or where he stands unzoomed, if nearer the edge).
          const M = 44;
          const x0 = Math.min(M, s.player.pos.x);
          const x1 = Math.max(FIELD_W - M, s.player.pos.x);
          const y0 = Math.min(M, s.player.pos.y);
          const y1 = Math.max(FIELD_H - M, s.player.pos.y);
          if (hx < x0) tx += x0 - hx;
          else if (hx > x1) tx -= hx - x1;
          if (hy < y0) ty += y0 - hy;
          else if (hy > y1) ty -= hy - y1;
        }
        tx = Math.max(-zx * (FIELD_W - fX), Math.min(zx * fX, tx));
        ty = Math.max(-zx * (FIELD_H - fY), Math.min(zx * fY, ty));
        for (const l of zoomLayers) {
          l.pivot.set(fX, fY);
          l.position.set(fX + tx, fY + ty);
          l.scale.set(Z);
        }
        contentZ = Z;
        setZoomMasks(true);
      } else if (zoomMasked || contentZ !== 1) resetZoomLayers();

      // Speed lines: flicker (redrawn ~20×/s), fading with the punch that started them.
      if (linesOn) {
        const k = punchS.on ? Math.min(1, punchZ / linesPeak) : 0;
        if (k <= 0.02) {
          linesOn = false;
          lines.visible = false;
        } else {
          linesRedraw -= camDt;
          if (linesRedraw <= 0) {
            drawLines();
            linesRedraw = 0.05;
          }
          lines.visible = true;
          lines.alpha = 0.72 * k * k;
        }
      }

      // Popups: pop in with overshoot, drift clear of the middle, fade (world
      // time: they freeze in a pause). Placed through the camera transform.
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.t += wdt;
        const k = p.t / p.life;
        if (p.out >= 0) p.out -= ctx.time.paused ? 0 : dt;
        if (k >= 1 || (p.out !== -1 && p.out <= 0)) {
          freePopup(p);
          popups.splice(i, 1);
          continue;
        }
        let sc: number;
        if (k < 0.08) sc = 0.45 + (1.25 - 0.45) * (k / 0.08);
        else if (k < 0.18) sc = 1.25 - 0.25 * ((k - 0.08) / 0.1);
        else sc = 1;
        const m = 1 - (1 - Math.min(1, k * 1.3)) ** 3;
        tmpA.set(p.x + p.dx * m, p.y + p.dy * m);
        ctx.layers.fx.toGlobal(tmpA, tmpB);
        popupRoot.toLocal(tmpB, undefined, tmpA);
        // Whatever the camera does (a punch near the frame), the popup stays inside the arena window.
        const zs = world.scale.x * contentZ * p.boost;
        const hw = (p.w / p.boost) * zs * 0.5 + 6;
        const hh = (p.h / p.boost) * zs * 0.5 + 6;
        p.text.position.set(
          Math.max(FIELD_X + hw, Math.min(FIELD_X + FIELD_W - hw, tmpA.x)),
          Math.max(FIELD_Y + hh, Math.min(FIELD_Y + FIELD_H - hh, tmpA.y)),
        );
        p.text.scale.set(sc * zs);
        p.text.rotation = Math.sin(p.t * 9) * 0.035 * (1 - k) + p.spin * 0.02;
        p.text.alpha = Math.min(1, p.t * 30) * (1 - smoothstep(0.72, 1, k)) * (p.out >= 0 ? Math.min(1, p.out / HUSH_FADE) : 1);
        if (p.back) {
          p.back.position.copyFrom(p.text.position);
          p.back.scale.copyFrom(p.text.scale);
          p.back.rotation = p.text.rotation;
          p.back.alpha = p.text.alpha;
        }
        if (p.tag) {
          // The tag sits on the number's top edge, a touch tilted the other way.
          const up = (p.h / p.boost) * 0.5 * p.text.scale.y + 4 * zs;
          const r = p.text.rotation;
          p.tag.position.set(p.text.x + Math.sin(r) * up, p.text.y - Math.cos(r) * up);
          p.tag.scale.set(Math.min(1.15, sc) * zs * 0.8);
          p.tag.rotation = r - 0.04;
          p.tag.alpha = p.text.alpha;
        }
      }

      // Flash. A big blast's first frames burn white-hot, then warm to fire.
      // The finale's rim pulse (thin band at the frame): slams in, then ebbs over ~0.7 s.
      rimA = Math.max(0, rimA - camDt * 1.3);
      rimPulse.visible = rimA > 0.004;
      rimPulse.alpha = rimA;
      rimGA = Math.max(0, rimGA - camDt * 1.6);
      rimGold.visible = rimGA > 0.004;
      rimGold.alpha = rimGA;
      flashA = Math.max(0, flashA - camDt * (1.2 + flashA * 3));
      flash.alpha = flashA;
      if (hotT > 0) {
        hotT = Math.max(0, hotT - camDt);
        flash.tint = lerpColor(flashColor, WHITE_HOT, Math.min(1, hotT / 0.04));
      } else flash.tint = flashColor;
      flash.visible = flashA > 0.003;

      // Shockwaves.
      if (shock) {
        for (let i = waves.length - 1; i >= 0; i--) {
          waves[i].t += waves[i].real ? cdt : wdt;
          if (waves[i].t >= waves[i].life) waves.splice(i, 1);
        }
        const active = waves.length > 0;
        if (active) {
          const scale = ctx.view.scale * world.scale.x * contentZ;
          // Global px of the arena origin (filterArea = the visible rect, see below).
          for (let i = 0; i < MAX_WAVES; i++) {
            const w = waves[i];
            if (!w) {
              shock.setWave(i, 0, 0, 0, 0, 1);
              continue;
            }
            const k = w.t / w.life;
            const g = ctx.layers.fx.toGlobal({ x: w.x, y: w.y });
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
      world.pivot.set(VIEW_W / 2, VIEW_H / 2);
      world.position.set(VIEW_W / 2, VIEW_H / 2);
      world.scale.set(1);
      world.rotation = 0;
      resetZoomLayers();
      for (const m of zoomMasks) m.destroy();
      root.destroy({ children: true });
      // The shared particle root goes back where getParticles put it (bubbles still emits into it).
      ctx.layers.fx.addChild(fx.root);
      clip.mask = null;
      clip.destroy();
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
