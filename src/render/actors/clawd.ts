/**
 * src/render/actors/clawd.ts — ClawdView: the hero, a soft terracotta block
 * with glossy pill eyes, side nubs and four stubby legs.
 *
 * Pops on every floor: a saturated terracotta body (never tinted, faded
 * or darkened), a crisp dark outline, a light bevel rim along the top edge,
 * and a warm back-glow + light outer edge that grow on dark biomes.
 *
 * Reads at a glance:
 *   facing   eyes slide toward the facing side (up: they peek over the top
 *            edge, down: they drop toward the camera), the leading nub lifts
 *            forward while the trailing one tucks behind, body leans.
 *   walk     alternating leg pairs scuttle, body bobs, squash/stretch.
 *   push     a quick tuck (squash and lean back from the push, nubs in,
 *            squint) then a shove (stretch, lunge, leading nub punches out,
 *            speed lines behind, a burst at the claw), held long enough to
 *            read in a still, then a springy settle; pressing = strain.
 *   panic    wide eyes with whites, "o" mouth, jitter, sweat drops.
 *   trapped  inside a Spitz bubble with a timer ring: frantic paddling,
 *            flailing nubs, wail; each wriggle press jolts the bubble.
 *   invincible  rainbow outline, hue-cycling aura, orbiting twinkles.
 *   invulnerable (after a respawn)  a cool shield glow; the blink adds a
 *            hot orange flash over the body and lights the outer edge cyan:
 *            brighter and more saturated, never faded or darkened.
 *   crushed / dying  flattened with X eyes; dying = shock, squash, hop+spin, fade.
 *   celebrate (round clear)  happy hops, both claws thrown up and waving,
 *            beaming squint + open grin, gold twinkles, and a warm spotlight
 *            (back-glow, light pool, bright rim, additive body lift) so he
 *            reads at full colour under the celebration overlays.
 *
 * Rig origin = ground under the feet (root is the cell centre, rig at +16).
 */

import { Container, FillGradient, Graphics, GraphicsContext, Sprite } from 'pixi.js';
import { FIELD_H, FIELD_W, PALETTE, PLAYER_TRAP_TIME } from '../../sim/constants';
import type { PlayerState, Vec2 } from '../../sim/types';
import { Dyn, Squash, clamp01, damp, destroyTree, easeOutBack, glowTexture, grad, hash01, hsv, lerp, mix, smooth, softTexture, sparkTexture } from './paint';
import { Shell } from './shell';

/** Saturated terracotta (a touch hotter than PALETTE.clawd so it survives water tints). */
const C = {
  top: 0xffc29c,
  hi: 0xff9a6c,
  base: 0xec7448,
  bottom: 0xc4532a,
  leg: 0xd9693e,
  legDark: 0xa2421d,
  outline: 0x3a1104,
  rim: 0xfff1e2,
  edge: 0xffe9d6,
  eye: PALETTE.clawdEye,
};


const BODY = { x: -23, y: -37, w: 46, h: 29, r: 9 };
const GROUND = 16;
/** Push timeline (seconds of push.t): tuck, then the shove; settled by PUSH_SHOW. */
const T_TUCK = 0.045;
const PUSH_SHOW = 0.4;
/** Overall size: body ≈ 42 px wide so Clawd plus nubs fits a 60 px lane. */
const SCALE = 0.92;

let ctxs: Record<string, GraphicsContext> | null = null;

