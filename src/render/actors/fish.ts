/**
 * src/render/actors/fish.ts — FishView: one fish on screen. Turns an
 * EnemyState into a FishPose for the per-kind art and draws everything that
 * is common to all fish: facing flip/tilt, swim bob, squash spring, blink,
 * hatching from the egg, stunned stars, capture/trap shells, the push
 * wind-up badge, Whirl's dizzy bubbles, squished pancake with googly eyes,
 * and the contact shadow (decals).
 *
 * Separation from the floor (every kind): a dark ink outline (per-kind art),
 * a soft drop shadow tucked under the body (strong on light floors) and a
 * kind-coloured additive rim glow (strong on dark floors), see FishFrame.dark.
 *
 * Size: every kind fills ~80-90 % of a cell's height (deep bodies, big
 * heads and eyes) yet stays inside its own cell, so it never merges with the
 * neighbouring bubbles; nothing a fish draws (body, shell, overlays, tells)
 * ever crosses the arena frame (see clampToArena).
 *
 * Colour: a kind's body colour is never tinted (any biome, any state).
 * Hurry berserk shows as red glaring eyes, an anger mark and steam puffs
 * over the head, speed streaks behind and a red glow around the body.
 *
 * Tells, one beat ahead and readable from across the room. Every wind-up:
 * the fish swells and glows in the tell colour, and the bubble it is about
 * to hit gets a bright filled pulsing highlight with a crosshair
 * (drawTell, above every entity).
 *   pop wind-up   red: rapid lunging bites + crunch marks at the contact point.
 *   push wind-up  orange (Voltz: electric yellow, wrapped in lightning):
 *                 brace + "!" badge, chevrons marching down the whole lane
 *                 to an impact marker where the bubble will stop; right
 *                 after the launch the fish lunges after it.
 *   Spitz charge  cyan: puffed-up spiny ball + a bright marching dashed aim
 *                 line along its row to an impact marker (drawAim, floor).
 *   Whirl rest    pale, curled, heaving, breath puffs, sweat.
 */

import { Container, Graphics, GraphicsContext, Sprite } from 'pixi.js';
import { BUBBLE_R, CELL, ENEMY_PARAMS, FIELD_H, FIELD_W, SPITZ_CHARGE_TIME, WHIRL_REST_TIME } from '../../sim/constants';
import type { EnemyKind, EnemyState, Vec2 } from '../../sim/types';
import type { EyeMode } from './eye';
import { GnasherArt } from './gnasher';
import { Squash, approach, clamp, easeOutBack, clamp01, damp, destroyTree, drawStar, elastic, glowTexture, grad, hash01, lerp, smooth, softTexture } from './paint';
import { SHELL_R, Shell } from './shell';
import { SpitzArt } from './spitz';
import type { FishArt, FishPose } from './types';
import { VoltzArt } from './voltz';
import { WhirlArt } from './whirl';

function makeArt(kind: EnemyKind): FishArt {
  switch (kind) {
    case 'gnasher':
      return new GnasherArt();
    case 'voltz':
      return new VoltzArt();
    case 'spitz':
      return new SpitzArt();
    case 'whirl':
      return new WhirlArt();
  }
}

/** A still portrait of a fish exactly as it swims in the arena (HUD icons). */
export function fishPortrait(kind: EnemyKind): Container {
  const art = makeArt(kind);
  art.pose({
    t: 0.4, dt: 0, swim: 0.2, wag: 0.6, lookX: 0.8, lookY: 0.1, mouth: 0, lidTop: LOOK[kind].lidTop * 0.7, lidBot: 0, angry: 0.3, worry: 0,
    eye: 'normal', coil: 0, crackle: 0, charge: 0, rest: 0, spin: 0, pant: 0, headTurn: 0, flat: 0, lod: 0, rage: 0, tell: 0, low: false, dark: 0,
  });
  return art.root;
}

/**
 * Per-kind resting look. len × h: drawn size (px); box: art-space extents
 * [back, front, top, bottom] from the art origin (facing +x), used to keep
 * the fish inside the arena; head: art-space y of the top of the head.
 */
const LOOK: Record<EnemyKind, { lidTop: number; lidBot: number; shadowW: number; scale: number; len: number; h: number; box: readonly [number, number, number, number] }> = {
  gnasher: { lidTop: 0.5, lidBot: 0.08, shadowW: 54, scale: 1.0, len: 58, h: 49, box: [29, 31, 30, 20] },
  voltz: { lidTop: 0.12, lidBot: 0.12, shadowW: 46, scale: 1.0, len: 49, h: 55, box: [25, 26, 29, 27] },
  spitz: { lidTop: 0.42, lidBot: 0.24, shadowW: 54, scale: 1.0, len: 57, h: 50, box: [31, 28, 31, 21] },
  whirl: { lidTop: 0.0, lidBot: 0.0, shadowW: 50, scale: 1.0, len: 55, h: 55, box: [28, 28, 28, 28] },
};
/** Arena margin (px) nothing a fish draws may cross (clears the frame's inner lip). */
const EDGE = 9;
/** Tell colours: pop (red), push (orange), Voltz push (electric yellow), Spitz trap (cyan). */
const TELL_POP = 0xff3d5a;
const TELL_PUSH = 0xff9a2e;
const TELL_ZAP = 0xffe23d;
const TELL_TRAP = 0x6ff4ff;
const TELL_INK = 0x24060a;
/** A squished fish's pancake never spans more than this across the bubble face. */
const PANCAKE_SPAN = 56;
/** Rim-glow colour per kind (additive, light). */
const GLOW: Record<EnemyKind, number> = { gnasher: 0x6ff7da, voltz: 0xc8a8ff, spitz: 0x9fd0ff, whirl: 0xff94b4 };
/** Seconds a squished pancake lingers after its bubble stops. */
const REMNANT_TIME = 0.75;
/** Seconds of the post-launch lunge. */
const SHOVE_TIME = 0.32;

