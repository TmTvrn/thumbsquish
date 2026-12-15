/**
 * src/render/actors/voltz.ts — Voltz, the electric eel, drawn as the S-coiled
 * eel of its portrait card: a fat violet tube wound into an upright S (head
 * on top, facing forward), a scalloped frill along the outside of each loop,
 * a leaf-shaped tail paddle at the bottom, yellow electric spots, and a big
 * grinning head with a toothy smile.
 *
 * Swimming: a travelling wave ripples down the S and the tail paddles.
 * Push wind-up: the S winds tighter (a trembling spring) while bright
 * yellow lightning wraps around the whole coil and arcs jump across its
 * loops. Pop wind-up: a dead-still pause, then one snap of the jaws.
 * Idle: a small spark now and then (its yellow electric accent).
 *
 * The tube is shaded like the card's 3-D render: stacked strokes (ink
 * outline, shade, base, light, specular) shifted toward the light, tapered
 * toward the tail in a few pieces. Drawn facing +x.
 */

import { Container, Graphics, GraphicsContext, Sprite } from 'pixi.js';
import { Eye } from './eye';
import { Dyn, RIM_COLOR, RIM_W, bodyGrad, ellipsePts, follow, frac, glowTexture, grad, hash01, lerp, mix, polyline, rimAlpha, smooth, smoothClosed } from './paint';
import type { FishArt, FishPose } from './types';

const C = {
  light: 0xc3a6ff,
  base: 0x8a63d2,
  shade: 0x5b3aa6,
  spec: 0xf3ecff,
  frill: 0xa888ec,
  frillDark: 0x6c4bc0,
  ink: 0x1d0b45,
  spot: 0xffe04f,
  zap: 0xffe23d,
};

/** Spine samples from the neck (0) to the tail tip (M-1). */
const M = 34;
/** S geometry: loop radii and figure offset (art space, px). */
const RX = 11.5;
const RY = 9.5;
const OX = -0.5;
const OY = 1.5;
/** Tube half-width along the body (tapers in the tail). */
const W0 = 5.7;
/** Spine fraction where each section ends: upper loop, lower loop, tail stub. */
const U_A = 0.41;
const U_B = 0.9;
/** Angle swept by the lower loop (from its top, round the front, to the back). */
const LOWER = Math.PI * 1.12;
/** Tail pieces for the tapered strokes (start index of each piece). */
const PIECES = [0, 19, 23, 26, 29, 31, M - 1];

let ctxs: Record<string, GraphicsContext> | null = null;

