/**
 * Burrs: balls of hooks that want to hold something. One eye, one hooked ball on a long thread.
 *   It sees what moves: a pinch of clay before anything else, then wool that drifts past, then him. Whoever stands still it does not see (unless he wears wool: that it would know anywhere), nor what is behind a stone.
 *   It aims (its hook swings, a line of dots), stops moving its aim a moment before it throws, and throws where he will be if he goes on like that. Flat on the ground he is under it.
 *   What it has, it draws in and hugs, and does not like: clay it spits out again.
 *   Him it holds. Pressing flat slips him out at once; wriggling squeezes him out, a pinch at a time.
 *   In a coat of wool it is the wool the hook sticks in: he runs on with its thread behind him, and once round the burr that thread is round it too (`tied`). Out of the coat, and it keeps that, as a wig.
 *   Two of them (`mate`) after the same pinch: their threads are knotted for good.
 */
import type { Chunk, World } from '../../core/world';
import type { ThingDef } from '../../core/level';
import type { Input } from '../../core/input';
import { clamp } from '../../core/math';
import { blockAt, groundAt, heightOf } from '../../rules';
import { mindOf, setMode } from '../../rules/mind';
import { isRound, shed } from '../../rules/hero/fluff';
import { breathOf, type Gust } from './rules';

type At = { u: number; y: number };
export interface Burr extends At {
  id: string;
  /** How big it is, and how far its hook flies. */
  r: number;
  reach: number;
  /** How it throws him off after it has hugged him: sideways, up. */
  fling: [number, number];
  /** It takes a pinch off him while it does (unless it is one that he may use to get up). */
  isKind?: boolean;
  /** It sees him even when he stands still. */
  isKeen?: boolean;
  /** The one whose thread its own gets knotted with. */
  mate?: string;
  /** How long it aims, if it is not like the others. */
  aims?: number | ((w: World) => number);
  /** It is not there yet, or no longer: it does nothing. */
  isOff?(w: World): boolean;
  /** Where he is now it does not mind him. */
  minds?(w: World): boolean;
}
export type Phase =
  | 'rest'
  | 'aim'
  | 'fly'
  | 'stuck' // the hook sits in the ground, or in a stone
  | 'grip' // it has something, and has not noticed yet
  | 'drag'
  | 'chew'
  | 'hold' // him
  | 'hug'
  | 'snag' // his wool
  | 'reel' // home with it, whatever is on it
  | 'look' // where has it gone?
  | 'tied';
export interface BurrMind {
  phase: Phase;
  t: number;
  hook: At;
  /** Where it aims, and whether that is settled. */
  to: At;
  locked: boolean;
  /** What it is after, and what it has: 'him', 'wool', a chunk's name or a puff's. */
  sees: string | null;
  got: string | null;
  /** Him it has not seen moving for so long; or he strains at its thread for so long. */
  still: number;
  /** How far round it the thread goes, in radians, and the side he was on a moment ago. */
  turn: number;
  side: number;
  presses: number;
  was: Input | null;
  /** How many coats of wool it has taken off him. */
  wig: number;
}
export const BURR = {
  aims: 0.85,
  /** So long before it throws its aim no longer moves. */ locks: 0.32,
  flies: 15,
  /** How fast it draws him in, at first and then. */ pulls: [1.2, 3] as const,
  /** The same, of one that is his way up. */ lifts: [1.6, 5] as const,
  chews: 2.4,
  hugs: 0.75,
  /** Standing still this long, he is not there. */ still: 0.2,
  /** So far round it, and it is tied. */ lap: 4.8,
  /** Pulling at the end of its thread for so long tears the wool off him. */ strains: 0.9,
};
export const aimsOf = (w: World, b: Burr) => (typeof b.aims === 'function' ? b.aims(w) : (b.aims ?? BURR.aims));
export const burrThing = (shell: string, b: Burr): ThingDef => ({ id: b.id, kind: 'burr', shell, u: b.u, y: b.y });
const fresh = (b: Burr): BurrMind => ({
  phase: 'rest',
  t: 0,
  hook: { u: b.u, y: b.y },
  to: { u: b.u, y: b.y },
  locked: false,
  sees: null,
  got: null,
  still: 0,
  turn: 0,
  side: 0,
  presses: 0,
  was: null,
  wig: 0,
});
/** What this one has in mind (kept with its thing, so a new round forgets it). */
export function burrOf(w: World, b: Burr): BurrMind {
  const t = w.things.find((q) => q.def.id === b.id)!;
  return (t.data.burr ??= fresh(b)) as BurrMind;
}