let shared: Record<string, GraphicsContext> | null = null;
function sharedCtx(): Record<string, GraphicsContext> {
  if (shared) return shared;
  const badge = new GraphicsContext();
  badge.circle(0, 0, 12.5).fill(0x0d1b26).circle(0, 0, 10.6).fill(grad([
    [0, 0xffd27a],
    [1, 0xff5a2e],
  ]));
  badge.roundRect(-2.1, -7.6, 4.2, 9.2, 1.8).fill(0xffffff).circle(0, 5, 2.2).fill(0xffffff);
  const badgePop = new GraphicsContext();
  badgePop.circle(0, 0, 12.5).fill(0x1f0508).circle(0, 0, 10.6).fill(grad([
    [0, 0xff9a9a],
    [1, 0xd4102c],
  ]));
  badgePop.roundRect(-2.1, -7.6, 4.2, 9.2, 1.8).fill(0xffffff).circle(0, 5, 2.2).fill(0xffffff);
  const star = new GraphicsContext();
  drawStar(star, 0, 0, 4.6, 0xffe066, 0x7a4a00);
  const sweat = new GraphicsContext();
  sweat.moveTo(0, -4).quadraticCurveTo(3.4, 0.5, 2.6, 2.4).quadraticCurveTo(0, 5, -2.6, 2.4).quadraticCurveTo(-3.4, 0.5, 0, -4).closePath();
  sweat.fill(0x9fe6ff).stroke({ width: 1.2, color: 0x1b4f6e, join: 'round' });
  sweat.circle(-0.9, 1.2, 0.9).fill({ color: 0xffffff, alpha: 0.9 });
  const bub = new GraphicsContext();
  bub.circle(0, 0, 3).fill({ color: 0xcff6ff, alpha: 0.25 }).stroke({ width: 1.2, color: 0xe8fbff, alpha: 0.9 });
  bub.circle(-1, -1, 0.8).fill({ color: 0xffffff, alpha: 0.95 });
  const googly = new GraphicsContext();
  googly.circle(0, 0, 7.6).fill(0x0d1b26).circle(0, 0, 6.2).fill(grad([
    [0, 0xffffff],
    [1, 0xdde6ee],
  ]));
  googly.ellipse(-2.2, -2.6, 2, 1.2).fill({ color: 0xffffff, alpha: 0.9 });
  const pupil = new GraphicsContext();
  pupil.circle(0, 0, 3).fill(0x0d1b26).circle(-0.9, -0.9, 0.85).fill(0xffffff);
  const puff = new GraphicsContext();
  puff.circle(0, 0, 4.2).circle(4.4, -1.2, 3.2).circle(-3.8, -0.8, 3).fill({ color: 0xffffff, alpha: 0.9 });
  puff.circle(0, 0, 4.2).circle(4.4, -1.2, 3.2).circle(-3.8, -0.8, 3).stroke({ width: 1.2, color: 0x3a5a6e, alpha: 0.5 });
  // Anger mark (berserk): four red veins bulging around a point.
  const vein = new GraphicsContext();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const c = Math.cos(a), s = Math.sin(a);
    // A bracket bent toward the centre in each quadrant.
    const p0x = c * 7 - s * 3.6, p0y = s * 7 + c * 3.6;
    const p1x = c * 7 + s * 3.6, p1y = s * 7 - c * 3.6;
    vein.moveTo(p0x, p0y).quadraticCurveTo(c * 2.6, s * 2.6, p1x, p1y);
  }
  vein.stroke({ width: 5.4, color: 0x3a0006, cap: 'round', join: 'round' });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const c = Math.cos(a), s = Math.sin(a);
    const p0x = c * 7 - s * 3.6, p0y = s * 7 + c * 3.6;
    const p1x = c * 7 + s * 3.6, p1y = s * 7 - c * 3.6;
    vein.moveTo(p0x, p0y).quadraticCurveTo(c * 2.6, s * 2.6, p1x, p1y);
  }
  vein.stroke({ width: 2.8, color: 0xff2d3a, cap: 'round', join: 'round' });
  shared = { badge, badgePop, star, sweat, bub, googly, pupil, puff, vein };
  return shared;
}

export interface FishFrame {
  dt: number;
  pos: Vec2;
  player: Vec2;
  /** y of the bubble a squished fish is stuck to (NaN if none). */
  bubbleY: number;
  /** Squished: 0 = pressed on the bubble itself, 1+ = stacked further out. */
  stack: number;
  /** 0 light floor (sunlit shallows) → 1 darkest floor (abyss). */
  dark: number;
  /** App quality is 'low': thin the heavy effects. */
  low: boolean;
}

export class FishView {
  readonly root = new Container();
  readonly shadow: Sprite;
  /**
   * Wind-up "!" badges, hosted by index.ts in entities just above the tells
   * (arena coordinates, follows root) so no neighbouring bubble or tell
   * graphic ever covers them.
   */
  readonly marks = new Container();
  private readonly squashC = new Container();
  private readonly rig = new Container();
  private readonly art: FishArt;
  private readonly overlay = new Container();
  private shell: Shell | null = null;
  private googly: Container | null = null;
  private googlyPupils: Graphics[] = [];
  private readonly stars: Graphics[] = [];
  private readonly badge: Graphics;
  private readonly badgePop: Graphics;
  private readonly sweat: Graphics;
  private readonly bubs: Graphics[] = [];
  /** Additive rim glow (dark floors) and soft drop shadow (light floors). */
  private readonly glow: Sprite;
  /** Painted (normal-blend) halo for tells and rage: reads on light floors too. */
  private readonly aura: Sprite;
  private readonly drop: Sprite;
  private readonly puffs: Graphics[] = [];
  /** Berserk: anger mark. */
  private readonly vein: Graphics;
  private readonly sq = new Squash();
  private readonly pose: FishPose = {
    t: 0, dt: 0, swim: 0, wag: 0, lookX: 1, lookY: 0, mouth: 0, lidTop: 0, lidBot: 0, angry: 0, worry: 0,
    eye: 'normal', coil: 0, crackle: 0, charge: 0, rest: 0, spin: 0, pant: 0, headTurn: 0, flat: 0, lod: 0, rage: 0, tell: 0, low: false, dark: 0,
  };
  private t = 0;
  private flip = 1;
  private tilt = 0;
  private swim = 0;
  private lookX = 1;
  private lookY = 0;
  private mouth = 0;
  private rage = 0;
  private blinkT: number;
  private blink = 0;
  private chomp = 0;
  private appear = 1;
  private lastState = '';
  private spin = 0;
  private restK = 0;
  private coil = 0;
  private headTurn = 0;
  /** Seconds since this view saw the current state (view-side clock). */
  private stT = 0;
  private lastStateT = 0;
  private lastStack = 0;
  /** Post-launch lunge: seconds left and direction. */
  private shoveT = 0;
  private shoveX = 0;
  private shoveY = 0;
  /** Remnant (pancake peeling off after 'splat'): seconds since it started, or -1. */
  private remT = -1;
  private remDX = 0;
  private remDY = 0;
  /** Wind-up progress 0..1 (drawTell). */
  private tellK = 0;

