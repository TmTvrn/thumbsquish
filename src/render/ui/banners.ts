/**
 * src/render/ui/banners.ts — screen banners and every sim 'callout':
 * ROUND n + name intro (a distinct FINAL ROUND treatment for the finale),
 * READY? / GO!, HURRY UP!, ROUND CLEAR! with its celebration and the bonus
 * tally panel, and the ABYSS CONQUERED! climax when the finale is cleared.
 * Action callouts ("DOUBLE!", "KA-BOOM!" …) go through the one-at-a-time
 * channel in callouts.ts; "xN MULTIPLIER" is the hud's badge in the
 * multiplier well.
 *
 * Round clear (Peggle-style cascade): the band stamps in over a mint burst,
 * the tally panel pops, then its lines land one after another: BONUS LEFT,
 * MULTIPLIER, BANKED. Every number is the live transfer and agrees with the
 * HUD in every frame (BONUS LEFT = the HUD's bonus as it drains, BANKED =
 * (start bonus - bonus left) x multiplier = what the HUD score has gained);
 * the total stamps with a celebration that scales with the cash-out. The band and the panel are placed off Clawd and off any pickup
 * (air bubble) still on the board.
 *
 * Finale clear: no ordinary ROUND CLEAR band and no rays. The board keeps
 * its colour (only a light veil, Clawd spotlit) under one lockup: FINALE
 * CLEARED plaque, a title-sized gold headline that slams in within ~0.15 s,
 * the sim's sub line; the tally panel is on its way in by ~0.1 s.
 *
 * Layers (back to front): stage dim · rays (masked to the arena) · confetti
 * (masked to the arena) · star sparks · banners · tally panel · callouts.
 * Particles never cross a headline: they live behind the text they celebrate.
 *
 * Owner: ui agent. Lives in `layers.hud` (screen space, above post).
 */

