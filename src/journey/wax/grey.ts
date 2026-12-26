/** In grey: what only the second level has. Copper is green-blue here, so that nobody takes it for clay or wax. */
// @ts-nocheck
import { Group } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { FAR } from '../places/grey-blocks';
import { LEAF } from './leaf';
import { RIPE, SET } from './run';

export const COPPER = '#4f9484',
  /** wax about to come down: dark. Once it has set: pale, and good to stand on */ DROP = '#5f3312',
  PALE = '#ecd9a8',
  /** a shell that sleeps */ SHUT = '#46606e',
  /** while it rings */ LIT = '#e8b04a';
/** The leaves of a place, each on its stalk: they swing while they ring. Returns what to do once a picture. */
export function drawLeaves(kitOf, root: Group, w: World, shell: string, stalkOf: (id: string) => number = () => 5) {
  const all = w.things
    .filter((t) => t.def.kind === 'leaf' && t.shell === shell)
    .map((t) => {
      const g = new Group(),
        K = kitOf(g),
        size = t.def.s ?? 1,
        stalk = stalkOf(t.def.id) / size,
        at = [0, stalk, 0];
      root.add(g);
      K.rope([[0, 0, 0], at], 0.045);
      const plate = (color) =>
        K.slab(color, [[0, -1.45], [0.62, -0.75], [0.5, 0], [0, 0.12], [-0.5, 0], [-0.62, -0.75]], -0.3, -0.42, [], { bevel: 0.05 }); // prettier-ignore
      const still = plate(COPPER),
        lit = plate(LIT);
      lit.visible = false;
      g.scale.setScalar(size);
      return { t, g, still, lit };
    });
  return (_: World, f: Frame) => {
    for (const { t, g, still, lit } of all) {
      const left = t.data.left ?? 0,
        since = f.beat / 12,
        a = left > 0 ? 0.24 * Math.min(1, left / 2) * Math.cos(since * 14) : 0.02 * Math.sin(since * 1.3 + t.u);
      g.position.set(t.u, t.y + LEAF.h * (t.def.s ?? 1), 0);
      g.rotation.z = a;
      // the light on it goes by fits and starts before it is over
      lit.visible = left > 0 && (left > 1 || f.beat % 3 !== 0);
      still.visible = !lit.visible;
    }
  };
}

/** The drops of a place: each hangs from a knot, swells, trembles, falls, and is a splat for a while where it has landed. What sets is a pale lump. */
export function drawDrops(kitOf, root: Group, w: World, shell: string) {
  const K = kitOf(root),
    all = w.things
      .filter((t) => t.def.kind === 'drop' && t.shell === shell)
      .map((t) => {
        const G = w.groups[t.def.id.replace('dripsc', 'dripsset')],
          { u, y, y1 } = t.def;
        K.boulder(FAR, u, y + 0.75, -0.5, [0.8, 0.4, 0.8], 3, 0.15);
        return {
          t,
          G,
          ball: K.boulder(DROP, u, y, 0, [RIPE, RIPE * 1.25, RIPE], 2, 0.06),
          neck: K.boulder(DROP, u, y + 0.6, -0.1, [0.16, 0.5, 0.16], 4, 0.05),
          splat: K.boulder(DROP, u, y1 + 0.03, 0.1, [1, 0.07, 0.7], 6, 0.2),
          lump: G && K.boulder(PALE, u, y1, 0, [SET.half * 1.06, SET.high, 0.85], 5, 0.07),
        };
      });
  return (_: World, f: Frame) => {
    for (const { t, G, ball, neck, splat, lump } of all) {
      const now = t.data.now;
      if (!now) continue;
      const k = Math.max(0.12, now.size),
        shiver = now.trembles ? 0.07 * (f.beat % 2 ? 1 : -1) : 0;
      ball.visible = now.falls ? !t.data.spent : true;
      ball.scale.set(
        RIPE * k * (now.falls ? 0.85 : 1),
        RIPE * k * (now.falls ? 1.6 : now.trembles ? 1.45 : 1.2),
        RIPE * k,
      );
      ball.position.set(t.def.u + shiver, now.y - (now.falls ? 0 : 0.25 * k), 0);
      neck.visible = !now.falls;
      neck.position.x = t.def.u + shiver / 2;
      const s = !now.falls && !t.data.spent ? Math.max(0, 1 - now.landed / 1.6) : 0;
      splat.visible = s > 0;
      splat.scale.set(1.25 - 0.3 * s, 0.09 * s + 0.01, 0.75);
      if (lump) {
        lump.visible = G.dy > -30;
        const high = Math.max(0.05, SET.high + G.dy);
        lump.scale.y = high * 0.56;
        lump.position.y = t.def.y1 + high * 0.46;
      }
    }
  };
}