function contexts(): Record<string, GraphicsContext> {
  if (ctxs) return ctxs;
  const frillFill = grad([
    [0, C.frill],
    [1, C.frillDark],
  ]);
  const head = new GraphicsContext();
  // Crest frill on the back of the head.
  const crestPath = (g: GraphicsContext) => g.moveTo(-4, -6).quadraticCurveTo(-1, -15, 5, -13.5).quadraticCurveTo(8, -17, 12, -10.5).lineTo(11, -6).closePath();
  const hpecPath = (g: GraphicsContext) => g.moveTo(1, 5).quadraticCurveTo(-6, 9, -7.5, 14.5).quadraticCurveTo(-1, 13.5, 4, 8.5).closePath();
  crestPath(head);
  head.fill(frillFill).stroke({ width: 2.2, color: C.ink, join: 'round' });
  // Pectoral fin behind the jaw.
  hpecPath(head);
  head.fill(frillFill).stroke({ width: 2, color: C.ink, join: 'round' });
  const pts = ellipsePts(8.5, 0.3, 14, 9.8, 28, (x, y) => {
    // Blunt, slightly flattened snout; fuller cheeks.
    const f = Math.max(0, (x - 8.5) / 14);
    return [x + f * f * 2.2, y * (1 - f * 0.3) + f * 1.4];
  });
  smoothClosed(head, pts);
  // Light sticker rim behind the head (white; the rim container tints it).
  const rimStroke = { width: RIM_W, color: 0xffffff, join: 'round' as const };
  const headRim = new GraphicsContext();
  crestPath(headRim).fill(0xffffff).stroke(rimStroke);
  hpecPath(headRim).fill(0xffffff).stroke(rimStroke);
  smoothClosed(headRim, pts).fill(0xffffff).stroke(rimStroke);
  head.fill(bodyGrad(0xd2bcff, 0x9670e2, C.shade, 0.5)).stroke({ width: 3, color: C.ink, join: 'round' });
  // Rim light along the top of the head, cheek gloss, bounce light.
  head.moveTo(-1.5, -6.5).quadraticCurveTo(8, -11.5, 18, -6).stroke({ width: 2.2, color: 0xf4eeff, alpha: 0.8, cap: 'round' });
  head.ellipse(4, -4.5, 5, 2.3).fill({ color: 0xffffff, alpha: 0.5 });
  head.moveTo(1, 7.5).quadraticCurveTo(9, 10.6, 17, 7).stroke({ width: 1.6, color: 0xb8f4ff, alpha: 0.4, cap: 'round' });
  // Grin with a row of little teeth.
  head.moveTo(9, 3.2).quadraticCurveTo(16, 6.6, 23, 1.2).stroke({ width: 2, color: C.ink, cap: 'round' });
  for (const [x, y, s] of [[13.2, 4.4, 1.2], [16.4, 4.8, 1.25], [19.6, 3.8, 1.1]] as const) {
    head.moveTo(x - s, y).lineTo(x, y + s * 2.1).lineTo(x + s, y - 0.2).closePath().fill(0xffffff).stroke({ width: 0.9, color: C.ink, join: 'round' });
  }
  head.circle(21.2, -2.6, 1).fill(C.ink);
  // Electric cheek spot.
  head.circle(3, 1.5, 1.7).fill({ color: C.ink, alpha: 0.3 }).circle(3, 1.5, 1.2).fill(C.spot);

  const mouth = new GraphicsContext();
  mouth.moveTo(9.5, 0).quadraticCurveTo(16, 8, 23, 0).quadraticCurveTo(16, 2.8, 9.5, 0).closePath();
  mouth.fill(0x3a0f2a).stroke({ width: 1.5, color: C.ink, join: 'round' });
  mouth.moveTo(13, 1.7).lineTo(14.1, 4.4).lineTo(15.2, 2).closePath().fill(0xffffff);
  mouth.moveTo(17.6, 1.6).lineTo(18.6, 3.9).lineTo(19.6, 1.4).closePath().fill(0xffffff);

  // Leaf-shaped tail paddle pointing along +x from its root.
  const tail = new GraphicsContext();
  const tailPath = (g: GraphicsContext) => g.moveTo(-2, 0).quadraticCurveTo(3, -7, 11, -4.5).quadraticCurveTo(14.5, -1, 11, 3.2).quadraticCurveTo(4, 6.2, -2, 0).closePath();
  tailPath(tail);
  const tailRim = new GraphicsContext();
  tailPath(tailRim).fill(0xffffff).stroke(rimStroke);
  tail.fill(frillFill).stroke({ width: 2.2, color: C.ink, join: 'round' });
  tail.moveTo(1, -0.6).lineTo(9.5, -2.4).moveTo(1, 0.6).lineTo(9, 1.7).stroke({ width: 1, color: C.ink, alpha: 0.35, cap: 'round' });
  tail.moveTo(2, -2.5).quadraticCurveTo(6, -4.6, 10, -3.6).stroke({ width: 1.3, color: 0xe2d6ff, alpha: 0.6, cap: 'round' });

  ctxs = { head, mouth, tail, headRim, tailRim };
  frill = frillFill;
  return ctxs;
}

let frill: ReturnType<typeof grad>;

export class VoltzArt implements FishArt {
  readonly root = new Container();
  readonly mouthX = 22;
  private readonly body = new Graphics();
  /** Light sticker rim behind the whole eel (body redrawn with the tube; head and tail follow their parts). */
  private readonly rim = new Container();
  private readonly bodyRim = new Graphics();
  private readonly headRim: Graphics;
  private readonly tailRim: Graphics;
  private readonly tail: Graphics;
  private readonly head = new Container();
  private readonly mouth: Graphics;
  private readonly eye: Eye;
  private readonly zap: Dyn;
  private readonly glows: Sprite[] = [];
  private readonly sx = new Float32Array(M);
  private readonly sy = new Float32Array(M);
  private readonly nx = new Float32Array(M);
  private readonly ny = new Float32Array(M);
  private readonly w = new Float32Array(M);
  /** +1 / -1: which side of the spine is the outside of its loop. */
  private readonly out = new Float32Array(M);
  // Reused path buffers (no per-frame allocation).
  private readonly pa: number[] = [];
  private readonly zp: number[] = [];
  /** Body cache: last rebuild time and the inputs it was built from. */
  private builtT = -1e9;
  private builtCoil = -1;
  private builtCrackle = -1;
  private builtFlat = -1;
  private cx = 0;
  private cy = 0;

