/**
 * How the journey sounds. The noises are the old game's (src/audio); the music is "The long view" out in the open and the slow piece from inside the pot inside the rock.
 * The tune never stops while he is inside: he hears it come back where it has got to.
 */
import { bulkOf } from '../rules/tuning';
import { clamp, damp } from '../core/math';
import type { Frame } from '../core/frame';
import type { World } from '../core/world';
import { EVENTS } from '../audio/events';
import { Band, type Say } from '../audio/band';
import { Kiln } from '../audio/kiln';
import air from './music/air.mp3?url';

/** 38 bars of four at 92 a minute: after so long the next round begins, over the end of the last. */
const ROUND = (38 * 4 * 60) / 92;
export function createSound() {
  const kiln = new Kiln();
  let ctx: AudioContext | null = null,
    band: Band | null = null,
    tune: AudioBuffer | null = null,
    out: GainNode,
    far: BiquadFilterNode,
    next = 0,
    stride = 0,
    seen = '',
    roll = 0,
    home = false;
  const file: Promise<ArrayBuffer | null> = air.startsWith('data:')
    ? Promise.resolve().then(
        () => Uint8Array.from(atob(air.slice(air.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer as ArrayBuffer,
      ) /* built into the page, where fetch may be forbidden */
    : fetch(air)
        .then((r) => r.arrayBuffer())
        .catch(() => null);
  return {
    /** The game stands still (pause screen): the sound goes quiet, and comes back. */
    pause(_on: boolean) {},
    unlock() {
      if (ctx) {
        if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
        return;
      }
      ctx = new AudioContext({ latencyHint: 'interactive' });
      band = new Band(ctx, kiln);
      band.scene = 'hush';
      band.bloom(1, 0.01);
      out = ctx.createGain();
      out.gain.value = 0;
      far = ctx.createBiquadFilter();
      far.type = 'lowpass';
      far.frequency.value = 14000;
      far.connect(out).connect(band.out);
      void file
        .then((f) => f && ctx!.decodeAudioData(f))
        .then((b) => {
          tune = b ?? null;
        });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void ctx!.suspend();
        else void ctx!.resume();
      });
    },
    update(w: World, f: Frame) {
      kiln.fire(band ? 6 : 4);
      const b = band;
      if (!b || !ctx) return;
      const h = w.hero,
        t = ctx.currentTime,
        rate = 1.32 - 0.075 * Math.min(5, h.size) - 0.035 * Math.max(0, h.size - 5);
      if (tune && t > next - 0.5) {
        const s = ctx.createBufferSource(),
          at = Math.max(t + 0.05, next);
        s.buffer = tune;
        s.connect(far);
        s.start(at);
        next = at + ROUND;
      }
      if (h.shell !== seen) {
        seen = h.shell;
        const cave = seen === 'cave';
        b.scene = cave ? 'deep' : 'hush';
        b.place(cave, 0.8);
        out.gain.setTargetAtTime(cave ? 0 : seen === 'shore' ? 0.5 : 0.62, t, cave ? 0.5 : 1.4);
        far.frequency.setTargetAtTime(seen === 'shore' ? 5200 : 14000, t, 0.8);
      }
      for (const e of f.events) {
        const o: Say = {
          pan: clamp((e.u - h.u) / 8, -0.8, 0.8),
          gain: 1 / (1 + (Math.hypot(e.u - h.u, e.y - h.y) / 7) ** 2),
          rate,
        };
        if (e.type === 'home') {
          b.play('stick', { gain: 0.9, rate: 0.7 });
          b.play('low', { gain: 0.7, k: 0 });
          [67, 74, 79].forEach((n, i) => {
            b.note('chime', n + 12, t + 0.9 + i * 0.55, 0.4);
            b.note('rim', n, t + 0.9 + i * 0.55, 0.2, 4);
          });
          b.play('yay', { gain: 0.5, at: t + 2.4 });
          home = true;
        } // one for each stalk
        else if (e.id === 'giant') {
          b.play('slam', { ...o, gain: 0.55 * (e.power ?? 1), rate: 0.5 });
          b.play('land', { ...o, gain: 0.7 * (e.power ?? 1), rate: 0.45 });
        } else if (e.type === 'slosh') {
          const p = e.power ?? 0.5;
          b.play('squash', { ...o, gain: 0.5 * p, rate: 0.5 });
          b.play('low', { ...o, gain: 0.26 * p, rate: 0.8 });
          b.play('rattle', { ...o, gain: 0.16 * p, rate: 0.55 });
        } // a heavy skin full of clay going over itself
        else if (e.type === 'empty')
          b.play('oof', { ...o, gain: 0.6, at: e.id === 'call' ? undefined : t + 0.22 }); // no whistle, no clay: the air goes out of him
        else if (e.type === 'wind') b.play('effort', { ...o, gain: 0.3, rate: rate * 1.1 });
        else if (e.type === 'wound') {
          b.play('pop', { ...o, gain: 0.35, k: 1 });
          b.play('squash', { ...o, gain: 0.3, rate: 1.5 });
        } else if (e.type === 'merge') {
          b.play('stick', { ...o, gain: 0.45 + 0.4 * (e.power ?? 0.5), rate: 0.75 });
          b.play('squash', { ...o, gain: 0.4, rate: 0.8 });
        } else if (e.type === 'dip') b.play('squash', { ...o, gain: 0.5 + 0.3 * (e.power ?? 0.5), rate: 0.6 });
        else if (e.type === 'bounce') {
          const p = e.power ?? 0.5;
          b.play('boing', { ...o, gain: 0.4 + 0.55 * p, rate: p > 0.8 ? 0.8 : 1.15 });
          if (p > 0.8) {
            b.play('fling', { ...o, gain: 0.5, rate: 1.1 });
            b.play('wow', { ...o, gain: 0.3, at: t + 0.1 });
          }
        } else if (e.type === 'land' && bulkOf(h.size) > 0.3 && e.id !== 'giant' && Math.abs(e.u - h.u) < 0.1) {
          b.play('squash', { ...o, gain: 0.35 + 0.4 * (e.power ?? 0), rate: 0.55 });
          b.play('low', { ...o, gain: 0.35 * (e.power ?? 0.5), rate: 0.9 });
        } else EVENTS[e.type]?.(e, b, o, w);
      }
      {
        const k = bulkOf(h.size),
          on = h.on && h.mode === 'ground' && !home;
        roll = damp(roll, on ? k * clamp(Math.abs(h.vx) / 3, 0, 1) : 0, 9, f.dt);
        b.hum('rub', 0.16 * roll, 0.42 + 0.25 * roll);
      } // a heavy skin full of clay going over itself
      b.hum('slip', seen === 'shore' ? 0.09 : 0, 0.55, b.amb); // the sea
      if (h.on && h.mode === 'ground' && Math.abs(h.vx) > 1) {
        stride += Math.abs(h.vx) * f.dt;
        if (stride > 1.15) {
          stride = 0;
          b.play('pat', { gain: 0.42, rate: rate * (seen === 'canyon' ? 1 : 0.85) });
          if (seen !== 'canyon') b.play('squash', { gain: 0.12, rate: 1.5 });
        }
      } else if (h.mode === 'flat' && Math.abs(h.vx) > 0.4) {
        stride += Math.abs(h.vx) * f.dt;
        if (stride > 0.55) {
          stride = 0;
          b.play('squash', { gain: 0.2, rate: rate * 1.2 });
        }
      }
      b.update(f.dt > 0.12 ? 0.9 : 0.45);
    },
  };
}
