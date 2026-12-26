/**
 * The room the sounds are played in: plays noises and notes, and sends them to the loudspeaker, the
 * radio, the room and the well. Knows nothing about the game except what it is told: which scene, who has joined, how
 * high the pot has grown. Works on any audio context, so a tool can listen to it too.
 */
import { SR, dice } from './dsp';
import { Kiln, PITCHED } from './kiln';
import { createMusic, type Scene } from './music';

/** How a noise is played. */
export interface Say {
  gain?: number;
  /** Speed, and with it pitch: 1 as it was made. */
  rate?: number;
  /** -1 left, 1 right. */
  pan?: number;
  /** When, on the context's clock; now if left out. */
  at?: number;
  /** Which take; if left out any but the last one. */
  k?: number;
  /** Counted apart: such a one neither swallows the same noise nor is swallowed by it. */
  tag?: string;
  /** Part of the music: exactly as asked, and through the radio. */
  music?: boolean;
}
/** The same noise twice within this many seconds is one noise. */
const TOO_SOON = 0.045;

export class Band {
  out: GainNode;
  /** Never dipped, and with an echo from far away: for memories. */
  solo: GainNode;
  music: GainNode;
  sfx: GainNode;
  amb: GainNode;
  /** What the player wants of the quiet background, and of the tune's echo. */
  private ambWish: GainNode;
  private echoWish: GainNode;
  scene: Scene = 'night';
  /** Phrases of the lullaby he remembers: one for each print, in the order he finds them. */
  known = 0;
  /** Friends who play along. */
  players = new Set<string>();
  /** How far the pot's rim has risen: 0..1. */
  grow = 0;
  random = dice(7);
  private fromRadio: GainNode;
  private allAround: GainNode;
  /** Goes down for a moment when something else must be heard. */
  private duck: GainNode;
  private toRoom: GainNode;
  private toWell: GainNode;
  private musicToWell: GainNode;
  private roomEcho: ConvolverNode;
  private wellEcho: ConvolverNode;
  private hasEchoes = false;
  private loops = new Map<string, { src: AudioBufferSourceNode; volume: GainNode }>();
  /** When each noise was last played, and which take. */
  private last = new Map<string, [at: number, take: number]>();
  private score = createMusic(this);
  constructor(
    public ctx: BaseAudioContext,
    public kiln: Kiln,
  ) {
    const gain = (v = 1, to?: AudioNode) => {
        const n = ctx.createGain();
        n.gain.value = v;
        if (to) n.connect(to);
        return n;
      },
      filter = (type: BiquadFilterType, hz: number, q = 0.7) => {
        const n = ctx.createBiquadFilter();
        n.type = type;
        n.frequency.value = hz;
        n.Q.value = q;
        return n;
      };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    limiter.knee.value = 6;
    limiter.connect(ctx.destination);
    this.out = gain(0.9, limiter);
    this.sfx = gain(0.85, this.out);
    this.ambWish = gain(1, this.out);
    this.amb = gain(0.5, this.ambWish);
    this.duck = gain(1, this.out);
    this.music = gain(0.5, this.duck);
    this.solo = gain(1, this.out);
    this.roomEcho = ctx.createConvolver();
    this.wellEcho = ctx.createConvolver();
    this.toRoom = gain(0.16);
    this.toWell = gain(0);
    this.musicToWell = gain(0.05);
    this.toRoom.connect(this.roomEcho);
    this.toWell.connect(this.wellEcho);
    this.musicToWell.connect(this.wellEcho);
    this.roomEcho.connect(this.out);
    this.wellEcho.connect(this.out);
    this.sfx.connect(this.toRoom);
    this.sfx.connect(this.toWell);
    this.solo.connect(gain(0.3)).connect(this.wellEcho);
    // the radio: a small speaker in a wooden box
    this.fromRadio = gain(1);
    this.allAround = gain(0, this.music);
    const highpass = filter('highpass', 430),
      lowpass = filter('lowpass', 2700, 0.9),
      box = filter('peaking', 1050, 1.4);
    box.gain.value = 5;
    const speaker = ctx.createWaveShaper(),
      curve = new Float32Array(257);
    for (let i = 0; i < 257; i++) curve[i] = Math.tanh(((i - 128) / 128) * 2.2) / Math.tanh(2.2);
    speaker.curve = curve;
    this.fromRadio.connect(highpass).connect(box).connect(lowpass).connect(speaker).connect(gain(0.55, this.music));
    this.echoWish = gain(1, this.toRoom);
    this.echoWish.connect(this.musicToWell);
    this.allAround.connect(this.echoWish);
  }
  /** The player's two sliders, 0..1. */
  wish(tune: number, noises: number) {
    const to = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
    to(this.music, 0.5 * tune);
    to(this.echoWish, tune);
    to(this.sfx, 0.85 * noises);
    to(this.ambWish, noises);
  }
  private slideTo(p: AudioParam, v: number, sec: number) {
    p.cancelScheduledValues(this.ctx.currentTime);
    p.setTargetAtTime(v, this.ctx.currentTime, sec / 3);
  }
  /** Where the music comes from. 0: from the radio, 1: all around you. */
  bloom(k: number, sec = 6) {
    this.slideTo(this.allAround.gain, k, sec);
    this.slideTo(this.fromRadio.gain, (1 - k) ** 1.5, sec);
  }
  /** Inside something deep, or out in the open. */
  place(inside: boolean, sec = 0.5) {
    this.slideTo(this.toWell.gain, inside ? 0.34 : 0, sec);
    this.slideTo(this.toRoom.gain, inside ? 0.04 : 0.16, sec);
    this.slideTo(this.musicToWell.gain, inside ? 0.6 : 0.04, sec);
    this.slideTo(this.amb.gain, inside ? 0.12 : 0.5, sec);
  }
  /** The music steps back for `sec` seconds. */
  dip(depth = 0.45, sec = 0.5) {
    const p = this.duck.gain,
      now = this.ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(depth, now, 0.02);
    p.setTargetAtTime(1, now + sec * 0.5, sec * 0.35);
  }

