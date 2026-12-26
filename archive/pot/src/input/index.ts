/**
 * Keys, pads and thumbs, all at once; whichever was used last is `lastInput()`, so hints can match.
 *   const input = createInput(window);  step(world, input.read());  input.feel(events) lets a pad or a phone rumble along.
 */
import { noInput, type Input } from '../core/input';
import { settings } from '../core/settings';
import { clamp } from '../core/math';
import type { Spot } from '../core/level';
import type { Ev } from '../core/world';
import { createKeys } from './keys';
import { createPad } from './pad';
import { createTouch } from './touch';

export type Device = 'keys' | 'pad' | 'touch';
let device: Device = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
/** What he was last played with. Before anything is touched: a good guess. */
export const lastInput = (): Device => device;

/** What shakes, and how: strong, weak, milliseconds. */
const RUMBLE: Record<string, [number, number, number]> = {
  splat: [0.9, 0.5, 260],
  hurt: [0.8, 0.8, 220],
  spring: [0.2, 0.6, 90],
  bounce: [0.3, 0.6, 110],
  throw: [0, 0.35, 50],
  absorb: [0, 0.45, 60],
  crumble: [0.5, 0.7, 180],
  set: [0.5, 0.2, 120],
  burst: [0.6, 0.9, 160],
  shatter: [0.8, 0.8, 200],
  strike: [0.4, 0.4, 70],
  print: [0.3, 0.6, 240],
  friend: [0.2, 0.5, 320],
  pull: [0.35, 0.3, 140],
  squash: [0, 0.25, 45],
  bump: [0.35, 0.1, 70],
  toss: [0.4, 0.5, 120],
  stick: [0, 0.2, 35],
  home: [0.3, 0.45, 320],
};

export function createInput(target: Window) {
  const use = (d: Device) => () => {
    device = d;
    if (d !== 'touch') touch?.show(false);
  };
  const keys = createKeys(target, use('keys')),
    pad = createPad(use('pad')),
    touch: ReturnType<typeof createTouch> = createTouch(target, use('touch'));
  const shake = (a: number, b: number, ms: number) => {
    if (!settings.rumble) return;
    if (device === 'pad') pad.rumble(a, b, ms);
    else if (device === 'touch' && a >= 0.3)
      try {
        target.navigator.vibrate?.(Math.min(40, ms / 5));
      } catch {
        /* not here */
      }
  };
  return {
    read(): Input {
      const i = noInput(),
        p = pad.read(),
        s = touch?.stick(),
        x = keys.x();
      i.x = x || p.x || s?.x || 0;
      const up = keys.has('u') || p.y > 0 || !!s?.up,
        down = keys.has('d') || p.squash || !!s?.down;
      i.y = up ? 1 : down ? -1 : 0;
      i.squash = down;
      i.jump = keys.has('jump') || p.jump || !!touch?.jump();
      i.throw = keys.has('throw') || p.throw || !!touch?.throw();
      i.call = keys.has('call') || p.call || !!touch?.call();
      keys.seen();
      touch?.seen();
      return i;
    },
    /** The pause key or button went down since this was last asked. */
    menu(): boolean {
      const k = keys.menu(),
        p = pad.menu();
      return k || p;
    },
    /** B on a pad is down: back, in a menu. */
    back: () => pad.back,
    /** What just happened, as a shake in the hand. him: where he is, for what shakes the ground (without it, that is not felt). */
    feel(events: Ev[], him?: Spot) {
      for (const e of events) {
        if (e.type === 'thump') {
          if (e.id !== 'giant' || e.shell !== him?.shell) continue;
          const near = clamp(1 - Math.abs(e.u - him.u) / 12, 0, 1);
          if (near > 0) shake(0.8 * near, 0.5 * near, 150);
        } else if (e.type === 'slam' && e.power) shake(0.7 * e.power, 0.4, 130);
        else if (e.type === 'land' && (e.power ?? 0) > 0.6) shake(0.4, 0.2, 80);
        else if (RUMBLE[e.type]) shake(...RUMBLE[e.type]);
      }
    },
    get last() {
      return device;
    },
  };
}
