/**
 * src/audio/band.ts: the players and the room they play in. Knows nothing about the game except what it is told:
 * which scene, who has joined, how high the pot has grown. Works on any audio context, so a tool can listen to it too.
 */
import { SR, dice, done, hiss, mix as add, ring, type Snd } from './dsp';
import { LOOPS, NOISES, chime, cup, jug, ocarina, rattle, rim, ting, uduLow, uduTap } from './clay';
import { CHORD, DEEP, DEEP_LEAD, FORM, STRAINS, type Note } from './score';

/** night: only the radio, half asleep. climb: the waltz. deep: inside the pot. run: the rising rim. still: she is looking at you. shelf: a music box. hush: nothing. */
export type Scene = 'night' | 'climb' | 'deep' | 'run' | 'still' | 'shelf' | 'hush' | 'end';
export interface Say {
  gain?: number;
  rate?: number;
  pan?: number;
  at?: number;
  k?: number;
  dry?: boolean;
  music?: boolean;
}

const PITCHED: Record<string, [number[], (m: number) => Snd]> = {
  ocarina: [[60, 64, 68, 72, 76, 80, 84], ocarina],
  jug: [[43, 47, 51], jug],
  cup: [[60, 65, 70, 75], cup],
  chime: [[74, 79, 84, 89], chime],
  rim: [[47, 54, 61, 68], rim],
  ting: [[84, 91, 96], (m) => ting(m)],
};
const HITS: Record<string, () => Snd[]> = {
  low: () => [uduLow()],
  tap: () => [uduTap(0), uduTap(1), uduTap(2)],
  rattle: () => [rattle(0), rattle(1), rattle(2)],
};

/** All sounds, made a few at a time so that nothing stutters. */
export class Kiln {
  made = new Map<string, Snd[]>();
  private todo: [string, () => Snd[]][] = [];
  private bufs = new Map<string, AudioBuffer[]>();
  constructor() {
    for (const n of ['pop', 'pat', 'hop', 'land', 'squash', 'tear', 'stick', 'splat']) this.todo.push([n, NOISES[n]]);
    for (const [n, [at, f]] of Object.entries(PITCHED)) for (const m of at) this.todo.push([`${n}${m}`, () => [f(m)]]);
    for (const [n, f] of Object.entries(HITS)) this.todo.push([n, f]);
    for (const [n, f] of Object.entries(LOOPS)) this.todo.push([n, () => [f()]]);
    for (const [n, f] of Object.entries(NOISES)) if (!this.todo.some((t) => t[0] === n)) this.todo.push([n, f]);
    this.todo.push(
      ['room', () => [echo(0.5, 5200, 1), echo(0.5, 5200, 2)]],
      ['well', () => [echo(2.7, 2100, 3, [92, 141, 187, 263, 349]), echo(2.7, 2100, 4, [92, 144, 190, 259, 353])]],
    );
  }
  /** Work for this many milliseconds. True when everything is ready. */
  fire(ms: number): boolean {
    const t0 = performance.now();
    while (this.todo.length && performance.now() - t0 < ms) {
      const [n, f] = this.todo.shift()!;
      this.made.set(n, f());
    }
    return !this.todo.length;
  }
  get(ctx: BaseAudioContext, name: string): AudioBuffer[] | null {
    const had = this.bufs.get(name);
    if (had) return had;
    const raw = this.made.get(name);
    if (!raw) return null;
    const b = raw.map((x) => {
      const q = ctx.createBuffer(1, x.length, SR);
      q.copyToChannel(x as Float32Array<ArrayBuffer>, 0);
      return q;
    });
    this.bufs.set(name, b);
    return b;
  }
}
/** The sound of a place: noise dying away, and for the pot its own deep notes. */
function echo(sec: number, bright: number, seed: number, notes: number[] = []): Snd {
  const r = dice(seed);
  return done(
    add(
      [
        hiss(
          sec,
          (t) => bright * Math.exp((-t / sec) * 2.2) + 200,
          (t) => Math.exp((-t / sec) * 6.5),
          0.6,
          0,
          seed,
        ),
        1,
      ],
      [
        ring(
          sec,
          notes.map((f) => [f, 0.05 + 0.02 * r(), sec * 0.8]),
        ),
        notes.length ? 0.5 : 0,
      ],
    ),
    0.5,
  );
}