/** Lumps going down in the falls, so that a still picture of one is not a post. */
export function drawFalls(kitOf, root: Group, w: World, shell: string) {
  const K = kitOf(root),
    all = w.things
      .filter((t) => t.def.kind === 'slip' && t.shell === shell)
      .map((t) => ({
        t,
        long: t.def.y - t.def.y1,
        lumps: Array.from({ length: Math.ceil((t.def.y - t.def.y1) / 2.6) }, (_, i) =>
          K.boulder(DROP, t.def.u + 0.2 * Math.sin(i * 2.3), 0, -0.7, [t.def.w * 0.26, 0.55, 0.12], i, 0.1),
        ),
      }));
  return (w: World) => {
    for (const { t, long, lumps } of all)
      lumps.forEach((m, i) => {
        m.visible = (t.data.run ?? 0) === 1;
        m.position.y = t.def.y - ((((i * 2.6 + w.t * 7) % long) + long) % long);
      });
  };
}

/** Shells: two halves, shut like a fist; gaping, the lower one is a step and the upper one stands up behind it. About to shut they shiver. `nose`: this one points up. */
export function drawShells(kitOf, root: Group, all, up: string[] = []) {
  const parts = all.map((s) => {
    const g = new Group(),
      lid = new Group(),
      K = kitOf(g),
      L = kitOf(lid),
      deep = 0.42 + 0.12 * s.half;
    g.position.set(s.u, s.y, 0);
    root.add(g);
    g.add(lid);
    K.boulder(SHUT, 0, -deep * 0.95, -0.1, [s.half * 1.08, deep, 0.95], 3, 0.08);
    // ribs, so that it is a shell
    for (const k of [-0.7, -0.35, 0, 0.35, 0.7]) {
      L.boulder(SHUT, k * s.half, 0.2, 0.75, [0.1, deep * 1.3 * Math.sqrt(1 - k * k * 0.75), 1], 9, 0.04);
      K.boulder(SHUT, k * s.half, -deep * 0.95, 0, [0.1, deep * Math.sqrt(1 - k * k * 0.75), 1], 9, 0.04);
    }
    const tongue = K.boulder(PALE, 0, -0.1, 0.05, [s.half * 0.98, 0.12, 0.85], 6, 0.03);
    lid.position.set(0, -0.12, -0.75);
    L.boulder(SHUT, 0, 0.12, 0.65, [s.half * 1.08, deep * 1.25, 0.95], 7, 0.1);
    for (const k of [-0.6, 0, 0.6]) L.boulder(PALE, k * s.half, 0.02, 1.5, [0.12, 0.2, 0.1], 2, 0.05);
    if (up.includes(s.id)) K.boulder(PALE, 0, -deep * 1.9, 0, [0.3, 0.35, 0.3], 4, 0.08);
    return { s, g, lid, tongue };
  });
  return (open, yawns, chews, f: Frame) => {
    for (const { s, g, lid, tongue } of parts) {
      const o = open(s.id),
        shiver = yawns(s.id) ? 0.16 * (f.beat % 2 ? 1 : -1) : 0;
      lid.rotation.x = -1.95 * o + shiver * 0.8;
      lid.scale.y = chews(s.id) ? 1.5 + 0.2 * (f.beat % 2) : 1 - 0.42 * o;
      tongue.visible = o > 0.05;
      g.position.x = s.u + shiver * 0.3;
      // shut, it has drawn back into the dark: whoever runs by there is in front of it
      g.position.z = -1.9 * (1 - Math.min(1, o * 1.6)) * (chews(s.id) ? 0 : 1);
    }
  };
}
