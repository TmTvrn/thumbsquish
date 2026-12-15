/**
 * src/render/env/floorart.ts — the art painted INSIDE the arena, once per
 * round, and baked into the seabed (seabed.ts). It is what makes a
 * screenshot say its biome without the HUD:
 *
 *   shallows  shells, sand dollars, pebbles, crab tracks, soft kelp shadows
 *   reef      rippled sand patches, coral gardens (the decor art stamped flat),
 *             sea fans, brain coral, anemone tufts
 *   wreck     broken deck planks with nails, rusted riveted hull plates with
 *             portholes, rope coils, a chain, loose boards (+ light shafts
 *             through the hull, animated in the caustics pass)
 *   abyss     glowing fissures, hydrothermal vents (+ rising bubbles), dark
 *             boulders and rings of glowing lichen (+ an emissive map the
 *             caustics pass makes breathe)
 *
 * Painted with the 2D canvas API at 2 px per arena px. The finish pass of the
 * bake soft-clips the luminance of the whole floor into the biome's window
 * (BiomeLook.floorClamp), so the art reads by hue and shape while staying out
 * of the actors' luminance band and lower in contrast than bubbles and fish.
 * Shapes that could be mistaken for gameplay are avoided: no starfish (Whirl),
 * nothing bubble-sized and round with a bright rim, no red/orange glow (lit
 * dynamite), no violet in the middle of the board (Voltz).
 *
 * Owner: environment agent.
 */

import { Texture } from 'pixi.js';
import type { AssetStore } from '../assets';
import { FIELD_H, FIELD_W } from '../../sim/constants';
import type { BiomeId } from '../../sim/types';
import type { DecorName } from './biomes';
import { decorTexture } from './decor';
import { makeRng } from './util';

const W = FIELD_W;
const H = FIELD_H;
/** Canvas px per arena px for the art layer (the floor is soft: 2× is plenty). */
const S = 2;
/** Canvas px per arena px for the emissive map (blurry by design). */
const GS = 0.25;
const TAU = Math.PI * 2;

type G2 = CanvasRenderingContext2D;
type Rng = () => number;
interface Pt {
  x: number;
  y: number;
}
interface Img {
  src: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

interface Painter {
  g: G2;
  /** Emissive map (additive light the caustics pass breathes), or null. */
  glow: G2 | null;
  rng: Rng;
  img: Partial<Record<DecorName, Img>>;
  vents: Pt[];
  /** Tinted copies of decor art, shared by stamps with the same tint. */
  tinted: Map<string, HTMLCanvasElement>;
  /** 0 = first visit of the biome in the lap, 1 = second visit (its own time of day). */
  variant: number;
}

export interface FloorArt {
  /** Full-field art (arena px × S), drawn over the base floor before the finish pass. */
  tex: Texture;
  /** Emissive map (arena px × GS) for the caustics pass, or null. */
  glow: Texture | null;
  /** Vent mouths (arena px): bubbles rise from them. */
  vents: readonly Pt[];
  destroy(): void;
}

/** Decor art each biome stamps into its floor. */
const NEEDS: Record<BiomeId, DecorName[]> = {
  shallows: [],
  reef: ['coral_a', 'coral_b', 'anemone'],
  wreck: [],
  abyss: ['vent', 'rock_a'],
};

export async function buildFloorArt(assets: AssetStore, biome: BiomeId, round: number, variant = 0): Promise<FloorArt | null> {
  if (typeof document === 'undefined') return null;
  const names = NEEDS[biome];
  const texs = await Promise.all(names.map((n) => decorTexture(assets, n)));
  const img: Partial<Record<DecorName, Img>> = {};
  names.forEach((n, i) => {
    const im = imgOf(texs[i]);
    if (im) img[n] = im;
  });

  const canvas = document.createElement('canvas');
  canvas.width = W * S;
  canvas.height = H * S;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.scale(S, S);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  let glowCanvas: HTMLCanvasElement | null = null;
  let glow: G2 | null = null;
  if (biome === 'abyss' || biome === 'wreck' || (biome === 'reef' && variant)) {
    glowCanvas = document.createElement('canvas');
    glowCanvas.width = Math.ceil(W * GS);
    glowCanvas.height = Math.ceil(H * GS);
    glow = glowCanvas.getContext('2d');
    if (glow) {
      glow.scale(GS, GS);
      glow.lineCap = 'round';
      glow.lineJoin = 'round';
    }
  }

  const p: Painter = { g, glow, rng: makeRng(seedOf(biome, round)), img, vents: [], tinted: new Map(), variant };
  try {
    PAINT[biome](p);
    // Golden late afternoon: the low sun throws every shell and tuft a long shadow.
    if (biome === 'shallows' && variant) {
      longShadows(g, canvas);
      goldenWash(g);
    }
  } catch (err) {
    // Art is decoration: a failure leaves the plain floor, never a dead module.
    console.warn('[env] floor art failed', err);
  }
  muteArt(g, canvas.width, canvas.height, (variant && MUTE2[biome]) || MUTE[biome]);

  const tex = Texture.from(canvas);
  const gtex = glowCanvas ? Texture.from(glowCanvas) : null;
  return {
    tex,
    glow: gtex,
    vents: p.vents,
    destroy() {
      tex.destroy(true);
      gtex?.destroy(true);
    },
  };
}

/**
 * Background mute, applied to the finished art layer: chroma is scaled by
 * `sat` around each pixel's luma, the result is pulled toward the biome's
 * water tint by `tint` (same luma, so the luminance window is unaffected in
 * kind) and darkened by `dim`. The finish pass only clamps luminance (hue and
 * chroma survive it), so without this the reef's orange / pink coral is as
 * saturated as lit dynamite and Whirl. Floor art must always read as
 * background: clearly lower chroma than any bubble or fish.
 */
interface Mute {
  sat: number;
  tint: number;
  rgb: [number, number, number];
  dim: number;
}
const MUTE: Record<BiomeId, Mute | null> = {
  // Pale shells / pebbles: already low in chroma, trimmed a little (pinks).
  shallows: { sat: 0.7, tint: 0, rgb: [0, 0, 0], dim: 1 },
  // Orange / pink coral: the loud one. Greyed, cooled toward the reef water, dimmed.
  reef: { sat: 0.45, tint: 0.26, rgb: [70, 120, 150], dim: 0.86 },
  // Weathered wood and rusted iron: already muted browns.
  wreck: null,
  // Cyan lichen / fissures: their glow lives in the emissive map, the art is dark.
  abyss: null,
};

/** Second-visit grades (time of day). */
const MUTE2: Partial<Record<BiomeId, Mute>> = {
  // Golden hour: everything warms toward amber.
  shallows: { sat: 0.85, tint: 0, rgb: [0, 0, 0], dim: 1 },
  // Twilight: coral greys into the teal water.
  reef: { sat: 0.4, tint: 0.34, rgb: [60, 150, 150], dim: 0.8 },
  // Deeper, lantern-lit: the wood warms and sinks further into the murk.
  wreck: { sat: 1, tint: 0.14, rgb: [210, 150, 90], dim: 0.88 },
};

/**
 * Long low-sun shadows: the art's own silhouette, darkened, blurred and cast
 * down-right under the art (destination-over, so the art stays on top).
 */
function longShadows(g: G2, canvas: HTMLCanvasElement): void {
  const sh = document.createElement('canvas');
  sh.width = canvas.width;
  sh.height = canvas.height;
  const sg = sh.getContext('2d');
  if (!sg) return;
  sg.drawImage(canvas, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = 'rgba(92,58,24,0.5)';
  sg.fillRect(0, 0, sh.width, sh.height);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-over';
  g.filter = `blur(${2 * S}px)`;
  // Smeared along the light: a few offsets build one long soft streak.
  for (let k = 1; k <= 4; k++) {
    g.globalAlpha = 0.55 - k * 0.08;
    g.drawImage(sh, 7 * k * S, 3.5 * k * S);
  }
  g.restore();
}

function muteArt(g: G2, w: number, h: number, m: Mute | null): void {
  if (!m) return;
  let im: ImageData;
  try {
    im = g.getImageData(0, 0, w, h);
  } catch {
    return; // tainted / unsupported: leave the art as painted
  }
  const d = im.data;
  const [tr, tg, tb] = m.rgb;
  const tl = 0.299 * tr + 0.587 * tg + 0.114 * tb || 1;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const gg = d[i + 1];
    const b = d[i + 2];
    const l = 0.299 * r + 0.587 * gg + 0.114 * b;
    // Desaturate around luma, then blend toward the tint scaled to this luma.
    const k = l / tl;
    const mr = l + (r - l) * m.sat;
    const mg = l + (gg - l) * m.sat;
    const mb = l + (b - l) * m.sat;
    d[i] = (mr + (tr * k - mr) * m.tint) * m.dim;
    d[i + 1] = (mg + (tg * k - mg) * m.tint) * m.dim;
    d[i + 2] = (mb + (tb * k - mb) * m.tint) * m.dim;
  }
  g.putImageData(im, 0, 0);
}

function seedOf(biome: BiomeId, round: number): number {
  let h = 2166136261;
  for (let i = 0; i < biome.length; i++) h = Math.imul(h ^ biome.charCodeAt(i), 16777619);
  return (h ^ Math.imul(Math.max(1, round), 0x9e3779b1)) >>> 0;
}

function imgOf(t: Texture): Img | null {
  const res = t.source?.resource as CanvasImageSource | undefined;
  if (!res) return null;
  const f = t.frame;
  const r = t.source.resolution || 1;
  return { src: res, sx: f.x * r, sy: f.y * r, sw: f.width * r, sh: f.height * r };
}

// ------------------------------------------------------------------ helpers

const rr = (rng: Rng, a: number, b: number) => a + rng() * (b - a);
const pick = <T>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng() * a.length) % a.length];
const gauss = (rng: Rng) => (rng() + rng() + rng() - 1.5) / 1.5;

