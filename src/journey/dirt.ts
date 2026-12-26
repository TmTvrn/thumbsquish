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
  steps: ['#94502a', 0.7],
  peep: ['#94502a', 0.7],
  dawn: ['#94502a', 0.5],
  rope: ['#a05a2c', 0.7],
  feet: ['#a4653c', 1],
  chase: ['#8f4a30', 1],
  cave: ['#6d241c', 0.1],
  climb: ['#5e4740', 0.35],
  crown: ['#5b4a48', 0.35],
  shore: ['#453e3c', 0],
  // the wax: wood dust, and honey that clings
  roots: ['#8a6a50', 0.6],
  drips: ['#b06a24', 0.5],
  gongs: ['#7d5a48', 0.6],
  gnaw: ['#6a4438', 1],
  comb: ['#b8742a', 0.6],
  // the felt: fluff
  tufts: ['#e6d6be', 0.5],
  gusts: ['#dcc8b4', 0.35],
  threads: ['#cf8f88', 0.45],
  burrs: ['#bfa796', 0.6],
  nest: ['#e2cfb4', 0.4],
  // the salt
  flats: ['#ecd9cc', 0.8],
  shells: ['#dfc4b6', 0.4],
  crusts: ['#8a3f30', 0.8],
  hush: ['#e8d8d0', 0.8],
  polish: ['#efe2da', 0.5],
};
export const groundOf = (shell: string): [string, number] => GROUND[shell] ?? ['#8a3f22', 0.5];
/** So much of it sticks to him for every unit he goes; pressed flat, more. He never disappears under it. */
const PER_UNIT = 0.009,
  FLAT = 2.2,
  MOST = 0.85,
  /** by the sea: what is left in the folds, and how fast the rest goes */ WASHED = 0.12,
  WASH = 0.22,
  /** scratches: grow when dragged fast or hit; kneaded out when pressed flat or whole */
  SCRATCH_DRAG = 0.012,
  SCRATCH_HIT = 0.18,
  SCRATCH_SLAM = 0.1,
  KNEAD_FLAT = 0.45,
  KNEAD_WHOLE = 0.06,
  RUB_BASE = 0.42;

export function createDirt(w: World) {
  const now = U.dirtC.value as Color,
    next = new Color();
  // set down in the middle of the way, he looks as if he had come all of it
  const depth = ORDER.indexOf(w.hero.shell as (typeof ORDER)[number]);
  let much = clamp(depth * 0.13, 0, MOST),
    scratches = clamp(depth * 0.11, 0, 0.75),
    rubbed = clamp(RUB_BASE + depth * 0.08, RUB_BASE, 1);
  now.set(groundOf(w.hero.shell)[0]);
  return {
    update(w: World, f: Frame) {
      const h = w.hero,
        [colour, dry] = groundOf(h.shell),
        isDown = h.mode === 'ground' || h.mode === 'flat',
        speed = Math.abs(h.vx);
      let more = isDown ? speed * f.dt * PER_UNIT * (h.mode === 'flat' ? FLAT : 1) : 0;
      let scMore = isDown && speed > 2.2 ? (speed - 2.2) * f.dt * SCRATCH_DRAG * (0.4 + dry * 0.6) : 0;
      for (const e of f.events) {
        if (e.type === 'slam' || e.type === 'hurt') more += 0.05;
        if (e.type === 'hurt' || e.type === 'splat') scMore += SCRATCH_HIT;
        else if (e.type === 'slam' || e.type === 'bump') scMore += SCRATCH_SLAM;
      }
      if (h.shell === 'shore') much = damp(much, Math.min(much, WASHED), isDown ? WASH : 0, f.dt);
      else if (more) {
        // each new land lies over the last
        now.lerp(next.set(colour), clamp((3 * more) / (much + 0.1), 0, 1));
        much = Math.min(MOST, much + more);
      }
      scratches = clamp(scratches + scMore, 0, 1);
      if (h.mode === 'flat') scratches = damp(scratches, 0, KNEAD_FLAT, f.dt);
      else if (h.size >= h.max && isDown && speed < 1.5) scratches = damp(scratches, 0, KNEAD_WHOLE, f.dt);
      rubbed = clamp(rubbed + (isDown ? speed * f.dt * 0.008 : 0), RUB_BASE, 1);
      U.dirt.value = much;
      U.dust.value = damp(U.dust.value, dry * clamp(much * 1.6, 0, 1), 0.8, f.dt);
      U.scratch.value = scratches;
      U.rub.value = rubbed;
    },
  };
}
