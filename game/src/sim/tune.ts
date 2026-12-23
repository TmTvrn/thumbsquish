/** src/sim/tune.ts: the numbers that make him feel like him. The level is built to these: change them only with the map in mind. */
import { clamp, mix, type Rules } from '../types';

export const DT = 1 / 120;
/** Pinches in his ordinary body, and in all of him, on the journey: one big soft body. Every pinch he throws makes it smaller, down to 1. */
export const FULL = 5,
  ALL = 13;
export const POT_RULES: Rules = { pinches: FULL, windsUp: false, lumpsMerge: false, springsHold: false },
  JOURNEY_RULES: Rules = { pinches: ALL, windsUp: true, lumpsMerge: true, springsHold: true };
export const rulesOf = (w: { level: { rules?: Rules } }): Rules => w.level.rules ?? POT_RULES;
/** How far past his old full size he is: 0 at five pinches, 1 when he is all there. Then he is a beanbag chair, and rolls. */
export const bulkOf = (size: number) => clamp((size - FULL) / (ALL - FULL), 0, 1);

const at = (t: number[], size: number) => {
  const i = clamp(size, 1, t.length) - 1,
    a = Math.floor(i);
  return mix(t[a], t[Math.min(t.length - 1, a + 1)], i - a);
};
/** How big he is drawn, and collides, by pinches of clay. His eyes stay the same size: the smaller he is, the more he is eyes. */
export const scaleOf = (size: number) =>
  at([0.5, 0.66, 0.8, 0.9, 1, 1.04, 1.08, 1.12, 1.16, 1.19, 1.22, 1.25, 1.28], size);
/** How big his face, arms and eyes are drawn: they grow only a little when his belly does (that is hero/bulk.js). */
export const drawnOf = (size: number) => (size > FULL ? 1 + 0.1 * bulkOf(size) : scaleOf(size));
/** A chunk of n pinches: how high its top is, and how far it reaches to each side. */
export const lumpTop = (n = 1) => T.lumpTop * n ** 0.42,
  lumpHalf = (n = 1) => T.lumpHalf * n ** 0.3;
/** Big is strong, small is nimble: jump height in units, and running speed. */
export const jumpOf = (size: number) =>
  at([3.1, 2.85, 2.65, 2.5, 2.35, 2.27, 2.19, 2.11, 2.03, 1.95, 1.87, 1.79, 1.7], size);
export const speedOf = (size: number) =>
  at([6.0, 5.75, 5.5, 5.3, 5.1, 4.95, 4.8, 4.65, 4.5, 4.35, 4.2, 4.1, 4.0], size);

