import { describe, expect, it, vi } from 'vitest';
import { createInput } from '../src/input';
import { noInput } from '../src/core/input';
import { settings } from '../src/core/settings';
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
describe('the marks', () => {
  it('no point inside a drawn mark means another; all on screen, within reach, clear of the safe areas', () => {
    for (const [w, h] of [
      [360, 640],
      [390, 844],
      [430, 932],
      [640, 360],
      [667, 375],
      [844, 390],
      [932, 430],
    ])
      for (const pad of [{ l: 0, r: 0, b: 0 }, w < h ? { l: 0, r: 0, b: 34 } : { l: 47, r: 47, b: 21 }]) {
        const l = layout(w, h, pad),
          marks = (['jump', 'throw', 'call'] as const).map((role) => [role, l[role]] as const);
        for (const [role, b] of marks) {
          expect(b.x + b.r).toBeLessThanOrEqual(w - pad.r);
          expect(b.y + b.r).toBeLessThanOrEqual(h - pad.b);
          expect(b.y - b.r).toBeGreaterThan(0);
          expect(Math.hypot(w - pad.r - b.x, h - pad.b - b.y)).toBeLessThan(250);
          expect(b.x - b.r).toBeGreaterThan(w * 0.44); // the left part is the stick's
          for (const [other, o] of marks)
            if (other !== role) expect(Math.hypot(o.x - b.x, o.y - b.y)).toBeGreaterThan(o.r + b.r);
          for (let x = -b.r; x <= b.r; x += 2)
            for (let y = -b.r; y <= b.r; y += 2)
              if (Math.hypot(x, y) <= b.r) expect(roleAt(b.x + x, b.y + y, w, l)).toBe(role);
        }
      }
  });
});
describe('pause and rumble', () => {
  const page = () => {
    const on: Record<string, ((e: unknown) => void)[]> = {},
      buzz: number[] = [],
      t = {
        addEventListener: (n: string, f: (e: unknown) => void) => (on[n] ??= []).push(f),
        navigator: { vibrate: (ms: number) => buzz.push(ms) },
      } as unknown as Window,
      key = (code: string, more: object = {}) => {
        const e = { code, key: '', target: null, preventDefault() {}, ...more };
        for (const f of on.keydown) f(e);
        for (const f of on.keyup) f(e);
      };
    return { t, key, buzz };
  };
  it('Esc and P are told once, even tapped between two reads, and are nothing to the game', () => {
    const { t, key } = page(),
      input = createInput(t);
    expect(input.menu()).toBe(false);
    for (const code of ['Escape', 'KeyP']) {
      key(code);
      expect(input.read()).toEqual(noInput());
      expect(input.menu()).toBe(true);
      expect(input.menu()).toBe(false);
    }
    key('KeyP', { metaKey: true });
    key('Escape', { repeat: true });
    expect(input.menu()).toBe(false);
  });
  it('pad Start is told once per press', () => {
    let held = true;
    const gp = () => ({
      connected: true,
      index: 0,
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held && i === 9, value: +(held && i === 9) })),
    });
    vi.stubGlobal('navigator', { getGamepads: () => [gp()] });
    const input = createInput(page().t);
    expect(input.read()).toEqual(noInput());
    held = false;
    input.read();
    expect(input.menu()).toBe(true);
    expect(input.menu()).toBe(false);
    held = true;
    expect(input.menu()).toBe(true);
    expect(input.menu()).toBe(false);
    vi.unstubAllGlobals();
  });
  it('a foot is felt only where he is, less from far; home is felt; nothing when switched off', () => {
    const felt: number[] = [];
    vi.stubGlobal('navigator', {
      getGamepads: () => [
        {
          connected: true,
          index: 0,
          axes: [1, 0],
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
          vibrationActuator: {
            playEffect: async (_: string, p: { strongMagnitude: number }) => felt.push(p.strongMagnitude),
          },
        },
      ],
    });
    const input = createInput(page().t),
      thump = (u: number) => ({ type: 'thump', id: 'giant', shell: 'feet', u, y: 0 }) as const,
      him = { shell: 'feet', u: 2, y: 0 };
    input.read();
    input.feel([thump(2)], { ...him, shell: 'canyon' });
    input.feel([thump(2)]);
    input.feel([thump(30)], him);
    expect(felt).toEqual([]);
    input.feel([thump(2), thump(8), { type: 'home', ...him }], him);
    expect(felt.length).toBe(3);
    expect(felt[1]).toBeLessThan(felt[0]);
    settings.rumble = false;
    input.feel([thump(2), { type: 'splat', ...him }], him);
    expect(felt.length).toBe(3);
    settings.rumble = true;
    vi.unstubAllGlobals();
  });
});
