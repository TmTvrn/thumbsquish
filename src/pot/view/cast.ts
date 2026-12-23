/** Everybody else: the offcuts, Finial, the child's thumb, and who else is up at night. */
import { Group } from 'three/webgpu';
import { wrap } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { delta, place, wallAngle, walkR } from '../../core/geometry';
import { LIGHT, type Stage } from '../../render/stage';
import { createFinial } from '../cast/finial';
import { createCrust } from '../cast/crust';
import { createCutout } from '../cast/cutout';
import { createSlice } from '../cast/slice';
import { createThumb } from '../cast/thumb';
import { createLife } from '../cast/life';
import { cl, type Cue, type Mode } from '../cast/act';

const WHO = { crust: createCrust, cutout: createCutout, slice: createSlice };

export async function createCast(stage: Stage, w: World) {
  const f0 = w.t,
    seats: ((w: World, f: Frame) => void)[] = [];
  for (const t of w.things) {
    if (!['friend', 'thumb', 'finial'].includes(t.def.kind)) continue;
    const root = new Group(),
      k = t.def.s ?? 1;
    root.visible = false;
    root.scale.setScalar(k);
    let home = (w.level.shells[t.shell].flat ? stage.scene : stage.pot) as Group;
    home.add(root); // there from the start, so that the warm-up finds everybody
    /** Puts the root where the thing is, turned `yaw` away from straight out of the wall. Returns how far round the pot it is from the camera. */
    const seat = (yaw: number) => {
      const s = w.level.shells[t.shell],
        c = stage.cam,
        off = s.flat ? 0 : wrap(wallAngle(s, t.u) - c.a),
        side = s.flat ? t.u - c.a : Math.sin(off) * walkR(s, t.y),
        wide = c.view * 0.5 * stage.camera.aspect;
      root.visible =
        c.shell === t.shell &&
        Math.abs(off) < (s.side > 0 ? 1.75 : 2) &&
        Math.abs(side) < wide * (s.side < 0 ? 1.4 : 1) + 1.5 * k &&
        Math.abs(c.y - t.y - 0.4) < c.view * 0.56 + 1.4 * k;
      if (!root.visible) return off; // nobody acts for an empty house
      const parent = (s.flat ? stage.scene : stage.pot) as Group;
      if (home !== parent) {
        home = parent;
        parent.add(root);
      }
      const at = place(s, t.u, t.y, walkR(s, t.y));
      root.position.set(at[0], at[1], at[2]);
      root.rotation.set(0, (s.flat ? 0 : wallAngle(s, t.u) + (s.side < 0 ? Math.PI : 0)) + yaw, 0);
      return off;
    };
    if (t.def.kind === 'friend') {
      const a = (WHO[t.def.who as keyof typeof WHO] ?? createCrust)();
      root.add(a.root);
      let beat = -1,
        mode = '',
        since = 0,
        own = 0,
        pu = t.u,
        py = t.y,
        pt = f0,
        hello = 0;
      const q: Cue = {
        mode: 'need',
        t: 0,
        beat: 0,
        since: 0,
        lookX: 0,
        lookY: 0,
        far: 99,
        vx: 0,
        vy: 0,
        given: false,
        light: 1,
        level: false,
      };
      seats.push((w, f) => {
        const s = w.level.shells[t.shell],
          h = w.hero,
          R = s.flat ? 1 : walkR(s, t.y),
          dx = delta(s, h.u, t.u) * R,
          dy = h.y + 0.5 - (t.y + 0.55),
          same = h.shell === t.shell,
          far = same ? Math.hypot(dx, dy) : 99;
        since += f.dt;
        own += f.dt;
        let now: Mode =
          (t.data.mode as Mode) ??
          (t.on >= 1
            ? own > 3 && mode === 'gift'
              ? 'glad'
              : mode === 'glad'
                ? 'glad'
                : 'gift'
            : far < 3.4
              ? 'see'
              : 'need'); // somebody has to say what he is doing; until they do, this will
        if (now === 'idle') {
          if (far < 3.2 && !hello) hello = 0.01;
          else if (far > 6) hello = 0;
          if (hello > 0 && hello < 4.4) {
            hello += f.dt;
            now = 'glad';
          }
        } // there he is!
        const off = seat(0);
        if (now !== mode) {
          mode = now;
          own = 0;
          beat = -1;
        }
        if (!root.visible) return;
        root.rotation.y -= cl(off, -1.2, 1.2) * 0.45; // they face out of the picture a little, like anyone being looked at
        if (f.beat === beat && f.dt > 0) return;
        const dt = Math.max(1e-3, w.t - pt);
        if (w.t !== pt) {
          q.vx = (delta(s, t.u, pu) * R) / dt;
          q.vy = (t.y - py) / dt;
          if (Math.hypot(q.vx, q.vy) > 40) q.vx = q.vy = 0;
        }
        pu = t.u;
        py = t.y;
        pt = w.t;
        beat = f.beat;
        q.mode = now;
        q.t = hello && now === 'glad' ? own : Math.max(own, t.t);
        q.beat = f.beat;
        q.since = Math.min(0.2, since);
        q.far = far;
        q.level = same && Math.abs(dy) < 1.8;
        q.given = t.on >= 1 && now !== 'need' && now !== 'see';
        q.light = 0.35 + 0.65 * LIGHT.fill;
        if (same) {
          q.lookX = cl(dx / (far > 4 ? far * 0.7 : 1.6), -1, 1);
          q.lookY = cl(dy / (far > 4 ? far * 0.6 : 1.4), -1, 1);
        } else {
          q.lookX = 0;
          q.lookY = now === 'idle' ? 0.9 : 0;
        } // he is somewhere inside: up there, probably
        a.pose(q);
        since = 0;
      });
    } else if (t.def.kind === 'thumb') {
      const it = createThumb();
      root.add(it.root); // seen only at the very end, but made now, while everybody is waiting anyway
      seats.push((w, f) => {
        const mode = String(t.data.mode ?? '');
        if (t.on <= 0.001 && !mode) {
          root.visible = false;
          return;
        }
        seat(0);
        if (root.visible) it.pose(t.on, mode || 'down', f.t, f.beat, LIGHT.key.color, w.dawn);
      });
    } else if (t.def.kind === 'finial') {
      const she = createFinial();
      root.add(she.root);
      let yaw = 0,
        wu = 99,
        wy = 99,
        rock = 0,
        rocks = 9;
      seats.push((w, f) => {
        const off = seat(yaw);
        if (Math.abs(t.u - wu) + Math.abs(t.y - wy) > 0.01 || Math.abs(off) > 1.75) {
          wu = t.u;
          wy = t.y;
          const s = w.level.shells[t.shell];
          yaw = Math.max(-0.55, Math.min(0.55, delta(s, w.hero.u, t.u) * (s.flat ? 0.2 : 0.6)));
          seat(yaw);
        } // she is always facing the way you will come
        if (t.data.gone) root.visible = false;
        if (!root.visible) return;
        she.light(LIGHT.key.color, LIGHT.rim.color, 0.35 + 0.65 * LIGHT.fill);
        she.eyes(Number(t.data.eyes ?? 0));
        for (const e of f.events)
          if (
            e.type === 'tink' &&
            e.shell === t.shell &&
            Math.abs(e.y! - t.y) < 1.8 &&
            Math.abs(delta(w.level.shells[t.shell], e.u!, t.u)) < 0.4
          ) {
            rock = Math.max(0.5, e.power ?? 0.5);
            rocks = 0;
          }
        /* hit, she rolls round on the edge of her foot, lower and faster, like a coin */ rocks += f.dt;
        const k = Math.max(0, 1 - rocks / (0.7 + rock)),
          own = Number(t.data.wobble ?? 0);
        if (own > 0 || k <= 0) she.wobble(own, f.t);
        else she.wobble(rock * k * k, rocks * 2.2);
      });
    }
  }
  const life = createLife(stage, w);
  return {
    life,
    update(w: World, f: Frame) {
      for (let i = 0; i < seats.length; i++) seats[i](w, f);
      life.update(f);
    },
  };
}
