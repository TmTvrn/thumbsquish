/** src/sim/tune.ts: the numbers that make him feel like him. The level is built to these: change them only with the map in mind. */
import { clamp, mix } from '../types';

export const DT = 1 / 120;
export const FULL = 5;

const at = (t: number[], size: number) => { const i = clamp(size, 1, t.length) - 1, a = Math.floor(i); return mix(t[a], t[Math.min(t.length - 1, a + 1)], i - a); };
/** How big he is drawn, and collides, by pinches of clay. His eyes stay the same size: the smaller he is, the more he is eyes. */
export const scaleOf = (size: number) => at([0.5, 0.66, 0.8, 0.9, 1, 1.09], size);
/** Big is strong, small is nimble: jump height in units, and running speed. */
export const jumpOf = (size: number) => at([3.1, 2.85, 2.65, 2.5, 2.35, 2.2], size);
export const speedOf = (size: number) => at([6.0, 5.75, 5.5, 5.3, 5.1, 4.9], size);

export const T = {
  half: 0.4, tall: 0.95, low: 0.34, // half width, height standing, height pressed flat (at full size)
  apex: 0.42, fall: 1.7, cut: 2.6, maxFall: 13, // seconds to the top of a jump; heavier on the way down, heavier still when jump is let go
  accel: 42, brake: 55, air: 28, flatSpeed: 2.1,
  coyote: 0.1, buffer: 0.13,
  press: 14, // how fast he goes flat and springs back (per second)
  spring: 1.38, // a jump out of a full squash goes this much higher
  slam: 19, slideDown: 1.6, wallJump: [5.6, 10] as const,
  throwFwd: [8.6, 5.4] as const, throwUp: [1.15, 2.05] as const, throwDown: [3.4, -5] as const, lumpG: 24, // up: where the step lands, not a speed
  tear: 0.1, throwTime: 0.26, homeSpeed: 15,
  lumpHalf: 0.44, lumpTop: 0.22,
  hold: { wet: 0.9, firm: 2.6, dry: 1.1, fired: 3.2, glazed: 0 }, // seconds a lump on the wall bears him before it peels
  pullSpeed: 6.6, pullRise: 0.235, // the ridge climbs this much per unit run
  growRise: 0.13, // in the finale: how much the whole pot rises per unit he runs on the rim
  hurt: 0.55, safe: 1.4,
  crumble: 0.75, regrow: 3.5,
  bounce: 14.5,
};
/** Gravity while rising, for a jump of height h that peaks at T.apex. */
export const gravityFor = (h: number) => (2 * h) / (T.apex * T.apex);
