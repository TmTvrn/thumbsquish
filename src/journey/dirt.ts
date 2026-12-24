/**
 * He gets dirty. Whoever rolls over himself through a whole land has that land on him at the end: rubbed into his folds, wiped over his spots, dust on top.
 * It is the ground of the place he is in, so one can see where he has been. By the sea it washes off again.
 * Only the picture knows of it, no rule does. How it looks: `soil` and `dusty` in hero/body/clay.js.
 */
import { Color } from 'three/webgpu';
import { clamp, damp } from '../core/math';
import type { Frame } from '../core/frame';
import type { World } from '../core/world';
import { U } from '../hero/body/clay.js';
import { ORDER } from './level';

/** What the ground is made of, and how dry it is. */
const GROUND: Record<string, [string, number]> = {
  canyon: ['#8a3f22', 0.6],
  rope: ['#a05a2c', 0.7],
  feet: ['#a4653c', 1],
  chase: ['#8f4a30', 1],
  cave: ['#6d241c', 0.1],
  climb: ['#5e4740', 0.35],
  crown: ['#5b4a48', 0.35],
  shore: ['#453e3c', 0],
};
/** So much of it sticks to him for every unit he goes; pressed flat, more. He never disappears under it. */
const PER_UNIT = 0.009,
  FLAT = 2.2,
  MOST = 0.85,
  /** by the sea: what is left in the folds, and how fast the rest goes */ WASHED = 0.12,
  WASH = 0.22;

export function createDirt(w: World) {
  const now = U.dirtC.value as Color,
    next = new Color();
  // set down in the middle of the way, he looks as if he had come all of it
  let much = clamp(ORDER.indexOf(w.hero.shell as (typeof ORDER)[number]) * 0.13, 0, MOST);
  now.set(GROUND[w.hero.shell]?.[0] ?? '#8a3f22');
  return {
    update(w: World, f: Frame) {
      const h = w.hero,
        [colour, dry] = GROUND[h.shell] ?? ['#8a3f22', 0.5],
        isDown = h.mode === 'ground' || h.mode === 'flat';
      let more = isDown ? Math.abs(h.vx) * f.dt * PER_UNIT * (h.mode === 'flat' ? FLAT : 1) : 0;
      for (const e of f.events) if (e.type === 'slam' || e.type === 'hurt') more += 0.05;
      if (h.shell === 'shore') much = damp(much, Math.min(much, WASHED), isDown ? WASH : 0, f.dt);
      else if (more) {
        // each new land lies over the last
        now.lerp(next.set(colour), clamp((3 * more) / (much + 0.1), 0, 1));
        much = Math.min(MOST, much + more);
      }
      U.dirt.value = much;
      U.dust.value = damp(U.dust.value, dry * clamp(much * 1.6, 0, 1), 0.8, f.dt);
    },
  };
}
