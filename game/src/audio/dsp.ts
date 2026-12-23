/** src/audio/dsp.ts: small tools for making sound out of numbers. Everything is mono, SR samples a second, and repeatable. */
export const SR = 32000;
export type Snd = Float32Array;
export const TAU = Math.PI * 2;
export const snd = (sec: number): Snd => new Float32Array(Math.max(1, Math.round(sec * SR)));

/** A small repeatable random source: 0..1. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const db = (x: number) => 10 ** (x / 20);
const cl = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** Piecewise straight line through [time, value] points. */
export const line =
  (...p: [number, number][]) =>
  (t: number) => {
    if (t <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++)
      if (t < p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (t - p[i - 1][0])) / (p[i][0] - p[i - 1][0]);
    return p[p.length - 1][1];
  };

/** Ringing: [frequency, loudness, seconds until 60 dB down]. This is what struck clay, wood and porcelain do. */
export function ring(sec: number, modes: [number, number, number][], at = 0, o = snd(sec)): Snd {
  const s0 = Math.round(at * SR);
  for (const [f, a, t60] of modes) {
    if (f > SR * 0.46) continue;
    const r = Math.exp(-6.91 / (t60 * SR)),
      c = 2 * r * Math.cos((TAU * f) / SR),
      rr = r * r;
    let y1 = 0,
      y2 = -a * Math.sin((TAU * f) / SR);
    for (let i = s0; i < o.length; i++) {
      const y = c * y1 - rr * y2;
      y2 = y1;
      y1 = y;
      o[i] += y;
    }
  }
  return o;
}
const tables = new Map<string, Float32Array>(),
  TN = 4096;