  constructor(readonly id: number, readonly kind: EnemyKind, private readonly phase: number) {
    const c = sharedCtx();
    this.art = makeArt(kind);
    this.shadow = new Sprite(softTexture());
    this.shadow.anchor.set(0.5);
    this.shadow.tint = 0x00121c;
    this.glow = new Sprite(glowTexture());
    this.glow.anchor.set(0.5);
    this.glow.tint = GLOW[kind];
    this.glow.blendMode = 'add';
    this.aura = new Sprite(softTexture());
    this.aura.anchor.set(0.5);
    this.aura.visible = false;
    this.drop = new Sprite(softTexture());
    this.drop.anchor.set(0.5);
    this.drop.tint = 0x00121c;
    this.badge = new Graphics(c.badge);
    this.badge.visible = false;
    this.badgePop = new Graphics(c.badgePop);
    this.badgePop.visible = false;
    this.sweat = new Graphics(c.sweat);
    this.sweat.visible = false;
    for (let i = 0; i < 3; i++) {
      const s = new Graphics(c.star);
      s.visible = false;
      this.stars.push(s);
      const b = new Graphics(c.bub);
      b.visible = false;
      this.bubs.push(b);
    }
    for (let i = 0; i < 3; i++) {
      if (i < 2) {
        const pf = new Graphics(c.puff);
        pf.visible = false;
        this.puffs.push(pf);
      }
    }
    this.vein = new Graphics(c.vein);
    this.vein.visible = false;
    this.rig.addChild(this.art.root);
    this.squashC.addChild(this.rig);
    this.overlay.addChild(...this.puffs, ...this.bubs, ...this.stars, this.sweat, this.vein);
    this.marks.addChild(this.badge, this.badgePop);
    this.marks.visible = false;
    this.root.addChild(this.drop, this.aura, this.glow, this.squashC, this.overlay);
    this.blinkT = 1 + hash01(id) * 3;
    this.spin = phase * 6;
  }

  /** Event hooks from index.ts. */
  punch(x: number, y: number): void {
    this.sq.punch(x, y);
  }
  snap(): void {
    this.chomp = 0.45;
  }
  reappear(): void {
    this.appear = 0;
    this.sq.reset();
  }
  /** It just launched a bubble: lunge after it (follow-through of the push tell). */
  shove(dir: Vec2): void {
    this.shoveT = SHOVE_TIME;
    this.shoveX = dir.x;
    this.shoveY = dir.y;
    this.sq.punch(Math.abs(dir.x) * 3.5 - Math.abs(dir.y) * 1.5, Math.abs(dir.y) * 3.5 - Math.abs(dir.x) * 1.5);
  }

  private ensureShell(v: 'capture' | 'trap'): Shell {
    if (!this.shell) {
      this.shell = new Shell(v);
      this.root.addChildAt(this.shell.back, this.root.getChildIndex(this.squashC));
      this.root.addChildAt(this.shell.front, this.root.getChildIndex(this.squashC) + 1);
    }
    this.shell.setVariant(v);
    return this.shell;
  }

  private ensureGoogly(): Container {
    if (!this.googly) {
      const c = sharedCtx();
      this.googly = new Container();
      for (let i = 0; i < 2; i++) {
        const e = new Container();
        const w = new Graphics(c.googly);
        const p = new Graphics(c.pupil);
        e.addChild(w, p);
        this.googlyPupils.push(p);
        this.googly.addChild(e);
      }
      this.overlay.addChild(this.googly);
    }
    return this.googly;
  }

