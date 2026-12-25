/**
 * Pure on-twos state machine for the four reactive grey plants (B-9):
 *   puff  (puff-cairn)     — swells as he approaches (wind), deflates in a puff when he lands beside it (after)
 *   ring  (chime-spindles) — a row of 3 pillars of different heights nodding in turn as he runs past
 *   cling (velcro-bur)     — leans toward him (wind), clings to him for a few steps, then drops off (after)
 *   spit  (cup-spitter)    — swallows a thrown pinch, chews (wind), spits it in a high arc (after)
 */
import { clamp } from '../../../core/math';

export type PlantKind = 'puff' | 'ring' | 'cling' | 'spit';
export type PlantPhase = 'rest' | 'wind' | 'after';

export interface PlantSpot {
  x: number;
  y: number;
  z: number;
  kind: PlantKind;
  /** Spit aim velocity [vu, vy] for 'spit' */
  aim?: [number, number];
  seed?: number;
}

export interface PlantState {
  kind: PlantKind;
  homeX: number;
  homeY: number;
  z: number;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  sz: number;
  phase: PlantPhase;
  t: number;
  /** Sub-index for row of chime-spindles (0, 1, 2) */
  idx: number;
  /** Steps remaining while clinging to him */
  clingFor: number;
  seed: number;
}

export interface PlantProbe {
  x: number;
  y: number;
  vx: number;
  landed: boolean;
}

export function createPlantState(spots: PlantSpot[]): PlantState[] {
  const out: PlantState[] = [];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i],
      seed = s.seed ?? i * 11 + 2;
    const count = s.kind === 'ring' ? 3 : 1;
    for (let idx = 0; idx < count; idx++) {
      const ox = s.kind === 'ring' ? (idx - 1) * 0.42 : 0;
      out.push({
        kind: s.kind,
        homeX: s.x + ox,
        homeY: s.y,
        z: s.z,
        x: s.x + ox,
        y: s.y,
        rot: 0,
        sx: 1,
        sy: s.kind === 'ring' ? 0.78 + idx * 0.22 : 1,
        sz: 1,
        phase: 'rest',
        t: (seed % 7) * 0.15,
        idx,
        clingFor: 0,
        seed: seed + idx * 3,
      });
    }
  }
  return out;
}

/** Step one beat (1/12s on twos) of all non-spitter plants (and visual pose for spitter from its rule phase). */
export function stepPlantsBeat(
  items: PlantState[],
  probe: PlantProbe,
  spitPhases: PlantPhase[] = [],
  dt = 1 / 12,
) {
  let spitIdx = 0;
  for (const p of items) {
    p.t += dt;
    const dx = probe.x - p.homeX,
      dist = Math.hypot(dx, probe.y - p.homeY);

    if (p.kind === 'puff') {
      if (p.phase === 'after') {
        const k = clamp(p.t / 0.85, 0, 1);
        p.sx = 0.78 + 0.22 * k;
        p.sy = 0.62 + 0.38 * k;
        p.sz = 0.78 + 0.22 * k;
        p.rot = 0;
        if (k >= 1) p.phase = 'rest';
      } else if (dist < 2.2 && probe.landed) {
        p.phase = 'after';
        p.t = 0;
        p.sx = 1.45;
        p.sy = 0.56;
        p.sz = 1.45;
      } else if (dist < 3.4) {
        p.phase = 'wind';
        const swell = 1 + 0.28 * (1 - dist / 3.4) + 0.05 * Math.sin(p.t * 14);
        p.sx = swell;
        p.sy = 1 + 0.18 * (1 - dist / 3.4);
        p.sz = swell;
        p.rot = Math.sin(p.t * 10) * 0.04;
      } else {
        p.phase = 'rest';
        p.sx = p.sy = p.sz = 1;
        p.rot = 0;
      }
    } else if (p.kind === 'ring') {
      const baseH = 0.78 + p.idx * 0.22;
      if (p.phase === 'after') {
        const w = Math.exp(-p.t * 4.5) * Math.sin(p.t * 18);
        p.rot = w * 0.48;
        p.sx = 1;
        p.sy = baseH * (1 + 0.06 * Math.abs(w));
        p.sz = 1;
        if (p.t > 0.9) p.phase = 'rest';
      } else if (dist < 1.25 && Math.abs(probe.vx) > 0.4) {
        p.phase = 'after';
        p.t = 0;
        p.rot = Math.sign(probe.vx) * 0.52;
      } else if (dist < 2.4) {
        p.phase = 'wind';
        p.rot = -Math.sign(dx || 1) * 0.18;
        p.sx = 0.96;
        p.sy = baseH * 1.06;
        p.sz = 0.96;
      } else {
        p.phase = 'rest';
        p.rot = Math.sin(p.t * 2.2 + p.idx) * 0.03;
        p.sx = 1;
        p.sy = baseH;
        p.sz = 1;
      }
    } else if (p.kind === 'cling') {
      if (p.clingFor > 0) {
        p.clingFor = Math.max(0, p.clingFor - dt);
        p.x = probe.x - Math.sign(probe.vx || 1) * 0.35;
        p.y = probe.y + 0.32;
        p.rot = Math.sin(p.t * 16) * 0.3;
        p.sx = 0.85;
        p.sy = 1.15;
        p.sz = 0.85;
        if (p.clingFor <= 0) {
          p.phase = 'after';
          p.t = 0;
        }
      } else if (p.phase === 'after') {
        // drops off and rolls back to home
        p.y = Math.max(p.homeY, p.y - 3.5 * dt);
        p.x += (p.homeX - p.x) * 0.16;
        p.rot *= 0.7;
        p.sx = 1.12;
        p.sy = 0.86;
        p.sz = 1.12;
        if (p.t > 1.1 && Math.abs(p.x - p.homeX) < 0.1) {
          p.x = p.homeX;
          p.y = p.homeY;
          p.phase = 'rest';
          p.t = 0;
        }
      } else if (dist < 1.05 && Math.abs(probe.vx) > 0.3) {
        p.phase = 'wind';
        p.clingFor = 0.85;
        p.t = 0;
      } else if (dist < 2.6) {
        p.phase = 'wind';
        p.x = p.homeX;
        p.y = p.homeY;
        p.rot = Math.sign(dx || 1) * 0.22;
        p.sx = 0.92;
        p.sy = 1.12;
        p.sz = 0.92;
      } else {
        p.phase = 'rest';
        p.x = p.homeX;
        p.y = p.homeY;
        p.rot = 0;
        p.sx = p.sy = p.sz = 1;
      }
    } else if (p.kind === 'spit') {
      const ph = spitPhases[spitIdx++] ?? 'rest';
      p.phase = ph;
      if (ph === 'wind') {
        const chew = Math.sin(p.t * 22);
        p.sx = 1.24 + 0.12 * chew;
        p.sy = 0.8 - 0.1 * chew;
        p.sz = 1.24 + 0.12 * chew;
        p.rot = chew * 0.12;
      } else if (ph === 'after') {
        p.sx = 0.8;
        p.sy = 1.38;
        p.sz = 0.8;
        p.rot = -0.18;
      } else {
        p.sx = p.sy = p.sz = 1;
        p.rot = Math.sin(p.t * 2 + p.seed) * 0.03;
      }
    }
  }
}
