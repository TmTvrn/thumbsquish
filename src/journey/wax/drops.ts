/**
 * Wax that runs, as seen (what it does: run.ts). Warm wax is dark amber with a light in it, and wet: that comes down on him. Wax that has set is pale and dull: that bears him.
 *   drawDrops(...)   the drops of a place: each hangs from a crust of old wax, swells, trembles, lets go with a tail behind it, and is a splat where it lands. Where it is cold it sets into a cake he can stand on
 *   drawFalls(...)   thick swellings that go down in the falls, so that one sees them run
 *   bigDrop()   the biggest one, to stand on      puddle()  a flat splat
 */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { bumps, heaps, melt, step, type Field } from '../worlds/field';
import { amber, bend, egg, limb, made, MINE, pale, put, rod } from './clay';
import { RIPE, SET } from './run';

const kept = {};
/** Hanging: round below, a neck above. Its middle at 0, about 1 in radius, the neck up to 2. */
const hung = () =>
  (kept.hung ??= made(
    (x, y, z) => {
      const d = melt(Math.hypot(x, y * 0.95, z) - 1, rod(x, y, z, [0, 0.4, 0], [0, 2.1, 0], 0.5, 0.2), 0.7);
      return d - 0.05 * bumps(x * 1.6, y * 1.2, z * 1.6);
    },
    [[-1.4, -1.4, -1.4], [1.4, 2.5, 1.4]], // prettier-ignore
    0.13,
    amber,
  ));
/** Falling: a fat nose and a tail that comes after. */
const flying = () =>
  (kept.flying ??= made(
    (x, y, z) => {
      let d = Math.hypot(x, y * 0.95, z) - 0.95;
      d = melt(d, rod(x, y, z, [0, 0.3, 0], [0.12, 1.7, 0], 0.6, 0.1), 0.5);
      return melt(d, Math.hypot(x - 0.05, y - 2.15, z) - 0.17, 0.1);
    },
    [[-1.3, -1.3, -1.3], [1.3, 2.6, 1.3]], // prettier-ignore
    0.13,
    amber,
  ));
/** A crown of wax, flat, about 1 across from its middle, with drops thrown out of it. */
const splat = () =>
  (kept.splat ??= made(
    (x, y, z) => {
      const a = Math.atan2(z, x),
        r = Math.hypot(x, z),
        edge = 0.72 + 0.16 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 8 + 2);
      let d = Math.max((r - edge) * 0.7, Math.abs(y) - 0.13 - 0.14 * step(0.3, 0.05, Math.abs(r - edge + 0.14))) - 0.05;
      for (const [q, s, b] of [[0.3, 1.02, 0.11], [1.9, 0.98, 0.08], [2.9, 1.05, 0.12], [4.4, 0.95, 0.09]]) d = melt(d, Math.hypot(x - Math.cos(q) * s, y * 0.8, z - Math.sin(q) * s) - b, 0.06); // prettier-ignore
      return d;
    },
    [[-1.3, -0.5, -1.3], [1.3, 0.55, 1.3]], // prettier-ignore
    0.08,
    amber,
  ));
/** The same where it has lain for long: pale. */
export const puddle = () =>
  (kept.puddle ??= made(
    (x, y, z) => {
      const a = Math.atan2(z, x),
        r = Math.hypot(x, z),
        edge = 0.84 + 0.07 * Math.sin(a * 4 + 1) + 0.05 * Math.sin(a * 7);
      return (
        Math.max((r - edge) * 0.6, Math.abs(y) - 0.22 + 0.1 * step(0.55, 0.3, Math.abs(((r * 2.3) % 1) - 0.5) * 2)) -
        0.04
      );
    },
    [[-1.1, -0.5, -1.1], [1.1, 0.5, 1.1]], // prettier-ignore
    0.06,
    pale,
  ));
