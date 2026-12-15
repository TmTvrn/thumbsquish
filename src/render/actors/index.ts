/**
 * src/render/actors/index.ts — Clawd (state.player and state.extraPlayers)
 * and the four fish (state.enemies) in every state, plus their contact
 * shadows (decals) and Spitz's aim line.
 *
 * Owner: actors agent (everything under src/render/actors/).
 * Layers: entities (zIndex = drawn y + small bias; squished/crushed bodies
 * sort just in front of the bubble they are stuck to), decals (own contact
 * shadows). The aim line lives in entities at a very low zIndex so it sits
 * on the floor under every bubble and character; the enemy tells that touch
 * a bubble (target highlight + crosshair, nibble marks, lane chevrons and
 * the impact marker, with their additive glows) live in entities at a very
 * high zIndex so a bubble never hides them.
 *
 * Readability on every floor: `dark` (0 sunlit shallows → 1 abyss) from the
 * biome drives each character's separation from the seabed: dark drop
 * shadows on light floors, a light rim glow on dark ones.
 *
 * Squished fish that disappear (the bubble stopped: 'splat') leave their
 * pancake behind for a moment: it peels off the bubble and fades.
 *
 * Files: clawd.ts (hero), fish.ts (state → pose for every fish, shared
 * overlays), gnasher/voltz/spitz/whirl.ts (per-kind art), eye.ts, shell.ts
 * (capture/trap bubble), paint.ts (colour, gradients, soft textures, springs).
 *
 * Static geometry is built once in shared GraphicsContexts; per frame only
 * transforms change, except Voltz's spine, Whirl's curl, lids/mouths
 * (redrawn when their quantised value changes) and the aim line.
 *
 * API: createActors(ctx: RenderContext): Promise<RenderModule>
 */

import { Container, Graphics } from 'pixi.js';
import { lerpPos } from '../../sim/grid';
import { ATTACH_OFFSET, ATTACH_SPACING, CELL, H, W } from '../../sim/constants';
import type { BiomeId, EnemyState, GameState, PlayerState, Vec2 } from '../../sim/types';
import type { RenderContext, RenderModule } from '../context';
import { ClawdView } from './clawd';
import { FishView, type FishFrame } from './fish';
import { SpritePool, damp, glowTexture, lerp, softTexture } from './paint';

/** How dark each biome's floor is (drives rim glow vs drop shadow). */
const DARK: Record<BiomeId, number> = { shallows: 0, reef: 0.55, wreck: 0.75, abyss: 1 };

