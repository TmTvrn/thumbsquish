/** src/sim/mind.ts: what the rules remember between steps and nobody draws: timers, grudges, half-finished moves. */
import {
  clamp,
  noInput,
  type Block,
  type Ev,
  type Hero,
  type HeroMode,
  type Input,
  type Ledge,
  type Lump,
  type Shell,
  type Spot,
  type World,
} from '../types';
import { WALK, walkR as exactR } from '../geom';
import { T } from './tune';
import type { Way } from './ways';
import type { Spring } from './spring';

/** What a lump remembers. grip: the block it hangs on. g, end: its own gravity and the seconds left while it flies up to take hold. mark: his press when it landed. */
export interface LumpMind {
  grip: string | null;
  bear: number;
  sink: number;
  g: number;
  end: number;
  mark: number;
  delay: number;
  slide: number;
  /** this long the falling slip lets it go */ dry: number;
  o: number;
  ov: number;
  seen: number;
}
export interface Mind {
  prev: Input;
  coyote: number;
  buffer: number;
  jumping: boolean;
  bounce: boolean;
  charge: number;
  grace: number;
  /** Where this jump began, the highest point since, whether a lip has helped already, and what a moving ledge gave him. */
  fromY: number;
  peak: number;
  rose: boolean;
  helped: boolean;
  carry: number;
  splat: number;
  splatT: number;
  peel: number;
  skid: boolean;
  climbing: boolean;
  pressN: number;
  /** The picture's feet minus the real ones: small steps are eased. */
  step: number;
  groundY: number;
  hold: number;
  called: boolean;
  tear: number;
  aimY: number;
  upT: number;
  aimUp: number;
  standing: Record<string, number>;
  cracked: Record<string, boolean>;
  gone: Record<string, number>;
  nextId: number;
  ridge: Ledge | null;
  ridgeDir: 1 | -1;
  ridgeShell: Record<string, string>;
  slump: Record<string, { t: number; depth: number }>;
  pulling: boolean;
  /** A ledge coming down on him: its name, seconds flat (0: not yet), whether one is close; `past` is one that has had its turn. */
  over: { id: string; t: number; near: boolean; past: string | null };
  /** seconds a jump press has waited for him to be able to answer */ kept: number;
  poke: boolean;
  cracks: boolean;
  /** He is being carried: over an edge, over the rim, up the string. leanX, leanT: the last side he steered to, and how long ago. noHaul: an edge he has let go of. */
  way: Way | null;
  leanX: 1 | -1;
  leanT: number;
  noHaul: string | null;
  down: number;
  dent: number;
  held: boolean;
  /** `up` meant for a door: seconds it still counts. upLock: it must be let go first. shut: has this press already rattled a shut door? */
  wish: number;
  upLock: boolean;
  shut: boolean;
  door: { to: Spot; from: Spot; id: string } | null;
  doorLock: string | null;
  upHeld: number;
  /** How far he stands out from the wall, and how fast that changes. */
  o: number;
  ov: number;
  at: Spot;
  swimming: boolean;
  /** Something springy has him. late: jump may still come. */
  spring: Spring | null;
  late: { t: number; v: number } | null;
  lumps: Map<number, LumpMind>;
  index: Map<string, { item: Ledge | Block; shell: string; block: boolean }>;
  count: number;
}
const minds = new WeakMap<World, Mind>();
export const mindOf = (w: World): Mind => minds.get(w)!;
export function newMind(w: World): Mind {
  const m: Mind = {
    prev: noInput(),
    coyote: 0,
    buffer: 0,
    jumping: false,
    bounce: false,
    charge: 0,
    grace: 0,
    fromY: w.hero.y,
    peak: w.hero.y,
    rose: false,
    helped: false,
    carry: 0,
    splat: 0,
    splatT: 0,
    peel: 0,
    skid: false,
    climbing: false,
    pressN: 0,
    step: 0,
    groundY: w.hero.y,
    hold: 0,
    called: false,
    tear: -1,
    aimY: 0,
    upT: 0,
    aimUp: 0,
    standing: {},
    cracked: {},
    gone: {},
    nextId: 1,
    ridge: null,
    ridgeDir: 1,
    ridgeShell: {},
    slump: {},
    pulling: false,
    over: { id: '', t: 0, near: false, past: null },
    kept: 9,
    poke: false,
    cracks: false,
    way: null,
    leanX: 1,
    leanT: 9,
    noHaul: null,
    down: 0,
    dent: 0,
    held: false,
    wish: 0,
    upLock: false,
    shut: false,
    door: null,
    doorLock: null,
    upHeld: 0,
    o: WALK,
    ov: 0,
    at: { shell: w.hero.shell, u: w.hero.u, y: w.hero.y },
    swimming: false,
    spring: null,
    late: null,
    lumps: new Map(),
    index: new Map(),
    count: -1,
  };
  minds.set(w, m);
  return m;
}
export const lumpMind = (m: Mind, l: Lump): LumpMind => {
  let a = m.lumps.get(l.id);
  if (!a)
    m.lumps.set(
      l.id,
      (a = {
        grip: null,
        bear: 0,
        sink: 0,
        g: 0,
        end: 0,
        mark: -1,
        delay: 0,
        slide: 0,
        dry: 0,
        o: WALK,
        ov: 0,
        seen: 0,
      }),
    );
  return a;
};