/** Set: a soft heap that ran down over itself, its top flat at 1, its foot at 0. */
const cake = () =>
  (kept.cake ??= made(
    (x, y, z) => {
      const Z = z / 0.85,
        a = Math.atan2(Z, x),
        // fat below, a waist, and a round head
        wide = 1.14 - 0.2 * step(0.1, 0.55, y) + 0.05 * step(0.5, 0.8, y) + 0.05 * bumps(x * 1.5, y * 1.5, z * 1.5),
        q = Math.hypot(x, Z) - wide + 0.3,
        t = Math.max(-0.1 - y, y - 1 + 0.03 * bumps(x * 2, 1, z * 2)) + 0.3;
      let d = Math.hypot(Math.max(q, 0), Math.max(t, 0)) + Math.min(Math.max(q, t), 0) - 0.3;
      // what ran down its side, each run with a drop at its end
      for (const [w, l, r] of [
        [0.5, 0.3, 0.13],
        [1.15, 0.5, 0.1],
        [1.75, 0.18, 0.14],
        [2.5, 0.42, 0.12],
        [-0.2, 0.45, 0.11],
        [3.3, 0.3, 0.12],
      ]) {
        // prettier-ignore
        if (Math.cos(a - w) < 0.6) continue;
        const c = Math.cos(w),
          e = Math.sin(w) * 0.85;
        d = melt(d, rod(x, y, z, [c * 0.8, 0.88, e * 0.8], [c * 1.04, l, e * 1.04], r * 0.8, r), 0.12);
      }
      return d;
    },
    [[-1.5, -0.2, -1.3], [1.5, 1.2, 1.3]], // prettier-ignore
    0.075,
    pale,
  ));
/** What a drop hangs from: a crust of old wax with little ones that never grew. */
const crust = () =>
  (kept.crust ??= made(
    (x, y, z) => {
      let d = egg(x, y - 0.12, z, 0.85, 0.2, 0.6) - 0.05 * heaps(x * 3, y * 3, z * 3);
      for (const [a, b, c, r] of [[-0.5, -0.32, 0.2, 0.09], [0.48, -0.42, 0.15, 0.1], [0.2, -0.2, 0.4, 0.08], [-0.2, -0.22, 0.42, 0.07]]) d = melt(d, rod(x, y, z, [a, 0.1, c], [a, b, c], r * 0.8, r * 1.2), 0.18); // prettier-ignore
      return d;
    },
    [[-1.1, -0.7, -0.9], [1.1, 0.5, 0.9]], // prettier-ignore
    0.075,
    pale,
  ));
/** One swelling in a fall. */
const swelling = () =>
  (kept.swelling ??= made(
    (x, y, z) => melt(egg(x, y, z, 1, 0.75, 1), rod(x, y, z, [0, 0.2, 0], [0, 1.7, 0], 0.62, 0.1), 0.6) - 0.04 * bumps(x * 2, y, z * 2), // prettier-ignore
    [[-1.3, -1.1, -1.3], [1.3, 2.1, 1.3]], // prettier-ignore
    0.18,
    amber,
  ));

/** `free`: those that hang in the open, not under a shelf: each has a root of its own that comes out from behind. */
export function drawDrops(root: Group, w: World, shell: string, free: string[] = []) {
  const all = w.things
    .filter((t) => t.def.kind === 'drop' && t.shell === shell)
    .map((t, k) => {
      const G =
          w.groups[t.def.id.replace('dripsc', 'dripsset')] ?? (t.def.id === 'combdrop' ? w.groups.combstep : null),
        { u, y, y1 } = t.def,
        top = put(crust(), MINE.pale(), root, [u, y + 0.72, -0.15]);
      top.rotation.y = k * 1.9;
      if (free.includes(t.def.id)) put(limb(bend([[u + 2.6, y + 3.2, -3.6, 0.5], [u + 1.1, y + 1.7, -2, 0.36], [u, y + 1.05, -0.3, 0.27], [u - 0.5, y + 1.25, -0.5, 0.12]]), 0.15), MINE.bark(), root); // prettier-ignore
      return {
        t,
        G: t.def.id.includes('dripsd') ? null : G,
        ball: put(hung(), MINE.amber(), root, [u, y, 0]),
        fly: put(flying(), MINE.amber(), root, [u, y, 0]),
        splat: put(splat(), MINE.amber(), root, [u, y1 + 0.05, 0.1]),
        lump: put(cake(), MINE.pale(), root, [u, y1, 0]),
      };
    });
  return (_: World, f: Frame) => {
    for (const { t, G, ball, fly, splat, lump } of all) {
      const now = t.data.now;
      if (!now) continue;
      const k = Math.max(0.16, now.size),
        side = f.beat % 2 ? 1 : -1,
        shiver = now.trembles ? 0.06 * side : 0,
        spent = t.data.spent;
      // hanging: it swells by drawings, breathes, and gets long before it goes. Its neck always reaches up to the crust
      ball.visible = !now.falls;
      if (ball.visible) {
        const breath = 1 + 0.03 * Math.sin(f.beat * 0.8 + t.u),
          r = RIPE * k * (now.trembles ? 0.94 : breath),
          long = now.trembles ? 1.16 + 0.05 * side : 1;
        ball.scale.set(r, r * long, r);
        ball.position.set(t.def.u + shiver, t.def.y + 0.74 - 1.95 * r * long, 0);
        ball.rotation.z = shiver * 0.8;
      }
      fly.visible = now.falls && !spent;
      if (fly.visible) {
        const v = Math.min(1, (t.def.y - now.y) / 3);
        fly.scale.set(RIPE * (1.04 - 0.2 * v), RIPE * (0.95 + 0.4 * v), RIPE * (1.04 - 0.2 * v));
        fly.position.set(t.def.u, now.y, 0);
      }
      // the crown stands up, and sinks into a puddle
      const since = now.landed * 12,
        s = !now.falls && !spent ? Math.max(0, 1 - now.landed / 1.6) : 0;
      splat.visible = s > 0 && !(lump.visible && since > 5);
      if (splat.visible) {
        const wide = since < 1 ? 0.8 : since < 2 ? 1.25 : 1.1 + 0.25 * (1 - s);
        splat.scale.set(wide, since < 1 ? 1.6 : since < 3 ? 1.1 : 0.15 + 0.5 * s, wide * 0.75);
      }
      lump.visible = !!G && G.dy > -30;
      if (lump.visible) {
        const high = Math.max(0.05, SET.high + G.dy),
          low = high / SET.high,
          pop = since < 1 ? 0.6 : since < 2 ? 1.08 : 1; // it lands, jumps up, and stands
        lump.scale.set(1.02 + 0.3 * (1 - low) + 0.12 * (1 - pop), high * pop, 1 + 0.2 * (1 - low));
      }
    }
  };
}