  update(e: EnemyState, f: FishFrame): void {
    const dt = f.dt;
    const st = e.state;
    // A new state, or the same state restarted (its sim clock jumped back).
    if (st !== this.lastState || e.stateT + 0.05 < this.lastStateT) {
      this.onEnter(st);
      this.lastState = st;
      this.stT = 0;
    }
    this.lastStateT = e.stateT;
    this.stT += dt;
    const berserk = e.berserk;
    const rate = berserk ? 1.6 : 1;
    this.t += dt * rate;
    const t = this.t;
    const P = this.pose;
    const look = LOOK[this.kind];
    const isWhirl = this.kind === 'whirl';
    const isVoltz = this.kind === 'voltz';

    // ---------------------------------------------------------- facing
    if (e.facing.x !== 0) this.flip = approach(this.flip, e.facing.x, dt * 11);
    const flipSign = this.flip >= 0 ? 1 : -1;
    // Vertical facing tilts the body nose-up / nose-down. Exceptions: Whirl is
    // radial, a squished fish lies flat on the bubble, and Voltz keeps its S
    // upright (its head alone turns up or down).
    const level = isWhirl || isVoltz || st === 'squished';
    const tiltTarget = !level && e.facing.y !== 0 ? e.facing.y * 0.55 * flipSign : 0;
    this.tilt = st === 'squished' ? 0 : lerp(this.tilt, tiltTarget, damp(12, dt));
    this.headTurn = lerp(this.headTurn, isVoltz && st !== 'squished' ? e.facing.y * 0.55 : 0, damp(10, dt));
    // Look at Clawd (eyes follow him), eased.
    let lx = f.player.x - f.pos.x, ly = f.player.y - f.pos.y;
    const ll = Math.hypot(lx, ly);
    if (ll > 1) {
      lx /= ll;
      ly /= ll;
    } else {
      lx = e.facing.x;
      ly = e.facing.y;
    }
    if (st === 'windup' || st === 'charge') {
      lx = e.facing.x;
      ly = e.facing.y;
    }
    const lxa = isWhirl ? lx : lx * flipSign;
    this.lookX = lerp(this.lookX, lxa, damp(8, dt));
    this.lookY = lerp(this.lookY, ly, damp(8, dt));

    // ---------------------------------------------------------- baseline pose
    const moving = e.moving;
    this.swim = lerp(this.swim, moving ? 1 : 0.25, damp(6, dt));
    P.wag += dt * rate * (moving ? 6 + e.speed * 1.8 : 3.2);
    P.t = t;
    P.dt = dt;
    P.swim = this.swim;
    P.lookX = this.lookX;
    P.lookY = this.lookY;
    P.lidTop = look.lidTop;
    P.lidBot = look.lidBot;
    P.angry = 0;
    P.worry = 0;
    P.eye = 'normal';
    P.charge = 0;
    P.rest = 0;
    P.pant = 0;
    P.crackle = 0;
    P.headTurn = this.headTurn;
    P.flat = 0;
    P.tell = 0;
    P.low = f.low;
    P.dark = f.dark;
    // Procedural bodies (Voltz) re-tessellate at ~45 Hz while swimming and
    // 30 Hz at rest (their transforms still move every frame); tells and
    // trapped wriggles force every frame; low quality halves it.
    P.lod = f.low ? (moving ? 1 / 24 : 1 / 15) : moving ? 1 / 45 : 1 / 30;
    let coilTarget = 0;
    let mouthTarget = 0;
    let bob = Math.sin(t * 3.6 + this.phase * 6) * 1.2;
    let lift = -2; // fish hover a little above the floor
    let rot = 0;
    let artScale = look.scale;
    let shellOn: 'capture' | 'trap' | null = null;
    let shellWarn = 0;
    let shadowK = 1;
    let shadowDY = 21;
    this.sq.tx = 0;
    this.sq.ty = 0;
    let badge = false;
    let badgePop = false;
    let starsOn = false;
    let sweatOn = false;
    let bubsOn = false;
    let googlyOn = false;
    let ox = 0, oy = 0;
    /** Wind-up / charge tell: 0..1 intensity and colour (fish swells and glows). */
    let tell = 0;
    let tellCol = TELL_POP;

    if (st === 'wander') {
      P.lidTop = look.lidTop + (this.kind === 'gnasher' ? 0.1 : 0.05);
      bob *= 1.2;
      if (moving) {
        const ax = Math.abs(e.moveDir.x);
        this.sq.tx = ax * 0.04 - (1 - ax) * 0.03;
        this.sq.ty = (1 - ax) * 0.04 - ax * 0.03;
      }
    } else if (st === 'chase') {
      P.lidTop = Math.max(0, look.lidTop - 0.18);
      P.angry = 0.75;
      mouthTarget = this.kind === 'gnasher' ? 0.18 + 0.12 * Math.sin(t * 9) : isVoltz ? 0.25 : 0.1;
      if (moving) {
        const ax = Math.abs(e.moveDir.x);
        this.sq.tx = ax * 0.08 - (1 - ax) * 0.05;
        this.sq.ty = (1 - ax) * 0.08 - ax * 0.05;
      }
      rot = isWhirl || isVoltz ? 0 : 0.06 * flipSign * (moving ? 1 : 0.3);
      bob *= 0.6;
    } else if (st === 'windup' && e.windup) {
      const total = e.stateTotal > 0 ? e.stateTotal : e.windup.push ? ENEMY_PARAMS[this.kind].pushWind : ENEMY_PARAMS[this.kind].popWind;
      const k = clamp01(e.stateT / total);
      const d = e.windup.dir;
      const ax = Math.abs(d.x), ay = Math.abs(d.y);
      this.tellK = k;
      tell = smooth(0, 0.15, k);
      if (e.windup.push) {
        tellCol = isVoltz ? TELL_ZAP : TELL_PUSH;
        P.angry = 1;
        P.lidTop = Math.max(0, look.lidTop - 0.3);
        // Brace hard: compress along the push axis, bulge across, lean back.
        const kb = Math.min(1, k * 2.5);
        ox = -d.x * 5 * kb;
        oy = -d.y * 5 * kb;
        if (isVoltz) {
          // Crackling coil: winds up fast, electric from the first frame.
          coilTarget = Math.min(1, k * 2.2);
          P.crackle = 0.7 + 0.3 * k;
          P.lod = f.low ? 1 / 30 : 0;
          // Upright S, head turned toward a vertical push.
          P.headTurn = d.y * 0.7 * smooth(0, 0.3, k);
          ox = -d.x * 3 * kb;
          oy = -d.y * 2 * kb;
        } else {
          this.sq.tx = -ax * 0.2 * kb + ay * 0.12 * kb;
          this.sq.ty = -ay * 0.2 * kb + ax * 0.12 * kb;
          badge = true;
          const shake = Math.sin(t * 55) * 1.6 * kb;
          ox += shake * (1 - ax);
          oy += shake * ax;
        }
      } else if (isVoltz) {
        badgePop = true;
        // Voltz pop = a short, dead-still pause (head drawn back, eyes
        // narrowed), then one snap: unlike the crackling push coil.
        const snap = smooth(0.62, 0.78, k) * (1 - smooth(0.9, 1, k));
        P.lidTop = 0.5 * (1 - snap);
        P.angry = 0.6;
        this.swim = 0;
        P.wag -= dt * rate * 3.2;
        mouthTarget = snap;
        this.mouth = snap;
        ox = d.x * (-3 * (1 - snap) + 7 * snap);
        oy = d.y * (-3 * (1 - snap) + 7 * snap);
        P.headTurn = d.y * 0.6;
      } else if (this.kind === 'spitz') {
        // Spitz pop: rears back and puffs up, sighting down its aim line,
        // then snaps forward at the very end.
        badgePop = true;
        const snap = smooth(0.82, 0.92, k) * (1 - smooth(0.95, 1, k));
        const rear = smooth(0, 0.2, k) * (1 - snap);
        P.charge = 0.35 * rear;
        P.angry = 0.9;
        P.lidTop = 0.35;
        mouthTarget = 0.3 + 0.7 * snap;
        ox = d.x * (-5 * rear + 6 * snap);
        oy = d.y * (-5 * rear + 6 * snap);
      } else {
        // Pop: rapid lunging bites at the bubble (open wide while pulling
        // back, then snap shut against the film).
        badgePop = true;
        const bites = Math.max(1, Math.round(total * 3.6));
        const u = (k * bites) % 1;
        const back = smooth(0, 0.45, u) * (1 - smooth(0.55, 0.7, u));
        const snap = smooth(0.55, 0.7, u) * (1 - smooth(0.85, 1, u));
        mouthTarget = back;
        this.mouth = Math.max(back, this.mouth * 0.5);
        P.lidTop = this.kind === 'gnasher' ? 0.2 : Math.max(0, look.lidTop - 0.2);
        P.angry = 0.85;
        ox = d.x * (-3 * back + 6 * snap);
        oy = d.y * (-3 * back + 6 * snap);
        this.sq.tx = ax * (0.12 * snap - 0.08 * back) - ay * 0.06 * snap;
        this.sq.ty = ay * (0.12 * snap - 0.08 * back) - ax * 0.06 * snap;
      }
      bob *= 0.3;
    } else if (st === 'charge') {
      const k = clamp01(e.stateT / (e.stateTotal > 0 ? e.stateTotal : SPITZ_CHARGE_TIME));
      P.charge = smooth(0, 0.85, k);
      P.angry = 0.6;
      P.lidTop = 0.3;
      P.lidBot = 0.3;
      tell = smooth(0, 0.12, k);
      tellCol = TELL_TRAP;
      if (e.aim) {
        ox = -e.aim.dir.x * 3 * k;
        oy = -e.aim.dir.y * 3 * k;
      }
      bob *= 0.4;
    } else if (st === 'rest') {
      const total = e.stateTotal > 0 ? e.stateTotal : WHIRL_REST_TIME;
      const k = smooth(0, 0.12, e.stateT) * (1 - smooth(total - 0.15, total, e.stateT));
      this.restK = k;
      P.rest = k;
      P.pant = k;
      P.worry = 0.5 * k;
      bubsOn = k > 0.2;
      sweatOn = k > 0.2;
      bob *= 0.4;
      lift = -1;
    } else if (st === 'stunned') {
      P.eye = 'spiral';
      mouthTarget = 0.55;
      starsOn = true;
      rot = Math.sin(t * 7) * 0.16;
      this.swim = lerp(this.swim, 0, damp(8, dt));
      bob = Math.sin(t * 2.5) * 0.8;
      lift = 0;
      if (this.kind === 'whirl') P.rest = 0.3;
    } else if (st === 'captured' || st === 'trapped') {
      const trapped = st === 'trapped';
      shellOn = trapped ? 'trap' : 'capture';
      // Inside the shell the fish keeps its own size class: a big fish
      // fills the bubble.
      artScale = (SHELL_R * 2 - 9) / Math.max(look.len, look.h);
      P.eye = 'wide';
      P.worry = 1;
      mouthTarget = trapped ? 0.35 + 0.3 * Math.sin(t * 13) : 0.35;
      this.swim = trapped ? 1 : 0.65;
      P.wag += dt * (trapped ? 14 : 4);
      rot = trapped ? Math.sin(t * 11) * 0.18 : Math.sin(t * 1.3 + this.phase * 5) * 0.35;
      bob = Math.sin(t * 2.2 + this.phase * 4) * 2.2;
      lift = -6;
      shadowK = 1.15;
      shadowDY = 26;
      sweatOn = trapped || e.stateLeft < 2.2;
      if (trapped) P.lod = f.low ? 1 / 30 : 0;
      if (e.stateLeft > 0 && e.stateLeft < 1.5) shellWarn = 1;
      if (this.kind === 'whirl') P.spin = this.spin;
    } else if (st === 'squished') {
      googlyOn = true;
      P.eye = 'closed';
      P.flat = Math.min(1, this.stT / 0.09);
      this.remDX = e.squashDir.x;
      this.remDY = e.squashDir.y;
      this.lastStack = f.stack;
      P.lod = Infinity;
      mouthTarget = 0.8;
      this.swim = 0;
      bob = 0;
      lift = 0;
      shadowK = 0;
    } else if (st === 'hatching') {
      // The egg bubble (bubbles + fx) shatters on 'hatch'; the fish springs
      // out of it from the silhouette's size: a stretched pop with overshoot,
      // eyes squeezed shut, then a surprised wide-eyed blink and a shake-off.
      const u = this.stT;
      const grow = clamp01(u / 0.3);
      artScale *= lerp(0.55, 1, easeOutBack(grow, 3.2));
      P.eye = u < 0.12 ? 'closed' : u < 0.36 ? 'wide' : 'normal';
      P.lidTop = u < 0.36 ? 0 : look.lidTop;
      mouthTarget = u > 0.1 && u < 0.4 ? 0.5 : 0;
      const shake = smooth(0.26, 0.32, u) * (1 - smooth(0.42, 0.55, u));
      rot = Math.sin(u * 46) * 0.16 * shake;
      ox = Math.sin(u * 46 + 1) * 1.2 * shake;
      shadowK = 0.4 + 0.6 * grow;
      lift = -2 * grow;
      bob *= grow;
    }

    // Follow-through after launching a bubble: lunge after it (Voltz
    // discharges its charge in a flash of sparks).
    if (this.shoveT > 0) {
      this.shoveT = Math.max(0, this.shoveT - dt);
      const u = 1 - this.shoveT / SHOVE_TIME;
      const lunge = u < 0.22 ? easeOutBack(u / 0.22, 2) : 1 - smooth(0.22, 1, u);
      ox += this.shoveX * 8 * lunge;
      oy += this.shoveY * 8 * lunge;
      P.angry = Math.max(P.angry, 0.8);
      mouthTarget = Math.max(mouthTarget, 0.6 * lunge);
      if (isVoltz) {
        P.crackle = Math.max(P.crackle, 1 - smooth(0.3, 1, u));
        P.lod = f.low ? 1 / 30 : 0;
      }
    }

    // The tell: swell (pulsing) in the tell colour.
    const pulse = 0.5 + 0.5 * Math.sin(t * 26);
    P.tell = tell;
    if (tell > 0) artScale *= 1 + tell * (st === 'charge' ? 0.03 + 0.03 * pulse : 0.07 + 0.05 * pulse);

    // Hurry berserk: angry red glare, anger mark, steam, speed streaks and a
    // red glow around the body. The body colour itself never changes.
    this.rage = lerp(this.rage, berserk ? 1 : 0, damp(3, dt));
    const rageOn = this.rage > 0.02 && st !== 'squished' && st !== 'captured' && st !== 'trapped' && st !== 'hatching';
    const rage = rageOn ? this.rage : 0;
    P.rage = rage;
    if (rage > 0 && P.eye === 'normal') {
      P.angry = Math.max(P.angry, rage);
      P.lidTop = Math.max(0, P.lidTop - 0.2 * rage);
    }

    // Blink (never while the eye has a special mode).
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 1;
      this.blinkT = 1.8 + hash01(this.id + t) * 3.2;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    if (P.eye === 'normal' && this.blink > 0 && rage < 0.5) P.lidTop = Math.max(P.lidTop, Math.min(1, this.blink * 1.6));

    // Mouth: event chomp snaps it shut hard.
    if (this.chomp > 0) {
      this.chomp -= dt;
      mouthTarget = this.chomp > 0.25 ? 1 : 0;
    }
    this.mouth = lerp(this.mouth, mouthTarget, damp(22, dt));
    P.mouth = this.mouth;
    this.coil = lerp(this.coil, coilTarget, damp(14, dt));
    P.coil = this.coil;
    if (st !== 'rest') this.restK = 0;

    // Whirl spin: races when moving, idles slowly, nearly stops at rest.
    if (isWhirl) {
      const sp = st === 'rest' ? 0.4 : st === 'stunned' ? 5 : st === 'captured' || st === 'trapped' ? 1 : moving ? 9 * rate : 1.4;
      this.spin += dt * sp * (e.facing.x < 0 ? -1 : 1);
      P.spin = this.spin;
    }

    // ---------------------------------------------------------- transforms
    this.sq.step(dt);
    this.appear = Math.min(1, this.appear + dt * 4);
    const ap = this.appear < 1 ? Math.max(0.05, elastic(this.appear)) : 1;
    this.root.position.set(f.pos.x, f.pos.y);
    // Squished stacks: the fish pressed on the bubble draws over the ones
    // further out, so every pair of googly eyes stays visible.
    // A squished fish also sorts a row in front of its neighbours so the
    // pancake reads in full the instant it lands, whatever is beside it.
    this.root.zIndex = (Number.isNaN(f.bubbleY) ? f.pos.y : Math.max(f.pos.y, f.bubbleY + 3) + CELL - f.stack * 0.01) + 0.5;
    this.rig.scale.set(isWhirl ? artScale : this.flip * artScale, artScale);
    if (!isWhirl && Math.abs(this.flip) < 0.999) {
      // Mid-turn: squash a little so the flip reads as a turn, not a pop.
      this.rig.scale.y = artScale * (1 + (1 - Math.abs(this.flip)) * 0.12);
    }
    this.rig.rotation = this.tilt + rot;
    this.art.pose(P);

    let scx: number, scy: number;
    if (googlyOn) {
      // Pancake: flattened along the push axis, slightly widened across it
      // (fins fold, see FishPose.flat) so it stays inside the bubble's span,
      // and pressed a couple of pixels into the bubble film.
      const d = e.squashDir;
      const ax = Math.abs(d.x) > 0 ? 1 : 0;
      const k = Math.min(1, this.stT / 0.09);
      const jig = Math.sin(this.stT * 34) * Math.exp(-this.stT * 5) * 0.12;
      // Across the push axis: a fish crushed sideways spreads up to its
      // bubble's span; one crushed from above / below lies along its length,
      // which is squeezed to fit the bubble face.
      const across = ax ? Math.min(1.12, PANCAKE_SPAN / look.h) : Math.min(1.1, PANCAKE_SPAN / look.len);
      const thin = lerp(1, 0.34, k) * (1 - jig), wide = lerp(1, across, k) * (1 + jig * 0.6);
      scx = ax ? thin : wide;
      scy = ax ? wide : thin;
      ox = -d.x * 2 * k;
      oy = -d.y * 2 * k;
      this.rig.rotation = 0;
    } else {
      scx = (1 + this.sq.x) * ap;
      scy = (1 + this.sq.y) * ap;
      oy += lift + bob;
    }
    // Keep every pixel inside the arena frame (edge cells, lunges, shells).
    const [sx0, sy0] = this.clampToArena(f.pos, ox, oy, scx * artScale, scy * artScale, this.rig.rotation, shellOn ? 0 : P.crackle, shellOn ? SHELL_R + 2 : 0, flipSign);
    ox += sx0;
    oy += sy0;
    this.squashC.scale.set(scx, scy);
    this.squashC.position.set(ox, oy);
    const bx = ox, by = oy;
    // Separation from the floor: rim glow (dark floors) + drop shadow (light);
    // during a tell the glow becomes a bright pulsing aura in the tell colour.
    const dk = f.dark;
    const sz = (googlyOn ? 0.6 : shellOn ? 0.85 : 1) * ap;
    this.glow.visible = true;
    if (tell > 0) {
      this.glow.tint = tellCol;
      this.glow.alpha = tell * (0.4 + 0.25 * pulse);
      this.glow.width = look.len * (1.55 + 0.15 * pulse) * artScale;
      this.glow.height = look.h * (1.45 + 0.15 * pulse) * artScale;
    } else {
      this.glow.tint = GLOW[this.kind];
      this.glow.alpha = 0.22 * dk * ap;
      this.glow.width = look.len * 1.25 * sz;
      this.glow.height = look.h * 1.12 * sz;
    }
    this.glow.position.set(bx, by - 1);
    this.drop.visible = !googlyOn && !shellOn;
    if (this.drop.visible) {
      this.drop.alpha = (0.4 - 0.22 * dk) * ap;
      this.drop.width = look.len * 0.92 * artScale;
      this.drop.height = look.h * 0.62 * artScale;
      this.drop.position.set(bx + 1.5, by + 7);
    }
    // Painted halo: the tell colour while winding up, angry red when berserk.
    const auraK = tell > 0 ? tell : rage > 0.05 ? rage : 0;
    this.aura.visible = auraK > 0;
    if (this.aura.visible) {
      const tl = tell > 0;
      this.aura.tint = tl ? tellCol : 0xff2626;
      this.aura.alpha = auraK * (tl ? 0.4 + 0.2 * pulse : 0.38 + 0.1 * Math.sin(t * 9));
      const room = Math.min(f.pos.x + bx, f.pos.y + by, FIELD_W - f.pos.x - bx, FIELD_H - f.pos.y - by);
      this.aura.width = Math.min(look.len * (tl ? 1.62 + 0.1 * pulse : 1.5) * artScale, room * 2 + 12);
      this.aura.height = Math.min(look.h * (tl ? 1.52 + 0.1 * pulse : 1.42) * artScale, room * 2 + 12);
      this.aura.position.set(bx, by - 1);
    }

    // Overlays stay inside the arena too.
    const yMin = EDGE - f.pos.y, yMax = FIELD_H - EDGE - f.pos.y;
    const xMin = EDGE - f.pos.x, xMax = FIELD_W - EDGE - f.pos.x;
    const oyc = (y: number, r: number) => clamp(y, yMin + r, yMax - r);
    const oxc = (x: number, r: number) => clamp(x, xMin + r, xMax - r);
    const headY = by - (look.box[2] - 5) * artScale;

    // Anger mark pulsing over the head.
    this.vein.visible = rage > 0.3;
    if (this.vein.visible) {
      const beat = 1 + 0.18 * Math.max(0, Math.sin(t * 9));
      this.vein.scale.set(beat * Math.min(1, rage * 1.5));
      this.vein.position.set(oxc(bx + (isWhirl ? 13 : flipSign * 12), 10), oyc(headY - 4, 10));
    }
    // Whirl breath puffs while resting.
    const puffOn = st === 'rest' && this.restK > 0.2;
    for (let i = 0; i < 2; i++) {
      const pf = this.puffs[i];
      pf.visible = puffOn;
      if (!puffOn) continue;
      const u = (t * 2.2 + i * 0.5) % 1;
      const side = i === 0 ? -1 : 1;
      pf.position.set(oxc(bx + side * (8 + u * 18) + this.lookX * 2, 8), oyc(by + 6 - u * 14, 8));
      pf.scale.set(0.7 + u * 1.0);
      pf.alpha = Math.min(1, u * 5) * (1 - u) * 1.2 * this.restK;
    }

    // Shell.
    if (shellOn) {
      const s = this.ensureShell(shellOn);
      s.back.visible = s.front.visible = true;
      s.back.position.set(bx, by - 1);
      s.front.position.copyFrom(s.back.position);
      s.update(t, -1, shellWarn, 0);
    } else if (this.shell) {
      this.shell.back.visible = this.shell.front.visible = false;
    }

    // Overlays.
    this.badge.visible = badge;
    this.badgePop.visible = badgePop;
    this.marks.visible = badge || badgePop;
    if (badge || badgePop) {
      const bg = badge ? this.badge : this.badgePop;
      const pop = Math.min(1, this.stT / 0.08);
      const pulse2 = (1 + 0.2 * Math.abs(Math.sin(t * 14))) * easeOutBack(pop, 3);
      bg.scale.set(pulse2);
      this.marks.position.copyFrom(this.root.position);
      this.placeBadge(bg, e.windup ? e.windup.dir : e.facing, bx, by, headY, flipSign, f.pos, look.box);
    }
    for (let i = 0; i < 3; i++) {
      const s = this.stars[i];
      s.visible = starsOn;
      if (starsOn) {
        const a = t * 4.5 + (i * Math.PI * 2) / 3;
        const depth = Math.sin(a);
        s.position.set(oxc(bx + Math.cos(a) * 17, 6), oyc(headY - 3 + depth * 4.5, 6));
        s.scale.set(0.9 + depth * 0.25);
        s.rotation = t * 3;
        s.alpha = 0.75 + 0.25 * depth;
      }
      const b = this.bubs[i];
      b.visible = bubsOn;
      if (bubsOn) {
        const u = (t * 0.9 + i / 3) % 1;
        const a = t * 3 + i * 2.1;
        b.position.set(oxc(bx + Math.cos(a) * 9 * (1 - u * 0.4) + (i - 1) * 4, 4), oyc(headY + 4 - u * 18, 4));
        b.scale.set(0.6 + u * 0.7);
        b.alpha = Math.min(1, (1 - u) * 2.2) * Math.min(1, u * 6) * this.restK;
      }
    }
    this.sweat.visible = sweatOn && Math.sin(t * 2.6 + this.phase * 9) > -0.4;
    if (this.sweat.visible) {
      const u = (t * 1.3) % 1;
      this.sweat.position.set(oxc(bx - flipSign * 17, 5), oyc(headY + 10 + u * 6, 5));
      this.sweat.alpha = 1 - u * 0.6;
    }

    if (googlyOn) {
      const g = this.ensureGoogly();
      g.visible = true;
      g.position.set(bx + e.squashDir.x * 2 * Math.min(1, this.stT / 0.09), by + e.squashDir.y * 2 * Math.min(1, this.stT / 0.09));
      const d = e.squashDir;
      const horiz = Math.abs(d.x) > 0;
      const out = 2;
      const [e0, e1] = g.children as Container[];
      // Fish stacked further out on the same bubble put their eyes off-centre
      // so neighbours' googly eyes never sit on top of each other.
      const stack = f.stack > 0 ? (f.stack % 2 === 1 ? 5 : -5) : 0;
      if (horiz) {
        e0.position.set(d.x * out, -7.5 + stack);
        e1.position.set(d.x * out + d.x * 1.5, 6.5 + stack);
      } else {
        e0.position.set(-7.5 + stack, d.y * out);
        e1.position.set(6.5 + stack, d.y * out + d.y * 1.5);
      }
      const pop = Math.min(1, this.stT / 0.12);
      e0.scale.set(easeOutBack(pop, 3) * (f.stack > 0 ? 0.86 : 1));
      e1.scale.set(easeOutBack(pop, 3) * 0.86 * (f.stack > 0 ? 0.86 : 1));
      this.googlyPupils.forEach((p, i) => {
        const j = t * (29 + i * 7) + i * 2;
        p.position.set(Math.sin(j) * 2.1 + d.x * 0.8, Math.cos(j * 0.83) * 2.1 + 0.6 + d.y * 0.8);
      });
    } else if (this.googly) this.googly.visible = false;

    // Contact shadow (decals).
    const sh = this.shadow;
    sh.visible = shadowK > 0.01;
    if (sh.visible) {
      const hover = -(lift + bob);
      sh.position.set(f.pos.x + sx0, Math.min(FIELD_H - 8, f.pos.y + shadowDY));
      sh.width = look.shadowW * shadowK * (1 - hover * 0.012);
      sh.height = 14 * shadowK * (1 - hover * 0.01);
      sh.alpha = 0.42 * (1 - hover * 0.02) * ap;
    }
  }

