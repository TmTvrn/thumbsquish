/**
 * src/render/fx/effects.ts — composite particle effects (owner: bubbles+fx).
 * Each function emits a burst into the shared Particles system. Positions are
 * arena px. Colours are 0xRRGGBB. Additive particles use light colours: they
 * add to whatever is below, which is our "HDR" bloom.
 */

import { CELL } from '../../sim/constants';
import type { Dir, Vec2 } from '../../sim/types';
import { rand, TAU, type Particles } from './particles';

export const WATER_LIGHT = 0xd8f6ff;

/** Expanding ring. r0/r1 are radii in px. */
export function ring(p: Particles, x: number, y: number, r0: number, r1: number, color: number, life = 0.35, opts: { thick?: boolean; add?: boolean; alpha?: number; delay?: number } = {}): void {
  const base = opts.thick ? 31 : 29.5;
  p.emit({
    frame: opts.thick ? 'ringThick' : 'ring',
    x, y, life, delay: opts.delay,
    s0: r0 / base, s1: r1 / base, ease: 'out',
    color, alpha: opts.alpha ?? 0.9, fade: 'fade', add: opts.add ?? true,
  });
}

/** Soft additive light flash (bloom blob). r = radius px. */
export function flare(p: Particles, x: number, y: number, r: number, color: number, life = 0.18, alpha = 0.9, r1 = r * 1.4, delay = 0): void {
  p.emit({ frame: 'flare', x, y, life, delay, s0: r / 31, s1: r1 / 31, ease: 'out', color, alpha, fade: 'flash', add: true });
}

export function sparks(p: Particles, x: number, y: number, n: number, color: number, speed: [number, number], opts: { dir?: Vec2; spread?: number; life?: [number, number]; size?: number; drag?: number; gravity?: number; offset?: number } = {}): void {
  const base = opts.dir ? Math.atan2(opts.dir.y, opts.dir.x) : 0;
  const spread = opts.dir ? (opts.spread ?? 0.9) : Math.PI;
  for (let i = 0; i < n; i++) {
    const a = base + rand(-spread, spread);
    const v = rand(speed[0], speed[1]);
    const off = opts.offset ?? 0;
    p.emit({
      frame: 'spark', x: x + Math.cos(a) * off, y: y + Math.sin(a) * off,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: opts.gravity ?? 0,
      drag: opts.drag ?? 6, life: rand(...(opts.life ?? [0.16, 0.32])),
      s0: (opts.size ?? 0.45) * rand(0.7, 1.2), s1: 0.1, align: true, stretch: 0.0022,
      color, fade: 'fade', add: true,
    });
  }
}

export function stars(p: Particles, x: number, y: number, n: number, color: number, spread = 24, opts: { speed?: number; size?: number; life?: [number, number]; delay?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const d = rand(0, spread);
    const v = rand(15, opts.speed ?? 90);
    p.emit({
      frame: 'star', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 15, drag: 2.5,
      life: rand(...(opts.life ?? [0.35, 0.7])), delay: rand(0, opts.delay ?? 0.12),
      s0: (opts.size ?? 0.55) * rand(0.6, 1.2), s1: 0.05, rot: rand(0, 0.6), vr: rand(-2, 2),
      color, fade: 'late', add: true,
    });
  }
}

export function dots(p: Particles, x: number, y: number, n: number, color: number, speed: [number, number], opts: { dir?: Vec2; push?: number; size?: [number, number]; life?: [number, number]; drag?: number; gravity?: number; add?: boolean; offset?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const v = rand(speed[0], speed[1]);
    const off = opts.offset ?? 0;
    const push = opts.push ?? 0;
    const s = rand(...(opts.size ?? [0.25, 0.55]));
    p.emit({
      frame: 'dot', x: x + Math.cos(a) * off, y: y + Math.sin(a) * off,
      vx: Math.cos(a) * v + (opts.dir?.x ?? 0) * push, vy: Math.sin(a) * v + (opts.dir?.y ?? 0) * push,
      ay: opts.gravity ?? 0, drag: opts.drag ?? 4.5, life: rand(...(opts.life ?? [0.3, 0.55])),
      s0: s, s1: s * 0.15, color, fade: 'fade', add: opts.add,
    });
  }
}

/** Little rising air bubbles. */
export function airBubbles(p: Particles, x: number, y: number, n: number, spread = 12, size: [number, number] = [0.25, 0.55], life: [number, number] = [0.8, 1.4]): void {
  for (let i = 0; i < n; i++) {
    p.emit({
      frame: 'bubble', x: x + rand(-spread, spread), y: y + rand(-spread * 0.7, spread * 0.7),
      vx: rand(-18, 18), vy: rand(-70, -35), ay: -40, drag: 1.2, life: rand(...life),
      s0: rand(...size), s1: rand(...size) * 1.1, wobble: 14, alpha: 0.85, fade: 'late',
    });
  }
}

export function smoke(p: Particles, x: number, y: number, n: number, color: number, opts: { spread?: number; speed?: [number, number]; size?: [number, number]; grow?: number; life?: [number, number]; alpha?: number; rise?: number; delay?: number; add?: boolean } = {}): void {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const d = rand(0, opts.spread ?? 10);
    const v = rand(...(opts.speed ?? [20, 80]));
    const s = rand(...(opts.size ?? [0.4, 0.8]));
    p.emit({
      frame: 'smoke', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: -(opts.rise ?? 20), drag: 3.5,
      life: rand(...(opts.life ?? [0.5, 0.9])), delay: opts.delay ? rand(0, opts.delay) : 0,
      s0: s, s1: s * (opts.grow ?? 2.2), ease: 'out', rot: rand(0, TAU), vr: rand(-1.5, 1.5),
      color, alpha: opts.alpha ?? 0.5, fade: 'fade', add: opts.add,
    });
  }
}

