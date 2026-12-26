/**
 * A place in grey, drawn from nothing but its level.ts: every ledge, block, cap, dish, band of soft wall, pool and stream where the rules have it, moving as the rules move it.
 * So a new place can be played and looked at the hour its rules exist. The real scenery replaces it later (architecture.md, "A place").
 *   export const roots = greyAny(level, { hour: 'late', camera: {...} });
 *   more(K, root, w) may add what only this place has, and returns what to do once a picture.
 */
// @ts-nocheck
import { Group, MeshStandardNodeMaterial } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { strain } from '../../rules';
import { isGone } from '../../rules/level/space';
import { BOUNCE, DARK, FAR, giant, kit, MID, WALK } from './grey-blocks';
import { greyLight, LAMP } from './grey-place';
import type { Place, PlaceView } from './place';

/** What a surface is made of is seen, in grey too. */
const CLAY = { firm: WALK, wet: '#c99a5b', dry: '#b9a58c', fired: 0.45, glazed: '#bcd6e2' },
  /** thin shell: only something as hard goes through it */ BRITTLE = '#d98f86',
  SOFT = '#a8743a',
  WATER = '#3b5a66';
interface Grey {
  hour: 'late' | 'red' | 'dusk' | 'night';
  camera?: Partial<Place['camera']>;
  /** how far down what stands on nothing is drawn */ down?: number;
  more?(K, root: Group, w: World): ((w: World, f: Frame) => void) | void;
  /** the light changes while he plays */ relight?: PlaceView['relight'];
  /** false: nothing huge stands about far behind */ giants?: boolean;
}
export function greyAny(level, { hour, camera, down = 5, more, relight, giants = true }: Grey): Place {
  const { shell } = level,
    us = [...shell.ledges.flatMap((l) => l.path.map((p) => p[0])), ...shell.blocks.flatMap((b) => [b.u0, b.u1])],
    lo = Math.min(...us),
    hi = Math.max(...us),
    top = Math.max(...shell.ledges.flatMap((l) => l.path.map((p) => p[1])));
  return {
    ...level,
    look: greyLight(hour),
    painting: { file: 'none', pos: [0, 3, 21], to: [0, 2, 0], fov: 27, act: 'run' },
    camera: { back: 19, up: 1.5, high: 1.4, fov: 27, stop: [lo, hi, 1.6, top + 3], ...camera },
    async build({ w, root, rest }) {
      const groups = {},
        into = (name?: string) => {
          if (!name) return root;
          if (!groups[name]) root.add((groups[name] = new Group()));
          return groups[name];
        },
        glow = hour === 'dusk' || hour === 'night' ? LAMP : 0,
        kits = new Map(),
        K = (g) => (kits.has(g) ? kits.get(g) : (kits.set(g, kit(g, glow)), kits.get(g))),
        dry = new Set(shell.ledges.filter((l) => l.clay === 'dry' && !l.brittle).map((l) => l.id)),
        parts = {}; // by name: what is hidden once it has crumbled
      for (const l of shell.ledges) {
        if (l.look === 'none') continue;
        const a = l.path[0],
          b = l.path[l.path.length - 1],
          low = Math.min(...l.path.map((p) => p[1])),
          isGround = !l.group && !l.brittle && low < shell.floor + 9 && b[0] - a[0] > 3.5 && low <= 1.2,
          deep = isGround ? low - down : null;
        parts[l.id] = K(into(l.group)).slab(
          l.brittle ? BRITTLE : (CLAY[l.clay] ?? WALK),
          deep !== null
            ? [...l.path, [b[0], deep], [a[0], deep]]
            : [...l.path, ...[...l.path].reverse().map(([u, y]) => [u, y - 0.3])],
          deep !== null ? 1.5 : 0.95,
          deep !== null ? -2.4 : -0.95,
          [],
          { sharp: true, bevel: 0.05 },
        );
        await rest();
      }
      for (const q of shell.blocks) {
        if (q.id === 'left' || q.id === 'right' || q.look === 'none') continue; // ('none': more() draws it)
        parts[q.id] = K(into(q.group)).slab(
          q.brittle ? BRITTLE : CLAY[q.clay] === WALK ? 0.4 : CLAY[q.clay],
          [
            [q.u0, q.y1],
            [q.u1, q.y1],
            [q.u1, q.y0],
            [q.u0, q.y0],
          ],
          1.1,
          -1.6,
          [],
          { sharp: true, bevel: 0.08 },
        );
      }
      for (const b of shell.bands)
        K(root).slab(SOFT, [[b.u0, b.y1], [b.u1, b.y1], [b.u1, b.y0], [b.u0, b.y0]], -1.1, -1.7, [], { sharp: true }); // prettier-ignore
      const things = [];
      for (const [i, t] of level.things.entries()) {
        const k = K(root),
          at = w.things[w.level.things.indexOf(t)] ?? { u: t.u, y: t.y, on: 0 };
        let m = null;
        if (t.kind === 'sponge') m = k.boulder(BOUNCE, t.u, t.y + 0.05, 0, [(t.w ?? 1.2) / 2, 0.36, 0.8], i, 0.05);
        else if (t.kind === 'plate' && t.model !== 'none')
          m = k.boulder(0.5, t.u, t.y - 0.04, 0, [(t.w ?? 1.4) / 2, 0.08, 0.7], i, 0.05);
        else if (t.kind === 'print') m = k.boulder('#d8c9a8', t.u, t.y + 0.01, 0.55, [0.45, 0.05, 0.3], i, 0.05);
        else if (t.kind === 'needle') m = k.spikes(t.u - 0.2, t.u + 0.2, t.y, 0, 2, 0.6);
        else if (t.kind === 'water')
          m = k.slab(WATER, [[lo, t.y], [hi, t.y], [hi, t.y - 4], [lo, t.y - 4]], -0.9, -3, [], { sharp: true }); // prettier-ignore
        else if (t.kind === 'slip') {
          const s = (t.w ?? 1) / 2,
            y1 = t.y1 ?? t.y + 2;
          m = k.slab('#d79a45', [[t.u - s, y1], [t.u + s, y1], [t.u + s, t.y], [t.u - s, t.y]], -0.75, -1.1, [], { sharp: true }); // prettier-ignore
        }
        if (m?.position && ['sponge', 'plate'].includes(t.kind))
          things.push([m, at, m.position.x - at.u, m.position.y - at.y]);
      }
      await rest();
      if (giants)
        for (let x = lo; x < hi; x += 26) giant(K(root), x + 9, -3, -46 - ((x * 7) % 9), 1.25 + 0.15 * Math.sin(x));
      const each = more?.(K(root), root, w);
      // the ridges he pulls: made again when they have grown
      const ridges = new Map(),
        wax = kit(root);
      let beat = -1;
      return {
        relight,
        update(w: World, f: Frame) {
          for (const g in groups) {
            const G = w.groups[g];
            if (G) groups[g].position.set(G.du, G.dy, 0);
          }
          for (const id in parts) {
            const m = parts[id];
            m.visible = !isGone(w, id);
            // crust that is about to go gives a little under him, and trembles
            if (!dry.has(id)) continue;
            const worn = strain(w, id);
            m.position.y = -0.14 * worn + (worn > 0.3 ? 0.025 * (f.beat % 2 ? 1 : -1) : 0);
          }
          for (const [m, t, du, dy] of things) {
            m.position.set(t.u + du, t.y + dy, 0);
            if (t.def?.kind === 'sponge') m.scale.y = 0.36 * (1 - 0.5 * t.on);
          }
          each?.(w, f);
          if (f.beat === beat) return;
          beat = f.beat;
          for (const [r, q] of ridges)
            if (!w.ridges.includes(r)) {
              root.remove(q.m);
              q.m.geometry.dispose();
              ridges.delete(r);
            }
          for (const r of w.ridges) {
            const at = r.path.length + r.path[0][0] + r.path[r.path.length - 1][0] + r.depth;
            if (ridges.get(r)?.at === at || r.path.length < 2) continue;
            const old = ridges.get(r);
            if (old) {
              root.remove(old.m);
              old.m.geometry.dispose();
            }
            const m = wax.slab(CLAY.wet, [...r.path, ...[...r.path].reverse().map(([u, y]) => [u, y - 0.35])], 0.9 * r.depth, -1.2, [], { sharp: true, bevel: 0.05 }); // prettier-ignore
            ridges.set(r, { m, at });
          }
        },
      };
    },
  } as Place;
}
