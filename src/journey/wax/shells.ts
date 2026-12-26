/**
 * Shells that sleep near the copper leaves. While their leaf rings one gapes, and its lip is a step. When the ring dies away it yawns, and then it shuts:
 * whoever is still on it is chewed for a moment, does not taste good, and is spat out: back to where he came from, or, some of them, much higher.
 * Nothing is lost by it, and clay that lay there comes home.
 */
import type { Ledge } from '../../core/level';
import type { World } from '../../core/world';
import { clamp, damp } from '../../core/math';
import { goHome } from '../../rules/clay/chunks';
import { mindOf, setMode } from '../../rules/mind';
import { gravityFor, jumpOf, T } from '../../rules/tuning';
import { ringLeft } from './leaf';

export interface ShellDef {
  id: string;
  u: number;
  y: number;
  /** half the width of its lip */ half: number;
  /** all of these have to ring */ leaves: string[];
  /** where whoever it chewed comes down */ spits: { u: number; y: number; over?: number };
  /** once woken it stays awake, and shuts only on him */ wakes?: boolean;
}
/** How long before the end it yawns; how long it takes to open; how long it chews. */
export const YAWN = 1.1,
  OPENS = 0.3,
  CHEWS = 1;
const FAR = -70;
export const lip = (s: ShellDef): Ledge => ({
  id: s.id,
  group: s.id,
  path: [
    [s.u - s.half, s.y],
    [s.u + s.half, s.y],
  ],
  depth: 2,
  clay: 'firm',
  look: 'own',
});
/** 0 shut .. 1 wide open, for the picture; and whether it is about to shut, or has somebody in its mouth. */
export const openOf = (w: World, id: string) => w.flags[`open-${id}`] ?? 0;
export const yawns = (w: World, id: string) => !!w.flags[`yawn-${id}`];
export const chewing = (w: World, id: string) => (w.flags[`chew-${id}`] ?? 0) > 0;

/** Up and over, so that he comes down there. His own weight counts, so it works with any number of pinches. */
export function throwOver(w: World, to: ShellDef['spits']) {
  const h = w.hero,
    m = mindOf(w),
    g = gravityFor(jumpOf(h.size)),
    top = Math.max(h.y, to.y) + (to.over ?? 1.4),
    up = Math.sqrt((2 * (top - h.y)) / g),
    down = Math.sqrt((2 * (top - to.y)) / (g * T.gravityDown)),
    vx = ((to.u - h.u) / (up + down)) * 1.1;
  setMode(h, 'air');
  Object.assign(h, { on: null, onClay: null, squash: 0.3, vx, vy: g * up, face: vx < 0 ? -1 : 1, act: null });
  m.borrowedSpeed = vx;
  m.fullRise = true;
  m.jumping = m.lipHelped = false;
  m.jumpedFrom = m.highest = h.y;
  m.wentUp = true;
  m.jumpBuffer = m.coyote = 0;
}
export function runShells(w: World, shell: string, all: ShellDef[], dt: number) {
  const h = w.hero,
    say = (s: ShellDef, id: string, power = 0.8) => w.events.push({ type: 'wax', id, shell, u: s.u, y: s.y, power });
  for (const s of all) {
    const G = w.groups[s.id],
      key = (k: string) => `${k}-${s.id}`,
      left = Math.min(...s.leaves.map((l) => ringLeft(w, l)));
    if (!G) continue;
    if (s.wakes && left > 0 && !w.flags[key('awake')]) w.flags[key('awake')] = 1;
    const chew = w.flags[key('chew')] ?? 0;
    if (chew > 0) {
      // in there with him
      const t = chew + dt,
        nibble = Math.floor(t * 6) % 2;
      w.flags[key('chew')] = t;
      w.flags[key('open')] = 0.12 * nibble;
      h.mode = 'held';
      h.vx = h.vy = 0;
      h.squash = 0.5 + 0.4 * nibble;
      h.u = damp(h.u, s.u, 12, dt);
      h.y = damp(h.y, s.y + 0.05, 12, dt);
      if (Math.floor(t * 3) !== Math.floor(chew * 3)) say(s, 'chew');
      if (t < CHEWS) continue;
      w.flags[key('chew')] = 0;
      w.flags[key('open')] = 0.8;
      say(s, 'spit', 1);
      throwOver(w, s.spits);
      continue;
    }
    const wants = s.wakes ? !!w.flags[key('awake')] : left > 0,
      was = w.flags[key('open')] ?? 0,
      stood = w.flags[key('stood')] ?? 0,
      isOn = h.shell === shell && h.on === s.id;
    // one that is awake waits until he is well in
    const inside = s.wakes && isOn && Math.abs(h.u - s.u) < s.half * 0.85;
    w.flags[key('stood')] = inside ? stood + dt : 0;
    const open = clamp(was + (wants ? dt / OPENS : -dt / 0.18), 0, 1);
    if (wants && was === 0) say(s, 'gape');
    w.flags[key('open')] = open;
    const yawn = s.wakes ? inside : wants && left < YAWN;
    if (yawn && !w.flags[key('yawn')]) say(s, 'yawn');
    w.flags[key('yawn')] = yawn ? 1 : 0;
    const shuts = s.wakes ? stood > 0.45 : !wants && was > 0 && G.dy === 0;
    if (shuts) {
      say(s, 'shut');
      for (const l of w.chunks) if (l.state === 'stuck' && l.on === s.id) goHome(mindOf(w), l, 0);
      if (isOn && h.mode !== 'lost' && h.mode !== 'door') {
        w.flags[key('chew')] = 0.001;
        h.on = null;
        h.act = null;
        setMode(h, 'held');
        if (s.wakes) continue;
      }
    }
    // the lip bears him as soon as it is nearly out, and until it shuts
    G.vu = G.vy = 0;
    G.dy = wants && (open > 0.6 || G.dy === 0) ? 0 : FAR;
  }
}