  constructor() {
    const c = contexts();
    const headG = new Graphics(c.head);
    this.mouth = new Graphics(c.mouth);
    this.mouth.pivot.set(9.5, 1);
    this.mouth.position.set(9.5, 2.2);
    this.eye = new Eye({ r: 5.7, ink: C.ink, lid: 0xa685ea, brow: 8, browColor: C.ink, iris: 0x2a1b47, irisK: 0.6 });
    this.eye.root.position.set(9.5, -3);
    this.head.addChild(headG, this.mouth, this.eye.root);
    this.tail = new Graphics(c.tail);
    this.zap = new Dyn(new Graphics());
    for (let i = 0; i < 2; i++) {
      const s = new Sprite(glowTexture());
      s.anchor.set(0.5);
      s.tint = C.zap;
      s.blendMode = 'add';
      s.alpha = 0;
      this.glows.push(s);
    }
    this.headRim = new Graphics(c.headRim);
    this.tailRim = new Graphics(c.tailRim);
    this.rim.addChild(this.bodyRim, this.tailRim, this.headRim);
    this.rim.tint = RIM_COLOR.voltz;
    this.root.addChild(this.glows[0], this.rim, this.tail, this.body, this.head, this.zap.g, this.glows[1]);
  }

  pose(p: FishPose): void {
    const coil = p.coil;
    // Rebuilding the tube is the expensive part: calm states rebuild at
    // 30 Hz, squished freezes, and any change of coil / crackle / flatness
    // forces a rebuild.
    const stale =
      Math.abs(coil - this.builtCoil) > 0.01 || Math.abs(p.crackle - this.builtCrackle) > 0.03 || Math.abs(p.flat - this.builtFlat) > 0.01;
    if (stale || p.lod <= 0 || p.t - this.builtT >= p.lod || p.t < this.builtT) {
      this.builtT = p.t;
      this.builtCoil = coil;
      this.builtCrackle = p.crackle;
      this.builtFlat = p.flat;
      this.buildSpine(p);
      this.buildBody(p);
    }
    const { sx, sy } = this;

    // Head sits on the neck, nose along the neck's direction (forward), and
    // turns toward a vertical push / facing.
    const tx = sx[0] - sx[2], ty = sy[0] - sy[2];
    this.head.position.set(sx[0] - 1.5, sy[0]);
    this.head.rotation = Math.atan2(ty, tx) * 0.6 + p.headTurn - coil * 0.1;
    this.mouth.scale.y = Math.max(0.02, p.mouth);
    this.mouth.visible = p.mouth > 0.04;
    this.eye.set(p.eye, p.lookX, p.lookY, p.lidTop, p.lidBot, p.angry * 0.5 - p.worry * 0.4, p.worry * 2, p.t, p.rage);

    // Tail paddle on the tail tip, along the tail's direction, sculling.
    const e = M - 1;
    const ttx = sx[e] - sx[e - 2], tty = sy[e] - sy[e - 2];
    this.tail.position.set(sx[e], sy[e]);
    this.tail.rotation = Math.atan2(tty, ttx) + Math.sin(p.wag) * (0.18 + 0.3 * p.swim) * (1 - coil);
    this.tail.scale.set(1, 1 - p.flat * 0.4);
    this.rim.alpha = rimAlpha(p.dark, p.flat);
    follow(this.headRim, this.head);
    follow(this.tailRim, this.tail);

    // Lightning.
    const cr = p.crackle;
    this.glows[0].visible = this.glows[1].visible = cr > 0.02;
    if (cr > 0.02) {
      // Crackling aura: a hot yellow field around the whole coil.
      const pulse = 0.75 + 0.25 * Math.sin(p.t * 40) * Math.sin(p.t * 23);
      this.glows[0].position.set(this.cx, this.cy);
      this.glows[0].width = 104 * (0.6 + 0.4 * cr);
      this.glows[0].height = 112 * (0.6 + 0.4 * cr);
      this.glows[0].alpha = 0.85 * cr * pulse;
      this.glows[1].position.set(sx[0] + 8, sy[0]);
      this.glows[1].width = this.glows[1].height = 44;
      this.glows[1].alpha = 0.55 * cr * pulse;
    }
    const frame = Math.floor(p.t * 22);
    // Idle accent: now and then one small spark flickers off the body.
    const idle = cr <= 0.02 && p.flat < 0.5 && p.eye !== 'closed' && frac(p.t * 0.75) < 0.09;
    const key = cr > 0.02 ? frame * 16 + Math.round(cr * 8) : idle ? -2 - (Math.floor(p.t * 0.75) % 64) * 4 - (frame % 2) : -1;
    this.zap.draw(key, (z) => {
      if (cr > 0.02) this.drawLightning(z, cr, frame);
      else if (idle) {
        // One short spark at a pseudo-random spot on the outside of a loop.
        const seed = Math.floor(p.t * 0.75);
        const i0 = 4 + Math.floor(hash01(seed * 3.1) * (M - 10));
        this.bolt(z, i0, this.out[i0], 6 + hash01(seed) * 4, seed * 5.3 + (frame % 2), 3.6, 2.2, 0.9);
      }
    });
  }