export function chunks(p: Particles, x: number, y: number, n: number, color: number | number[], speed: [number, number], opts: { frame?: 'chunk' | 'shell' | 'square'; gravity?: number; life?: [number, number]; size?: [number, number]; up?: boolean } = {}): void {
  for (let i = 0; i < n; i++) {
    const a = opts.up ? rand(-Math.PI * 0.95, -Math.PI * 0.05) : rand(0, TAU);
    const v = rand(speed[0], speed[1]);
    const c = Array.isArray(color) ? color[i % color.length] : color;
    p.emit({
      frame: opts.frame ?? 'chunk', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      ay: opts.gravity ?? 0, drag: 3, life: rand(...(opts.life ?? [0.5, 0.9])),
      s0: rand(...(opts.size ?? [0.5, 0.9])), s1: 0.2, rot: rand(0, TAU), vr: rand(-14, 14),
      color: c, fade: 'late',
    });
  }
}

// ------------------------------------------------------------------ composites

/** A bubble popping: film shards flying out, droplets, a light ring, a few air bubbles. */
export function pop(p: Particles, x: number, y: number, tint: number, delay = 0, scale = 1, light = 1): void {
  // The membrane tears: curved film shards fly out from the rim.
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n + rand(-0.2, 0.2);
    const v = rand(150, 270) * scale;
    p.emit({
      frame: 'shard', x: x + Math.cos(a) * 20 * scale, y: y + Math.sin(a) * 20 * scale,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 7, life: rand(0.18, 0.3), delay,
      s0: rand(0.7, 1.0) * scale, s1: 0.25, rot: a + Math.PI / 2, vr: rand(-10, 10),
      color: i % 3 === 0 ? 0xffffff : tint, alpha: Math.min(1, light * 1.4), fade: 'fade', add: true,
    });
  }
  // Water droplets spray.
  for (let i = 0; i < 12; i++) {
    const a = rand(0, TAU);
    const v = rand(80, 240) * scale;
    p.emit({
      frame: 'drop', x: x + Math.cos(a) * 16 * scale, y: y + Math.sin(a) * 16 * scale,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 120, drag: 4.5, life: rand(0.25, 0.45), delay,
      s0: rand(0.45, 0.75) * scale, s1: 0.1, align: true, stretch: 0.002, color: 0xe6fbff, alpha: 0.95, fade: 'fade',
    });
  }
  // A bright snap: flash, crisp ring, and a soft tinted after-ring.
  if (light >= 0.99) flare(p, x, y, 18 * scale, 0xffffff, 0.08, 0.8, 30 * scale, delay);
  ring(p, x, y, 22 * scale, 44 * scale, 0xf2fdff, 0.22, { delay, alpha: 0.95 * light });
  ring(p, x, y, 18 * scale, 54 * scale, tint, 0.34, { delay: delay + 0.03, alpha: 0.45 * light, thick: true });
  for (let i = 0; i < 4; i++) {
    p.emit({
      frame: 'bubble', x: x + rand(-12, 12), y: y + rand(-8, 8), vx: rand(-15, 15), vy: rand(-60, -30), ay: -40, drag: 1,
      life: rand(0.8, 1.3), delay, s0: rand(0.3, 0.6), wobble: 12, alpha: 0.9, fade: 'late',
    });
  }
}

/** Bubble hits something: sideways sparks at the contact point and a small ring. */
export function impact(p: Particles, pos: Vec2, dir: Dir, strength = 1, color = 0xe8fbff): void {
  const hx = pos.x + dir.x * 27;
  const hy = pos.y + dir.y * 27;
  const side = { x: -dir.y, y: dir.x };
  const n = Math.round(5 * strength) + 2;
  for (let i = 0; i < n; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const v = rand(120, 280) * (0.7 + 0.3 * strength);
    const back = rand(10, 80);
    p.emit({
      frame: 'spark', x: hx, y: hy, vx: side.x * s * v - dir.x * back, vy: side.y * s * v - dir.y * back,
      drag: 7, life: rand(0.14, 0.26), s0: rand(0.3, 0.5), s1: 0.08, align: true, stretch: 0.0025, color, add: true,
    });
  }
  ring(p, hx, hy, 4, 24 * strength, color, 0.22, { alpha: 0.7 });
  flare(p, hx, hy, 10 * strength, color, 0.1, 0.6);
}

export function bounceBurst(p: Particles, pos: Vec2, dir: Dir, color: number): void {
  const hx = pos.x - dir.x * 26;
  const hy = pos.y - dir.y * 26;
  ring(p, hx, hy, 8, 40, color, 0.3);
  ring(p, hx, hy, 8, 54, 0xffffff, 0.38, { delay: 0.05, alpha: 0.5 });
  stars(p, hx, hy, 7, color, 10, { speed: 170, size: 0.4, life: [0.25, 0.4], delay: 0 });
  flare(p, hx, hy, 18, color, 0.16, 0.7);
}