export async function createActors(ctx: RenderContext): Promise<RenderModule> {
  const players = new Map<number, ClawdView>();
  const fish = new Map<number, FishView>();
  const entities = ctx.layers.entities;
  const shadows = new Container({ label: 'actors-shadows' });
  ctx.layers.decals.addChild(shadows);
  // Floor-level tells (Spitz aim lane): glow under the dashes, both under
  // every bubble and character.
  const aimGlowC = new Container({ label: 'actors-aim-glow' });
  aimGlowC.zIndex = -100001;
  entities.addChild(aimGlowC);
  const aimHalos = new SpritePool(aimGlowC, softTexture, 'normal');
  const aimGlows = new SpritePool(aimGlowC, glowTexture);
  const aim = new Graphics({ label: 'actors-aim' });
  aim.zIndex = -100000;
  entities.addChild(aim);
  // Wind-up tells on the target bubble and its lane: above every entity.
  const tellGlowC = new Container({ label: 'actors-tell-glow' });
  tellGlowC.zIndex = 999999;
  entities.addChild(tellGlowC);
  const tellHalos = new SpritePool(tellGlowC, softTexture, 'normal');
  const tellGlows = new SpritePool(tellGlowC, glowTexture);
  const tells = new Graphics({ label: 'actors-tells' });
  tells.zIndex = 1000000;
  entities.addChild(tells);
  let grid: readonly number[] = [];
  /** Squished fish whose bubble stopped: pancakes peeling off. */
  const remnants: FishView[] = [];

  const at: Vec2 = { x: 0, y: 0 };
  const bubbleY = new Map<number, number>();
  const bubbleX = new Map<number, number>();
  const seen = new Set<number>();
  const frame: FishFrame = { dt: 0, pos: at, player: { x: 0, y: 0 }, bubbleY: NaN, stack: 0, dark: 0, low: false };
  let dark = -1;
  /** Round clear: Clawd celebrates. */
  let celebrate = false;

  function clear(): void {
    for (const v of players.values()) v.destroy();
    for (const v of fish.values()) v.destroy();
    for (const v of remnants) v.destroy();
    players.clear();
    fish.clear();
    remnants.length = 0;
  }
  ctx.appEvents.on('sourceReset', clear);

  // ------------------------------------------------------------ event juice
  const E = ctx.events;
  const player = (id = 1) => players.get(id);
  E.on('playerBlocked', (e) => {
    const ax = Math.abs(e.dir.x);
    player()?.punch(-ax * 2.5 + (1 - ax) * 1.5, -(1 - ax) * 2.5 + ax * 1.5);
  });
  E.on('clunk', () => player()?.punch(-2, 2));
  E.on('respawn', () => player()?.reappear());
  E.on('playerDied', (e) => {
    if (e.killerId !== undefined) fish.get(e.killerId)?.snap();
  });
  E.on('pop', (e) => {
    if (e.enemyId !== undefined) fish.get(e.enemyId)?.punch(-2.5, 2.5);
  });
  E.on('launch', (e) => {
    if (!e.byPlayer) fish.get(e.pusherId)?.shove(e.dir);
  });
  E.on('trapFire', (e) => fish.get(e.enemyId)?.punch(-3, 3));
  E.on('stun', (e) => fish.get(e.enemyId)?.punch(3, -3));
  E.on('release', (e) => fish.get(e.enemyId)?.punch(4, -4));
  E.on('enemyRelocated', (e) => fish.get(e.enemyId)?.reappear());

  // ------------------------------------------------------------ update
  function stuckY(id: number): number {
    if (id < 0) return NaN;
    const y = bubbleY.get(id);
    return y === undefined ? NaN : y;
  }

  function updatePlayer(p: PlayerState, dt: number, alpha: number): void {
    seen.add(p.id);
    let v = players.get(p.id);
    if (!v) {
      v = new ClawdView(p.id);
      players.set(p.id, v);
      entities.addChild(v.root);
      shadows.addChild(v.shadow);
    }
    lerpPos(p, alpha, at);
    v.update(p, at, dt, p.state === 'crushed' ? stuckY(p.attachedTo) : NaN, dark, celebrate);
  }

  function updateFish(e: EnemyState, dt: number, alpha: number): void {
    if (e.state === 'dead') return;
    seen.add(e.id);
    let v = fish.get(e.id);
    if (!v || v.kind !== e.kind) {
      v?.destroy();
      v = new FishView(e.id, e.kind, e.phase);
      fish.set(e.id, v);
      entities.addChild(v.root);
      v.marks.zIndex = 1000001;
      entities.addChild(v.marks);
      shadows.addChild(v.shadow);
    }
    lerpPos(e, alpha, at);
    frame.dt = dt;
    frame.pos = at;
    frame.bubbleY = e.state === 'squished' ? stuckY(e.attachedTo) : NaN;
    frame.stack = 0;
    if (!Number.isNaN(frame.bubbleY)) {
      const bx = bubbleX.get(e.attachedTo) ?? at.x;
      const dist = Math.abs(e.squashDir.x) > 0 ? Math.abs(at.x - bx) : Math.abs(at.y - frame.bubbleY);
      frame.stack = Math.max(0, Math.round((dist - ATTACH_OFFSET) / ATTACH_SPACING));
    }
    v.update(e, frame);
    if (e.state === 'charge' && e.aim) v.drawAim(aim, aimGlows, aimHalos, e, at, ctx.time.world);
    else if (e.state === 'windup' && e.windup) v.drawTell(tells, tellGlows, tellHalos, e, at, e.windup.push || e.kind === 'spitz' ? laneCells(at, e.windup.dir) : 0);
  }

  /** Free cells past the bubble a fish is about to push (where it will slide). */
  function laneCells(pos: Vec2, d: Vec2): number {
    let x = Math.floor(pos.x / CELL) + d.x * 2;
    let y = Math.floor(pos.y / CELL) + d.y * 2;
    let n = 0;
    while (x >= 0 && y >= 0 && x < W && y < H && !grid[y * W + x] && n < 16) {
      n++;
      x += d.x;
      y += d.y;
    }
    return n;
  }

  return {
    update(_dt: number, state: Readonly<GameState>) {
      const dt = ctx.time.worldDt;
      const alpha = ctx.time.alpha;
      seen.clear();
      bubbleY.clear();
      bubbleX.clear();
      let needBubbles = state.player.state === 'crushed';
      for (const e of state.enemies) if (e.state === 'squished') needBubbles = true;
      for (const p of state.extraPlayers) if (p.state === 'crushed') needBubbles = true;
      if (needBubbles) {
        for (const b of state.bubbles) {
          bubbleY.set(b.id, b.prevPos.y + (b.pos.y - b.prevPos.y) * alpha);
          bubbleX.set(b.id, b.prevPos.x + (b.pos.x - b.prevPos.x) * alpha);
        }
      }

      const d = DARK[state.biome] ?? 0.5;
      dark = dark < 0 ? d : lerp(dark, d, damp(3, _dt));
      frame.dark = dark;
      frame.low = ctx.getApp().quality === 'low';
      celebrate = state.phase === 'clear';
      aim.clear();
      tells.clear();
      aimHalos.begin();
      aimGlows.begin();
      tellHalos.begin();
      tellGlows.begin();
      grid = state.grid;
      lerpPos(state.player, alpha, frame.player);
      updatePlayer(state.player, dt, alpha);
      for (const p of state.extraPlayers) updatePlayer(p, dt, alpha);
      for (const e of state.enemies) updateFish(e, dt, alpha);

      for (const [id, v] of players) {
        if (!seen.has(id)) {
          v.destroy();
          players.delete(id);
        }
      }
      for (const [id, v] of fish) {
        if (!seen.has(id)) {
          fish.delete(id);
          if (v.canLinger()) {
            v.linger();
            remnants.push(v);
          } else v.destroy();
        }
      }
      for (let i = remnants.length - 1; i >= 0; i--) {
        if (!remnants[i].updateRemnant(dt)) {
          remnants[i].destroy();
          remnants.splice(i, 1);
        }
      }
    },
    reset: clear,
    destroy() {
      clear();
      aim.destroy();
      tells.destroy();
      aimHalos.clear();
      aimGlows.clear();
      tellHalos.clear();
      tellGlows.clear();
      aimGlowC.destroy();
      tellGlowC.destroy();
      shadows.destroy();
    },
  };
}
