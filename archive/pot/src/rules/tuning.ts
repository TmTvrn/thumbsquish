/** The numbers that make him feel like him. The level is built to these: change them only with the map in mind. */
import { clamp, mix } from '../core/math';
import type { Rules } from '../core/level';

export const DT = 1 / 120;
/** Pinches in his ordinary body, and in all of him, on the journey: one big soft body. Every pinch he throws makes it smaller, down to 1. */
export const POT_PINCHES = 5,
  JOURNEY_PINCHES = 13;
export const POT_RULES: Rules = {
    pinches: POT_PINCHES,
    windsUp: false,
    chunksMerge: false,
    springsHold: false,
    ridgesFling: false,
    sets: false,
  },
  JOURNEY_RULES: Rules = {
    pinches: JOURNEY_PINCHES,
    windsUp: true,
    chunksMerge: true,
    springsHold: true,
    ridgesFling: true,
    sets: true,
  };
export const rulesOf = (w: { level: { rules?: Rules } }): Rules => w.level.rules ?? POT_RULES;
/** How far past his old full size he is: 0 at five pinches, 1 when he is all there. Then he is a beanbag chair, and rolls. */
export const bulkOf = (size: number) => clamp((size - POT_PINCHES) / (JOURNEY_PINCHES - POT_PINCHES), 0, 1);

const at = (t: number[], size: number) => {
  const i = clamp(size, 1, t.length) - 1,
    a = Math.floor(i);
  return mix(t[a], t[Math.min(t.length - 1, a + 1)], i - a);
};
/** How big he is drawn, and collides, by pinches of clay. His eyes stay the same size: the smaller he is, the more he is eyes. */
export const scaleOf = (size: number) =>
  at([0.5, 0.66, 0.8, 0.9, 1, 1.04, 1.08, 1.12, 1.16, 1.19, 1.22, 1.25, 1.28], size);
/** How big his face, arms and eyes are drawn: they grow only a little when his belly does (that is hero/body/big-body.js). */
export const drawnOf = (size: number) => (size > POT_PINCHES ? 1 + 0.1 * bulkOf(size) : scaleOf(size));
/** A chunk of n pinches: how high its top is, and how far it reaches to each side. */
export const chunkTop = (n = 1) => T.chunkTop * n ** 0.42,
  chunkHalf = (n = 1) => T.chunkHalf * n ** 0.3;
/** Big is strong, small is nimble: jump height in units, and running speed. */
export const jumpOf = (size: number) =>
  at([3.1, 2.85, 2.65, 2.5, 2.35, 2.27, 2.19, 2.11, 2.03, 1.95, 1.87, 1.79, 1.7], size);
export const speedOf = (size: number) =>
  at([6.0, 5.75, 5.5, 5.3, 5.1, 4.95, 4.8, 4.65, 4.5, 4.35, 4.2, 4.1, 4.0], size);