function contexts(): Record<string, GraphicsContext> {
  if (ctxs) return ctxs;
  const leg = new GraphicsContext();
  leg.roundRect(-3.8, -11, 7.6, 12, 3.6).fill(grad([
    [0, C.leg],
    [1, C.legDark],
  ])).stroke({ width: 2.5, color: C.outline });
  leg.roundRect(-2.2, -4, 2, 3.2, 1).fill({ color: 0xffffff, alpha: 0.22 });

  const nub = new GraphicsContext();
  nub.roundRect(-1, -5.8, 11.5, 11.6, 5.6).fill(grad([
    [0, 0xffa77c],
    [0.55, C.base],
    [1, C.bottom],
  ])).stroke({ width: 2.7, color: C.outline });
  nub.moveTo(2, -3.4).quadraticCurveTo(6, -4.4, 8.6, -2.2).stroke({ width: 1.6, color: C.rim, alpha: 0.7, cap: 'round' });

  const body = new GraphicsContext();
  const { x, y, w, h, r } = BODY;
  body.roundRect(x, y, w, h, r).fill(grad([
    [0, C.top],
    [0.2, C.hi],
    [0.58, C.base],
    [1, C.bottom],
  ]));
  // Top plane catches the light; bounce light along the bottom.
  body.roundRect(x + 4, y + 2, w - 8, 6, 3).fill({ color: 0xffdcc6, alpha: 0.3 });
  // Crisp bevel rim just inside the outline: top edge and the upper sides.
  const i = 3.1;
  body
    .moveTo(x + i, y + h * 0.62)
    .lineTo(x + i, y + r)
    .quadraticCurveTo(x + i, y + i, x + r, y + i)
    .lineTo(x + w - r, y + i)
    .quadraticCurveTo(x + w - i, y + i, x + w - i, y + r)
    .lineTo(x + w - i, y + h * 0.5)
    .stroke({ width: 2, color: C.rim, alpha: 0.8, cap: 'round', join: 'round' });
  body.ellipse(x + 10, y + 6.5, 5, 2).fill({ color: 0xffffff, alpha: 0.65 });
  body.moveTo(x + 8, y + h - 3).lineTo(x + w - 8, y + h - 3).stroke({ width: 1.6, color: 0xffc9a6, alpha: 0.4, cap: 'round' });

  const side = (left: boolean) => {
    const c = new GraphicsContext();
    const gr = new FillGradient({
      type: 'linear',
      start: { x: left ? 0 : 1, y: 0 },
      end: { x: left ? 1 : 0, y: 0 },
      colorStops: [
        { offset: 0, color: 'rgba(150,42,10,0.3)' },
        { offset: 1, color: 'rgba(150,42,10,0)' },
      ],
      textureSpace: 'local',
    });
    c.roundRect(left ? x : x + w - 14, y, 14, h, r).fill(gr);
    return c;
  };

  const mask = new GraphicsContext();
  mask.roundRect(x, y, w, h, r).fill(0xffffff);
  const sheen = new GraphicsContext();
  sheen.poly([-6, -50, 4, -50, -8, 10, -18, 10]).fill({ color: 0xffffff, alpha: 0.75 });
  sheen.poly([8, -50, 12, -50, 0, 10, -4, 10]).fill({ color: 0xffffff, alpha: 0.5 });

  const outline = new GraphicsContext();
  outline.roundRect(x, y, w, h, r).stroke({ width: 3.2, color: 0xffffff });
  // Light outer edge just outside the dark outline (dark floors only).
  const edge = new GraphicsContext();
  edge.roundRect(x - 2.3, y - 2.3, w + 4.6, h + 4.6, r + 2.3).stroke({ width: 2, color: 0xffffff });
  // Speed lines trailing a shove (drawn pointing back along -x).
  const speed = new GraphicsContext();
  for (const [yy, len] of [[-9, 13], [0, 18], [9, 12]] as const) speed.moveTo(0, yy).lineTo(-len, yy);
  speed.stroke({ width: 4.4, color: 0x0d1b26, alpha: 0.3, cap: 'round' });
  for (const [yy, len] of [[-9, 13], [0, 18], [9, 12]] as const) speed.moveTo(0, yy).lineTo(-len, yy);
  speed.stroke({ width: 2.2, color: 0xffffff, alpha: 0.95, cap: 'round' });

  const eye = new GraphicsContext();
  eye.roundRect(-2.7, -6, 5.4, 12, 2.7).fill(C.eye);
  eye.roundRect(-1.5, -4.8, 1.9, 3.4, 0.95).fill({ color: 0xffffff, alpha: 0.92 });
  eye.circle(1, 3.2, 0.6).fill({ color: 0xffffff, alpha: 0.5 });

  const white = new GraphicsContext();
  white.ellipse(0, 0, 5.2, 7.8).fill(0xffffff).stroke({ width: 1.6, color: C.outline });

  const xeye = new GraphicsContext();
  xeye.moveTo(-3.4, -3.4).lineTo(3.4, 3.4).moveTo(3.4, -3.4).lineTo(-3.4, 3.4).stroke({ width: 2.6, color: C.eye, cap: 'round' });

  const sweat = new GraphicsContext();
  sweat.moveTo(0, -4.5).quadraticCurveTo(3.8, 0.5, 2.9, 2.6).quadraticCurveTo(0, 5.5, -2.9, 2.6).quadraticCurveTo(-3.8, 0.5, 0, -4.5).closePath();
  sweat.fill(0x9fe6ff).stroke({ width: 1.2, color: 0x1b4f6e, join: 'round' });
  sweat.circle(-1, 1.3, 1).fill({ color: 0xffffff, alpha: 0.9 });

  ctxs = { leg, nub, body, sideL: side(true), sideR: side(false), mask, sheen, outline, edge, speed, eye, white, xeye, sweat };
  return ctxs;
}

export class ClawdView {
  readonly root = new Container();
  readonly shadow: Sprite;
  private readonly aura: Sprite;
  /** Warm back-glow that separates Clawd from dark floors. */
  private readonly glow: Sprite;
  /** Cool shield glow while invulnerable after a respawn. */
  private readonly shield: Sprite;
  private readonly edge: Graphics;
  /** Additive hot-orange body flash (invulnerability blink). */
  private readonly flash: Graphics;
  private readonly speed: Graphics;
  private readonly burst: Sprite;
  private readonly squashC = new Container();
  private readonly rig = new Container();
  private readonly legs: Graphics[] = [];
  private readonly nubL: Graphics;
  private readonly nubR: Graphics;
  private readonly sideL: Graphics;
  private readonly sideR: Graphics;
  private readonly outline: Graphics;
  private readonly sheenC = new Container();
  private readonly sheen: Graphics;
  private readonly face = new Container();
  private readonly eyes: Graphics[] = [];
  private readonly whites: Graphics[] = [];
  private readonly xeyes: Graphics[] = [];
  private readonly mouth: Dyn;
  private readonly sweat: Graphics;
  private readonly sparks: Sprite[] = [];
  private shell: Shell | null = null;
  private readonly sq = new Squash();
  private t = 0;
  private walk = 0;
  private legPh = 0;
  private lookX = 0;
  private lookY = 1;
  private lean = 0;
  private blink = 0;
  private blinkT: number;
  private panic = 0;
  private appear = 1;
  private lastFacing = '';
  private lastState = '';
  private wiggle = 0;
  private lastWriggle = 99;
  /** Room (px) from the drawn body centre to the nearest arena edge, and the nudge that keeps him inside. */
  private room = 99;
  private nudgeX = 0;
  private nudgeY = 0;
  /** 0..1 round-clear celebration. */
  private cheer = 0;
  /** Warm spotlight pool on the floor while celebrating. */
  private readonly spot: Sprite;

