/**
 * The slow one wants the great comb. He does not beat it: he tucks it in.
 * The biggest leaf of all hangs over the middle, and warm wax from the comb gathers at its tip. When the leaf rings, the wax trembles, and lets go.
 * Whoever is under it then is under a coat of wax. Three coats, and it is so warm and heavy that it falls asleep for good.
 *   1 clay under the leaf keeps it there, chewing; a ridge over it, and off its end into the leaf
 *   2 with every coat the leaf hangs higher; and now a fall runs over each side of the way, one while the other rests
 *   3 the leaf is out of reach of any ridge: two shells on each side are the steps, for as long as the small leaf on that side rings
 * Nothing here can be lost, and nothing has to be done in one go: it walks to and fro by itself, and comes by under the leaf each time.
 */
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { mindOf } from '../../../rules/mind';
import { T, scaleOf } from '../../../rules/tuning';
import { fall, runWax, runs, washRidges, type Fall } from '../../wax/run';
import { LEAF, leaf, rings } from '../../wax/leaf';
import type { ShellDef } from '../../wax/shells';
import { runSlow, sayOf, sit, slowDef, slowOf, type Den, type Want } from '../../wax/slow';

/** The hollow: its floor, its ends, and where the leaf hangs. */
export const HALL = { y: 2, u0: 34, u1: 72, at: 53 };
/** How high the leaf hangs in each round, how much bigger it is, and how high its tip is over the floor then. */
export const GREAT = { y: 8.2, up: [0, 0.5, 1.8, 0.2], s: 2.2, id: 'combgreat' };
export const ROUNDS = 3;
/** It has to be so near the middle to be hit; the wax trembles for so long, falls with this, and needs so long to gather again. */
export const CATCH = 3.4,
  TREMBLES = 0.8,
  PULLS = 24,
  GATHERS = 2.6;
/** How long it stops under the leaf each time it comes by; longer with every coat: so warm. */
const BASKS = [3.4, 4.4, 6];
/** How long it sits there under a coat before it has licked itself free. */
const FREE = 3.6;
export const DEN: Den = { shell: 'comb', id: 'combslow', wood: [], walks: true, warm: HALL.at };
const STANDS = { left: 38.6, right: 69 };
export const FALLS: Fall[] = [
  { id: 'combfl', u: 44.4, top: 15, low: HALL.y, w: 1.2, on: 1.7, off: 4.1 },
  { id: 'combfr', u: 61.6, top: 15, low: HALL.y, w: 1.2, on: 1.7, off: 4.1, at: 2.9 },
];
export const SHELLS: ShellDef[] = [
  { id: 'combsl1', u: 48.4, y: 5.75, half: 1.45, leaves: ['combleafl'], spits: { u: 45.4, y: HALL.y, over: 0.6 } },
  { id: 'combsl2', u: 50.8, y: 6.7, half: 1.4, leaves: ['combleafl'], spits: { u: 45.4, y: HALL.y, over: 0.6 } },
  { id: 'combsr1', u: 57.6, y: 5.75, half: 1.45, leaves: ['combleafr'], spits: { u: 60.6, y: HALL.y, over: 0.6 } },
  { id: 'combsr2', u: 55.2, y: 6.7, half: 1.4, leaves: ['combleafr'], spits: { u: 60.6, y: HALL.y, over: 0.6 } },
];
export const bossThings = [
  slowDef(DEN, STANDS.right, HALL.y),
  leaf('comb', GREAT.id, HALL.at, GREAT.y, 43, GREAT.id, GREAT.s),
  leaf('comb', 'combleafl', 35.1, HALL.y + 2.1, 62, undefined, 1.4),
  leaf('comb', 'combleafr', 70.9, HALL.y + 2, 65, undefined, 1.2),
  ...FALLS.map((f) => fall('comb', f)),
];
export const slow = (w: World) => slowOf(w, DEN.id);
/** How many coats it has on; and whether it sleeps. */
export const roundOf = (w: World) => w.flags.combRound ?? 0;
export const isTucked = (w: World) => roundOf(w) >= ROUNDS;
const greatY = (w: World) => GREAT.y + (w.groups[GREAT.id]?.dy ?? 0);
/** Where the wax hangs. */
export const tipOf = (w: World) => greatY(w) - LEAF.h * GREAT.s - 0.35;
/** The wax at the tip: 0 gathers or hangs there, 1 trembles, 2 falls. `y`: its middle; `size`: 0..1. */
export const waxAt = (w: World) => ({
  now: w.flags.combWax ?? 0,
  y: w.flags.combWaxY ?? tipOf(w),
  size: clamp((w.flags.combRipe ?? GATHERS) / GATHERS, 0, 1),
});

