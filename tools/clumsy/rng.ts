/** Deterministic PRNG and made-up clumsy player profiles for tools/clumsy.mjs. */

export type Rng = () => number;

/** Mulberry32: fast, deterministic 32-bit PRNG. Same seed, same sequence. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo);

export interface Profile {
  id: number;
  /** Reaction delay in seconds (0.15 to 0.50). */
  react: number;
  /** Jump mistiming severity (0.05 to 0.38): late press, early release, or missed tap. */
  jumpErr: number;
  /** Seconds willing to wait before getting impatient or trying something else (1.5 to 7.5). */
  patience: number;
  /** Positioning slop in units when walking to a spot (0.15 to 0.95). */
  aimErr: number;
  /** Starting knowledge of moves (undiscovered moves are learned by pressing things when stuck). */
  knowsThrow: boolean;
  knowsCall: boolean;
  knowsSpring: boolean;
  knowsSlam: boolean;
}

export function makeProfile(id: number, rng: Rng): Profile {
  return {
    id,
    react: range(rng, 0.15, 0.5),
    jumpErr: range(rng, 0.05, 0.38),
    patience: range(rng, 1.5, 7.5),
    aimErr: range(rng, 0.15, 0.95),
    knowsThrow: rng() < 0.55,
    knowsCall: rng() < 0.45,
    knowsSpring: rng() < 0.3,
    knowsSlam: rng() < 0.25,
  };
}