/** Every number of the rules. Lengths in units (1 = he, standing), times in seconds, speeds in units a second, unless a line says otherwise. */
export const T = {
  // ---- his size, at five pinches (times scaleOf)
  half: 0.4, // half his width
  tall: 0.95, // standing
  low: 0.34, // pressed flat

  // ---- jumping
  apex: 0.42, // from the ground to the top
  gravityDown: 1.7, // heavier than on the way up, this many times...
  gravityLetGo: 2.6, // ...heavier still while he rises with jump let go...
  gravityTop: 0.5, // ...and lighter at the top while it is held,
  topSpeed: 1.3, // where "the top" is: slower than this, up or down
  maxFall: 13,
  coyote: 0.1, // he can still jump this long after the ground has gone
  jumpBuffer: 0.13, // a jump pressed this long before he lands still counts
  stepHeight: 0.36, // steps up to this are climbed without stopping...
  stepClimb: 8, // ...this fast
  lipReach: 0.22, // missing a ledge by this much is not missing it
  edgeReach: 0.24, // coming down just beside something to stand on, he drifts over it
  cornerReach: 0.34, // clipping a corner from below by this much slides him round it

  // ---- running: how fast his speed changes, units a second, per second
  accel: 42,
  brake: 58,
  turn: 78,
  air: 28,
  overWear: 14, // how fast borrowed speed wears off, on the ground...
  overWearAir: 3, // ...and in the air
  flatSpeed: 2.1, // crawling, pressed flat
  skid: 2.6, // turning round faster than this, he skids
  swim: 2.3,

  // ---- pressing flat
  pressRate: 14, // how much of the way he goes flat, or springs back, per second
  springJump: 1.38, // a jump out of a full press goes this much higher...
  chargeTime: 0.1, // ...once it has lasted this long...
  chargeKeeps: 0.12, // ...even if he let go this long before
  slamSpeed: 19,
  slamWait: 0.07, // he hangs still for this long first
  slideDown: 1.6, // clinging to the side of something
  wallJump: [5.6, 0.8] as const, // sideways speed, share of his jump height

  // ---- throwing. Speeds are [sideways, up]
  tearTime: 0.05,
  throwTime: 0.26, // until he does something else again
  whistleTime: 0.33, // holding throw this long calls everything home (unless he winds up)
  throwFwd: [6.95, 5.4] as const,
  throwDown: [3, -3] as const,
  throwUp: [1.15, 2.05] as const, // not a speed: where the step on the wall lands...
  throwUpT: 0.28, // ...and when
  windAfter: 0.13, // winding up begins after this...
  windTime: 0.62, // ...and is complete after this much more. Then he throws so:
  farFwd: [16.5, 6.2] as const,
  farUp: [8.2, 13.2] as const,
  farDown: [7, -9] as const,
  aimReach: 6, // how far along the wall a throw looks for something that wants clay
  aimSpeeds: [2.2, 9.6, 9.8] as const, // to get there: slowest and fastest sideways, fastest up
  tink: [0.42, 1.4] as const, // Finial, for a chunk that hits her: half width with the chunk's own, height

  // ---- his chunks
  chunkG: 24, // gravity
  homeSpeed: 15,
  chunkHalf: 0.44, // half the width of one to stand on
  chunkTop: 0.22,
  chunkR: 0.26,
  wallHold: { wet: 0.9, firm: 2.6, dry: 1.1, fired: 3.2, glazed: 0 }, // a chunk on the wall bears him this long before it peels, on this clay...
  wallWear: [0.4, 0.15] as const, // ...and that time runs this fast: this, plus this per pinch he has
  sinkSpeed: 0.022, // settling into wet clay...
  sinkMax: 0.17, // ...no deeper than this

  // ---- the pull
  pullStart: 2.8, // speed at which the ridge begins to slow him
  pullSpeed: 7.4,
  pullAccel: 6.5,
  pullRise: [0.19, 0.27] as const, // climbs this much per unit run: setting off, and at full speed
  growRise: 0.13, // in the finale: how much the whole pot rises per unit he runs on the rim
  ridges: 5, // so many stand at once
  slumpTime: 0.9,
  ridgeDepth: 0.95,
  pullNose: 0.3, // the ridge runs this far ahead of his middle
  fling: [4, 0.65] as const, // off the high end of a ridge (Rules.ridgesFling): from this speed on, and how high at full speed
  catchUp: 0.3, // the wheel turns by itself: he runs up to this much faster (a share) while he is behind

  // ---- trouble
  hurtTime: 0.55,
  safeTime: 1.4, // nothing hurts him again for so long
  crumbleTime: 0.75, // dry clay bears him this long (at two or three pinches a bit more, at one much more)...
  regrowTime: 3.5, // ...and is back after this
  splatFall: 6, // from this high he lands on his face...
  splatTime: 0.85, // ...and lies there...
  peelTime: 0.3, // ...and peels himself off
  underTime: 0.12, // a ledge coming down on him presses him flat for so long, then he is up on top of it
  frost: [0.28, 0.6, 0.22] as const, // glaze: creeps up him this much a second, goes again this much, a full press cracks off this much
  /** Rules.sets. Seconds unless a word says otherwise */
  set: {
    still: 0.62, // the white climbs him this much a second while he keeps still...
    moving: 0.24, // ...and while he runs
    fade: 0.55,
    crack: 0.55, // one full press cracks off this much
    stiff: 0.4, // just before he sets he is this much slower
    time: 2.2, // hard for so long...
    least: 0.8, // ...and never less than this after breaking something, or while he glides over shell
    glide: 1.4, // faster than this he is gliding
    warm: 1.1, // after it the white has no hold on him for so long
    push: 4.8, // setting while he runs, he goes at least this fast
    shove: 11, // from standing, up to that speed
    lean: 2.6, // beyond it
    rubs: [0.4, 1.3], // how much speed shell and other ground take off him, a second
    downhill: 19,
    fastest: 13.5,
    breaks: 2.6, // coming against brittle things this fast breaks them
    mends: 6,
    jump: 1.85, // bursting out with jump: so many times his jump, off the ground...
    jumpAir: 1.15, // ...and in the air
    stomp: 0.55, // down, while he is hard: a hop this high, and a slam
    hop: 0.5, // by itself: a hop this high
  },
  wireAt: 0.55, // the wire sweeps this high above its place

  // ---- springy things
  bounce: 4, // how high
  bounceBig: 5.2, // with jump held, or out of a slam
  spongeTop: 0.35,
  spongeHalf: 0.6,
  springy: { short: 0.12, long: 0.21, late: 0.13 }, // Rules.springsHold: how long one holds him, without and with jump; how late jump may still come

  // ---- being carried
  haul: 0.6, // an edge up to this far above his feet he hauls himself over...
  haulLate: 0.2, // ...if he steered there no longer ago than this
  haulTime: 0.22, // up
  haulOver: 0.12, // across
  haulOff: 2.4, // and off, at this speed
  pourAfter: 0.5, // lying still this long on the rim...
  pourRing: 0.75, // ...or on a ring that goes all the way round, he pours over the edge
  pour: [0.22, 0.24] as const, // out over the lip, then down
  stringUp: 5, // the string of tags: only to a tag this much higher
  string: [0.16, 1.15] as const, // when it starts and ends
  stringOut: 2.3, // how far from the wall

  // ---- holes, and presses that wait
  doorR: 1.1, // how near a hole he must be
  doorWish: 0.25, // `up` counts this long after it was let go
  freed: 0.3, // a jump pressed this shortly before a scene lets him go still happens
  jumpKept: 0.6, // one pressed while he cannot answer (knocked, in a hole) waits this long, or as long as it is held

  // ---- staying out of the clay in the picture
  sunk: 0.72, // how much of him is under water: only the eyes stay dry
  shelfThick: 0.62,
  leanAhead: 0.3, // so long before a shelf he starts to lean out
  bodyR: 0.42, // how round he is
};
/** Gravity while rising, for a jump of height h that peaks at about T.apex. */
export const gravityFor = (h: number) => (2 * h) / (T.apex * T.apex);
/** The speed to leave the ground with, to rise exactly this high with jump held (the light moment at the top included). */
export const launch = (g: number, h: number) =>
  Math.sqrt(Math.max(1, 2 * g * h - T.topSpeed * T.topSpeed * (1 / T.gravityTop - 1)));
/** How fast a pinch leaves his hand: aim -1, 0 or 1, wound up 0..1. */
export const throwSpeed = (aim: number, wind: number): [number, number] => {
  const a = aim < 0 ? T.throwDown : T.throwFwd,
    b = aim < 0 ? T.farDown : aim > 0 ? T.farUp : T.farFwd;
  return [mix(a[0], b[0], wind), mix(a[1], b[1], wind)];
};