  /** Spine of the S: neck at the top, upper loop, lower loop, tail stub. */
  private buildSpine(p: FishPose): void {
    const { sx, sy, nx, ny, w, out } = this;
    const coil = p.coil;
    const ry = RY * (1 - coil * 0.1) * (1 + 0.025 * Math.sin(p.wag * 0.5));
    const rx = RX * (1 - coil * 0.04);
    const tremble = Math.sin(p.t * 64) * 0.9 * coil;
    for (let i = 0; i < M; i++) {
      const u = i / (M - 1);
      let x: number, y: number, o: number;
      if (u <= U_A) {
        // Upper loop: from the top (neck) round the back to the middle.
        const a = -Math.PI / 2 - Math.PI * (u / U_A);
        x = Math.cos(a) * rx;
        y = -ry + Math.sin(a) * ry;
        o = 1;
      } else if (u <= U_B) {
        // Lower loop: from the middle round the front to the bottom-back.
        const a = -Math.PI / 2 + LOWER * ((u - U_A) / (U_B - U_A));
        x = Math.cos(a) * rx;
        y = ry + Math.sin(a) * ry;
        o = 1;
      } else {
        // Tail stub: carries on from the end of the lower loop, curling up.
        const a = -Math.PI / 2 + LOWER;
        const k = (u - U_B) / (1 - U_B);
        const ex = Math.cos(a) * rx, ey = ry + Math.sin(a) * ry;
        const dx = -Math.sin(a), dy = Math.cos(a);
        x = ex + dx * k * 5.5 - k * k * 1;
        y = ey + dy * k * 5.5 - k * k * 2;
        o = 1;
      }
      sx[i] = x + OX;
      sy[i] = y + OY;
      out[i] = o;
      w[i] = W0 * (1 + coil * 0.08) * (1 - smooth(0.56, 1, u) * 0.74);
    }
    // Normals, then the travelling swim wave along them (stronger to the tail).
    this.normals();
    const amp = (0.7 + 1.7 * p.swim) * (1 - coil * 0.8) * (1 - p.flat * 0.8);
    for (let i = 1; i < M; i++) {
      const u = i / (M - 1);
      const d = Math.sin(p.wag - u * 7.5) * amp * (0.25 + 0.75 * u) + (i % 2 === 0 ? tremble : -tremble) * 0.5;
      sx[i] += nx[i] * d;
      sy[i] += ny[i] * d;
    }
    this.normals();
    // Outside of each loop: the normal side pointing away from its centre.
    for (let i = 0; i < M; i++) {
      const u = i / (M - 1);
      const ccy = (u <= U_A ? -ry : ry) + OY;
      const dx = sx[i] - OX, dy = sy[i] - ccy;
      out[i] = nx[i] * dx + ny[i] * dy >= 0 ? 1 : -1;
    }
    this.cx = OX + 1;
    this.cy = OY;
  }