export function pushPuff(p: Particles, pos: Vec2, dir: Dir): void {
  const bx = pos.x - dir.x * 26;
  const by = pos.y - dir.y * 26;
  for (let i = 0; i < 7; i++) {
    const s = rand(-1, 1);
    p.emit({
      frame: 'dot', x: bx - dir.y * s * 12, y: by + dir.x * s * 12,
      vx: -dir.x * rand(40, 120) - dir.y * s * 70, vy: -dir.y * rand(40, 120) + dir.x * s * 70,
      drag: 6, life: rand(0.25, 0.4), s0: rand(0.22, 0.45), s1: 0.05, color: WATER_LIGHT, alpha: 0.7,
    });
  }
  ring(p, pos.x, pos.y, 22, 36, 0xe8fbff, 0.2, { alpha: 0.45 });
  airBubbles(p, bx, by, 2, 8, [0.2, 0.4], [0.5, 0.9]);
}

const INK = 0x0d1b26;

/**
 * Fish squished on the front of a bubble: a comic "pow" starburst with an ink
 * outline, an ink + fish-colour splash thrown sideways off the bubble's nose,
 * water droplets and a soft coloured ring (the crisp rings are vector rings,
 * fx/index.ts). Everything grows with the chain step. `dark` (abyss / wreck
 * floors) adds a big pool of light so it reads from across the arena.
 */
/**
 * `finale`: the Abyssal Finale's heavier kill: the POW sits well behind the
 * bubble's travel and every ring starts outside the bubble (thin and faint
 * where it sweeps the flattened fish), so the catch itself stays readable.
 */
export function squish(p: Particles, pos: Vec2, dir: Dir, color: number, chain: number, dark = false, amount = 1, finale = false): void {
  const k = Math.max(1, Math.min(6, chain));
  const s = (1 + 0.17 * (k - 1)) * (dark ? 1.3 : 1);
  const x = pos.x;
  const y = pos.y;
  const side = { x: -dir.y, y: dir.x };
  const hot = finale ? 0xffd23a : k >= 4 ? 0xffb0e8 : k >= 3 ? 0xffd27a : k >= 2 ? 0xfff0a0 : 0xffffff;
  // POW: ink silhouette under a bright starburst, gone in a blink. It stays
  // small and sits a little behind the catch point (the bubble carries the
  // flattened fish forwards), so the squished fish reads right after the hit;
  // the size of the moment lives in the rings, the splash and the flash.
  const rot = rand(0, TAU);
  const powLife = (0.1 + 0.012 * k) * (finale ? 1.9 : 1);
  const powS = (0.6 + 0.05 * k) * (finale ? 1.25 : 1);
  const back = finale ? 38 : 10;
  const px = x - dir.x * back;
  const py = y - dir.y * back;
  p.emit({ frame: 'pow', x: px, y: py, life: powLife, s0: 0.4, s1: powS * 1.14, ease: 'out', rot, color: INK, alpha: 0.85, fade: 'end' });
  p.emit({ frame: 'pow', x: px, y: py, life: powLife, s0: 0.4, s1: powS, ease: 'out', rot, color: hot, alpha: 1, fade: 'end' });
  // Splash: blobs of ink and fish colour spray out sideways off the bubble's nose and forwards.
  const nBlob = Math.round((10 + k * 4) * amount * (dark ? 1.3 : 1));
  for (let i = 0; i < nBlob; i++) {
    const sd = i % 2 === 0 ? 1 : -1;
    const fwd = rand(-40, 160);
    const v = rand(140, 340) * s;
    const ink = i % 3 === 0;
    const sz = rand(0.3, 0.62) * (ink ? 0.85 : 1) * Math.sqrt(s);
    p.emit({
      frame: 'dot', x: x + dir.x * 8, y: y + dir.y * 8,
      vx: side.x * sd * v + dir.x * fwd + rand(-40, 40), vy: side.y * sd * v + dir.y * fwd + rand(-40, 40),
      ay: 160, drag: 5, life: rand(0.42, 0.7), s0: sz, s1: sz * 0.35, color: ink ? INK : color, fade: 'late',
    });
  }
  // Water droplets (stretched, bright): they read on dark floors where ink does not.
  const nDrop = Math.round((8 + k * 2) * amount);
  for (let i = 0; i < nDrop; i++) {
    const a = rand(0, TAU);
    const v = rand(160, 380) * s;
    p.emit({
      frame: 'drop', x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 140, drag: 4.5,
      life: rand(0.3, 0.5), s0: rand(0.5, 0.85) * s, s1: 0.12, align: true, stretch: 0.002, color: 0xeefcff, alpha: 0.95, fade: 'fade',
    });
  }
  sparks(p, x, y, Math.round((6 + k * 2) * amount), 0xfff2c0, [260, 520 * s], { size: 0.6, offset: 14 });
  // A soft coloured ring (fx/index.ts adds the crisp ink-edged one). Thin on
  // dark floors, where additive light would wash out the fish it sweeps over.
  if (finale) ring(p, px, py, 40, (48 + k * 10) * s * 1.5, color, 0.45, { delay: 0.04, alpha: 0.35 });
  else ring(p, x, y, 10, (48 + k * 10) * s * 1.35, color, 0.5, { delay: 0.04, thick: !dark, alpha: 0.5 });
  // A small, quick hot spot behind the catch (a big white flare here would wash the fish out).
  flare(p, px, py, 12 + k * 3, 0xfff0d0, 0.09, 0.75, 22 + k * 4);
  stars(p, x, y, Math.round((3 + k) * amount), hot, 14, { speed: 150 * s, size: 0.55 });
  if (dark) {
    // Light that reads from anywhere in a dark arena, shaped as rings so the
    // middle stays dark and the flattened fish keeps its colours (fx/index.ts
    // adds a wide crisp ring and a tinted screen flash).
    // (The first races out past the flattened fish before it reads; the second follows later.)
    ring(p, x, y, finale ? 70 : 60, 170 + k * 16, lighten(color, 0.45), 0.34, { alpha: finale ? 0.55 : 0.95 });
    ring(p, x, y, finale ? 70 : 50, 240 + k * 22, lighten(color, 0.65), 0.55, { alpha: finale ? 0.4 : 0.6, delay: 0.1 });
    // A faint pool of light, set back behind the catch (the fish rides away from it).
    flare(p, x - dir.x * 30, y - dir.y * 30, 50 + k * 6, lighten(color, 0.4), 0.4, 0.16, 130 + k * 14);
  }
}

