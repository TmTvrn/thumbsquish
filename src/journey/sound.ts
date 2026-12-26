/**
 * How the journey sounds. The noises are the old game's (src/audio); the music is "The long view" out in the open and the slow piece from inside the pot inside the rock.
 * The tune never stops while he is inside: he hears it come back where it has got to.
 */
import { bulkOf, T } from '../rules/tuning';
import { clamp, damp } from '../core/math';
import { settings } from '../core/settings';
import type { Frame } from '../core/frame';
import type { Ev, World } from '../core/world';
import { EVENTS } from '../audio/events';
import { Band, type Say } from '../audio/band';
import { Kiln } from '../audio/kiln';
import { levelOf } from './level/levels';
import { slow, wax } from './wax/noise';
import { feltSound } from './felt/sound';
import air from './music/air.mp3?url';
import waxTune from './music/wax.mp3?url';
import feltTune from './music/felt.mp3?url';
import saltTune from './music/salt.mp3?url';
/** So near a foot has to be that the tune steps back for its warning. */
const CLOSE = 5;

/** The tune of each level (tools/sound/render.mjs): beats a minute, and after how many bars of four the next round begins, over the end of the last. */
const TUNES: Record<string, { file: string; bpm: number; bars: number }> = {
  canyon: { file: air, bpm: 92, bars: 38 },
  wax: { file: waxTune, bpm: 88, bars: 38 },
  felt: { file: feltTune, bpm: 76, bars: 30 },
  salt: { file: saltTune, bpm: 108, bars: 55 },
  home: { file: air, bpm: 92, bars: 38 },
};
/** The bytes of a file, also when it is built into the page, where fetch may be forbidden. */
const bytes = (url: string): Promise<ArrayBuffer | null> =>
  url.startsWith('data:')
    ? Promise.resolve().then(
        () => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer as ArrayBuffer,
      )
    : fetch(url)
        .then((r) => r.arrayBuffer())
        .catch(() => null);
/** What each place sounds like when he stands still: a loop (audio/loops.ts), how loud, how fast. */
const AIR: Record<string, [string, number, number]> = {
  canyon: ['canyonWind', 0.06, 0.92],
  steps: ['canyonWind', 0.07, 0.82],
  rope: ['canyonWind', 0.08, 1.12],
  feet: ['dustHaze', 0.07, 0.95],
  chase: ['dustHaze', 0.08, 1.15],
  cave: ['caveAir', 0.045, 1],
  peep: ['caveAir', 0.06, 1.18],
  climb: ['giantSleep', 0.08, 1],
  crown: ['giantSleep', 0.07, 0.84],
  shore: ['slip', 0.09, 0.55], // the sea
  roots: ['waxAir', 0.07, 1.1],
  drips: ['waxAir', 0.1, 0.92],
  gongs: ['copperAir', 0.09, 1],
  gnaw: ['waxAir', 0.08, 0.74],
  comb: ['copperAir', 0.07, 0.78],
  tufts: ['woolAir', 0.07, 1.1],
  gusts: ['woolAir', 0.11, 1],
  threads: ['woolAir', 0.09, 1.3],
  burrs: ['woolAir', 0.06, 0.68],
  nest: ['woolAir', 0.08, 0.82],
  flats: ['saltAir', 0.08, 1],
  shells: ['saltAir', 0.08, 0.84],
  crusts: ['saltAir', 0.05, 0.66],
  hush: ['hushAir', 0.06, 1],
  dawn: ['canyonWind', 0.06, 1.2],
  polish: ['hushAir', 0.05, 1.12],
};
const AIRS = [...new Set(Object.values(AIR).map(([name]) => name))];
/** And what one hears there now and then, from somewhere: a noise (audio/noises.ts), seconds between, how loud, how fast. */
const FAR_OFF: Record<string, [string, number, number, number]> = {
  cave: ['caveDrip', 3.4, 0.24, 1],
  peep: ['caveDrip', 5.2, 0.16, 0.8],
  climb: ['giantBreath', 5.2, 0.24, 0.95],
  roots: ['creak', 13, 0.13, 0.45],
  drips: ['caveDrip', 2.6, 0.17, 0.5],
  gnaw: ['creak', 8, 0.2, 0.4],
  gusts: ['giantBreath', 6.5, 0.16, 1.2],
  burrs: ['hmm', 11, 0.12, 1.3],
  flats: ['clink', 9, 0.1, 0.8],
  shells: ['clink', 6, 0.1, 1.4],
  crusts: ['rattle', 10, 0.07, 0.7],
};
/** Pans and tins under the tune where it gets serious, by place: 0 none, 1 all of them. They keep the tune's own time. */
const TINS: Record<string, number> = { steps: 0.2, feet: 0.35, chase: 0.8, crown: 1, gongs: 0.3, gnaw: 0.55, comb: 0.95, threads: 0.6, burrs: 0.2, nest: 0.95, crusts: 0.4, hush: 0.2, polish: 0.9 }, // prettier-ignore
  /** 16 to the bar: how hard */ KICK = [9, 0, 0, 0, 0, 0, 4, 0, 8, 0, 0, 3, 0, 0, 0, 0],
  TIN = [0, 0, 5, 0, 7, 0, 3, 2, 0, 0, 5, 0, 8, 0, 3, 4],
  /** the pan's notes, G and D, which sit with every chord of the tune; 0: rest */ PAN = [
    50, 0, 0, 55, 0, 0, 62, 0, 0, 55, 0, 0, 67, 0, 62, 0,
  ];