/** One turn of a wave with these harmonics, looked up instead of worked out. */
function wave(h: number[]): Float32Array {
  const key = h.join();
  let w = tables.get(key);
  if (!w) {
    w = new Float32Array(TN + 1);
    for (let i = 0; i <= TN; i++) for (let k = 0; k < h.length; k++) w[i] += h[k] * Math.sin((TAU * i * (k + 1)) / TN);
    tables.set(key, w);
  }
  return w;
}
/** A tone whose pitch and loudness follow curves. `h`: loudness of the 1st, 2nd, 3rd.. harmonic. */
export function tone(sec: number, f: (t: number) => number, a: (t: number) => number, h = [1]): Snd {
  const o = snd(sec),
    w = wave(h),
    K = 16;
  let p = 0,
    a0 = a(0);
  for (let i = 0; i < o.length; i += K) {
    const t = (i + K) / SR,
      dp = f(i / SR) / SR,
      a1 = a(t);
    for (let j = 0; j < K && i + j < o.length; j++) {
      p += dp;
      p -= Math.floor(p);
      const x = p * TN,
        n = x | 0;
      o[i + j] = (w[n] + (w[n + 1] - w[n]) * (x - n)) * (a0 + ((a1 - a0) * j) / K);
    }
    a0 = a1;
  }
  return o;
}
/** Noise through a moving resonant filter. kind: 0 low, 1 band, 2 high. */
export function hiss(
  sec: number,
  f: (t: number) => number,
  a: (t: number) => number,
  q = 1,
  kind: 0 | 1 | 2 = 1,
  seed = 1,
): Snd {
  const o = snd(sec),
    rnd = dice(seed),
    k = 1 / q,
    K = 16;
  let s1 = 0,
    s2 = 0,
    g = 0,
    d = 0,
    a0 = a(0),
    a1 = a0,
    s = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % K === 0) {
      const t = i / SR;
      g = Math.tan((Math.PI * cl(f(t), 20, SR * 0.45)) / SR);
      d = 1 / (1 + g * (g + k));
      s = 0;
      a0 = i ? a1 : a0;
      a1 = a(t + K / SR);
    }
    const x = rnd() * 2 - 1,
      hp = (x - (g + k) * s1 - s2) * d,
      bp = g * hp + s1,
      lp = g * bp + s2;
    s1 = g * hp + bp;
    s2 = g * bp + lp;
    o[i] = (kind === 0 ? lp : kind === 1 ? bp * k : hp) * (a0 + ((a1 - a0) * s++) / K);
  }
  return o;
}
/** Run a sound through a filter. */
export function filt(x: Snd, f: number | ((t: number) => number), q = 0.7, kind: 0 | 1 | 2 = 0): Snd {
  const o = new Float32Array(x.length),
    k = 1 / q;
  let s1 = 0,
    s2 = 0,
    g = 0,
    d = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0 && (i === 0 || typeof f !== 'number')) {
      g = Math.tan((Math.PI * cl(typeof f === 'number' ? f : f(i / SR), 20, SR * 0.45)) / SR);
      d = 1 / (1 + g * (g + k));
    }
    const hp = (x[i] - (g + k) * s1 - s2) * d,
      bp = g * hp + s1,
      lp = g * bp + s2;
    s1 = g * hp + bp;
    s2 = g * bp + lp;
    o[i] = kind === 0 ? lp : kind === 1 ? bp * k : hp;
  }
  return o;
}
/** Add sounds together: [sound, loudness, start]. */
export function mix(...parts: [Snd, number?, number?][]): Snd {
  let n = 0;
  for (const [s, , at = 0] of parts) n = Math.max(n, Math.round(at * SR) + s.length);
  const o = new Float32Array(n);
  for (const [s, g = 1, at = 0] of parts) {
    const k = Math.round(at * SR);
    for (let i = 0; i < s.length; i++) o[i + k] += s[i] * g;
  }
  return o;
}
/** Soft edges, no clicks, and a known loudness. A sample that is not a number would silence everything it is ever mixed with, for good: none gets out of here. */
export function done(x: Snd, peak = 0.8, drive = 0): Snd {
  let m = 1e-9;
  for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) x[i] = 0;
  if (drive) for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * (1 + drive));
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  const n = Math.min(x.length >> 1, 160);
  for (let i = 0; i < x.length; i++) x[i] *= (peak / m) * Math.min(1, i / 24, (x.length - 1 - i) / n);
  return x;
}
/** Fold the end of a sound back over its beginning so that it can go round for ever. */
export function loop(x: Snd, fade = 0.4): Snd {
  const n = Math.round(fade * SR),
    o = x.slice(0, x.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    o[i] = x[i] * Math.sqrt(k) + x[x.length - n + i] * Math.sqrt(1 - k);
  }
  return o;
}
export const hit = (att: number, dec: number) => (t: number) =>
  t < att ? (t + 0.0004) / (att + 0.0004) : Math.exp(-(t - att) / dec);
/** A bubble: a drop of sound whose pitch rises as it closes. The heart of every wet noise. */
export const bubble = (f: number, up: number, dec: number): Snd =>
  tone(dec * 6, (t) => f * (1 + up * Math.min(1, t / (dec * 2.2))), hit(0.002, dec));
/** Wet clay moving: many small bubbles and a gurgling band of noise. */
export function squelch(sec: number, lo: number, hi: number, seed: number, wet = 1): Snd {
  const r = dice(seed),
    pts: [number, number][] = [];
  for (let t = 0; t <= sec + 0.05; t += 0.012 + r() * 0.03) pts.push([t, lo * (hi / lo) ** r()]);
  const f = line(...pts),
    env = (t: number) =>
      Math.min(1, t / 0.008) * Math.max(0, 1 - t / sec) ** 1.4 * (0.55 + 0.45 * Math.sin(t * 190 + 6 * r()));
  const parts: [Snd, number?, number?][] = [[hiss(sec, f, env, 5, 1, seed), 2.2]];
  for (let i = 0; i < 9 * wet; i++)
    parts.push([bubble(lo * (hi / lo) ** r(), 0.5 + r(), 0.008 + r() * 0.014), 0.25 + 0.35 * r(), sec * r() * 0.85]);
  return mix(...parts);
}