  /**
   * Put the "!" badge clear of the body and of the target: over the head
   * (shifted away from the target) when there is room, else behind the
   * body, else under it, else over the head on the side away from the
   * target: always toward open board, never over the fish or its target.
   */
  private placeBadge(bg: Graphics, wd: Vec2, bx: number, by: number, headY: number, flipSign: number, pos: Vec2, box: readonly [number, number, number, number]): void {
    const R = 15;
    const fits = (x: number, y: number) => pos.x + x - R >= EDGE && pos.x + x + R <= FIELD_W - EDGE && pos.y + y - R >= EDGE && pos.y + y + R <= FIELD_H - EDGE;
    const half = (this.kind === 'whirl' ? box[0] : flipSign > 0 ? box[0] : box[1]) * 0.9;
    // Candidates (relative to root): never on the target's side.
    if (wd.y >= 0) {
      const x = bx - wd.x * 12, y = headY - 12;
      if (fits(x, y)) return void bg.position.set(x, y);
    }
    if (wd.x !== 0) {
      const x = bx - wd.x * (half + R + 2), y = by - 6;
      if (fits(x, y)) return void bg.position.set(x, y);
    } else {
      const x = bx - flipSign * (half + R + 2), y = by - 6;
      if (fits(x, y)) return void bg.position.set(x, y);
    }
    if (wd.y <= 0) {
      const x = bx - wd.x * 12, y = by + box[3] + R - 2;
      if (fits(x, y)) return void bg.position.set(x, y);
    }
    // Last resort (corner, target on the open side): diagonally off the
    // body on the side away from the target.
    const x = clamp(bx - (wd.x || flipSign) * (half + 4), EDGE + R - pos.x, FIELD_W - EDGE - R - pos.x);
    const y = clamp(wd.y > 0 ? headY - 12 : by + box[3] + R - 2, EDGE + R - pos.y, FIELD_H - EDGE - R - pos.y);
    bg.position.set(x, y);
  }

