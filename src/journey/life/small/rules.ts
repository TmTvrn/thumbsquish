/**
 * Pure behaviour for the four grey-lump small creatures (B-8):
 *   stack  — stacks 3 high, wobbles when he approaches, tumbles & scatters on bump/chunk, then restacks
 *   flyer  — hovers & tilts when noticed, glides ahead to the next perch, waits for him
 *   jumper — crouches when he approaches, vaults straight up out of his way, lands & settles
 *   glow   — glows warmly at rest, flinches when noticed, shyly pinches dim beside him, peeks bright after
 * Every creature updates on twos (beat ticks), never hurts or blocks him, and reacts to him and thrown chunks.
 */
import { clamp } from '../../../core/math';

export type SmallKind = 'stack' | 'flyer' | 'jumper' | 'glow';
export type SmallPhase = 'rest' | 'notice' | 'act' | 'after' | 'dodge';

export interface SmallSpot {
  x: number;
  y: number;
  z: number;
  kind: SmallKind;
  /** Optional second perch x for flyers */
  toX?: number;
  toY?: number;
  seed?: number;
}

export interface LumpState {
  kind: SmallKind;
  homeX: number;
  homeY: number;
  z: number;
  /** Sideways Z offset when dodging out of the beast's lane (B-19) */
  zOff: number;
  toX: number;
  toY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  sx: number;
  sy: number;
  sz: number;
  glow: number;
  phase: SmallPhase;
  t: number;
  /** Sub-index for stacked discs (0 = bottom, 1 = mid, 2 = top) */
  tier: number;
  seed: number;
}

export interface ThreatProbe {
  x: number;
  y: number;
  /** +1 charging right, -1 charging left */
  dir: number;
  charging: boolean;
}

export interface HeroProbe {
  x: number;
  y: number;
  vx: number;
  chunks: { x: number; y: number; vx: number; vy: number }[];
  /** Optional charging beast in the chase (B-19) */
  threat?: ThreatProbe;
}

export function createSmallState(spots: SmallSpot[]): LumpState[] {
  const out: LumpState[] = [];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i],
      seed = s.seed ?? i * 7 + 3;
    const count = s.kind === 'stack' ? 3 : 1;
    for (let tier = 0; tier < count; tier++) {
      const y = s.y + (s.kind === 'stack' ? tier * 0.24 : 0);
      out.push({
        kind: s.kind,
        homeX: s.x,
        homeY: s.y,
        z: s.z,
        zOff: 0,
        toX: s.toX ?? s.x + 3.2,
        toY: s.toY ?? s.y + 0.9,
        x: s.x,
        y,
        vx: 0,
        vy: 0,
        rot: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        glow: s.kind === 'glow' ? 1 : 0,
        phase: 'rest',
        t: (seed % 11) * 0.17,
        tier,
        seed: seed + tier * 5,
      });
    }
  }
  return out;
}

