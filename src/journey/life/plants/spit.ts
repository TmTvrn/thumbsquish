/**
 * Small rules helper for the Cup-Spitter plant (B-9):
 * catches a thrown chunk near its mouth, holds it briefly while chewing, and spits it out in a high usable arc.
 */
import type { World } from '../../../core/world';

export interface SpitterRule {
  shell: string;
  u: number;
  y: number;
  /** Spit launch velocity [vu, vy] */
  aim?: [number, number];
  /** Held chunk id, or null when empty */
  heldId: number | null;
  /** Seconds chewed so far */
  chew: number;
  /** Cooldown after spitting so it doesn't immediately re-swallow */
  cool: number;
}

export function createSpitterRule(
  shell: string,
  u: number,
  y: number,
  aim: [number, number] = [3.6, 8.8],
): SpitterRule {
  return { shell, u, y, aim, heldId: null, chew: 0, cool: 0 };
}

/** Step one rule tick (or beat) of a Cup-Spitter against the live World. Returns 'rest' | 'wind' | 'after'. */
export function stepSpitterRule(s: SpitterRule, w: World, dt: number): 'rest' | 'wind' | 'after' {
  if (s.cool > 0) {
    s.cool = Math.max(0, s.cool - dt);
    return 'after';
  }
  if (s.heldId !== null) {
    const ch = w.chunks.find((c) => c.id === s.heldId);
    if (!ch || ch.shell !== s.shell || ch.state === 'home') {
      s.heldId = null;
      s.chew = 0;
      return 'rest';
    }
    s.chew += dt;
    // keep chunk tucked inside its mouth while chewing
    ch.u = s.u;
    ch.y = s.y + 0.55;
    ch.vx = 0;
    ch.vy = 0;
    ch.state = 'fly';
    if (s.chew >= 0.45) {
      const [vu, vy] = s.aim ?? [3.6, 8.8];
      ch.vx = vu;
      ch.vy = vy;
      ch.state = 'fly';
      s.heldId = null;
      s.chew = 0;
      s.cool = 0.55;
      return 'after';
    }
    return 'wind';
  }
  // look for a flying/stuck thrown chunk near its funnel mouth
  for (const ch of w.chunks) {
    if (ch.shell !== s.shell || ch.state === 'home' || ch.state === 'taken' || ch.state === 'given') continue;
    if (Math.hypot(ch.u - s.u, ch.y - (s.y + 0.5)) < 0.95) {
      s.heldId = ch.id;
      s.chew = 0;
      ch.u = s.u;
      ch.y = s.y + 0.55;
      ch.vx = 0;
      ch.vy = 0;
      ch.state = 'fly';
      return 'wind';
    }
  }
  return 'rest';
}
