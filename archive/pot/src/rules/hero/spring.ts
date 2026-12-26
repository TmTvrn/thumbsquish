/** Things that throw him up. One rule for all of them, the old good one: land on it and it gives him back a little; hold jump while it does, and it gives him back everything.
 * The hold may begin before he lands, while he is sinking in, or a moment after he has left it. */
import { clamp, damp } from '../../core/math';
import type { Input } from '../../core/input';
import type { World } from '../../core/world';
import { blockAt } from '../level/space';
import { gravityFor, jumpOf, launch, scaleOf, T, bulkOf } from '../tuning';
import { emit, setMode, shellOf, walkR, type Mind } from '../mind';

export interface Spring {
  id: string;
  t: number;
  /** where its top was, and where he is told it is now */ y0: number;
  deep: number;
  hard: number;
  slam: boolean;
  vx: number;
  /** how high it throws him: just landed, and with jump held */ low: number;
  high: number;
}
/** He has come down on something springy. `deep`: how far he sinks in with jump held. */
export function springOn(w: World, m: Mind, id: string, y: number, low: number, high: number, deep: number) {
  const h = w.hero,
    small = 1 - 0.38 * bulkOf(h.size);
  m.spring = {
    id,
    t: 0,
    y0: y,
    deep,
    hard: 0,
    slam: h.mode === 'slam',
    vx: h.vx,
    low: low * small,
    high: high * small,
  };
  emit(w, 'dip', { shell: h.shell, u: h.u, y }, { id, power: clamp(-h.vy / T.maxFall, 0.3, 1) });
  h.y = y;
  h.vy = 0;
  m.jumping = m.fullRise = false;
  m.lateJump = null;
  setMode(h, 'flat');
}
/** While he is down in it: sinks, waits an instant at the bottom, and off. */
export function springing(w: World, m: Mind, i: Input, dt: number) {
  const h = w.hero,
    q = m.spring!,
    S = T.springy,
    /** held, or tapped in time: while he is in it, or a moment before he landed */ held =
      i.jump || m.jumpAge < q.t + T.jumpBuffer;
  q.t += dt;
  q.hard = damp(q.hard, held ? 1 : 0.45, 22, dt);
  const T1 = held ? S.long : S.short,
    p = clamp(q.t / (T1 * 0.72), 0, 1),
    x = Math.abs(i.x) > 0.2 ? clamp(i.x, -1, 1) : 0;
  if (x) h.face = x > 0 ? 1 : -1;
  h.y = q.y0 - q.deep * q.hard * Math.sin((p * Math.PI) / 2);
  h.squash = Math.max(h.squash, p * (0.55 + 0.45 * q.hard));
  const du = (x * 0.9 * dt) / walkR(shellOf(w, h.shell), h.y);
  if (!blockAt(w, h.shell, h.u + du, h.y + 0.1, T.half * scaleOf(h.size) * 0.9, 0.3)) h.u += du;
  h.vx = x * 0.9;
  h.vy = 0;
  h.on = null;
  m.highest = h.y;
  if (q.t < T1) return;
  const g = gravityFor(jumpOf(h.size)),
    high = held ? q.high * (q.slam ? 1.12 : 1) : q.slam ? (q.low + q.high) / 2 : q.low,
    up = q.y0 - h.y;
  h.vy = launch(g, high + up);
  h.vx = x ? x * Math.max(Math.abs(q.vx), 3.6) : q.vx * 0.5;
  m.spring = null;
  m.fullRise = true;
  m.jumping = held;
  m.jumpBuffer = m.coyote = 0;
  m.jumpAge = 9;
  m.jumpedFrom = m.highest = h.y;
  m.wentUp = true;
  m.lipHelped = false;
  m.lateJump = held ? null : { t: S.late, v: launch(g, q.high * 0.92) };
  h.squash = 0.35;
  setMode(h, 'air');
  for (const t of w.things)
    if (t.def.id === q.id) {
      t.t = 0;
      t.on = 1;
    }
  emit(w, 'bounce', { shell: h.shell, u: h.u, y: q.y0 }, { id: q.id, power: held ? 1 : 0.45 });
}
/** Pressed a hair too late: it still counts. */
export function lateSpring(w: World, m: Mind, i: Input, dt: number) {
  if (!m.lateJump) return;
  m.lateJump.t -= dt;
  if (m.lateJump.t <= 0 || w.hero.on || w.hero.vy <= 0) {
    m.lateJump = null;
    return;
  }
  if (i.jump && !m.prev.jump) {
    w.hero.vy = m.lateJump.v;
    m.jumping = m.fullRise = true;
    m.jumpBuffer = 0;
    m.lateJump = null;
    emit(w, 'bounce', w.hero, { id: 'late', power: 1 });
  }
}