export function drawFalls(root: Group, w: World, shell: string) {
  const GAP = 2.6,
    all = w.things
      .filter((t) => t.def.kind === 'slip' && t.shell === shell)
      .map((t) => ({
        t,
        long: t.def.y - t.def.y1,
        lumps: Array.from({ length: Math.ceil((t.def.y - t.def.y1) / GAP) }, (_, i) => {
          const m = put(swelling(), MINE.amber(), root, [t.def.u + 0.16 * Math.sin(i * 2.3), 0, -0.72]),
            s = t.def.w * (0.27 + 0.05 * Math.sin(i * 1.7));
          m.scale.set(s, 0.62, 0.24);
          m.receiveShadow = false;
          return m;
        }),
      }));
  return (w: World) => {
    for (const { t, long, lumps } of all) {
      const run = t.data.run ?? 0;
      for (let i = 0; i < lumps.length; i++) {
        const m = lumps[i];
        m.visible = run === 1;
        if (!m.visible) continue;
        const down = (((i * GAP + w.t * 7) % long) + long) % long;
        m.position.y = t.def.y - down;
        m.scale.y = 0.62 * Math.min(1, 0.3 + (long - down) / 1.2); // it goes flat where it lands
      }
    }
  };
}

/** The biggest: 1 is half its width, its top at 0 is flat, with a skin on it: that bears him. */
export const bigDrop = () =>
  (kept.big ??= made(
    (x, y, z) => {
      let d = egg(x, y + 0.62, z, 1, 0.66, 0.78);
      d = melt(d, egg(x, y + 0.85, z, 0.72, 0.56, 0.6), 0.3); // heavier below
      d = -melt(-d, 0.03 + 0.02 * bumps(x * 3, 1, z * 3) - y, 0.1); // (flat on top)
      for (const [a, c, l] of [[-0.42, 0.5, 1.5], [0.3, 0.55, 1.56], [0.62, 0.35, 1.36], [-0.05, 0.62, 1.42]]) d = melt(d, rod(x, y, z, [a, -1.05, c * 0.8], [a, -l, c * 0.7], 0.09, 0.07), 0.16); // prettier-ignore
      return d - 0.025 * bumps(x * 2.6, y * 1.6, z * 2.6);
    },
    [[-1.2, -1.8, -1], [1.2, 0.2, 1]], // prettier-ignore
    0.06,
    (x, y, z, nx, ny, nz, o) => {
      amber(x * 2, y * 2, z * 2, nx, ny, nz, o);
      const crusted = step(0.6, 0.95, ny) * step(-0.2, -0.05, y);
      const q = { r: 0, g: 0, b: 0, mix: 0 };
      pale(x * 2, y * 2, z * 2, nx, ny, nz, q);
      o.r += (q.r - o.r) * 0.75 * crusted;
      o.g += (q.g - o.g) * 0.75 * crusted;
      o.b += (q.b - o.b) * 0.75 * crusted;
    },
  ));
export { hung, flying };