/** Step one beat (1/12s on twos) of all small creatures. */
export function stepSmallBeat(items: LumpState[], probe: HeroProbe, dt = 1 / 12) {
  const th = probe.threat?.charging ? probe.threat : null;
  for (const c of items) {
    c.t += dt;
    const dx = probe.x - c.x,
      dy = probe.y - c.y,
      dist = Math.hypot(dx, dy);
    let chunkHit = false,
      chunkDir = 1;
    for (const ch of probe.chunks) {
      if (Math.hypot(ch.x - c.x, ch.y - c.y) < 0.95) {
        chunkHit = true;
        chunkDir = Math.sign(ch.vx) || Math.sign(c.x - ch.x) || 1;
        break;
      }
    }

    // B-19: Late comedic dodge when the charging beast barrels down the lane
    const ahead = th ? (c.x - th.x) * (th.dir || 1) : 999;
    const threatClose = !!th && ahead > -1.2 && ahead < (c.kind === 'stack' ? 2.3 : c.kind === 'jumper' ? 2.6 : 3.0);
    const threatWarn = !!th && !threatClose && ahead >= 2.3 && ahead < 6.2;

    if (c.phase === 'dodge') {
      if (c.kind === 'stack') {
        const baseY = c.homeY + c.tier * 0.24;
        c.vy -= 12 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vx * dt * 3.1;
        c.zOff += (-1.35 - c.tier * 0.22 - c.zOff) * 0.35;
        if (c.y <= c.homeY) {
          c.y = c.homeY;
          c.vy = 0;
          c.vx *= 0.55;
        }
        c.sx = 1.16;
        c.sy = 0.82;
        c.sz = 1.16;
        if (c.t > 1.35 && !threatClose) {
          c.phase = 'after';
          c.t = 0;
          c.zOff = 0;
          c.y = Math.max(c.y, baseY * 0.3);
        }
      } else if (c.kind === 'flyer') {
        const lift = c.homeY + 3.6 + Math.sin(c.t * 16) * 0.14;
        c.y += (lift - c.y) * 0.42;
        c.zOff += (-0.9 - c.zOff) * 0.35;
        c.rot = Math.sin(c.t * 22) * 0.45;
        c.sx = 1.24;
        c.sy = 0.76;
        c.sz = 1.1;
        if (c.t > 1.15 && !threatClose) {
          c.phase = 'after';
          c.t = 0;
        }
      } else if (c.kind === 'jumper') {
        c.vy -= 14 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.zOff += (-1.25 - c.zOff) * 0.38;
        c.sx = 0.72;
        c.sy = 1.44;
        c.sz = 0.72;
        c.rot = c.vx * 0.22;
        if (c.y <= c.homeY && c.vy < 0) {
          c.y = c.homeY;
          c.vy = 0;
          c.vx = 0;
          c.phase = 'after';
          c.t = 0;
        }
      } else {
        // glow: pancake-flat, lights completely out, scooted back pretending to be a stone
        c.glow = 0.02;
        c.sx = 1.48;
        c.sy = 0.28;
        c.sz = 1.48;
        c.zOff += (-1.15 - c.zOff) * 0.4;
        c.rot = 0;
        if (c.t > 1.1 && !threatClose) {
          c.phase = 'after';
          c.t = 0;
        }
      }
      continue;
    }

    if (threatClose) {
      c.phase = 'dodge';
      c.t = 0;
      const push = th!.dir || 1;
      if (c.kind === 'stack') {
        // Explodes apart at the last possible beat
        c.vx = (c.tier === 1 ? -push : push) * (2.6 + c.tier * 1.1);
        c.vy = 2.4 + c.tier * 1.5;
      } else if (c.kind === 'jumper') {
        // Comically huge panicked vault out of the lane
        c.vy = 8.2;
        c.vx = push * 1.6;
      } else if (c.kind === 'glow') {
        c.glow = 0.02;
        c.sx = 1.48;
        c.sy = 0.28;
        c.sz = 1.48;
      }
      continue;
    }

    // Gently ease zOff back to 0 when not dodging
    c.zOff *= 0.75;
    if (Math.abs(c.zOff) < 0.01) c.zOff = 0;

    if (threatWarn && (c.phase === 'rest' || c.phase === 'notice')) {
      // Freeze stiff & tremble while the beast closes in — waiting almost too long!
      c.phase = 'notice';
      const trem = Math.sin(c.t * 28 + c.seed) * 0.06;
      c.rot = trem * 2.2;
      c.sx = 1.12;
      c.sy = 0.84;
      c.sz = 1.12;
      if (c.kind === 'glow') c.glow = 0.35;
      continue;
    }

    if (c.kind === 'stack') {
      const baseY = c.homeY + c.tier * 0.24;
      if (c.phase === 'rest' || c.phase === 'notice') {
        if (chunkHit || dist < 1.15) {
          c.phase = 'act';
          c.t = 0;
          const dir = chunkHit ? chunkDir : -Math.sign(dx) || (c.tier % 2 ? 1 : -1);
          c.vx = dir * (1.8 + c.tier * 0.95);
          c.vy = 1.6 + c.tier * 0.85;
        } else if (dist < 3.4) {
          c.phase = 'notice';
          const wob = Math.sin(c.t * 14 + c.tier * 0.8) * (0.08 + c.tier * 0.08);
          c.x = c.homeX + wob;
          c.y = baseY;
          c.rot = wob * 1.4;
          c.sx = 1.05;
          c.sy = 0.94;
          c.sz = 1.05;
        } else {
          c.phase = 'rest';
          c.x = c.homeX + Math.sin(c.t * 2 + c.seed) * 0.015 * c.tier;
          c.y = baseY;
          c.rot = 0;
          c.sx = c.sy = c.sz = 1;
        }
      } else if (c.phase === 'act') {
        c.vy -= 11 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vx * dt * 2.2;
        if (c.y <= c.homeY) {
          c.y = c.homeY;
          c.vy = 0;
          c.vx *= 0.55;
        }
        c.sx = 1.12;
        c.sy = 0.86;
        c.sz = 1.12;
        if (c.t > 1.35) {
          c.phase = 'after';
          c.t = 0;
        }
      } else {
        // stubbornly hops back into stack
        const k = clamp(c.t / 0.9, 0, 1);
        c.x = c.x + (c.homeX - c.x) * (0.28 + 0.4 * k);
        c.y = c.y + (baseY - c.y) * (0.28 + 0.4 * k) + Math.sin(k * Math.PI) * 0.25;
        c.rot *= 0.65;
        c.sx = 0.94;
        c.sy = 1.08;
        c.sz = 0.94;
        if (c.t >= 0.95) {
          c.x = c.homeX;
          c.y = baseY;
          c.rot = 0;
          c.phase = 'rest';
          c.t = 0;
        }
      }
    } else if (c.kind === 'flyer') {
      if (c.phase === 'rest' || c.phase === 'notice') {
        const bob = Math.sin(c.t * 3.5 + c.seed) * 0.14;
        c.y = c.homeY + 1.05 + bob;
        if (chunkHit || dist < 2.0) {
          c.phase = 'act';
          c.t = 0;
        } else if (dist < 4.4) {
          c.phase = 'notice';
          c.rot = 0.28 * Math.sign(c.toX - c.x);
          c.sx = 1.08;
          c.sy = 0.92;
          c.sz = 1.08;
        } else {
          c.phase = 'rest';
          c.rot = Math.sin(c.t * 2.2) * 0.08;
          c.sx = c.sy = c.sz = 1;
        }
      } else if (c.phase === 'act') {
        const k = clamp(c.t / 1.0, 0, 1);
        c.x = c.homeX + (c.toX - c.homeX) * k;
        c.y = c.homeY + 1.05 + (c.toY - c.homeY) * k + Math.sin(k * Math.PI) * 0.65;
        c.rot = 0.35 * Math.sin(k * Math.PI);
        c.sx = 1.18;
        c.sy = 0.84;
        c.sz = 1.0;
        if (k >= 1) {
          c.phase = 'after';
          c.t = 0;
        }
      } else {
        // waits on the new perch, bobbing gently; returns if hero walks far away
        c.x = c.toX;
        c.y = c.toY + 1.05 + Math.sin(c.t * 4.2 + c.seed) * 0.12;
        c.rot = Math.sin(c.t * 2.5) * 0.12;
        c.sx = c.sy = c.sz = 1;
        if (Math.hypot(probe.x - c.homeX, probe.y - c.homeY) > 7.5 && c.t > 2.0) {
          c.x = c.homeX;
          c.y = c.homeY + 1.05;
          c.phase = 'rest';
          c.t = 0;
        }
      }
    } else if (c.kind === 'jumper') {
      if (c.phase === 'rest' || c.phase === 'notice') {
        if (chunkHit || dist < 1.65) {
          c.phase = 'act';
          c.t = 0;
          c.vy = 5.4;
          c.vx = (chunkHit ? chunkDir : -Math.sign(dx) || 1) * 1.4;
        } else if (dist < 3.8) {
          c.phase = 'notice';
          c.sx = 1.18;
          c.sy = 0.76;
          c.sz = 1.18;
          c.rot = -Math.sign(dx) * 0.16;
          c.y = c.homeY;
        } else {
          c.phase = 'rest';
          c.sx = c.sy = c.sz = 1;
          c.rot = Math.sin(c.t * 2.4 + c.seed) * 0.04;
          c.y = c.homeY;
        }
      } else if (c.phase === 'act') {
        c.vy -= 14 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.sx = 0.78;
        c.sy = 1.32;
        c.sz = 0.78;
        c.rot = c.vx * 0.15;
        if (c.y <= c.homeY && c.vy < 0) {
          c.y = c.homeY;
          c.vy = 0;
          c.vx = 0;
          c.phase = 'after';
          c.t = 0;
        }
      } else {
        // squash-settle after landing, then hop back toward home when safe
        const s = Math.exp(-c.t * 6) * Math.cos(c.t * 16);
        c.sx = 1 + 0.25 * s;
        c.sy = 1 - 0.25 * s;
        c.sz = 1 + 0.25 * s;
        c.rot = 0;
        if (c.t > 1.2 && dist > 3.2) {
          c.x += (c.homeX - c.x) * 0.2;
          if (Math.abs(c.x - c.homeX) < 0.08) {
            c.x = c.homeX;
            c.phase = 'rest';
            c.t = 0;
          }
        }
      }
    } else if (c.kind === 'glow') {
      // Wick-Lump: glows warmly at rest, flinches when approached, shyly pinches dim beside him, peeks bright after
      if (chunkHit || dist < 1.8) {
        c.phase = 'act';
        c.t = 0;
        c.glow = 0.12;
        c.sx = 1.16;
        c.sy = 0.78;
        c.sz = 1.16;
      } else if (c.phase === 'act') {
        c.phase = 'after';
        c.t = 0;
      } else if (c.phase === 'after') {
        const k = clamp(c.t / 1.1, 0, 1);
        c.glow = 0.12 + 0.88 * k;
        c.sx = 1 + 0.1 * (1 - k);
        c.sy = 1 - 0.12 * (1 - k);
        c.sz = 1 + 0.1 * (1 - k);
        if (k >= 1) c.phase = 'rest';
      } else if (dist < 4.0) {
        c.phase = 'notice';
        c.glow = 0.65 + 0.15 * Math.sin(c.t * 12);
        c.sx = 1.06;
        c.sy = 0.94;
        c.sz = 1.06;
      } else {
        c.phase = 'rest';
        c.glow = 0.92 + 0.08 * Math.sin(c.t * 3 + c.seed);
        c.sx = c.sy = c.sz = 1;
      }
    }
  }
}
