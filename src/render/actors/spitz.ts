/**
 * src/render/actors/spitz.ts — Spitz, the pufferish shark: a chubby slate
 * body with a white belly, shark fins, a smug half-lidded squint and pursed
 * lips. Charging a trap bubble puffs the cheeks and body, pops little
 * spines out and rounds the lips into an "O" with a bubble forming inside.
 * Drawn facing +x.
 */

import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { Eye } from './eye';
import { RIM_COLOR, RIM_W as RIM_BASE, arcStroke, bodyGrad, ellipsePts, grad, rimAlpha, smoothClosed } from './paint';
import type { FishArt, FishPose } from './types';

const C = {
  top: 0xa9caee,
  base: 0x6a91bb,
  dark: 0x456b94,
  fin: 0x5a80aa,
  ink: 0x0c1a2c,
  belly: 0xeef4f7,
  bellyShade: 0xc3d2df,
  lid: 0x7f9fbf,
  blush: 0xff9aa8,
  /** Light rim in the kind colour (separates the slate body from dark floors). */
  rim: RIM_COLOR.spitz,
};
/** Rim stroke width: Spitz's slate body sits among grey bubbles, so its band is the widest (~4 px of light). */
const RIM_W = RIM_BASE + 1.5;

let ctxs: Record<string, GraphicsContext> | null = null;

/** Body ball radii (round like the portrait, a shade longer than tall). */
const BR = { x: 21.5, y: 19.5 };