/** After clay on the floor; otherwise to the comb, a bite at what shuts it, and back to its bed. */
function wants(w: World, dt: number): Want {
  const b = slow(w);
  if (isTucked(w)) return null;
  let near = Infinity,
    at = 0;
  for (const l of w.chunks) {
    if (l.shell !== 'comb' || l.state !== 'stuck' || l.on === 'wall' || l.on?.startsWith(DEN.id) || l.y > HALL.y + 1.2)
      continue;
    if (l.u < HALL.u0 || l.u > HALL.u1 || Math.abs(l.u - b.u) >= near) continue;
    near = Math.abs(l.u - b.u);
    at = l.u;
  }
  // (what it cannot get at in a good while it forgets about, for a good while)
  const tries = (w.flags.combTries = near < Infinity && b.s !== 'chew' ? (w.flags.combTries ?? 0) + dt : 0);
  if (near < Infinity && tries % 24 < 15) {
    w.flags.combRest = 0;
    const side = Math.sign(at - b.u) || b.dir,
      u = clamp(at - side * 1.7, STANDS.left - 2, STANDS.right + 1.4);
    return { u, dir: (Math.sign(at - b.u) || 1) as 1 | -1 };
  }
  // on its way it always stops where the wax drips: it is warm there
  if (!w.flags.combBasked && Math.abs(b.u - HALL.at) < 2.2) {
    const t = (w.flags.combRest = (w.flags.combRest ?? 0) + (Math.abs(b.u - HALL.at) < 0.1 ? dt : 0));
    if (t > 0.3 && t - dt <= 0.3) sayOf(w, DEN, b)('yawn', 0.7);
    if (t < BASKS[roundOf(w)]) return { u: HALL.at };
    w.flags.combBasked = 1;
    w.flags.combRest = 0;
  }
  const isRight = (w.flags.combSide ?? 1) > 0,
    u = isRight ? STANDS.right : STANDS.left;
  if (Math.abs(b.u - u) < 0.1) {
    const t = (w.flags.combRest = (w.flags.combRest ?? 0) + dt);
    if (isRight && Math.floor(t * 1.5) !== Math.floor((t - dt) * 1.5)) sayOf(w, DEN, b)('bite', 0.6);
    if (t > (isRight ? 3.2 : 1.6)) {
      w.flags.combRest = 0;
      w.flags.combBasked = 0;
      w.flags.combSide = isRight ? -1 : 1;
      sayOf(w, DEN, b)('yawn', 0.7);
    }
  }
  return { u, dir: isRight ? 1 : -1 };
}
const say = (w: World, id: string, y: number, power = 1) =>
  w.events.push({ type: 'wax', id, shell: 'comb', u: HALL.at, y, power });