export const emit = (w: World, type: Ev['type'], at: Spot, more: Partial<Ev> = {}) => {
  w.events.push({ type, shell: at.shell, u: at.u, y: at.y, ...more });
};
export const setMode = (h: Hero, m: HeroMode) => {
  if (h.mode !== m) {
    h.mode = m;
    h.modeT = 0;
  }
};
/** He is simply somewhere else now: no arc, no long fall, no half-finished move. */
export function arrive(m: Mind, h: Hero) {
  m.o = WALK;
  m.ov = 0;
  m.peak = m.fromY = h.y;
  m.step = 0;
  m.splat = 0;
  m.carry = 0;
  m.ridge = null;
  m.pulling = false;
  m.swimming = false;
  m.way = null;
  m.spring = m.late = null;
  m.down = 0;
  m.over = { id: '', t: 0, near: false, past: null };
  m.at.shell = h.shell;
  m.at.u = h.u;
  m.at.y = h.y;
}
/** Was jump pressed while he could not answer, and is it still meant? */
export const waiting = (m: Mind, i: Input) => m.kept < T.kept || (i.jump && m.kept < 1.2);
const radii = new WeakMap<Shell, { y0: number; r: Float64Array }>();
/** geom.walkR from a table (a hundredth of a finger's width apart): asked for many hundred times a step. */
export function walkR(s: Shell, y: number): number {
  if (s.flat) return 1;
  let t = radii.get(s);
  if (!t) {
    const p = s.profile,
      y0 = p[0][0],
      n = Math.ceil((p[p.length - 1][0] - y0) / 0.02) + 2;
    radii.set(s, (t = { y0, r: Float64Array.from({ length: n }, (_, i) => exactR(s, y0 + i * 0.02)) }));
  }
  const f = clamp((y - t.y0) / 0.02, 0, t.r.length - 1.001),
    i = Math.floor(f);
  return t.r[i] + (t.r[i + 1] - t.r[i]) * (f - i);
}
export const shellOf = (w: World, id: string): Shell => w.level.shells[id];

/** The ledge or block with this name (the level's own; ridges are looked up in world.ridges). */
export function itemOf(w: World, id: string) {
  const m = mindOf(w);
  let n = 0;
  for (const k in w.level.shells) n += w.level.shells[k].ledges.length + w.level.shells[k].blocks.length;
  if (n !== m.count) {
    m.count = n;
    m.index.clear();
    for (const k in w.level.shells) {
      const s = w.level.shells[k];
      for (const l of s.ledges) m.index.set(l.id, { item: l, shell: k, block: false });
      for (const b of s.blocks) m.index.set(b.id, { item: b, shell: k, block: true });
    }
  }
  return m.index.get(id);
}
/** The moving group a ledge or block rides on, if any. */
export const groupOf = (w: World, id: string | null) => {
  const g = id ? itemOf(w, id)?.item.group : undefined;
  return g ? w.groups[g] : undefined;
};