/** Dart throwing: up to n points at least d apart (and from `avoid` by their own radius), m from the edges. */
function scatter(rng: Rng, n: number, d: number, m: number, avoid: Array<Pt & { r?: number }> = []): Pt[] {
  const out: Pt[] = [];
  for (let tries = 0; tries < n * 40 && out.length < n; tries++) {
    const x = rr(rng, m, W - m);
    const y = rr(rng, m, H - m);
    let ok = true;
    for (const q of out) if ((q.x - x) ** 2 + (q.y - y) ** 2 < d * d) ok = false;
    for (const q of avoid) {
      const rad = q.r ?? d;
      if ((q.x - x) ** 2 + (q.y - y) ** 2 < rad * rad) ok = false;
    }
    if (ok) out.push({ x, y });
  }
  return out;
}

/** Soft elliptical shadow (or glow) with a radial falloff. */
function softEllipse(g: G2, x: number, y: number, rx: number, ry: number, rgb: string, a: number): void {
  if (rx <= 0 || ry <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.55, `rgba(${rgb},${a * 0.55})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

/** A smooth, irregular closed blob path. */
function blobPath(g: G2, rng: Rng, x: number, y: number, r: number, jitter = 0.3, n = 9, squash = 0.85): void {
  const pts: Pt[] = [];
  const a0 = rng() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    const k = r * (1 + (rng() - 0.5) * 2 * jitter);
    pts.push({ x: x + Math.cos(a) * k, y: y + Math.sin(a) * k * squash });
  }
  const mid = (i: number) => {
    const p = pts[i % n];
    const q = pts[(i + 1) % n];
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  g.beginPath();
  const m0 = mid(n - 1);
  g.moveTo(m0.x, m0.y);
  for (let i = 0; i < n; i++) {
    const m = mid(i);
    g.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  g.closePath();
}

function polyPath(g: G2, pts: readonly Pt[], close = true): void {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (close) g.closePath();
}

/** A soft drop shadow around the current path: stacked wide translucent strokes + a fill. */
function pathShadow(g: G2, rgb: string, a: number, spread: number): void {
  for (let k = 3; k >= 1; k--) {
    g.lineWidth = (spread * k) / 1.5;
    g.strokeStyle = `rgba(${rgb},${a / 3.2})`;
    g.stroke();
  }
  g.fillStyle = `rgba(${rgb},${a})`;
  g.fill();
}

/** An offscreen canvas at S scale for a w×h arena-px piece; `draw` paints in arena px. */
function layer(w: number, h: number, draw: (g: G2) => void, scale = S): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * scale));
  c.height = Math.max(1, Math.ceil(h * scale));
  const g = c.getContext('2d');
  if (g) {
    g.scale(scale, scale);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    draw(g);
  }
  return c;
}

interface StampOpts {
  rot?: number;
  flip?: boolean;
  alpha?: number;
  /** Multiply the art by this colour (darken + tint). */
  mul?: string;
  /** Wash the art toward this colour by washAmt (hue shift). */
  wash?: string;
  washAmt?: number;
  /** Contact shadow opacity under the base. */
  shadow?: number;
  shadowRgb?: string;
}

/** Tinted stamps are prepared at this height (arena px) and scaled down when drawn. */
const STAMP_H = 96;

/** Stamp a decor prop flat on the floor, base at (x, y), h arena px tall. */
function stamp(p: Painter, name: DecorName, x: number, y: number, h: number, o: StampOpts = {}): void {
  const im = p.img[name];
  if (!im || im.sh <= 0) return;
  const w = (h * im.sw) / im.sh;
  const key = `${name}|${o.mul ?? ''}|${o.wash ?? ''}|${(o.washAmt ?? 0.3).toFixed(2)}`;
  let c = p.tinted.get(key);
  if (!c) {
    const th = STAMP_H;
    const tw = (th * im.sw) / im.sh;
    c = layer(tw, th, (t) => {
      t.drawImage(im.src, im.sx, im.sy, im.sw, im.sh, 0, 0, tw, th);
      if (o.mul) {
        t.globalCompositeOperation = 'multiply';
        t.fillStyle = o.mul;
        t.fillRect(0, 0, tw, th);
        t.globalCompositeOperation = 'destination-in';
        t.drawImage(im.src, im.sx, im.sy, im.sw, im.sh, 0, 0, tw, th);
      }
      if (o.wash) {
        t.globalCompositeOperation = 'source-atop';
        t.globalAlpha = o.washAmt ?? 0.3;
        t.fillStyle = o.wash;
        t.fillRect(0, 0, tw, th);
      }
    });
    p.tinted.set(key, c);
  }
  const g = p.g;
  if (o.shadow) softEllipse(g, x + 2, y - h * 0.03, w * 0.5, Math.max(6, h * 0.16), o.shadowRgb ?? '0,8,24', o.shadow);
  g.save();
  g.translate(x, y);
  g.rotate(o.rot ?? 0);
  if (o.flip) g.scale(-1, 1);
  g.globalAlpha = o.alpha ?? 1;
  g.drawImage(c, -w / 2, -h * 0.97, w, h);
  g.restore();
}

/** Points along a quadratic curve, every `step` px (approximately). */
function curvePts(a: Pt, c: Pt, b: Pt, step: number): Pt[] {
  const len = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y);
  const n = Math.max(2, Math.ceil(len / step));
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y });
  }
  return out;
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ------------------------------------------------------------------ shallows

const SHELL_COLS = ['#fbeedd', '#f6c3a4', '#f4d6b8', '#fff7ec', '#f2d39c', '#f4b8a2', '#e9e2d4'];

function paintShallows(p: Painter): void {
  const { g, rng } = p;
  kelpShadows(p);
  for (let i = 0; i < 3; i++) crabTrack(g, rng);

  // Small rocks and seagrass hug the rim (corners mostly), shells everywhere.
  const rim: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const side = i % 4;
    const t = rr(rng, 0.08, 0.92);
    const pt =
      side === 0 ? { x: t * W, y: rr(rng, 22, 46) } : side === 1 ? { x: W - rr(rng, 22, 46), y: t * H } : side === 2 ? { x: t * W, y: H - rr(rng, 16, 40) } : { x: rr(rng, 22, 46), y: t * H };
    rim.push(pt);
    if (i % 3 === 0) pebbles(g, rng, pt.x, pt.y, ['#cdbf9f', '#bfb49a', '#d9cbb0', '#b3a88f'], 1.6);
    else seagrass(g, rng, pt.x, pt.y + 8, rr(rng, 26, 38));
  }
  // Seagrass meadows in two corners.
  for (const [cx, cy] of [
    [rr(rng, 30, 70), rr(rng, 30, 70)],
    [W - rr(rng, 30, 70), H - rr(rng, 30, 70)],
  ]) {
    for (let k = 0; k < 4; k++) seagrass(g, rng, cx + rr(rng, -30, 30), cy + rr(rng, -24, 24), rr(rng, 22, 34));
    rim.push({ x: cx, y: cy });
  }
  const spots = scatter(rng, 30, 70, 30, rim.map((q) => ({ ...q, r: 48 })));
  for (const s of spots) {
    const k = rng();
    const rot = rr(rng, 0, TAU);
    if (k < 0.3) scallop(g, s.x, s.y, rr(rng, 8.5, 13), rot, pick(rng, SHELL_COLS));
    else if (k < 0.48) turret(g, s.x, s.y, rr(rng, 16, 24), rot, pick(rng, SHELL_COLS));
    else if (k < 0.62) sandDollar(g, s.x, s.y, rr(rng, 10, 14), rot);
    else if (k < 0.74) {
      scallop(g, s.x - 7, s.y, rr(rng, 7, 9), rot, pick(rng, SHELL_COLS));
      scallop(g, s.x + 8, s.y + 4, rr(rng, 6, 8), rot + 2.2, pick(rng, SHELL_COLS));
    } else pebbles(g, rng, s.x, s.y, ['#d6c8ae', '#c4b9a6', '#e2d5bc', '#b8ae9c'], 1.3);
  }
}

/** Long, soft, cool shadows of kelp growing just outside the arena, fading toward the middle. */
function kelpShadows(p: Painter): void {
  const { g, rng } = p;
  const LS = 0.42;
  // Golden hour: the low sun from the left casts every kelp shadow long and
  // the same way, in cool violet-blue against the warm sand.
  const gold = p.variant > 0;
  const col = gold ? 'rgb(64,70,128)' : 'rgb(30,64,82)';
  const c = layer(
    W,
    H,
    (t) => {
      t.fillStyle = col;
      t.strokeStyle = col;
      const n = gold ? 9 : 8;
      for (let i = 0; i < n; i++) {
        const left = gold ? i % 3 !== 2 : i % 2 === 0;
        const y0 = gold ? (left ? rr(rng, -60, H - 60) : -12) : rr(rng, 30, H - 30);
        const dir = gold ? 0.32 + rr(rng, -0.05, 0.05) : (left ? 0 : Math.PI) + (left ? 1 : -1) * rr(rng, -0.15, 0.45);
        const len = gold ? rr(rng, 480, 720) : rr(rng, 170, 300);
        const amp = rr(rng, 8, 16);
        const lam = rr(rng, 70, 110);
        const ph = rng() * TAU;
        const x0 = gold ? (left ? -12 : rr(rng, 120, W - 200)) : left ? -12 : W + 12;
        const pts: Pt[] = [];
        for (let s = 0; s <= len; s += 6) {
          const off = Math.sin((s / lam) * TAU + ph) * amp * (s / len);
          pts.push({ x: x0 + Math.cos(dir) * s - Math.sin(dir) * off, y: y0 + Math.sin(dir) * s + Math.cos(dir) * off });
        }
        t.lineWidth = 4;
        polyPath(t, pts, false);
        t.stroke();
        // Blades along the stipe, alternating sides, leaning toward the tip.
        for (let j = 3; j < pts.length - 1; j += 4) {
          const a = pts[j];
          const b = pts[j + 1];
          const ang = Math.atan2(b.y - a.y, b.x - a.x) + (j % 8 < 4 ? 0.65 : -0.65);
          const bl = rr(rng, 16, 28) * (1 - (j / pts.length) * 0.4);
          t.save();
          t.translate(a.x, a.y);
          t.rotate(ang);
          t.beginPath();
          t.ellipse(bl / 2, 0, bl / 2, rr(rng, 4, 7), 0, 0, TAU);
          t.fill();
          t.restore();
        }
      }
      // Fade toward the middle of the board.
      t.globalCompositeOperation = 'destination-in';
      const gr = t.createLinearGradient(0, 0, W, 0);
      const mid = gold ? 0.45 : 0.15;
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(0.3, 'rgba(0,0,0,0.7)');
      gr.addColorStop(0.5, `rgba(0,0,0,${mid})`);
      gr.addColorStop(0.7, `rgba(0,0,0,${gold ? 0.55 : 0.7})`);
      gr.addColorStop(1, `rgba(0,0,0,${gold ? 0.6 : 1})`);
      t.fillStyle = gr;
      t.fillRect(0, 0, W, H);
    },
    LS,
  );
  g.save();
  g.globalAlpha = gold ? 0.66 : 0.58;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, W, H);
  g.restore();
}

/** Golden-hour light over the sand: brighter gold from the sun side, deeper amber away from it. */
function goldenWash(g: G2): void {
  const gr = g.createLinearGradient(0, 0, W, H * 0.6);
  gr.addColorStop(0, 'rgba(255,214,130,0.22)');
  gr.addColorStop(0.55, 'rgba(250,170,80,0.2)');
  gr.addColorStop(1, 'rgba(232,128,60,0.3)');
  g.save();
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** Sideways crab tracks wandering over the sand. */
function crabTrack(g: G2, rng: Rng): void {
  let x = rr(rng, 60, W - 60);
  let y = rr(rng, 60, H - 60);
  let h = rng() * TAU;
  const steps = 16 + Math.floor(rng() * 14);
  g.strokeStyle = 'rgba(104,78,48,0.42)';
  g.lineWidth = 1.5;
  for (let i = 0; i < steps; i++) {
    h += (rng() - 0.5) * 0.5;
    x += Math.cos(h) * 9;
    y += Math.sin(h) * 9;
    if (x < 20 || x > W - 20 || y < 20 || y > H - 20) break;
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    for (const side of [-1, 1]) {
      for (const k of [0, 1]) {
        const ox = x + nx * side * (4 + k * 2.5) + Math.cos(h) * (k * 3 - 1.5);
        const oy = y + ny * side * (4 + k * 2.5) + Math.sin(h) * (k * 3 - 1.5);
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(ox + nx * side * 2.2, oy + ny * side * 2.2);
        g.stroke();
      }
    }
  }
}

function scallop(g: G2, x: number, y: number, r: number, rot: number, col: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  softEllipse(g, 2, 2.5, r * 1.3, r * 1.05, '96,72,40', 0.4);
  const hy = r * 0.5;
  const a0 = -Math.PI + 0.55;
  const a1 = -0.55;
  // Ears at the hinge.
  g.fillStyle = shade(col, 0.92);
  g.beginPath();
  g.moveTo(-r * 0.42, hy - r * 0.05);
  g.lineTo(r * 0.42, hy - r * 0.05);
  g.lineTo(r * 0.22, hy + r * 0.18);
  g.lineTo(-r * 0.22, hy + r * 0.18);
  g.closePath();
  g.fill();
  // Fan with a scalloped rim.
  const gr = g.createRadialGradient(0, hy, 0, 0, hy, r * 1.05);
  gr.addColorStop(0, shade(col, 1.04));
  gr.addColorStop(1, shade(col, 0.9));
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(0, hy);
  g.arc(0, hy, r, a0, a1);
  g.closePath();
  g.fill();
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    g.beginPath();
    g.arc(Math.cos(a) * r * 0.97, hy + Math.sin(a) * r * 0.97, r * 0.17, 0, TAU);
    g.fill();
  }
  // Outline so the shell reads on the bright sand.
  g.strokeStyle = 'rgba(128,84,52,0.55)';
  g.lineWidth = Math.max(0.7, r * 0.07);
  g.beginPath();
  g.moveTo(0, hy);
  g.arc(0, hy, r * 1.12, a0 - 0.05, a1 + 0.05);
  g.closePath();
  g.stroke();
  g.strokeStyle = 'rgba(150,100,66,0.5)';
  g.lineWidth = Math.max(0.6, r * 0.08);
  for (let i = 1; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    g.beginPath();
    g.moveTo(0, hy);
    g.lineTo(Math.cos(a) * r * 0.95, hy + Math.sin(a) * r * 0.95);
    g.stroke();
  }
  g.restore();
}

function turret(g: G2, x: number, y: number, len: number, rot: number, col: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  softEllipse(g, 2, 2.5, len * 0.64, len * 0.32, '96,72,40', 0.38);
  const n = 5;
  for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1);
    const cx = -len * 0.45 + t * len * 0.8;
    const rx = len * (0.28 - t * 0.19);
    g.fillStyle = shade(col, 1 - t * 0.08);
    g.beginPath();
    g.ellipse(cx, 0, rx, rx * 0.82, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(130,84,52,0.6)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(cx, 0, rx * 0.92, rx * 0.74, 0, -1.2, 1.2);
    g.stroke();
  }
  g.fillStyle = 'rgba(150,100,70,0.55)';
  g.beginPath();
  g.ellipse(-len * 0.5, 0, len * 0.09, len * 0.13, 0, 0, TAU);
  g.fill();
  g.restore();
}

function sandDollar(g: G2, x: number, y: number, r: number, rot: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  softEllipse(g, 2, 2.5, r * 1.25, r * 1.15, '96,72,40', 0.36);
  const gr = g.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r);
  gr.addColorStop(0, '#f6eedc');
  gr.addColorStop(1, '#e4d4b4');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(140,108,72,0.5)';
  g.lineWidth = 1;
  g.stroke();
  // Five dotted petals.
  g.fillStyle = 'rgba(140,108,72,0.65)';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU - Math.PI / 2;
    for (let s = 0; s < 6; s++) {
      const d = r * (0.18 + s * 0.09);
      const wv = Math.sin((s / 5) * Math.PI) * r * 0.14;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.arc(Math.cos(a) * d - Math.sin(a) * wv * side, Math.sin(a) * d + Math.cos(a) * wv * side, Math.max(0.35, r * 0.045), 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();
}

function pebbles(g: G2, rng: Rng, x: number, y: number, cols: readonly string[], sizeK = 1): void {
  const n = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const px = x + rr(rng, -9, 9) * sizeK;
    const py = y + rr(rng, -6, 6) * sizeK;
    const rx = rr(rng, 2.5, 5.5) * sizeK;
    const ry = rx * rr(rng, 0.6, 0.9);
    softEllipse(g, px + 1, py + 1.5, rx * 1.3, ry * 1.3, '70,56,40', 0.25);
    g.fillStyle = pick(rng, cols);
    g.beginPath();
    g.ellipse(px, py, rx, ry, rr(rng, 0, TAU), 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.beginPath();
    g.ellipse(px - rx * 0.3, py - ry * 0.35, rx * 0.4, ry * 0.3, 0, 0, TAU);
    g.fill();
  }
}

function seagrass(g: G2, rng: Rng, x: number, y: number, h: number): void {
  softEllipse(g, x + 2, y + 1, h * 0.5, h * 0.18, '60,70,40', 0.22);
  const n = 8 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    const lean = rr(rng, -0.7, 0.7);
    const bh = h * rr(rng, 0.6, 1);
    const tx = x + Math.sin(lean) * bh;
    const ty = y - Math.cos(lean) * bh;
    const cx = x + Math.sin(lean * 0.4) * bh * 0.6;
    const cy = y - bh * 0.6;
    g.fillStyle = pick(rng, ['#6fa457', '#86b86a', '#5f9a52', '#98c476']);
    g.beginPath();
    g.moveTo(x - 1.8, y);
    g.quadraticCurveTo(cx - 1.6, cy, tx, ty);
    g.quadraticCurveTo(cx + 1.6, cy, x + 1.8, y);
    g.closePath();
    g.fill();
  }
}

// ------------------------------------------------------------------ reef

const CORAL_WASH = ['#ff8a5c', '#ffb347', '#ff7a8a', '#f2d36b', '#ff9e6b'];
const BRAIN_COLS = ['#d9a85a', '#a9c46a', '#d98a6a', '#cfae7a', '#e0b860'];
/** Twilight tufts: cool, pale-tipped (their glow is in the emissive map). */
const TUFT_GLOW: Array<[string, string]> = [
  ['#5fd0b0', '#d8fff0'],
  ['#7fe0a0', '#eaffd8'],
  ['#6fc8d8', '#e0fbff'],
];
const TUFT_COLS: Array<[string, string]> = [
  ['#7fd07a', '#e8ffb0'],
  ['#f0a060', '#ffe0a0'],
  ['#e6d2b0', '#fff4d8'],
  ['#6fd0b8', '#d8fff0'],
];

function paintReef(p: Painter): void {
  const { g, rng } = p;
  // Rippled sand patches first (pale, lit by the sun through clear water).
  for (const pt of scatter(rng, 5, 230, 80)) sandPatch(g, rng, pt.x, pt.y, rr(rng, 60, 100));

  // Coral gardens: a big coral and its companions, with one shared shadow.
  const gardens = scatter(rng, 10, 160, 40);
  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  for (const gd of gardens) {
    softEllipse(g, gd.x + 3, gd.y + 4, 64, 28, '0,12,34', 0.3);
    const bigName: DecorName = pick(rng, ['coral_a', 'coral_a', 'coral_b', 'coral_b', 'anemone'] as const);
    const bx = gd.x + rr(rng, -10, 10);
    const by = gd.y + rr(rng, 8, 16);
    const bh = rr(rng, 58, 84);
    items.push({ y: by, draw: () => coralStamp(p, bigName, bx, by, bh) });
    const n = 2 + Math.floor(rng() * 3);
    const a0 = rng() * TAU;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU + rr(rng, -0.4, 0.4);
      const d = rr(rng, 32, 50);
      const x = gd.x + Math.cos(a) * d;
      const y = gd.y + Math.sin(a) * d * 0.7 + 6;
      const kind = rng();
      if (kind < 0.25) items.push({ y, draw: () => brainCoral(g, rng, x, y - 8, rr(rng, 13, 18), pick(rng, BRAIN_COLS)) });
      else if (kind < 0.45 || (p.variant && kind < 0.6)) {
        items.push({
          y,
          draw: () => {
            const r = rr(rng, 11, 15);
            anemoneTuft(g, rng, x, y - 6, r, pick(rng, p.variant ? TUFT_GLOW : TUFT_COLS));
            glowDot(p.glow, x, y - 6, r * 3.2, '110,255,210', 0.7);
          },
        });
      }
      else if (kind < 0.85) items.push({ y, draw: () => coralStamp(p, pick(rng, ['coral_a', 'coral_b', 'coral_b', 'anemone'] as const), x, y, rr(rng, 36, 52)) });
      else items.push({ y, draw: () => seaFan(g, rng, x, y, rr(rng, 32, 42), pick(rng, ['#e0874a', '#e0b048', '#ea7a6a'])) });
    }
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // Scattered singles between the gardens.
  const singles = scatter(rng, 12, 90, 30, gardens.map((q) => ({ ...q, r: 90 })));
  for (const s of singles) {
    const k = rng();
    if (k < 0.45) coralStamp(p, pick(rng, ['coral_a', 'coral_b'] as const), s.x, s.y + 12, rr(rng, 28, 38));
    else if (k < 0.65) seaFan(g, rng, s.x, s.y + 12, rr(rng, 26, 34), pick(rng, ['#e0874a', '#e0b048']));
    else pebbles(g, rng, s.x, s.y, ['#8fa9b8', '#a3b7c2', '#c9b49a', '#7f97a8'], 1.2);
  }
}

function coralStamp(p: Painter, name: DecorName, x: number, y: number, h: number): void {
  const { rng } = p;
  // Anemones are violet in the art: wash them to green / amber (violet is Voltz's colour).
  const wash = name === 'anemone' ? pick(rng, ['#9be070', '#ffb062', '#7fe0c0']) : pick(rng, CORAL_WASH);
  const washAmt = name === 'anemone' ? pick(rng, [0.45, 0.55]) : pick(rng, [0.15, 0.25, 0.35]);
  stamp(p, name, x, y, h, { flip: rng() < 0.5, rot: rr(rng, -0.1, 0.1), wash, washAmt, alpha: 0.74, shadow: 0.28 });
  // Twilight: anemones glow (teal-green, breathing in the caustics pass).
  if (name === 'anemone') glowDot(p.glow, x, y - h * 0.45, h * 1.1, '110,255,210', 0.75);
}

function sandPatch(g: G2, rng: Rng, x: number, y: number, r: number): void {
  const ang = rr(rng, -0.5, 0.5);
  const c = layer(r * 3, r * 3, (t) => {
    const cx = r * 1.5;
    t.fillStyle = 'rgba(168,206,208,0.55)';
    t.fillRect(0, 0, r * 3, r * 3);
    t.save();
    t.translate(cx, cx);
    t.rotate(ang);
    t.lineWidth = 1.6;
    // Sinuous ripple crests, each with its shadow on the lee side.
    const ph = rng() * TAU;
    for (let yy = -r * 1.5; yy < r * 1.5; yy += 7.5) {
      for (const [col, off] of [
        ['rgba(14,48,80,0.4)', 1.6],
        ['rgba(236,250,255,0.5)', 0],
      ] as const) {
        t.beginPath();
        for (let xx = -r * 1.5; xx <= r * 1.5; xx += 3) {
          const yv = yy + off + Math.sin(xx * 0.16 + yy * 0.21 + ph) * 2.2 + Math.sin(xx * 0.043 + yy * 0.05) * 3.5;
          if (xx === -r * 1.5) t.moveTo(xx, yv);
          else t.lineTo(xx, yv);
        }
        t.strokeStyle = col;
        t.stroke();
      }
    }
    t.restore();
    // An irregular patch with soft edges: a few overlapping soft blobs as the mask.
    const mask = layer(r * 3, r * 3, (m) => {
      for (let k = 0; k < 4; k++) {
        const a = rng() * TAU;
        const d = rr(rng, 0.15, 0.45) * r;
        const bx = cx + Math.cos(a) * d;
        const by = cx + Math.sin(a) * d * 0.75;
        const br = r * rr(rng, 0.55, 0.8);
        const gr = m.createRadialGradient(bx, by, 0, bx, by, br);
        gr.addColorStop(0, 'rgba(0,0,0,0.5)');
        gr.addColorStop(0.6, 'rgba(0,0,0,0.3)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = gr;
        m.fillRect(0, 0, r * 3, r * 3);
      }
    }, 1);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(mask, 0, 0, r * 3, r * 3);
  });
  g.drawImage(c, x - r * 1.5, y - r * 1.5, r * 3, r * 3);
}

function brainCoral(g: G2, rng: Rng, x: number, y: number, r: number, col: string): void {
  softEllipse(g, x + 2, y + r * 0.6, r * 1.15, r * 0.5, '0,12,34', 0.35);
  g.save();
  blobPath(g, rng, x, y, r, 0.12, 8, 0.82);
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r * 1.1);
  gr.addColorStop(0, shade(col, 1.12));
  gr.addColorStop(1, shade(col, 0.7));
  g.fillStyle = gr;
  g.fill();
  g.clip();
  // Meandering grooves.
  g.lineWidth = Math.max(0.9, r * 0.1);
  for (let k = 0; k < 4; k++) {
    let px = x + rr(rng, -r, r) * 0.7;
    let py = y + rr(rng, -r, r) * 0.6;
    let h = rng() * TAU;
    g.beginPath();
    g.moveTo(px, py);
    for (let s = 0; s < 14; s++) {
      h += (rng() - 0.5) * 1.6;
      px += Math.cos(h) * r * 0.22;
      py += Math.sin(h) * r * 0.22;
      g.lineTo(px, py);
    }
    g.strokeStyle = 'rgba(40,20,10,0.32)';
    g.stroke();
  }
  g.restore();
}

function anemoneTuft(g: G2, rng: Rng, x: number, y: number, r: number, cols: [string, string]): void {
  softEllipse(g, x + 2, y + r * 0.5, r * 1.3, r * 0.6, '0,12,34', 0.32);
  const n = 12 + Math.floor(rng() * 6);
  g.lineWidth = Math.max(1.2, r * 0.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rr(rng, -0.15, 0.15);
    const len = r * rr(rng, 0.75, 1.15);
    const tx = x + Math.cos(a) * len;
    const ty = y + Math.sin(a) * len * 0.75 - r * 0.15;
    const curl = rr(rng, -0.5, 0.5);
    g.strokeStyle = cols[0];
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + curl) * len * 0.6, y + Math.sin(a + curl) * len * 0.45 - r * 0.25, tx, ty);
    g.stroke();
    g.fillStyle = cols[1];
    g.beginPath();
    g.arc(tx, ty, Math.max(0.8, r * 0.13), 0, TAU);
    g.fill();
  }
  g.fillStyle = shade(cols[0], 0.6);
  g.beginPath();
  g.ellipse(x, y, r * 0.28, r * 0.2, 0, 0, TAU);
  g.fill();
}

function seaFan(g: G2, rng: Rng, x: number, y: number, h: number, col: string): void {
  softEllipse(g, x + 2, y, h * 0.45, h * 0.12, '0,12,34', 0.3);
  g.strokeStyle = col;
  const branch = (bx: number, by: number, a: number, len: number, depth: number) => {
    const ex = bx + Math.cos(a) * len;
    const ey = by + Math.sin(a) * len;
    g.lineWidth = Math.max(0.6, depth * 0.55);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(ex, ey);
    g.stroke();
    if (depth > 0) {
      branch(ex, ey, a - rr(rng, 0.25, 0.5), len * 0.74, depth - 1);
      branch(ex, ey, a + rr(rng, 0.25, 0.5), len * 0.74, depth - 1);
    }
  };
  branch(x, y, -Math.PI / 2 + rr(rng, -0.15, 0.15), h * 0.3, 4);
}

// ------------------------------------------------------------------ wreck

const WOOD = ['#5b4433', '#4e3a2c', '#634a37', '#55402f', '#4a392e', '#5e4635'];

function paintWreck(p: Painter): void {
  const { g, rng } = p;
  // A random mirror so the two wreck rounds (and later laps) differ.
  const mx = rng() < 0.5;
  const my = rng() < 0.5;
  g.save();
  p.glow?.save();
  for (const c of [g, p.glow]) {
    if (!c) continue;
    if (mx) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    if (my) {
      c.translate(0, H);
      c.scale(1, -1);
    }
  }

  // Two broken deck sections, a riveted hull fragment with portholes.
  deck(p, -30, -26, rr(rng, 470, 540), rr(rng, 300, 340), rr(rng, -0.07, -0.03), ['r', 'b']);
  deck(p, rr(rng, 440, 500), rr(rng, 400, 440), 520, 300, rr(rng, 0.02, 0.06), ['l', 't']);
  hullPlates(p, rr(rng, 590, 640), rr(rng, 34, 60), rr(rng, -0.05, 0.08));

  // Loose boards and debris on the silt.
  for (const pt of scatter(rng, 5, 150, 70, [
    { x: 230, y: 150, r: 210 },
    { x: 700, y: 540, r: 200 },
    { x: 720, y: 140, r: 150 },
  ])) {
    g.save();
    g.translate(pt.x, pt.y);
    g.rotate(rr(rng, -0.8, 0.8));
    const len = rr(rng, 80, 150);
    g.beginPath();
    g.rect(-len / 2, -13, len, 26);
    pathShadow(g, '0,0,0', 0.4, 7);
    plank(g, rng, -len / 2, -13, len, 26, true);
    g.restore();
  }
  // Rope coils and a length of chain.
  const coils = scatter(rng, 3, 220, 90);
  coils.slice(0, 2 + (rng() < 0.5 ? 1 : 0)).forEach((c) => ropeCoil(g, rng, c.x, c.y, rr(rng, 22, 30)));
  const cy0 = rr(rng, 240, 420);
  chain(g, rng, { x: -10, y: cy0 }, { x: rr(rng, 220, 320), y: cy0 + rr(rng, 40, 110) }, { x: rr(rng, 360, 470), y: cy0 + rr(rng, -40, 30) });

  // Deeper visit: ship's lanterns fallen on the deck, still burning.
  if (p.variant) {
    const spots = scatter(rng, 5, 260, 60);
    for (const pt of spots) lantern(p, pt.x, pt.y, rr(rng, -0.6, 0.6));
  }

  // Murk: silt drifts and algae creeping over everything.
  for (let i = 0; i < 9; i++) {
    blobPath(g, rng, rr(rng, 0, W), rr(rng, 0, H), rr(rng, 40, 90), 0.35, 9, 0.7);
    g.fillStyle = i % 3 === 0 ? 'rgba(46,74,58,0.22)' : 'rgba(30,36,50,0.3)';
    g.fill();
  }
  g.restore();
  p.glow?.restore();
}

/** A section of deck: planks with nails, a missing board or two, broken jagged edges. */
function deck(p: Painter, x: number, y: number, w: number, h: number, rot: number, jag: Array<'l' | 'r' | 't' | 'b'>): void {
  const { g, rng } = p;
  const poly = jaggedRect(rng, w, h, jag);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  polyPath(g, poly);
  pathShadow(g, '0,0,0', 0.5, 10);
  g.save();
  polyPath(g, poly);
  g.clip();
  const PH = 30;
  for (let yy = 0; yy < h; yy += PH) {
    let xx = -rr(rng, 0, 140);
    while (xx < w) {
      const len = rr(rng, 120, 250);
      if (rng() < 0.07) {
        // A missing board: the silt below, in shadow.
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(xx, yy, len, 6);
      } else plank(g, rng, xx, yy, len, PH, false);
      xx += len;
    }
  }
  // Joists under the deck show as rows of nails.
  g.fillStyle = 'rgba(16,12,10,0.75)';
  for (let jx = 40 + rng() * 30; jx < w; jx += 118) {
    for (let yy = 0; yy < h; yy += PH) {
      for (const ny of [8, PH - 8]) {
        g.beginPath();
        g.arc(jx, yy + ny, 1.5, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();
  // Splintered light along the broken edges.
  g.strokeStyle = 'rgba(160,128,96,0.35)';
  g.lineWidth = 1.2;
  polyPath(g, poly);
  g.stroke();
  g.restore();
}

function jaggedRect(rng: Rng, w: number, h: number, jag: Array<'l' | 'r' | 't' | 'b'>): Pt[] {
  const out: Pt[] = [];
  const edge = (ax: number, ay: number, bx: number, by: number, rough: boolean, inward: Pt) => {
    const len = Math.hypot(bx - ax, by - ay);
    const n = rough ? Math.max(3, Math.floor(len / 26)) : 1;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const k = rough && i > 0 ? rr(rng, 0, 1) ** 1.5 * 46 : 0;
      out.push({ x: ax + (bx - ax) * t + inward.x * k, y: ay + (by - ay) * t + inward.y * k });
    }
  };
  edge(0, 0, w, 0, jag.includes('t'), { x: 0, y: 1 });
  edge(w, 0, w, h, jag.includes('r'), { x: -1, y: 0 });
  edge(w, h, 0, h, jag.includes('b'), { x: 0, y: -1 });
  edge(0, h, 0, 0, jag.includes('l'), { x: 1, y: 0 });
  return out;
}

function plank(g: G2, rng: Rng, x: number, y: number, len: number, ph: number, loose: boolean): void {
  const base = pick(rng, WOOD);
  const gr = g.createLinearGradient(0, y, 0, y + ph);
  gr.addColorStop(0, shade(base, 1.14));
  gr.addColorStop(0.45, base);
  gr.addColorStop(1, shade(base, 0.8));
  g.fillStyle = gr;
  g.fillRect(x + 1, y + 1, len - 2, ph - 2);
  // Grain.
  g.lineWidth = 0.8;
  for (let k = 0; k < 6; k++) {
    const gy = y + rr(rng, 3, ph - 3);
    const amp = rr(rng, 0.4, 1.6);
    const f = rr(rng, 0.02, 0.06);
    g.strokeStyle = k % 2 ? 'rgba(18,10,6,0.28)' : 'rgba(150,118,86,0.16)';
    g.beginPath();
    for (let xx = x + 2; xx <= x + len - 2; xx += 6) {
      const yv = gy + Math.sin(xx * f + k) * amp;
      if (xx === x + 2) g.moveTo(xx, yv);
      else g.lineTo(xx, yv);
    }
    g.stroke();
  }
  // A knot now and then.
  if (rng() < 0.35) {
    const kx = x + rr(rng, 16, len - 16);
    const ky = y + rr(rng, 8, ph - 8);
    g.strokeStyle = 'rgba(20,12,8,0.4)';
    g.lineWidth = 1;
    for (const k of [1, 1.8]) {
      g.beginPath();
      g.ellipse(kx, ky, 3.4 * k, 1.8 * k, 0, 0, TAU);
      g.stroke();
    }
  }
  // Gaps between boards and nails at the butt ends.
  g.strokeStyle = 'rgba(10,6,4,0.75)';
  g.lineWidth = 2;
  g.strokeRect(x + 0.5, y + 0.5, len - 1, ph - 1);
  g.fillStyle = 'rgba(30,26,26,0.9)';
  for (const nx of [x + 7, x + len - 7]) {
    for (const ny of [y + 8, y + ph - 8]) {
      g.beginPath();
      g.arc(nx, ny, 1.6, 0, TAU);
      g.fill();
    }
  }
  if (loose) {
    // Broken end.
    g.strokeStyle = 'rgba(160,128,96,0.3)';
    g.beginPath();
    g.moveTo(x + len - 1, y + 1);
    for (let k = 1; k < 5; k++) g.lineTo(x + len - 1 - rr(rng, 0, 9), y + (ph * k) / 5);
    g.stroke();
  }
}

/** A fragment of riveted hull plating, rusting, with portholes. */
function hullPlates(p: Painter, x: number, y: number, rot: number): void {
  const { g, rng } = p;
  const PW = 112;
  const PHh = 84;
  const cols = 2;
  const rows = 2;
  const w = PW * cols;
  const h = PHh * rows;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.rect(0, 0, w, h);
  pathShadow(g, '0,0,0', 0.55, 12);
  for (let cx = 0; cx < cols; cx++) {
    for (let cy = 0; cy < rows; cy++) {
      const px = cx * PW;
      const py = cy * PHh;
      const base = pick(rng, ['#6a4030', '#5c3c30', '#4c4246', '#5a4038']);
      const gr = g.createLinearGradient(px, py, px + PW, py + PHh);
      gr.addColorStop(0, shade(base, 1.12));
      gr.addColorStop(1, shade(base, 0.82));
      g.fillStyle = gr;
      g.fillRect(px + 1, py + 1, PW - 2, PHh - 2);
      g.save();
      g.beginPath();
      g.rect(px + 1, py + 1, PW - 2, PHh - 2);
      g.clip();
      // Rust blooms and dark pitting.
      for (let k = 0; k < 5; k++) {
        softEllipse(g, px + rr(rng, 0, PW), py + rr(rng, 0, PHh), rr(rng, 10, 26), rr(rng, 8, 20), k % 2 ? '150,74,34' : '24,16,14', k % 2 ? 0.45 : 0.35);
      }
      // Rust streaks running down from the rivets.
      for (let k = 0; k < 4; k++) {
        const sx = px + rr(rng, 8, PW - 8);
        const sg = g.createLinearGradient(0, py + 8, 0, py + 8 + rr(rng, 26, 60));
        sg.addColorStop(0, 'rgba(160,84,40,0.4)');
        sg.addColorStop(1, 'rgba(160,84,40,0)');
        g.fillStyle = sg;
        g.fillRect(sx - 1.5, py + 8, 3, 60);
      }
      g.restore();
      g.strokeStyle = 'rgba(8,6,6,0.7)';
      g.lineWidth = 2;
      g.strokeRect(px + 1, py + 1, PW - 2, PHh - 2);
      // Rivets along every edge.
      for (let rx = px + 8; rx < px + PW - 4; rx += 13) for (const ry of [py + 7, py + PHh - 7]) rivet(g, rx, ry);
      for (let ry = py + 20; ry < py + PHh - 12; ry += 13) for (const rx of [px + 7, px + PW - 7]) rivet(g, rx, ry);
    }
  }
  // Portholes on the plates.
  const holes = 1 + Math.floor(rng() * 2);
  for (let k = 0; k < holes; k++) porthole(p, x, y, rot, PW * (k + 0.5), PHh * (k % 2 ? 1.5 : 0.5), 17);
  g.restore();
}

function rivet(g: G2, x: number, y: number): void {
  g.fillStyle = 'rgba(30,22,20,0.9)';
  g.beginPath();
  g.arc(x, y, 2.1, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(200,160,120,0.45)';
  g.beginPath();
  g.arc(x - 0.6, y - 0.6, 0.9, 0, TAU);
  g.fill();
}

/** A brass-ringed porthole at local (lx, ly) of a plate group placed at (ox, oy, rot). */
function porthole(p: Painter, ox: number, oy: number, rot: number, lx: number, ly: number, r: number): void {
  const g = p.g;
  softEllipse(g, lx + 2, ly + 3, r + 7, r + 7, '0,0,0', 0.45);
  const gr = g.createLinearGradient(lx - r, ly - r, lx + r, ly + r);
  gr.addColorStop(0, '#c49a52');
  gr.addColorStop(0.5, '#7a5a2c');
  gr.addColorStop(1, '#a07a3e');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(lx, ly, r, 0, TAU);
  g.arc(lx, ly, r * 0.7, 0, TAU, true);
  g.fill();
  // Verdigris on the brass.
  for (let k = 0; k < 3; k++) {
    const a = p.rng() * TAU;
    softEllipse(g, lx + Math.cos(a) * r * 0.85, ly + Math.sin(a) * r * 0.85, 5, 4, '84,170,140', 0.5);
  }
  const gl = g.createRadialGradient(lx - r * 0.2, ly - r * 0.2, 0, lx, ly, r * 0.7);
  gl.addColorStop(0, '#2a6268');
  gl.addColorStop(1, '#0a1c22');
  g.fillStyle = gl;
  g.beginPath();
  g.arc(lx, ly, r * 0.7, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(190,255,250,0.35)';
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(lx, ly, r * 0.46, -2.5, -1.3);
  g.stroke();
  g.fillStyle = 'rgba(40,30,18,0.9)';
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    g.beginPath();
    g.arc(lx + Math.cos(a) * r * 0.86, ly + Math.sin(a) * r * 0.86, 1.3, 0, TAU);
    g.fill();
  }
  // The glass catches the light: a faint breathing glow in the emissive map.
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  glowDot(p.glow, ox + lx * c - ly * s, oy + lx * s + ly * c, r * 1.7, '110,230,220', 0.55);
}

/** A brass ship's lantern lying on its side, with a warm glow in the emissive map. */
function lantern(p: Painter, x: number, y: number, rot: number): void {
  const g = p.g;
  softEllipse(g, x + 3, y + 5, 20, 12, '0,0,0', 0.5);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  // Glass body (warm, dim: the light itself lives in the emissive map).
  const gl = g.createLinearGradient(-9, 0, 9, 0);
  gl.addColorStop(0, '#6a4a22');
  gl.addColorStop(0.5, '#b88a48');
  gl.addColorStop(1, '#5a3c1a');
  g.fillStyle = gl;
  g.beginPath();
  g.roundRect(-9, -13, 18, 26, 5);
  g.fill();
  // Iron frame, cap and bail.
  g.strokeStyle = '#2a2218';
  g.lineWidth = 2.2;
  g.stroke();
  for (const bx of [-4.5, 4.5]) {
    g.beginPath();
    g.moveTo(bx, -13);
    g.lineTo(bx, 13);
    g.stroke();
  }
  g.fillStyle = '#3a3024';
  g.fillRect(-11, -17, 22, 5);
  g.fillRect(-11, 12, 22, 5);
  g.beginPath();
  g.arc(0, -19, 6, Math.PI, 0);
  g.stroke();
  g.restore();
  glowDot(p.glow, x, y, 64, '255,196,110', 0.9);
  glowDot(p.glow, x, y, 18, '255,226,170', 0.9);
}

function glowDot(g: G2 | null, x: number, y: number, r: number, rgb: string, a: number): void {
  if (!g) return;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.4, `rgba(${rgb},${a * 0.45})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

function ropeCoil(g: G2, rng: Rng, x: number, y: number, R: number): void {
  softEllipse(g, x + 3, y + 4, R + 7, R * 0.92 + 7, '0,0,0', 0.5);
  const a0 = rng() * TAU;
  const pitch = 5.4;
  const pts: Pt[] = [];
  for (let a = 0; ; a += 0.1) {
    const r = 3 + (pitch * a) / TAU;
    if (r > R) break;
    pts.push({ x: x + Math.cos(a + a0) * r, y: y + Math.sin(a + a0) * r * 0.92 });
  }
  // The free end trails off across the floor.
  const last = pts[pts.length - 1];
  const ta = a0 + rng() * 0.6;
  const tail = curvePts(last, { x: last.x + Math.cos(ta) * 40, y: last.y + Math.sin(ta) * 40 }, { x: last.x + Math.cos(ta + 0.9) * 75, y: last.y + Math.sin(ta + 0.9) * 75 }, 4);
  const all = pts.concat(tail);
  polyPath(g, all, false);
  g.strokeStyle = '#21180f';
  g.lineWidth = 5.8;
  g.stroke();
  polyPath(g, all, false);
  g.strokeStyle = '#9a8054';
  g.lineWidth = 4.2;
  g.stroke();
  // Twisted strands.
  g.strokeStyle = 'rgba(52,38,22,0.6)';
  g.lineWidth = 0.9;
  for (let i = 1; i < all.length; i += 1) {
    const a = all[i - 1];
    const b = all[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < 0.5) continue;
    const tx = (b.x - a.x) / d;
    const ty = (b.y - a.y) / d;
    if (i % 2) continue;
    g.beginPath();
    g.moveTo(b.x - ty * 2 - tx * 1.2, b.y + tx * 2 - ty * 1.2);
    g.lineTo(b.x + ty * 2 + tx * 1.2, b.y - tx * 2 + ty * 1.2);
    g.stroke();
  }
}

function chain(g: G2, rng: Rng, a: Pt, c: Pt, b: Pt): void {
  const pts = curvePts(a, c, b, 7);
  g.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const mx = (p0.x + p1.x) / 2;
    const my = (p0.y + p1.y) / 2;
    softEllipse(g, mx + 1.5, my + 2.5, 7, 5, '0,0,0', 0.3);
    g.save();
    g.translate(mx, my);
    g.rotate(ang + rr(rng, -0.05, 0.05));
    if (i % 2) {
      g.strokeStyle = '#2e2d33';
      g.lineWidth = 2.4;
      g.beginPath();
      g.ellipse(0, 0, 5.4, 3.2, 0, 0, TAU);
      g.stroke();
      g.strokeStyle = 'rgba(170,160,150,0.35)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(0, 0, 5.4, 3.2, 0, Math.PI * 1.1, Math.PI * 1.7);
      g.stroke();
    } else {
      g.strokeStyle = '#3a3940';
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(-5, 0);
      g.lineTo(5, 0);
      g.stroke();
    }
    g.restore();
  }
}

// ------------------------------------------------------------------ abyss

const LICHEN = ['87,245,220', '140,255,158', '63,210,255', '182,255,234'];

function paintAbyss(p: Painter): void {
  const { g, rng } = p;
  // Fissures with a cold glow inside.
  for (let i = 0; i < 5; i++) fissure(p, rr(rng, 40, W - 40), rr(rng, 40, H - 40), rng() * TAU, rr(rng, 140, 260), 0);

  // Hydrothermal vents (dark chimneys, glowing mouths) and boulders.
  const ventPts = scatter(rng, 3, 300, 90);
  const rocks = scatter(rng, 5, 150, 50, ventPts.map((v) => ({ ...v, r: 110 })));
  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  for (const v of ventPts) {
    const h = rr(rng, 64, 86);
    items.push({
      y: v.y,
      draw: () => {
        // Bacterial mat around the base.
        for (let k = 0; k < 4; k++) {
          blobPath(g, rng, v.x + rr(rng, -22, 22), v.y + rr(rng, -6, 8), rr(rng, 10, 22), 0.45, 8, 0.6);
          g.fillStyle = 'rgba(150,230,215,0.07)';
          g.fill();
        }
        stamp(p, 'vent', v.x, v.y, h, { mul: '#6a8e9c', wash: '#16303a', washAmt: 0.2, shadow: 0.65, shadowRgb: '0,0,0', flip: rng() < 0.5 });
        const mx = v.x;
        const my = v.y - h * 0.84;
        softEllipse(g, mx, my, 7, 4, '170,255,240', 0.55);
        glowDot(p.glow, mx, my, 26, '120,255,232', 0.9);
        glowDot(p.glow, v.x, v.y - h * 0.3, 40, '60,200,190', 0.25);
        p.vents.push({ x: mx, y: my });
        for (let k = 0; k < 2; k++) lichenCluster(p, v.x + rr(rng, -40, 40), v.y + rr(rng, -10, 22), rr(rng, 8, 12), 24);
      },
    });
  }
  for (const r of rocks) {
    const h = rr(rng, 34, 54);
    items.push({
      y: r.y,
      draw: () => {
        stamp(p, 'rock_a', r.x, r.y, h, { mul: '#2a3c4a', wash: '#0a141c', washAmt: 0.2, shadow: 0.6, shadowRgb: '0,0,0', flip: rng() < 0.5 });
        lichenCluster(p, r.x + rr(rng, -14, 14), r.y - h * 0.5, rr(rng, 10, 16), 26);
      },
    });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // Lichen rings and clusters scattered over the rock.
  for (const pt of scatter(rng, 14, 110, 30, ventPts.map((v) => ({ ...v, r: 70 })))) {
    if (rng() < 0.55) lichenRing(p, pt.x, pt.y, rr(rng, 7, 14));
    else lichenCluster(p, pt.x, pt.y, rr(rng, 10, 18), 36);
  }
}

function fissure(p: Painter, x: number, y: number, h: number, len: number, depth: number): void {
  const { g, rng } = p;
  const pts: Pt[] = [{ x, y }];
  let px = x;
  let py = y;
  for (let s = 0; s < len; s += 14) {
    h += (rng() - 0.5) * 0.9;
    px += Math.cos(h) * 14;
    py += Math.sin(h) * 14;
    pts.push({ x: px, y: py });
    if (depth < 1 && rng() < 0.1) fissure(p, px, py, h + (rng() < 0.5 ? 0.9 : -0.9), len * 0.35, depth + 1);
  }
  const wk = depth ? 0.6 : 1;
  polyPath(g, pts, false);
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 6 * wk;
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.lineWidth = 2.4 * wk;
  g.stroke();
  g.strokeStyle = 'rgba(80,240,220,0.4)';
  g.lineWidth = 0.9 * wk;
  g.stroke();
  if (p.glow) {
    polyPath(p.glow, pts, false);
    p.glow.strokeStyle = 'rgba(50,220,200,0.35)';
    p.glow.lineWidth = 10 * wk;
    p.glow.stroke();
  }
}

/** Crustose lichen grows in rings: a dense, bright growing edge and a sparse old centre. */
function lichenRing(p: Painter, x: number, y: number, R: number): void {
  const { g, rng } = p;
  const col = pick(rng, LICHEN);
  const n = Math.floor(R * 5);
  // A broken ring: one or two arcs, not a closed circle.
  const gapA = rng() * TAU;
  const gapW = rr(rng, 0.8, 2.2);
  for (let i = 0; i < n; i++) {
    let a = rng() * TAU;
    if (Math.abs(((a - gapA + Math.PI * 3) % TAU) - Math.PI) < gapW / 2) a += Math.PI;
    const edge = rng() < 0.75;
    const r = edge ? R + gauss(rng) * 2.2 : rng() * R * 0.8;
    const s = edge ? rr(rng, 0.7, 1.9) : rr(rng, 0.5, 1.2);
    g.fillStyle = `rgba(${col},${edge ? rr(rng, 0.55, 0.95) : rr(rng, 0.2, 0.45)})`;
    g.beginPath();
    g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85, s, 0, TAU);
    g.fill();
  }
  if (p.glow) {
    p.glow.strokeStyle = `rgba(${col},0.4)`;
    p.glow.lineWidth = 7;
    p.glow.beginPath();
    p.glow.ellipse(x, y, R, R * 0.85, 0, gapA + gapW / 2, gapA - gapW / 2 + TAU);
    p.glow.stroke();
    glowDot(p.glow, x, y, R * 1.8, col, 0.2);
  }
}

function lichenCluster(p: Painter, x: number, y: number, R: number, n: number): void {
  const { g, rng } = p;
  const col = pick(rng, LICHEN);
  for (let i = 0; i < n; i++) {
    const px = x + gauss(rng) * R;
    const py = y + gauss(rng) * R * 0.8;
    g.fillStyle = `rgba(${col},${rr(rng, 0.4, 0.95)})`;
    g.beginPath();
    g.arc(px, py, rr(rng, 0.6, 2.1), 0, TAU);
    g.fill();
  }
  glowDot(p.glow, x, y, R * 2, col, 0.45);
}

const PAINT: Record<BiomeId, (p: Painter) => void> = {
  shallows: paintShallows,
  reef: paintReef,
  wreck: paintWreck,
  abyss: paintAbyss,
};
