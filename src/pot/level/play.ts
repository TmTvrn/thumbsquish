/**
 * A very small theatre. A scene is a generator that yields beats:
 *   1.5                          wait
 *   { dur, f(k) }                move something, k = 0..1 eased by whoever wrote f
 *   { until, max? }              wait for the player (a skip does not jump over this)
 * Skipping a scene runs the rest of it at once: every wait is over, every movement at its end. So a scene is written once.
 */
import type { HeroMode, Shot, World } from '../../core/world';
import type { Input } from '../../core/input';
import type { Spot } from '../../core/level';
import { mix, smooth } from '../../core/math';
import { delta, walkR } from '../../core/geometry';

export type Beat =
  | number
  | { dur: number; f(k: number): void; /** only the camera moves: a tap may cut it short */ cam?: boolean }
  | { until(): boolean; max?: number };
export type Scene = Generator<Beat, void, void>;

export class Player {
  private beat: Beat | null = null;
  private t = 0;
  private fast = false;
  private tap = false;
  age = 0;
  done = false;
  /** hold: it has him. light: any fresh key ends it. */
  constructor(
    private g: Scene,
    readonly hold = false,
    readonly light = false,
  ) {}
  skip() {
    this.fast = true;
  }
  /** The wait that is on, or the next one, is over at once. */
  hurry() {
    this.tap = true;
  }
  step(dt: number) {
    this.age += dt;
    for (let n = 0; n < 500; n++) {
      if (this.beat === null) {
        const r = this.g.next();
        if (r.done) {
          this.done = true;
          return;
        }
        this.beat = r.value;
        this.t = 0;
      }
      const b = this.beat;
      let over: boolean;
      if (typeof b === 'number') {
        over = this.fast || this.t >= b || this.tap;
        if (over && this.tap && b > 0.2) this.tap = false;
      } else if ('f' in b) {
        const k = this.fast || (this.tap && b.cam) ? 1 : Math.min(1, this.t / b.dur);
        b.f(k);
        over = k >= 1;
        if (b.cam) this.tap = false;
      } else over = b.until() || this.t >= (b.max ?? Infinity);
      if (!over) {
        this.t += dt;
        return;
      }
      if (typeof b === 'object' && 'until' in b) this.fast = false;
      this.beat = null;
    }
  }
}

export const cue = (w: World, id: string, at: Spot = w.hero) => {
  w.events.push({ type: 'cue', id, shell: at.shell, u: at.u, y: at.y });
};
export const say = (w: World, who: string, mood: string, at: Spot = w.hero) => {
  w.events.push({ type: 'say', who, mood, shell: at.shell, u: at.u, y: at.y });
};
export const bump = (w: World, type: string, at: Spot, power = 1, id?: string) => {
  w.events.push({ type, power, id, shell: at.shell, u: at.u, y: at.y });
};
export const shot = (w: World, at: Spot, view: number, more: Partial<Shot> = {}) => {
  w.shot = { shell: at.shell, u: at.u, y: at.y, view, ...more };
};

/** The story takes him, on his feet and at rest. */
export function hold(w: World, act: string | null = null) {
  const h = w.hero;
  h.mode = 'held';
  h.modeT = 0;
  h.vx = h.vy = 0;
  h.squash = 0;
  h.aim = null;
  h.act = act;
}
/** And lets him go. */
export function free(w: World) {
  const h = w.hero;
  if (h.mode === 'held') {
    h.mode = (h.on ? 'ground' : 'air') as HeroMode;
    h.modeT = 0;
    h.vx = h.vy = 0;
  }
  h.act = null;
  h.look = null;
  w.shot = null;
}
export const act = (w: World, a: string | null) => {
  if (w.hero.act !== a) {
    w.hero.act = a;
    w.hero.modeT = 0;
  }
};
export const face = (w: World, at: Spot) => {
  const d = delta(w.level.shells[w.hero.shell], at.u, w.hero.u);
  if (d) w.hero.face = d > 0 ? 1 : -1;
  w.hero.look = { shell: at.shell, u: at.u, y: at.y };
};

/** An arc through the air from where it is to somewhere else on the same shell. */
export function* hop(w: World, a: Spot, to: { u: number; y: number }, dur: number, high = 0.8): Scene {
  const u = a.u,
    y = a.y,
    d = delta(w.level.shells[a.shell], to.u, u);
  yield {
    dur,
    f: (k) => {
      a.u = u + d * k;
      a.y = mix(y, to.y, k) + 4 * high * k * (1 - k);
    },
  };
}
/** Many small hops along the ground. */
export function* hops(w: World, a: Spot, u: number, step = 1.1, dur = 0.3): Scene {
  const s = w.level.shells[a.shell],
    d = delta(s, u, a.u),
    n = Math.max(1, Math.round((Math.abs(d) * walkR(s, a.y)) / step)),
    u0 = a.u,
    y = a.y;
  for (let k = 1; k <= n; k++) yield* hop(w, a, { u: u0 + (d * k) / n, y }, dur, 0.35);
}
/** Falls like a stone. */
export function* drop(a: Spot, y: number, g = 26): Scene {
  const y0 = a.y,
    dur = Math.sqrt((2 * (y0 - y)) / g);
  yield {
    dur,
    f: (k) => {
      a.y = y0 - (y0 - y) * k * k;
    },
  };
}
export function* tween(dur: number, f: (k: number) => void): Scene {
  yield { dur, f: (k) => f(smooth(0, 1, k)) };
}
/** Units between two places, along the wall. Far apart if they are on different walls. */
export const far = (w: World, a: Spot, b: Spot): number => {
  if (a.shell !== b.shell) return 99;
  const s = w.level.shells[a.shell];
  return Math.hypot(delta(s, a.u, b.u) * walkR(s, (a.y + b.y) / 2), a.y - b.y);
};
/** What the player holds down, when the rules tell us. */
export type Press = Pick<Input, 'jump' | 'squash' | 'throw' | 'call'>;
