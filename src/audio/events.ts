/** What happens in the rules -> what is heard. Both builds use it; each adds its own (pot/audio.ts, world/sound.ts). */
import { clamp } from '../core/math';
import type { Ev, World } from '../core/world';
import type { Band, Say } from './band';

/** event -> what to play. Loudness and pitch may follow how hard it was. */
type Cook = (e: Ev, b: Band, o: Say, w: World) => void;
const hard = (e: Ev, a = 0.5) => a + (1 - a) * clamp(e.power ?? 0.6, 0, 1);
export const EVENTS: Record<string, Cook> = {
  jump: (_e, b, o) => b.play('hop', o),
  spring: (_e, b, o) => {
    b.play('spring', o);
    if (Math.random() < 0.35) b.play('yay', { ...o, gain: 0.22 });
  },
  toss: (_e, b, o) => b.play('hop', o),
  land: (e, b, o) => b.play((e.power ?? 0) > 0.35 ? 'land' : 'pat', { ...o, gain: hard(e, 0.35) }),
  squash: (_e, b, o) => b.play('squash', { ...o, gain: 0.6 }),
  skid: (_e, b, o) => b.play('squash', { ...o, gain: 0.35, rate: 1.5 }),
  slam: (e, b, o) => {
    if (!e.power) return b.play('fling', { ...o, rate: 0.7, gain: 0.7 });
    b.play('slam', { ...o, gain: hard(e, 0.7) });
    b.dip(0.5, 0.35);
  },
  splat: (e, b, o) => {
    b.play('splat', { ...o, gain: hard(e, 0.7) });
    b.dip(0.25, 0.9);
    b.play('oh', { ...o, gain: 0.3, at: b.ctx.currentTime + 0.5 });
  },
  peel: (_e, b, o) => b.play('peel', { ...o, gain: 0.7 }),
  tear: (_e, b, o) => {
    b.play('tear', o);
    if (Math.random() < 0.3) b.play('ouch', { ...o, gain: 0.18 });
  },
  throw: (_e, b, o) => b.play('fling', o),
  stick: (e, b, o) =>
    b.play('stick', { ...o, gain: hard(e, 0.6), rate: e.clay === 'dry' ? 1.2 : e.clay === 'wet' ? 0.88 : 1 }),
  slide: (_e, b, o) => b.play('squash', { ...o, gain: 0.3, rate: 0.8 }),
  call: (_e, b, o) => b.play('call', { ...o, gain: 0.55, rate: 1 }),
  absorb: (e, b, o) => b.play('gulp', { ...o, gain: 0.7, rate: 1.3 - 0.07 * (e.n ?? 3) }),
  empty: (_e, b, o) => b.play('hmm', { ...o, gain: 0.3 }),
  cling: (_e, b, o) => b.play('stick', { ...o, gain: 0.35, rate: 0.85 }),
  bump: (_e, b, o) => {
    b.play('knock', { ...o, gain: 0.35, rate: 0.7 });
    b.play('squash', { ...o, gain: 0.3 });
  },
  squeeze: (_e, b, o) => b.play('squash', { ...o, gain: 0.5 }),
  hurt: (e, b, o) => {
    if (e.id?.startsWith('wire')) b.play('wire', { ...o, gain: 0.8 });
    b.play('ouch', { ...o, gain: 0.7 });
    b.play('tear', { ...o, gain: 0.6 });
    b.dip(0.4, 0.5);
  },
  lost: (_e, b, o) => b.play('oh', { ...o, gain: 0.4, rate: 0.9 }),
  back: (_e, b, o) => {
    b.play('pop', { ...o, k: 0 });
    b.play('pop', { ...o, k: 1, at: b.ctx.currentTime + 0.12 });
    b.play('pop', { ...o, k: 2, at: b.ctx.currentTime + 0.24 });
  },
  plate: (e, b, o) => {
    b.play(e.power ? 'plate' : 'unplate', { ...o, rate: 1 });
    if (e.id !== 'plate3') return;
    const t = b.ctx.currentTime;
    if (!e.power) b.play('knock', { gain: 0.4, rate: 0.75, at: t + 0.45 });
    else {
      b.play('creak', { gain: 0.3, rate: 0.7, at: t + 0.5 });
      for (let i = 0; i < 8; i++) b.play('tap', { gain: 0.3, rate: 0.6 + 0.05 * i, at: t + 0.5 + i * 0.15, k: i % 3 });
      b.play('knock', { gain: 0.3, rate: 1.2, at: t + 1.75 });
    }
  },
  /* and a long way up, the lid */ shut: (e, b, o) => {
    if (e.id === 'mouth') return;
    for (let i = 0; i < 4; i++)
      b.play('knock', {
        ...o,
        gain: 0.5 - 0.07 * i,
        rate: 0.8 + 0.06 * (i % 2),
        at: b.ctx.currentTime + i * 0.1,
        k: i % 3,
      });
    b.play('hmm', { ...o, gain: 0.3, rate: 0.9, at: b.ctx.currentTime + 0.55 });
  },
  door: (_e, b, o) => b.play('hole', { ...o, rate: 1 }),
  crack: (_e, b, o) => b.play('crack', { ...o, gain: 0.7, rate: 1 }),
  crumble: (_e, b, o) => b.play('crumble', { ...o, rate: 1 }),
  splash: (e, b, o) => b.play('splash', { ...o, gain: hard(e) }),
  bounce: (_e, b, o) => b.play('boing', { ...o, rate: 1 }),
  slump: (_e, b, o) => b.play('slump', { ...o, gain: 0.7, rate: 1 }),
  pullEnd: (_e, b, o) => b.play('squash', { ...o, gain: 0.5 }),
  check: (_e, b, o) => {
    b.play('knock', { ...o, rate: 1, gain: 0.6 });
    const t = b.ctx.currentTime;
    b.note('cup', 74, t + 0.08, 0.3);
    b.note('cup', 79, t + 0.2, 0.34);
  },
  print: (e, b, o, w) => {
    b.play('press', { ...o, rate: 1 });
    const all = w.things.every((t) => t.def.kind !== 'print' || t.on),
      sec = b.memory(w.prints.length - 1, all);
    b.dip(0.06, sec + 1.4);
    for (let i = 0; i < 7; i++) b.play('scratch', { at: b.ctx.currentTime + 0.7 + i * 0.23, gain: 0.5, k: i % 3 });
    b.play('hmm', { gain: 0.32, at: b.ctx.currentTime + 1.5, rate: 1.1 });
  },
  finial: (_e, b, o, w) => {
    const s = w.hero.shell === _e.shell ? 1 : 0.4;
    b.play('knock', { ...o, rate: 1.9, gain: 0.12 * s });
    b.note('ting', 91, b.ctx.currentTime, 0.4 * s * (o.gain ?? 1), 0, o.pan);
  },
  load: (e, b, o) => {
    const k = clamp(e.power ?? 0, 0, 1);
    b.play(k ? 'creak' : 'unplate', { ...o, gain: 0.3 + 0.3 * k, rate: 0.75 + 0.5 * k });
    if (k)
      b.note(
        'cup',
        [62, 66, 69, 74][Math.min(3, Math.round(k * 3))],
        b.ctx.currentTime + 0.05,
        0.26 * (o.gain ?? 1),
        0,
        o.pan,
      );
  },
  haul: (_e, b, o) => {
    b.play('effort', { ...o, gain: 0.32, rate: 1.3 * (o.rate ?? 1) });
    b.play('stick', { ...o, gain: 0.35, rate: 1.1 });
    b.play('squash', { ...o, gain: 0.4, rate: 1.2, at: b.ctx.currentTime + 0.1 });
  },
  pour: (_e, b, o) => {
    b.play('pour', { ...o, rate: 1 });
    b.play('oh', { ...o, gain: 0.35, at: b.ctx.currentTime + 0.5 });
  },
  string: (_e, b) => {
    b.play('zip', { rate: 1 });
    b.play('eep', { gain: 0.3, at: b.ctx.currentTime + 0.22 });
  },
  stringOut: (_e, b, o) => {
    b.play('stick', { ...o, gain: 0.6 });
    b.note('cup', 79, b.ctx.currentTime + 0.05, 0.3);
    b.play('hmm', { gain: 0.3, rate: 1.2, at: b.ctx.currentTime + 0.3 });
  },
  // he sets: the white creaks up him, higher each time; a bell when it is all the way through; and the shards fly
  frost: (e, b, o) => {
    b.play('crack', { ...o, gain: 0.18 + 0.12 * (e.n ?? 0), rate: 1.7 + 0.18 * (e.n ?? 0), k: (e.n ?? 0) % 3 });
    b.note('ting', [79, 83, 86, 91][e.n ?? 0], b.ctx.currentTime, 0.1 + 0.05 * (e.n ?? 0), 0, o.pan);
  },
  set: (_e, b, o) => {
    b.play('clink', { ...o, gain: 0.8, rate: 0.7 });
    b.note('ting', 74, b.ctx.currentTime, 0.45, 0, o.pan);
    b.note('ting', 86, b.ctx.currentTime + 0.05, 0.3, 0, o.pan);
  },
  burst: (e, b, o) => {
    const t = b.ctx.currentTime;
    b.play('crumble', { ...o, gain: hard(e, 0.6), rate: 1.7 });
    b.play('pop', { ...o, gain: 0.8, rate: 0.85 });
    for (let i = 0; i < 4; i++)
      b.play('clink', { ...o, gain: 0.3, rate: 1.2 + 0.2 * i, k: i % 3, at: t + 0.1 + i * 0.07 });
    if ((e.power ?? 0) > 0.8) b.play('yay', { ...o, gain: 0.3, at: t + 0.1 });
  },
  shatter: (e, b, o) => {
    const t = b.ctx.currentTime;
    b.play('crumble', { ...o, gain: hard(e, 0.8), rate: 1.35 });
    b.play('crack', { ...o, gain: 0.9, rate: 0.8 });
    for (let i = 0; i < 3; i++) b.play('clink', { ...o, gain: 0.4, rate: 0.9 + 0.25 * i, k: i % 3, at: t + 0.05 * i });
  },
  hollow: (_e, b, o) => b.play('knock', { ...o, gain: 0.7, rate: 1.7 }),
  strike: (e, b, o) => b.play('clink', { ...o, gain: 0.35 + 0.06 * Math.min(9, Math.abs(e.power ?? 4)), rate: 0.8 }),
  tink: (_e, b, o) => b.play('tink', { ...o, gain: 0.7 * (o.gain ?? 1), rate: 1 }),
  flattened: (_e, b, o) => {
    b.play('splat', { ...o, gain: 0.7, rate: 1.25 });
    b.play('gulp', { ...o, gain: 0.45, at: b.ctx.currentTime + 0.28 });
    b.dip(0.4, 0.5);
  },
  friend: (_e, b, o) => b.play('stick', { ...o, rate: 0.9 }),
};
