/**
 * src/audio/index.ts: what the game sounds like. Listens to world.events and the state of things; never changes them.
 * Silent until the first touch or key; sounds are made in small pieces from the first frame on.
 */
import { clamp, damp, type Ev, type Frame, type Spot, type World } from '../types';
import { delta, walkR } from '../geom';
import { Band, Kiln, type Say, type Scene } from './band';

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
    void e;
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
  tink: (_e, b, o) => b.play('tink', { ...o, gain: 0.7 * (o.gain ?? 1), rate: 1 }),
  flattened: (_e, b, o) => {
    b.play('splat', { ...o, gain: 0.7, rate: 1.25 });
    b.play('gulp', { ...o, gain: 0.45, at: b.ctx.currentTime + 0.28 });
    b.dip(0.4, 0.5);
  },
  friend: (e, b, o) => {
    b.play('stick', { ...o, rate: 0.9 });
    void e;
  },
};
const VOICES: Record<string, Record<string, [string, number, number]>> = {
  hero: {
    gulp: ['gulp', 0.7, 1],
    oh: ['oh', 0.5, 1],
    ask: ['ask', 0.5, 1],
    yay: ['yay', 0.5, 1],
    sad: ['sad', 0.5, 1],
    eep: ['eep', 0.5, 1],
    hmm: ['hmm', 0.45, 1],
    wow: ['wow', 0.5, 1],
    effort: ['effort', 0.45, 1],
  },
  crust: {
    sigh: ['creak', 0.5, 0.72],
    hm: ['creak', 0.5, 0.9],
    oh: ['creak', 0.6, 1.25],
    ask: ['creak', 0.5, 1.1],
    glad: ['creak', 0.6, 1.5],
    '': ['creak', 0.5, 1],
  },
  cutout: {
    oh: ['paper', 0.5, 0.9],
    fold: ['paper', 0.4, 0.75],
    eek: ['paper', 0.6, 1.4],
    ask: ['paper', 0.5, 1.15],
    glad: ['paper', 0.6, 1.2],
    '': ['paper', 0.5, 1],
  },
  slice: {
    whee: ['slideUp', 0.45, 1],
    oh: ['slideDown', 0.45, 1],
    ask: ['slideUp', 0.35, 1.35],
    glad: ['slideUp', 0.5, 1.2],
    '': ['slideUp', 0.4, 0.9],
  },
  finial: { '': ['plate', 0.2, 2.6] },
};

