/** src/view/pot.ts: the clay world. Puts together the wall, the ledges, what he pulls out of the wall, and the things on it. */
import { damp, type Frame, type World } from '../types';
import type { Stage } from './stage';
import { makeMap, mapOf } from './pot/map';
import { makeWall, wetFix, type Wall } from './pot/wall';
import { WELL } from './clay';
import { Ledges } from './pot/ledges';
import { Things } from './pot/things';
import { Ridges } from './pot/ridges';

export { relief } from './pot/map';

export function createPotView(stage: Stage, w: World) {
  const walls: Record<string, Wall> = {}, ledges: Record<string, Ledges> = {};
  for (const s of Object.values(w.level.shells)) {
    if (!s.flat) { const wall = (walls[s.id] = makeWall(makeMap(stage.renderer, w.level, s))); stage.pot.add(wall.mesh); if (wall.rim) stage.pot.add(wall.rim); }
    const l = (ledges[s.id] = new Ledges(s, w)); for (const c of l.meshes) (s.flat ? stage.scene : stage.pot).add(c.mesh);
  }
  const things = new Things(stage, w), ridges = Object.values(w.level.shells).filter((s) => !s.flat && s.bands.length).map((s) => new Ridges(s, mapOf(s), (m) => stage.pot.add(m)));
  let tier = 0, grown = 0, wob = 0, shine = 0;
  return {
    update(w: World, f: Frame) {
      if (stage.level() !== tier) { const had = tier === 2, now = (tier = stage.level()) === 2; if (had !== now) things.lean(now); } // on the lightest step only big things throw a shadow
      const at = w.level.shells[f.cam.shell], rate = f.dt > 0 ? (w.grow - grown) / f.dt : 0; grown = w.grow; wob = damp(wob, Math.min(1, rate * 14) * 0.07, 3, f.dt); shine = damp(shine, w.grow > 0 ? 1 : 0, 1.5, f.dt); wetFix.k.value = shine;
      for (const id in ledges) {
        const s = w.level.shells[id], on = s.flat ? Math.abs(f.cam.y - (s.ledges[0]?.path[0][1] ?? 0)) < 14 || at === s : at.flat ? s.side > 0 : at === s, wall = walls[id];
        if (wall) { wall.mesh.visible = on; if (wall.rim) wall.rim.visible = on; if (on) wall.update(f.cam, w.grow, wob, f.t); }
        if (on) ledges[id].update(w, f); else for (const c of ledges[id].meshes) c.mesh.visible = false;
      }
      WELL.y.value = f.cam.y; WELL.a.value = f.cam.a; WELL.t.value = f.t; things.update(w, f); for (const r of ridges) r.update(w, f);
    },
  };
}