  private normals(): void {
    const { sx, sy, nx, ny } = this;
    for (let i = 0; i < M; i++) {
      const a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1);
      const tx = sx[b] - sx[a], ty = sy[b] - sy[a];
      const l = Math.hypot(tx, ty) || 1;
      nx[i] = -ty / l;
      ny[i] = tx / l;
    }
  }

  /** Frill on the outside of each loop, then the shaded tube, then the electric spots. */
  private buildBody(p: FishPose): void {
    const { sx, sy, nx, ny, w, out, pa } = this;
    const g = this.body;
    g.clear();
    const rg = this.bodyRim;
    rg.clear();
    const fold = 1 - p.flat * 0.6;
    // Scalloped frill along the outside of each loop (behind the tube).
    for (const [i0, i1] of [
      [2, 13],
      [17, 29],
    ] as const) {
      pa.length = 0;
      for (let i = i0; i <= i1; i++) {
        const s = (i - i0) / (i1 - i0);
        const h = (2.2 + 1.5 * (0.5 + 0.5 * Math.sin(i * 1.9 - p.t * 9))) * Math.sin(Math.PI * s) * fold + 0.4;
        const o = out[i];
        pa.push(sx[i] + nx[i] * o * (w[i] + h + 1), sy[i] + ny[i] * o * (w[i] + h + 1));
      }
      for (let i = i1; i >= i0; i--) pa.push(sx[i] + nx[i] * out[i] * w[i] * 0.2, sy[i] + ny[i] * out[i] * w[i] * 0.2);
      smoothClosed(g, pa);
      g.fill(frill).stroke({ width: 2, color: C.ink, join: 'round' });
      smoothClosed(rg, pa).fill(0xffffff).stroke({ width: RIM_W, color: 0xffffff, join: 'round' });
    }
    // Rim band round the tube (white, tinted by the rim container).
    this.tube(rg, 1.7 + RIM_W * 0.35, 1, 0, 0, 0xffffff, 1);
    // Shaded tube: ink outline, shade, base, light, specular; the lighter
    // passes shift toward the light (upper left) and narrow, so the tube
    // reads round from any angle.
    this.tube(g, 1.7, 1, 0, 0, C.ink, 1);
    this.tube(g, 0, 1, 0, 0, C.shade, 1);
    this.tube(g, 0, 0.8, -0.12, -0.17, C.base, 1);
    this.tube(g, 0, 0.44, -0.29, -0.43, C.light, 1);
    if (!p.low) this.tube(g, 0, 0.13, -0.38, -0.56, C.spec, 0.85);
    if (p.crackle > 0.3) {
      // Electrified rim: flickers on the outline while the coil charges.
      const fl = 0.6 + 0.4 * Math.sin(p.t * 47) * Math.sin(p.t * 31);
      this.edge(g, smooth(0.3, 0.9, p.crackle) * fl);
    }
    // Electric organ spots along the side: glow brighter with the crackle.
    const spot = mix(0xf6e9a0, C.spot, 0.5 + p.crackle * 0.5);
    for (let i = 3; i < M - 6; i += 3) {
      const r = 1.15 + p.crackle * 0.8;
      const o = out[i];
      const cx = sx[i] - nx[i] * o * w[i] * 0.35, cy = sy[i] - ny[i] * o * w[i] * 0.35;
      g.circle(cx, cy, r + 0.8).fill({ color: C.ink, alpha: 0.3 });
      g.circle(cx, cy, r).fill(spot);
    }
  }

  /**
   * One pass of the tube: the spine stroked piece by piece (the tail pieces
   * narrower), width = 2·w·k + extra, shifted by (fx, fy)·w.
   */
  private tube(g: Graphics, extra: number, k: number, fx: number, fy: number, color: number, alpha: number): void {
    const { sx, sy, w, pa } = this;
    for (let p = 0; p < PIECES.length - 1; p++) {
      const a = PIECES[p], b = PIECES[p + 1];
      const wm = w[Math.min(M - 1, (a + b) >> 1)];
      const ww = Math.max(0.5, 2 * wm * k + extra * 2);
      pa.length = 0;
      for (let i = a; i <= b; i++) pa.push(sx[i] + fx * w[i], sy[i] + fy * w[i]);
      polyline(g, pa).stroke({ width: ww, color, alpha, cap: 'round', join: 'round' });
    }
  }

  /** Yellow electric edge running along both sides of the tube. */
  private edge(g: Graphics, a: number): void {
    const { sx, sy, nx, ny, w, pa } = this;
    for (const side of [-1, 1]) {
      pa.length = 0;
      for (let i = 1; i < M - 3; i++) pa.push(sx[i] + nx[i] * side * (w[i] + 0.9), sy[i] + ny[i] * side * (w[i] + 0.9));
      polyline(g, pa).stroke({ width: 1.5, color: C.zap, alpha: a, cap: 'round', join: 'round' });
    }
  }

  /** A short jagged bolt jumping off the tube at spine index i0. */
  private bolt(z: Graphics, i0: number, side: number, len: number, seed: number, w0: number, w1: number, w2: number): void {
    const { sx, sy, nx, ny, w, zp } = this;
    let x = sx[i0] + nx[i0] * w[i0] * side, y = sy[i0] + ny[i0] * w[i0] * side;
    zp.length = 0;
    zp.push(x, y);
    const segs = 4;
    for (let k = 1; k <= segs; k++) {
      const j = (k % 2 === 0 ? 1 : -1) * (2.2 + hash01(seed + k * 1.9) * 2.6);
      x += nx[i0] * side * (len / segs) - ny[i0] * j;
      y += ny[i0] * side * (len / segs) + nx[i0] * j;
      zp.push(x, y);
    }
    zapStroke(z, zp, w0, w1, w2);
  }

  private nearestX(i0: number, i1: number, x: number): number {
    let best = i0;
    for (let i = i0 + 1; i <= i1; i++) if (Math.abs(this.sx[i] - x) < Math.abs(this.sx[best] - x)) best = i;
    return best;
  }

  /** Push wind-up: lightning wrapped round the whole coil + arcs across its loops. */
  private drawLightning(z: Graphics, cr: number, frame: number): void {
    const { sx, sy, w, zp } = this;
    const cx = this.cx, cy = this.cy;
    // Wrapping arcs: jagged broken ellipses spinning around the S.
    const rings = cr > 0.55 ? 2 : 1;
    for (let ring = 0; ring < rings; ring++) {
      const rx = 26 + ring * 4 + cr * 2, ry = 29 + ring * 2;
      const pieces = cr > 0.55 ? 3 : 2;
      for (let pc = 0; pc < pieces; pc++) {
        const a0 = (pc / pieces) * Math.PI * 2 + frame * (0.55 + ring * 0.2) * (ring % 2 === 0 ? 1 : -1) + hash01(frame + pc + ring * 9) * 0.4;
        const span = 1.15 + hash01(frame * 1.7 + pc) * 0.45;
        zp.length = 0;
        const SEG = 8;
        for (let k = 0; k <= SEG; k++) {
          const a = a0 + (span * k) / SEG;
          const j = k === 0 || k === SEG ? 0 : (k % 2 === 0 ? 1 : -1) * (1.6 + hash01(frame * 3.1 + pc * 7 + k + ring) * 2.8);
          zp.push(cx + Math.cos(a) * (rx + j), cy + Math.sin(a) * (ry + j));
        }
        zapStroke(z, zp, 6, 3.4, 1.4);
      }
    }
    // Arcs jumping across the holes of both loops: top pass ↔ middle pass
    // and middle pass ↔ bottom pass, flickering from side to side.
    const jumps = cr > 0.4 ? 2 : 1;
    for (let jmp = 0; jmp < jumps; jmp++) {
      const x = OX + (hash01(frame * 1.3 + jmp) - 0.5) * 9;
      const a = jmp === 0 ? this.nearestX(0, 4, x) : this.nearestX(11, 17, x);
      const b = jmp === 0 ? this.nearestX(11, 17, x) : this.nearestX(24, 30, x);
      const x0 = sx[a], y0 = sy[a] + w[a];
      const x1 = sx[b], y1 = sy[b] - w[b];
      zp.length = 0;
      const SEG = 5;
      for (let k = 0; k <= SEG; k++) {
        const u = k / SEG;
        const j = k === 0 || k === SEG ? 0 : (k % 2 === 0 ? 1 : -1) * (1.5 + hash01(frame * 2.3 + jmp * 5 + k) * 2.5);
        zp.push(lerp(x0, x1, u) + j, lerp(y0, y1, u));
      }
      zapStroke(z, zp, 5.4, 3, 1.2);
    }
    // Short bolts off the outside of the loops.
    const bolts = cr > 0.6 ? 4 : 2;
    for (let b = 0; b < bolts; b++) {
      const seed = frame * 7.13 + b * 3.7;
      const i0 = 3 + Math.floor(((b + hash01(seed) * 0.8) / bolts) * (M - 9));
      this.bolt(z, i0, this.out[i0], (7 + hash01(seed + 2) * 6) * (0.6 + cr * 0.5), seed, 5, 3, 1.2);
    }
  }
}

/** Dark halo, yellow core, white-hot centre. */
function zapStroke(z: Graphics, pts: number[], w0: number, w1: number, w2: number): void {
  polyline(z, pts).stroke({ width: w0, color: 0x3a1d00, alpha: 0.35, join: 'round', cap: 'round' });
  polyline(z, pts).stroke({ width: w1, color: C.zap, alpha: 1, join: 'miter', cap: 'round' });
  polyline(z, pts).stroke({ width: w2, color: 0xffffff, alpha: 1, join: 'miter', cap: 'round' });
}
