/**
 * The rules. No DOM, no Math.random, fixed steps: the same level and the same inputs replay the same.
 *   createWorld(level) -> World;  step(world, input) moves it on by DT;  world.events fills up for whoever is watching.
 * tune: the numbers.  mind: what is remembered.  space: what is where.
 * hero: one step of moving him, with press, walk, air, pull (ridges), spring; standout: his arc round shelves, for the picture.  ways: the rules carry him.
 * clay: his hand on it, with throw, flight, chunks.  things: gadgets.  doors: holes.  trouble: knocks, glaze, coming back.
 */
import { clamp } from '../core/math';
import type { Hero, Thing, World } from '../core/world';
import type { Input } from '../core/input';
import type { Level } from '../core/level';
import { delta } from '../core/geometry';
import { DT, POT_RULES, T, speedOf } from './tuning';
import { arrive, groupOf, mindOf, newMind, rememberSpot, shellOf, walkR, type Mind } from './mind';
import { moveHero } from './hero';
import { standOut } from './hero/standout';
import { moveChunks } from './clay/chunks';
import { sinkRidges } from './hero/pull';
import { carry } from './hero/carried';
import { throughDoor } from './level/doors';
import { moveGroups, runThings } from './level/things';
import { comeBack, frost, regrow } from './hero/trouble';

export { DT } from './tuning';
export { shellOf } from './mind';
export { groundAt, blockAt, isGone, near } from './level/space';
export { springOn } from './hero/spring';
export { weightAt } from './level/things';
export { hurt, frosted } from './hero/trouble';
export { whiteAt } from './hero/set';
export { aimPath } from './clay/throw';
export { heightOf } from './hero/body';

export function createWorld(level: Level): World {
  const s = level.start,
    { pinches } = level.rules ?? POT_RULES;
  const hero: Hero = {
    ...s,
    r: walkR(level.shells[s.shell], s.y),
    vx: 0,
    vy: 0,
    face: 1,
    mode: 'air',
    modeT: 0,
    size: pinches,
    max: pinches,
    squash: 0,
    on: null,
    onClay: null,
    slope: 0,
    wall: 0,
    aim: null,
    wind: 0,
    safe: 0,
    look: null,
    glaze: 0,
    set: 0,
    act: null,
  };
  const w: World = {
    t: 0,
    level,
    hero,
    chunks: [],
    ridges: [],
    groups: {},
    flags: {},
    clay: {},
    grow: 0,
    spin: 0.15,
    front: null,
    shot: null,
    dawn: 0,
    check: { ...s },
    prints: [],
    friends: [],
    events: [],
    things: level.things.map((def): Thing => ({ def, shell: def.shell, u: def.u, y: def.y, on: 0, t: 0, data: {} })),
  };
  for (const sh of Object.values(level.shells))
    for (const g of [...sh.ledges, ...sh.blocks]) if (g.group) w.groups[g.group] ??= { du: 0, dy: 0, vu: 0, vy: 0 };
  newMind(w);
  return w;
}

export function step(w: World, input: Input, dt = DT): void {
  const m = mindOf(w),
    h = w.hero;
  noticeMove(w, m);
  w.t += dt;
  h.modeT += dt;
  h.safe = Math.max(0, h.safe - dt);
  m.jumpBuffer = Math.max(0, m.jumpBuffer - dt);
  m.coyote = Math.max(0, m.coyote - dt);
  m.jumpAge = input.jump && !m.prev.jump ? 0 : m.jumpAge + dt;
  regrow(w, m, dt);
  moveGroups(w, dt);
  sinkRidges(w, m, dt);
  if (m.way && ['held', 'lost', 'door', 'hurt'].includes(h.mode)) m.way = null;
  if (h.mode === 'lost') {
    if (h.modeT > 0.9) comeBack(w, m);
  } else if (h.mode === 'door') throughDoor(w, m, input, dt);
  else if (h.mode === 'held') holdStill(w, m, dt);
  else if (m.way) carry(w, m, input, dt);
  else moveHero(w, m, input, dt);
  moveChunks(w, m, dt);
  runThings(w, m, input, dt);
  frost(w, m, dt);
  rememberSpot(m, h);
  const held = h.mode === 'held';
  w.level.script?.(w, dt);
  if ((held || m.wasHeld) && (h.mode === 'ground' || h.mode === 'air')) {
    // a scene has let go of him: what the player is doing counts at once
    if (h.on && Math.abs(h.vx) < 0.01 && Math.abs(input.x) > 0.2) {
      h.vx = clamp(input.x, -1, 1) * speedOf(h.size) * (input.squash ? 0.3 : 1);
      h.face = input.x > 0 ? 1 : -1;
    }
    if (m.jumpAge < T.freed) m.jumpBuffer = T.jumpBuffer;
    m.throwDone = true;
  }
  m.wasHeld = h.mode === 'held';
  noticeMove(w, m);
  standOut(w, m, dt);
  Object.assign(m.prev, input);
}
/** The story has him; the ground still carries him. */
function holdStill(w: World, m: Mind, dt: number) {
  const h = w.hero;
  const g = groupOf(w, h.on);
  if (g) {
    h.u += g.vu * dt;
    h.y += g.vy * dt;
  }
  h.aim = null;
  m.tearing = -1;
  m.splatLeft = 0;
  m.pulling = false;
  m.ridge = null;
  m.highest = h.y;
  m.throwDone = true;
}
/** Somebody else (the story, a tool) has put him somewhere new: no arc, no long fall, just there. */
function noticeMove(w: World, m: Mind) {
  const h = w.hero,
    last = m.lastSpot,
    s = shellOf(w, h.shell),
    isNear =
      last.shell === h.shell && Math.abs(h.y - last.y) < 0.6 && Math.abs(delta(s, h.u, last.u)) * walkR(s, h.y) < 0.6;
  if (!isNear) arrive(m, h);
}

/** 0..1: how close a dry ledge or block is to giving way; for `chunk<id>`, how close a step on the wall is to peeling off. */
export const strain = (w: World, id: string): number => {
  const m = mindOf(w);
  if (id.startsWith('chunk')) return clamp((m.chunks.get(Number(id.slice(4)))?.borneFor ?? 0) / T.wallHold.firm, 0, 1);
  return clamp((m.worn[id] ?? 0) / T.crumbleTime, 0, 1);
};
/** 0..1: he lies there after a long fall. 1 just landed, 0 up again. Pressing anything ends it early. */
export const splatOf = (w: World): number => clamp(mindOf(w).splatLeft / T.splatTime, 0, 1);
/** Is he floating, with only his eyes above the water? */
export const swimming = (w: World): boolean => mindOf(w).swimming;
/** 0..1: how ready he is to spring: pressed flat and wound up. */
export const wound = (w: World): number => clamp(mindOf(w).pressedFor / T.chargeTime, 0, 1);
