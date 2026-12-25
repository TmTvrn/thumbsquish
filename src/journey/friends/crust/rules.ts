/**
 * The rock lady (Crust) — pure rules & standalone canyon test stretch (B-16).
 * Sits dry, cracked and proud. When he puts a pinch into the hole in her back:
 *   dry -> filling (lime runs from back through all cracks to eyes & mouth)
 *       -> waking (startled, slightly offended puff-up, shaking crumbs loose)
 *       -> helping (solemnly lowers/shifts a heavy stone step for him)
 *       -> glad (settles back with lime glowing warmly in her seams)
 */
import { clamp } from '../../../core/math';
import type { World } from '../../../core/world';
import { land, ledge, type Stretch } from '../../level/stretch';

export type CrustPhase = 'dry' | 'filling' | 'waking' | 'helping' | 'glad';

export interface CrustState {
  shell: string;
  u: number;
  y: number;
  /** Direction she faces (+1 = right, -1 = left); her back hole is on the opposite side */
  face: 1 | -1;
  phase: CrustPhase;
  t: number;
  /** 0..1: how far his lime clay has run through her cracks (0 = dry, 0.5 = mid seams, 1 = eyes & mouth) */
  vein: number;
  /** 0..1: how far her helpful step/shelf has settled into place */
  gift: number;
  /** Proud head/chin tilt (radians) */
  tilt: number;
  /** Upper-lid droop (0 = wide startled, 0.5 = proud squint, 0.25 = warm glad) */
  lid: number;
  /** Cushion puff scale (1 = dry, >1 = offended puff / happy hum) */
  puff: number;
  /** Crumb shed pulse (1 when she shifts and drops dry crumbs) */
  crumbs: number;
}

export function createCrustState(shell: string, u: number, y: number, face: 1 | -1 = -1): CrustState {
  return {
    shell,
    u,
    y,
    face,
    phase: 'dry',
    t: 0,
    vein: 0,
    gift: 0,
    tilt: 0.06,
    lid: 0.55,
    puff: 1,
    crumbs: 0,
  };
}

/** World position of the hole in her back. */
export function backHoleOf(c: CrustState) {
  return { u: c.u - c.face * 0.55, y: c.y + 1.05 };
}

/** Step Crust's state machine against the World. */
export function stepCrust(c: CrustState, w: World, dt: number) {
  c.t += dt;
  c.crumbs = Math.max(0, c.crumbs - dt * 2.5);
  const h = w.hero,
    dx = h.u - c.u,
    near = h.shell === c.shell && Math.abs(dx) < 3.6;

  if (c.phase === 'dry') {
    // Moves as little as she can: tiny proud chin-tilt and heavy squint when he passes
    c.tilt = near ? 0.14 * Math.sign(dx || 1) : 0.04;
    c.lid = near ? 0.62 : 0.54;
    c.puff = 1;
    // Check if he put a thrown chunk into the hole in her back
    const hole = backHoleOf(c);
    for (const ch of w.chunks) {
      if (ch.shell !== c.shell || ch.state === 'home' || ch.state === 'given' || ch.state === 'taken') continue;
      if (Math.hypot(ch.u - hole.u, ch.y - hole.y) < 0.95) {
        ch.state = 'given';
        ch.u = hole.u;
        ch.y = hole.y;
        ch.vx = 0;
        ch.vy = 0;
        c.phase = 'filling';
        c.t = 0;
        c.crumbs = 1;
        w.events.push({ type: 'gear', id: 'nod', shell: c.shell, u: c.u, y: c.y + 1, power: 0.6 });
        break;
      }
    }
    return;
  }

  if (c.phase === 'filling') {
    // Lime runs from her back hole through all cracks up to her eyes & mouth over 1.0s
    c.vein = clamp(c.t / 1.0, 0, 1);
    c.tilt = 0.08 * Math.sin(c.t * 14);
    c.lid = 0.55 - 0.35 * c.vein;
    c.puff = 1 + 0.08 * c.vein;
    if (c.vein >= 1) {
      c.phase = 'waking';
      c.t = 0;
      c.crumbs = 1;
    }
    return;
  }

  if (c.phase === 'waking') {
    // Startled, then a little offended: puffs her three cushions up haughtily and shakes crumbs loose
    c.vein = 1;
    const huff = Math.sin(clamp(c.t / 0.85, 0, 1) * Math.PI);
    c.puff = 1 + 0.22 * huff;
    c.tilt = -0.22 * huff; // chin up indignantly
    c.lid = 0.2 + 0.45 * clamp(c.t / 0.85, 0, 1); // offended squint
    if (c.t >= 0.85) {
      c.phase = 'helping';
      c.t = 0;
      c.crumbs = 0.9;
      w.events.push({ type: 'gear', id: 'snap', shell: c.shell, u: c.u + 2.8, y: c.y + 1.4, power: 1 });
    }
    return;
  }

  if (c.phase === 'helping') {
    // Solemnly heaves/settles a stone step into place for him
    c.vein = 1;
    c.gift = clamp(c.t / 0.75, 0, 1);
    c.puff = 1.08 - 0.06 * c.gift;
    c.tilt = 0.16 * (1 - c.gift);
    c.lid = 0.42 - 0.14 * c.gift;
    if (c.gift >= 1) {
      c.phase = 'glad';
      c.t = 0;
    }
    return;
  }

  // glad: warm proud hum, lime glowing softly in her seams
  c.vein = 1;
  c.gift = 1;
  c.puff = 1.03 + 0.025 * Math.sin(c.t * 2.8);
  c.tilt = 0.05 * Math.sin(c.t * 1.4);
  c.lid = 0.26;
}

/**
 * Standalone canyon test stretch for Crust (B-16):
 * She sits at u = 2 facing left (hole in her back at u ~ 2.55, y ~ 1.05).
 * When mended, her gift lifts/lowers a step ledge at u = 5..7 so he can reach the high shelf at u = 8..12.
 */
export function crustStretch(u = 2, y = 0): { stretch: Stretch; crust: CrustState } {
  const crust = createCrustState('canyon', u, y, -1);
  const stretch: Stretch = {
    id: 'canyon',
    start: { u: -3, y: 0.1 },
    shell: land('canyon', {
      floor: -4,
      ledges: [
        ledge('ground', [
          [-6, 0],
          [12, 0],
        ]),
        {
          ...ledge('crust-step', [
            [4.5, 1.5],
            [6.8, 1.5],
          ]),
          group: 'crust-gift',
        },
        ledge('high', [
          [8.0, 2.8],
          [12, 2.8],
        ]),
      ],
    }),
    things: [],
    rules(w, dt) {
      stepCrust(crust, w, dt);
      const g = (w.groups['crust-gift'] ??= { du: 0, dy: 0, vu: 0, vy: 0 });
      const targetDy = crust.gift * 0.0 - (1 - crust.gift) * 1.4; // rises from flush ground up to y=1.5 step
      g.vy = (targetDy - g.dy) / Math.max(dt, 1 / 120);
      g.dy = targetDy;
    },
  };
  return { stretch, crust };
}