/** The bubble stopped and let go: the fish bursts against whatever stopped it. */
export function splat(p: Particles, pos: Vec2, dir: Dir, color: number, dark = false): void {
  const side = { x: -dir.y, y: dir.x };
  const s = dark ? 1.25 : 1;
  // Blobs fan out along the obstacle (sideways) and bounce back.
  for (let i = 0; i < 22; i++) {
    const sd = i % 2 === 0 ? 1 : -1;
    const v = rand(80, 300) * s;
    const back = rand(20, 160);
    const ink = i % 4 === 0;
    const sz = rand(0.32, 0.8) * (ink ? 0.8 : 1);
    p.emit({
      frame: 'dot', x: pos.x, y: pos.y, vx: side.x * sd * v - dir.x * back, vy: side.y * sd * v - dir.y * back, ay: 120, drag: 4,
      life: rand(0.45, 0.8), s0: sz, s1: sz * 0.3, color: ink ? INK : color, fade: 'late',
    });
  }
  for (let i = 0; i < 10; i++) {
    const a = rand(0, TAU);
    const v = rand(100, 280) * s;
    p.emit({
      frame: 'drop', x: pos.x, y: pos.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 4.5, life: rand(0.3, 0.55),
      s0: rand(0.5, 0.9), s1: 0.2, align: true, stretch: 0.002, color: i % 2 ? color : 0xeefcff,
    });
  }
  airBubbles(p, pos.x, pos.y, 6, 14);
  ring(p, pos.x, pos.y, 12, 48 * s, color, 0.34, { alpha: 0.9 });
  flare(p, pos.x, pos.y, 24 * s, lighten(color, 0.5), 0.18, dark ? 0.8 : 0.5);
}

const PUFFS = ['puff', 'puff2', 'puff3'] as const;

/** Fire palette, core to edge, and what it cools to. Shared by both dynamite sizes. */
const FIRE = [0xfff2b8, 0xffc22a, 0xff7a14, 0xd8340f] as const;
const FIRE_COOL = 0x47231a;
/** Deep red of the jets' outer lumps. */
const FIRE_DEEP = 0xa8200c;
/** Smoke-curl greys (warm, sooty). */
const SOOT = [0x4a3a36, 0x3a2c2a] as const;
const FIRE_INK = 0x2a0c04;

/**
 * Cartoon fireball explosion. Draw order (normal pool, emitted back to front):
 * the footprint flash (one hot tile per blast cell, rippling out from the
 * bomb), lingering smoke, then the fireball: a lumpy core plus jets of
 * puffs out to the footprint's edge, each puff over a slightly bigger ink copy
 * so the cloud reads as one outlined toon silhouette (outer first so the hot
 * core is on top); debris; then the light (additive core flare, streaks,
 * embers). fx/index.ts adds the crisp shock ring past the footprint's corners.
 * `amount` thins the particle counts at low quality.
 */