function contexts(): Record<string, GraphicsContext> {
  if (ctxs) return ctxs;
  const finFill = grad([
    [0, 0x86aad4],
    [1, 0x41618a],
  ]);
  const tail = new GraphicsContext();
  tail.moveTo(0, -5).quadraticCurveTo(-7, -9, -11, -17.5).quadraticCurveTo(-8, -4, -9, 0).quadraticCurveTo(-8, 6, -10.5, 15.5).quadraticCurveTo(-6, 7, 0, 5).closePath();
  tail.fill(finFill).stroke({ width: 3, color: C.ink, join: 'round' });
  const tailRim = new GraphicsContext();
  tailRim.moveTo(0, -5).quadraticCurveTo(-7, -9, -11, -17.5).quadraticCurveTo(-8, -4, -9, 0).quadraticCurveTo(-8, 6, -10.5, 15.5).quadraticCurveTo(-6, 7, 0, 5).closePath();
  tailRim.stroke({ width: RIM_W, color: C.rim, join: 'round' });

  const dorsal = new GraphicsContext();
  dorsal.moveTo(-10, -14).quadraticCurveTo(-5, -23, 0, -30).quadraticCurveTo(2.5, -21, 9, -15).closePath();
  dorsal.fill(finFill).stroke({ width: 3, color: C.ink, join: 'round' });
  const dorsalRim = new GraphicsContext();
  dorsalRim.moveTo(-10, -14).quadraticCurveTo(-5, -23, 0, -30).quadraticCurveTo(2.5, -21, 9, -15).closePath();
  dorsalRim.stroke({ width: RIM_W, color: C.rim, join: 'round' });
  dorsal.moveTo(-4, -18).quadraticCurveTo(-2, -23, -0.5, -26.5).stroke({ width: 1.3, color: 0xdbe9ff, alpha: 0.5, cap: 'round' });

  const spikes = new GraphicsContext();
  for (let i = 0; i < 13; i++) {
    const a = -Math.PI * 0.95 + (i / 12) * Math.PI * 1.9;
    const cx = Math.cos(a) * (BR.x - 2), cy = Math.sin(a) * (BR.y - 3) + 1;
    const ox = Math.cos(a) * 6.5, oy = Math.sin(a) * 6.5;
    const px = -Math.sin(a) * 2.4, py = Math.cos(a) * 2.4;
    spikes.moveTo(cx + px, cy + py).lineTo(cx + ox, cy + oy).lineTo(cx - px, cy - py).closePath();
  }
  spikes.fill(0xf2f7fb).stroke({ width: 1.7, color: C.ink, join: 'round' });

  const body = new GraphicsContext();
  const pts = ellipsePts(0, 0, BR.x, BR.y, 30, (x, y) => {
    // Blunt rounded snout, tapering rump.
    const f = x > 0 ? 1 - (x / BR.x) * 0.1 : 1 + (x / BR.x) * 0.18;
    return [x, y * f];
  });
  smoothClosed(body, pts);
  const bodyRim = new GraphicsContext();
  smoothClosed(bodyRim, pts);
  bodyRim.fill(C.rim).stroke({ width: RIM_W, color: C.rim, join: 'round' });
  body.fill(bodyGrad(C.top, C.base, C.dark, 0.5)).stroke({ width: 3.3, color: C.ink, join: 'round' });
  // White belly.
  body.moveTo(-17.5, 6.5).quadraticCurveTo(0, 1.5, 21, 4.5).quadraticCurveTo(15, 19.6, 0, 19.6).quadraticCurveTo(-12.5, 18.5, -17.5, 6.5).closePath();
  body.fill(grad([
    [0, C.belly],
    [1, C.bellyShade],
  ]));
  arcStroke(body, 0, 0, BR.x - 1.8, BR.y - 1.6, Math.PI * 0.25, Math.PI * 0.8, 1.8, 0xa8f2ff, 0.45);
  // Top spots, gills, highlight.
  for (const [x, y, r] of [[-8, -11.5, 1.5], [-2.5, -14, 1.3], [-13, -6.5, 1.2], [3, -14.5, 1.1], [-6.5, -6, 1.1], [-15, -1, 1]] as const) {
    body.circle(x, y, r).fill({ color: 0x3e5a76, alpha: 0.55 });
  }
  for (let i = 0; i < 2; i++) arcStroke(body, 1 - i * 4, 1, 5.6, 6, -0.95, 0.95, 1.4, C.ink, 0.45);
  // Crisp rim light along the top edge.
  arcStroke(body, 0, 0, BR.x - 2.5, BR.y - 2.6, Math.PI * 1.08, Math.PI * 1.6, 2.6, 0xf2f8ff, 0.8);
  body.ellipse(-6.5, -10.5, 5.2, 2.4).fill({ color: 0xffffff, alpha: 0.55 });

  const cheek = new GraphicsContext();
  cheek.circle(0, 0, 7.6).fill(bodyGrad(0xbcd6f2, 0x8db0d8, 0x6488b4, 0.5)).stroke({ width: 2.3, color: C.ink });
  cheek.ellipse(-0.5, 2, 4.2, 2.4).fill({ color: C.blush, alpha: 0.65 });
  cheek.ellipse(-2, -3.2, 2.9, 1.4).fill({ color: 0xffffff, alpha: 0.5 });

  const pec = new GraphicsContext();
  pec.moveTo(0, 0).quadraticCurveTo(-6, 12, -14, 13).quadraticCurveTo(-8.5, 3.5, 0, 0).closePath();
  pec.fill(finFill).stroke({ width: 2.4, color: C.ink, join: 'round' });
  const pecRim = new GraphicsContext();
  pecRim.moveTo(0, 0).quadraticCurveTo(-6, 12, -14, 13).quadraticCurveTo(-8.5, 3.5, 0, 0).closePath();
  pecRim.stroke({ width: RIM_W - 1, color: C.rim, join: 'round' });

  const lips = new GraphicsContext();
  lips.ellipse(0, 0, 3.7, 3.2).fill(0xb87c8e).stroke({ width: 1.8, color: C.ink });
  lips.ellipse(0.5, 0, 1.6, 1.5).fill(0x3b1424);

  const spit = new GraphicsContext();
  spit.circle(0, 0, 4.2).fill({ color: 0xc0f7ff, alpha: 0.5 }).stroke({ width: 1.4, color: 0x0a5a6e, alpha: 0.9 });
  spit.circle(-1.3, -1.3, 1.1).fill({ color: 0xffffff, alpha: 0.95 });

  ctxs = { tail, dorsal, spikes, body, cheek, pec, lips, spit, tailRim, dorsalRim, bodyRim, pecRim };
  return ctxs;
}

export class SpitzArt implements FishArt {
  readonly root = new Container();
  readonly mouthX = 25;
  private readonly tail: Graphics;
  private readonly dorsal: Graphics;
  private readonly spikes: Graphics;
  private readonly puff = new Container();
  private readonly cheek: Graphics;
  private readonly pec: Graphics;
  private readonly lips: Graphics;
  private readonly spit: Graphics;
  private readonly eye: Eye;
  /** Light outline behind every part (follows their transforms). */
  private readonly rim = new Container();
  private readonly tailRim: Graphics;
  private readonly dorsalRim: Graphics;
  private readonly bodyRim: Graphics;
  private readonly pecRim: Graphics;