  /**
   * How far to nudge the drawn fish (offset ox, oy from its cell position)
   * so its whole silhouette stays EDGE px inside the arena: per-kind art
   * extents scaled by the current squash and rotated by the body tilt; a
   * shell (radius `shellR`) or Voltz's lightning (crackle) widen it.
   */
  private clampToArena(pos: Vec2, ox: number, oy: number, kx: number, ky: number, rot: number, crackle: number, shellR: number, flipSign: number): [number, number] {
    const b = LOOK[this.kind].box;
    // Spitz's charge puffs the ball and pops spines past its resting box.
    if (this.kind === 'spitz' && this.pose.charge > 0) {
      kx *= 1 + this.pose.charge * 0.24;
      ky *= 1 + this.pose.charge * 0.24;
    }
    let l: number, r: number, t: number, btm: number;
    if (shellR > 0) {
      l = r = t = btm = shellR;
    } else {
      const back = b[0] * Math.abs(kx), front = b[1] * Math.abs(kx);
      l = this.kind === 'whirl' || flipSign > 0 ? back : front;
      r = this.kind === 'whirl' || flipSign > 0 ? front : back;
      t = b[2] * Math.abs(ky);
      btm = b[3] * Math.abs(ky);
      const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
      if (s > 0.02) {
        const hx = Math.max(l, r), hy = Math.max(t, btm);
        const ex = Math.sqrt(hx * hx * c * c + hy * hy * s * s), ey = Math.sqrt(hx * hx * s * s + hy * hy * c * c);
        l = r = ex;
        t = btm = ey;
      }
      if (crackle > 0.02) {
        // Lightning wrapped round the coil reaches ~31 px from its centre.
        const z = 33 * Math.min(1, crackle * 1.5);
        l = Math.max(l, z);
        r = Math.max(r, z);
        t = Math.max(t, z);
        btm = Math.max(btm, z);
      }
    }
    const x = pos.x + ox, y = pos.y + oy;
    let dx = 0, dy = 0;
    if (x - l < EDGE) dx = EDGE - (x - l);
    else if (x + r > FIELD_W - EDGE) dx = FIELD_W - EDGE - (x + r);
    if (y - t < EDGE) dy = EDGE - (y - t);
    else if (y + btm > FIELD_H - EDGE) dy = FIELD_H - EDGE - (y + btm);
    return [dx, dy];
  }