  constructor(readonly id: number) {
    const c = contexts();
    this.shadow = new Sprite(softTexture());
    this.shadow.anchor.set(0.5);
    this.shadow.tint = 0x00121c;
    this.aura = new Sprite(glowTexture());
    this.aura.anchor.set(0.5);
    this.aura.blendMode = 'add';
    this.aura.visible = false;
    this.glow = new Sprite(glowTexture());
    this.glow.anchor.set(0.5);
    this.glow.blendMode = 'add';
    this.glow.tint = 0xffa070;
    this.spot = new Sprite(softTexture());
    this.spot.anchor.set(0.5);
    this.spot.blendMode = 'add';
    this.spot.tint = 0xfff0c4;
    this.spot.visible = false;
    this.shield = new Sprite(glowTexture());
    this.shield.anchor.set(0.5);
    this.shield.blendMode = 'add';
    this.shield.tint = 0x9fefff;
    this.shield.visible = false;
    this.edge = new Graphics(c.edge);
    this.edge.tint = C.edge;
    // Additive warm flash: the blink makes him BRIGHTER and hotter, not paler.
    this.flash = new Graphics(c.mask);
    this.flash.tint = 0xb83c00;
    this.flash.blendMode = 'add';
    this.flash.visible = false;
    this.speed = new Graphics(c.speed);
    this.speed.visible = false;
    this.burst = new Sprite(sparkTexture());
    this.burst.anchor.set(0.5);
    this.burst.blendMode = 'add';
    this.burst.visible = false;
    // Legs: inner pair sits a touch behind (higher, darker).
    const legX = [-14.5, -5, 5, 14.5];
    for (let i = 0; i < 4; i++) {
      const g = new Graphics(c.leg);
      const inner = i === 1 || i === 2;
      g.position.set(legX[i], inner ? -1.5 : 0);
      if (inner) g.tint = 0xd9b5a8;
      this.legs.push(g);
    }
    this.nubL = new Graphics(c.nub);
    this.nubR = new Graphics(c.nub);
    this.nubL.scale.x = -1;
    const body = new Graphics(c.body);
    this.sideL = new Graphics(c.sideL);
    this.sideR = new Graphics(c.sideR);
    this.outline = new Graphics(c.outline);
    this.outline.tint = C.outline;
    // Invincible shimmer: a light band sweeping across the body, clipped to it.
    const sheenMask = new Graphics(c.mask);
    this.sheen = new Graphics(c.sheen);
    this.sheen.blendMode = 'add';
    this.sheenC.addChild(this.sheen);
    this.sheenC.mask = sheenMask;
    this.sheenC.visible = false;
    for (let i = 0; i < 2; i++) {
      const w = new Graphics(c.white);
      w.visible = false;
      const e = new Graphics(c.eye);
      const x = new Graphics(c.xeye);
      x.visible = false;
      this.whites.push(w);
      this.eyes.push(e);
      this.xeyes.push(x);
    }
    this.mouth = new Dyn(new Graphics());
    this.face.addChild(...this.whites, ...this.eyes, ...this.xeyes, this.mouth.g);
    this.edge.zIndex = -2;
    this.rig.addChild(this.edge, this.legs[1], this.legs[2], this.legs[0], this.legs[3], this.nubL, this.nubR, body, this.sideL, this.sideR, sheenMask, this.sheenC, this.flash, this.outline, this.face);
    this.rig.sortableChildren = true;
    this.squashC.addChild(this.rig);
    this.sweat = new Graphics(c.sweat);
    this.sweat.visible = false;
    for (let i = 0; i < 4; i++) {
      const s = new Sprite(sparkTexture());
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.visible = false;
      this.sparks.push(s);
    }
    this.root.addChild(this.spot, this.glow, this.shield, this.aura, this.speed, this.squashC, this.sweat, this.burst, ...this.sparks);
    this.blinkT = 1 + hash01(id * 3.3) * 2;
  }

  punch(x: number, y: number): void {
    this.sq.punch(x, y);
  }
  reappear(): void {
    this.appear = 0;
    this.sq.reset();
  }

  private ensureShell(): Shell {
    if (!this.shell) {
      this.shell = new Shell('trap');
      this.root.addChildAt(this.shell.back, this.root.getChildIndex(this.squashC));
      this.root.addChildAt(this.shell.front, this.root.getChildIndex(this.squashC) + 1);
    }
    return this.shell;
  }