export function explosion(p: Particles, pos: Vec2, radius: 1 | 2, cells: ReadonlyArray<{ x: number; y: number }> = [], amount = 1): void {
  const big = radius >= 2;
  const reach = CELL * (radius + 0.5);
  const x = pos.x;
  const y = pos.y;
  const q = (n: number) => Math.max(1, Math.round(n * amount));

  // 0. Footprint flash: every cell the blast hits lights up hot, the bomb's own cell first.
  const ccx = Math.floor(x / CELL);
  const ccy = Math.floor(y / CELL);
  for (const c of cells) {
    const tx = (c.x + 0.5) * CELL;
    const ty = (c.y + 0.5) * CELL;
    const d = Math.max(Math.abs(c.x - ccx), Math.abs(c.y - ccy));
    const delay = d * 0.022;
    p.emit({ frame: 'tile', x: tx, y: ty, life: 0.6 - d * 0.04, delay, s0: 0.86, s1: 1.04, ease: 'out', color: d === 0 ? 0xffc050 : 0xff5a14, color1: 0xa8180a, alpha: 0.85, fade: 'fade' });
    p.emit({ frame: 'tile', x: tx, y: ty, life: 0.2, delay, s0: 0.9, s1: 1.0, color: 0xff8a30, alpha: 0.25, fade: 'flash', add: true });
  }

  // 1. Smoke: behind everything, rolls out and rises after the fire, and clears quickly.
  const nSmoke = q(7 + radius * 5);
  for (let i = 0; i < nSmoke; i++) {
    const a = rand(0, TAU);
    const v = rand(50, 130) * (big ? 1.2 : 1);
    p.emit({
      frame: PUFFS[i % 3], x: x + Math.cos(a) * reach * 0.35, y: y + Math.sin(a) * reach * 0.35,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, ay: -55, drag: 2.6,
      life: rand(0.5, 0.75), delay: rand(0.14, 0.24),
      s0: 0.25, s1: rand(0.5, 0.72) * (reach / 75), ease: 'pop',
      rot: rand(0, TAU), vr: rand(-1.2, 1.2), color: 0x3b3432, alpha: 0.55, fade: 'fade',
    });
  }

  // 2. Fireball: a lumpy core cloud plus jets of puffs shooting out to the
  // footprint's edge (the spiky cartoon-blast silhouette). Every puff is
  // emitted twice, a slightly bigger ink copy first, so the whole cloud reads
  // as one outlined toon shape on any floor. Hotter colours sit nearer the
  // middle and on top; outer puffs are red and cool to soot as they fade.
  type Puff = { f: (typeof PUFFS)[number]; px: number; py: number; vx: number; vy: number; life: number; delay: number; s1: number; rot: number; vr: number; col: number; d: number };
  const puffs: Puff[] = [];
  const unit = reach / 75;
  const nCore = q(10 + radius * 5);
  for (let i = 0; i < nCore; i++) {
    const a = rand(0, TAU);
    const d = rand(0, 0.38) * reach;
    const v = rand(50, 140) * (big ? 1.15 : 1);
    const t = d / (0.38 * reach);
    puffs.push({
      f: PUFFS[(Math.random() * 3) | 0], px: x + Math.cos(a) * d, py: y + Math.sin(a) * d, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12,
      life: rand(0.42, 0.6) * (big ? 1.1 : 1), delay: rand(0, 0.035), s1: rand(0.6, 0.95) * unit * (1.05 - 0.25 * t),
      // Banded by distance: hot yellow middle → orange → red outer lumps.
      rot: rand(0, TAU), vr: rand(-2, 2), col: FIRE[Math.min(3, (t < 0.25 ? 0 : t < 0.55 ? 1 : t < 0.85 ? 2 : 3) + (Math.random() < 0.2 ? 1 : 0))], d,
    });
  }
  const nJet = q(6 + radius * 2);
  const a0 = rand(0, TAU);
  for (let j = 0; j < nJet; j++) {
    const a = a0 + (TAU * j) / nJet + rand(-0.25, 0.25);
    const len = rand(0.85, 1.12);
    for (let k = 0; k < 5; k++) {
      const d = (0.34 + k * 0.19) * reach * len;
      const aa = a + rand(-0.06, 0.06);
      const v = rand(40, 110);
      puffs.push({
        f: PUFFS[(Math.random() * 3) | 0], px: x + Math.cos(aa) * d, py: y + Math.sin(aa) * d, vx: Math.cos(aa) * v, vy: Math.sin(aa) * v - 10,
        life: rand(0.32, 0.42) * (1 - k * 0.1) * (big ? 1.1 : 1), delay: 0.008 + k * 0.014 + rand(0, 0.008),
        s1: (0.66 - k * 0.1) * unit * rand(0.9, 1.1), rot: rand(0, TAU), vr: rand(-2, 2), col: k === 0 ? FIRE[2] : k < 3 ? FIRE[3] : FIRE_DEEP, d,
      });
    }
  }
  // Outer first: the hot core draws on top.
  puffs.sort((m, n) => n.d - m.d);
  for (const f of puffs) {
    p.emit({
      frame: f.f, x: f.px, y: f.py, vx: f.vx, vy: f.vy, ay: -40, drag: 4.5, life: f.life, delay: f.delay,
      s0: 0.36, s1: f.s1 * 1.16 + 0.1, ease: 'pop', rot: f.rot, vr: f.vr, color: FIRE_INK, alpha: 1, fade: 'end',
    });
  }
  for (const f of puffs) {
    p.emit({
      frame: f.f, x: f.px, y: f.py, vx: f.vx, vy: f.vy, ay: -40, drag: 4.5, life: f.life, delay: f.delay,
      s0: 0.3, s1: f.s1, ease: 'pop', rot: f.rot, vr: f.vr, color: f.col, color1: FIRE_COOL, alpha: 1, fade: 'end',
    });
  }

  // 2b. White-hot heart: a tight knot of small bright lumps on top of the
  // yellow core, so the fireball reads hot-centre → orange → red rim.
  for (let i = 0, n = q(4 + radius); i < n; i++) {
    const a = rand(0, TAU);
    const d = rand(0, 0.13) * reach;
    p.emit({
      frame: PUFFS[i % 3], x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 10, ay: -30, drag: 4,
      life: rand(0.26, 0.36), delay: rand(0, 0.02), s0: 0.25, s1: rand(0.34, 0.46) * unit, ease: 'pop',
      rot: rand(0, TAU), vr: rand(-2, 2), color: 0xfffbe6, color1: FIRE[1], alpha: 1, fade: 'end',
    });
  }
  // 2c. Smoke curls: dark soot lumps rolling up over the fireball's red rim
  // (ink-edged like the fire), so the cloud has depth instead of a flat edge.
  for (let i = 0, n = q(6 + radius * 3); i < n; i++) {
    const a = rand(0, TAU);
    const d = rand(0.55, 0.85) * reach;
    const v = rand(40, 90);
    const sz = rand(0.32, 0.46) * unit;
    const f = PUFFS[(i + 1) % 3];
    const o = {
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 35, ay: -60, drag: 3,
      life: rand(0.5, 0.75), delay: rand(0.03, 0.07), ease: 'pop' as const, rot: rand(0, TAU), vr: rand(-2.5, 2.5),
    };
    p.emit({ ...o, frame: f, s0: 0.3, s1: sz * 1.18 + 0.08, color: FIRE_INK, alpha: 0.9, fade: 'fade' });
    p.emit({ ...o, frame: f, s0: 0.25, s1: sz, color: SOOT[i % 2], color1: 0x241a18, alpha: 0.95, fade: 'fade' });
  }

  // 3. Hot streaks shoot out along the jets (additive), and heavier debris
  // streaks arc out under gravity (bright heads, ink-backed tails).
  sparks(p, x, y, q(10 + radius * 6), 0xffe0a0, [500, 900], { size: 0.9, life: [0.2, 0.34], drag: 5 });
  for (let i = 0, n = q(6 + radius * 3); i < n; i++) {
    const a = rand(0, TAU);
    const v = rand(420, 700);
    const o = { x: x + Math.cos(a) * reach * 0.3, y: y + Math.sin(a) * reach * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, ay: 520, drag: 1.6, life: rand(0.4, 0.6), align: true, stretch: 0.0025 };
    p.emit({ ...o, frame: 'spark', s0: 1.5, s1: 0.7, color: FIRE_INK, alpha: 0.75, fade: 'late' });
    p.emit({ ...o, frame: 'spark', s0: 1.25, s1: 0.5, color: 0xfff3c8, alpha: 1, fade: 'late', add: true });
  }

  // 4. Debris: torn paper wrap and bits of stick tumble out.
  chunks(p, x, y, q(10 + radius * 3), [0xe0301c, 0x7a1a0c, 0xffe8c8, 0xffb43a], [180, 420], { life: [0.5, 0.9], gravity: 140 });

  // 5. Light: a white-hot core and a warm bloom (additive, short).
  flare(p, x, y, reach * 0.12, 0xffffff, 0.07, 0.6, reach * 0.3);
  // (Kept low: a strong additive bloom flattens the fireball's bands into one blob.)
  flare(p, x, y, reach * 0.45, 0xff9a40, 0.28, 0.18, reach * 1.1);
  sparks(p, x, y, q(12 + radius * 6), 0xffd890, [300, 700 * (1 + radius * 0.25)], { size: 0.6, life: [0.22, 0.45], drag: 4 });
  // Embers: they float up (we are under water) and glow out.
  for (let i = 0, n = q(14 + radius * 8); i < n; i++) {
    const a = rand(0, TAU);
    const v = rand(120, 380);
    p.emit({
      frame: 'dot', x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: -90, drag: 2.4,
      life: rand(0.6, 1.15), s0: rand(0.22, 0.4), s1: 0.05, color: i % 3 ? 0xffa040 : 0xfff0a0, fade: 'late', add: true,
    });
  }

  // 6. A faint water ring behind the crisp shock ring
  // (that one is a vector ring drawn by fx/index.ts, see shockRing()).
  ring(p, x, y, reach * 0.5, reach * 2.0, 0xe8fbff, 0.55, { delay: 0.07, alpha: 0.35, add: false });
  airBubbles(p, x, y, q(12 + radius * 8), reach * 0.6, [0.3, 0.8], [1, 1.8]);
}