// ---- wool that a breath blows along
export interface Puffs {
  id: string;
  gust: Gust;
  n: number;
  y: number;
}
const DRIFT = 5.4;
/** Those that are on their way now. */
export function puffsOf(w: World, p: Puffs): (At & { id: string })[] {
  const { gust: g } = p,
    since = w.t - g.at,
    breath = Math.floor(since / g.period),
    q = since - breath * g.period,
    all: (At & { id: string })[] = [];
  for (let k = 0; k < p.n; k++) {
    const x = DRIFT * (q - 0.15 - k * 0.42),
      id = `${p.id}-${k}`;
    if (x < 0 || x > g.u1 - g.u0 || w.flags[id] === breath + 1) continue;
    all.push({ id, u: g.x > 0 ? g.u0 + x : g.u1 - x, y: p.y + 0.9 * Math.sin(k * 2.3) + 0.35 * Math.sin(q * 3 + k) });
  }
  return all;
}
const eat = (w: World, p: Puffs, id: string) => (w.flags[id] = Math.floor((w.t - p.gust.at) / p.gust.period) + 1);

const gapOf = (a: At, b: At) => Math.hypot(a.u - b.u, a.y - b.y);
/** Something hard between the two: a block, or ground seen from above. (Through a net one sees, and throws.) */
export function isHidden(w: World, shell: string, a: At, b: At): boolean {
  const [hi, lo] = a.y > b.y ? [a, b] : [b, a],
    n = Math.ceil(gapOf(a, b) / 0.25);
  for (let k = 1; k <= n; k++) {
    const u = hi.u + ((lo.u - hi.u) * k) / n,
      y = hi.y + ((lo.y - hi.y) * k) / n;
    if (meets(w, shell, u, y, (hi.y - lo.y) / n)) return true;
  }
  return false;
}
/** What the hook would stick in here, coming down by `fell`. */
function meets(w: World, shell: string, u: number, y: number, fell: number): boolean {
  if (blockAt(w, shell, u, y - 0.05, 0.05, 0.1)) return true;
  if (fell <= 0) return false;
  const g = groundAt(w, shell, u, 0.02, y, y + fell);
  if (!g || g.id.startsWith('chunk')) return false;
  // between threads there is room for a hook, and to look through
  const look = w.level.shells[shell].ledges.find((l) => l.id === g.id)?.look;
  return look !== 'net' && look !== 'thread';
}
const nameOfChunk = (l: Chunk) => `chunk${l.id}`;
/** Clay it has had in its mouth: nobody wants that again until it has been in him. */
const tasted = new WeakSet<Chunk>();
const middle = (w: World): At => ({ u: w.hero.u, y: w.hero.y + 0.5 * heightOf(w) });
const canBeHad = (w: World) => !['held', 'lost', 'door'].includes(w.hero.mode) && w.hero.safe <= 0;
const moves = (w: World) => Math.abs(w.hero.vx) > 0.5 || (!w.hero.on && Math.abs(w.hero.vy) > 0.5);

/** Everything the burrs of one place do in a step. */
export function runBurrs(w: World, dt: number, shell: string, burrs: Burr[], puffs: Puffs[] = []) {
  const h = w.hero,
    isBack = w.events.some((e) => e.type === 'back');
  if (h.shell !== shell || isBack) {
    for (const b of burrs) {
      const m = burrOf(w, b);
      if (m.phase === 'rest' || m.phase === 'tied') continue;
      letGo(w, m);
      go(m, 'rest');
      m.hook = { u: b.u, y: b.y };
    }
    return;
  }
  for (const b of burrs) if (!b.isOff?.(w)) one(w, dt, shell, b, burrOf(w, b), burrs, puffs);
}
function go(m: BurrMind, phase: Phase) {
  m.phase = phase;
  m.t = 0;
}
const chunkOf = (w: World, name: string | null) => w.chunks.find((l) => nameOfChunk(l) === name);
function letGo(w: World, m: BurrMind) {
  const l = chunkOf(w, m.got);
  if (l?.state === 'taken') Object.assign(l, { state: 'fly', t: 0, on: null, vx: 0, vy: 0 });
  m.got = m.sees = null;
}