  update(p: PlayerState, pos: Vec2, dt: number, bubbleY: number, dark = 0.5, celebrate = false): void {
    const st = p.state;
    this.root.visible = st !== 'dead';
    this.shadow.visible = this.root.visible;
    if (!this.root.visible) {
      this.lastState = st;
      return;
    }
    if (st !== this.lastState) {
      if (st === 'trapped') this.sq.punch(4, -4);
      if (st === 'alive' && (this.lastState === 'dead' || this.lastState === 'dying' || this.lastState === 'crushed')) this.reappear();
      if (st === 'alive' && this.lastState === 'trapped') this.sq.punch(-4, 4);
      this.lastState = st;
    }
    this.t += dt;
    const t = this.t;
    const fkey = `${p.facing.x},${p.facing.y}`;
    if (fkey !== this.lastFacing) {
      if (this.lastFacing) {
        this.lean = p.facing.x !== 0 ? p.facing.x : 0;
        this.sq.punch(1.6, -1.2);
      }
      this.lastFacing = fkey;
    }

    // ---------------------------------------------------------- inputs
    const alive = st === 'alive';
    const trapped = st === 'trapped';
    const moving = p.moving && alive;
    this.walk = lerp(this.walk, moving ? 1 : 0, damp(10, dt));
    if (moving) this.legPh = p.distance * 0.165;
    if (trapped) this.legPh += dt * 30;
    this.cheer = lerp(this.cheer, celebrate && alive ? 1 : 0, damp(celebrate ? 9 : 5, dt));
    const cheer = this.cheer > 0.01 ? this.cheer : 0;
    // Celebrating: turn to face the camera.
    this.lookX = lerp(this.lookX, p.facing.x * (1 - cheer), damp(16, dt));
    this.lookY = lerp(this.lookY, p.facing.y * (1 - cheer) + 0.35 * cheer, damp(16, dt));
    this.lean = lerp(this.lean, 0, damp(7, dt));
    this.panic = lerp(this.panic, alive ? p.panic : trapped ? 1 : 0, damp(10, dt));
    const panicK = smooth(0.3, 0.75, this.panic);

    // Push: a quick tuck (squash + lean back), then a shove that snaps out,
    // holds a beat (so it reads in a still) and springs back.
    const pt = p.push.t;
    const pushing = alive && pt < PUSH_SHOW && p.push.result !== 'none';
    let tuck = alive ? p.anticipation : 0;
    let shove = 0;
    if (pushing) {
      const power = p.push.result === 'clunk' ? 0.7 : 1;
      if (pt < T_TUCK) tuck = Math.max(tuck, Math.sin((pt / T_TUCK) * Math.PI * 0.5));
      else {
        const u = pt - T_TUCK;
        tuck = Math.max(tuck, 1 - u / 0.035);
        shove = (u < 0.055 ? easeOutBack(u / 0.055, 2.6) : u < 0.15 ? 1 : 1 - smooth(0.15, PUSH_SHOW - T_TUCK, u)) * power;
      }
    }
    const pd = pushing || tuck > 0 ? p.push.dir : p.blockedDir;
    const strain = alive && !moving && !pushing && (p.blockedDir.x !== 0 || p.blockedDir.y !== 0) ? 1 : 0;

    // ---------------------------------------------------------- body
    const pax = Math.abs(pd.x), pay = Math.abs(pd.y);
    let ox = 0, oy = 0;
    this.sq.tx = 0;
    this.sq.ty = 0;
    if (moving) {
      const ax = Math.abs(p.moveDir.x);
      this.sq.tx = ax * 0.05 - (1 - ax) * 0.03;
      this.sq.ty = (1 - ax) * 0.05 - ax * 0.03;
    }
    if (tuck > 0) {
      this.sq.tx = -pax * 0.2 * tuck + pay * 0.13 * tuck;
      this.sq.ty = -pay * 0.2 * tuck + pax * 0.13 * tuck;
      ox -= pd.x * 4.5 * tuck;
      oy -= pd.y * 4.5 * tuck;
    }
    if (shove > 0) {
      this.sq.tx = pax * 0.15 * shove - pay * 0.07 * shove;
      this.sq.ty = pay * 0.15 * shove - pax * 0.07 * shove;
      ox += pd.x * 7 * shove;
      oy += pd.y * 7 * shove;
    }
    if (strain) {
      const sh = Math.sin(t * 48) * 0.5;
      ox += pd.x * 2.2 + sh * pay;
      oy += pd.y * 2.2 + sh * pax;
      this.sq.tx = -pax * 0.05 + pay * 0.03;
      this.sq.ty = -pay * 0.05 + pax * 0.03;
    }
    if (panicK > 0 && alive) {
      ox += Math.sin(t * 61) * 0.7 * panicK;
      oy += Math.cos(t * 53) * 0.4 * panicK;
    }
    this.sq.step(dt);

    // Breathing + walk bob.
    const breathe = Math.sin(t * 2.7 + this.id) * 0.018 * (1 - this.walk);
    const bob = -Math.abs(Math.sin(this.legPh)) * 2 * this.walk;
    let rot = this.lookX * 0.05 * this.walk + this.lean * 0.12 + pd.x * (shove * 0.07 - tuck * 0.12);
    let sx = 1 + this.sq.x - breathe * 0.5;
    let sy = 1 + this.sq.y + breathe;
    let scale = SCALE;
    let rigY = GROUND + bob;
    let alpha = 1;
    let liftShadow = 0;

    if (trapped) {
      scale = 0.76;
      this.wiggle = lerp(this.wiggle, 0, damp(6, dt));
      if (p.wriggleT < this.lastWriggle && p.wriggleT < 0.05) {
        this.wiggle = 1;
        this.sq.punch(3, -3);
      }
      this.lastWriggle = p.wriggleT;
      rot = Math.sin(t * 16) * 0.09 + Math.sin(t * 40) * 0.12 * this.wiggle;
      rigY = GROUND * scale - 2 + Math.sin(t * 3) * 2;
      liftShadow = 8;
    }
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 3.2);
      scale *= Math.max(0.05, elasticOut(this.appear));
    }

    // Crushed / dying poses.
    let dead = false;
    let crushK = 0;
    let crushX = false;
    this.squashC.pivot.set(0, 0);
    if (st === 'crushed') {
      // Pancaked against the bubble: flat along the push axis, only a little
      // wider across it, legs folded, nubs splayed, X eyes kept readable.
      dead = true;
      crushX = Math.abs(p.squashDir.x) > 0;
      const k = p.deathT > 0 ? Math.min(1, p.deathT / 0.08) : 1;
      crushK = k;
      const jig = p.deathT > 0 ? Math.sin(p.deathT * 34) * Math.exp(-p.deathT * 5) * 0.1 : 0;
      sx = crushX ? lerp(1, 0.38, k) * (1 - jig) : lerp(1, 1.16, k) * (1 + jig);
      sy = crushX ? lerp(1, 1.14, k) * (1 + jig) : lerp(1, 0.4, k) * (1 - jig);
      this.squashC.pivot.set(0, -22);
      rigY = -6;
      ox -= p.squashDir.x * 2 * k;
      oy -= p.squashDir.y * 2 * k;
      rot = 0;
    } else if (st === 'dying') {
      const k = p.deathT;
      dead = k > 0.18;
      if (k < 0.18) {
        const f = k / 0.18;
        sx = 1 - 0.14 * Math.sin(f * Math.PI);
        sy = 1 + 0.22 * Math.sin(f * Math.PI);
        oy -= 7 * Math.sin(f * Math.PI);
      } else if (k < 0.36) {
        const f = (k - 0.18) / 0.18;
        sx = 1 + 0.4 * Math.sin(f * Math.PI * 0.5);
        sy = 1 - 0.45 * Math.sin(f * Math.PI * 0.5);
      } else {
        const u = clamp01((k - 0.36) / 1.15);
        sx = lerp(1.4, 1, Math.min(1, u * 5));
        sy = lerp(0.55, 1, Math.min(1, u * 5));
        oy += -Math.sin(u * Math.PI) * 62 + u * 34;
        rot = u * 7;
        scale *= 1 - u * 0.4;
        alpha = 1 - smooth(0.7, 1, u);
        liftShadow = Math.sin(u * Math.PI) * 62;
        this.squashC.pivot.set(0, -20);
        rigY += -20;
      }
    }

    // Round clear: bouncy victory hops (squash on landing, stretch in the air).
    if (cheer > 0 && !dead) {
      const hp = (t * 2.2) % 1;
      const air = Math.sin(hp * Math.PI);
      const land = Math.max(0, 1 - hp / 0.12) + Math.max(0, (hp - 0.9) / 0.1);
      oy -= air * 9 * cheer;
      sx *= 1 + (0.1 * land - 0.05 * air) * cheer;
      sy *= 1 + (0.09 * air - 0.12 * land) * cheer;
      rot += Math.sin(t * 4.4) * 0.07 * cheer;
      liftShadow = Math.max(liftShadow, air * 9 * cheer);
    }

    // Keep every pixel inside the arena frame (edge cells, shoves, the
    // death hop, the trap shell): nudge the drawn body, never the cell.
    {
      const k = scale;
      const pvy = this.squashC.pivot.y;
      const cy = rigY + oy;
      let l: number, r: number, top: number, bot: number;
      if (trapped) {
        const c = -3 + Math.sin(t * 3) * 2;
        l = r = 31;
        top = -c + 31;
        bot = c + 31;
      } else if (Math.abs(rot) > 0.25) {
        const R = 36 * k * Math.max(Math.abs(sx), Math.abs(sy));
        const mid = cy + (-18 - pvy) * sy * k;
        l = R - ox;
        r = R + ox;
        top = R - mid;
        bot = R + mid;
      } else {
        l = 34 * k * Math.abs(sx) - ox;
        r = 34 * k * Math.abs(sx) + ox;
        top = -(cy + (-40 - pvy) * sy * k);
        bot = cy + (3 - pvy) * sy * k;
      }
      const E = 3;
      let dx = 0, dy = 0;
      if (pos.x - l < E) dx = E - (pos.x - l);
      else if (pos.x + r > FIELD_W - E) dx = FIELD_W - E - (pos.x + r);
      if (pos.y - top < E) dy = E - (pos.y - top);
      else if (pos.y + bot > FIELD_H - E) dy = FIELD_H - E - (pos.y + bot);
      ox += dx;
      oy += dy;
      this.nudgeX = dx;
      this.nudgeY = dy;
      this.room = Math.min(pos.x + ox, pos.y + rigY + oy - 20 * k, FIELD_W - pos.x - ox, FIELD_H - pos.y - rigY - oy + 20 * k);
    }
    this.root.position.set(pos.x, pos.y);
    this.root.zIndex = (Number.isNaN(bubbleY) ? pos.y : Math.max(pos.y, bubbleY + 3)) + 1;
    this.squashC.position.set(ox, rigY + oy);
    this.squashC.scale.set(sx * scale, sy * scale);
    this.squashC.rotation = rot;
    // Respawn invulnerability: blink BRIGHT (additive hot-orange flash + cyan
    // outer edge), never faded or darkened, inside a cool shield glow.
    const invuln = p.invuln > 0 && !dead && st !== 'dying';
    const blinkOn = invuln && Math.floor(p.invuln * 10) % 2 === 0;
    this.flash.visible = blinkOn || cheer > 0.02;
    this.flash.tint = blinkOn ? 0xb83c00 : 0x7a3410;
    if (blinkOn) this.flash.alpha = 0.55;
    else if (cheer > 0.02) this.flash.alpha = (0.4 + 0.12 * Math.sin(t * 9)) * cheer;
    this.shield.visible = invuln;
    if (invuln) {
      const fade = Math.min(1, p.invuln / 0.4);
      this.shield.alpha = (0.55 + 0.2 * Math.sin(t * 11)) * fade;
      this.shield.width = Math.min(104 * scale, this.room * 2 + 30);
      this.shield.height = Math.min(84 * scale, this.room * 2 + 30);
      this.shield.position.set(ox, rigY + oy - 22 * scale);
    }
    this.squashC.alpha = alpha;
    // Back-glow + light outer edge: stronger the darker the floor.
    this.glow.visible = alpha > 0.05 && !trapped;
    if (this.glow.visible) {
      const sp = 1 + 0.75 * cheer;
      this.glow.tint = cheer > 0.02 ? mix(0xffa070, 0xfff0c8, cheer) : 0xffa070;
      this.glow.alpha = lerp(0.14 + 0.3 * dark, 0.95 + 0.05 * Math.sin(t * 6), cheer) * alpha;
      this.glow.width = Math.min(84 * scale * sx * sp, this.room * 2 + 40);
      this.glow.height = Math.min(62 * scale * sy * sp, this.room * 2 + 40);
      this.glow.position.set(ox, rigY + oy - 20 * scale);
    }
    // Spotlight pool on the floor under the hops.
    this.spot.visible = cheer > 0.02;
    if (this.spot.visible) {
      this.spot.alpha = (0.8 + 0.1 * Math.sin(t * 6)) * cheer;
      this.spot.width = 112;
      this.spot.height = 40;
      this.spot.position.set(this.nudgeX, GROUND - 1);
    }
    this.edge.alpha = blinkOn ? 1 : lerp(0.15 + 0.55 * dark, 1, cheer);
    this.edge.tint = blinkOn ? 0xbff8ff : cheer > 0.5 ? 0xfff6c8 : C.edge;

    // Shove speed lines behind him + a burst at the claw.
    const sl = pushing && shove > 0.05 && pt < 0.3 ? shove * (1 - smooth(0.2, 0.3, pt)) : 0;
    this.speed.visible = sl > 0.02;
    if (this.speed.visible) {
      this.speed.alpha = sl;
      this.speed.rotation = Math.atan2(pd.y, pd.x);
      const back = pax > 0 ? 30 : 24;
      this.speed.position.set(ox - pd.x * back, rigY + oy - 20 - pd.y * back * 0.8 + (pay > 0 ? 0 : 0));
      this.speed.scale.set(0.8 + 0.4 * shove, 1);
    }
    const bu = pushing ? (pt - T_TUCK) / 0.13 : 1;
    this.burst.visible = bu > 0 && bu < 1;
    if (this.burst.visible) {
      const k = Math.sin(bu * Math.PI);
      this.burst.alpha = k * 0.9;
      this.burst.scale.set(0.2 + 0.25 * k);
      this.burst.rotation = Math.PI / 4;
      const reach = pax > 0 ? 40 : 30;
      this.burst.position.set(ox + pd.x * reach, rigY + oy - 20 + pd.y * reach * 0.85);
    }

    // ---------------------------------------------------------- legs
    for (let i = 0; i < 4; i++) {
      const g = this.legs[i];
      const ph = this.legPh + (i % 2 === 0 ? 0 : Math.PI);
      const amp = trapped ? 1 : this.walk;
      const liftL = Math.max(0, Math.sin(ph)) * (trapped ? 4.5 : 3.4) * amp;
      const base = i === 1 || i === 2 ? -1.5 : 0;
      g.y = base - liftL;
      g.x = [-14.5, -5, 5, 14.5][i] + Math.cos(ph) * 1.3 * amp - this.lookX * (i === 1 || i === 2 ? 1.2 : 0.4);
      g.rotation = trapped ? Math.sin(ph) * 0.45 : Math.cos(ph) * 0.12 * amp;
      g.scale.y = 1;
      if (crushK > 0) {
        // Legs fold up and splay outward.
        const outer = i === 0 || i === 3 ? 1 : 0.45;
        g.scale.y = lerp(1, 0.38, crushK);
        g.rotation = (i < 2 ? 1 : -1) * 0.75 * outer * crushK;
        g.y = base - 2 * crushK;
      }
    }

    // ---------------------------------------------------------- nubs
    const lx = this.lookX, ly = this.lookY;
    const up = Math.max(0, -ly), down = Math.max(0, ly);
    const right = Math.max(0, lx), left = Math.max(0, -lx);
    const wave = Math.sin(this.legPh) * 1.6 * this.walk;
    let extL = 0, extR = 0, liftN = 0, rotN = 0;
    if (shove > 0 || tuck > 0 || strain) {
      const e = shove * 1.4 - tuck * 0.45 + strain * (0.45 + Math.sin(t * 40) * 0.06);
      if (pd.x > 0) extR = e;
      else if (pd.x < 0) extL = e;
      else {
        extL = extR = e * 0.6;
        liftN = pd.y < 0 ? 9 * Math.max(0, e) : -3 * Math.max(0, e);
        rotN = pd.y < 0 ? -0.9 * Math.max(0, e) : 0.5 * Math.max(0, e);
      }
    }
    if (cheer > 0 && !dead) {
      // Both claws thrown up overhead, waving.
      const wv = Math.sin(t * 13) * 0.3;
      extL = Math.max(extL, 0.6 * cheer);
      extR = Math.max(extR, 0.6 * cheer);
      liftN = Math.max(liftN, 17 * cheer);
      rotN = -(1.25 + wv) * cheer;
    }
    const nubY = BODY.y + 17;
    // Leading nub lifts forward, trailing nub tucks behind.
    this.nubR.position.set(BODY.x + BODY.w - 3 - left * 4 + right * 1.5, nubY - right * 2.5 - up * 3.5 + down * 1.5 - wave - liftN);
    this.nubL.position.set(BODY.x + 3 + right * 4 - left * 1.5, nubY - left * 2.5 - up * 3.5 + down * 1.5 + wave - liftN);
    // Leading claw punches OUT (moves, grows into a fist) rather than stretching thin.
    this.nubR.x += Math.max(0, extR) * 3;
    this.nubL.x -= Math.max(0, extL) * 3;
    const fistR = Math.max(0, extR), fistL = Math.max(0, extL);
    this.nubR.scale.set(1 + right * 0.22 + extR * 0.35 - left * 0.25, 1 - left * 0.08 + fistR * 0.25);
    this.nubL.scale.set(-(1 + left * 0.22 + extL * 0.35 - right * 0.25), 1 - right * 0.08 + fistL * 0.25);
    this.nubR.rotation = -right * 0.18 - up * 0.45 + rotN + (trapped ? Math.sin(t * 24) * 0.7 : 0);
    this.nubL.rotation = left * 0.18 + up * 0.45 - rotN + (trapped ? Math.sin(t * 24 + 1.7) * 0.7 : 0);
    this.nubR.tint = left > 0.5 ? 0xd9b9ad : 0xffffff;
    this.nubL.tint = right > 0.5 ? 0xd9b9ad : 0xffffff;
    // Trailing nub goes behind the body when side-on.
    const lBehind = right > 0.3, rBehind = left > 0.3;
    this.nubL.zIndex = lBehind ? -1 : 0;
    this.nubR.zIndex = rBehind ? -1 : 0;
    if (crushK > 0) {
      // Nubs splay flat: along the bubble face when side-crushed, straight
      // out when crushed from above / below.
      const f = crushK;
      this.nubR.position.set(BODY.x + BODY.w - 2, nubY + (crushX ? -4 : 3) * f);
      this.nubL.position.set(BODY.x + 2, nubY + (crushX ? 4 : 3) * f);
      this.nubR.rotation = crushX ? -1.05 * f : 0.25 * f;
      this.nubL.rotation = crushX ? -1.05 * f : -0.25 * f;
      const nl = 1 + (crushX ? 0.2 : -0.05) * f;
      this.nubR.scale.set(nl, 1 - 0.15 * f);
      this.nubL.scale.set(-nl, 1 - 0.15 * f);
      this.nubR.tint = this.nubL.tint = 0xffffff;
      this.nubL.zIndex = this.nubR.zIndex = -1;
    }
    this.sideL.alpha = 0.55 + right * 0.6 - left * 0.4;
    this.sideR.alpha = 0.55 + left * 0.6 - right * 0.4;

    // ---------------------------------------------------------- face
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 1;
      this.blinkT = 2 + hash01(this.id + t) * 2.6;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    const squint = Math.max(tuck * 0.8, shove * 0.7, strain * 0.5);
    const wide = dead ? 0 : Math.max(panicK, trapped ? 1 : 0, st === 'dying' && p.deathT < 0.18 ? 1 : 0);
    const spacing = 8.2 - Math.abs(lx) * 1.4 - up * 1;
    const ex = lx * 6.5;
    const ey = BODY.y + 13 + down * 3 - up * 6.5;
    let eyeH = (1 - up * 0.5) * (1 - 0.5 * cheer);
    eyeH *= 1 - Math.max(this.blink, squint) * 0.82;
    for (let i = 0; i < 2; i++) {
      const sgn = i === 0 ? -1 : 1;
      const x = ex + sgn * spacing * (1 - (sgn * lx > 0 ? 0 : Math.abs(lx) * 0.12));
      const e = this.eyes[i], w = this.whites[i], xe = this.xeyes[i];
      e.visible = !dead;
      xe.visible = dead;
      w.visible = !dead && wide > 0.05;
      e.position.set(x, ey);
      xe.position.set(x, ey);
      if (crushK > 0) {
        // Keep the X eyes readable on the pancake: counter the squash and lay
        // them along the long axis (stacked when side-crushed, like the fish).
        const by = BODY.y + BODY.h * 0.5;
        if (crushX) xe.position.set(0, by + sgn * 6.5);
        else xe.position.set(sgn * 8, by - 1);
        xe.scale.set(lerp(1, 0.92 / sx, crushK), lerp(1, 0.92 / sy, crushK));
      } else xe.scale.set(1);
      const ws = 1 + wide * 0.2;
      e.scale.set(ws * (wide > 0 ? 0.85 : 1), Math.max(0.12, eyeH) * ws * (wide > 0 ? 0.8 : 1));
      if (w.visible) {
        w.position.set(x, ey);
        w.scale.set(wide * (1 - up * 0.3), wide * (1 - up * 0.4));
        // Pupils jitter inside the whites when scared.
        e.position.x += Math.sin(t * 23 + i) * 0.6 * wide;
      }
    }
    // Mouth.
    const mode = dead ? 4 : trapped ? 3 : this.panic > 0.55 ? 1 : squint > 0.35 ? 2 : cheer > 0.4 ? 5 : 0;
    const mx = lx * 5.5, my = BODY.y + 21.5 + down * 2 - up * 4;
    this.mouth.g.position.set(mx, my);
    this.mouth.g.visible = mode !== 0 && up < 0.6 && crushK === 0;
    const open = mode === 3 ? Math.round((0.5 + 0.5 * Math.sin(t * 18)) * 4) : 0;
    this.mouth.draw(mode * 10 + open, (g) => drawMouth(g, mode, open / 4));

    // Sweat drops when panicking or trapped.
    const sweatOn = panicK > 0.5 || trapped;
    this.sweat.visible = sweatOn;
    if (sweatOn) {
      const u = (t * 1.6) % 1;
      const sideX = lx >= 0 ? -1 : 1;
      this.sweat.position.set(this.nudgeX + sideX * (25 + u * 4) * scale * Math.min(1, Math.max(0.5, (this.room - 6) / 30)), this.nudgeY + GROUND - 40 + u * 10 + rigY - GROUND);
      this.sweat.alpha = Math.min(1, (1 - u) * 2);
      this.sweat.scale.set(0.9 * scale);
    }

    // Invincible: rainbow outline + aura + twinkles (gold twinkles when celebrating).
    const inv = p.invincible > 0 && !dead;
    const twinkle = inv || cheer > 0.3;
    const flicker = inv && p.invincible < 1.5 ? (Math.sin(t * 30) > 0 ? 1 : 0.3) : 1;
    if (inv) {
      const hue = t * 0.9;
      this.outline.tint = mix(hsv(hue, 0.9, 0.9), C.outline, flicker < 1 ? 0.85 : 0.62);
      this.sheenC.visible = true;
      const sw = (t * 1.25) % 1;
      this.sheen.x = lerp(-48, 58, sw);
      this.sheen.tint = hsv(hue + 0.5, 0.35, 1);
      this.sheen.alpha = 0.55 * flicker;
      this.aura.visible = true;
      this.aura.tint = hsv(hue + 0.15, 0.7, 1);
      this.aura.alpha = (0.5 + 0.15 * Math.sin(t * 9)) * flicker;
      this.aura.width = this.aura.height = Math.min(96 + Math.sin(t * 6) * 6, this.room * 2 + 30);
      this.aura.position.set(this.nudgeX, -4 + this.nudgeY);
    } else {
      this.outline.tint = C.outline;
      this.aura.visible = false;
      this.sheenC.visible = false;
    }
    for (let i = 0; i < 4; i++) {
      const s = this.sparks[i];
      s.visible = twinkle;
      if (!twinkle) continue;
      const ph = (t * 0.8 + i / 4) % 1;
      const a = i * 1.9 + t * 1.3;
      const orbit = Math.min(1, Math.max(0.4, (this.room - 4) / 30));
      s.position.set(this.nudgeX + Math.cos(a) * 30 * orbit, this.nudgeY - 6 + Math.sin(a) * 22 * orbit);
      const k = Math.sin(ph * Math.PI);
      s.scale.set(0.12 + 0.2 * k);
      s.alpha = k * flicker;
      s.tint = inv ? hsv(t * 0.9 + i * 0.25, 0.4, 1) : 0xffe08a;
      s.rotation = t * 2;
    }

    // Trap shell.
    if (trapped) {
      const sh = this.ensureShell();
      sh.back.visible = sh.front.visible = true;
      sh.back.position.set(this.nudgeX, -3 + Math.sin(t * 3) * 2 + this.nudgeY);
      sh.front.position.copyFrom(sh.back.position);
      sh.update(t, clamp01(p.trapped / PLAYER_TRAP_TIME), 0, this.wiggle);
    } else if (this.shell) {
      this.shell.back.visible = this.shell.front.visible = false;
    }

    // Contact shadow.
    const sh = this.shadow;
    sh.position.set(pos.x, pos.y + (trapped ? 25 : 17));
    const sk = (1 - Math.min(0.6, liftShadow * 0.012)) * (st === 'crushed' ? 0 : 1) * Math.min(1, scale * 1.1 + 0.1);
    sh.width = 52 * sk;
    sh.height = 14 * sk;
    sh.alpha = 0.45 * alpha * (trapped ? 0.7 : 1);
    sh.visible = sk > 0.02;
  }

  destroy(): void {
    destroyTree(this.root);
    this.shadow.destroy();
  }
}

