/**
 * src/render/actors/gnasher.ts — Gnasher, the sleepy piranha: a deep, round
 * teal ball that fills most of a cell (like its portrait), a heavy-lidded
 * eye with bags, and a huge underbite jaw with blunt teeth that chomps
 * (nibble) before popping a bubble. Drawn facing +x.
 */

import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { Eye } from './eye';
import { RIM_COLOR, RIM_W, arcStroke, bodyGrad, ellipsePts, follow, grad, rimAlpha, smoothClosed } from './paint';
import type { FishArt, FishPose } from './types';

const C = {
  top: 0x98ead6,
  base: 0x45a593,
  belly: 0x236c60,
  fin: 0x37907f,
  finDark: 0x1e5f54,
  ink: 0x061f1c,
  light: 0xc2f7ea,
  lid: 0x5cbba7,
  mouth: 0x3d0f1d,
};

let ctxs: Record<string, GraphicsContext> | null = null;

/** Body ball radii (deep, nearly round, like the portrait). */
const BR = { x: 20.5, y: 20, cy: -1 };

function contexts(): Record<string, GraphicsContext> {
  if (ctxs) return ctxs;
  const finFill = grad([
    [0, 0x5fc2ae],
    [1, C.finDark],
  ]);
  // Light sticker rim behind every part (white, tinted per kind by the rim container).
  const rimOf = (path: (g: GraphicsContext) => void, w = RIM_W): GraphicsContext => {
    const r = new GraphicsContext();
    path(r);
    return r.fill(0xffffff).stroke({ width: w, color: 0xffffff, join: 'round' });
  };
  const tailPts = [1, -6.5, -8, -15.5, -11, -16, -7.5, 0, -11, 16, -8, 15.5, 1, 6.5];
  const tail = new GraphicsContext();
  smoothClosed(tail, tailPts);
  const tailRim = rimOf((g) => smoothClosed(g, tailPts));
  tail.fill(finFill).stroke({ width: 3, color: C.ink, join: 'round' });
  tail.moveTo(-1, -1.2).lineTo(-8.5, -10).moveTo(-1, 1.2).lineTo(-8.5, 10).stroke({ width: 1.3, color: C.light, alpha: 0.4, cap: 'round' });

  const dorsalPath = (g: GraphicsContext) => g.moveTo(-12, -14).quadraticCurveTo(-9, -30, 3, -28.5).quadraticCurveTo(0, -21, 8, -16).closePath();
  const dorsal = new GraphicsContext();
  dorsalPath(dorsal);
  const dorsalRim = rimOf(dorsalPath);
  dorsal.fill(finFill).stroke({ width: 3, color: C.ink, join: 'round' });
  dorsal.moveTo(-6, -17).quadraticCurveTo(-4, -24, 0, -26).stroke({ width: 1.3, color: C.light, alpha: 0.45, cap: 'round' });

  const body = new GraphicsContext();
  const pts = ellipsePts(0, BR.cy, BR.x, BR.y, 30, (x, y) => {
    // Heavier chin: push the lower front out for the underbite.
    const k = Math.max(0, x / BR.x) * Math.max(0, (y - BR.cy) / BR.y);
    return [x + k * 3, y + k * 1.5];
  });
  smoothClosed(body, pts);
  const bodyRim = rimOf((g) => smoothClosed(g, pts));
  body.fill(bodyGrad(C.top, C.base, C.belly, 0.5)).stroke({ width: 3.3, color: C.ink, join: 'round' });
  // Paler belly.
  body.ellipse(-2, 10, 15, 7.5).fill({ color: C.light, alpha: 0.22 });
  // Scale arcs.
  for (let i = 0; i < 3; i++) arcStroke(body, -12 + i * 6.5, 0 + (i % 2) * 3.5, 5, 5, -0.9, 0.9, 1.4, C.light, 0.25);
  // Water bounce light along the bottom, specular on top.
  arcStroke(body, 0, BR.cy, BR.x - 2.3, BR.y - 2.4, Math.PI * 0.55, Math.PI * 0.92, 2.2, 0xaaf6ff, 0.45);
  // Crisp rim light along the top edge.
  arcStroke(body, 0, BR.cy, BR.x - 2.9, BR.y - 2.9, Math.PI * 1.05, Math.PI * 1.62, 2.6, 0xeafff9, 0.8);
  body.ellipse(-7.5, -12, 5.2, 2.6).fill({ color: 0xffffff, alpha: 0.6 });
  // Eye bag.
  arcStroke(body, 9, -6.5, 9.4, 9, Math.PI * 0.15, Math.PI * 0.85, 1.6, C.ink, 0.35);

  const cavity = new GraphicsContext();
  cavity.moveTo(-4, 4).quadraticCurveTo(12, -0.5, 26.5, -2.8).quadraticCurveTo(23.5, 10, 8, 11).quadraticCurveTo(-1, 10, -4, 4).closePath().fill(C.mouth);
  cavity.ellipse(12.5, 6.5, 5.6, 2.3).fill({ color: 0xc8506a, alpha: 0.8 });

  const jaw = new GraphicsContext();
  // Big blunt teeth first: the jaw covers their roots so they poke up over the lip.
  const toothFill = grad([
    [0, 0xffffff],
    [1, 0xe3e6d6],
  ]);
  const teeth = [
    [7.5, 2.2, 5, 7.6],
    [13.3, 1.1, 5.4, 8.8],
    [19.3, -0.2, 5.2, 8.4],
    [24.8, -1.8, 4.4, 6.8],
  ] as const;
  for (const [x, y, tw, th] of teeth) {
    jaw.roundRect(x, y - th + 1.5, tw, th + 2, 1.8).fill(toothFill).stroke({ width: 1.5, color: C.ink });
  }
  const jawPath = (g: GraphicsContext) => g.moveTo(-5, 4).quadraticCurveTo(10, 3.4, 26, -2.4).quadraticCurveTo(31.5, -2.3, 30, 5.8).quadraticCurveTo(25.5, 18.5, 8, 18.8).quadraticCurveTo(-3, 17, -5, 4).closePath();
  const jawRim = rimOf(jawPath);
  jawPath(jaw);
  jaw.fill(grad([
    [0, 0x5cbca8],
    [0.55, 0x40998a],
    [1, 0x22625a],
  ])).stroke({ width: 3.1, color: C.ink, join: 'round' });
  // Chin highlight and bounce light.
  jaw.moveTo(3.5, 7.8).quadraticCurveTo(16, 7.2, 26.5, 2).stroke({ width: 1.8, color: 0xc6fff2, alpha: 0.45, cap: 'round' });
  jaw.moveTo(6, 16.6).quadraticCurveTo(18.5, 16.4, 26, 8.5).stroke({ width: 1.6, color: 0xaaf6ff, alpha: 0.3, cap: 'round' });

  const pecPath = (g: GraphicsContext) => g.moveTo(0, 0).quadraticCurveTo(-7, 10.5, -14, 10.5).quadraticCurveTo(-9.5, 3.5, 0, 0).closePath();
  const pec = new GraphicsContext();
  pecPath(pec);
  const pecRim = rimOf(pecPath, RIM_W - 1);
  pec.fill(finFill).stroke({ width: 2.4, color: C.ink, join: 'round' });

  ctxs = { tail, dorsal, body, cavity, jaw, pec, tailRim, dorsalRim, bodyRim, jawRim, pecRim };
  return ctxs;
}