export const T = {
  half: 0.4,
  tall: 0.95,
  low: 0.34, // half width, height standing, height pressed flat (at full size)
  // ---- jumping. Seconds to the top; heavier on the way down, heavier still when jump is let go; lighter for a moment at the top while it is held
  apex: 0.42,
  fall: 1.7,
  cut: 2.6,
  maxFall: 13,
  hang: 0.5,
  hangV: 1.3,
  coyote: 0.1,
  buffer: 0.13,
  step: 0.36,
  stepUp: 8, // steps this high are climbed without stopping, this fast
  lip: 0.22, // missing a ledge by this much is not missing it
  edge: 0.24, // coming down just beside something to stand on, he drifts over it
  corner: 0.34, // clipping a corner from below by this much slides him round it
  // ---- running
  accel: 42,
  brake: 58,
  turn: 78,
  air: 28,
  flatSpeed: 2.1,
  over: 14,
  overAir: 3, // over: how fast borrowed speed wears off
  skid: 2.6,
  press: 14, // how fast he goes flat and springs back (per second)
  spring: 1.38,
  charge: 0.1,
  grace: 0.12, // a jump out of a full squash goes this much higher; it needs this long, and forgives letting go this early
  slam: 19,
  slamWait: 0.07,
  slideDown: 1.6,
  wallJump: [5.6, 0.8] as const, // sideways speed, share of his jump height
  // ---- his clay
  throwFwd: [6.95, 5.4] as const,
  throwDown: [3, -3] as const,
  lumpG: 24,
  throwUp: [1.15, 2.05] as const,
  throwUpT: 0.28,
  windAfter: 0.13,
  windTime: 0.62,
  farFwd: [16.5, 6.2] as const,
  farUp: [8.2, 13.2] as const,
  farDown: [7, -9] as const, // up: where the step lands, and when
  tear: 0.05,
  throwTime: 0.26,
  whistle: 0.33,
  homeSpeed: 15,
  tink: [0.42, 1.4] as const, // Finial, for a lump that hits her: half width with the lump's own, height
  lumpHalf: 0.44,
  lumpTop: 0.22,
  lumpR: 0.26,
  hold: { wet: 0.9, firm: 2.6, dry: 1.1, fired: 3.2, glazed: 0 }, // seconds a lump on the wall bears him (at four pinches) before it peels
  bear: [0.4, 0.15] as const, // how fast that time runs: this, plus this per pinch
  sink: 0.022,
  sinkMax: 0.17, // a lump settling into wet clay, units a second
  reach: 6,
  bend: [2.2, 9.6, 9.8] as const, // aim help: how far along the wall it looks for something that wants clay; slowest and fastest throw sideways, fastest upwards
  // ---- the pull
  pullStart: 2.8,
  pullSpeed: 7.4,
  pullAccel: 6.5,
  pullRise: [0.19, 0.27] as const, // climbs this much per unit run: setting off, and at full speed
  growRise: 0.13, // in the finale: how much the whole pot rises per unit he runs on the rim
  ridges: 5,
  slump: 0.9,
  ridgeDepth: 0.95,
  nose: 0.3, // the ridge runs this far ahead of his middle
  catchUp: 0.3, // the wheel turns by itself: he runs up to this much faster while he is behind
  // ---- trouble
  hurt: 0.55,
  safe: 1.4,
  crumble: 0.75,
  regrow: 3.5,
  splatFall: 6,
  splat: 0.85,
  peel: 0.3,
  bounce: 4,
  bounceBig: 5.2,
  spongeTop: 0.35,
  spongeHalf: 0.6,
  springy: { short: 0.12, long: 0.21, late: 0.13 }, // how long a spring holds him, without and with jump; how late jump may still come
  haul: 0.6,
  haulLate: 0.2,
  haulTime: 0.22,
  haulOver: 0.12,
  haulOff: 2.4, // an edge this little above his feet he hauls himself over; steering there counts this long; up, across, and off at this speed
  pourAfter: 0.5,
  pourRing: 0.75,
  pour: [0.22, 0.24] as const, // lying still on the rim this long, or on a ring that goes all the way round; out over the lip, then down
  stringUp: 5,
  string: [0.16, 1.15] as const,
  stringOut: 2.3, // the string of tags: only for tags this much higher; when it starts and ends; how far from the wall
  doorR: 1.1,
  wish: 0.25, // how near a hole he must be; `up` counts this long after it was let go
  freed: 0.3, // a jump pressed this shortly before a scene lets him go still happens
  under: 0.12, // pressed flat by a ledge from above: this long, then up on top of it
  kept: 0.6, // a jump pressed while he cannot answer (knocked, in a hole) waits this long, or as long as it is held
  frost: [0.28, 0.6, 0.22] as const, // glaze: creeps up him this fast, goes again this fast, a full squash cracks off this much
  wireAt: 0.55, // the wire sweeps this high above its place
  swim: 2.3,
  sunk: 0.72, // how much of him is under water: only the eyes stay dry
  // ---- staying out of the clay in the picture
  thick: 0.62,
  swing: 0.3,
  body: 0.42, // how thick a shelf is; how long before it he starts to lean out; how round he is
};
/** Gravity while rising, for a jump of height h that peaks at about T.apex. */
export const gravityFor = (h: number) => (2 * h) / (T.apex * T.apex);
/** The speed to leave the ground with, to rise exactly this high with jump held (the light moment at the top included). */
export const launch = (g: number, h: number) =>
  Math.sqrt(Math.max(1, 2 * g * h - T.hangV * T.hangV * (1 / T.hang - 1)));
/** How fast a pinch leaves his hand: aim -1, 0 or 1, wound up 0..1. */
export const throwSpeed = (aim: number, wind: number): [number, number] => {
  const a = aim < 0 ? T.throwDown : T.throwFwd,
    b = aim < 0 ? T.farDown : aim > 0 ? T.farUp : T.farFwd;
  return [mix(a[0], b[0], wind), mix(a[1], b[1], wind)];
};
