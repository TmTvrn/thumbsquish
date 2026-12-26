import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSound } from '../src/journey/sound';
import { Band, type Say } from '../src/audio/band';
import { Kiln } from '../src/audio/kiln';
import { settings } from '../src/core/settings';
import type { Frame } from '../src/core/frame';
import type { Ev, World } from '../src/core/world';

/** A sound card that only writes down what it is asked: enough to see gains, routing and what is started when. */
class Param {
  value = 0;
  goals: number[] = [];
  setTargetAtTime(v: number) {
    this.goals.push(v);
    this.value = v;
  }
  setValueAtTime() {}
  cancelScheduledValues() {}
}
class Node {
  to: Node[] = [];
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  pan = new Param();
  playbackRate = new Param();
  threshold = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  knee = new Param();
  connect(n: Node) {
    this.to.push(n);
    return n;
  }
  start() {
    Card.started++;
  }
  stop() {}
}
class Card {
  static last: Card;
  static refuse = false;
  static started = 0;
  currentTime = 0;
  state = 'suspended';
  destination = new Node();
  constructor() {
    Card.last = this;
  }
  resume() {
    if (Card.refuse) return Promise.reject(new Error('not now'));
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  createGain = () => new Node();
  createBiquadFilter = () => new Node();
  createDynamicsCompressor = () => new Node();
  createConvolver = () => new Node();
  createWaveShaper = () => new Node();
  createStereoPanner = () => new Node();
  createBufferSource = () => new Node();
  sampleRate = 32000;
  createBuffer = (_: number, n: number) => ({ copyToChannel() {}, getChannelData: () => new Float32Array(n) });
  decodeAudioData = () => Promise.reject(new Error('no decoder'));
}

const doc = { hidden: false, back: () => {}, addEventListener: (_: string, f: () => void) => (doc.back = f) };
let played: [string, Say][] = [],
  notes: number[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', Card);
  vi.stubGlobal('document', doc);
  Card.refuse = doc.hidden = false;
  Object.assign(settings, { volume: 1, muted: false });
  played = [];
  notes = [];
  vi.spyOn(Band.prototype, 'play').mockImplementation((n, how = {}) => void played.push([n, how]));
  vi.spyOn(Band.prototype, 'note').mockImplementation((who, m) => void (who === 'chime' && notes.push(m)));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const world = (brought = 13) =>
  ({
    flags: { brought },
    hero: { shell: 'feet', u: 0, y: 0, vx: 0, size: 1, max: 13, on: null, mode: 'held', act: 'home' },
  }) as unknown as World;
const frame = (events: Ev[] = []) => ({ events, dt: 1 / 60 }) as Frame;
/** The loudspeaker's own gain: the one that goes into the limiter. */
const master = () => {
  const spy = vi.spyOn(Band.prototype, 'update');
  const s = createSound();
  s.unlock();
  s.update(world(), frame());
  const band = spy.mock.contexts[0] as Band;
  return { s, band, gain: band.out.gain as unknown as Param };
};

describe('the sound of the journey', () => {
  it('follows volume and mute, and rests while the game is paused, hidden tab or not', () => {
    const { s, gain } = master();
    settings.volume = 0.5;
    s.update(world(), frame());
    expect(gain.value).toBeCloseTo(0.45);
    settings.muted = true;
    s.update(world(), frame());
    expect(gain.value).toBe(0);
    settings.muted = false;
    s.pause(true);
    expect(gain.value).toBe(0);
    expect(Card.last.state).toBe('running'); // the fade first
    vi.advanceTimersByTime(300);
    expect(Card.last.state).toBe('suspended');
    doc.back();
    s.unlock();
    expect(Card.last.state).toBe('suspended');
    s.pause(false);
    expect(Card.last.state).toBe('running');
    expect(gain.value).toBeCloseTo(0.45);
  });

  it('asks again when the browser refused, and never throws', async () => {
    Card.refuse = true;
    const s = createSound();
    for (let i = 0; i < 3; i++) s.unlock();
    await vi.advanceTimersByTimeAsync(1);
    expect(Card.last.state).toBe('suspended');
    Card.refuse = false;
    s.unlock();
    expect(Card.last.state).toBe('running');
    vi.stubGlobal('AudioContext', undefined);
    expect(() => createSound().unlock()).not.toThrow();
  });

  it('sends the tune through what steps back when he splats', () => {
    const made: Node[] = [];
    const low = vi.fn(() => (made.push(new Node()), made.at(-1)!));
    vi.stubGlobal(
      'AudioContext',
      class extends Card {
        createBiquadFilter = low;
      },
    );
    const { band } = master();
    const far = made.at(-1)!; // the last filter made is the tune's
    expect(far.to[0].to[0].to[0]).toBe(band.music as unknown as Node);
  });

  it('lets near feet be louder than far ones, and leaves out those somewhere else', () => {
    const { s } = master(),
      fall = (u: number, shell = 'feet', id = 'giant') => {
        played = [];
        s.update(world(), frame([{ type: 'thump', shell, u, y: 0, id, power: 1 }]));
        return played;
      };
    expect(fall(1)[0][1].gain!).toBeGreaterThan(2 * fall(14)[0][1].gain!);
    expect(fall(1, 'canyon')).toEqual([]);
    expect(fall(1, 'canyon', 'giant-warn')).toEqual([]);
    const dip = vi.spyOn(Band.prototype, 'dip');
    expect(fall(14, 'feet', 'giant-warn')).toHaveLength(3);
    expect(dip).not.toHaveBeenCalled(); // or the tune would never come to rest
    expect(fall(1, 'feet', 'giant-warn').map((p) => p[0])).toEqual(['creak', 'creak', 'squash']);
    expect(dip).toHaveBeenCalledTimes(1);
  });

  it('does not let a footfall swallow his own landing', () => {
    const kiln = new Kiln();
    kiln.made.set('land', [new Float32Array(10)]);
    vi.restoreAllMocks();
    const band = new Band(new Card() as unknown as BaseAudioContext, kiln);
    Card.started = 0;
    band.play('land', { tag: 'giant' });
    band.play('land');
    band.play('land');
    expect(Card.started).toBe(2);
  });

  it('rings as many chimes as he brought pinches, and cheers only for all of him', () => {
    const home = (brought: number) => {
      const { s } = master(),
        w = world(brought);
      notes = [];
      played = [];
      s.update(w, frame([{ type: 'home', shell: 'feet', u: 0, y: 0, n: 1 }]));
      for (let k = 0; k < 300; k++) {
        Card.last.currentTime += 1 / 60;
        s.update(w, frame());
      }
      return [notes.length, played.filter((p) => p[0] === 'yay').length];
    };
    expect(home(2)).toEqual([1, 0]);
    expect(home(8)).toEqual([2, 0]);
    expect(home(12)).toEqual([4, 0]);
    expect(home(13)).toEqual([5, 1]);
  });

  it('answers previously silent events and distinguishes heavy stone, rope, bladder and friends', () => {
    const { s } = master(),
      hear = (ev: Ev) => {
        played = [];
        s.update(world(), frame([ev]));
        return played.map((p) => p[0]);
      };
    expect(hear({ type: 'lip', shell: 'canyon', u: 0, y: 0 })).toEqual(['lip']);
    expect(hear({ type: 'regrow', shell: 'canyon', u: 0, y: 0 })).toEqual(['regrow']);
    expect(hear({ type: 'clink', shell: 'canyon', u: 0, y: 0, power: 0.5 })).toEqual(['clink']);
    expect(hear({ type: 'friend', shell: 'rope', u: 0, y: 0 })).toEqual(['friendChirp']);
    expect(hear({ type: 'bounce', id: 'bladder', shell: 'feet', u: 0, y: 0, power: 1 })).toEqual(['bladder', 'fling']);
    expect(hear({ type: 'gear', id: 'creak', shell: 'crown', u: 0, y: 0, power: 1 })[0]).toBe('stoneDrag');
    expect(hear({ type: 'gear', id: 'knock', shell: 'crown', u: 0, y: 0, power: 1 })[0]).toBe('stoneDrop');
    expect(hear({ type: 'gear', id: 'creak', shell: 'rope', u: 0, y: 0, power: 1 })[0]).toBe('ropeRun');
  });

  it('gives every place its own quiet background while keeping cave echo and slow piece intact', () => {
    const hum = vi.spyOn(Band.prototype, 'hum'),
      { s, band } = master(),
      checkPlace = (shell: string, expectedLoop: string) => {
        hum.mockClear();
        const w = world();
        w.hero.shell = shell;
        s.update(w, frame());
        const active = hum.mock.calls.filter(([, gain]) => gain > 0).map(([name]) => name);
        expect(active).toContain(expectedLoop);
      };
    checkPlace('canyon', 'canyonWind');
    checkPlace('rope', 'canyonWind');
    checkPlace('feet', 'dustHaze');
    checkPlace('chase', 'dustHaze');
    checkPlace('cave', 'caveAir');
    expect(band.scene).toBe('deep');
    checkPlace('climb', 'giantSleep');
    checkPlace('crown', 'giantSleep');
    checkPlace('shore', 'slip');
    checkPlace('drips', 'waxAir');
    checkPlace('gongs', 'copperAir');
    checkPlace('gusts', 'woolAir');
    checkPlace('flats', 'saltAir');
    checkPlace('hush', 'hushAir');
  });

  it('adds one clay instrument per helped friend, plays all together at shore, and stays quiet in cave', () => {
    const collect = (shell: string, friends: string[]) => {
      const seenNotes = new Set<string>(),
        gains: number[] = [];
      vi.spyOn(Band.prototype, 'note').mockImplementation((who, _m, _at, g) => {
        seenNotes.add(who);
        gains.push(g);
      });
      const { s } = master(),
        w = world();
      w.hero.shell = shell;
      w.hero.act = 'idle';
      w.friends = friends;
      for (let i = 0; i < 360; i++) {
        Card.last.currentTime += 1 / 60;
        s.update(w, frame());
      }
      for (const g of gains) expect(Number.isFinite(g) && g >= 0 && g <= 1).toBe(true);
      return seenNotes;
    };

    expect(collect('canyon', []).size).toBe(0);
    const two = collect('rope', ['pip', 'lump']);
    expect(two.has('jug')).toBe(true);
    expect(two.has('cup')).toBe(true);
    expect(two.has('ocarina')).toBe(false);
    expect(two.has('chime')).toBe(false);

    const all = collect('shore', []);
    expect(all.has('jug')).toBe(true);
    expect(all.has('cup')).toBe(true);
    expect(all.has('ocarina')).toBe(true);
    expect(all.has('chime')).toBe(true);

    const stepSpy = vi.spyOn(Band.prototype, 'stepFriends');
    collect('cave', ['pip', 'lump', 'nib', 'dot']);
    expect(stepSpy).not.toHaveBeenCalled();
  });
});