/**
 * The Abyssal Finale's kill: a bright gold starburst ringing the catch. Long
 * streaks and twinkles start a body-length out from the squished fish and
 * race outward (so the pancake stays readable), a gold spiked halo ring
 * spins out behind the bubble, and a few late glints hang in the air.
 */
export function finaleBurst(p: Particles, pos: Vec2, dir: Dir, chain: number, amount = 1): void {
  const k = Math.max(1, Math.min(6, chain));
  const x = pos.x - dir.x * 12;
  const y = pos.y - dir.y * 12;
  const q = (n: number) => Math.max(1, Math.round(n * amount));
  // Spokes: evenly spaced long gold streaks (a starburst silhouette in a still frame).
  const n = q(14 + k * 2);
  const a0 = rand(0, TAU);
  for (let i = 0; i < n; i++) {
    const a = a0 + (TAU * i) / n + rand(-0.08, 0.08);
    const ca = Math.cos(a), sa = Math.sin(a);
    const v = rand(520, 820) * (1 + 0.05 * k);
    const off = 34 + rand(0, 6);
    p.emit({
      frame: 'spark', x: x + ca * off, y: y + sa * off, vx: ca * v, vy: sa * v, drag: 3.2,
      life: rand(0.42, 0.6), s0: rand(1.5, 1.9), s1: 0.4, align: true, stretch: 0.0018,
      color: i % 3 === 0 ? 0xfff6d0 : 0xffc93a, alpha: 1, fade: 'late', add: true,
    });
    // An ink-backed copy every other spoke keeps the burst readable on bright floors.
    if (i % 2 === 0) {
      p.emit({
        frame: 'spark', x: x + ca * (off - 2), y: y + sa * (off - 2), vx: ca * v * 0.97, vy: sa * v * 0.97, drag: 3.2,
        life: rand(0.36, 0.5), s0: 1.7, s1: 0.5, align: true, stretch: 0.0018, color: 0xffa21c, alpha: 0.95, fade: 'late',
      });
    }
  }
  // Gold twinkles flung out between the spokes.
  for (let i = 0, m = q(8 + k); i < m; i++) {
    const a = rand(0, TAU);
    const v = rand(220, 420);
    p.emit({
      frame: 'star', x: x + Math.cos(a) * 40, y: y + Math.sin(a) * 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.5,
      life: rand(0.5, 0.8), s0: rand(0.8, 1.15), s1: 0.2, rot: rand(0, TAU), vr: rand(-6, 6), color: GOLD_HOT, alpha: 1, fade: 'late', add: true,
    });
  }
  // Spiked gold halo: a thick gold ring racing out from just outside the bubble.
  ring(p, x, y, 46, 150 + k * 18, 0xffc23a, 0.42, { thick: true, alpha: 0.85 });
  ring(p, x, y, 40, 110 + k * 12, 0xfff2b0, 0.3, { alpha: 0.9, delay: 0.02 });
  // A warm gold glow pooled behind the bubble (behind the catch, never on it).
  flare(p, pos.x - dir.x * 44, pos.y - dir.y * 44, 34 + k * 4, 0xffb830, 0.32, 0.5, 70 + k * 8);
}

