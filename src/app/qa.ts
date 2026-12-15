/**
 * src/app/qa.ts — deterministic capture bridge for headless QA (?qa=1).
 *
 * Owner: app agent. Used by tools/gauntlet.mjs.
 *
 * Headless Chromium on a software GPU (SwiftShader) renders at 5–15 fps, so
 * wall-clock waits land on random, often empty, frames. The bridge stops the
 * real-time ticker and drives the real frame loop (sim + every render module)
 * at a fixed dt instead: the same query + seed reaches the same sim state at
 * the same game time on any machine, and only the frame that gets
 * screenshotted is rendered. `telemetry()` returns a machine-readable
 * snapshot of what is on screen (mode, phase, entities by kind and state,
 * render module health, event counts) so a reviewer can check the pictures
 * against the state that produced them.
 */

import type { SimEvent } from '../sim/events';
import type { EnemyState, GameState } from '../sim/types';
import type { AppView } from './types';

export interface QaTelemetry {
  /** App clock (game seconds summed per frame) and frame number. */
  now: number;
  frame: number;
  frozen: boolean;
  mode: string;
  modeT: number;
  card: string | null;
  quality: string;
  muted: boolean;
  sim: {
    phase: string;
    phaseT: number;
    round: number;
    roundName: string;
    biome: string;
    lap: number;
    score: number;
    hiScore: number;
    bonus: number;
    mult: number;
    lives: number;
    hurry: boolean;
    extra: boolean[];
    player: { state: string; cell: { x: number; y: number }; facing: { x: number; y: number } };
    bubbles: { total: number; byKind: Record<string, number>; moving: number; eggs: number; litFuses: number };
    enemies: { total: number; byKind: Record<string, number>; byState: Record<string, number> };
    enemiesLeft: number;
    projectiles: number;
    airs: number;
    dangerCells: number;
    jewels: { total: number; links: number; done: boolean };
  };
  render: {
    /** Render modules that threw and were disabled (should always be empty). */
    deadModules: string[];
    /** Display objects in the scene graph (a leak shows as steady growth). */
    displayObjects: number;
    /** Canvas size in device pixels. */
    canvas: { width: number; height: number };
  };
  /** Types of the last 24 sim events, oldest first. */
  recentEvents: string[];
  eventCounts: Record<string, number>;
}

export interface QaBridge {
  /** Stop the real-time ticker: from now on time only moves through step(). */
  freeze(): void;
  /** Resume real-time ticking (the state the page would be in without the bridge). */
  restore(): void;
  /**
   * Run `seconds` of the real frame loop at a fixed dt of 1/fps (default 60),
   * then render once (unless render is false). Freezes first if needed.
   * Returns the frames run.
   */
  step(seconds: number, fps?: number, render?: boolean): number;
  telemetry(): QaTelemetry;
}

export interface QaDeps {
  frame(dt: number): void;
  render(): void;
  startTicker(): void;
  stopTicker(): void;
  getState(): Readonly<GameState>;
  getApp(): AppView;
  deadModules(): string[];
  countDisplayObjects(): number;
  canvasSize(): { width: number; height: number };
  events: readonly SimEvent[];
  eventCounts: Record<string, number>;
  now(): number;
  frameNo(): number;
}

const cellOf = (p: { x: number; y: number }) => ({ x: Math.floor(p.x / 60), y: Math.floor(p.y / 60) });

function tally<T>(items: readonly T[], key: (t: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const it of items) {
    const k = key(it);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export function createQaBridge(d: QaDeps): QaBridge {
  let frozen = false;
  const freeze = () => {
    if (frozen) return;
    frozen = true;
    d.stopTicker();
  };
  return {
    freeze,
    restore() {
      if (!frozen) return;
      frozen = false;
      d.startTicker();
    },
    step(seconds: number, fps = 60, render = true): number {
      freeze();
      const dt = 1 / Math.max(1, fps);
      const n = Math.max(1, Math.round(seconds * fps));
      for (let i = 0; i < n; i++) d.frame(dt);
      if (render) d.render();
      return n;
    },
    telemetry(): QaTelemetry {
      const s = d.getState();
      const app = d.getApp();
      const p = s.player;
      return {
        now: +d.now().toFixed(3),
        frame: d.frameNo(),
        frozen,
        mode: app.mode,
        modeT: +app.modeT.toFixed(3),
        card: app.card ? app.card.kind : null,
        quality: app.quality,
        muted: app.muted,
        sim: {
          phase: s.phase,
          phaseT: +s.phaseT.toFixed(3),
          round: s.round,
          roundName: s.roundName,
          biome: s.biome,
          lap: s.lap,
          score: s.score,
          hiScore: s.hiScore,
          bonus: s.bonus,
          mult: s.mult,
          lives: s.lives,
          hurry: s.hurry,
          extra: [...s.extra],
          player: { state: p.state, cell: cellOf(p.pos), facing: { x: p.facing.x, y: p.facing.y } },
          bubbles: {
            total: s.bubbles.length,
            byKind: tally(s.bubbles, (b) => b.kind),
            moving: s.bubbles.filter((b) => b.moving).length,
            eggs: s.bubbles.filter((b) => !!b.egg).length,
            litFuses: s.bubbles.filter((b) => b.fuse >= 0).length,
          },
          enemies: {
            total: s.enemies.length,
            byKind: tally(s.enemies, (e: EnemyState) => e.kind),
            byState: tally(s.enemies, (e: EnemyState) => e.state),
          },
          enemiesLeft: s.enemiesLeft.total,
          projectiles: s.projectiles.length,
          airs: s.airs.length,
          dangerCells: s.danger.length,
          jewels: { total: s.jewels.total, links: s.jewels.links.length, done: s.jewels.done },
        },
        render: {
          deadModules: d.deadModules(),
          displayObjects: d.countDisplayObjects(),
          canvas: d.canvasSize(),
        },
        recentEvents: d.events.slice(-24).map((e) => e.type),
        eventCounts: { ...d.eventCounts },
      };
    },
  };
}