export class GnasherArt implements FishArt {
  readonly root = new Container();
  readonly mouthX = 29;
  private readonly tail: Graphics;
  private readonly dorsal: Graphics;
  private readonly jaw: Graphics;
  private readonly pec: Graphics;
  private readonly eye: Eye;
  /** Light sticker rim behind every part (mirrors their transforms). */
  private readonly rim = new Container();
  private readonly tailRim: Graphics;
  private readonly dorsalRim: Graphics;
  private readonly jawRim: Graphics;
  private readonly pecRim: Graphics;

  constructor() {
    const c = contexts();
    this.tail = new Graphics(c.tail);
    this.tail.position.set(-18, 0);
    this.dorsal = new Graphics(c.dorsal);
    this.dorsal.pivot.set(-2, -15);
    this.dorsal.position.set(-2, -15);
    const body = new Graphics(c.body);
    const cavity = new Graphics(c.cavity);
    this.jaw = new Graphics(c.jaw);
    this.jaw.pivot.set(-4, 5);
    this.jaw.position.set(-4, 5);
    this.pec = new Graphics(c.pec);
    this.pec.position.set(-4, 7.5);
    this.eye = new Eye({ r: 7.4, ink: C.ink, lid: C.lid, brow: 10.5, browColor: 0x1d4f49, iris: 0x3b2a1a, irisK: 0.6 });
    this.eye.root.position.set(9, -7);
    this.tailRim = new Graphics(c.tailRim);
    this.dorsalRim = new Graphics(c.dorsalRim);
    this.jawRim = new Graphics(c.jawRim);
    this.pecRim = new Graphics(c.pecRim);
    this.rim.addChild(this.tailRim, this.dorsalRim, new Graphics(c.bodyRim), this.jawRim, this.pecRim);
    this.rim.tint = RIM_COLOR.gnasher;
    this.root.addChild(this.rim, this.tail, this.dorsal, body, cavity, this.jaw, this.pec, this.eye.root);
  }

  pose(p: FishPose): void {
    const amp = 0.12 + 0.28 * p.swim;
    this.tail.rotation = Math.sin(p.wag) * amp;
    this.tail.scale.x = 1 - Math.abs(Math.sin(p.wag)) * 0.12 * p.swim;
    this.dorsal.rotation = Math.sin(p.wag - 1) * 0.06 * p.swim;
    // Squished: fins fold down so the pancake stays inside the bubble's span.
    this.dorsal.scale.y = 1 - p.flat * 0.6;
    this.tail.scale.y = 1 - p.flat * 0.35;
    this.pec.rotation = Math.sin(p.wag * 1.3 + 1) * (0.2 + 0.25 * p.swim);
    this.jaw.rotation = p.mouth * 0.42;
    this.eye.set(p.eye, p.lookX, p.lookY, p.lidTop, p.lidBot, p.angry * 0.5 - p.worry * 0.4, p.worry * 2, p.t, p.rage);
    this.rim.alpha = rimAlpha(p.dark, p.flat);
    follow(this.tailRim, this.tail);
    follow(this.dorsalRim, this.dorsal);
    follow(this.jawRim, this.jaw);
    follow(this.pecRim, this.pec);
  }
}
