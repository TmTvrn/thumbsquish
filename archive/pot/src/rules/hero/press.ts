/** How flat he is: because he presses, because there is no room, because something comes down on him, or because he fell on his face. */
import { clamp } from '../../core/math';
import type { Input } from '../../core/input';
import type { World } from '../../core/world';
import { endPull } from './pull';
import { emit, itemOf, setMode, shellOf, walkR, type Mind } from '../mind';
import { headroom, isGone, topAt } from '../level/space';
import { T, bulkOf, launch } from '../tuning';
import { takeOff } from './walk';
import type { Move } from './body';

/** A ledge coming down on his head presses him flat, for a moment. Then he is up on top of it: one jumps up through ledges, after all. Returns the room it leaves him. */
export function fromAbove(w: World, m: Mind, { half, tall, low, gravity, dt }: Move): number {
  const h = w.hero,
    s = shellOf(w, h.shell),
    falling = m.fromAbove,
    ownGroup = itemOf(w, h.on ?? '')?.item.group;
  let room = Infinity;
  falling.near = false;
  const forget = () => {
    falling.id = '';
    falling.t = 0;
  };
  if (!h.on || m.swimming) forget();
  if (falling.past && (w.groups[itemOf(w, falling.past)?.item.group ?? '']?.vy ?? 0) > -0.05) falling.past = null;
  if (!h.on || m.swimming) return room;
  for (const ledge of s.ledges) {
    const group = ledge.group ? w.groups[ledge.group] : undefined,
      isIt = falling.id === ledge.id;
    if (!group || ledge.group === ownGroup || ledge.id === falling.past || (!isIt && group.vy > -0.05)) continue;
    if (isGone(w, ledge.id)) continue;
    const top = topAt(s, ledge, h.u, (half * 0.45) / walkR(s, h.y), h.y + tall, group);
    if (top === null) {
      if (isIt) forget();
      continue;
    }
    const gap = top - T.shelfThick - h.y;
    if (gap > tall + 1.2 || (gap < low * 0.4 && !isIt)) continue;
    falling.near = true;
    if (gap >= tall) continue;
    if (falling.t === 0) {
      falling.id = ledge.id;
      if (gap > low) {
        room = Math.min(room, gap);
        continue;
      }
      emit(w, 'flattened', h, { id: ledge.id, power: clamp(-group.vy / 4, 0.3, 1) });
    }
    if (falling.id !== ledge.id) continue;
    room = low;
    if ((falling.t += dt) >= T.underTime) {
      if (m.pulling) endPull(w, m);
      h.vy = launch(gravity, Math.max(0.5, top - h.y + 0.35));
      m.splatLeft = 0;
      m.jumping = false;
      m.fullRise = true;
      takeOff(w, m);
      m.lipHelped = true;
      setMode(h, 'air');
      emit(w, 'peel', h, { power: 1, id: ledge.id });
      falling.past = ledge.id;
      forget();
      falling.near = false;
      return Infinity;
    }
  }
  return room;
}

/** Flat on his face after a long fall: he holds it a beat; any press cuts it short. */
export function lieOnFace(w: World, m: Mind, hasPressed: boolean, dt: number) {
  if (m.splatLeft <= 0) return;
  m.splatLeft -= dt;
  m.splatFor += dt;
  m.splatPoked ||= hasPressed;
  if ((m.splatPoked && m.splatFor > 0.05) || !w.hero.on) {
    m.splatLeft = 0;
    m.peelLeft = m.splatPoked ? 0 : T.peelTime;
    emit(w, 'peel', w.hero, { power: 1 });
  } else if (m.splatLeft <= 0) {
    m.peelLeft = T.peelTime;
    emit(w, 'peel', w.hero, { power: 0 });
  }
}

/** With no room to stand he stays flat, whatever is pressed; a mountain of soft clay gives way to a low roof by itself. `under`: the room something coming down leaves him. */
export function pressFlat(w: World, m: Mind, q: Move, under: number) {
  const h = w.hero,
    { half, tall, low, dt, steer } = q,
    isDown = m.splatLeft > 0,
    isSoft = bulkOf(h.size) > 0,
    ahead =
      isSoft && q.wasGrounded && steer
        ? headroom(w, h.shell, h.u + (steer * 0.3) / q.radius, h.y, half - 0.01)
        : Infinity,
    // what he could not get under even flat is a wall, not a low roof
    room = Math.min(headroom(w, h.shell, h.u, h.y, half - 0.01), ahead < low ? Infinity : ahead),
    cannotStand = room < tall && !isSoft,
    before = h.squash;
  if (h.mode === 'slam' && !(h.set > 0)) h.squash = Math.min(0.6, h.squash + 8 * dt);
  else {
    const goesFlat = q.wasGrounded && ((q.input.squash && q.isFree) || cannotStand || isDown),
      rate = goesFlat ? T.pressRate : m.peelLeft > 0 ? -4 : -T.pressRate;
    h.squash = clamp(h.squash + rate * dt, 0, 1);
  }
  h.squash = Math.max(h.squash, clamp((tall - Math.min(room - (isSoft ? 0.03 : 0), under)) / (tall - low), 0, 1));
  m.headDent = Math.max(0, m.headDent - 2.6 * dt);
  if (!q.wasGrounded) h.squash = Math.max(h.squash, m.headDent); // his head has met something hard: it goes in, and comes out again
  if (before < 1 && h.squash >= 1 && !isDown && under === Infinity) {
    m.fullPress = true;
    emit(w, 'squash', h, { power: q.scale, clay: h.onClay ?? undefined });
  }
  if (h.squash >= 1 && q.input.squash && q.wasGrounded) {
    m.pressedFor += dt;
    m.chargeLeft = T.chargeKeeps;
  } else if ((m.chargeLeft -= dt) <= 0) m.pressedFor = 0;
}

/** Any button gone down in this step, or the stick pushed. */
export const hasPressed = (i: Input, before: Input) =>
  (i.jump && !before.jump) ||
  (i.squash && !before.squash) ||
  (i.throw && !before.throw) ||
  (i.call && !before.call) ||
  (Math.abs(i.x) > 0.4 && Math.abs(before.x) <= 0.4);