const GOLD_HOT = 0xffe27a;

/**
 * Celebration firework: a short rising trail, then a shell of coloured stars
 * that droops as it fades (normal blend, so the colour holds on bright sand
 * as well as in the abyss), thin additive streaks, a small flash and a late
 * white crackle. fx/index.ts adds the crisp coloured ring.
 */
export function firework(p: Particles, x: number, y: number, color: number, size = 1, amount = 1, rise = 110, climb = 0.32): void {
  if (climb > 0.06) {
    // Trail: embers left along the path (emitted now, each appears when the shell passes).
    const nTrail = Math.max(4, Math.round(10 * amount));
    for (let i = 0; i < nTrail; i++) {
      const k = i / nTrail;
      p.emit({
        frame: 'dot', x: x + rand(-2, 2), y: y + rise * (1 - k), vx: rand(-12, 12), vy: rand(10, 40), drag: 2,
        life: rand(0.3, 0.5), delay: climb * k, s0: rand(0.3, 0.45), s1: 0.05, color: lighten(color, 0.3), fade: 'fade',
      });
    }
    p.emit({ frame: 'star', x, y: y + rise, vy: -rise / climb, life: climb, s0: 0.6, s1: 0.8, color: lighten(color, 0.6), fade: 'end', add: true });
  }
  // Burst.
  const d = climb;
  flare(p, x, y, 18 * size, lighten(color, 0.5), 0.16, 0.7, 46 * size, d);
  const n = Math.max(10, Math.round(24 * amount * size));
  const deep = saturate(color);
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n + rand(-0.06, 0.06);
    const v = rand(230, 270) * size;
    // Outer shell: big coloured stars.
    p.emit({
      frame: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 80, drag: 2.2, life: rand(0.95, 1.25), delay: d,
      s0: rand(1.0, 1.25), s1: 0.25, rot: rand(0, 0.6), vr: rand(-3, 3), color: deep, fade: 'late',
    });
    // Inner shell: smaller dots in a lighter tint.
    if (i % 2 === 0) {
      p.emit({
        frame: 'dot', x, y, vx: Math.cos(a + 0.2) * v * 0.6, vy: Math.sin(a + 0.2) * v * 0.6, ay: 70, drag: 2.2, life: rand(0.8, 1.05), delay: d,
        s0: rand(0.45, 0.6), s1: 0.1, color: lighten(color, 0.45), fade: 'late',
      });
      p.emit({
        frame: 'spark', x, y, vx: Math.cos(a) * v * 1.3, vy: Math.sin(a) * v * 1.3, ay: 60, drag: 3, life: rand(0.3, 0.45), delay: d,
        s0: 0.55, s1: 0.1, align: true, stretch: 0.0024, color: lighten(color, 0.4), fade: 'fade', add: true,
      });
    }
  }
  // Glitter: slow coloured flecks that drift down after the shell.
  for (let i = 0, m = Math.round(8 * amount * size); i < m; i++) {
    const a = rand(0, TAU);
    const v = rand(40, 160) * size;
    p.emit({
      frame: 'square', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, ay: 90, drag: 2.5, life: rand(1.0, 1.5), delay: d + rand(0, 0.1),
      s0: rand(0.8, 1.2), s1: 0.5, rot: rand(0, TAU), vr: rand(-10, 10), color: i % 2 ? deep : lighten(color, 0.5), fade: 'late',
    });
  }
  // Crackle: tiny white glints popping where the shell has spread to.
  for (let i = 0, m = Math.round(10 * amount); i < m; i++) {
    const a = rand(0, TAU);
    const r = rand(60, 130) * size;
    p.emit({
      frame: 'star', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r + 24, life: rand(0.18, 0.3), delay: d + rand(0.45, 0.85),
      s0: rand(0.4, 0.65), s1: 0.05, rot: rand(0, 1), color: 0xffffff, fade: 'flash', add: true,
    });
  }
}