export class Band {
  out: GainNode;
  /** Never dipped, and with an echo from far away: for memories. */ solo: GainNode;
  music: GainNode;
  sfx: GainNode;
  amb: GainNode;
  private thin: GainNode;
  private full: GainNode;
  private duck: GainNode;
  private room: GainNode;
  private well: GainNode;
  private wellM: GainNode;
  private loops = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();
  private last = new Map<string, [number, number]>();
  private conv = false;
  private roomC: ConvolverNode;
  private wellC: ConvolverNode;
  scene: Scene = 'night';
  /** Phrases of the lullaby he remembers: one for each print, in the order he finds them. */ known = 0;
  friends = 0;
  players = new Set<string>();
  grow = 0;
  private r = dice(7);
  private next = 0;
  private form = 0;
  private bar = 0;
  private deep = 0;
  private was: Scene = 'night';
  private lively = 0;
  constructor(
    public ctx: BaseAudioContext,
    public kiln: Kiln,
  ) {
    const g = (v = 1, to?: AudioNode) => {
        const n = ctx.createGain();
        n.gain.value = v;
        if (to) n.connect(to);
        return n;
      },
      f = (type: BiquadFilterType, hz: number, q = 0.7) => {
        const n = ctx.createBiquadFilter();
        n.type = type;
        n.frequency.value = hz;
        n.Q.value = q;
        return n;
      };
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.ratio.value = 8;
    lim.attack.value = 0.003;
    lim.release.value = 0.16;
    lim.knee.value = 6;
    lim.connect(ctx.destination);
    this.out = g(0.9, lim);
    this.sfx = g(0.85, this.out);
    this.amb = g(0.5, this.out);
    this.duck = g(1, this.out);
    this.music = g(0.5, this.duck);
    this.solo = g(1, this.out);
    this.roomC = ctx.createConvolver();
    this.wellC = ctx.createConvolver();
    this.room = g(0.16);
    this.well = g(0);
    this.wellM = g(0.05);
    this.room.connect(this.roomC);
    this.well.connect(this.wellC);
    this.wellM.connect(this.wellC);
    this.roomC.connect(this.out);
    this.wellC.connect(this.out);
    this.sfx.connect(this.room);
    this.sfx.connect(this.well);
    this.solo.connect(g(0.3)).connect(this.wellC);
    // the radio: a small speaker in a wooden box
    this.thin = g(1);
    this.full = g(0, this.music);
    const hp = f('highpass', 430),
      lp = f('lowpass', 2700, 0.9),
      box = f('peaking', 1050, 1.4);
    box.gain.value = 5;
    const sh = ctx.createWaveShaper(),
      c = new Float32Array(257);
    for (let i = 0; i < 257; i++) c[i] = Math.tanh(((i - 128) / 128) * 2.2) / Math.tanh(2.2);
    sh.curve = c;
    this.thin.connect(hp).connect(box).connect(lp).connect(sh).connect(g(0.55, this.music));
    this.full.connect(this.room);
    this.full.connect(this.wellM);
  }
  private to(p: AudioParam, v: number, sec: number) {
    p.cancelScheduledValues(this.ctx.currentTime);
    p.setTargetAtTime(v, this.ctx.currentTime, sec / 3);
  }
  /** 0: from the radio, 1: all around you. */
  bloom(k: number, sec = 6) {
    this.to(this.full.gain, k, sec);
    this.to(this.thin.gain, (1 - k) ** 1.5, sec);
  }
  /** In the pot, or out in the room. */
  place(inside: boolean, sec = 0.5) {
    this.to(this.well.gain, inside ? 0.34 : 0, sec);
    this.to(this.room.gain, inside ? 0.04 : 0.16, sec);
    this.to(this.wellM.gain, inside ? 0.6 : 0.04, sec);
    this.to(this.amb.gain, inside ? 0.12 : 0.5, sec);
  }
  dip(depth = 0.45, sec = 0.5) {
    const p = this.duck.gain,
      t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(depth, t, 0.02);
    p.setTargetAtTime(1, t + sec * 0.5, sec * 0.35);
  }