  private onEnter(st: string): void {
    if (st === 'stunned') this.sq.punch(3, -3);
    else if (st === 'windup') this.sq.punch(-1.5, 1.5);
    else if (st === 'chase' && this.lastState === 'wander') this.sq.punch(1.5, -1.5);
    else if (st === 'charge') this.sq.punch(-1, 2);
    else if (st === 'hatching') this.sq.punch(-3.5, 4.5);
    else if (this.lastState === 'captured' || this.lastState === 'trapped' || this.lastState === 'stunned') this.sq.punch(4, -4);
  }

  /**
   * The tells share one language: a coloured ring on the thing about to be
   * hit, and marching dashes down the lane the danger will travel.
   *
   * Spitz aiming a trap bubble: dashes down its lane to where it lands.
   */
  drawAim(g: Graphics, e: EnemyState, pos: Vec2, time: number): void {
    if (e.state !== 'charge' || !e.aim) return;
    const k = clamp01(e.stateT / (e.stateTotal > 0 ? e.stateTotal : SPITZ_CHARGE_TIME));
    const d = e.aim.dir;
    const a = smooth(0, 0.12, k);
    const x = cellMid(pos.x), y = cellMid(pos.y);
    const len = Math.max(0.5, e.aim.cells) * CELL;
    const reach = len * Math.min(1, 0.4 + k * 3);
    dashes(g, x + d.x * 28, y + d.y * 28, d, reach - 28 - (reach >= len ? 14 : 0), time * 110, TELL_TRAP, a);
    if (e.aim.cells >= 1) ring(g, x + d.x * len, y + d.y * len, 14 + 2 * Math.sin(time * 16), TELL_TRAP, a);
  }

