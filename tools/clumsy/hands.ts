/** Clumsy button wrapper: reaction delay, jump timing error, patience, skill discovery, and telemetry. */
import { step } from '../../src/rules';
import { noInput, type Input } from '../../src/core/input';
import type { World } from '../../src/core/world';
import type { Profile, Rng } from './rng';

export interface PlaceStats {
  place: string;
  cleared: boolean;
  secs: number;
  bites: number;
  falls: number;
  bumps: number;
  stamps: number;
  pinchesLost: number;
  stuckAt: number | null;
  /** Map of 1-unit u bucket -> seconds spent stalled there. */
  stallBins: Map<number, number>;
}

export interface Skills {
  throw: boolean;
  call: boolean;
  spring: boolean;
  slam: boolean;
}

export class ClumsyHands {
  readonly delayTicks: number;
  private queue: Input[] = [];
  private jumpDrop = 0;
  private jumpDelay = 0;
  private lastU = 0;
  private lastY = 0;
  private stallTicks = 0;
  private discoverTicks = 0;
  private peakY = 0;
  private wasAir = false;
  readonly maxSecs: number;
  private startT = 0;

  bites = 0;
  falls = 0;
  bumps = 0;
  stamps = 0;
  readonly stallBins = new Map<number, number>();

  constructor(
    readonly profile: Profile,
    readonly skills: Skills,
    readonly rng: Rng,
    maxSecs = 150,
  ) {
    this.delayTicks = Math.max(1, Math.round(profile.react * 120));
    this.maxSecs = maxSecs;
  }

  begin(w: World) {
    this.queue = [];
    this.jumpDrop = 0;
    this.jumpDelay = 0;
    this.lastU = w.hero.u;
    this.lastY = w.hero.y;
    this.stallTicks = 0;
    this.discoverTicks = 0;
    this.peakY = w.hero.y;
    this.wasAir = false;
    this.startT = w.t;
    this.bites = 0;
    this.falls = 0;
    this.bumps = 0;
    this.stamps = 0;
    this.stallBins.clear();
  }

  elapsed(w: World) {
    return w.t - this.startT;
  }

  timedOut(w: World) {
    return this.elapsed(w) >= this.maxSecs;
  }

  /** Step one 1/120s tick with reaction lag, jump slop, skill gating, and telemetry. */
  tick(w: World, want: Partial<Input> = {}) {
    const raw: Input = { ...noInput(), ...want };

    // Gate moves not yet discovered; when stuck, clumsy button-mashing discovers them.
    if (raw.throw && !this.skills.throw) {
      raw.throw = false;
      this.discoverTicks++;
      if (this.discoverTicks > this.profile.patience * 90 && this.rng() < 0.04) {
        this.skills.throw = true;
        raw.throw = true;
      }
    }
    if (raw.call && !this.skills.call) {
      raw.call = false;
      this.discoverTicks++;
      if (this.discoverTicks > this.profile.patience * 90 && this.rng() < 0.04) {
        this.skills.call = true;
        raw.call = true;
      }
    }

    // Spoil jump timing: occasional late start or early release.
    if (raw.jump) {
      if (this.jumpDelay > 0) {
        this.jumpDelay--;
        raw.jump = false;
      } else if (this.jumpDrop > 0) {
        this.jumpDrop--;
        raw.jump = false;
      } else if (this.rng() < this.profile.jumpErr * 0.045) {
        this.jumpDrop = Math.floor(4 + this.rng() * 14 * this.profile.jumpErr);
        raw.jump = false;
      }
    } else if (this.jumpDelay === 0 && this.rng() < this.profile.jumpErr * 0.02) {
      this.jumpDelay = Math.floor(2 + this.rng() * 10 * this.profile.jumpErr);
    }

    // Reaction delay FIFO.
    this.queue.push(raw);
    const out = this.queue.length > this.delayTicks ? this.queue.shift()! : noInput();

    const prevOn = !!w.hero.on;
    step(w, out);

    // Collect telemetry before clearing events.
    for (const ev of w.events) {
      if (ev.type === 'hurt' && ev.id === 'beast') this.bites++;
      else if (ev.type === 'hurt' && ev.id === 'bump') this.bumps++;
      else if (ev.type === 'splat') this.falls++;
      else if (ev.type === 'peel') this.stamps++;
    }
    w.events = [];

    // Track hard falls even without a splat event (e.g. dropping off a ledge/tower).
    if (!w.hero.on) {
      if (!this.wasAir) this.peakY = w.hero.y;
      else if (w.hero.y > this.peakY) this.peakY = w.hero.y;
      this.wasAir = true;
    } else if (this.wasAir) {
      if (this.peakY - w.hero.y > 3.8 && !prevOn) this.falls++;
      this.wasAir = false;
    }

    // Track where the player gets stalled.
    if (Math.abs(w.hero.u - this.lastU) < 0.008 && Math.abs(w.hero.y - this.lastY) < 0.008) {
      this.stallTicks++;
      if (this.stallTicks > 180) {
        const bin = Math.round(w.hero.u);
        this.stallBins.set(bin, (this.stallBins.get(bin) ?? 0) + 1 / 120);
      }
    } else {
      this.stallTicks = 0;
      this.lastU = w.hero.u;
      this.lastY = w.hero.y;
    }
  }

  /** Hold inputs for secs, or until condition or timeout. */
  go(w: World, secs: number, i: Partial<Input> = {}, till?: (w: World) => boolean) {
    const n = Math.ceil(secs * 120);
    for (let k = 0; k < n && !this.timedOut(w); k++) {
      if (till?.(w)) return true;
      this.tick(w, i);
    }
    return !!till?.(w);
  }

