/** Springy things on the ground: caps, jellies. */
import type { World } from '../../core/world';
import { mindOf } from '../../rules/mind';
import { gravityFor, jumpOf, launch } from '../../rules/tuning';

export interface Cap {
  id: string;
  u: number;
  /** its top */ y: number;
  group?: string;
}
/** He walks at a cap instead of jumping on it: its soft edge flips him up, and he comes down on top. So he learns what it is without being told. Flat, he slips by below. */
export function edgeOfCap(w: World, shell: string, caps: readonly Cap[]) {
  const h = w.hero;
  if (h.shell !== shell || h.mode !== 'ground' || !h.on || Math.abs(h.vx) < 0.8) return;
  for (const c of caps) {
    const G = c.group ? w.groups[c.group] : undefined,
      du = c.u + (G?.du ?? 0) - h.u,
      up = c.y + (G?.dy ?? 0) - h.y;
    if (Math.abs(du) > 0.95 || Math.abs(du) < 0.4 || du * h.vx < 0 || up < 0.3 || up > 0.95) continue;
    const m = mindOf(w);
    h.on = null;
    h.mode = 'air';
    h.vy = launch(gravityFor(jumpOf(h.size)), up + 0.45);
    h.vx = Math.sign(du) * Math.min(Math.abs(h.vx), 2.6);
    m.jumping = false;
    m.fullRise = true;
    w.events.push({ type: 'bounce', id: c.id, shell, u: h.u, y: h.y, power: 0.3 });
    return;
  }
}
