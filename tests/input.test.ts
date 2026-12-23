import { describe, expect, it } from 'vitest';
import { layout, roleAt, stick } from '../src/input/touch';
import { readPad } from '../src/input/pad';
import { createKeys, KEYS } from '../src/input/keys';

const still = { x: 0, up: false, down: false };
describe('thumbs', () => {
  it('sideways runs, down presses, down and sideways does both, up aims', () => {
    expect(stick(0.1, 0.1, still)).toEqual(still);
    expect(stick(1, 0, still)).toEqual({ x: 1, up: false, down: false });
    expect(stick(0, 1, still)).toEqual({ x: 0, up: false, down: true });
    expect(stick(0.7, 0.7, still)).toEqual({ x: 1, up: false, down: true });
    expect(stick(-0.7, 0.7, still)).toEqual({ x: -1, up: false, down: true });
    expect(stick(0, -0.9, still)).toEqual({ x: 0, up: true, down: false });
    const running = stick(0.95, 0.25, still);
    expect(running.down).toBe(false);
    expect(running.x).toBe(1); // a sloppy thumb still just runs
  });
  it('fits a phone both ways up: nothing off the screen, nothing overlapping, jump is most of the right side', () => {
    for (const [w, h] of [
      [667, 375],
      [844, 390],
      [390, 844],
      [360, 640],
      [1180, 820],
    ]) {
      const l = layout(w, h, { l: 0, r: 0, b: 20 });
      for (const b of [l.jump, l.throw]) {
        expect(b.x + b.r).toBeLessThan(w);
        expect(b.y + b.r).toBeLessThan(h);
        expect(b.x - b.r).toBeGreaterThan(w * 0.3);
      }
      expect(Math.hypot(l.jump.x - l.throw.x, l.jump.y - l.throw.y)).toBeGreaterThan(l.jump.r + l.throw.r);
      expect(roleAt(l.jump.x, l.jump.y, w, l)).toBe('jump');
      expect(roleAt(l.throw.x, l.throw.y, w, l)).toBe('throw');
      expect(roleAt(w * 0.8, h * 0.2, w, l)).toBe('jump');
      expect(roleAt(w * 0.2, h * 0.7, w, l)).toBe('stick');
    }
  });
});
describe('pads', () => {
  const pad = (axes: number[], ...on: number[]) =>
    ({
      axes,
      buttons: Array.from({ length: 17 }, (_, i) => ({
        pressed: on.includes(i),
        touched: false,
        value: +on.includes(i),
      })),
    }) as unknown as Gamepad;
  it('stick, d-pad, buttons', () => {
    expect(readPad(pad([0.1, 0.1]), null).any).toBe(false);
    expect(readPad(pad([0.9, 0]), null).x).toBe(1);
    expect(readPad(pad([0.4, 0]), null).x).toBeLessThan(0.6);
    const d = readPad(pad([0.7, 0.7]), null);
    expect([d.x, d.squash]).toEqual([1, true]);
    expect(readPad(pad([0, 0], 14, 0), null)).toMatchObject({ x: -1, jump: true });
    expect(readPad(pad([0, -1], 2), null)).toMatchObject({ y: 1, throw: true });
  });
});
describe('keys', () => {
  it('X jumps, Z calls the pieces back, C throws', () => {
    expect([KEYS.KeyX, KEYS.KeyZ, KEYS.KeyC]).toEqual(['jump', 'call', 'throw']);
  });
  it('a tap shorter than a frame is seen once; the last direction wins', () => {
    const on: Record<string, (e: unknown) => void> = {},
      t = {
        addEventListener: (n: string, f: (e: unknown) => void) => {
          on[n] = f;
        },
      } as unknown as Window,
      k = createKeys(t, () => {}),
      ev = (code: string) => ({ code, key: '', preventDefault() {}, target: null });
    on.keydown(ev('Space'));
    on.keyup(ev('Space'));
    expect(k.has('jump')).toBe(true);
    k.seen();
    expect(k.has('jump')).toBe(false);
    on.keydown(ev('ArrowLeft'));
    on.keydown(ev('KeyD'));
    expect(k.x()).toBe(1);
    on.keyup(ev('KeyD'));
    k.seen();
    expect(k.x()).toBe(-1);
  });
});