  constructor() {
    const c = contexts();
    this.tail = new Graphics(c.tail);
    this.tail.position.set(-19, 1);
    this.dorsal = new Graphics(c.dorsal);
    this.dorsal.pivot.set(-1, -14);
    this.dorsal.position.set(-1, -14);
    this.spikes = new Graphics(c.spikes);
    const body = new Graphics(c.body);
    this.cheek = new Graphics(c.cheek);
    this.pec = new Graphics(c.pec);
    this.pec.position.set(-3, 9.5);
    this.lips = new Graphics(c.lips);
    this.lips.position.set(22.5, 3.5);
    this.spit = new Graphics(c.spit);
    this.eye = new Eye({ r: 6.3, ink: C.ink, lid: C.lid, brow: 10.5, browColor: C.ink, iris: 0x1c2735, irisK: 0.58 });
    this.eye.root.position.set(10, -5);
    this.puff.addChild(this.spikes, body, this.cheek, this.lips, this.spit, this.eye.root);
    this.tailRim = new Graphics(c.tailRim);
    this.dorsalRim = new Graphics(c.dorsalRim);
    this.bodyRim = new Graphics(c.bodyRim);
    this.pecRim = new Graphics(c.pecRim);
    this.rim.addChild(this.tailRim, this.dorsalRim, this.bodyRim, this.pecRim);
    this.root.addChild(this.rim, this.tail, this.dorsal, this.puff, this.pec);
  }

  pose(p: FishPose): void {
    const ch = p.charge;
    const amp = 0.14 + 0.3 * p.swim;
    this.tail.rotation = Math.sin(p.wag) * amp * (1 - ch * 0.5);
    this.dorsal.rotation = Math.sin(p.wag - 1) * 0.05 * p.swim;
    // Squished: the tall dorsal folds flat, the tail tucks in.
    this.dorsal.scale.set(1 + p.flat * 0.15, 1 - p.flat * 0.65);
    this.tail.scale.y = 1 - p.flat * 0.35;
    this.pec.rotation = Math.sin(p.wag * 1.2 + 1) * (0.2 + 0.3 * p.swim) - ch * 0.4;
    // Charging puffs the ball up (kept inside its cell) and pops the spines.
    const tremble = ch > 0.4 ? Math.sin(p.t * 70) * 0.02 * ch : 0;
    this.puff.scale.set(1 + ch * 0.16 + tremble, 1 + ch * 0.22 - tremble);
    this.spikes.scale.set(0.82 + ch * 0.3);
    this.spikes.visible = ch > 0.03;
    this.cheek.scale.set(1 + ch * 0.7);
    this.cheek.position.set(14 + ch * 1.5, 6.5 + ch * 0.5);
    // Lips: pursed pout at rest, round "O" when spitting, chatter when chasing.
    const o = Math.max(ch, p.mouth * 0.7);
    this.lips.scale.set(1 + o * 0.35, 1 + o * 0.6);
    this.spit.visible = ch > 0.45;
    this.spit.scale.set(Math.min(1, (ch - 0.45) * 2.2));
    this.spit.position.set(25.5 + ch * 2, 3.5);
    // Light rim: a near-solid pale-blue sticker band on every floor (the slate
    // body would otherwise sink into grey bubbles and dark floors).
    const rimA = rimAlpha(p.dark, p.flat, true);
    this.rim.visible = rimA > 0.03;
    if (this.rim.visible) {
      this.rim.alpha = rimA;
      this.tailRim.position.copyFrom(this.tail.position);
      this.tailRim.rotation = this.tail.rotation;
      this.tailRim.scale.copyFrom(this.tail.scale);
      this.dorsalRim.pivot.copyFrom(this.dorsal.pivot);
      this.dorsalRim.position.copyFrom(this.dorsal.position);
      this.dorsalRim.rotation = this.dorsal.rotation;
      this.dorsalRim.scale.copyFrom(this.dorsal.scale);
      this.bodyRim.scale.copyFrom(this.puff.scale);
      this.pecRim.position.copyFrom(this.pec.position);
      this.pecRim.rotation = this.pec.rotation;
    }
    this.eye.set(p.eye, p.lookX, p.lookY, p.lidTop, p.lidBot, p.angry * 0.55 - p.worry * 0.4, p.worry * 2, p.t, p.rage);
  }
}
