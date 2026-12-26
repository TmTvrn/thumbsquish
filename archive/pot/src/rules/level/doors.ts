/** Holes in the wall: `up` in front of one takes him through. `up` also takes him from the rim into the pot, and up a string of tags. */
import type { Door, Spot } from '../../core/level';
import type { Input } from '../../core/input';
import type { World } from '../../core/world';
import { delta, isOpen } from '../../core/geometry';
import { T } from '../tuning';
import { arrive, emit, setMode, shellOf, waiting, type Mind } from '../mind';
import { near } from './space';
import { takeString } from '../hero/carried';

/** Going in, and out again: seconds each. */
const INWARDS = 0.42;
/** So high above the foot of a hole he still flies into it. */
const OVER = 2.2;
/** Glazed this far he cannot. */
const SET = 0.98;

/** One step of going through: to its middle, then out of the other end. */
export function throughDoor(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero,
    asked = waiting(m, i);
  if (h.modeT <= INWARDS && m.door) {
    const here = m.door.from;
    h.u += delta(shellOf(w, h.shell), here.u, h.u) * (1 - Math.exp(-9 * dt));
    return;
  }
  if (m.door) {
    Object.assign(h, {
      shell: m.door.to.shell,
      u: m.door.to.u,
      y: m.door.to.y + 0.02,
      vx: 0,
      vy: 0,
      on: null,
      onClay: null,
      squash: 0,
    });
    m.doorLock = m.door.id;
    m.door = null;
    h.modeT = 0.43;
    arrive(m, h);
    m.out = -0.35;
    emit(w, 'doorOut', h, { id: m.doorLock });
  }
  if (h.modeT > (asked ? 0.55 : 0.8)) {
    setMode(h, 'air');
    if (asked) m.jumpBuffer = T.jumpBuffer;
  } // who is in a hurry is out sooner, and jumps
}

function enter(w: World, m: Mind, id: string, to: Spot, from: Spot) {
  const h = w.hero;
  m.door = { to, from, id };
  m.doorWanted = 0;
  if (h.set > 0) h.set = h.glaze = 0; // out of his shell he slips through
  setMode(h, 'door');
  h.vx = h.vy = 0;
  h.on = null;
  h.aim = null;
  m.splatLeft = 0;
  m.pulling = false;
  m.ridge = null;
  emit(w, 'door', h, { id });
}

/** Is he asking for a hole, and is there one? */
export function runDoors(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero,
    isAble = h.mode !== 'door' && h.mode !== 'lost' && h.mode !== 'held' && !m.way,
    isUp = i.y > 0.5 && !i.throw && m.upRecently > 0 && m.tearing < 0;
  m.upHeldFor = isUp ? m.upHeldFor + dt : 0;
  if (i.y < 0.3) m.upLock = false;
  if (isUp && isAble) m.doorWanted = T.doorWish;
  else if (i.throw || m.tearing >= 0 || !isAble) m.doorWanted = 0;
  else m.doorWanted = Math.max(0, m.doorWanted - dt);
  if (m.doorWanted <= 0) m.doorRattled = false;
  /** A touch too early still counts, a throw upwards does not. */
  const asksFor = (seconds: number) => !m.upLock && (isUp ? m.upHeldFor > seconds : m.doorWanted > 0);

  // from anywhere on the rim he can leap into the pot
  const mouth = w.level.doors.find((d) => d.id === 'mouth');
  if (
    mouth &&
    isAble &&
    h.on === 'rim' &&
    h.shell === mouth.a.shell &&
    h.mode !== 'hurt' &&
    h.glaze < SET &&
    m.doorLock !== mouth.id &&
    !w.flags.finale &&
    (!mouth.flag || w.flags[mouth.flag]) &&
    asksFor(0.05)
  )
    enter(w, m, mouth.id, mouth.b, { shell: h.shell, u: h.u, y: h.y });
  for (const d of w.level.doors) {
    const end = endBeside(w, m, d);
    if (!end) continue;
    if (!d.auto && isAble && h.on && m.doorLock === d.id && i.y < 0.3) {
      // up must be let go before the hole takes him back
      m.doorLock = null;
      m.doorWanted = 0;
    }
    if (!isAble || m.door || h.mode === 'hurt' || m.doorLock === d.id || (h.glaze >= SET && !h.set)) continue;
    if (!isOpen(w, d)) {
      if (m.doorWanted > 0 && !m.doorRattled && !m.upLock) {
        m.doorRattled = true;
        emit(w, 'shut', end, { id: d.id });
      }
    } else if (d.auto || asksFor(0.05)) {
      enter(w, m, d.id, end === d.a ? d.b : d.a, end);
      break;
    }
  }
  const mayClimb =
    isAble && h.on && !['hurt', 'door'].includes(h.mode) && !m.door && !m.swimming && h.glaze < SET && !w.flags.finale;
  if (!mayClimb || w.flags.ask || !asksFor(0.12)) return;
  const tag = w.things.find((t) => t.def.id === 'check-pan');
  if (tag && near(w, h, tag, T.doorR)) takeString(w, m, tag);
}
/** The end of this hole that he stands at. Well away from both, it is no longer the one he has just come out of. */
function endBeside(w: World, m: Mind, d: Door): Spot | null {
  const h = w.hero,
    reach = d.auto ? d.r : Math.max(d.r, T.doorR),
    isBeside = (at: Spot) => near(w, h, at, reach) && Math.abs(h.y - at.y) < Math.max(0.8, d.r);
  if (isBeside(d.a)) return d.a;
  // the way on takes him out of the air too: nobody hops over it and stands behind it
  if (d.auto && !h.on && m.doorLock !== d.id && near(w, h, d.a, reach) && h.y > d.a.y && h.y < d.a.y + OVER) return d.a;
  if (d.id !== 'mouth' && isBeside(d.b)) return d.b;
  if (m.doorLock === d.id && !near(w, h, d.a, reach * 1.3) && !near(w, h, d.b, reach * 1.3)) m.doorLock = null;
  return null;
}
