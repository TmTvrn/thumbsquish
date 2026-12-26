/** The clay world. Puts together the wall, the ledges, what he pulls out of the wall, and the things on it. */
import { damp } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import type { PotStage } from './stage';
import { makeMap, mapOf } from './map';
import { makeWall, wetFix, type Wall } from './wall';
import { FROST, WELL } from '../../render/clay';
import { wallR } from '../../core/geometry';
import { Ledges } from './ledges';
import { Things } from './things';
import { Ridges } from './ridges';

export { relief } from './map';

export function createPotView(stage: PotStage, w: World) {
  const walls: Record<string, Wall> = {},
    ledges: Record<string, Ledges> = {};
  for (const s of Object.values(w.level.shells)) {
    if (!s.flat) {
      const wall = (walls[s.id] = makeWall(makeMap(stage.renderer, w.level, s)));
      stage.pot.add(wall.mesh);
      if (wall.rim) stage.pot.add(wall.rim);
    }
    const l = (ledges[s.id] = new Ledges(s, w));
    for (const c of l.meshes) (s.flat ? stage.scene : stage.pot).add(c.mesh);
    if (l.extra) stage.pot.add(l.extra);
  }
  const things = new Things(stage, w),
    ridges = Object.values(w.level.shells)
      .filter((s) => !s.flat && s.bands.length)
      .map((s) => new Ridges(s, mapOf(s), (m) => stage.pot.add(m)));
  let tier = 0,
    grown = 0,
    wob = 0,
    shine = 0;
  return {
    update(w: World, f: Frame) {
      if (stage.level() !== tier) {
        const had = tier === 2,
          now = (tier = stage.level()) === 2;
        if (had !== now) things.lean(now);
      } // on the lightest step only big things throw a shadow
      const at = w.level.shells[f.cam.shell],
        rate = f.dt > 0 ? (w.grow - grown) / f.dt : 0;
      grown = w.grow;
      wob = damp(wob, Math.min(1, rate * 14) * 0.07, 3, f.dt);
      shine = damp(shine, w.grow > 0 ? 1 : 0, 1.5, f.dt);
      wetFix.k.value = shine;
      for (const id in ledges) {
        const s = w.level.shells[id],
          on = s.flat
            ? Math.abs(f.cam.y - (s.ledges[0]?.path[0][1] ?? 0)) < 14 || at === s
            : at.flat
              ? s.side > 0
              : at === s,
          wall = walls[id];
        if (wall) {
          wall.mesh.visible = on;
          if (wall.rim) wall.rim.visible = on;
          if (on) wall.update(f.cam, w.grow, wob, f.t);
        }
        if (on) ledges[id].update(w, f);
        else for (const c of ledges[id].meshes) c.mesh.visible = false;
        if (ledges[id].extra) ledges[id].extra!.visible = on;
      }
      for (const side of [1, -1]) {
        const F = side > 0 ? FROST.out : FROST.in,
          t = w.things.find(
            (q) => q.def.kind === 'finial' && w.level.shells[q.shell].side === side && !w.level.shells[q.shell].flat,
          ),
          r = t ? Number(t.data.frost ?? 0) : 0,
          v = F.at.value;
        if (t && r > 0) {
          v.x = t.u * side;
          v.y = t.y;
          F.R.value = wallR(w.level.shells[t.shell], t.y) + side * 0.3;
        }
        v.z = r;
        v.w = r >= v.w || !f.dt ? r : Math.max(r, damp(v.w, r, 1.3, f.dt));
      }
      WELL.y.value = f.cam.y;
      WELL.a.value = f.cam.a;
      WELL.t.value = f.t;
      things.update(w, f);
      for (const r of ridges) r.update(w, f);
    },
  };
}
