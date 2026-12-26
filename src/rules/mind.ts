/** What the rules remember between steps and nobody draws: timers, grudges, half-finished moves. A view must not read it; what one needs, sim/index.ts tells. */
import { clamp } from '../core/math';
import { noInput, type Input } from '../core/input';
import type { Block, Ledge, Shell, Spot } from '../core/level';
import type { Ev, Hero, HeroMode, Chunk, World } from '../core/world';
import { WALK, walkR as exactR } from '../core/geometry';
import { T } from './tuning';
import type { Way } from './hero/carried';
import type { Spring } from './hero/spring';

/** What a chunk remembers. Times in seconds. */
export interface ChunkMind {
  /** The block whose side it hangs on. */
  grip: string | null;
  /** How long he has stood on it, on the wall: it peels when that is more than T.wallHold. */
  borneFor: number;
  /** How deep it has settled into wet clay. */
  sunk: number;
  /** Thrown upwards it rises to exactly one place and takes hold there: its own gravity until then (0: an ordinary throw), and the time left. */
  riseGravity: number;
  riseLeft: number;
  /** Mind.pressCount when it landed: only a newer press takes it back in. */
  landedAtPress: number;
  /** On the way home: it sets off after this. */
  delay: number;
  /** Sliding along glaze for so long. */
  slidFor: number;
  /** The falling slip lets it go for this long. */
  slipFree: number;
  /** How far it is from the wall, and how fast that changes. */
  out: number;
  outSpeed: number;
  /** He stands on it and presses: it goes into him wherever it is. */
  atOnce: boolean;
}
/** What he remembers. Times in seconds; "left" counts down, "for" and "age" count up. */
export interface Mind {
  prev: Input;

  // ---- jumping
  /** Seconds left to jump after the ground has gone. */
  coyote: number;
  /** Seconds left in which a jump already pressed still counts, and seconds since it was pressed. */
  jumpBuffer: number;
  jumpAge: number;
  /** Rising with jump held; rising the whole way, held or not. */
  jumping: boolean;
  fullRise: boolean;
  /** Where he left the ground, the highest point since, whether he went up at all, and whether a lip has helped already. */
  jumpedFrom: number;
  highest: number;
  wentUp: boolean;
  lipHelped: boolean;
  /** Sideways speed a moving ledge gave him. */
  borrowedSpeed: number;
  /** Something springy has him; and how long jump may still come after it let go, and what speed that gives. */
  spring: Spring | null;
  lateJump: { t: number; v: number } | null;

  // ---- on the ground
  /** The last side he steered to, and how long ago. */
  steerSide: 1 | -1;
  steerAge: number;
  skidding: boolean;
  /** Going up a step against a block. */
  climbing: boolean;
  /** The picture's feet minus the real ones: small steps are eased. */
  stepLeft: number;
  swimming: boolean;
  /** How long he has worn at a dry ledge, whether it has cracked, and how long a crumbled one stays away. */
  worn: Record<string, number>;
  cracked: Record<string, boolean>;
  crumbled: Record<string, number>;

  // ---- pressing flat
  /** How often he has pressed; how long he has been fully flat; how long letting go is still forgiven. */
  pressCount: number;
  pressedFor: number;
  chargeLeft: number;
  /** Out of the shell for so long that the white has no hold on him yet. */
  warm: number;
  /** Hard, he has hopped to come down with all his weight. */
  stomps: boolean;
  /** He has just gone fully flat (that cracks glaze). */
  fullPress: boolean;
  /** Flat on his face: seconds left and gone, whether a press has cut it short, and seconds left of peeling himself off. */
  splatLeft: number;
  splatFor: number;
  splatPoked: boolean;
  peelLeft: number;
  /** 0..1: how far his head is pushed in after meeting something hard. */
  headDent: number;
  /** A ledge coming down on him: its name, seconds flat (0: not yet), whether one is close; `past` is one that has had its turn. */
  fromAbove: { id: string; t: number; near: boolean; past: string | null };

  // ---- throwing. Aims are -1 down, 0 forward, 1 up
  /** How long throw has been held, and whether this press has done its work already. */
  throwHeld: number;
  throwDone: boolean;
  aimHeld: number;
  /** The aim it is thrown with, and seconds since he began to tear it off (-1: he is not). */
  throwAim: number;
  tearing: number;
  /** Seconds left in which `up` still counts. */
  upRecently: number;

  // ---- the pull
  pulling: boolean;
  ridge: Ledge | null;
  ridgeDir: 1 | -1;
  ridgeShell: Record<string, string>;
  slumping: Record<string, { t: number; depth: number }>;

  // ---- being carried: over an edge, over the rim, up the string
  way: Way | null;
  /** An edge he has let go of: not that one again until he has stood somewhere. */
  letGoOf: string | null;
  /** How long he has lain still where one can pour over. */
  lyingFor: number;