/** D, F sharp, A: one for each friend. */
const PLACES = [62, 66, 69];
export function createAudio(_w: World) {
  const kiln = new Kiln();
  let ctx: AudioContext | null = null,
    band: Band | null = null,
    muted = false,
    volume = 1,
    scene: Scene = 'night',
    forced: Scene | null = 'night',
    spin = 0,
    lastA = 0,
    stride = 0,
    still = 0,
    hidden = false,
    idle = 0,
    nextSnore = 6,
    cueT = 0,
    glazeT = 0,
    frozen = 0,
    tape = false;
  const near = (w: World, s: Spot) => {
    const h = w.hero,
      sh = w.level.shells[s.shell];
    if (!sh) return { pan: 0, gain: 0.6 };
    const dx = delta(sh, s.u, h.shell === s.shell ? h.u : 0) * walkR(sh, s.y),
      d = Math.hypot(dx, s.y - h.y);
    return { pan: clamp(dx / 8, -0.8, 0.8), gain: (h.shell === s.shell ? 1 : 0.35) / (1 + (d / 7) ** 2) };
  };
  const later = (b: Band, name: string, sec: number, o: Say = {}) =>
    b.play(name, { k: 0, ...o, at: b.ctx.currentTime + sec });
  /** Moments of the story. */
  const cue = (id: string, b: Band, o: Say, w: World) => {
    const t = b.ctx.currentTime,
      chord = (ms: number[], v = 0.16, len = 4) => ms.forEach((m, i) => b.note('rim', m, t + i * 0.12, v, len));
    if (id === 'lamp') {
      b.play('knock', { gain: 0.9, rate: 1.9, k: 0 });
      later(b, 'knock', 0.07, { gain: 0.5, rate: 2.4, k: 1 });
    } else if (id === 'night') {
      forced = 'night';
      b.bloom(0, 0.1);
    } else if (id === 'wake') {
      [0.35, 0.85, 1.4].forEach((s, k) => later(b, 'pop', s, { k, gain: 0.85 }));
      later(b, 'peel', 2.5, { gain: 0.6 });
      later(b, 'hmm', 3.2, { gain: 0.4 });
    } else if (id === 'look-up' || id === 'look-back') {
      [79, 83, 86, 91].forEach((m, i) => b.note('chime', m, t + 0.3 + i * 0.19, 0.2));
      later(b, id === 'look-up' ? 'ask' : 'wow', 0.8, { gain: 0.4 });
    }
    // three places under the wheel, three notes of one chord: hollow while nobody stands there, and they ring once somebody does
    else if (id === 'three-places')
      PLACES.forEach((m, i) => {
        b.note('cup', m, t + 0.35 + i * 0.34, 0.2, 0.5);
        b.play('tap', { at: t + 0.35 + i * 0.34, gain: 0.22, rate: 0.7, k: i });
      });
    else if (id === 'outlines' || id === 'outlines-2') b.dip(0.05, id === 'outlines' ? 3.4 : 2.1);
    else if (id === 'fits') {
      const n = clamp(w.friends.length, 1, 3);
      b.play('knock', { gain: 0.8, rate: 0.62 });
      b.play('low', { gain: 0.5, k: 0 });
      PLACES.slice(0, n).forEach((m, i) => {
        b.note('rim', m, t + 0.05 + i * 0.09, 0.2, 2.6);
        b.note('cup', m + 12, t + 0.05 + i * 0.09, 0.3);
      });
      if (n === 3) b.note('chime', 86, t + 0.4, 0.26);
    } else if (id === 'grind') {
      b.play('creak', { gain: 0.5, rate: 0.5, k: 0 });
      later(b, 'creak', 0.4, { gain: 0.35, rate: 0.42, k: 1 });
    } else if (id === 'flung') {
      b.play('unplate', { gain: 0.7, rate: 0.7 });
      b.play('spring', { gain: 0.9, rate: 0.9 });
      later(b, 'slideUp', 0.1, { gain: 0.35, rate: 0.8 });
      later(b, 'yay', 0.55, { gain: 0.4 });
    } else if (id === 'travel') b.play('hole', { gain: 0.35, rate: 0.55 });
    else if (id === 'ask') b.dip(0.3, 3.2);
    else if (id === 'begin') {
      forced = null;
      b.bloom(1, 9);
    } else if (id === 'snore') b.play('snore', { ...o, gain: 0.5, k: 0, rate: 1 });
    else if (id.startsWith('gift')) {
      b.dip(0.04, 4.4);
      later(b, 'press', 0.35, { gain: 0.7 });
      chord([55, 62, 67, 71, 74], 0.17, 3.2);
      const who = id.slice(5);
      if (who === 'crust') {
        later(b, 'creak', 1.6, { gain: 0.5, rate: 1.3 });
        [2.1, 2.3, 2.45].forEach((s, i) => b.play(i ? 'tap' : 'low', { at: t + s, gain: 0.6, k: 0 }));
      } else if (who === 'cutout') [79, 83, 86, 91, 95].forEach((m, i) => b.note('chime', m, t + 2 + i * 0.1, 0.24));
      else {
        later(b, 'slideUp', 1.9, { gain: 0.45 });
        b.note('ocarina', 79, t + 2.35, 0.34, 0.5);
      }
      later(b, 'yay', 2.8, { gain: 0.42 });
    } else if (id === 'crust-thump') {
      b.play('land', { ...o, rate: 0.8 });
      b.play('crack', { ...o, k: 0 });
    } else if (id === 'cutout-brush') b.play('paper', o);
    else if (id === 'slice-hoist') b.play('slideUp', { ...o, gain: 0.4 });
    else if (id === 'finial-far' || id === 'finial-rim') {
      b.note('ting', id === 'finial-far' ? 91 : 96, t, 0.42, 0, o.pan);
      b.dip(0.12, 2.6);
      later(b, 'eep', 0.7, { gain: 0.3 });
    } else if (id === 'finished') {
      [84, 91, 96].forEach((m, i) => b.note('ting', m, t + i * 0.05, 0.42));
      b.dip(0.05, 2);
    } else if (id === 'finial-held') {
      b.play('stick', { gain: 0.9 });
      chord([50, 57, 62, 66, 69], 0.16, 5);
      later(b, 'hmm', 1.2, { gain: 0.4 });
    } else if (id === 'wobble') {
      forced = 'hush';
      let s = 0,
        d = 0.42;
      for (let i = 0; i < 16; i++) {
        b.note('ting', i % 2 ? 84 : 86, t + s, 0.1 + 0.012 * i);
        b.play('knock', { at: t + s, k: i % 3, gain: 0.25, rate: 1.7 });
        s += d;
        d *= 0.93;
      }
    } else if (id === 'pedal') {
      b.play('slam', { gain: 0.75, rate: 1.15 });
      b.play('knock', { gain: 0.6, rate: 0.7 });
    } else if (id === 'pedal-empty') b.play('unplate', { gain: 0.5, rate: 0.8 });
    else if (id === 'wheel') {
      forced = 'run';
      b.bloom(1, 0.3);
      b.play('slump', { gain: 0.6, rate: 0.7 });
    } else if (id === 'wheel-stop') {
      forced = 'hush';
      b.play('creak', { gain: 0.7, rate: 0.55 });
    } else if (id === 'shelf') {
      forced = 'shelf';
      b.bloom(1, 0.5);
    } else if (id === 'mirror') {
      b.note('ting', 91, t, 0.24);
      later(b, 'hmm', 0.7, { gain: 0.35 });
    } else if (id === 'steps') {
      forced = 'hush';
      for (let i = 0; i < 6; i++) {
        b.play('land', { at: t + i * 0.62, gain: 0.2 + 0.09 * i, rate: 0.55, k: i % 3 });
        b.play('creak', { at: t + i * 0.62 + 0.06, gain: 0.1 + 0.04 * i, rate: 0.6, k: i % 3 });
      }
    } else if (id === 'thumb') {
      forced = 'hush';
      b.hum('rub', 0);
    } else if (id === 'squish') {
      forced = 'hush';
      b.play('press', { gain: 0.9, rate: 0.8 });
      later(b, 'splat', 0.25, { gain: 0.5, rate: 1.2 });
      [0.7, 1.05, 1.5].forEach((s, k) => later(b, 'pop', s, { k, gain: 0.9 }));
      later(b, 'yay', 2.65, { gain: 0.55 });
      cueT = 3.2;
    } else if (id === 'end') {
      forced = 'end';
      b.bloom(1, 0.2);
    }
  };
  return {
    get muted() {
      return muted;
    },
    set muted(v: boolean) {
      muted = v;
      band?.out.gain.setTargetAtTime(v ? 0 : 0.9 * volume, ctx!.currentTime, 0.03);
    },
    set volume(v: number) {
      volume = v;
      if (!muted) band?.out.gain.setTargetAtTime(0.9 * v, ctx!.currentTime, 0.03);
    },
    /** For making a film: plays into a tape instead of the loudspeakers. Whoever holds the tape moves it on. */
    record(t: BaseAudioContext) {
      while (!kiln.fire(500));
      tape = true;
      ctx = t as AudioContext;
      band = new Band(t, kiln);
      band.out.gain.value = 0.9;
    },
    unlock() {
      if (tape) return;
      if (!ctx) {
        const A = window.AudioContext;
        if (!A) return;
        ctx = new A({ latencyHint: 'interactive' });
        band = new Band(ctx, kiln);
        band.out.gain.value = muted ? 0 : 0.9 * volume;
        document.addEventListener('visibilitychange', () => {
          hidden = document.hidden;
          if (hidden) void ctx!.suspend();
          else void ctx!.resume();
        });
      }
      if (ctx.state === 'suspended' && !hidden) void ctx.resume();
    },
    update(w: World, f: Frame) {
      kiln.fire(band ? 7 : 4);
      const b = band;
      if (!b || !ctx) return;
      if (tape) {
        if (!f.dt) return;
      } else {
        frozen = f.dt === 0 ? frozen + 1 : 0;
        if (frozen === 4) void ctx.suspend();
        else if (!frozen && ctx.state === 'suspended' && !hidden) void ctx.resume();
        if (!f.dt) return;
      }
      const h = w.hero,
        size = 1.32 - 0.075 * h.size,
        inside = h.shell === 'in';
      // ---- what scene are we in
      if (forced === 'night' && w.t > 1 && h.mode !== 'held') {
        forced = null;
        b.bloom(1, 6);
      } // no story script: just play
      if (cueT > 0 && (cueT -= f.dt) <= 0) forced = 'end';
      const fin = w.things.find((t) => t.def.kind === 'finial' && t.shell === h.shell),
        close = fin && fin.data.seen ? Number(fin.data.near ?? 0) : 0;
      still = damp(still, close > 0.45 ? 1 : 0, 3, f.dt);
      const want: Scene = forced ?? (w.front !== null ? 'run' : still > 0.5 ? 'still' : inside ? 'deep' : 'climb');
      if (want !== scene) {
        scene = want;
        b.place(inside);
      }
      b.scene = scene;
      b.grow = w.grow;
      b.friends = w.friends.length;
      b.known = w.prints.length;
      for (const x of w.friends) b.players.add(x);
      // ---- what happened
      for (const e of f.events) {
        const at = near(w, e),
          o: Say = { pan: at.pan, gain: at.gain, rate: size };
        if (e.type === 'cue') cue(e.id ?? '', b, { ...o, rate: 1 }, w);
        else if (e.type === 'say') {
          const v = VOICES[e.who ?? 'hero'] ?? VOICES.hero,
            s = v[e.mood ?? ''] ?? v[''] ?? v.hmm;
          if (s)
            b.play(s[0], { pan: at.pan, gain: s[1] * at.gain, rate: s[2] * (e.who === 'hero' || !e.who ? size : 1) });
        } else EVENTS[e.type]?.(e, b, o, w);
        if (e.type === 'door' || e.type === 'doorOut') b.place(h.shell === 'in');
      }
      // ---- what goes on
      const v = Math.abs((f.cam.a - lastA) / Math.max(f.dt, 0.004));
      lastA = f.cam.a;
      spin = damp(spin, Math.min(1.4, v < 6 ? v * 0.9 : 0) + (w.front !== null ? 0.4 * w.spin : 0), 5, f.dt);
      b.hum('wheel', clamp(spin * 0.42, 0, 0.55), 0.62 + 0.5 * spin, b.sfx);
      b.hum('rain', 0.5 * (1 - w.dawn), 1, b.amb);
      b.hum('radio', scene === 'night' ? 0.5 : 0, 1, b.amb);
      b.hum(
        'rub',
        h.mode === 'pull' ? 0.18 + 0.4 * clamp(Math.abs(h.vx) / 7, 0, 1) : 0,
        0.75 + 0.35 * clamp(Math.abs(h.vx) / 7, 0, 1) + 0.5 * w.grow,
      );
      const ice = fin ? Number(fin.data.frost ?? 0) : 0,
        away = fin
          ? Math.hypot(
              delta(w.level.shells[fin.shell], fin.u, h.u) * walkR(w.level.shells[fin.shell], h.y),
              fin.y - h.y,
            ) - ice
          : 9;
      b.hum('frost', ice > 0.05 ? 0.5 * clamp(1 - away / 3.5, 0, 1) * Math.min(1, ice) : 0, 1 + 0.12 * h.glaze);
      let saw = 0,
        pace = 0;
      for (const t of w.things)
        if (t.def.kind === 'wire' && t.shell === h.shell) {
          const d = Math.hypot(
              delta(w.level.shells[t.shell], t.u, h.u) * walkR(w.level.shells[t.shell], t.y),
              t.y + 0.5 - h.y,
            ),
            v = Math.abs(Math.cos((w.t / (t.def.period ?? 4)) * 6.2832)),
            k = clamp(1.2 - d / 5, 0, 1) * (0.2 + 0.8 * v);
          if (k > saw) {
            saw = k;
            pace = v;
          }
        }
      b.hum('saw', 0.5 * saw, 0.85 + 0.35 * pace); // it can be heard before it can be seen
      const slip = w.things
        .filter((t) => t.def.kind === 'slip' && t.shell === h.shell)
        .reduce((m, t) => Math.max(m, near(w, { ...t, y: clamp(h.y, t.def.y1 ?? 0, t.def.y) }).gain), 0);
      b.hum('slip', slip ** 2 * 0.6);
      if (h.on && h.mode === 'ground' && Math.abs(h.vx) > 1) {
        stride += Math.abs(h.vx) * f.dt;
        if (stride > 1.15) {
          stride = 0;
          b.play('pat', {
            gain: 0.42,
            rate: size * (h.onClay === 'dry' ? 1.35 : h.onClay === 'fired' ? 1.6 : h.onClay === 'wet' ? 0.85 : 1),
          });
          if (h.onClay === 'wet') b.play('squash', { gain: 0.14, rate: 1.5 });
        }
      } else if (h.mode === 'flat' && Math.abs(h.vx) > 0.4) {
        stride += Math.abs(h.vx) * f.dt;
        if (stride > 0.55) {
          stride = 0;
          b.play('squash', { gain: 0.2, rate: size * 1.1 });
        }
      }
      if (h.glaze > 0.12 && (glazeT -= f.dt) <= 0) {
        glazeT = 0.55 - 0.35 * h.glaze;
        b.note('ting', 84 + Math.round(h.glaze * 7), ctx.currentTime, 0.1 + 0.16 * h.glaze);
        if (Math.random() < 0.3) b.play('eep', { gain: 0.25, rate: size });
      }
      idle = Math.abs(h.vx) < 0.2 && h.on && h.mode === 'ground' && scene === 'climb' ? idle + f.dt : 0;
      if (idle > 9) {
        idle = -14;
        [
          [74, 0],
          [79, 0.42],
          [83, 1.24],
          [81, 1.86],
          [78, 2.1],
        ].forEach(([m, s]) =>
          b.play('hmm', { at: ctx!.currentTime + s, gain: 0.26, rate: 2 ** ((m - 72) / 12), k: 0 }),
        );
      } // he hums the tune to himself
      if ((nextSnore -= f.dt) < 0) {
        nextSnore = 15 + 9 * Math.random();
        if (!inside && h.y < 13 && w.dawn < 0.2 && scene !== 'hush')
          b.play('snore', { gain: 0.14, pan: 0.5, k: 0, rate: 0.95 });
      }
      b.update(f.dt > 0.12 ? 0.9 : 0.45);
    },
  };
}
