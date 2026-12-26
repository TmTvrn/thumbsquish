/** The littlest burr. It throws its little hook at him too, and holds on for dear life; it is far too light to hold anybody, so it comes along, hopping behind him on its thread, through the hole and into the nest.
 * It does nothing to him. Pressed flat he slips out of it; then it looks after him, and throws again. */
import type { ThingDef } from '../../core/level';
import type { World } from '../../core/world';
import { groundAt } from '../../rules';

export interface Little {
  u: number;
  y: number;
  vu: number;
  vy: number;
  has: boolean;
  /** Since it threw, or lost him. */ t: number;
}
export const littleThing = (shell: string, u: number, y: number): ThingDef => ({
  id: `${shell}little`,
  kind: 'little',
  shell,
  u,
  y,
});
const LONG = 1.7;
export function littleOf(w: World, shell: string): Little {
  const t = w.things.find((q) => q.def.id === `${shell}little`)!;
  return (t.data.little ??= { u: t.def.u, y: t.def.y, vu: 0, vy: 0, has: false, t: 0 }) as Little;
}
/** `stays`: here it lets go of him and hides (it knows who lives there). */
export function runLittle(w: World, dt: number, shell: string, stays?: number) {
  const h = w.hero,
    l = littleOf(w, shell),
    say = (id: string) => w.events.push({ type: 'gear', id, shell, u: l.u, y: l.y, power: 0.5 });
  if (h.shell !== shell || h.mode === 'lost' || h.mode === 'door') return;
  if (!l.has && l.t === 0 && w.flags.felt_little && Math.abs(h.u - l.u) > 3) {
    // it came through the hole with him
    l.u = h.u - 0.8 * h.face;
    l.y = h.y + 0.3;
    l.has = true;
  }
  l.t += dt;
  const du = h.u - l.u,
    dy = h.y + 0.3 - l.y,
    d = Math.hypot(du, dy);
  if (l.has && (h.squash > 0.98 || (stays !== undefined && h.u > stays) || d > 9)) {
    l.has = false;
    l.t = 0.01;
    if (stays === undefined) delete w.flags.felt_little;
    say('littleoh');
  } else if (!l.has && l.t > 0.8 && d < 3.2 && h.squash < 0.5 && (stays === undefined || h.u < stays - 0.5)) {
    l.has = true;
    l.t = 0.01;
    w.flags.felt_little = 1;
    say('littlegot');
  }
  const under = groundAt(w, shell, l.u, 0.1, l.y - 0.3 + Math.min(0, l.vy * dt), l.y + 0.35),
    isDown = !!under && l.vy <= 0;
  if (l.has && d > LONG) {
    // dragged, head over heels
    const pull = Math.min(1, (d - LONG) * 14 * dt);
    l.u += du * pull;
    if (dy > 0.4) l.y += dy * pull;
    l.vu = h.vx * 0.8;
    if (isDown && Math.abs(h.vx) > 1) l.vy = 2.6;
  }
  if (isDown && l.vy <= 0) {
    l.y = under.y;
    l.vy = 0;
    l.vu *= 1 - Math.min(1, 9 * dt);
  } else {
    l.vy = Math.max(-9, l.vy - 16 * dt);
    l.y += l.vy * dt;
  }
  l.u += l.vu * dt;
  if (l.y < h.y - 12) l.y = h.y + 1;
}