  /** Play one noise, a different take each time. */
  play(name: string, o: Say = {}): void {
    const b = this.kiln.get(this.ctx, name);
    if (!b) return;
    const now = this.ctx.currentTime,
      at = Math.max(now, o.at ?? now),
      was = this.last.get(name);
    if (was && !o.music && at - was[0] < 0.045 && o.k === undefined) return;
    let k = o.k ?? Math.floor(this.r() * b.length);
    if (o.k === undefined && was && b.length > 1 && k === was[1]) k = (k + 1) % b.length;
    this.last.set(name, [at, k]);
    this.start(
      b[k % b.length],
      at,
      (o.gain ?? 1) * (o.music ? 1 : 0.92 + 0.16 * this.r()),
      (o.rate ?? 1) * (o.music ? 1 : 0.97 + 0.06 * this.r()),
      o.music ? null : this.sfx,
      o.pan ?? 0,
    );
  }
  private start(
    b: AudioBuffer,
    at: number,
    gain: number,
    rate: number,
    bus: AudioNode | null,
    pan = 0,
    hold = 0,
    rel = 0.08,
  ) {
    if (gain < 0.004) return;
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = gain;
    s.connect(g);
    let end: AudioNode = g;
    if (Math.abs(pan) > 0.04) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      g.connect(p);
      end = p;
    }
    if (bus) end.connect(bus);
    else {
      end.connect(this.thin);
      end.connect(this.full);
    }
    s.start(at);
    if (hold) {
      g.gain.setValueAtTime(gain, at + hold);
      g.gain.setTargetAtTime(0, at + hold, rel / 3);
      s.stop(at + hold + rel * 2.5);
    }
  }
  /** One note on one clay instrument. */
  note(who: string, midi: number, at: number, gain: number, len = 0, pan = 0, bus: AudioNode | null = null) {
    const set = PITCHED[who][0];
    let m = set[0];
    for (const x of set) if (Math.abs(x - midi) < Math.abs(m - midi)) m = x;
    const b = this.kiln.get(this.ctx, `${who}${m}`);
    if (b) this.start(b[0], Math.max(at, this.ctx.currentTime), gain, 2 ** ((midi - m) / 12), bus, pan, len);
  }
  /** Something that goes on: set how loud and how fast, every frame. */
  hum(name: string, gain: number, rate = 1, bus: AudioNode = this.sfx) {
    let l = this.loops.get(name);
    if (!l) {
      if (gain < 0.01) return;
      const b = this.kiln.get(this.ctx, name);
      if (!b) return;
      const src = this.ctx.createBufferSource(),
        g = this.ctx.createGain();
      src.buffer = b[0];
      src.loop = true;
      g.gain.value = 0;
      src.connect(g).connect(bus);
      src.start();
      this.loops.set(name, (l = { src, g }));
    }
    const t = this.ctx.currentTime;
    l.g.gain.setTargetAtTime(gain, t, 0.06);
    l.src.playbackRate.setTargetAtTime(rate, t, 0.08);
  }

  /** Call often. Writes the music a little ahead of now. */
  update(ahead = 0.45) {
    if (!this.conv) {
      const a = this.kiln.get(this.ctx, 'room'),
        b = this.kiln.get(this.ctx, 'well');
      if (a && b) {
        const rate = this.ctx.sampleRate,
          two = (x: AudioBuffer[]) => {
            const n = Math.floor((x[0].length * rate) / SR),
              q = this.ctx.createBuffer(2, n, rate);
            for (const c of [0, 1]) {
              const from = x[c].getChannelData(0),
                to = q.getChannelData(c);
              for (let i = 0; i < n; i++) {
                const k = (i * SR) / rate,
                  j = k | 0;
                to[i] = from[j] + ((from[j + 1] ?? 0) - from[j]) * (k - j);
              }
            }
            return q;
          };
        /* an echo must be made at the speakers own rate */ this.roomC.buffer = two(a);
        this.wellC.buffer = two(b);
        this.conv = true;
      }
    }
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.06;
    if (this.scene !== this.was) {
      if (this.scene === 'run' || (this.scene === 'climb' && this.was === 'night') || this.scene === 'end') {
        this.form = 0;
        this.bar = 0;
      }
      if (this.scene === 'deep') this.deep = 0;
      if (this.scene === 'shelf') {
        this.form = 0;
        this.bar = 0;
      }
      this.was = this.scene;
    }
    while (this.next < now + ahead) this.next += this.write(this.next);
  }
  private write(t: number): number {
    switch (this.scene) {
      case 'hush':
        return 0.3;
      case 'still': {
        for (let i = 0; i < 2; i++) this.note('chime', 86, t + i * 0.62, 0.1);
        return 1.24;
      } // the music has stuck on one note
      case 'deep':
        return this.slow(t);
      default:
        return this.waltz(t);
    }
  }
  private jit = (ms = 7) => ((this.r() - 0.5) * ms) / 500;
  private waltz(t: number): number {
    const s = this.scene,
      run = s === 'run',
      box = s === 'shelf',
      night = s === 'night',
      bpm = run ? 176 + 26 * this.grow : box ? 104 : night ? 126 : s === 'end' ? 160 : 150,
      q = 60 / bpm,
      key = run ? (this.grow > 0.66 ? 4 : this.grow > 0.33 ? 2 : 0) : 0;
    const order = run || s === 'end' ? ['A', 'B', 'A'] : box ? ['A', 'B'] : night ? ['A'] : FORM,
      name = order[this.form % order.length],
      st = STRAINS[name],
      b = this.bar,
      [bass, tones] = CHORD[st.chords[b]],
      last = name !== 'C' && b === st.chords.length - 1,
      full = run || s === 'end' ? 1.15 : 1,
      has = (w: string) => this.players.has(w) || s === 'end';
    const at = (beat: number) => t + (beat - (beat === 1 ? 0.06 : 0)) * q + this.jit(); // the second beat a hair early: that is what makes it turn
    if (box) {
      const mine = (b >> 1) + (name === 'B' ? 8 : 0) < this.known;
      /* what he has not found is only a whisper */ for (const n of st.lead)
        if (n.bar === b) this.note('chime', n.midi + 12, at(n.beat), mine ? 0.72 : 0.16);
      this.note('cup', bass + 24, at(0), b % 2 ? 0.16 : 0.34);
      tones.forEach((m, i) => this.note('cup', m + 12, at(1) + i * 0.02, 0.1, 0, -0.25 + 0.25 * i));
    } else {
      const up = b % 2 && !last ? tones[0] - 12 : bass;
      this.note('jug', (up > 52 ? up - 12 : up) + key, at(0), (night ? 0.36 : 0.46) * full);
      if (last) this.note('jug', 43 + key, at(2), 0.38 * full);
      if (!last)
        for (const [beat, v] of [
          [1, 0.24],
          [2, 0.18],
        ])
          tones.forEach((m, i) =>
            this.note('cup', m + key, at(beat) + i * 0.011, v * (night ? 0.6 : 1) * full, 0, -0.25 + 0.2 * i),
          );
      if (name !== 'C' || !night)
        for (const n of st.lead)
          if (n.bar === b)
            this.note('ocarina', n.midi + key, at(n.beat), (night ? 0.3 : 0.42) * full, n.len * q * 0.93, 0.08);
      if (run) for (const n of st.lead) if (n.bar === b) this.note('chime', n.midi + key + 12, at(n.beat), 0.17);
      if (has('crust')) {
        this.play('low', { at: at(0), gain: 0.4 * full, music: true });
        for (const [beat, v] of name === 'C'
          ? [
              [1, 0.34],
              [1.5, 0.22],
              [2, 0.38],
              [2.5, 0.28],
            ]
          : [
              [1, 0.28],
              [2, 0.32],
              [2.5, b % 4 === 3 ? 0.34 : 0],
            ])
          if (v) this.play('tap', { at: at(beat), gain: v * full, music: true });
        if (b % 2) this.play('rattle', { at: at(1.5), gain: 0.34, music: true });
      }
      if (has('cutout')) {
        const up8 = [...tones, tones[1] + 12, tones[2], tones[1]];
        for (let i = 0; i < 6; i++)
          if (name === 'C' || i % 2 === b % 2 || run)
            this.note('chime', up8[i % up8.length] + 12 + key, at(i / 2), (name === 'C' ? 0.24 : 0.15) * full, 0, 0.45);
      }
      if (has('slice') && st.second)
        for (const n of st.second)
          if (n.bar === b) this.note('ocarina', n.midi + key, at(n.beat) + 0.045, 0.2 * full, n.len * q * 0.9, -0.4);
    }
    if (++this.bar >= st.chords.length) {
      this.bar = 0;
      this.form++;
    }
    this.lively = q;
    return 3 * q;
  }
  /** Inside: long breaths on the rim of a glass, a few notes of the waltz that have lost their way, drops. */
  private slow(t: number): number {
    const b = this.deep++,
      ch = DEEP[b % DEEP.length],
      bar = 3.6;
    ch.forEach((m, i) => this.note('rim', m, t + i * 0.13, i ? 0.1 : 0.17, bar * 1.2, (i - 2) * 0.22));
    const l: Note[] = DEEP_LEAD.filter((n) => n.bar === b % 8);
    if (Math.floor(b / 8) % 2 === 0)
      for (const n of l) this.note('ocarina', n.midi, t + n.beat * 1.15 + 0.4, 0.17, n.len * 1.1, 0.2);
    for (let i = 0; i < 3; i++)
      if (this.r() < 0.6)
        this.play('drip', {
          at: t + this.r() * bar,
          gain: 0.14 + 0.2 * this.r(),
          pan: this.r() * 1.4 - 0.7,
          k: Math.floor(this.r() * 4),
        });
    return bar;
  }
  /** A memory: two bars of the lullaby on the music box, the next ones each time, and the whole of it when none is missing. Returns how long it takes. */
  memory(nth: number, all = false, after = 0.5): number {
    const q = 60 / 96,
      bars = STRAINS.A.lead.map((n) => ({ ...n })).concat(STRAINS.B.lead.map((n) => ({ ...n, bar: n.bar + 16 }))),
      from = all ? 0 : (nth % 16) * 2,
      to = all ? 16 : from + 2,
      t = this.ctx.currentTime + after,
      ch = [...STRAINS.A.chords, ...STRAINS.B.chords];
    for (const n of bars)
      if (n.bar >= from && n.bar < to)
        this.note(
          'chime',
          n.midi + 12,
          t + ((n.bar - from) * 3 + n.beat) * q * (1 + 0.012 * (n.bar - from)) + this.jit(14),
          0.62,
          0,
          0,
          this.solo,
        );
    for (let b = from; b < to; b++) {
      const [bass, tones] = CHORD[ch[b]];
      this.note('cup', bass + 24, t + (b - from) * 3 * q, 0.3, 0, 0, this.solo);
      this.note('chime', tones[1] + 12, t + ((b - from) * 3 + 1.5) * q, 0.16, 0, 0.3, this.solo);
    }
    return (to - from) * 3 * q;
  }
  /** Three eyes. */
  motif(at = 0, gain = 0.5, who = 'chime') {
    const t = this.ctx.currentTime + at;
    [74, 79, 83].forEach((m, i) =>
      this.note(who, m + (who === 'chime' ? 0 : 0), t + i * 0.16, gain, who === 'ocarina' ? (i === 2 ? 0.7 : 0.14) : 0),
    );
  }
}