/** At home: a chime for every few pinches he brought, the last two only for all of him. When the first rings, and from one to the next. */
const CHIMES = [67, 74, 79, 83, 86],
  FIRST_CHIME = 0.9,
  APART = 0.45;
/** A browser may say no to a context; asking again later is all there is to do. */
const quiet = (p: Promise<void>) => void p.catch(() => {});
/** What hangs on ropes, and what shuts holes: old rope and heavy clay. `nod`: it gives a little, and no. */
function gear(b: Band, e: Ev, o: Say, t: number) {
  const g = (o.gain ?? 1) * (0.6 + 0.4 * (e.power ?? 1));
  if (e.id === 'creak') {
    if (e.shell === 'canyon' || e.shell === 'crown') {
      b.play('stoneDrag', { ...o, gain: 0.8 * g, rate: 0.92 });
      b.play('creak', { ...o, gain: 0.45 * g, rate: 0.72, k: 0, at: t + 0.08 });
    } else if (e.shell === 'climb') {
      b.play('giantBreath', { ...o, gain: 0.45 * g, rate: 1.05, tag: 'breath' });
      b.play('creak', { ...o, gain: 0.4 * g, rate: 0.68, k: 0 });
    } else {
      b.play('ropeRun', { ...o, gain: 0.75 * g, rate: 0.95 });
      b.play('creak', { ...o, gain: 0.5 * g, rate: 0.82, k: 1, at: t + 0.12 });
    }
  } else if (e.id === 'knock') {
    if (e.shell === 'crown' || e.shell === 'canyon') {
      b.play('stoneDrop', { ...o, gain: 0.9 * g, rate: e.shell === 'crown' ? 0.88 : 1.0 });
      b.play('land', { ...o, gain: 0.45 * g, rate: 0.55 });
    } else {
      b.play('stoneDrop', { ...o, gain: 0.55 * g, rate: 1.15 });
      b.play('knock', { ...o, gain: 0.85 * g, rate: 0.58 });
      b.note('cup', 62, t + 0.06, 0.28 * g, 0, o.pan);
      b.note('cup', 69, t + 0.17, 0.3 * g, 0, o.pan);
    }
  } else if (e.id === 'thump') {
    // an old stone goes into the clay a bit further. All the way: it sits, and it rings
    b.play('stoneDrop', { ...o, gain: 1.1 * g, rate: 0.72 });
    b.play('squash', { ...o, gain: 0.7 * g, rate: 0.55, at: t + 0.03 });
    if ((e.power ?? 0) > 0.9) b.note('cup', 45, t + 0.05, 0.5 * g, 0, o.pan);
  } else if (e.id === 'heave') {
    // and the clay it pushed aside lifts its twin
    b.play('stoneDrag', { ...o, gain: 0.8 * g, rate: 1.15, at: t + 0.1 });
    b.play('squash', { ...o, gain: 0.45 * g, rate: 0.42, at: t + 0.12 });
    b.note('cup', 57, t + 0.3, 0.3 * g, 0, o.pan);
  } else if (e.id === 'hiss') {
    // salt: something is about to come over the ground, or through the air
    b.play('scratch', { ...o, gain: 0.8 * g, rate: 0.7 });
    b.play('scratch', { ...o, gain: 0.9 * g, rate: 0.85, k: 1, at: t + 0.22 });
  } else if (e.id === 'gust') {
    b.play('paper', { ...o, gain: 0.9 * g, rate: 1.4 });
    b.play('rattle', { ...o, gain: 0.35 * g, rate: 1.6 });
  } else if (e.id === 'hum') {
    b.play('giantBreath', { ...o, gain: 0.6 * g, rate: 1.6 });
    b.note('ting', 62, t + 0.1, 0.12 * g, 0, o.pan);
  } else if (e.id === 'snap') {
    if (e.shell === 'feet') {
      b.play('bladder', { ...o, gain: 0.85 * g, rate: 1.05 });
      b.play('crack', { ...o, gain: 0.45 * g, rate: 1.1 });
    } else {
      b.play('crack', { ...o, gain: 0.8 * g, rate: 1.2 });
      b.play('zip', { ...o, gain: 0.5 * g, rate: 0.9, at: t + 0.04 });
    }
  } else if (e.id === 'nod') {
    b.play('creak', { ...o, gain: 0.55 * g, rate: 1.05, k: 2 });
    if (e.shell === 'rope' || e.shell === 'shore') b.play('ropeRun', { ...o, gain: 0.35 * g, rate: 1.15 });
  }
}
/** The Polisher. It makes hardly any noise: one glass tone, and stone sliding on stone. Only when it cracks is it loud. */
function polisher(b: Band, e: Ev, o: Say, t: number) {
  const g = (o.gain ?? 1) * (0.5 + 0.5 * (e.power ?? 1)),
    ting = (n: number, at: number, k: number) => b.note('ting', n, t + at, k * g, 0, o.pan);
  if (e.id === 'turn') {
    ting(74, 0, 0.16);
    ting(81, 0.4, 0.14);
    b.play('stoneDrag', { ...o, gain: 0.35 * g, rate: 1.5 });
  } else if (e.id === 'notice') {
    ting(86, 0, 0.26);
    ting(87, 0.09, 0.22);
  } else if (e.id === 'take') {
    b.play('oh', { ...o, gain: 0.8 * g, rate: 1.1 });
    b.play('scratch', { ...o, gain: 0.7 * g, rate: 1.5, at: t + 0.3 });
    b.play('scratch', { ...o, gain: 0.7 * g, rate: 1.6, k: 1, at: t + 0.7 });
  } else if (e.id === 'lower') {
    b.play('knock', { ...o, gain: 0.5 * g, rate: 1.4 });
    ting(79, 0.12, 0.25);
  } else if (e.id === 'perfect') {
    ting(86, 0, 0.2);
    b.play('stick', { ...o, gain: 0.4 * g, rate: 1.5 });
  } else if (e.id === 'crack') {
    b.play('crack', { ...o, gain: 1.1 * g, rate: 0.8 });
    b.play('crumble', { ...o, gain: 0.5 * g, rate: 1.3, at: t + 0.08 });
  } else if (e.id === 'clang') {
    b.play('knock', { ...o, gain: 1.2 * g, rate: 0.7 });
    ting(62, 0, 0.5);
    ting(69, 0.02, 0.4);
  } else if (e.id === 'fall') {
    b.play('stoneDrop', { ...o, gain: 1 * g, rate: 0.75, at: t + 0.18 });
    b.play('stoneDrag', { ...o, gain: 0.6 * g, rate: 1.2, at: t + 0.4 });
  } else if (e.id === 'gather') {
    // one long rising tone: something is coming
    [62, 67, 71, 74].forEach((n, k) => ting(n, k * 0.26, 0.16 + 0.05 * k));
    b.play('stoneDrag', { ...o, gain: 0.8 * g, rate: 0.7 });
  } else if (e.id === 'stroke') {
    b.play('fling', { ...o, gain: 0.8 * g, rate: 0.5 });
    b.play('stoneDrag', { ...o, gain: 1 * g, rate: 1.7 });
  } else if (e.id === 'spark') b.play('pop', { ...o, gain: 0.8 * g, rate: 1 });
  else if (e.id === 'wipe') {
    ting(81, 0, 0.18);
    [0.3, 0.8, 1.3].forEach((at, k) => b.play('scratch', { ...o, gain: 0.8 * g, rate: 1.4, k: k % 2, at: t + at }));
  } else if (e.id === 'sneeze') {
    // the first thing it has done by itself in a long time, and it is a big one
    b.play('fling', { ...o, gain: 1 * g, rate: 0.6 });
    b.play('pop', { ...o, gain: 1.1 * g, rate: 0.55, at: t + 0.06 });
    b.play('crumble', { ...o, gain: 0.7 * g, rate: 1.1, at: t + 0.1 });
  } else if (e.id === 'warm') {
    // every pinch a little higher
    b.play('gulp', { ...o, gain: 0.7 * g, rate: 0.7 });
    b.note(
      'cup',
      60 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][Math.min(12, e.n ?? 0)],
      t + 0.05,
      0.4,
      0,
      o.pan,
    );
  } else if (e.id === 'shatter') {
    b.play('slam', { ...o, gain: 1.2 * g, rate: 0.6 });
    b.play('crack', { ...o, gain: 1.2 * g, rate: 0.6 });
    b.play('crumble', { ...o, gain: 1.2 * g, rate: 0.9, at: t + 0.06 });
    [86, 83, 79, 74, 71, 67].forEach((n, k) => ting(n, 0.1 + k * 0.11, 0.3));
    b.dip(0.2, 2);
    b.play('friendChirp', { ...o, gain: 0.5 * g, rate: 1.5, at: t + 1.5 });
  }
}
/** Its eye, on its stalk, after him in the cave. It has no mouth in there: it is all throat, wet clay and rubbing. */
function longing(b: Band, e: Ev, o: Say, t: number) {
  const g = o.gain ?? 1,
    it: Say = { pan: o.pan, tag: 'eye' };
  if (e.id === 'letter')
    b.play('friendChirp', { pan: o.pan, gain: 0.35, rate: [1, 1.125, 1.25, 1.5, 1.667, 2][e.n ?? 0] });
  else if (e.id === 'poke') {
    // a pinch right in it: wet, and then it feels it
    b.play('stick', { ...it, gain: 0.9 * g, rate: 0.8 });
    b.play('oof', { ...it, gain: 1 * g, rate: 0.45, at: t + 0.08 });
    b.play('oh', { ...it, gain: 0.6 * g, rate: 0.5, k: 1, at: t + 0.95 });
  } else if (e.id === 'stuck') {
    b.play('zip', { ...it, gain: 0.8 * g, rate: 0.5 });
    b.play('slam', { ...it, gain: 0.7 * g, rate: 0.6, at: t + 0.16 });
    b.play('squash', { ...it, gain: 0.9 * g, rate: 0.45, at: t + 0.18 });
    b.play('oh', { ...it, gain: 0.8 * g, rate: 0.6, at: t + 1.1 });
  } else if (e.id === 'seek') b.play('hmm', { ...it, gain: 0.7 * g, rate: 0.5 });
  else if (e.id === 'spot') {
    b.play('hmm', { ...it, gain: 0.45 * g, rate: 0.7 }); // no, nothing there ... or is there?
    b.play('oh', { ...it, gain: 1 * g, rate: 0.6, at: t + 0.42 });
  } else if (e.id === 'reach') {
    b.play('zip', { ...it, gain: 0.8 * g, rate: 0.5, at: t + 0.15 });
    b.play('squash', { ...it, gain: 0.9 * g, rate: 0.5, at: t + 0.17 });
  } else if (e.id === 'strain')
    // it throws itself at him three times (eye.ts, HEAVES), and slips off again
    [0.33, 1.83, 3.08].forEach((at, k) => {
      b.play('squash', { ...it, gain: 0.55 * g, rate: 0.7, at: t + [1.08, 2.5, 3.5][k] });
      b.play('creak', { ...it, gain: (1 - 0.2 * k) * g, rate: 0.6 + 0.12 * k, k, at: t + at });
      b.play('hmm', { ...it, gain: (0.9 - 0.2 * k) * g, rate: 0.55 + 0.1 * k, k: 0, at: t + at + 0.05 });
    });
  else if (e.id === 'snap')
    [0.25, 1].forEach((at) => b.play('land', { ...it, gain: 0.7 * g, rate: 1.1, k: 0, at: t + at }));
  else if (e.id === 'rage') {
    // on the floor three times (eye.ts thumps); then it only seethes
    b.play('oof', { ...it, gain: 1.1 * g, rate: 0.4 });
    b.play('hmm', { ...it, gain: 0.8 * g, rate: 0.4, at: t + 1.35 });
  } else if (e.id === 'plead') {
    b.play('oh', { ...it, gain: 0.7 * g, rate: 0.95, k: 0 });
    b.play('oh', { ...it, gain: 0.6 * g, rate: 0.85, k: 1, at: t + 1.55 });
  } else if (e.id === 'despair') {
    b.play('oh', { ...it, gain: 0.8 * g, rate: 0.55, k: 0 });
    // its tear lands (level.ts, TEAR), and then all of it does
    b.play('stick', { ...it, gain: 0.5 * g, rate: 1.3, at: t + 2.4 });
    b.play('splat', { ...it, gain: 0.5 * g, rate: 0.6, at: t + 2.95 });
    b.play('oof', { ...it, gain: 0.5 * g, rate: 0.5, at: t + 3.1 });
  } else if (e.id === 'sulk') {
    b.play('hmm', { ...it, gain: 0.6 * g, rate: 0.75 });
    b.play('hmm', { ...it, gain: 0.4 * g, rate: 0.95, k: 0, at: t + 1.85 }); // caught looking
  }
}
/** The one that gets tired. Big, wet and out of breath. */
function beast(b: Band, e: Ev, o: Say, t: number) {
  const g = o.gain ?? 1,
    big: Say = { pan: o.pan, tag: 'giant' };
  if (e.id === 'see') {
    b.play('oh', { ...big, gain: 1.1 * g, rate: 0.36 });
    b.play('creak', { ...big, gain: 1.2 * g, rate: 0.5, at: t + 0.1 });
    b.dip(0.5, 1.2);
  } else if (e.id === 'stride') {
    b.play('land', { ...big, gain: 0.75 * g, rate: 0.55 });
    b.play('knock', { ...big, gain: 0.5 * g, rate: 0.45 });
  } else if (e.id === 'skid') b.play('squash', { ...big, gain: 0.9 * g, rate: 0.42 });
  else if (e.id === 'mad') {
    b.play('oof', { ...big, gain: 1.2 * g, rate: 0.36 });
    b.play('rumble', { ...big, gain: 0.8 * g, rate: 0.7, at: t + 0.15 });
  } else if (e.id === 'smash') {
    b.play('slam', { ...big, gain: 0.8 * g, rate: 0.75 });
    b.play('crumble', { ...big, gain: 0.9 * g, rate: 0.7, at: t + 0.04 });
  } else if (e.id === 'pant') b.play('oh', { ...big, gain: 0.5 * g, rate: 0.62 });
  else if (e.id === 'bite') {
    b.play('gulp', { ...big, gain: 1 * g, rate: 0.5 });
    b.play('tear', { ...big, gain: 0.8 * g, rate: 0.8 });
  } else if (e.id === 'cough') {
    b.play('oof', { ...big, gain: 0.9 * g, rate: 0.5 });
    b.play('pop', { ...big, gain: 0.8 * g, rate: 0.7, at: t + 0.1 });
  } else if (e.id === 'squished') {
    b.play('slam', { ...big, gain: 1 * g, rate: 0.6 });
    b.play('splat', { ...big, gain: 1.1 * g, rate: 0.6 });
    b.play('oof', { ...big, gain: 0.8 * g, rate: 0.42, at: t + 0.25 });
    b.dip(0.3, 1);
  } else if (e.id === 'peel') b.play('peel', { ...big, gain: 0.9 * g, rate: 0.6 });
  // jammed in the crack after him
  else if (e.id === 'slam') {
    // all of it against the rock, and what that brings down
    b.play('slam', { ...big, gain: 1.2 * g, rate: 0.5 });
    b.play('knock', { ...big, gain: 1.1 * g, rate: 0.38 }); // for a phone's small speaker
    b.play('oof', { ...big, gain: 0.9 * g, rate: 0.4, at: t + 0.08 });
    b.play('crumble', { ...big, gain: 0.8 * g, rate: 0.6, at: t + 0.12 });
    b.dip(0.25, 3.4);
  } else if (e.id === 'heave' || e.id === 'again') {
    // the stalk is stuffed in, wet; then the rock creaks, and it groans with it. The second time all of that is higher
    const k = e.id === 'again' ? 1.14 : 1;
    b.play('squash', { ...big, gain: 1 * g, rate: 0.46 * k, at: t + 0.12 });
    b.play('zip', { ...big, gain: 0.55 * g, rate: 0.42 * k, at: t + 0.14 });
    b.play('creak', { ...big, gain: 1.3 * g, rate: 0.42 * k, k: k > 1 ? 1 : 0, at: t + 0.26 });
    b.play('hmm', { ...big, gain: 0.9 * g, rate: 0.42 * k, k: 0, at: t + 0.3 });
  } else if (e.id === 'stuck') {
    // hm? Two tugs
    b.play('hmm', { ...big, gain: 1.2 * g, rate: 0.56, k: 1 });
    b.play('stick', { ...big, gain: 0.8 * g, rate: 0.5, k: 0, at: t + 0.17 });
    b.play('stick', { ...big, gain: 0.7 * g, rate: 0.58, k: 1, at: t + 0.42 });
  } else if (e.id === 'lunge') {
    b.play('creak', { ...big, gain: 0.8 * g, rate: 0.7, k: 2 });
    b.play('fling', { ...big, gain: 0.9 * g, rate: 0.55, at: t + 0.14 });
    b.play('oh', { ...big, gain: 1.2 * g, rate: 0.42, at: t + 0.14 });
    b.play('land', { ...big, gain: 1.1 * g, rate: 0.95, k: 0, at: t + 0.34 }); // its lids shut on nothing
  } else if (e.id === 'gives') {
    b.play('crack', { ...big, gain: 1 * g, rate: 0.7 });
    b.play('crumble', { ...big, gain: 1.1 * g, rate: 0.85, k: 0, at: t + 0.05 });
    b.play('rumble', { ...big, gain: 0.6 * g, rate: 0.8, at: t + 0.08 });
  }
}
export function createSound() {
  const kiln = new Kiln();
  let ctx: AudioContext | null = null,
    band: Band | null = null,
    tune: AudioBuffer | null = null,
    out: GainNode,
    /** The tune steps back here, for the chimes. */
    lead: GainNode,
    far: BiquadFilterNode,
    next = 0,
    stride = 0,
    seen = '',
    /** where the tune's round began, the next sixteenth to be struck, and how loud the tins are */ began = 0,
    sixteenth = 0,
    tins = 0,
    roll = 0,
    winds = 0,
    paused = false,
    rest: ReturnType<typeof setTimeout> | undefined,
    master = -1,
    homeAt = 0,
    nextChime = 0,
    /** Chimes rung so far; -1 when there is no phrase going. */
    rung = -1,
    away = false,
    /** when the next noise comes from far off, and for which place */ nextFar = 0,
    heardAt = '',
    friendsGain = 0,
    bandStart = 0;
  /** whose tune is loaded or on its way, and how long its sixteenths and its rounds are */
  let playing = '',
    beat = 1,
    round = 1;
  /** The tune of the level he is in. Another level's fades before it begins. */
  function choose(id: string) {
    const one = TUNES[id] ?? TUNES.canyon;
    if (id === playing || !ctx) return;
    playing = id;
    tune = null;
    began = sixteenth = next = bandStart = 0;
    beat = 60 / one.bpm / 4;
    round = one.bars * 16 * beat;
    const c = ctx;
    for (const s of sounding) {
      s.gain.gain.setTargetAtTime(0, c.currentTime, 0.5);
      s.src.stop(c.currentTime + 3);
    }
    sounding = [];
    void bytes(one.file)
      .then((f) => f && c.decodeAudioData(f))
      .then((d) => {
        if (playing === id) tune = d ?? null;
      })
      .catch(() => {}); // no tune, but the noises still
  }
  let sounding: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
  /** How loud it all is now, by what the player has chosen. */
  const level = () => (paused || settings.muted ? 0 : 0.9 * clamp(settings.volume, 0, 1));
  /** Slides there, so that nothing clicks. */
  function follow() {
    const v = level();
    if (!band || !ctx || v === master) return;
    band.out.gain.setTargetAtTime((master = v), ctx.currentTime, 0.04);
  }
  /** The tune and the noises each have a slider of their own. */
  let wished = '1 1';
  function mix() {
    const now = `${settings.music} ${settings.noises}`;
    if (now === wished) return;
    wished = now;
    band?.wish(clamp(settings.music, 0, 1), clamp(settings.noises, 0, 1));
  }
  function wake() {
    if (ctx && !paused && !document.hidden && ctx.state !== 'closed') quiet(ctx.resume());
  }
  function sleep() {
    if (ctx && ctx.state !== 'closed') quiet(ctx.suspend());
  }
  function start() {
    const c = new AudioContext({ latencyHint: 'interactive' }),
      b = new Band(c, kiln);
    b.scene = 'hush';
    b.bloom(1, 0.01);
    b.out.gain.value = master = level();
    out = c.createGain();
    out.gain.value = 0;
    lead = c.createGain();
    far = c.createBiquadFilter();
    far.type = 'lowpass';
    far.frequency.value = 14000;
    far.connect(out).connect(lead).connect(b.music); // with the music, so that it steps back when something else must be heard
    ctx = c;
    band = b;
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
  }
  return {
    /** The game stands still (pause screen): everything fades out and rests, and comes back where it was. */
    pause(on: boolean) {
      if (on === paused) return;
      paused = on;
      clearTimeout(rest);
      follow();
      if (on) rest = setTimeout(sleep, 250);
      else wake();
    },
    /** Call on every touch, key and button: whatever the browser refused before, it may allow now. */
    unlock() {
      if (!ctx) {
        try {
          start();
        } catch {
          return;
        }
        if (paused) sleep();
      }
      wake();
    },
    update(w: World, f: Frame) {
      kiln.fire(band ? 6 : 4);
      const b = band;
      if (!b || !ctx || paused) return;
      follow();
      mix();
      const h = w.hero,
        t = ctx.currentTime,
        rate = 1.32 - 0.075 * Math.min(5, h.size) - 0.035 * Math.max(0, h.size - 5);
      choose(levelOf(h.shell).id);
      if (tune && t > next - 0.5) {
        const src = ctx.createBufferSource(),
          gain = ctx.createGain(),
          at = Math.max(t + 0.05, next);
        src.buffer = tune;
        src.connect(gain).connect(far);
        src.start(at);
        sounding = [...sounding.slice(-1), { src, gain }];
        next = at + round;
        if (!began) began = at + 0.2; // (it has so much silence before its first bar)
      }
      if (h.shell !== seen) {
        seen = h.shell;
        const cave = seen === 'cave' || seen === 'peep';
        b.scene = cave ? 'deep' : 'hush';
        b.place(cave, 0.8);
        out.gain.setTargetAtTime(
          cave ? 0 : seen === 'shore' ? 1 : 1.24,
          /* the music's own level is half */ t,
          cave ? 0.5 : 1.4,
        );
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
          lead.gain.setTargetAtTime(0.2, t, 0.25);
          away = true;
          homeAt = t;
          nextChime = t + FIRST_CHIME;
          rung = 0;
        } else if (e.id === 'giant' || e.id === 'giant-warn') {
          if (e.shell !== h.shell) continue; // they march all the time: only the ones where he is
          const near = 1 / (1 + (Math.hypot(e.u - h.u, e.y - h.y) / 12) ** 2), // far bigger than him: it carries further
            big: Say = { pan: o.pan, tag: 'giant' }; // never instead of his own landing
          if (e.id === 'giant') {
            b.play('slam', { ...big, gain: 0.55 * (e.power ?? 1) * near, rate: 0.5 });
            b.play('land', { ...big, gain: 0.7 * (e.power ?? 1) * near, rate: 0.45 });
            b.play('knock', { ...big, gain: 1.3 * (e.power ?? 1) * near, rate: 0.42 }); // what a phone's small speaker can still say of it
          } else {
            // a foot is about to fall: old leather and clay under a great weight
            b.play('creak', { ...big, gain: 2.4 * near, rate: 0.5, k: 0 });
            b.play('creak', { ...big, gain: 1.9 * near, rate: 0.68, k: 1, at: t + 0.4 });
            b.play('squash', { ...big, gain: 0.4 * near, rate: 0.38 });
            if (Math.abs(e.u - h.u) < CLOSE) b.dip(0.5, 1.6); // the tune makes room until it is down, but not for every foot: there is always one falling somewhere
          }
        } else if (feltSound(b, e, o, t)) continue;
        else if (e.type === 'gear') gear(b, e, o, t);
        else if (e.type === 'polisher') {
          if (e.shell === h.shell) polisher(b, e, o, t);
        } else if (e.type === 'beast') {
          if (e.shell === h.shell) beast(b, e, o, t);
        } else if (e.type === 'eye') {
          // the big one at the crack: a low "hm?" when it begins to look, a long breath when it has lost interest
          if (e.id === 'look') {
            b.play('hmm', { ...o, gain: 1, rate: 0.42 });
            b.dip(0.55, 1.4);
          } else if (e.id !== 'bored') longing(b, e, o, t);
          else {
            b.play('oh', { ...o, gain: 0.7, rate: 0.4 });
            b.play('rub', { ...o, gain: 0.3, rate: 0.5 });
          }
        } else if (e.type === 'hurt' && e.id === 'bump') {
          b.play('oh', { ...o, gain: 0.6 }); // shaken, but nothing is torn off him
          b.play('squash', { ...o, gain: 0.5, rate: 0.8 });
        } else if (e.type === 'slosh') {
          const p = e.power ?? 0.5;
          b.play('squash', { ...o, gain: 0.5 * p, rate: 0.5 });
          b.play('low', { ...o, gain: 0.26 * p, rate: 0.8 });
          b.play('rattle', { ...o, gain: 0.16 * p, rate: 0.55 });
        } // a heavy skin full of clay going over itself
        else if (e.type === 'fling') {
          b.play('fling', { ...o, gain: 0.35 + 0.3 * (e.power ?? 0.5), rate: 1.05 });
          b.play('pop', { ...o, gain: 0.25, rate: 0.7, k: 0 });
          if ((e.power ?? 0) > 0.85) b.play('wow', { ...o, gain: 0.25, at: t + 0.1 });
        } else if (e.type === 'ring' || e.type === 'ringEnd' || e.type === 'wax') wax(b, e, o, t);
        else if (e.type === 'slow') slow(b, e, o, t);
        else if (e.type === 'pull') {
          b.play('squash', { ...o, gain: 0.45, rate: 0.65 }); // wet wall giving way under him
          b.play('creak', { ...o, gain: 0.2, rate: 1.4 });
        } else if (e.type === 'doorOut') {
          b.play('pop', { ...o, gain: 0.4, rate: 0.8, k: 0 });
          b.play('hole', { ...o, gain: 0.35, rate: 1.35 });
        } else if (e.type === 'empty')
          b.play('oof', { ...o, gain: 0.6, at: e.id === 'call' ? undefined : t + 0.22 }); // no whistle, no clay: the air goes out of him
        else if (e.type === 'wind') b.play('effort', { ...o, gain: 0.3, rate: rate * 1.1 });
        else if (e.type === 'wound') {
          b.play('pop', { ...o, gain: 0.35, k: 1 });
          b.play('squash', { ...o, gain: 0.3, rate: 1.5 });
        } else if (e.type === 'merge') {
          b.play('stick', { ...o, gain: 0.45 + 0.4 * (e.power ?? 0.5), rate: 0.75 });
          b.play('squash', { ...o, gain: 0.4, rate: 0.8 });
        } else if (e.type === 'dip') b.play('squash', { ...o, gain: 0.5 + 0.3 * (e.power ?? 0.5), rate: 0.6 });
        else if (e.type === 'lip') b.play('lip', { ...o, gain: 0.5 * (o.gain ?? 1) });
        else if (e.type === 'regrow') b.play('regrow', { ...o, gain: 0.55 * (o.gain ?? 1) });
        else if (e.type === 'clink')
          b.play('clink', {
            ...o,
            gain: (0.32 + 0.4 * (e.power ?? 0.5)) * (o.gain ?? 1),
            rate: 0.95 + 0.2 * (e.power ?? 0.5),
          });
        else if (e.type === 'friend') b.play('friendChirp', { ...o, gain: 0.6 * (o.gain ?? 1) });
        else if (e.type === 'bounce') {
          const p = e.power ?? 0.5;
          if (e.id === 'bladder') {
            b.play('bladder', { ...o, gain: (0.55 + 0.4 * p) * (o.gain ?? 1), rate: 0.92 });
            b.play('fling', { ...o, gain: 0.45 * (o.gain ?? 1), rate: 1.05 });
          } else {
            b.play('boing', { ...o, gain: 0.4 + 0.55 * p, rate: p > 0.8 ? 0.8 : 1.15 });
            if (p > 0.8) {
              b.play('fling', { ...o, gain: 0.5, rate: 1.1 });
              b.play('wow', { ...o, gain: 0.3, at: t + 0.1 });
            }
          }
        } else if (e.type === 'land' && bulkOf(h.size) > 0.3 && Math.abs(e.u - h.u) < 0.1) {
          b.play('squash', { ...o, gain: 0.35 + 0.4 * (e.power ?? 0), rate: 0.55 });
          b.play('low', { ...o, gain: 0.35 * (e.power ?? 0.5), rate: 0.9 });
        } else EVENTS[e.type]?.(e, b, o, w);
      }
      if (rung >= 0) {
        const all = Math.max(w.flags.brought ?? 0, h.size), // grows while he sinks
          full = all >= h.max,
          count = full ? CHIMES.length : clamp(Math.floor(all / 3), 1, CHIMES.length - 1);
        if (rung < count && t >= nextChime) {
          const n = CHIMES[rung++];
          b.note('chime', n + 12, t, 0.4);
          b.note('rim', n, t, 0.2, 4);
          nextChime = t + APART;
        } else if (t >= Math.max(nextChime, homeAt + FIRST_CHIME + CHIMES.length * APART)) {
          if (full) b.play('yay', { gain: 0.5 });
          rung = -1;
        }
      } else if (away && h.act !== 'home') {
        away = false;
        lead.gain.setTargetAtTime(1, t, 1.6); // he is out again: the tune comes back, gently
      }
      {
        const k = bulkOf(h.size),
          on = h.on && h.mode === 'ground';
        roll = damp(roll, on ? k * clamp(Math.abs(h.vx) / 3, 0, 1) : 0, 9, f.dt);
        // a ridge coming up under him: the faster, the higher it sings
        winds = damp(winds, h.mode === 'pull' ? clamp(Math.abs(h.vx) / T.pullSpeed, 0, 1) : 0, 11, f.dt);
        b.hum('rub', 0.16 * roll + 0.3 * winds, 0.42 + 0.25 * roll + 0.9 * winds * winds);
      } // a heavy skin full of clay going over itself
      b.players.clear();
      for (const who of w.friends ?? []) b.players.add(who);
      const atShore = seen === 'shore',
        hasBand = seen !== 'cave' && seen !== 'peep' && (atShore || b.players.size > 0);
      friendsGain = damp(friendsGain, hasBand ? (away ? 0.15 : 1) : 0, 1.5, f.dt);
      tins = damp(tins, TINS[seen] ?? 0, 0.8, f.dt);
      const origin = began || (friendsGain > 0.02 ? (bandStart ||= t) : 0);
      if (origin) {
        sixteenth = Math.max(sixteenth, Math.ceil((t - origin) / beat));
        for (; origin + sixteenth * beat < t + 0.25; sixteenth++) {
          const k = sixteenth % 16,
            at = origin + sixteenth * beat;
          if (began && tins >= 0.03) {
            if (KICK[k]) b.play('low', { gain: 0.05 * KICK[k] * tins, at, k: 0, tag: 'tins', music: true });
            if (TIN[k])
              b.play('tap', { gain: 0.03 * TIN[k] * tins, rate: 1.5, at, k: k % 3, tag: 'tins', music: true });
            if (PAN[k] && tins > 0.5) b.note('rim', PAN[k], at, 0.1 * tins);
          }
          if (friendsGain >= 0.02) b.stepFriends(sixteenth, at, friendsGain, atShore);
        }
      }
      // Each place keeps its own quiet background when he stands still (slow piece and cave echo untouched).
      const air = AIR[seen];
      for (const name of AIRS) b.hum(name, air?.[0] === name ? air[1] : 0, air?.[0] === name ? air[2] : 1, b.amb);
      if (seen !== heardAt) {
        heardAt = seen;
        nextFar = t + 2.4;
      }
      const far1 = FAR_OFF[seen];
      if (far1 && t >= nextFar) {
        const [name, every, gain, rate] = far1,
          k = Math.floor(t * 13) % 5;
        b.play(name, { gain, rate: rate * (0.94 + 0.03 * k), pan: ((Math.floor(t * 7) % 5) - 2) * 0.28, tag: 'far' });
        nextFar = t + every * (1 + 0.16 * k);
      }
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
