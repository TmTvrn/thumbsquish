/** src/view/cast.ts: everybody else: the offcuts, Finial, the child's thumb. (CAST's.) */
import { Group } from 'three/webgpu';
import { wrap, type Frame, type World } from '../types';
import { delta, place, wallAngle, walkR } from '../geom';
import { LIGHT, type Stage } from './stage';
import { createFinial } from '../cast/finial';
import { createCrust } from '../cast/crust';
import { createCutout } from '../cast/cutout';
import { createSlice } from '../cast/slice';
import { createThumb } from '../cast/thumb';
import { cl, type Mode } from '../cast/act';

const WHO = { crust: createCrust, cutout: createCutout, slice: createSlice };

export async function createCast(stage: Stage, w: World) {
  const f0 = w.t, seats: ((w: World, f: Frame) => void)[] = [];
  for (const t of w.things) {
    const root = new Group(), k = t.def.s ?? 1; root.visible = false; let home: Group | null = null;
    /** Puts the root where the thing is, turned `yaw` away from straight out of the wall. Returns how far round the pot it is from the camera. */
    const seat = (yaw: number, r?: number) => { const s = w.level.shells[t.shell], parent = (s.flat ? stage.scene : stage.pot) as Group; if (home !== parent) { home = parent; parent.add(root); } root.position.set(...place(s, t.u, t.y, r ?? walkR(s, t.y))); root.rotation.set(0, (s.flat ? 0 : wallAngle(s, t.u) + (s.side < 0 ? Math.PI : 0)) + yaw, 0); root.scale.setScalar(k); const off = s.flat ? 0 : wrap(wallAngle(s, t.u) - stage.cam.a); root.visible = stage.cam.shell === t.shell && Math.abs(off) < 2 && Math.abs(stage.cam.y - t.y) < stage.cam.view; return off; };
    if (t.def.kind === 'friend') {
      const a = (WHO[t.def.who as keyof typeof WHO] ?? createCrust)(), LX = 0.3; root.add(a.root); let beat = -1, mode = '', since = 0, own = 0, lx = 0, ly = 0, vx = 0, vy = 0, pu = t.u, py = t.y, pt = f0;
      seats.push((w, f) => {
        const s = w.level.shells[t.shell], h = w.hero, R = s.flat ? 1 : walkR(s, t.y), dx = delta(s, h.u, t.u) * R, dy = h.y + 0.5 - (t.y + 0.55), same = h.shell === t.shell, far = same ? Math.hypot(dx, dy) : 99; since += f.dt; own += f.dt;
        const now: Mode = (t.data.mode as Mode) ?? (t.on >= 1 ? (own > 3 && mode === 'gift' ? 'glad' : mode === 'glad' ? 'glad' : 'gift') : far < 3.4 ? 'see' : 'need'); // somebody has to say what he is doing; until they do, this will
        const off = seat(0); if (now !== mode) { mode = now; own = 0; beat = -1; } if (!root.visible) return; root.rotation.y -= cl(off, -1.2, 1.2) * 0.45; // they face out of the picture a little, like anyone being looked at
        if (f.beat === beat && f.dt > 0) return; const dt = Math.max(1e-3, w.t - pt); if (w.t !== pt) { vx = (delta(s, t.u, pu) * R) / dt; vy = (t.y - py) / dt; if (Math.hypot(vx, vy) > 40) vx = vy = 0; } pu = t.u; py = t.y; pt = w.t; beat = f.beat;
        lx = same ? cl(dx / 1.6, -1, 1) : 0; ly = same ? cl(dy / 1.4, -1, 1) : 0; a.pose({ mode: mode as Mode, t: Math.max(own, t.t), beat: f.beat, since: Math.min(0.2, since), lookX: lx, lookY: ly, far, vx, vy, given: t.on >= 1 && mode !== 'need' && mode !== 'see', light: 0.35 + 0.65 * LIGHT.fill }); since = 0; void LX;
      });
    } else if (t.def.kind === 'thumb') {
      let it: ReturnType<typeof createThumb> | null = null; // made when it is first needed: nobody sees it before the very end
      seats.push((w, f) => { const mode = String(t.data.mode ?? ''); if (t.on <= 0.001 && !mode) { root.visible = false; return; } seat(0); if (!root.visible) return; if (!it) { it = createThumb(); root.add(it.root); } it.pose(t.on, mode || 'down', f.t, f.beat, LIGHT.key.color, w.dawn); });
    } else if (t.def.kind === 'finial') {
      const she = createFinial(); root.add(she.root); let yaw = 0, was = '';
      seats.push((w, f) => {
        const here = `${t.shell}${t.u.toFixed(3)}${t.y.toFixed(2)}`, off = seat(yaw); if (here !== was || Math.abs(off) > 1.75) { was = here; const s = w.level.shells[t.shell]; yaw = Math.max(-0.55, Math.min(0.55, delta(s, w.hero.u, t.u) * (s.flat ? 0.2 : 0.6))); seat(yaw); } // she is always facing the way you will come
        if (t.data.gone) root.visible = false; if (!root.visible) return; she.light(LIGHT.key.color, LIGHT.rim.color, 0.35 + 0.65 * LIGHT.fill); she.eyes(Number(t.data.eyes ?? 0)); she.wobble(Number(t.data.wobble ?? 0), f.t);
      });
    }
  }
  return { update(w: World, f: Frame) { for (const s of seats) s(w, f); } };
}