/** The leaf goes up with every coat, and the wax at its tip. */
function great(w: World, dt: number) {
  const G = w.groups[GREAT.id] ?? (w.groups[GREAT.id] = { du: 0, dy: 0, vu: 0, vy: 0 }),
    to = GREAT.up[roundOf(w)],
    dy = damp(G.dy, to, 2.2, dt);
  G.vy = (dy - G.dy) / dt;
  G.dy = dy;
  const wax = waxAt(w),
    b = slow(w),
    h = w.hero;
  // every blow shakes loose one drop, however long it rings on; and none while the last one falls or the next one gathers
  const struck = (w.things.find((t) => t.def.id === GREAT.id)!.data.struck as number) ?? 0,
    isNew = struck !== (w.flags.combStruck ?? 0) && rings(w, GREAT.id);
  w.flags.combStruck = struck;
  if (wax.now === 0) {
    w.flags.combWaxY = tipOf(w);
    w.flags.combRipe = Math.min(GATHERS, (w.flags.combRipe ?? GATHERS) + dt);
    if (wax.size < 1 || !isNew || isTucked(w)) return;
    w.flags.combWax = 1;
    w.flags.combWaxT = 0;
    say(w, 'swell', wax.y);
  } else if (wax.now === 1) {
    w.flags.combWaxY = tipOf(w);
    if ((w.flags.combWaxT += dt) < TREMBLES) return;
    w.flags.combWax = 2;
    w.flags.combWaxV = 0;
    say(w, 'let go', wax.y);
  } else {
    w.flags.combWaxV += PULLS * dt;
    const y = (w.flags.combWaxY = wax.y - w.flags.combWaxV * dt),
      isUnder = Math.abs(b.u - HALL.at) < CATCH && b.y < y,
      floor = isUnder ? b.y + 1.5 : HALL.y + 0.3;
    // so much wax goes through any ridge
    if (w.ridges.length && y < 7) washRidges(w, 'comb', HALL.at);
    if (y > floor) return;
    w.flags.combWax = 0;
    w.flags.combRipe = 0;
    w.flags.thump = (w.flags.thump ?? 0) + 1;
    say(w, 'plop', floor);
    if (Math.abs(h.u - HALL.at) < 1.3 + T.half * scaleOf(h.size) && h.shell === 'comb' && h.on && h.y < floor + 0.6) {
      // squish. Nothing is lost
      const m = mindOf(w);
      h.squash = 1;
      h.vx = 0;
      m.splatLeft = T.splatTime;
      m.splatFor = 0;
      m.splatPoked = false;
    }
    if (!isUnder) return;
    w.flags.combRound = roundOf(w) + 1;
    w.flags.combSince = w.t;
    if (isTucked(w)) sit(w, DEN, 'sleep', Infinity);
    else sit(w, DEN, 'wax', FREE);
    sayOf(w, DEN, b)('coat', 1);
    w.flags.combTune = 0.001;
  }
}
/** Every coat is a line of a lullaby: the copper hums it by itself, one line longer each time; and while it sleeps, softly, over and over. */
const TUNE = [
  [55, 59, 62],
  [55, 60, 64, 62],
  [55, 59, 62, 67, 64, 62, 59],
];
function sings(w: World, dt: number) {
  const t = w.flags.combTune ?? 0,
    line = TUNE[clamp(roundOf(w), 1, ROUNDS) - 1],
    each = 0.34 + 0.08 * roundOf(w),
    k = Math.floor(t / each);
  if (!t) return;
  w.flags.combTune = t + dt;
  if (k < line.length && Math.floor((t - dt) / each) !== k)
    w.events.push({
      type: 'ring',
      id: 'combtune',
      shell: 'comb',
      u: HALL.at + (k - 1) * 2,
      y: greatY(w),
      n: line[k],
      power: 0.45,
    });
  if (k > line.length + 5) w.flags.combTune = isTucked(w) ? 0.001 : 0;
}
/** The falls begin with the second round. When one begins to run it takes a ridge with it. */
function falls(w: World) {
  const isOn = roundOf(w) === 1 || roundOf(w) === 2;
  for (const f of FALLS) {
    const t = w.things.find((q) => q.def.id === f.id)!;
    if (!isOn) {
      t.data.run = 0;
      t.y = t.def.y - 1000;
    } else if (runs(f, w.t) === 1 && t.data.run !== 1) washRidges(w, 'comb', f.u);
  }
  if (isOn) runWax(w, 'comb', FALLS, []);
}
export function runBoss(w: World, dt: number) {
  // the two small ones hang by the walls, out of the way of any ridge: running into one takes his clay off it again. They ring on for half as long again as elsewhere: there is a good way to go while they do
  for (const t of w.things)
    if (t.def.id === 'combleafl' || t.def.id === 'combleafr') {
      const left = (t.data.left as number) ?? 0;
      if (left > 0.1) t.data.left = left + dt / 3;
    }
  const b = slow(w);
  if (b.s === 'sleep' && !isTucked(w)) b.s = 'stay';
  if (b.s === 'wax' && b.t > b.long) {
    b.s = 'stay';
    b.t = 0;
    sayOf(w, DEN, b)('burp', 0.7);
  }
  // the more wax it has on, the sleepier it is, and the longer it chews
  DEN.savours = [[5, 8, 12][roundOf(w)] ?? 5, 1];
  runSlow(w, DEN, wants(w, dt), dt);
  great(w, dt);
  falls(w);
  sings(w, dt);
  if (isTucked(w) && Math.floor(b.t / 3.7) !== Math.floor((b.t - dt) / 3.7)) sayOf(w, DEN, b)('snore', 0.7);
}