  /**
   * Wind-ups: a ring on the bubble under attack (red = about to pop, orange
   * or electric yellow = about to fly) and, for a push, dashes down the
   * `lane` free cells it will cross.
   */
  drawTell(g: Graphics, e: EnemyState, pos: Vec2, lane: number): void {
    const w = e.windup;
    if (e.state !== 'windup' || !w) return;
    const d = w.dir;
    const col = w.push ? (this.kind === 'voltz' ? TELL_ZAP : TELL_PUSH) : TELL_POP;
    const a = smooth(0, 0.1, this.tellK);
    const x = cellMid(pos.x) + d.x * CELL, y = cellMid(pos.y) + d.y * CELL;
    // The ring closes in as the hit comes: when it touches the glass, it lands.
    const r = Math.min(BUBBLE_R + 1 + 12 * (1 - this.tellK), edgeRoom(x, y) - 3);
    g.circle(x, y, BUBBLE_R - 1).fill({ color: col, alpha: (0.12 + 0.3 * this.tellK) * a });
    ring(g, x, y, r, col, a);
    if (w.push && lane >= 1) dashes(g, x + d.x * (BUBBLE_R + 10), y + d.y * (BUBBLE_R + 10), d, lane * CELL - 16, this.t * 90, col, a * 0.9);
  }

  /** A squished fish whose bubble stopped can stay a moment as a remnant. */
  canLinger(): boolean {
    return this.lastState === 'squished' && this.remT < 0 && this.root.visible;
  }

  /** Start peeling off: the pancake stays where it splatted, then slides and fades. */
  linger(): void {
    this.remT = 0;
    // A bubble that stopped against the arena wall leaves its pancakes in
    // the wall: pull them back into view and fan stacked ones out across it.
    // The pancake's half-extents (thin along the push, wide across it) plus
    // its peel-off slide and tilt keep it inside the arena frame.
    const look = LOOK[this.kind];
    const r = this.root.position;
    const fan = this.lastStack > 0 ? (this.lastStack % 2 === 1 ? 1 : -1) * Math.ceil(this.lastStack / 2) * 15 : 0;
    const horiz = Math.abs(this.remDX) > 0;
    const thinH = 0.2 * (horiz ? look.len : look.h) + 6, wideH = 0.62 * PANCAKE_SPAN + 4;
    const mx = EDGE + (horiz ? thinH : wideH), myTop = EDGE + (horiz ? wideH : thinH), myBot = myTop + 10;
    r.set(clamp(r.x + (horiz ? 0 : fan), mx, FIELD_W - mx), clamp(r.y + (horiz ? fan : 0), myTop, FIELD_H - myBot));
    this.shadow.visible = false;
    this.drop.visible = false;
    this.badge.visible = false;
    this.badgePop.visible = false;
    this.marks.visible = false;
    this.vein.visible = false;
    this.aura.visible = false;
  }

  /** Animate the remnant; false when it is done (caller destroys it). */
  updateRemnant(dt: number): boolean {
    this.remT += dt;
    const u = this.remT / REMNANT_TIME;
    if (u >= 1) return false;
    const horiz = Math.abs(this.remDX) > 0;
    // Splat: a last squash flatter and wider, then it peels off and slides.
    const hit = Math.min(1, this.remT / 0.06);
    const slide = smooth(0.25, 1, u);
    const thin = 0.36 - 0.08 * hit, wide = (horiz ? 1.16 : 1.1) + 0.12 * hit;
    this.squashC.scale.set(horiz ? thin : wide * (1 - 0.15 * slide), horiz ? wide * (1 - 0.15 * slide) : thin);
    this.squashC.position.set(-this.remDX * 2 + (horiz ? 0 : 0), -this.remDY * 2 + slide * 9);
    this.squashC.rotation = (horiz ? -this.remDX : 1) * 0.22 * slide;
    if (this.googly) {
      this.googly.position.set(0, slide * 9);
      this.googly.rotation = this.squashC.rotation;
      this.googlyPupils.forEach((p, i) => {
        const j = this.remT * (9 + i * 3) + i * 2;
        p.position.set(Math.sin(j) * 2.2, Math.cos(j * 0.8) * 2.2 + 0.6);
      });
    }
    this.glow.alpha *= 0.96;
    this.root.alpha = 1 - smooth(0.62, 1, u);
    return true;
  }

  destroy(): void {
    destroyTree(this.root);
    destroyTree(this.marks);
    this.shadow.destroy();
  }
}

/** An inked ring. */
function ring(g: Graphics, x: number, y: number, r: number, color: number, a: number): void {
  g.circle(x, y, r).stroke({ width: 7, color: TELL_INK, alpha: 0.45 * a });
  g.circle(x, y, r).stroke({ width: 3.5, color, alpha: a });
}

/** Inked dashes marching along `d` from (x, y) for `len` px. */
function dashes(g: Graphics, x: number, y: number, d: Vec2, len: number, march: number, color: number, a: number): void {
  const dash = 12, per = 24;
  for (const [width, c, k] of [[8, TELL_INK, 0.45], [4, color, 1]] as const) {
    let any = false;
    for (let s = (march % per) - per; s < len; s += per) {
      const s0 = Math.max(0, s), s1 = Math.min(len, s + dash);
      if (s1 <= s0) continue;
      g.moveTo(x + d.x * s0, y + d.y * s0).lineTo(x + d.x * s1, y + d.y * s1);
      any = true;
    }
    if (any) g.stroke({ width, color: c, alpha: k * a, cap: 'round' });
  }
}

/** Centre of the cell containing coordinate v (arena px). */
function cellMid(v: number): number {
  return (Math.floor(v / CELL) + 0.5) * CELL;
}

/** Distance from (x, y) to the nearest arena edge. */
function edgeRoom(x: number, y: number): number {
  return Math.min(x, y, FIELD_W - x, FIELD_H - y);
}

export { SHELL_R };
export type { EyeMode };
