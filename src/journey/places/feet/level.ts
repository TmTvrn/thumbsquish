/** Under the big ones' feet, as the rules see it (built in grey: src/journey/places/grey.ts). They march; they do not even know he is there. He gets across between two steps, or goes along on a sole for a bit. */
import { clamp } from '../../../core/math';
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { check, land, wall, type Stretch } from '../../level/stretch';
export const shell: Shell = land('feet', {
  floor: -5,
  ledges: [
    {
      id: 'flat',
      path: [
        [-10, 0.03],
        [0, 0],
        [4.4, 0],
        [5.6, 0.12],
        [6.8, 0],
        [11.4, 0],
        [16, 0.02],
        [20, 0.05],
      ],
      depth: 2,
      clay: 'firm',
    },
  ],
  blocks: [wall('left', -13, -9.6, -4, 14), wall('right', 18.4, 22, -4, 14)],
});
export const things: ThingDef[] = [check('feet', -4)];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 17, y: 0.03 };
/** Where each one comes down, how wide it is, and when in the march. */
export const FEET = [
    { u: 2.2, half: 1.5, at: 0 },
    { u: 9.2, half: 1.5, at: 2.1 },
    { u: 13.6, half: 1.35, at: 0.2 },
  ],
  MARCH = 4.2,
  HIGH = 5.6;
/** How far through its step: 0..1.5 up there, casting its shadow; then down, very fast; there; and up. */
export const step = (w: World, i: number) => (w.t + FEET[i].at) % MARCH;
export const soleY = (w: World, i: number) => {
  const p = step(w, i);
  return p < 1.5
    ? HIGH - 0.5 * clamp((p - 0.9) / 0.6, 0, 1)
    : p < 1.66
      ? (HIGH - 0.5) * (1 - ((p - 1.5) / 0.16) ** 2)
      : p < 2.5
        ? 0
        : p < 3.7
          ? HIGH * (0.5 - 0.5 * Math.cos((Math.PI * (p - 2.5)) / 1.2))
          : HIGH;
};
export function rules(w: World, dt: number) {
  const h = w.hero;
  for (let i = 0; i < FEET.length; i++) {
    const F = FEET[i],
      y = soleY(w, i),
      p = step(w, i),
      falls = p >= 1.5 && p < 1.7;
    if (p >= 1.66 && p - dt < 1.66) {
      w.flags.thump = (w.flags.thump ?? 0) + 1;
      w.events.push({ type: 'thump', shell: 'feet', u: F.u, y: 0, id: 'giant', power: 1 });
    }
    if (w.flags.sole === i + 1) {
      h.u = clamp(h.u, F.u - F.half, F.u + F.half);
      h.y = Math.max(0, y - 0.24);
      h.vx = h.vy = 0;
      if (y > 2.5) {
        w.flags.sole = 0;
        h.mode = 'air';
        h.modeT = 0;
        h.act = null;
        h.vx = -5;
        h.vy = 1.5;
        h.on = null;
        w.events.push({ type: 'peel', shell: h.shell, u: h.u, y: h.y, power: 1 });
      }
    } else if (
      falls &&
      h.shell === 'feet' &&
      !w.flags.sole &&
      Math.abs(h.u - F.u) < F.half &&
      y < h.y + 0.8 &&
      h.mode !== 'door' &&
      h.mode !== 'lost'
    ) {
      w.flags.sole = i + 1;
      h.mode = 'held';
      h.modeT = 0;
      h.act = 'pressed';
      h.wind = 0;
      h.aim = null;
      w.events.push({ type: 'splat', shell: 'feet', u: h.u, y: 0, power: 1 });
    }
  }
}
export const level: Stretch = {
  id: 'feet',
  shell,
  things,
  start: { u: -5, y: 0.1 },
  from,
  out,
  rules,
};