import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { AppView } from '../../app/types';
import { BIOME_NAMES, FIELD_X, FIELD_Y, ROUND_COUNT } from '../../sim/constants';
import type { CalloutTone } from '../../sim/events';
import { lerpPos } from '../../sim/grid';
import type { BiomeId, GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { type Rect, createCallouts } from './callouts';
import { CLEAR_BAND, FINALE_BAND, FINALE_TALLY_H, FINALE_TALLY_W, TALLY_H, TALLY_W, pickClearLayout } from './clearlayout';
import { glass, mixHex, pill, softBandTexture, softDiscTexture, spotHoleTexture } from './draw';
import { Sparks } from './sparks';
import {
  ARENA,
  Spring,
  type TextKit,
  UI,
  clamp01,
  damp,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  fmt,
  mix,
  setText,
  textStyle,
  vgrad,
} from './theme';

type Kind = 'ribbon' | 'go' | 'round' | 'finale';

interface Glyph {
  t: Text;
  x: number;
  y: number;
}

interface Banner {
  kind: Kind;
  root: Container;
  glyphs: Glyph[];
  glyphRoot: Container;
  sub: Container | null;
  ribbon: Container | null;
  extra: Container | null;
  /** Slow sunburst behind the headline (round clear, finale); lives in the masked rays layer. */
  rays: Container | null;
  /** The part of `rays` that spins (defaults to `rays` itself). */
  spin: Container | null;
  /** Finale climax pieces. */
  flare: Sprite | null;
  shock: Graphics | null;
  sweep: Sprite | null;
  flourish: Graphics | null;
  chip: Container | null;
  /** Headline base scale (long words shrink to fit the arena). */
  fit: number;
  /** Half width of the headline as drawn (for the light sweep). */
  half: number;
  t: number;
  dur: number;
  /** Seconds the exit takes. */
  out: number;
  color: number;
  tone: CalloutTone | 'flow';
  shake: number;
  rainbow: boolean;
  /** Sticky banners stay until released (round clear). */
  sticky: boolean;
  /** Mid-play banners ghost while Clawd swims behind them. */
  dodge: boolean;
  /** Current ghosting of the band / the words (1 = solid). */
  ghost: number;
  textGhost: number;
  text: string;
  /** The screen band it covers (y0..y1; x defaults to the arena). */
  band: Band | null;
  /** Row the banner glides to (dodging banners only). */
  ty?: number;
}

/** Screen area a centre banner claims (x defaults to the full arena width). */
interface Band {
  y0: number;
  y1: number;
  x0?: number;
  x1?: number;
}

/** Centre banners sit on the upper third of the arena so Clawd's start cell stays visible. */
const LINE_Y = ARENA.y + 214;

const BIOME_TINT: Record<BiomeId, number> = {
  shallows: 0x8ff0ff,
  reef: 0xff9ec0,
  wreck: 0xd8b68a,
  abyss: 0xa59bff,
};

const CONFETTI = [0xff5d73, 0xffa142, 0xffe04f, 0x5ee07a, 0x54b6ff, 0xd59bff, 0xffffff];
/** The finale rains gold-heavy paper. */
const CONFETTI_GOLD = [0xffd166, 0xffe9a0, 0xffffff, 0xffa142, 0xffd166, 0xff6fcf, 0xa59bff, 0xffe04f];
const FINALE = 0xff6fcf;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const isFinale = (round: number) => (((round - 1) % ROUND_COUNT) + ROUND_COUNT) % ROUND_COUNT === ROUND_COUNT - 1;
const toRect = (b: Band): Rect => ({ x0: b.x0 ?? ARENA.x, x1: b.x1 ?? ARENA.x + ARENA.w, y0: b.y0, y1: b.y1 });

// ---------------------------------------------------------------- round-clear geometry

/** Tally panel size and line rows (panel-local y). */
/**
 * Live panel geometry: the ordinary card, or the wide, low gold FINALE panel
 * (facts column on the left, the sum's rows in x0..x0+rw on the right; set
 * by shapePanel when the tally opens).
 */
const P = { w: TALLY_W, h: TALLY_H, row1: -62, row2: -8, rule: 26, row3: 62, lbl: -TALLY_W / 2 + 30, val: TALLY_W / 2 - 30, x0: -TALLY_W / 2, rw: TALLY_W, rh: 48 };

/** Band/tally extents and the layout pick live in clearlayout.ts (shared with fx). */

/** Cascade beats (seconds after the tally opens; the finale adds FIN_DELAY). */
const PANEL_IN = 0.42;
const R1_IN = 0.5;
const R2_IN = 1.1;
const R3_IN = 1.32;
/**
 * The finale's cascade runs FIN_RATE times faster and starts at once: the
 * panel is on its way in by ~0.01 s and all three lines have landed by
 * ~0.35 s, inside the slow-mo.
 */
const FIN_DELAY = 0.02 - PANEL_IN;
const FIN_RATE = 2.8;

export interface Banners {
  update(dt: number, s: Readonly<GameState>, app: AppView): void;
  reset(): void;
}

export function createBanners(ctx: RenderContext, kit: TextKit): Banners {
  const root = new Container({ label: 'ui.banners' });
  ctx.layers.hud.addChild(root);
  // The finale dims the board so the lockup reads over any biome, with a
  // soft spotlight hole that keeps Clawd at full colour. Four plain rects
  // ring a soft hole sprite; all of it clipped to the arena.
  const stageDim = new Container({ label: 'ui.stageDim' });
  const dimParts = [0, 1, 2, 3].map(() => new Sprite(Texture.WHITE));
  const dimHole = new Sprite(spotHoleTexture());
  for (const p of [...dimParts, dimHole]) {
    p.tint = UI.inkDeep;
    stageDim.addChild(p);
  }
  const dimMask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  stageDim.mask = dimMask;
  stageDim.alpha = 0;
  stageDim.visible = false;
  /** Lay the dim around a spotlight of diameter d at (hx, hy) in stage px (d = 0: no hole). */
  function layoutDim(hx: number, hy: number, d: number): void {
    const x0 = ARENA.x - 2;
    const y0 = ARENA.y - 2;
    const x1 = ARENA.x + ARENA.w + 2;
    const y1 = ARENA.y + ARENA.h + 2;
    if (d <= 0) {
      hx = x0 - 1000;
      hy = y0 - 1000;
    }
    const r = d / 2;
    const set = (sp: Sprite, ax: number, ay: number, bx: number, by: number) => {
      sp.position.set(ax, ay);
      sp.width = Math.max(0, bx - ax);
      sp.height = Math.max(0, by - ay);
      sp.visible = sp.width > 0 && sp.height > 0;
    };
    const ht = Math.min(y1, Math.max(y0, hy - r));
    const hb = Math.max(y0, Math.min(y1, hy + r));
    set(dimParts[0], x0, y0, x1, ht);
    set(dimParts[1], x0, hb, x1, y1);
    set(dimParts[2], x0, ht, Math.min(x1, Math.max(x0, hx - r)), hb);
    set(dimParts[3], Math.max(x0, Math.min(x1, hx + r)), ht, x1, hb);
    dimHole.visible = d > 0 && hb > ht;
    dimHole.position.set(hx - r, hy - r);
    dimHole.width = dimHole.height = Math.max(1, d);
  }
  layoutDim(0, 0, 0);
  // Sunbursts stay inside the arena (never over the side panels).
  const raysLayer = new Container({ label: 'ui.rays' });
  const raysMask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  raysLayer.mask = raysMask;
  const back = new Container();
  // Banners never spill onto the arena frame or the side panels.
  const backMask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  back.mask = backMask;
  // Confetti stays inside the arena (never over the side panels' readouts).
  const confetti = new Sparks(620);
  const confettiMask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  confetti.root.mask = confettiMask;
  const sparks = new Sparks();
  /** Every banner particle layer is clipped to the arena (side panels stay clean). */
  const arenaMask = () => new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  const sparksMask = arenaMask();
  sparks.root.mask = sparksMask;
  const bands = (): Rect[] => liveBands().map(toRect);
  const callouts = createCallouts(ctx, kit, { bands, sparks });
  root.addChild(dimMask, stageDim, raysMask, raysLayer, confettiMask, confetti.root, sparksMask, sparks.root, backMask, back);

  const live: Banner[] = [];
  const recent = new Map<string, number>();
  const playerAt = { x: 0, y: 0 };
  const airAt = { x: 0, y: 0 };
  let time = 0;
  let pendingHurry = false;
  let readyShown = false;
  let introRound = -1;
  let fade = 1;
  let dimTarget = 0;
  /** Rounds actually cleared since the game began (reset on a new game / sourceReset). */
  let clearedCount = 0;
  let lastClearRound = -1;
  const low = () => ctx.getApp().quality === 'low';

  // ------------------------------------------------------------ builders

  function glyphRow(text: string, size: number, color: number, parent: Container, opts: { top?: number; bottom?: number; spacing?: number } = {}): { glyphs: Glyph[]; width: number } {
    const top = opts.top ?? mixHex(color, 0xffffff, 0.65);
    const bottom = opts.bottom ?? mixHex(color, 0x000000, 0.18);
    // vgrad() memoises: banners come and go all game long on a few colour sets.
    const fill = vgrad([
      [0, top],
      [0.55, color],
      [1, bottom],
    ]);
    const style = textStyle({
      size,
      fill,
      strokeW: Math.max(4, Math.round(size * 0.14)),
    });
    const glyphs: Glyph[] = [];
    let x = 0;
    const spacing = opts.spacing ?? size * 0.02;
    const widths: number[] = [];
    for (const ch of text) {
      if (ch === ' ') {
        widths.push(size * 0.28);
        glyphs.push({ t: null as unknown as Text, x: 0, y: 0 });
        continue;
      }
      const t = new Text({ text: ch, style, resolution: kit.res });
      t.anchor.set(0.5, 0.55);
      widths.push(Math.max(size * 0.2, t.width - size * 0.13) + spacing);
      glyphs.push({ t, x: 0, y: 0 });
    }
    const total = widths.reduce((a, b) => a + b, 0);
    x = -total / 2;
    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      g.x = x + widths[i] / 2;
      x += widths[i];
      if (g.t) parent.addChild(g.t);
    }
    return { glyphs: glyphs.filter((g) => g.t), width: total };
  }

  function ribbonGraphics(color: number, h: number, w = ARENA.w - 40, alpha = 0.72, gems = true): Container {
    const c = new Container();
    const band = new Sprite(softBandTexture());
    band.anchor.set(0.5);
    band.width = w;
    band.height = h;
    band.tint = UI.inkDeep;
    band.alpha = alpha;
    const g = new Graphics();
    const lw = w - 120;
    for (const sy of [-1, 1]) {
      const y = sy * (h / 2 - h * 0.17);
      const line = new Sprite(softBandTexture());
      line.anchor.set(0.5);
      line.width = lw;
      line.height = 7;
      line.tint = color;
      line.y = y;
      c.addChild(line);
      g.poly([0, y - 6, 6, y, 0, y + 6, -6, y]).fill({ color, alpha: 0.95 });
      g.poly([0, y - 6, 6, y, 0, y + 6, -6, y]).stroke({ width: 1.5, color: UI.ink, alpha: 0.6 });
    }
    c.addChildAt(band, 0);
    if (gems) c.addChild(g);
    else g.destroy();
    return c;
  }

  /** A sunburst (n rays) in `color`, drawn once; the banner spins and fades it. */
  function rays(color: number, n: number, r: number, alpha: number, width = 0.07): Graphics {
    const g = new Graphics();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.poly([0, 0, Math.cos(a - width) * r, Math.sin(a - width) * r, Math.cos(a + width) * r, Math.sin(a + width) * r]).fill({ color, alpha });
    }
    return g;
  }

  /** A sunburst whose rays fade out toward radius r (stepped segments, no mask). */
  function fadeRays(color: number, n: number, r: number, alpha: number, width = 0.07): Graphics {
    const g = new Graphics();
    const STEPS = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      for (let k = 0; k < STEPS; k++) {
        const r0 = (k / STEPS) * r;
        const r1 = ((k + 1) / STEPS) * r;
        const al = alpha * (1 - k / STEPS);
        g.poly([Math.cos(a - width) * r0, Math.sin(a - width) * r0, Math.cos(a - width) * r1, Math.sin(a - width) * r1, Math.cos(a + width) * r1, Math.sin(a + width) * r1, Math.cos(a + width) * r0, Math.sin(a + width) * r0]).fill({ color, alpha: al });
      }
    }
    return g;
  }

  /** A five-point star (plaques, flourishes). */
  function star(g: Graphics, x: number, y: number, r: number, fill: number, ink = UI.ink): void {
    const pts: number[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.42 : r;
      pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.poly(pts).fill({ color: fill }).stroke({ width: 2, color: ink, join: 'round' });
  }

  function make(
    kind: Kind,
    text: string,
    opts: Omit<Partial<Banner>, 'sub'> & { size: number; color: number; sub?: string; y?: number; x?: number; top?: number; bottom?: number; line?: number; maxW?: number; strip?: number },
  ): Banner {
    const r = new Container();
    r.position.set(opts.x ?? ARENA.cx, opts.y ?? LINE_Y);
    const glyphRoot = new Container();
    let ribbon: Container | null = null;
    if (opts.strip) {
      // A slim edge strip: headline and sub line side by side.
      ribbon = ribbonGraphics(opts.line ?? opts.color, opts.strip, ARENA.w - 20, 0.6, false);
      r.addChild(ribbon);
    } else if (kind === 'ribbon' || kind === 'round') {
      ribbon = ribbonGraphics(opts.line ?? opts.color, kind === 'round' ? 230 : opts.size * 2.3 + (opts.sub ? 34 : 0));
      ribbon.y = kind === 'round' ? 22 : opts.sub ? 16 : 0;
      r.addChild(ribbon);
    } else if (kind === 'finale') {
      ribbon = ribbonGraphics(opts.line ?? opts.color, 304, ARENA.w - 10, 0.56);
      ribbon.y = 0;
      r.addChild(ribbon);
    }
    r.addChild(glyphRoot);
    const row = glyphRow(text, opts.size, opts.color, glyphRoot, { top: opts.top, bottom: opts.bottom });
    const fit = opts.maxW && row.width > opts.maxW ? opts.maxW / row.width : 1;
    let sub: Container | null = null;
    if (opts.sub) {
      sub = new Container();
      const st = kit.make(opts.sub, { size: 20, weight: '600', strokeW: 5 });
      sub.addChild(st);
      sub.y = opts.size * 0.62 + 10;
      r.addChild(sub);
      if (opts.strip) {
        // Inline: the headline shifts left, the sub line sits to its right.
        const gap = 26;
        const total = row.width * (opts.maxW && row.width > opts.maxW ? opts.maxW / row.width : 1) + gap + st.width;
        glyphRoot.x = -total / 2 + row.width / 2;
        sub.x = -total / 2 + row.width + gap + st.width / 2;
        sub.y = 2;
      }
    }
    // A centre banner waits for the one it replaces to finish leaving, so two
    // headlines never cross-fade on top of each other (the finale never waits).
    let wait = 0;
    if (kind !== 'go' && kind !== 'finale') {
      for (const o of live) wait = Math.max(wait, o.dur - o.t);
      wait = Math.min(0.24, wait * 0.8);
    }
    const b: Banner = {
      kind,
      root: r,
      glyphs: row.glyphs,
      glyphRoot,
      sub,
      ribbon,
      extra: null,
      rays: null,
      spin: null,
      flare: null,
      shock: null,
      sweep: null,
      flourish: null,
      chip: null,
      fit,
      half: (row.width * fit) / 2,
      t: -wait,
      dur: opts.dur ?? 1.6,
      out: opts.out ?? 0.25,
      color: opts.color,
      tone: opts.tone ?? 'info',
      shake: opts.shake ?? 0,
      rainbow: opts.rainbow ?? false,
      sticky: opts.sticky ?? false,
      dodge: opts.dodge ?? false,
      ghost: 1,
      textGhost: 1,
      text,
      band: opts.band ?? null,
    };
    glyphRoot.scale.set(fit);
    back.addChild(r);
    live.push(b);
    return b;
  }

  /** Put a sunburst into the arena-masked rays layer, centred on the banner. */
  function addRays(b: Banner, sun: Container, dy = 6): void {
    sun.position.set(b.root.x, b.root.y + dy);
    sun.scale.set(0);
    raysLayer.addChild(sun);
    b.rays = sun;
  }

  function destroyBanner(b: Banner): void {
    b.rays?.destroy({ children: true });
    b.root.destroy({ children: true });
  }

  /** Send a banner out now (quick exit), unless it is already leaving. */
  function retire(b: Banner, out = 0.2): void {
    b.sticky = false;
    if (b.t < 0) {
      b.dur = b.t; // never shown: drop it
      return;
    }
    if (b.t >= b.dur - b.out) return;
    b.out = Math.min(b.out, out);
    b.dur = b.t + b.out;
  }

  /** Screen band covered by a centre ribbon of `size` (with or without a sub line) at y. */
  function ribbonBand(y: number, size: number, sub: boolean): Band {
    const h = size * 2.3 + (sub ? 34 : 0);
    const cy = y + (sub ? 16 : 0);
    return { y0: cy - h / 2, y1: cy + h / 2 };
  }

  /** Centre banners are exclusive: a new one sends the previous ones out; callouts in its band move. */
  function retireCentre(band: Band): void {
    for (const b of live) retire(b);
    callouts.avoid(toRect(band));
  }

  function liveBands(): Band[] {
    const out: Band[] = [];
    for (const b of live) if (b.band && b.t < b.dur - b.out) out.push(b.band);
    if (tallyOn && tallyOutT < 0) out.push({ y0: tally.y - (P.h / 2 + 26), y1: tally.y + P.h / 2 + 2, x0: tally.x - P.w / 2 - 14, x1: tally.x + P.w / 2 + 14 });
    return out;
  }

  function seen(text: string): boolean {
    const k = norm(text);
    const at = recent.get(k);
    recent.set(k, time);
    return at !== undefined && time - at < 1.2;
  }

  function biomeChip(text: string, tint: number, y: number): Container {
    const chip = new Container();
    const label = kit.label(text, 13, mixHex(tint, 0xffffff, 0.4));
    const w = label.width + 64;
    const g = new Graphics();
    g.roundRect(-w / 2, -13, w, 26, 13).fill({ color: UI.inkDeep, alpha: 0.72 }).stroke({ width: 1.5, color: tint, alpha: 0.8 });
    g.circle(-w / 2 + 16, 0, 3.5).fill({ color: tint });
    g.circle(w / 2 - 16, 0, 3.5).fill({ color: tint });
    chip.addChild(g, label);
    chip.y = y;
    return chip;
  }

  function showRound(round: number, name: string, biome: BiomeId): void {
    const y = LINE_Y - 56;
    const band = { y0: y + 22 - 115, y1: y + 22 + 115 };
    retireCentre(band);
    seen(`ROUND ${round}`);
    const tint = BIOME_TINT[biome] ?? 0x8ff0ff;
    if (isFinale(round)) {
      showFinale(round, name, biome, y, band);
      return;
    }
    const b = make('round', `ROUND ${round}`, { size: 84, color: 0x9fe8ff, dur: 1.55, out: 0.28, tone: 'flow', y, band });
    const extra = new Container();
    const nm = glyphRow(name.toUpperCase(), 36, UI.gold, extra, { top: 0xfff3c4, bottom: 0xf0a030 }).glyphs;
    for (const g of nm) b.glyphs.push({ t: g.t, x: g.x, y: 62 });
    for (const g of nm) {
      g.t.removeFromParent();
      b.glyphRoot.addChild(g.t);
    }
    const chip = biomeChip(BIOME_NAMES[biome].toUpperCase(), tint, 112);
    b.root.addChild(chip);
    b.extra = chip;
  }

  /** The finale gets its own intro: hotter colour, bigger type, a sunburst, a sub-line. */
  function showFinale(round: number, name: string, _biome: BiomeId, y: number, band: Band): void {
    const b = make('round', 'FINAL ROUND', { size: 94, color: FINALE, top: 0xffffff, bottom: 0xe2479f, line: UI.gold, dur: 1.75, out: 0.28, tone: 'flow', y, band });
    const sun = rays(FINALE, 18, 460, 0.11, 0.06);
    const sun2 = rays(UI.gold, 18, 380, 0.08, 0.035);
    sun2.rotation = Math.PI / 18;
    const sunRoot = new Container();
    sunRoot.addChild(sun, sun2);
    addRays(b, sunRoot, 10);
    const extra = new Container();
    const nm = glyphRow(name.toUpperCase(), 40, UI.gold, extra, { top: 0xfff6d6, bottom: 0xf09a2a }).glyphs;
    for (const g of nm) b.glyphs.push({ t: g.t, x: g.x, y: 68 });
    for (const g of nm) {
      g.t.removeFromParent();
      b.glyphRoot.addChild(g.t);
    }
    const chip = biomeChip(`ROUND ${round} · THE DEEPEST DIVE`, 0xc9a6ff, 120);
    b.root.addChild(chip);
    b.extra = chip;
    const n = low() ? 16 : 36;
    sparks.emit(ARENA.cx, y, { count: n, color: [FINALE, UI.gold, 0xffffff, 0xc9a6ff], shape: 'star', speed: [200, 520], life: [0.6, 1.1], size: [0.6, 1.3], drag: 2.4 });
  }

  function showReady(): void {
    const band = ribbonBand(LINE_Y, 72, false);
    retireCentre(band);
    const fin = isFinale(ctx.getState().round);
    make('ribbon', 'READY?', { size: 72, color: fin ? FINALE : 0x9fe8ff, top: fin ? 0xffffff : undefined, dur: 0.95, out: 0.15, tone: 'flow', band });
  }

  function showGo(): void {
    // GO! slams in on the same frame: whatever headline is up (READY?) vanishes
    // instead of ghosting behind the new glyphs; only its ribbon band fades.
    for (const b of live) {
      b.glyphRoot.visible = false;
      if (b.sub) b.sub.visible = false;
      if (b.extra) b.extra.visible = false;
      retire(b, 0.08);
    }
    // GO! claims only its glyphs (the rays are decoration).
    const band = { y0: LINE_Y - 86, y1: LINE_Y + 86, x0: ARENA.cx - 190, x1: ARENA.cx + 190 };
    retireCentre(band);
    const b = make('go', 'GO!', { size: 140, color: UI.gold, dur: 0.85, out: 0.3, tone: 'flow', band });
    const r = rays(0xfff1b8, 14, 420, 0.16);
    b.root.addChildAt(r, 0);
    b.extra = r;
    sparks.emit(ARENA.cx, LINE_Y, { count: 26, color: [UI.gold, 0xffffff, 0xffa142], shape: 'star', speed: [220, 520], life: [0.4, 0.8], size: [0.6, 1.3], drag: 3 });
  }

  const HURRY_SUB = 'the fish go berserk!';

  /**
   * HURRY is a slim strip on the arena's top or bottom edge (the outer cell
   * rows), whichever has Clawd out of it and the fewest fish, so the berserk
   * fish all stay in view. Clawd's box is under 90 px tall and the arena is
   * 660, so both strips can never cover him at once.
   */
  const HURRY_H = 58;
  const HURRY_SIZE = 44;
  const HURRY_ROWS = [ARENA.y + 30, ARENA.y + ARENA.h - 30];
  const hurryBand = (y: number): Band => ({ y0: y - HURRY_H / 2, y1: y + HURRY_H / 2 });

  /** How badly a strip at row y covers the action: Clawd counts far more than a fish. */
  function hurryCost(y: number): number {
    const b = hurryBand(y);
    let c = playerBandHit(b) > 0 ? 1000 : 0;
    const st = ctx.getState();
    for (const e of st.enemies) {
      if (e.state === 'dead') continue;
      lerpPos(e, ctx.time.alpha, airAt);
      const ey = FIELD_Y + airAt.y;
      if (ey + 32 > b.y0 && ey - 32 < b.y1) c += 10;
    }
    return c;
  }
  function bestHurryRow(): number {
    const a = hurryCost(HURRY_ROWS[0]);
    const b = hurryCost(HURRY_ROWS[1]);
    return b < a ? HURRY_ROWS[1] : HURRY_ROWS[0];
  }
  /** Is any live fish (or Clawd) inside this band, and under the words? */
  function bandOccupied(band: Band, x: number, half: number): { inBand: boolean; underText: boolean } {
    let inBand = false;
    let underText = false;
    const st = ctx.getState();
    const test = (px: number, py: number) => {
      if (py + 34 > band.y0 && py - 34 < band.y1) {
        inBand = true;
        if (Math.abs(px - x) < half + 30) underText = true;
      }
    };
    if (st.player.state !== 'dead') {
      lerpPos(st.player, ctx.time.alpha, playerAt);
      test(FIELD_X + playerAt.x, FIELD_Y + playerAt.y);
    }
    for (const e of st.enemies) {
      if (e.state === 'dead') continue;
      lerpPos(e, ctx.time.alpha, airAt);
      test(FIELD_X + airAt.x, FIELD_Y + airAt.y);
    }
    return { inBand, underText };
  }

  function showHurry(sub: string): void {
    const y = bestHurryRow();
    const band = hurryBand(y);
    retireCentre(band);
    make('ribbon', 'HURRY UP!', { size: HURRY_SIZE, color: UI.danger, top: 0xffe2dc, sub, dur: 1.9, out: 0.22, tone: 'danger', shake: 0.6, band, y, dodge: true, strip: HURRY_H });
  }

  /** Clawd's drawn box (stage px, interpolated) overlap with a ribbon band, in px of height. */
  function playerBandHit(b: Band): number {
    const s = ctx.getState();
    if (s.player.state === 'dead') return 0;
    lerpPos(s.player, ctx.time.alpha, playerAt);
    const py = FIELD_Y + playerAt.y;
    // Whole band, soft edges included, plus a little air around him.
    return Math.max(0, Math.min(b.y1, py + 46) - Math.max(b.y0, py - 54));
  }

  // ------------------------------------------------------------ round clear

  /**
   * Pick the round-clear layout (band row, tally row, tally x shift) that keeps
   * Clawd and every pickup (air bubble) in view. Air bubbles do not move
   * during the clear, so one look at the board is enough.
   */
  function clearLayout(finale: boolean): { band: number; tally: number; tx: number } {
    const s = ctx.getState();
    let player: { x: number; y: number } | null = null;
    if (s.player.state !== 'dead') player = { ...lerpPos(s.player, ctx.time.alpha, playerAt) };
    const airs = s.airs.map((a) => ({ ...lerpPos(a, ctx.time.alpha, airAt) }));
    const L = pickClearLayout(finale, player, airs);
    return { band: FIELD_Y + L.bandY, tally: FIELD_Y + L.tallyY, tx: L.tallyX };
  }

  let clearT = -1;
  let clearBandY = 0;
  /** Stage y of the clear band's two rules (twinkles ride them). */
  let ruleY0 = 0;
  let ruleY1 = 0;
  let showerT = 0;
  let showerRate = 0;
  let showerUntil = 0;
  let showerColors = CONFETTI;
  let twinkleT = 0;
  /** The live finale climax banner (null outside a finale clear). */
  let finaleBanner: Banner | null = null;
  let finaleT = -1;

  /** Paper cannons from both arena sides at height y, aimed up and inward. */
  function cannons(y: number, k: number, colors = CONFETTI): void {
    const n = Math.round((low() ? 14 : 38) * k);
    const m = Math.round((low() ? 3 : 9) * k);
    for (const sgn of [1, -1]) {
      const x = sgn > 0 ? ARENA.x + 14 : ARENA.x + ARENA.w - 14;
      const angle = sgn > 0 ? -1.0 : -Math.PI + 1.0;
      confetti.emit(x, y, { count: n, color: colors, shape: 'confetti', speed: [480, 880], angle, spread: 0.7, life: [1.6, 2.6], size: [0.8, 1.35], gravity: 820, drag: 1.5 });
      confetti.emit(x, y, { count: m, color: colors, shape: 'streamer', speed: [420, 760], angle, spread: 0.5, life: [1.8, 2.6], size: [0.9, 1.3], gravity: 700, drag: 1.4 });
    }
  }

  /** Confetti drizzle from the arena top for `secs` at `rate` pieces per second. */
  function shower(rate: number, secs: number, colors = CONFETTI): void {
    showerRate = Math.max(showerRate, low() ? rate * 0.4 : rate);
    showerUntil = Math.max(showerUntil, time + secs);
    showerColors = colors;
  }

  function showClear(round: number, L: { band: number }): CalloutReqLike | null {
    const y = L.band;
    const band = { y0: y - CLEAR_BAND.up, y1: y + CLEAR_BAND.down };
    retireCentre(band);
    // The tally panel takes the stage: the action callout bows out (it rides
    // on the panel as a badge, so the squish that ended the round keeps its moment).
    const fresh = callouts.retireAll();
    const b = make('ribbon', 'ROUND CLEAR!', { size: 74, color: 0x7dffc6, top: 0xf2fff9, sub: `Round ${round} complete`, dur: 99, out: 0.3, tone: 'good', sticky: true, y, band });
    // A burst behind the band: mint and white rays that fade out radially
    // (drawn in stepped segments), over a glow that flashes as the words stamp.
    const burst = new Container();
    const glow = new Sprite(softDiscTexture());
    glow.anchor.set(0.5);
    glow.tint = 0xbfffe6;
    glow.width = 760;
    glow.height = 330;
    glow.alpha = 0.55;
    const spin = new Container();
    const w2 = fadeRays(0xffffff, 18, 400, 0.4, 0.028);
    w2.rotation = Math.PI / 18;
    spin.addChild(fadeRays(0x7dffc6, 18, 400, 0.5, 0.06), w2);
    burst.addChild(glow, spin);
    addRays(b, burst, 16);
    b.spin = spin;
    b.flare = glow;
    clearBandY = y;
    const h = 74 * 2.3 + 34;
    ruleY0 = y + 16 - (h / 2 - h * 0.17);
    ruleY1 = y + 16 + (h / 2 - h * 0.17);
    clearT = 0;
    // Celebration: stars behind the headline, paper cannons from both sides,
    // then a confetti drizzle while the tally runs.
    sparks.emit(ARENA.cx, y, { count: low() ? 14 : 34, color: [0x7dffc6, 0xffffff, UI.gold], shape: 'star', speed: [220, 520], life: [0.5, 1.0], size: [0.6, 1.3], drag: 2.4 });
    cannons(y + 30, 1);
    shower(34, 3.4);
    return fresh;
  }

  /**
   * The climax: clearing the Abyssal Finale. A title-sized gold headline slams
   * in over an arena-wide sunburst (fully landed by ~0.15 s), with a FINALE
   * CLEARED plaque and flourish, the sim's sub line, a shock ring, a light
   * sweep and heavy confetti / streamer volleys.
   */
  function showFinaleClear(round: number, y: number, text: string, sub: string): void {
    const band: Band = { y0: y - FINALE_BAND.up, y1: y + FINALE_BAND.down };
    for (const b of live) retire(b, 0.1);
    callouts.retireAll(0.1);
    callouts.avoid(toRect(band));
    const b = make('finale', text, { size: 104, color: 0xffd94a, top: 0xfffbe8, bottom: 0xff9a18, line: UI.gold, dur: 99, out: 0.35, tone: 'great', sticky: true, y, band, maxW: ARENA.w - 76 });
    finaleBanner = b;
    finaleT = 0;
    // No sunburst: the board stays readable under the dim. A warm glow sits
    // only behind the headline (inside the band), and one quick shock ring.
    const flare = new Sprite(softDiscTexture());
    flare.anchor.set(0.5);
    flare.tint = 0xffe27a;
    flare.width = ARENA.w - 120;
    flare.height = 190;
    flare.alpha = 0;
    const shock = new Graphics();
    shock.ellipse(0, 0, 260, 96).stroke({ width: 10, color: 0xffffff, alpha: 0.9 });
    shock.ellipse(0, 0, 252, 90).stroke({ width: 4, color: UI.gold, alpha: 1 });
    shock.visible = false;
    const gi = b.root.getChildIndex(b.glyphRoot);
    b.root.addChildAt(flare, gi);
    b.root.addChildAt(shock, gi + 1);
    b.flare = flare;
    b.shock = shock;
    // A light sweep that glides across the headline (additive).
    const sweep = new Sprite(softBandTexture());
    sweep.anchor.set(0.5);
    sweep.width = 120;
    sweep.height = 130;
    sweep.rotation = 0.32;
    sweep.blendMode = 'add';
    sweep.tint = 0xfff3c4;
    sweep.alpha = 0;
    b.root.addChild(sweep);
    b.sweep = sweep;
    // FINALE CLEARED plaque with a gold flourish either side.
    const chip = new Container();
    chip.y = -104;
    const label = kit.make('FINALE CLEARED', { size: 21, weight: '700', fill: UI.inkDeep, stroke: null, shadow: false, spacing: 3 });
    label.y = 1;
    const cw = label.width + 92;
    const cg = new Graphics();
    cg.roundRect(-cw / 2 - 3, -22, cw + 6, 44, 22).fill({ color: UI.inkDeep, alpha: 0.6 });
    pill(cg, -cw / 2, -19, cw, 38, 0xffcf4a, 1, UI.ink);
    star(cg, -cw / 2 + 24, 0, 11, 0xfff6d6);
    star(cg, cw / 2 - 24, 0, 11, 0xfff6d6);
    chip.addChild(cg, label);
    const flourish = new Graphics();
    flourish.y = -104;
    for (const sgn of [-1, 1]) {
      const x0 = sgn * (cw / 2 + 12);
      const x1 = sgn * (cw / 2 + 210);
      flourish.poly([x0, -4, x1, -1, x1, 1, x0, 4]).fill({ color: UI.gold });
      flourish.poly([x0 + sgn * 26, 10, x1 - sgn * 50, 9, x1 - sgn * 50, 10.5, x0 + sgn * 26, 12]).fill({ color: UI.gold, alpha: 0.7 });
      flourish.poly([x1 + sgn * 2, 0, x1 + sgn * 12, -9, x1 + sgn * 22, 0, x1 + sgn * 12, 9]).fill({ color: 0xfff1b8 }).stroke({ width: 1.5, color: UI.ink });
      star(flourish, x0 + sgn * 120, -16, 7, 0xfff1b8);
    }
    b.root.addChild(flourish, chip);
    b.flourish = flourish;
    b.chip = chip;
    // The sim's line under the headline, on a dark pill.
    const subRoot = new Container();
    const st = kit.make(sub, { size: 21, weight: '600', strokeW: 5 });
    const sw = st.width + 44;
    const sg = new Graphics();
    sg.roundRect(-sw / 2, -18, sw, 36, 18).fill({ color: UI.inkDeep, alpha: 0.9 }).stroke({ width: 2.5, color: UI.gold, alpha: 1 });
    subRoot.addChild(sg, st);
    subRoot.y = 80;
    b.root.addChild(subRoot);
    b.sub = subRoot;
    clearBandY = y;
    ruleY0 = y - (152 - 304 * 0.17);
    ruleY1 = y + (152 - 304 * 0.17);
    clearT = 0;
    // Only a light veil: the board and the hero stay bright and readable.
    dimTarget = 0.14;
    // Heavy celebration, all behind the words.
    const lq = low();
    sparks.emit(ARENA.cx, y, { count: lq ? 20 : 54, color: [UI.gold, 0xffffff, 0xffe27a, 0xffa142], shape: 'star', speed: [280, 720], life: [0.6, 1.2], size: [0.7, 1.6], drag: 2.2, radius: 60 });
    for (const sgn of [-1, 1]) {
      confetti.emit(ARENA.cx + sgn * 170, y, { count: lq ? 18 : 56, color: CONFETTI_GOLD, shape: 'confetti', speed: [380, 820], angle: -Math.PI / 2 + sgn * 0.9, spread: 1.6, life: [1.6, 2.6], size: [1.0, 1.6], gravity: 620, drag: 1.7 });
      confetti.emit(ARENA.cx + sgn * 170, y, { count: lq ? 4 : 12, color: CONFETTI_GOLD, shape: 'streamer', speed: [340, 700], angle: -Math.PI / 2 + sgn * 0.9, spread: 1.4, life: [1.8, 2.8], size: [1.0, 1.45], gravity: 560, drag: 1.5 });
    }
    cannons(y + 40, 2, CONFETTI_GOLD);
    // And from the arena's bottom corners, so the whole stage is in paper.
    for (const sgn of [1, -1]) {
      const x = sgn > 0 ? ARENA.x + 16 : ARENA.x + ARENA.w - 16;
      const angle = sgn > 0 ? -1.12 : -Math.PI + 1.12;
      confetti.emit(x, ARENA.y + ARENA.h + 4, { count: lq ? 14 : 52, color: CONFETTI_GOLD, shape: 'confetti', speed: [720, 1100], angle, spread: 0.5, life: [1.8, 2.8], size: [1.0, 1.6], gravity: 700, drag: 1.2 });
      confetti.emit(x, ARENA.y + ARENA.h + 4, { count: lq ? 3 : 10, color: CONFETTI_GOLD, shape: 'streamer', speed: [640, 980], angle, spread: 0.4, life: [2.0, 2.8], size: [1.0, 1.45], gravity: 600, drag: 1.1 });
    }
    shower(90, 5, CONFETTI_GOLD);
    void round;
  }

  type CalloutReqLike = { text: string; color: number; tone: CalloutTone };

  /** roundClear waits for the live action callout to have its read (max 0.6 s). */
  let pendingClear: { round: number; bonus: number; mult: number; wait: number } | null = null;

  function doClear(round: number, bonus: number, mult: number): void {
    const L = clearLayout(false);
    const fresh = showClear(round, L);
    openTally(bonus, mult, L.tally, L.tx, false);
    if (fresh) showBadge(fresh.text, fresh.color || UI.gold);
  }

  function doFinaleClear(round: number, bonus: number, mult: number): void {
    pendingClear = null;
    const L = clearLayout(true);
    showFinaleClear(round, L.band, 'ABYSS CONQUERED!', 'the Abyssal Finale is yours · champion of the deep!');
    openTally(bonus, mult, L.tally, L.tx, true);
    showBadge('FINALE TALLY', UI.gold);
  }

  // ------------------------------------------------------------ tally panel

  const tally = new Container({ label: 'ui.tally' });
  tally.position.set(ARENA.cx, ARENA.y + 400);
  tally.visible = false;
  root.addChild(tally);
  // Jackpot rays behind the panel (in the arena-masked rays layer).
  const tallyRays = new Container();
  {
    const a = rays(UI.gold, 20, 420, 0.34, 0.06);
    const b2 = rays(0xffffff, 20, 320, 0.2, 0.03);
    b2.rotation = Math.PI / 20;
    tallyRays.addChild(a, b2);
  }
  tallyRays.visible = false;
  raysLayer.addChild(tallyRays);
  const rimGlow = new Graphics();
  rimGlow.alpha = 0;
  tally.addChild(rimGlow);
  const panelBg = new Graphics();
  tally.addChild(panelBg);
  /** Which panel the graphics are drawn for (null: not drawn yet). */
  let panelFinale: boolean | null = null;
  /** Panel body: the ordinary teal card, or the gold FINALE panel (redrawn only when the kind changes). */
  function drawPanel(finale: boolean): void {
    const w = P.w;
    const h = P.h;
    rimGlow.clear();
    rimGlow.roundRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 32).stroke({ width: 8, color: 0xffffff, alpha: 0.9 });
    rimGlow.roundRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 32, 40).stroke({ width: 6, color: 0xffffff, alpha: 0.35 });
    const g = panelBg.clear();
    // Opaque-ish backing so the board (and Clawd) don't ghost through the glass.
    g.roundRect(-w / 2, -h / 2, w, h, 26).fill({ color: UI.inkDeep, alpha: finale ? 0.8 : 0.62 });
    if (!finale) {
      glass(g, -w / 2, -h / 2, w, h, { r: 26, seed: 5, top: 0x217d95, bottom: 0x062330 });
      return;
    }
    // FINALE: warm amber glass inside a double gold frame, with corner studs.
    glass(g, -w / 2, -h / 2, w, h, { r: 26, seed: 11, top: 0x7a4a12, bottom: 0x1a0d22, rim: UI.gold });
    g.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 30).stroke({ width: 5, color: UI.gold, alpha: 1 });
    g.roundRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 32).stroke({ width: 1.5, color: UI.ink, alpha: 0.8 });
    g.roundRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 20).stroke({ width: 1.5, color: 0xffe9a0, alpha: 0.55 });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) star(g, sx * (w / 2 - 2), sy * (h / 2 - 2), 10, 0xfff1b8);
  }

  interface Row {
    root: Container;
    bg: Graphics;
    label: Text;
    flash: number;
    /** Seconds since the line landed (-1 = not yet). */
    lt: number;
  }
  function drawRowBg(bg: Graphics): void {
    bg.clear().roundRect(P.x0 + 14, -P.rh / 2, P.rw - 28, P.rh, 15).fill({ color: 0xffffff });
  }
  function makeRow(y: number, label: string, size: number, color: number): Row {
    const r = new Container();
    r.y = y;
    const bg = new Graphics();
    drawRowBg(bg);
    bg.alpha = 0.05;
    const lab = kit.make(label, { size, weight: '700', fill: color, strokeW: 4, spacing: 1.5, anchor: [0, 0.5] });
    lab.x = P.lbl;
    r.addChild(bg, lab);
    r.alpha = 0;
    tally.addChild(r);
    return { root: r, bg, label: lab, flash: 0, lt: -1 };
  }
  const row1 = makeRow(P.row1, 'BONUS LEFT', 17, 0xbfeaf3);
  const r1Glow = new Sprite(softDiscTexture());
  r1Glow.anchor.set(0.5);
  r1Glow.tint = UI.gold;
  r1Glow.position.set(P.val - 70, 0);
  r1Glow.alpha = 0;
  const r1Val = kit.make('0', { size: 40, strokeW: 7, fill: vgrad([[0, 0xfff6cf], [0.55, UI.gold], [1, 0xf09a2a]]), anchor: [1, 0.55] });
  r1Val.x = P.val;
  row1.root.addChild(r1Glow, r1Val);

  /**
   * A thin meter along a row's bottom edge: the bonus meter drains while
   * the banked meter fills (the numbers above them are the live transfer).
   */
  const meters: Array<{ track: Graphics; fill: Graphics; color: number }> = [];
  function drawMeter(m: { track: Graphics; fill: Graphics; color: number }): void {
    const bw = P.rw - 60;
    m.track.clear().roundRect(P.lbl, 17, bw, 5, 2.5).fill({ color: 0x000a10, alpha: 0.55 });
    m.fill.clear().roundRect(0, 0, bw, 5, 2.5).fill({ color: m.color });
    m.fill.roundRect(2, 1, bw - 4, 1.5, 0.75).fill({ color: 0xffffff, alpha: 0.5 });
    m.fill.position.set(P.lbl, 17);
  }
  function rowMeter(r: Row, color: number): Graphics {
    const m = { track: new Graphics(), fill: new Graphics(), color };
    drawMeter(m);
    m.fill.scale.x = 0;
    r.root.addChildAt(m.track, 1);
    r.root.addChildAt(m.fill, 2);
    meters.push(m);
    return m.fill;
  }
  const r1Meter = rowMeter(row1, UI.gold);
  let streamT = 0;

  const row2 = makeRow(P.row2, 'MULTIPLIER', 17, 0xbfeaf3);
  const multChip = new Container();
  const chipHot = new Graphics();
  pill(chipHot, -46, -22, 92, 44, 0xff8a3a, 1, UI.ink);
  const chipCool = new Graphics();
  pill(chipCool, -46, -22, 92, 44, 0x3f7d95, 1, UI.ink);
  const tMult = kit.make('×1', { size: 32, strokeW: 6 });
  multChip.addChild(chipHot, chipCool, tMult);
  multChip.x = P.val - 46;
  const chipRing = new Graphics();
  chipRing.circle(0, 0, 40).stroke({ width: 5, color: 0xffffff });
  chipRing.tint = 0xffa142;
  chipRing.visible = false;
  chipRing.x = multChip.x;
  row2.root.addChild(chipRing, multChip);

  const rule = new Graphics();
  function drawRule(): void {
    const mx = P.x0 + P.rw / 2;
    rule.clear().moveTo(P.x0 + 34, 0).lineTo(P.x0 + P.rw - 34, 0).stroke({ width: 2, color: UI.gold, alpha: 0.55 });
    rule.poly([mx, -6, mx + 6, 0, mx, 6, mx - 6, 0]).fill({ color: UI.gold }).stroke({ width: 1.5, color: UI.ink, alpha: 0.6 });
    rule.y = P.rule;
  }
  drawRule();
  rule.alpha = 0;
  tally.addChild(rule);

  const row3 = makeRow(P.row3, 'BANKED', 21, 0xffffff);
  const r3Glow = new Sprite(softDiscTexture());
  r3Glow.anchor.set(0.5);
  r3Glow.tint = 0x7dffc6;
  r3Glow.position.set(P.val - 90, 0);
  r3Glow.alpha = 0;
  const r3Val = kit.make('+0', { size: 48, strokeW: 8, fill: vgrad([[0, 0xffffff], [0.5, 0xd8fff0], [1, 0x7dffc6]]), anchor: [1, 0.55] });
  r3Val.x = P.val;
  const r3Gold = kit.make('+0', { size: 52, strokeW: 9, fill: vgrad([[0, 0xffffff], [0.45, 0xffe27a], [1, 0xffa01c]]), anchor: [1, 0.55] });
  r3Gold.x = P.val;
  r3Gold.visible = false;
  row3.root.addChild(r3Glow, r3Val, r3Gold);
  const r3Meter = rowMeter(row3, 0x7dffc6);

  // The finale's facts column, left of the sum: ROUNDS CLEARED and the
  // EXTRA letters collected (facts shown, not added into the score).
  const strip = new Container();
  strip.visible = false;
  tally.addChild(strip);
  /** Facts column (panel-local): x range and its two cells' centre y. */
  const COL_X0 = -FINALE_TALLY_W / 2 + 14;
  const COL_W = 248;
  const COL_CX = COL_X0 + COL_W / 2;
  const CELL1_Y = -40;
  const CELL2_Y = 28;
  const stripBg = new Graphics();
  stripBg.roundRect(COL_X0 - 4, -66, COL_W + 8, 134, 16).fill({ color: 0xffffff });
  stripBg.alpha = 0.05;
  const stripCells = new Graphics();
  stripCells.roundRect(COL_X0, CELL1_Y - 22, COL_W, 44, 14).fill({ color: 0x0a0306, alpha: 0.42 }).stroke({ width: 1.5, color: UI.gold, alpha: 0.6 });
  stripCells.roundRect(COL_X0, CELL2_Y - 34, COL_W, 68, 14).fill({ color: 0x0a0306, alpha: 0.42 }).stroke({ width: 1.5, color: UI.gold, alpha: 0.6 });
  const roundsLbl = kit.make('ROUNDS CLEARED', { size: 14, weight: '700', fill: 0xffe9a0, strokeW: 3, spacing: 1.2, anchor: [0, 0.5] });
  roundsLbl.position.set(COL_X0 + 14, CELL1_Y);
  const roundsVal = kit.make('1', { size: 24, strokeW: 5, fill: vgrad([[0, 0xfff6cf], [0.55, UI.gold], [1, 0xf09a2a]]), anchor: [1, 0.55] });
  roundsVal.position.set(COL_X0 + COL_W - 14, CELL1_Y);
  const extraLbl = kit.make('EXTRA LETTERS', { size: 14, weight: '700', fill: 0xffe9a0, strokeW: 3, spacing: 1.2, anchor: [0, 0.5] });
  extraLbl.position.set(COL_X0 + 14, CELL2_Y - 16);
  const extraVal = kit.make('0/5', { size: 20, strokeW: 5, fill: vgrad([[0, 0xfff6cf], [0.55, UI.gold], [1, 0xf09a2a]]), anchor: [1, 0.55] });
  extraVal.position.set(COL_X0 + COL_W - 14, CELL2_Y - 16);
  const discs = new Graphics();
  const DISC_STEP = 34;
  const DISC_Y = CELL2_Y + 14;
  const discX = (i: number) => COL_CX + (i - 2) * DISC_STEP;
  const letters = 'EXTRA'.split('').map((ch, i) => {
    const t = kit.make(ch, { size: 14, weight: '700', fill: 0xffffff, stroke: null, shadow: false });
    t.position.set(discX(i), DISC_Y + 1);
    return t;
  });
  strip.addChild(stripBg, stripCells, roundsLbl, roundsVal, extraLbl, discs, ...letters, extraVal);
  const stripRow: Row = { root: strip, bg: stripBg, label: roundsLbl, flash: 0, lt: -1 };
  /** Fill the strip from the board: rounds really cleared this game and EXTRA letters held. */
  function fillStrip(s: Readonly<GameState>): void {
    setText(roundsLbl, 'ROUNDS CLEARED');
    setText(roundsVal, `${Math.max(1, clearedCount)}`);
    let n = 0;
    discs.clear();
    s.extra.forEach((on, i) => {
      if (on) n++;
      const x = discX(i);
      if (on) discs.circle(x, DISC_Y, 13).fill({ color: UI.gold }).stroke({ width: 2, color: UI.ink });
      else discs.circle(x, DISC_Y, 13).fill({ color: 0x000000, alpha: 0.35 }).stroke({ width: 1.5, color: 0xffe9a0, alpha: 0.35 });
      letters[i].tint = on ? UI.inkDeep : 0x9c8a70;
    });
    setText(extraVal, `${n}/5`);
  }

  /** Lay the panel out for the ordinary card or the finale panel. */
  function shapePanel(finale: boolean): void {
    if (finale) Object.assign(P, { w: FINALE_TALLY_W, h: FINALE_TALLY_H, row1: -46, row2: -3, rule: 23, row3: 52, x0: COL_X0 + COL_W + 6, rh: 40 });
    else Object.assign(P, { w: TALLY_W, h: TALLY_H, row1: -62, row2: -8, rule: 26, row3: 62, x0: -TALLY_W / 2, rh: 48 });
    P.rw = P.w / 2 - P.x0;
    P.lbl = P.x0 + 30;
    P.val = P.x0 + P.rw - 30;
    if (panelFinale !== finale) {
      panelFinale = finale;
      drawPanel(finale);
      for (const r of [row1, row2, row3]) drawRowBg(r.bg);
      for (const m of meters) drawMeter(m);
      drawRule();
    }
    row1.root.y = P.row1;
    row2.root.y = P.row2;
    row3.root.y = P.row3;
    rule.y = P.rule;
    for (const r of [row1, row2, row3]) r.label.x = P.lbl;
    row1.label.tint = row2.label.tint = finale ? 0xffe2b0 : 0xffffff;
    r1Glow.position.set(P.val - 70, 0);
    r1Val.x = P.val;
    multChip.x = chipRing.x = P.val - 46;
    r3Glow.position.set(P.val - 90, 0);
    r3Val.x = r3Gold.x = P.val;
    badge.y = -P.h / 2 - 2;
    // The finale's badge sits over the facts column (the sum's first row starts right under the top edge).
    badge.x = finale ? COL_CX : 0;
    strip.visible = finale;
    strip.y = 0;
  }

  const badge = new Container();
  badge.y = -P.h / 2 - 2;
  badge.visible = false;
  tally.addChild(badge);
  // Sparks that belong on top of the panel (they only fly outward, off the text).
  const tallySparks = new Sparks();
  const tallySparksMask = arenaMask();
  tallySparks.root.mask = tallySparksMask;
  root.addChild(tallySparksMask, tallySparks.root);
  root.addChild(callouts.root);

  let badgeAt = 0;
  let badgeOn = false;
  let badgePopped = false;
  let badgeColor: number = UI.gold;
  let badgeW = 0;
  /** Stamp a callout on the tally's top edge (it lands once the panel is up). */
  function showBadge(text: string, color: number): void {
    badge.removeChildren().forEach((c) => c.destroy({ children: true }));
    const t = kit.make(text, { size: 24, strokeW: 5 });
    const w = t.width + 48;
    badgeW = w;
    const g = new Graphics();
    pill(g, -w / 2, -21, w, 42, color === UI.gold || !color ? UI.gold : color, 1, UI.ink);
    badge.addChild(g, t);
    badge.visible = true;
    badge.scale.set(0);
    badgeOn = true;
    badgePopped = false;
    badgeColor = color || UI.gold;
    // Wait for the panel's entrance.
    badgeAt = Math.max(cT, tDelay + PANEL_IN + 0.32);
  }

  let tallyOn = false;
  let tallyT = 0;
  /** Cascade clock (runs faster to catch up when the sim's tally starts early). */
  let cT = 0;
  let tDelay = 0;
  let cRate = 1;
  let tallyOutT = -1;
  let tallyTotal = 0;
  let tallyLeft = 0;
  let tallyMult = 1;
  let tallyDoneT = -1;
  let doneTotal = 0;
  let tallyTier = 0;
  const r1Bump = { v: 0 };
  const r3Bump = { v: 0 };
  const panelBump = new Spring(1, 1, 260, 11);

  function openTally(bonus: number, mult: number, y: number, tx: number, finale: boolean): void {
    tallyOn = true;
    shapePanel(finale);
    if (finale) fillStrip(ctx.getState());
    tally.position.set(ARENA.cx + tx, y);
    tallyT = 0;
    cT = 0;
    tDelay = finale ? FIN_DELAY : 0;
    cRate = finale ? FIN_RATE : 1;
    tallyOutT = -1;
    tallyTotal = bonus;
    tallyLeft = bonus;
    tallyMult = mult;
    tallyDoneT = -1;
    doneTotal = 0;
    tallyTier = 0;
    r1Bump.v = r3Bump.v = 0;
    for (const r of [stripRow, row1, row2, row3]) {
      r.lt = -1;
      r.flash = 0;
      r.root.alpha = 0;
    }
    rule.alpha = 0;
    r1Val.alpha = 1;
    r3Val.visible = true;
    r3Gold.visible = false;
    setText(r1Val, '0');
    setText(r3Val, '+0');
    r1Meter.scale.x = 0;
    r3Meter.scale.x = 0;
    streamT = 0;
    setText(row1.label, 'BONUS LEFT');
    badge.visible = false;
    badgeOn = false;
    tallyRays.visible = false;
    rimGlow.alpha = 0;
    chipRing.visible = false;
    panelBump.snap(1);
    tally.scale.set(0);
    tally.visible = true;
  }

  function closeTally(): void {
    if (tallyOn && tallyOutT < 0) tallyOutT = 0;
  }

  /** Stars that burst outward from the panel's left and right edges (never across its text). */
  function panelEdgeBurst(n: number, colors: number[], dy = 0): void {
    for (const sgn of [-1, 1]) {
      tallySparks.emit(tally.x + sgn * (P.w / 2 + 16) * tally.scale.x, tally.y + dy * tally.scale.x, { count: n, color: colors, shape: 'star', speed: [160, 420], angle: sgn < 0 ? Math.PI : 0, spread: 1.4, life: [0.45, 0.9], size: [0.6, 1.3], drag: 2.4, radius: 12 });
    }
  }

  // ------------------------------------------------------------ events
  ctx.events.on('roundIntro', (e) => {
    // An intro at or below the last cleared round is a new game.
    if (e.round <= lastClearRound) {
      clearedCount = 0;
      lastClearRound = -1;
    }
    closeTally();
    pendingClear = null;
    for (const b of live) b.sticky = false;
    finaleBanner = null;
    dimTarget = 0;
    introRound = e.round;
    readyShown = false;
    showRound(e.round, e.name, e.biome);
  });
  ctx.events.on('roundGo', () => {
    readyShown = true;
    showGo();
  });
  ctx.events.on('hurryStart', () => {
    pendingHurry = true;
  });
  ctx.events.on('roundClear', (e) => {
    // Count the rounds really cleared in this game (the finale's facts column shows it).
    if (e.round !== lastClearRound) clearedCount++;
    lastClearRound = e.round;
    // The finale climax takes the stage at once (it must land inside the slow-mo).
    if (isFinale(e.round)) {
      doFinaleClear(e.round, e.bonus, e.mult);
      return;
    }
    const lf = callouts.liveFor();
    const wait = lf >= 0 ? Math.min(0.6, Math.max(0, 0.8 - lf)) : 0;
    if (wait > 0.02) pendingClear = { round: e.round, bonus: e.bonus, mult: e.mult, wait };
    else doClear(e.round, e.bonus, e.mult);
  });
  ctx.events.on('tallyTick', (e) => {
    tallyLeft = e.left;
    r1Bump.v = 1;
    r3Bump.v = 1;
    row3.flash = Math.max(row3.flash, 0.5);
  });
  ctx.events.on('tallyDone', (e) => {
    tallyDoneT = 0;
    tallyLeft = 0;
    doneTotal = e.total;
    // Celebrations scale with the cash-out: sparkle → confetti pop → jackpot.
    tallyTier = e.big ? 2 : tallyMult > 1 || e.total >= 3000 ? 1 : 0;
    setText(r3Gold, `+${fmt(e.total)}`);
    setText(r3Val, `+${fmt(e.total)}`);
    panelBump.kick(2.5 + tallyTier * 1.5);
    panelEdgeBurst(low() ? 6 : 12 + tallyTier * 8, [UI.gold, 0xffffff, 0x7dffc6], P.row3);
    if (tallyTier >= 1) {
      // The finale keeps the board clear of rays (its lockup is the show).
      tallyRays.visible = !finaleBanner;
      for (const sgn of [-1, 1]) {
        confetti.emit(tally.x + sgn * 220, tally.y - 90, { count: low() ? 12 : 30, color: CONFETTI, shape: 'confetti', speed: [300, 620], angle: -Math.PI / 2 + sgn * 0.5, spread: 0.9, life: [1.2, 2.0], size: [0.8, 1.3], gravity: 640, drag: 1.6 });
      }
    }
    if (tallyTier >= 2) {
      cannons(clearBandY + 20, 1.3);
      shower(46, 2.6, finaleBanner ? CONFETTI_GOLD : CONFETTI);
    }
  });
  ctx.events.on('callout', (e) => {
    if (/HURRY/i.test(e.text)) {
      pendingHurry = false;
      if (seen(e.text)) return;
      showHurry(e.sub || HURRY_SUB);
      return;
    }
    // The finale climax is already on stage: take the sim's line for it.
    if (/ABYSS\s*CONQUERED/i.test(e.text)) {
      if (finaleBanner?.sub && e.sub) {
        const st = finaleBanner.sub.children[1] as Text | undefined;
        if (st && st.text !== e.sub) {
          setText(st, e.sub);
          const g = finaleBanner.sub.children[0] as Graphics;
          const sw = st.width + 44;
          g.clear();
          g.roundRect(-sw / 2, -18, sw, 36, 18).fill({ color: UI.inkDeep, alpha: 0.9 }).stroke({ width: 2.5, color: UI.gold, alpha: 1 });
        }
      }
      if (finaleBanner) return;
    }
    if (/ROUND\s*CLEAR/i.test(e.text) && live.some((b) => b.sticky)) return;
    // The multiplier step is the hud's badge in the multiplier well (its own slot).
    if (/^x\d+\s+MULTIPLIER/i.test(e.text)) return;
    if (seen(e.text)) return;
    if (tallyOn && tallyOutT < 0) {
      // Round clear is up: callouts become a badge on the tally panel's top edge.
      showBadge(e.text, e.color || UI.gold);
      return;
    }
    callouts.show({ text: e.text, sub: e.sub, tone: e.tone, color: e.color, dur: e.duration, pos: e.pos });
  });

  function clearAll(): void {
    for (const b of live) destroyBanner(b);
    live.length = 0;
    sparks.clear();
    confetti.clear();
    tallySparks.clear();
    callouts.clear();
    tally.visible = false;
    tallyRays.visible = false;
    tallyOn = false;
    pendingHurry = false;
    pendingClear = null;
    finaleBanner = null;
    finaleT = -1;
    dimTarget = 0;
    stageDim.alpha = 0;
    stageDim.visible = false;
    showerUntil = 0;
    showerRate = 0;
    clearT = -1;
    recent.clear();
  }

  // ------------------------------------------------------------ update

  function update(rawDt: number, s: Readonly<GameState>, app: AppView): void {
    const frozen = ctx.time.paused || ctx.time.held;
    const dt = frozen ? 0 : rawDt;
    time += dt;
    root.visible = app.mode === 'play' || app.mode === 'pause';
    // Banners step aside while the pause menu is up (they are frozen anyway).
    fade = damp(fade, app.mode === 'pause' ? 0 : 1, 14, rawDt);
    root.alpha = fade;
    if (app.mode === 'title') {
      if (live.length || tallyOn) clearAll();
      return;
    }

    if (pendingHurry) {
      pendingHurry = false;
      if (!seen('HURRY UP!')) showHurry(HURRY_SUB);
    }
    if (s.phase === 'intro' && !readyShown && s.round === introRound && s.timers.intro > 0 && s.timers.intro <= 0.8) {
      readyShown = true;
      showReady();
    }
    if (pendingClear) {
      if (s.phase !== 'clear' && !app.gallery) pendingClear = null;
      else {
        pendingClear.wait -= dt;
        if (pendingClear.wait <= 0) {
          const p = pendingClear;
          pendingClear = null;
          doClear(p.round, p.bonus, p.mult);
        }
      }
    }
    if (tallyOn && s.phase !== 'clear' && s.phase !== 'idle' && !app.gallery) closeTally();
    for (const b of live) if (b.sticky && s.phase !== 'clear' && !app.gallery) b.sticky = false;
    if (finaleBanner && s.phase !== 'clear' && !app.gallery) {
      finaleBanner = null;
      dimTarget = 0;
    }

    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      b.t += dt;
      if (b.sticky) b.dur = Math.max(b.dur, b.t + b.out + 0.1);
      if (b.t >= b.dur) {
        destroyBanner(b);
        live.splice(i, 1);
        continue;
      }
      animate(b, dt);
      if (b.dodge && b.band) {
        // The HURRY strip moves to the other edge if Clawd (or more fish)
        // swim into its row; whatever is under it ghosts the strip away.
        if (b.t < b.dur - b.out && dt > 0 && b.ty !== undefined) {
          const other = b.ty === HURRY_ROWS[0] ? HURRY_ROWS[1] : HURRY_ROWS[0];
          const here = hurryCost(b.ty);
          if (here > 0 && hurryCost(other) < here) {
            b.ty = other;
            b.band = hurryBand(other);
            callouts.avoid(toRect(b.band));
          }
        }
        if (b.ty !== undefined) b.root.y = damp(b.root.y, b.ty, 16, dt);
        const by = b.root.y - (b.ty ?? b.root.y);
        let half = 0;
        for (const g of b.glyphs) half = Math.max(half, Math.abs(g.x));
        half += Math.abs(b.glyphRoot.x) + (b.sub ? b.sub.width : 0);
        const occ = bandOccupied({ y0: b.band.y0 + by, y1: b.band.y1 + by }, b.root.x, half);
        b.ghost = damp(b.ghost, occ.inBand ? 0 : 1, 12, dt);
        b.textGhost = damp(b.textGhost, occ.underText ? 0 : 1, 12, dt);
        if (b.ribbon) b.ribbon.alpha *= 0.15 + 0.85 * b.ghost;
        b.glyphRoot.alpha = 0.25 + 0.75 * b.textGhost;
        if (b.sub) b.sub.alpha *= 0.25 + 0.75 * b.textGhost;
      }
    }

    // Finale: the board dims under the lockup, with a spotlight on Clawd.
    stageDim.alpha = damp(stageDim.alpha, dimTarget, dimTarget > stageDim.alpha ? 20 : 6, dt);
    stageDim.visible = stageDim.alpha > 0.005;
    if (stageDim.visible) {
      if (s.player.state === 'dead') layoutDim(0, 0, 0);
      else {
        lerpPos(s.player, ctx.time.alpha, playerAt);
        layoutDim(FIELD_X + playerAt.x, FIELD_Y + playerAt.y - 4, 250);
      }
    }

    // Finale volleys: more paper as the slow-mo releases and the tally starts.
    if (finaleT >= 0) {
      const before = finaleT;
      finaleT += dt;
      const at = (x: number) => before < x && finaleT >= x;
      if (at(0.26)) {
        cannons(clearBandY - 20, 1.3, CONFETTI_GOLD);
        sparks.emit(ARENA.cx, clearBandY, { count: low() ? 10 : 26, color: [UI.gold, 0xffffff], shape: 'star', speed: [300, 640], life: [0.5, 1.0], size: [0.7, 1.4], drag: 2.4, radius: 80 });
      }
      if (at(0.85)) cannons(clearBandY + 60, 1.1, CONFETTI_GOLD);
      if (at(1.7)) cannons(clearBandY - 40, 1.2, CONFETTI_GOLD);
      if (finaleT > 6) finaleT = -1;
    }

    // Round-clear celebration: a second cannon volley, then the drizzle.
    if (clearT >= 0) {
      const before = clearT;
      clearT += dt;
      if (!finaleBanner) {
        if (before < 0.34 && clearT >= 0.34) cannons(clearBandY + 10, 0.7);
        // Another volley as the bonus count gets going.
        if (before < 1.45 && clearT >= 1.45) cannons(clearBandY - 20, 0.8);
      }
      // Twinkles ride the band's two rules (no text there) and the tally
      // panel's corners, all through the clear.
      if (clearT < 4.6 && dt > 0) {
        twinkleT += dt * (low() ? 5 : finaleBanner ? 22 : 14);
        while (twinkleT >= 1) {
          twinkleT -= 1;
          const r = Math.random();
          if (r < 0.6) {
            const top = Math.random() < 0.5;
            let tx = ARENA.x + 70 + Math.random() * (ARENA.w - 140);
            let ty = top ? ruleY0 : ruleY1;
            // Finale: twinkles ride the plaque's flourish line and the sub
            // line, always beside the plaque and the sub pill, never on them.
            const piece = finaleBanner ? (top ? finaleBanner.chip : finaleBanner.sub) : null;
            if (piece) {
              const bb = piece.getBounds();
              ty = bb.y + bb.height / 2;
              const l0 = ARENA.x + 60;
              const l1 = bb.x - 34;
              const r0 = bb.x + bb.width + 34;
              const r1 = ARENA.x + ARENA.w - 60;
              const lw = Math.max(0, l1 - l0);
              const rw = Math.max(0, r1 - r0);
              if (lw + rw <= 0) continue;
              const u = Math.random() * (lw + rw);
              tx = u < lw ? l0 + u : r0 + (u - lw);
            }
            tallySparks.emit(tx, ty, { count: 1, color: finaleBanner ? [0xffffff, UI.gold, 0xffe9a0] : [0xffffff, 0x9fffd6, UI.gold], shape: 'star', speed: [10, 40], life: [0.4, 0.8], size: [0.6, 1.2], drag: 2 });
          } else if (tallyOn && tally.scale.x > 0.5) {
            const sx = Math.random() < 0.5 ? -1 : 1;
            const sy = Math.random() < 0.5 ? -1 : 1;
            tallySparks.emit(tally.x + sx * (P.w / 2 - 8), tally.y + sy * (P.h / 2 - 10), { count: 1, color: [UI.gold, 0xffffff], shape: 'star', speed: [40, 120], angle: Math.atan2(sy, sx), spread: 0.8, life: [0.4, 0.8], size: [0.6, 1.1], drag: 2 });
          }
        }
      }
      if (clearT > 6) clearT = -1;
    }
    if (time < showerUntil && dt > 0) {
      showerT += dt * showerRate;
      while (showerT >= 1) {
        showerT -= 1;
        const r = Math.random();
        confetti.emit(ARENA.x + 20 + r * (ARENA.w - 40), ARENA.y - 8, { count: 1, color: showerColors, shape: r < 0.22 ? 'streamer' : 'confetti', speed: [80, 180], angle: Math.PI / 2, spread: 0.9, life: [2.6, 3.6], size: [0.95, 1.5], gravity: 90, drag: 0.6 });
      }
    } else {
      showerT = 0;
      if (time >= showerUntil) showerRate = 0;
    }

    if (tallyOn) updateTally(dt, s);

    callouts.update(dt);
    sparks.update(dt);
    confetti.update(dt);
    tallySparks.update(dt);
  }

  /** One tally line: slides in from the left with a pop, flashes when it lands. */
  function rowAnim(r: Row, lt: number, dt: number): boolean {
    let landed = false;
    if (lt >= 0 && r.lt < 0) {
      r.lt = 0;
      r.flash = 1;
      landed = true;
    }
    if (r.lt >= 0) r.lt = lt;
    const k = clamp01(lt / 0.22);
    r.root.alpha = lt <= 0 ? 0 : clamp01(lt / 0.06);
    r.root.x = (1 - easeOutBack(k, 1.7)) * -56;
    r.root.scale.set(lt <= 0 ? 1 : 1 + 0.1 * (1 - easeOutCubic(clamp01(lt / 0.26))));
    r.flash = Math.max(0, r.flash - dt * 2.6);
    r.bg.alpha = 0.05 + 0.24 * r.flash;
    r.bg.tint = r.flash > 0.02 ? mix(0xffffff, UI.gold, 0.4) : 0xffffff;
    return landed;
  }

  function updateTally(dt: number, s: Readonly<GameState>): void {
    tallyT += dt;
    // The sim's transfer can start before the lines have all landed (a late
    // clear, a zero bonus): the cascade then plays at 4x to catch up.
    const simOn = s.tally.active || tallyDoneT >= 0;
    const behind = simOn && cT < tDelay + R3_IN + 0.2;
    cT += dt * (behind ? Math.max(4, cRate) : cRate);
    if (s.phase === 'clear' && s.tally.total > 0) {
      // The sim's own numbers (the HUD reads the same ones).
      tallyLeft = s.tally.left;
      tallyTotal = s.tally.total;
      tallyMult = s.tally.mult;
    }
    const d = tDelay;
    const k = cT - (d + PANEL_IN);
    let sc = k <= 0 ? 0 : easeOutBack(clamp01(k / 0.36));
    let alpha = clamp01(k / 0.12);
    if (tallyOutT >= 0) {
      tallyOutT += dt;
      const o = clamp01(tallyOutT / 0.3);
      sc *= 1 - easeInCubic(o) * 0.3;
      alpha *= 1 - o;
      if (o >= 1) {
        tallyOn = false;
        tally.visible = false;
        tallyRays.visible = false;
      }
    }
    // The bump never pushes the panel out of the arena (onto the side panels).
    const fitX = Math.min(ARENA.x + ARENA.w - 4 - tally.x, tally.x - ARENA.x - 4) / (P.w / 2 + 2);
    const fitY = Math.min((ARENA.y + ARENA.h - 4 - tally.y) / (P.h / 2 + 2), (tally.y - ARENA.y - 4) / (P.h / 2 + 24));
    tally.scale.set(Math.min(sc * panelBump.step(dt), Math.max(1, Math.min(fitX, fitY))));
    tally.alpha = alpha;

    // --- the cascade: one line after another.
    const l1 = cT - (d + R1_IN);
    const l2 = cT - (d + R2_IN);
    const l3 = cT - (d + R3_IN);
    if (rowAnim(row1, l1, dt)) {
      panelBump.kick(1.2);
      panelEdgeBurst(low() ? 3 : 6, [UI.gold, 0xffffff], P.row1);
    }
    if (strip.visible && rowAnim(stripRow, l1 + 0.12, dt)) panelBump.kick(1);
    const r2In = rowAnim(row2, l2, dt);
    if (rowAnim(row3, l3, dt)) {
      panelBump.kick(1.5);
      panelEdgeBurst(low() ? 3 : 7, [0x7dffc6, 0xffffff, UI.gold], P.row3);
    }
    rule.alpha = clamp01((l3 + 0.08) / 0.15);

    // Every number on the panel is the live transfer, so it always agrees
    // with the HUD in the same frame: BONUS LEFT is the HUD's bonus readout
    // (the sim's tally.left), BANKED is exactly what has been added to the
    // HUD score so far ((start bonus - bonus left) x multiplier).
    const left = tallyDoneT >= 0 ? 0 : Math.max(0, Math.min(tallyTotal, tallyLeft));
    setText(r1Val, fmt(left));
    const tot = Math.max(1, tallyTotal);
    r1Meter.scale.x = damp(r1Meter.scale.x, l1 >= 0 ? left / tot : 1, 30, dt);
    r3Meter.scale.x = damp(r3Meter.scale.x, l3 >= 0 ? (tallyTotal - left) / tot : 0, 30, dt);
    if (r1Bump.v > 0.9 && s.tally.active && !low() && !panelFinale) {
      // Each tick throws a spark off the draining number.
      tallySparks.emit(tally.x + P.val - 50 + Math.random() * 40, tally.y + P.row1 - 30, { count: 1, color: [UI.gold, 0xffffff], shape: 'star', speed: [60, 160], angle: -Math.PI / 2, spread: 1.2, life: [0.3, 0.5], size: [0.5, 0.9], drag: 2 });
    }
    // While the sim transfers, a stream of gold runs down the panel's right
    // margin from the bonus to the score (rate based).
    if (s.tally.active && dt > 0) {
      streamT += dt * (low() ? 10 : 26);
      while (streamT >= 1) {
        streamT -= 1;
        tallySparks.emit(tally.x + (P.val + 15) * tally.scale.x, tally.y + (P.row1 + 4) * tally.scale.x, { count: 1, color: [UI.gold, 0xffe9a0, 0xffffff], shape: 'star', speed: [240, 320], angle: Math.PI / 2, spread: 0.12, life: [0.22, 0.28], size: [0.4, 0.75], drag: 0.5 });
      }
    }
    r1Bump.v = Math.max(0, r1Bump.v - dt * 7);
    r1Val.scale.set(1 + r1Bump.v * 0.08);
    r1Val.tint = mix(0xffffff, 0xfff0b0, r1Bump.v);
    r1Glow.alpha = (0.14 + 0.45 * r1Bump.v) * (tallyDoneT >= 0 ? 1 - clamp01(tallyDoneT / 0.2) : 1);
    r1Glow.scale.set((200 / 256) * (1 + 0.15 * r1Bump.v), (70 / 256) * (1 + 0.15 * r1Bump.v));

    // Line 2: the multiplier stamps in (hot orange when it multiplies, slate at x1).
    setText(tMult, `×${tallyMult}`);
    const hot = tallyMult > 1;
    chipHot.visible = hot;
    chipCool.visible = !hot;
    if (l2 >= 0) {
      const ck = clamp01(l2 / 0.14);
      const stamp = (hot ? 2.7 : 1.8) - (hot ? 1.7 : 0.8) * easeOutCubic(ck);
      const idle = ck >= 1 && hot ? 1 + 0.05 * Math.sin(time * 6) : 1;
      multChip.scale.set(stamp * idle);
      multChip.alpha = clamp01(l2 / 0.05);
      multChip.rotation = ck < 1 ? -0.35 * (1 - ck) - 0.06 : -0.06 + (hot ? Math.sin(time * 3) * 0.05 : 0);
      if (r2In && hot) {
        // The stamp lands next frame-ish; the burst rides the chip's edge.
        tallySparks.emit(tally.x + P.val + 10, tally.y + P.row2, { count: low() ? 8 : 18, color: [0xffa142, UI.gold, 0xffffff], shape: 'star', speed: [180, 420], angle: 0, spread: 1.2, life: [0.4, 0.8], size: [0.6, 1.2], drag: 2.6 });
      }
      if (r2In) panelBump.kick(hot ? 2.5 : 1.2);
      const rk = clamp01((l2 - 0.12) / 0.35);
      chipRing.visible = hot && l2 >= 0.12 && rk < 1;
      chipRing.scale.set(0.9 + rk * 1.8);
      chipRing.alpha = 1 - rk;
    } else {
      multChip.alpha = 0;
      chipRing.visible = false;
    }

    // Line 3: BANKED climbs with the sim's tally, then stamps the total.
    const v3 = tallyDoneT >= 0 ? doneTotal : (tallyTotal - left) * tallyMult;
    setText(r3Val, `+${fmt(v3)}`);
    r3Bump.v = Math.max(0, r3Bump.v - dt * 6);
    const counting = s.tally.active;
    const pulse = counting ? 0.5 + 0.5 * Math.sin(time * 16) : 0;
    r3Glow.alpha = l3 >= 0 ? 0.1 + 0.45 * r3Bump.v + 0.1 * pulse : 0;
    r3Glow.scale.set((260 / 256) * (1 + 0.15 * r3Bump.v), (80 / 256) * (1 + 0.15 * r3Bump.v));
    r3Val.scale.set(1 + r3Bump.v * 0.07);

    if (badgeOn) {
      const bt = cT - badgeAt;
      if (bt >= 0 && !badgePopped) {
        badgePopped = true;
        // From the badge's two ends, outward (never across its word).
        for (const sgn of [-1, 1]) {
          tallySparks.emit(tally.x + (badge.x + sgn * (badgeW / 2 + 10)) * tally.scale.x, tally.y + badge.y * tally.scale.x, { count: 9, color: [badgeColor, 0xffffff], shape: 'star', speed: [140, 360], angle: -Math.PI / 2 + sgn * 1.0, spread: 0.8, life: [0.4, 0.9], size: [0.5, 1.2], drag: 2.6 });
        }
      }
      badge.scale.set(bt <= 0 ? 0 : easeOutBack(clamp01(bt / 0.3), 2.6));
      badge.rotation = -0.03 + Math.sin(time * 4) * 0.02;
    }

    if (tallyDoneT >= 0) {
      tallyDoneT += dt;
      const dd = tallyDoneT;
      // The total stamps in gold over the climbing value.
      const gold = tallyTier >= 1 || !!panelFinale;
      r3Gold.visible = gold;
      r3Val.visible = !gold;
      const st = gold ? r3Gold : r3Val;
      st.scale.set(dd < 0.13 ? 1.9 - (dd / 0.13) * 0.9 : 1 + Math.sin(time * 5) * 0.025 * (1 + tallyTier));
      st.rotation = dd < 0.13 ? -0.06 * (1 - dd / 0.13) : 0;
      r3Glow.tint = gold ? UI.gold : 0x7dffc6;
      r3Glow.alpha = Math.max(r3Glow.alpha, (0.55 - 0.3 * clamp01(dd / 0.8)) * (gold ? 1 : 0.7));
      row1.root.alpha *= 1 - 0.45 * clamp01(dd / 0.25);
      row3.label.tint = gold ? mix(UI.gold, 0xffffff, 0.5 + 0.5 * Math.sin(time * 10)) : 0xffffff;
      if (tallyRays.visible) {
        tallyRays.position.set(tally.x, tally.y);
        tallyRays.rotation += dt * (0.25 + 0.2 * tallyTier);
        tallyRays.alpha = clamp01(dd / 0.25) * (tallyTier >= 2 ? 1 : 0.75) * alpha;
        tallyRays.scale.set(0.7 + 0.3 * easeOutBack(clamp01(dd / 0.4)));
      }
      rimGlow.tint = tallyTier >= 2 ? UI.gold : 0x7dffc6;
      rimGlow.alpha = (tallyTier >= 2 ? 0.55 + 0.35 * Math.sin(time * 9) : 0.4 * (1 - clamp01(dd / 0.8))) * clamp01(dd / 0.1);
    } else {
      // The finale panel counts its score in gold from the start.
      r3Gold.visible = !!panelFinale;
      r3Val.visible = !panelFinale;
      if (panelFinale) setText(r3Gold, `+${fmt(v3)}`);
      r3Val.rotation = 0;
      row3.label.tint = 0xffffff;
      r3Glow.tint = 0x7dffc6;
      // The finale panel wears a faint gold rim the whole time.
      rimGlow.tint = UI.gold;
      rimGlow.alpha = finaleBanner && sc > 0 ? 0.25 + 0.15 * Math.sin(time * 4) : 0;
    }
  }

  function animate(b: Banner, dt: number): void {
    const t = b.t;
    const outK = clamp01((t - (b.dur - b.out)) / b.out);
    const out = easeInCubic(outK);
    if (b.kind === 'go') {
      const inK = clamp01(t / 0.16);
      const s = t < 0.16 ? 2.4 - 1.4 * easeOutCubic(inK) : 1 + 0.04 * Math.sin(t * 20) * (1 - clamp01((t - 0.16) / 0.3));
      b.glyphRoot.scale.set(s * (1 + out * 0.5));
      b.glyphRoot.alpha = clamp01(t / 0.06) * (1 - out);
      for (const g of b.glyphs) {
        g.t.position.set(g.x, g.y);
      }
      if (b.extra) {
        b.extra.rotation = t * 0.6;
        b.extra.alpha = (1 - clamp01(t / b.dur)) * clamp01(t / 0.08);
        b.extra.scale.set(0.6 + easeOutExpo(t / 0.5) * 0.6);
      }
      return;
    }
    if (b.kind === 'finale') {
      animateFinale(b, t, out, dt);
      return;
    }
    // Quick stamp-in: every glyph lands opaque within ~0.4 s, so no still
    // frame catches a half-built headline for long.
    const stagger = 0.018;
    const n = b.glyphs.length;
    for (let i = 0; i < n; i++) {
      const g = b.glyphs[i];
      const lt = t - i * stagger;
      const inK = clamp01(lt / 0.2);
      const s = lt <= 0 ? 0 : 1.5 - 0.5 * easeOutBack(inK, 1.6);
      const drop = (1 - easeOutCubic(inK)) * -18;
      const bob = Math.sin(time * 5 + i * 0.55) * 3;
      let jx = 0;
      let jy = 0;
      if (b.shake > 0) {
        jx = Math.sin(time * 61 + i * 7.3) * 2.2 * b.shake;
        jy = Math.cos(time * 53 + i * 3.1) * 2.2 * b.shake;
      }
      g.t.position.set(g.x + jx, g.y + drop + bob + jy - out * 18);
      g.t.scale.set(s * (1 + out * 0.25));
      g.t.rotation = Math.sin(time * 4 + i) * 0.045;
      g.t.alpha = clamp01(lt / 0.04) * (1 - out);
      if (b.rainbow) g.t.tint = hsv((time * 0.6 + i * 0.09) % 1, 0.35, 1);
    }
    if (b.sub) {
      const k = clamp01((t - 0.12) / 0.2);
      b.sub.alpha = k * (1 - out);
      b.sub.scale.set(0.9 + 0.1 * easeOutCubic(k));
    }
    if (b.ribbon) {
      const k = easeOutExpo(clamp01(t / 0.35));
      b.ribbon.scale.set(k, 1 - out);
      b.ribbon.alpha = clamp01(t / 0.12) * (1 - out);
    }
    if (b.rays) {
      (b.spin ?? b.rays).rotation += dt * 0.22;
      b.rays.alpha = clamp01(t / 0.12) * (1 - out);
      b.rays.scale.set(0.4 + 0.6 * easeOutBack(clamp01(t / 0.4), 1.8));
      // The glow flashes hot as the words land, then settles.
      if (b.flare) b.flare.alpha = 0.3 + 0.6 * Math.exp(-Math.max(0, t - 0.08) * 4) * clamp01(t / 0.08) + 0.06 * Math.sin(time * 4);
    }
    if (b.extra && b.kind === 'round') {
      const k = clamp01((t - 0.3) / 0.25);
      b.extra.alpha = k * (1 - out);
      b.extra.scale.set(0.8 + 0.2 * easeOutBack(k));
    }
  }

  /** ABYSS CONQUERED!: the whole headline slams in at once and is fully landed by 0.15 s. */
  function animateFinale(b: Banner, t: number, out: number, dt: number): void {
    const SLAM = 0.15;
    const k = clamp01(t / SLAM);
    const settle = t < SLAM ? 2.3 - 1.3 * easeOutCubic(k) : 1 + 0.06 * Math.sin((t - SLAM) * 28) * Math.exp(-(t - SLAM) * 6);
    const breathe = 1 + 0.012 * Math.sin(time * 3.2);
    b.glyphRoot.scale.set(b.fit * settle * breathe * (1 + out * 0.2));
    b.glyphRoot.alpha = clamp01(t / 0.035) * (1 - out);
    b.glyphRoot.rotation = t < SLAM ? -0.05 * (1 - k) : 0;
    const wave = clamp01((t - SLAM) / 0.3);
    const n = b.glyphs.length;
    for (let i = 0; i < n; i++) {
      const g = b.glyphs[i];
      g.t.position.set(g.x, g.y + Math.sin(time * 4 + i * 0.5) * 4 * wave - out * 18);
      g.t.rotation = Math.sin(time * 3 + i) * 0.03 * wave;
      g.t.scale.set(1);
      g.t.alpha = 1;
    }
    if (b.ribbon) {
      const rk = easeOutExpo(clamp01(t / 0.18));
      b.ribbon.scale.set(rk, 1 - out);
      b.ribbon.alpha = clamp01(t / 0.06) * (1 - out);
    }
    if (b.rays) {
      b.rays.rotation += dt * 0.2;
      b.rays.alpha = clamp01(t / 0.06) * (1 - out) * (0.9 + 0.1 * Math.sin(time * 3));
      b.rays.scale.set(0.3 + 0.7 * easeOutBack(clamp01(t / 0.3), 1.5));
    }
    if (b.flare) {
      const fk = t < 0.05 ? t / 0.05 : 1 - 0.6 * clamp01((t - 0.05) / 0.4);
      b.flare.alpha = 0.6 * fk * (1 - out);
      b.flare.scale.set(((ARENA.w - 120) / 256) * (1 + 0.03 * Math.sin(time * 5)), (190 / 256) * (1 + 0.05 * Math.sin(time * 4)));
    }
    if (b.shock) {
      // One quick ring with the slam, gone by ~0.28 s; it stops inside the arena.
      const sk = clamp01(t / 0.28);
      b.shock.visible = sk < 1;
      if (b.shock.visible) {
        b.shock.scale.set(0.55 + 1.05 * easeOutCubic(sk));
        b.shock.alpha = (1 - sk) * 0.9;
      }
    }
    if (b.sweep) {
      // A light sweep crosses the headline every 1.8 s.
      const p = ((t + 1.35) % 1.8) / 1.8;
      const span = b.half + 120;
      b.sweep.x = -span + p * span * 2;
      b.sweep.y = 0;
      b.sweep.alpha = (t > 0.1 ? 0.36 : 0) * Math.sin(Math.PI * p) * (1 - out);
    }
    if (b.chip) {
      const ck = clamp01((t - 0.05) / 0.16);
      b.chip.scale.set(t < 0.05 ? 0 : easeOutBack(ck, 2.4) * (1 + 0.02 * Math.sin(time * 5)));
      b.chip.alpha = clamp01((t - 0.05) / 0.05) * (1 - out);
      b.chip.rotation = Math.sin(time * 2.2) * 0.012;
    }
    if (b.flourish) {
      const fk = clamp01((t - 0.08) / 0.18);
      b.flourish.scale.set(easeOutCubic(fk), 1);
      b.flourish.alpha = fk * (1 - out) * (0.85 + 0.15 * Math.sin(time * 6));
    }
    if (b.sub) {
      const sk = clamp01((t - 0.1) / 0.14);
      b.sub.alpha = sk * (1 - out);
      b.sub.scale.set(0.85 + 0.15 * easeOutBack(sk, 2));
    }
  }

  function reset(): void {
    clearAll();
    introRound = -1;
    readyShown = false;
    clearedCount = 0;
    lastClearRound = -1;
  }

  return { update, reset };
}

function hsv(h: number, s: number, v: number): number {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    default: r = v; g = p; b = q;
  }
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}
