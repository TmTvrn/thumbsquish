/** src/hero/actor/springs.ts: what carries him from one drawing to the next. A pose is a flat list of numbers (show.js's CH names them); each is on a spring of its own kind. */
import { CH } from '../show.js';
import { TAU, mix } from './words';

/** [these numbers, follow this fast (Hz; 0: at once), settle this much (1: no bounce), late: never put straight into a key drawing]. The first that fits counts. */
const RULES: [names: RegExp, hz: number, damping: number, isLate?: true][] = [
  [/^sy$/, 4.4, 0.3],
  [/^(belly|chest)$/, 3.8, 0.3],
  [/^(side|lean)$/, 4.6, 0.45],
  [/^twist$/, 4.2, 0.4],
  [/^yaw$/, 4.4, 0.62],
  [/^(y|taper|bow|str)$/, 7, 0.6],
  [/^roll$/, 5, 0.5],
  [/^(strA|pivot|lump|lumpAt|eyeK|x|z|slope)$/, 0, 1],
  [/^stalk\.0\.f[xz]/, 3.5, 0.26, true],
  [/^stalk\.1\.f[xz]/, 2.7, 0.24, true],
  [/^stalk\.2\.f[xz]/, 3.1, 0.26, true],
  [/^stalk\.\d\.len/, 4.8, 0.3, true],
  [/^stalk/, 0, 1],
  [/^eye\.\d\.(yaw|pitch)/, 10, 0.7],
  [/^eye\.\d\.pupil/, 8, 0.6],
  [/^eye\.\d\.ball/, 6.5, 0.3],
  [/^eye\.\d\.s$/, 6, 0.3],
  [/^eye\.\d\.size/, 7, 0.35],
  [/^eye\.\d\.(up|lo)/, 14, 0.8],
  [/^eye/, 6, 0.6],
  [/^arm\.\d\.(p|w)\b/, 6.5, 0.5],
  [/^arm\.\d\.(q|wq)/, 8, 0.75],
  [/^arm\.\d\.pin/, 0, 1],
  [/^arm/, 6, 0.75],
  [/^(fingers|spread)/, 6, 0.42, true],
  [/^(curl|stiff|tailLen)$/, 2.8, 0.38, true],
  [/^(wag|tailUp|tailWave)$/, 2.6, 0.27, true],
  [/^mouth/, 9, 0.6],
  [/^tongue/, 5, 0.4, true],
  [/./, 8, 0.7],
];
export const COUNT = CH.length;
/** Where each number is in the list, by name. */
export const AT: Record<string, number> = Object.fromEntries(CH.map((name: string, i: number) => [name, i]));
const each = (n: number, name: (i: number) => string) => Array.from({ length: n }, (_, i) => AT[name(i)]);
export const STALK_LEN = each(3, (i) => `stalk.${i}.len`);
const STALK_SIDE = each(3, (i) => `stalk.${i}.fz`),
  /** Where a hand holds on, how it is turned there, and whether it does. */
  HOLD = each(2, (k) => `arm.${k}.w.0`),
  HOLD_TURN = each(2, (k) => `arm.${k}.wq.0`),
  PIN = each(2, (k) => `arm.${k}.pin`),
  /** Where each quaternion begins. */
  TURNS = CH.flatMap((name: string, i: number) => (/\.w?q\.0$/.test(name) ? [i] : [])),
  /** What a body turning to china cannot do any more. */
  STIFF = ['sy', 'y', 'side', 'str', 'roll', 'belly', 'twist'].map((name) => AT[name]);

const RULE = Uint8Array.from(CH, (name: string) => RULES.findIndex(([names]) => names.test(name)));

export type Springs = ReturnType<typeof createSprings>;
export function createSprings(rest: Float64Array) {
  const goal = new Float64Array(COUNT),
    place = rest.slice(),
    speed = new Float64Array(COUNT),
    // each spring is solved exactly for the length of one drawing: [place, place from speed, speed from place, speed], one row for every rule
    step = new Float64Array(RULES.length * 4);

  function solve(dt: number, quick: number) {
    RULES.forEach(([, hz, damping], k) => {
      const w = hz * TAU * quick,
        z = Math.min(damping, 0.999),
        o = k * 4;
      if (!w) return;
      const wd = w * Math.sqrt(1 - z * z),
        e = Math.exp(-z * w * dt),
        c = Math.cos(wd * dt),
        s = Math.sin(wd * dt),
        q = (z * w) / wd;
      step[o] = e * (c + q * s);
      step[o + 1] = (e * s) / wd;
      step[o + 2] = (-e * s * w * w) / wd;
      step[o + 3] = e * (c - q * s);
    });
  }

  return {
    goal,
    place,
    /** Half turned to china he hardly bends, whatever he wants. */
    stiffen(share: number) {
      for (const i of STIFF) goal[i] = mix(goal[i], rest[i] * (i === AT.sy ? 1.04 : 1), share);
    },
    /** Every quaternion the short way round. */
    turnShortWay() {
      for (const i of TURNS) {
        let same = 0;
        for (let j = 0; j < 4; j++) same += place[i + j] * goal[i + j];
        if (same < 0) for (let j = 0; j < 4; j++) goal[i + j] *= -1;
      }
    },
    /** A hand that takes hold of something sets off from where it is. */
    takeHold(hands: { p: number[] }[]) {
      for (let k = 0; k < 2; k++) {
        if (!goal[PIN[k]] || place[PIN[k]]) continue;
        for (let j = 0; j < 3; j++) {
          place[HOLD[k] + j] = mix(hands[k].p[j], goal[HOLD[k] + j], 0.5);
          speed[HOLD[k] + j] = 0;
        }
        for (let j = 0; j < 4; j++) place[HOLD_TURN[k] + j] = goal[HOLD_TURN[k] + j];
      }
    },
    /** What the body does shakes what stands on it: changes of his speed, in his own units. */
    shakeSoftParts(dvx: number, dvy: number) {
      for (let i = 0; i < 3; i++) {
        speed[STALK_SIDE[i]] -= dvx * 0.075 * (1 + 0.12 * i);
        speed[STALK_LEN[i]] -= dvy * 0.045;
      }
      speed[AT.wag] += dvx * 0.03;
      speed[AT.tailUp] -= dvy * 0.05;
      speed[AT.curl] += dvy * 0.012;
    },
    /** On to the next drawing. `snap`: straight into it, but for the soft parts; `isNew`: those too. */
    move(dt: number, quick: number, snap: boolean, isNew: boolean) {
      solve(dt, quick);
      for (let i = 0; i < COUNT; i++) {
        const [, hz, , isLate] = RULES[RULE[i]];
        if (!hz || isNew || (snap && !isLate)) {
          place[i] = goal[i];
          speed[i] = 0;
          continue;
        }
        const o = RULE[i] * 4,
          off = place[i] - goal[i],
          v = speed[i];
        place[i] = goal[i] + step[o] * off + step[o + 1] * v;
        speed[i] = step[o + 2] * off + step[o + 3] * v;
      }
    },
  };
}