  /** Play one noise, a different take each time. */
  play(name: string, how: Say = {}): void {
    const takes = this.kiln.get(this.ctx, name);
    if (!takes) return;
    const now = this.ctx.currentTime,
      at = Math.max(now, how.at ?? now),
      key = name + (how.tag ?? ''),
      last = this.last.get(key);
    if (last && !how.music && at - last[0] < TOO_SOON && how.k === undefined) return;
    let take = how.k ?? Math.floor(this.random() * takes.length);
    if (how.k === undefined && last && takes.length > 1 && take === last[1]) take = (take + 1) % takes.length;
    this.last.set(key, [at, take]);
    this.start(
      takes[take % takes.length],
      at,
      (how.gain ?? 1) * (how.music ? 1 : 0.92 + 0.16 * this.random()),
      (how.rate ?? 1) * (how.music ? 1 : 0.97 + 0.06 * this.random()),
      how.music ? null : this.sfx,
      how.pan ?? 0,
    );
  }
  /** One note on one clay instrument. `len`: seconds until it is let go, 0 to let it ring. `bus`: null for the music. */
  note(who: string, midi: number, at: number, gain: number, len = 0, pan = 0, bus: AudioNode | null = null) {
    const [made] = PITCHED[who];
    let nearest = made[0];
    for (const m of made) if (Math.abs(m - midi) < Math.abs(nearest - midi)) nearest = m;
    const takes = this.kiln.get(this.ctx, `${who}${nearest}`);
    if (takes)
      this.start(takes[0], Math.max(at, this.ctx.currentTime), gain, 2 ** ((midi - nearest) / 12), bus, pan, len);
  }
  /** `bus` null: the music. `hold`: seconds until it fades, 0 to play it to its end. */
  private start(
    buffer: AudioBuffer,
    at: number,
    gain: number,
    rate: number,
    bus: AudioNode | null,
    pan = 0,
    hold = 0,
    release = 0.08,
  ) {
    if (gain < 0.004) return;
    const src = this.ctx.createBufferSource(),
      volume = this.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    volume.gain.value = gain;
    src.connect(volume);
    let end: AudioNode = volume;
    if (Math.abs(pan) > 0.04) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      volume.connect(panner);
      end = panner;
    }
    if (bus) end.connect(bus);
    else {
      end.connect(this.fromRadio);
      end.connect(this.allAround);
    }
    src.start(at);
    if (hold) {
      volume.gain.setValueAtTime(gain, at + hold);
      volume.gain.setTargetAtTime(0, at + hold, release / 3);
      src.stop(at + hold + release * 2.5);
    }
  }
  /** Something that goes on: set how loud and how fast, every frame. */
  hum(name: string, gain: number, rate = 1, bus: AudioNode = this.sfx) {
    let loop = this.loops.get(name);
    if (!loop) {
      if (gain < 0.01) return;
      const takes = this.kiln.get(this.ctx, name);
      if (!takes) return;
      const src = this.ctx.createBufferSource(),
        volume = this.ctx.createGain();
      src.buffer = takes[0];
      src.loop = true;
      volume.gain.value = 0;
      src.connect(volume).connect(bus);
      src.start();
      this.loops.set(name, (loop = { src, volume }));
    }
    const now = this.ctx.currentTime;
    loop.volume.gain.setTargetAtTime(gain, now, 0.06);
    loop.src.playbackRate.setTargetAtTime(rate, now, 0.08);
  }
  /** A phrase of the lullaby: see music.ts. */
  memory(nth: number, all = false, after = 0.5): number {
    return this.score.memory(nth, all, after);
  }

  /** Four clay instrument voices that join "The long view" (92 BPM, 4/4, G major) as friends are helped. */
  static readonly FRIEND_VOICES = ['jug', 'cup', 'ocarina', 'chime'] as const;
  /** Play one sixteenth step of the helped friends' clay band, synced to the journey tune. */
  stepFriends(step: number, at: number, gain = 1, all = false) {
    const count = all ? Band.FRIEND_VOICES.length : Math.min(Band.FRIEND_VOICES.length, this.players.size);
    if (count <= 0 || gain < 0.01) return;
    const bar = Math.floor(step / 16) % 4,
      k = step % 16;
    // 1. Clay jug: warm low bass pulse on beats 1 & 3 (+ pickup on bar 2/4)
    if (count >= 1) {
      const jugBass = [43, 50, 43, 47][bar];
      if (k === 0) this.note('jug', jugBass, at, 0.28 * gain, 0.45, -0.35);
      else if (k === 8) this.note('jug', bar % 2 ? 43 : 50, at, 0.22 * gain, 0.38, -0.35);
      else if (k === 14 && bar % 2 === 1) this.note('jug', 50, at, 0.16 * gain, 0.25, -0.35);
    }
    // 2. Clay cup: lilting hollow clay marimba ostinato
    if (count >= 2) {
      const cupPat = [62, 0, 0, 67, 0, 0, 69, 0, 71, 0, 67, 0, 74, 0, 69, 0],
        m = cupPat[k];
      if (m) this.note('cup', m + (bar === 2 ? -5 : 0), at, 0.22 * gain, 0, 0.32);
    }
    // 3. Clay ocarina: gentle breathy counter-melody over 4 bars
    if (count >= 3) {
      const leadBar: Record<number, [number, number]> = {
        0: [74, 0.72],
        4: [79, 0.65],
        8: [71, 0.75],
        12: [69, 0.6],
      };
      if (bar === 0 || bar === 2) {
        const hit = leadBar[k];
        if (hit) this.note('ocarina', hit[0] + (bar === 2 ? 0 : 0), at, 0.19 * gain, hit[1], -0.22);
      } else if (bar === 1 && (k === 0 || k === 6 || k === 10)) {
        const m = k === 0 ? 76 : k === 6 ? 74 : 71;
        this.note('ocarina', m, at, 0.18 * gain, 0.65, -0.22);
      } else if (bar === 3 && (k === 0 || k === 8)) {
        this.note('ocarina', k === 0 ? 69 : 67, at, 0.19 * gain, 0.85, -0.22);
      }
    }
    // 4. Clay chime, ting & soft rattle: bright ceramic sparkle
    if (count >= 4) {
      const chimePat = [0, 0, 79, 0, 0, 0, 83, 0, 0, 0, 86, 0, 0, 0, 79, 0],
        m = chimePat[k];
      if (m) this.note('chime', m, at, 0.15 * gain, 0, 0.42);
      if (k === 6 && bar % 2 === 1) this.note('ting', 91, at, 0.11 * gain, 0, 0.48);
      if (k === 4 || k === 12)
        this.play('rattle', { gain: 0.09 * gain, rate: 1.1, at, k: bar % 3, pan: 0.38, tag: 'friends', music: true });
    }
  }
  /** Call often. Writes the music `ahead` seconds ahead of now. */
  update(ahead = 0.45) {
    if (!this.hasEchoes) this.hangEchoes();
    this.score.update(ahead);
  }
  /** Once they are made. */
  private hangEchoes() {
    const room = this.kiln.get(this.ctx, 'room'),
      well = this.kiln.get(this.ctx, 'well');
    if (!room || !well) return;
    this.roomEcho.buffer = this.inStereo(room);
    this.wellEcho.buffer = this.inStereo(well);
    this.hasEchoes = true;
  }
  /** Two takes as left and right. An echo must be made at the speakers' own rate. */
  private inStereo(takes: AudioBuffer[]): AudioBuffer {
    const rate = this.ctx.sampleRate,
      n = Math.floor((takes[0].length * rate) / SR),
      both = this.ctx.createBuffer(2, n, rate);
    for (const side of [0, 1]) {
      const from = takes[side].getChannelData(0),
        to = both.getChannelData(side);
      for (let i = 0; i < n; i++) {
        const k = (i * SR) / rate,
          j = k | 0;
        to[i] = from[j] + ((from[j + 1] ?? 0) - from[j]) * (k - j);
      }
    }
    return both;
  }
}