  // ---- holes
  /** Seconds left in which `up` is meant for a hole, and how long it has been held; upLock: it must be let go first. */
  doorWanted: number;
  upHeldFor: number;
  upLock: boolean;
  /** This press has already rattled a shut one. */
  doorRattled: boolean;
  /** The one he is going through, and the one he has come out of and not left yet. */
  door: { to: Spot; from: Spot; id: string } | null;
  doorLock: string | null;

  // ---- everything else
  /** How far he stands out from the wall, and how fast that changes. */
  out: number;
  outSpeed: number;
  /** Where the rules left him: if he is elsewhere, somebody has put him there. */
  lastSpot: Spot;
  wasHeld: boolean;
  /** For chunks and ridges. */
  nextId: number;
  chunks: Map<number, ChunkMind>;
  /** Every ledge and block of the level by name, and how many there were when it was made. */
  items: Map<string, { item: Ledge | Block; shell: string; block: boolean }>;
  itemCount: number;
}
const minds = new WeakMap<World, Mind>();
export const mindOf = (w: World): Mind => minds.get(w)!;
export function newMind(w: World): Mind {
  const m: Mind = {
    prev: noInput(),
    coyote: 0,
    jumpBuffer: 0,
    jumping: false,
    fullRise: false,
    pressedFor: 0,
    chargeLeft: 0,
    jumpedFrom: w.hero.y,
    highest: w.hero.y,
    wentUp: false,
    lipHelped: false,
    borrowedSpeed: 0,
    splatLeft: 0,
    splatFor: 0,
    peelLeft: 0,
    skidding: false,
    climbing: false,
    pressCount: 0,
    stepLeft: 0,
    throwHeld: 0,
    throwDone: false,
    tearing: -1,
    throwAim: 0,
    upRecently: 0,
    aimHeld: 0,
    worn: {},
    cracked: {},
    crumbled: {},
    nextId: 1,
    ridge: null,
    ridgeDir: 1,
    ridgeShell: {},
    slumping: {},
    pulling: false,
    fromAbove: { id: '', t: 0, near: false, past: null },
    jumpAge: 9,
    splatPoked: false,
    fullPress: false,
    warm: 0,
    stomps: false,
    way: null,
    steerSide: 1,
    steerAge: 9,
    letGoOf: null,
    lyingFor: 0,
    headDent: 0,
    wasHeld: false,
    doorWanted: 0,
    upLock: false,
    doorRattled: false,
    door: null,
    doorLock: null,
    upHeldFor: 0,
    out: WALK,
    outSpeed: 0,
    lastSpot: { shell: w.hero.shell, u: w.hero.u, y: w.hero.y },
    swimming: false,
    spring: null,
    lateJump: null,
    chunks: new Map(),
    items: new Map(),
    itemCount: -1,
  };
  minds.set(w, m);
  return m;
}
export const newChunkMind = (): ChunkMind => ({
  grip: null,
  borneFor: 0,
  sunk: 0,
  riseGravity: 0,
  riseLeft: 0,
  landedAtPress: -1,
  delay: 0,
  slidFor: 0,
  slipFree: 0,
  out: WALK,
  outSpeed: 0,
  atOnce: false,
});
/** What `hero.on` and `chunk.on` say for standing on this chunk. */
export const nameOf = (l: Chunk) => `chunk${l.id}`;
export const chunkNamed = (w: World, name: string) => w.chunks.find((l) => nameOf(l) === name);
export const chunkMind = (m: Mind, l: Chunk): ChunkMind => {
  let a = m.chunks.get(l.id);
  if (!a) m.chunks.set(l.id, (a = newChunkMind()));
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
  m.out = WALK;
  m.outSpeed = 0;
  m.highest = m.jumpedFrom = h.y;
  m.stepLeft = 0;
  m.splatLeft = 0;
  m.borrowedSpeed = 0;
  m.ridge = null;
  m.pulling = false;
  m.swimming = false;
  m.way = null;
  m.spring = m.lateJump = null;
  m.lyingFor = 0;
  m.fromAbove = { id: '', t: 0, near: false, past: null };
  rememberSpot(m, h);
}
export function rememberSpot(m: Mind, { shell, u, y }: Spot) {
  m.lastSpot = { shell, u, y };
}
/** Was jump pressed while he could not answer, and is it still meant? */
export const waiting = (m: Mind, i: Input) => m.jumpAge < T.jumpKept || (i.jump && m.jumpAge < 1.2);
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
  if (n !== m.itemCount) {
    m.itemCount = n;
    m.items.clear();
    for (const k in w.level.shells) {
      const s = w.level.shells[k];
      for (const l of s.ledges) m.items.set(l.id, { item: l, shell: k, block: false });
      for (const b of s.blocks) m.items.set(b.id, { item: b, shell: k, block: true });
    }
  }
  return m.items.get(id);
}
/** The moving group a ledge or block rides on, if any. */
export const groupOf = (w: World, id: string | null) => {
  const g = id ? itemOf(w, id)?.item.group : undefined;
  return g ? w.groups[g] : undefined;
};