/**
 * The blow that clears the round: a star burst and long light streaks fanning
 * out from the last kill, with a hollow core (a ring of light, not a blob) so
 * the kill itself stays visible. `big` is the Abyssal Finale. Emitted into the
 * real-time celebration pool, so it plays at full speed over the slow motion.
 */
export function finalBlow(p: Particles, x: number, y: number, color: number, big: boolean, amount = 1): void {
  const q = (n: number) => Math.max(2, Math.round(n * amount));
  const s = big ? 1.35 : 1;
  // Long streaks first (they reach furthest), then stars.
  const nStreak = q(big ? 34 : 22);
  for (let i = 0; i < nStreak; i++) {
    const a = (TAU * i) / nStreak + rand(-0.08, 0.08);
    const v = rand(700, 1250) * s;
    p.emit({
      frame: 'spark', x: x + Math.cos(a) * 26, y: y + Math.sin(a) * 26, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.2,
      life: rand(0.35, 0.6), s0: rand(0.8, 1.15), s1: 0.15, align: true, stretch: 0.0026, color: i % 3 ? color : 0xffffff, fade: 'fade', add: true,
    });
  }
  const nStar = q(big ? 30 : 18);
  for (let i = 0; i < nStar; i++) {
    const a = rand(0, TAU);
    const v = rand(220, 520) * s;
    p.emit({
      frame: 'star', x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 60, drag: 2.6,
      life: rand(0.7, 1.2), s0: rand(0.8, 1.3) * s, s1: 0.1, rot: rand(0, 0.6), vr: rand(-3, 3), color: i % 2 ? color : lighten(color, 0.55), fade: 'late', add: true,
    });
  }
  for (let i = 0, n = q(big ? 26 : 14); i < n; i++) {
    const a = rand(0, TAU);
    const v = rand(120, 360) * s;
    p.emit({
      frame: 'square', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, ay: 120, drag: 2.2, life: rand(1.0, 1.6),
      s0: rand(0.9, 1.3), s1: 0.5, rot: rand(0, TAU), vr: rand(-10, 10), color: i % 2 ? color : 0xffffff, fade: 'late',
    });
  }
  // Light: a hollow halo (ring) plus a short, small core.
  ring(p, x, y, 40, 190 * s, color, 0.5, { thick: true, alpha: 0.45 });
  ring(p, x, y, 40, 260 * s, 0xffffff, 0.7, { delay: 0.05, alpha: 0.6 });
  flare(p, x, y, 16 * s, 0xffffff, 0.08, 0.55, 36 * s);
  flare(p, x, y, 110 * s, color, 0.7, 0.14, 260 * s);
}

/** Push a colour towards full saturation (same hue), for shapes that must hold colour on bright floors. */
function saturate(hex: number): number {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  if (mx - mn < 8) return hex;
  const k = (v: number) => Math.round(((v - mn) / (mx - mn)) * mx);
  return (k(r) << 16) | (k(g) << 8) | k(b);
}

export function lighten(hex: number, k: number): number {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return (Math.round(r + (255 - r) * k) << 16) | (Math.round(g + (255 - g) * k) << 8) | Math.round(b + (255 - b) * k);
}

export function sparkle(p: Particles, x: number, y: number, color: number, n = 8, spread = 26): void {
  stars(p, x, y, n, color, spread, { speed: 90, size: 0.55, delay: 0.15 });
}

export function confetti(p: Particles, x: number, y: number, n = 30): void {
  const cols = [0xff5d73, 0xffa142, 0xffe04f, 0x5ee07a, 0x54b6ff, 0xc77dff];
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI, 0);
    const v = rand(150, 420);
    p.emit({
      frame: 'square', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 260, drag: 1.8,
      life: rand(0.9, 1.6), s0: rand(0.8, 1.3), s1: 0.6, rot: rand(0, TAU), vr: rand(-12, 12),
      color: cols[i % cols.length], fade: 'late',
    });
  }
}

/** Egg shell breaking open. */
export function hatch(p: Particles, pos: Vec2, color: number): void {
  pop(p, pos.x, pos.y, 0xfff5dc);
  chunks(p, pos.x, pos.y, 10, [0xfaf1d6, 0xf0e2b8], [90, 230], { frame: 'shell', life: [0.45, 0.7], size: [0.7, 1.1] });
  stars(p, pos.x, pos.y, 6, color, 20, { speed: 110 });
  flare(p, pos.x, pos.y, 26, color, 0.2, 0.8);
}

export function fuseSpark(p: Particles, x: number, y: number, hot = 0xffd27a): void {
  const a = rand(-Math.PI * 1.1, 0.1);
  const v = rand(90, 240);
  p.emit({
    frame: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 220, drag: 3.5, life: rand(0.16, 0.32),
    s0: rand(0.34, 0.5), s1: 0.05, align: true, stretch: 0.003, color: hot, add: true,
  });
}

/** Soft water poof (relocations, whiffs). */
export function poof(p: Particles, x: number, y: number, color = WATER_LIGHT, n = 8): void {
  smoke(p, x, y, n, color, { spread: 10, speed: [30, 90], size: [0.3, 0.55], grow: 1.8, life: [0.35, 0.6], alpha: 0.35, rise: 10 });
  ring(p, x, y, 10, 34, color, 0.3, { alpha: 0.5 });
  airBubbles(p, x, y, 3, 10);
}