  /** Walk toward u with clumsy positioning slop, correcting if reaction delay overshoots. */
  to(w: World, u: number, maxSecs = 9) {
    const target = u + (this.rng() * 2 - 1) * this.profile.aimErr * 0.45;
    const tol = Math.max(0.14, this.profile.aimErr * 0.4);
    const n = Math.ceil(maxSecs * 120);
    for (let k = 0; k < n && !this.timedOut(w); k++) {
      const d = target - w.hero.u;
      if (Math.abs(d) < tol && Math.abs(w.hero.vx) < 0.8) return true;
      // late hands, but not blind ones: he knows what he has just pressed and how far it will still carry him (nearly)
      const seen = d - this.queue.reduce((s, i) => s + i.x, 0) * 0.03 - w.hero.vx * 0.08;
      const x = Math.abs(seen) < tol * 0.7 ? 0 : Math.sign(seen);
      this.tick(w, { x });
    }
    return Math.abs(w.hero.u - target) < tol * 1.5;
  }

  /** In the air, or jumping: steers for a spot and lets go when what he has pressed will carry him there. */
  steer(w: World, u: number, secs: number, till: (w: World) => boolean, jump = true) {
    const goal = u + (this.rng() * 2 - 1) * this.profile.aimErr * 0.5,
      n = Math.ceil(secs * 120);
    for (let k = 0; k < n && !this.timedOut(w); k++) {
      if (till(w)) return true;
      const d = goal - w.hero.u - this.queue.reduce((s, i) => s + i.x, 0) * 0.032;
      this.tick(w, { x: Math.abs(d) < 0.3 ? 0 : Math.sign(d), jump });
    }
    return till(w);
  }

  /** Runs at an edge and jumps off it: he knows how late his hands are and presses early, more or less early enough. */
  leap(w: World, edge: number, dir: 1 | -1, secs: number, till: (w: World) => boolean) {
    const early = 0.3 + this.rng() * 0.35 + (this.rng() - 0.5) * this.profile.jumpErr * 1.6;
    this.go(w, 3, { x: dir }, () => {
      const carried = this.queue.reduce((s, i) => s + i.x, 0) * 0.034;
      return (edge - early - w.hero.u - carried) * dir < 0;
    });
    return this.go(w, secs, { x: dir, jump: true }, till);
  }

  /** Turn to face dir (+1 or -1) and settle briefly so reaction lag does not throw backwards. */
  face(w: World, dir: 1 | -1) {
    this.go(w, 0.08, { x: dir });
    this.go(w, this.profile.react + 0.05);
  }

  /** Call clay back; if the player hasn't discovered call yet, fumble until they do. */
  callAll(w: World) {
    if (!this.skills.call) this.explore(w, Math.min(this.profile.patience * 0.8, 3.5), 'call');
    this.go(w, 0.08, { call: true });
    this.go(w, 2.2);
  }

  /** Exploratory fumbling when stuck: walk a bit, jump, press buttons, discover moves. */
  explore(w: World, secs: number, hint?: 'throw' | 'call') {
    const steps = Math.max(1, Math.round(secs / 0.6));
    const home = w.hero.u;
    for (let s = 0; s < steps && !this.timedOut(w); s++) {
      // about where he is, not blindly off the next edge
      const off = home - w.hero.u,
        dir = Math.abs(off) > 0.8 ? Math.sign(off) : this.rng() < 0.5 ? 1 : -1;
      const doJump = this.rng() < 0.45;
      const doDown = !doJump && this.rng() < 0.25;
      const doThrow = this.rng() < (hint === 'throw' ? 0.45 : 0.2);
      const doCall = this.rng() < (hint === 'call' ? 0.5 : 0.2);
      if (doThrow && !this.skills.throw && this.rng() < 0.45) this.skills.throw = true;
      if (doCall && !this.skills.call && this.rng() < 0.45) this.skills.call = true;
      if (doDown && doJump && !this.skills.spring) this.skills.spring = true;
      this.go(w, 0.3, { x: dir, jump: doJump, y: doDown ? -1 : 0, throw: doThrow, call: doCall });
      this.go(w, 0.25, { jump: doJump, y: doDown ? -1 : 0, throw: doThrow, call: doCall });
    }
  }

  /** Walk right, jumping over obstacles when stalled, waiting if wait(w) says so. */
  walkOut(w: World, wait: (w: World) => boolean = () => false, secs = 45) {
    const id = w.hero.shell;
    let still = 0;
    let last = w.hero.u;
    let waited = 0;
    const n = Math.ceil(secs * 120);
    for (let k = 0; k < n && w.hero.shell === id && !this.timedOut(w); k++) {
      let isWaiting = wait(w);
      if (isWaiting) {
        waited += 1 / 120;
        // Impatient players break early!
        if (waited > this.profile.patience) {
          isWaiting = false;
          waited = 0;
        }
      } else {
        waited = 0;
      }
      still = !isWaiting && Math.abs(w.hero.u - last) < 0.002 ? still + 1 : 0;
      last = w.hero.u;
      this.tick(w, { x: isWaiting ? 0 : 1, jump: still > 55 });
      if (still > 105) still = 0;
    }
    return w.hero.shell !== id;
  }

  /** Find the u bucket where this run spent the most stalled time, or current u if timed out. */
  topStuckU(w: World, cleared: boolean): number | null {
    if (!cleared) return Math.round(w.hero.u);
    let bestU: number | null = null;
    let bestT = 2.0; // only count notable stalls (>= 2s)
    for (const [u, t] of this.stallBins) {
      if (t > bestT) {
        bestT = t;
        bestU = u;
      }
    }
    return bestU;
  }
}