function elasticOut(x: number): number {
  if (x >= 1) return 1;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((Math.PI * 2) / 3)) + 1;
}

function drawMouth(g: Graphics, mode: number, open: number): void {
  const ink = C.outline;
  if (mode === 1) {
    // Panic "o".
    g.ellipse(0, 0.5, 2.6, 3.2).fill(0x3d0d08).stroke({ width: 1.5, color: ink });
    g.ellipse(0, 2, 1.5, 1).fill(0xff8a7a);
  } else if (mode === 2) {
    // Strain grit.
    g.roundRect(-4.5, -1.6, 9, 3.6, 1.6).fill(0xffffff).stroke({ width: 1.4, color: ink });
    g.moveTo(-4.3, 0.2).lineTo(4.3, 0.2).stroke({ width: 0.9, color: ink });
  } else if (mode === 3) {
    // Wail.
    const h = 2.2 + open * 2.6;
    g.moveTo(-4.2, -1).quadraticCurveTo(0, -2.5, 4.2, -1).quadraticCurveTo(3.6, h + 1, 0, h + 1.4).quadraticCurveTo(-3.6, h + 1, -4.2, -1).closePath();
    g.fill(0x3d0d08).stroke({ width: 1.4, color: ink, join: 'round' });
    g.ellipse(0, h, 2, 1).fill(0xff8a7a);
  } else if (mode === 5) {
    // Beaming open grin.
    g.moveTo(-5, -1.2).quadraticCurveTo(0, -0.2, 5, -1.2).quadraticCurveTo(4.4, 4.6, 0, 4.8).quadraticCurveTo(-4.4, 4.6, -5, -1.2).closePath();
    g.fill(0x3d0d08).stroke({ width: 1.5, color: ink, join: 'round' });
    g.ellipse(0, 3, 2.4, 1.2).fill(0xff8a7a);
  } else if (mode === 4) {
    g.moveTo(-3.6, 1.6).quadraticCurveTo(-1.8, -1, 0, 1.2).quadraticCurveTo(1.8, 3, 3.6, 0.4).stroke({ width: 1.6, color: ink, cap: 'round' });
  }
}