function one(w: World, dt: number, shell: string, b: Burr, m: BurrMind, burrs: Burr[], puffs: Puffs[]) {
  const h = w.hero,
    say = (id: string, power = 1) =>
      w.events.push({ type: 'gear', id, shell, u: b.u, y: b.y, power, n: b.r > 1.5 ? 1 : undefined }),
    home = { u: b.u, y: b.y },
    clay = (name: string | null) => chunkOf(w, name),
    puff = (name: string | null) => puffs.flatMap((p) => puffsOf(w, p)).find((q) => q.id === name),
    sees = (at: At) => gapOf(at, b) < b.reach && !isHidden(w, shell, home, at);
  /** What is most worth having just now. */
  const best = (): string | null => {
    for (const l of w.chunks)
      if (l.shell === shell && (l.state === 'fly' || (l.state === 'stuck' && l.t < 0.5)) && !tasted.has(l) && sees(l))
        return nameOfChunk(l);
    for (const p of puffs) for (const q of puffsOf(w, p)) if (sees(q)) return q.id;
    return canBeHad(w) && (b.minds?.(w) ?? true) && (b.isKeen || isRound(w) || moves(w)) && sees(middle(w))
      ? 'him'
      : null;
  };
  const rank = (name: string | null) => (!name ? 0 : name === 'him' ? 1 : name.startsWith('chunk') ? 3 : 2);
  const towards = (at: At, speed: number) => {
    const d = gapOf(at, m.hook) || 1,
      k = Math.min(1, (speed * dt) / d);
    m.hook.u += (at.u - m.hook.u) * k;
    m.hook.y += (at.y - m.hook.y) * k;
    return d * (1 - k);
  };
  m.t += dt;
  switch (m.phase) {
    case 'rest': {
      m.hook = { ...home };
      if (m.t < 0.6) return;
      const it = best();
      if (!it) return;
      m.sees = it;
      m.locked = false;
      m.still = 0;
      go(m, 'aim');
      say('burrsee');
      return;
    }
    case 'aim': {
      const aims = aimsOf(w, b);
      if (m.locked && m.sees === 'him') {
        // up to the last moment he can stop, and is not there
        m.still = b.isKeen || isRound(w) || moves(w) ? 0 : m.still + dt;
        if (m.still > BURR.still) {
          say('burrhm', 0.6);
          return go(m, 'look');
        }
      }
      if (!m.locked) {
        const it = best();
        if (rank(it) > rank(m.sees)) {
          m.sees = it;
          m.t = Math.min(m.t, 0.3);
        }
        if (m.sees === 'him') {
          m.still = it === 'him' ? 0 : m.still + dt;
          m.to = middle(w);
          if (m.still > BURR.still) {
            say('burrhm', 0.6);
            return go(m, 'look');
          }
        } else {
          const at = clay(m.sees) ?? puff(m.sees);
          if (!at || gapOf(at, b) > b.reach + 1) {
            say('burrhm', 0.6);
            return go(m, 'look');
          }
          m.to = { u: at.u, y: at.y };
        }
        if (m.t > aims - BURR.locks) {
          m.locked = true;
          if (m.sees === 'him') {
            // where he will be, unless that is in a wall
            const then = { u: m.to.u + h.vx * (BURR.locks + gapOf(m.to, b) / BURR.flies) * 0.85, y: m.to.y };
            if (!isHidden(w, shell, home, then)) m.to = then;
          }
          say('burrlock');
        }
      }
      if (m.t < aims) return;
      m.hook = { ...home };
      say('burrthrow');
      return go(m, 'fly');
    }
    case 'fly': {
      const l = clay(m.sees),
        q = puff(m.sees),
        it = l && l.state !== 'home' ? l : q,
        was = { ...m.hook };
      if (it) m.to = { u: it.u, y: it.y };
      // (one that is his way up does not miss him)
      else if (b.isKind && m.sees === 'him' && canBeHad(w)) m.to = middle(w);
      // past where it aimed it flies on, a little
      const d = gapOf(m.to, b) || 1,
        far = it ? d : Math.min(b.reach + 1, d + 1.1),
        end = { u: b.u + ((m.to.u - b.u) * far) / d, y: b.y + ((m.to.y - b.y) * far) / d },
        left = towards(end, BURR.flies);
      if (l && gapOf(l, m.hook) < 0.4) {
        const other = burrs.find((o) => o.id === b.mate),
          om = other && burrOf(w, other);
        if (l.state === 'taken') {
          if (om?.got !== m.sees) return go(m, 'reel');
          // both of them have it: neither ever gets it, nor its thread back
          letGo(w, om);
          tasted.add(l);
          m.sees = null;
          om.hook = { ...m.hook };
          go(om, 'tied');
          go(m, 'tied');
          return say('burrknot');
        }
        m.got = m.sees;
        Object.assign(l, { state: 'taken', vx: 0, vy: 0, on: null });
        say('burrgot', 0.6);
        return go(m, 'grip');
      }
      if (q && gapOf(q, m.hook) < 0.4) {
        eat(
          w,
          puffs.find((p) => q.id.startsWith(`${p.id}-`))!,
          q.id,
        );
        m.got = 'puff';
        say('burrgot', 0.5);
        return go(m, 'grip');
      }
      // (after something else, it flies past him)
      if (m.sees === 'him' && canBeHad(w) && touches(w, m.hook)) {
        if (isRound(w)) {
          m.turn = m.still = 0;
          m.side = Math.atan2(h.y + 0.5 - b.y, h.u - b.u);
          say('burrgot');
          return go(m, 'snag');
        }
        setMode(h, 'held');
        h.act = 'caught';
        h.on = null;
        h.vx = h.vy = 0;
        m.presses = 0;
        m.was = { ...mindOf(w).prev };
        say('burrgot');
        w.events.push({ type: 'gear', id: 'caught', shell, u: h.u, y: h.y, power: 1 });
        return go(m, 'hold');
      }
      if (!it && meets(w, shell, m.hook.u, m.hook.y, was.y - m.hook.y)) {
        say('burrstuck', 0.7);
        return go(m, 'stuck');
      }
      if (left < 0.05 && !it) go(m, 'reel');
      return;
    }
    case 'stuck':
      if (m.t > 0.6) go(m, 'reel');
      return;
    case 'grip': {
      const l = clay(m.got),
        other = burrs.find((o) => o.id === b.mate),
        om = other && burrOf(w, other);
      if (l) Object.assign(l, { u: m.hook.u, y: m.hook.y });
      // its mate is after the same: it holds on to it
      if (om && l && ['aim', 'fly'].includes(om.phase) && om.sees === m.got && m.t < 2) return;
      if (m.t > 0.25) go(m, 'drag');
      return;
    }
    case 'drag': {
      const l = clay(m.got),
        left = towards(home, 6.5);
      if (l) Object.assign(l, { u: m.hook.u, y: m.hook.y });
      if (left > b.r) return;
      say('burrhug', 0.6);
      return go(m, 'chew');
    }
    case 'chew': {
      const l = clay(m.got);
      if (l) Object.assign(l, { u: b.u, y: b.y - 0.2 });
      if (m.t < BURR.chews) return;
      if (l) {
        tasted.add(l);
        letGo(w, m);
        l.vx = 2 * Math.sign(h.u - b.u || 1);
        l.vy = 3;
      }
      m.got = m.sees = null;
      say('burrspit', 0.6);
      return go(m, 'rest');
    }
    case 'hold':
      return hold(w, dt, b, m, say, towards);
    case 'hug': {
      if (h.mode !== 'held') return go(m, 'reel');
      h.squash = 0.55 + 0.45 * Math.sin(m.t * 26);
      if (m.t < BURR.hugs) return;
      if (!b.isKind) squeeze(w, b);
      free(w, b.fling);
      say('burrspit');
      return go(m, 'rest');
    }
    case 'snag':
      return snag(w, dt, b, m, say);
    case 'reel':
      if (towards(home, 12) > 0.1) return;
      if (m.got !== 'wool') return go(m, 'rest');
      m.wig++;
      say('burrhug', 0.8);
      return go(m, 'chew');
    case 'look':
      if (m.t > 0.7) go(m, 'rest');
      return;
    case 'tied':
      return;
  }
}
/** Does the hook touch him? Flat, he lies under it. (Wool sticks out all round him: there it finds hold sooner.) */
function touches(w: World, at: At): boolean {
  const h = w.hero,
    more = isRound(w) ? 0.45 : 0;
  return Math.abs(at.u - h.u) < 0.62 + more && at.y > h.y - 0.2 - more && at.y < h.y + heightOf(w) + 0.12 + more;
}
/** Out of its hold, with this speed. */
function free(w: World, [vx, vy]: [number, number] = [0, 0]) {
  const h = w.hero,
    m = mindOf(w);
  setMode(h, 'air');
  h.act = null;
  h.on = null;
  h.vx = vx;
  h.vy = vy;
  h.safe = 0.9;
  m.jumping = false;
  m.fullRise = vy > 0;
  m.jumpedFrom = m.highest = h.y;
}
/** A pinch of him gets out between its hooks before he does. */
function squeeze(w: World, b: Burr) {
  const h = w.hero;
  if (h.size <= 1) return;
  h.size--;
  const l: Chunk = {
    id: mindOf(w).nextId++,
    shell: h.shell,
    u: h.u,
    y: h.y + 0.2,
    r: h.r,
    vx: 2.4 * (h.size % 2 ? 1 : -1),
    vy: 2.5,
    state: 'fly',
    t: 0,
    on: null,
  };
  tasted.add(l);
  w.chunks.push(l);
  w.events.push({ type: 'tear', shell: h.shell, u: h.u, y: h.y, n: h.size, id: b.id });
}
type Tell = (id: string, power?: number) => void;
function hold(w: World, dt: number, b: Burr, m: BurrMind, say: Tell, towards: (at: At, speed: number) => number) {
  const h = w.hero,
    now = mindOf(w).prev,
    was = m.was ?? now,
    [slow, fast] = b.isKind ? BURR.lifts : BURR.pulls,
    // one that is his way up holds him better, and first of all: he wriggles before he knows
    more = b.isKind ? 2 : 1;
  m.was = { ...now };
  if (h.mode !== 'held') return go(m, 'reel');
  if (now.squash && !was.squash && (!b.isKind || m.t > 0.8)) {
    // flat, he is thinner than any hook
    h.squash = 1;
    free(w);
    say('burrslip', 0.8);
    return go(m, 'reel');
  }
  const wriggles =
    (now.jump && !was.jump) ||
    (now.throw && !was.throw) ||
    (now.call && !was.call) ||
    (Math.abs(now.x) > 0.4 && Math.sign(now.x) !== (Math.abs(was.x) > 0.4 ? Math.sign(was.x) : 0));
  if (wriggles) {
    m.presses++;
    say('burrwriggle', 0.6);
    if (m.presses % (2 * more) === 0) squeeze(w, b);
    if (m.presses >= 6 * more) {
      free(w, [0, 2]);
      say('burrslip', 0.8);
      return go(m, 'reel');
    }
  }
  h.squash = 0.25 + 0.2 * Math.sin(m.t * 19);
  const left = towards(b, slow + (fast - slow) * clamp((m.t - 0.5) / 0.7, 0, 1));
  h.u = m.hook.u;
  h.y = m.hook.y - 0.5 * heightOf(w);
  h.vx = h.vy = 0;
  if (left > b.r + 0.35) return;
  say('burrhug');
  go(m, 'hug');
}
function snag(w: World, dt: number, b: Burr, m: BurrMind, say: Tell) {
  const h = w.hero,
    at = middle(w);
  m.hook = at;
  if (!isRound(w) || h.mode === 'lost' || h.mode === 'door') {
    // he has left it his coat
    m.got = 'wool';
    return go(m, 'reel');
  }
  const side = Math.atan2(at.y - b.y, at.u - b.u),
    turned = ((side - m.side + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  m.side = side;
  const before = Math.floor(Math.abs(m.turn) / 1.3);
  m.turn += turned;
  if (Math.floor(Math.abs(m.turn) / 1.3) > before) say('burrwind', 0.3 + 0.1 * before);
  if (Math.abs(m.turn) > BURR.lap) {
    // (his coat he keeps: that is how he comes down softly)
    m.hook = { u: b.u, y: b.y };
    m.got = null;
    say('burrtied');
    return go(m, 'tied');
  }
  // the end of its thread
  const long = b.reach + 1.5,
    d = gapOf(at, b);
  if (d > long) {
    const over = d - long,
      du = (at.u - b.u) / d;
    // he strains at it: the wool gives
    m.still += dt;
    if (over > 0.8 || m.still > BURR.strains) {
      shed(w, 'press');
      return;
    }
    if (!blockAt(w, h.shell, h.u - du * Math.min(over, 6 * dt), h.y + 0.05, 0.3, 0.5))
      h.u -= du * Math.min(over, 6 * dt);
    if (h.vx * du > 0) h.vx = 0;
  } else m.still = Math.max(0, m.still - dt);
}
/** How far the breath that blows these is: for whoever waits for it. */
export const isBlowing = (w: World, p: Puffs) => breathOf(p.gust, w.t).power > 0.5;
