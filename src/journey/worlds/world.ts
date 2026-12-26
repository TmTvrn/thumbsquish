/**
 * A place of a later level, dressed: the same rules as in grey (places/grey-any.ts), but made of its country. Everything solid is sculpted from the level's own ledges and blocks (field.ts),
 * so whoever changes a level changes its scenery with it. What a country is made of, its light, its sky and what stands far away: wax.ts, felt.ts, salt.ts.
 *   export const roots = dressed(level, wax, { camera: {...}, more });
 *   a ledge or block with look 'own' | 'net' | 'none' is drawn by the place itself, in more().
 */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { isGone } from '../../rules/level/space';
import { kit } from '../places/grey-blocks';
import { join, strand } from '../sculpt';
import { mountain } from './shapes';
import type { Look, Place } from '../places/place';
import { bumps, heightOn, joints, melt, net, skinned, solidOfBlock, solidOfLedge, step, type Field, type Solid, type Touch } from './field'; // prettier-ignore

/** What the sculptor asks of a country at a point of the clay. */
export interface Spot {
  /** 1 on what one can stand on, 0 elsewhere */ top: number;
  /** how far below the open air it lies, straight up (at most 6) */ under: number;
}
export type Paint = (x: number, y: number, z: number, nx: number, ny: number, nz: number, o: Touch) => void;
/** The light, which is needed at once, and the rest, which is made when the first place is built: the pictures are loaded by then. */
export interface Land {
  id: string;
  look: Look;
  make(): Country;
}
export interface Country {
  /** pressed into what is solid: how far the clay stands out (+) or is cut away (-) here */ press(
    x: number,
    y: number,
    z: number,
  ): number;
  /** how round its edges are, toward us */ round: number;
  paint: Paint;
  cover: any;
  /** what is different in one of its places: other dyes, another shape */ of?(level: any): Partial<Country>;
  /** the same clay for what moves */ moving?: any;
  /** far away: its field, its colours, its material */ far?: {
    field: Field;
    box: [number[], number[]];
    cell: number;
    paint: Paint;
    /** the mountain with the three stalks stands behind it */ peak?: boolean;
  };
  farCover?: any;
  /** what moves and is made of something else: by its `look` */ special?(
    block,
  ): { paint?: Paint; cover?; press? } | null;
  /** shelves and dishes that hang: how they are painted, and of what */ dish: {
    cover: any;
    paint: Paint;
    thick: number;
    press?: (x: number, y: number, z: number) => number;
  };
  rope: any;
  /** a ledge that lies on solid ground all along is not drawn as a dish: the ground is what he sees */ sits?: boolean;
  /** the soft wall that ridges are pulled out of; shape: how it stands there, if not in folds */ soft: {
    cover: any;
    paint: Paint;
    shape?: (b: any) => Field;
  };
  /** its own way to make one (true: it has) */ band?(b: any, put: (g, m) => any): boolean;
  /** how coarse the net of the ground is (0.24) */ cell?: number;
  water: any;
  /** ledges and blocks that look like this (`look`) the places of this country draw themselves */ own?: string[];
  /** a fall that drags him down */ fall?: any;
  /** what he bounces on, spikes, plates: (kind, w) => a mesh that stands at 0, 0 */ thing(
    kind: string,
    w: number,
    seed: number,
  ): any;
  /** the sky, plants, and whoever lives far off. Returns what to do once a picture */ around(
    o: Around,
  ): Promise<((w: World, f: Frame) => void) | void>;
}
export interface Around {
  root: Group;
  w: World;
  stage: any;
  level: any;
  lo: number;
  hi: number;
  /** the height of the ground at u: the highest one that has open sky */ ground(u: number): number;
  /** is this point free, seen from the side */ free(u: number, y: number): number;
  rest(): Promise<void>;
}
interface More {
  camera?: Partial<Place['camera']>;
  look?: (l: Look) => Look;
  /** clay that is only there to be looked at: [u0, u1, y0, y1, front, back] */ extra?: number[][];
  /** round holes through what is behind him (z under -1.9): [x, y, radius] */ holes?: [number, number, number][];
  /** painted over what the country paints */ over?: Paint;
  /** blocks cut open toward us like a low roof, by name */ open?: string[];
  relight?(w: World, l: Look): void;
  /** what only this place has; it may take its time (await rest()) */ more?(
    K: any,
    root: Group,
    w: World,
    rest?: () => Promise<void>,
  ): ((w: World, f: Frame) => void) | void | Promise<((w: World, f: Frame) => void) | void>;
}
const SPECIAL = ['own', 'net', 'none'];
/** Clays that do not last, or do something of their own, stay pieces by themselves: they crack, melt, break. */
const lasts = (q) => (q.clay ?? 'firm') === 'firm' && !q.brittle && !q.look;

const MADE = new Map<string, Country>();
export function dressed(
  level,
  country: Land,
  { camera, look, extra = [], holes = [], open = [], over, more, relight }: More = {},
): Place {
  const { shell } = level,
    us = [...shell.ledges.flatMap((l) => l.path.map((p) => p[0])), ...shell.blocks.flatMap((b) => [b.u0, b.u1])],
    lo = Math.min(...us),
    hi = Math.max(...us),
    top = Math.max(
      ...shell.ledges.flatMap((l) => l.path.map((p) => p[1])),
      ...(shell.ledges.length ? [] : shell.blocks.filter((b) => !b.group && b.u1 - b.u0 > 5).map((b) => b.y1)),
    );
  const isGround = (l) => {
    const low = Math.min(...l.path.map((p) => p[1]));
    return (
      l.look === 'ground' ||
      (!l.group &&
        !l.brittle &&
        l.path[l.path.length - 1][0] - l.path[0][0] > 3.5 &&
        low < shell.floor + 9 &&
        low <= 1.2)
    );
  };
  const mine = look ? look(structuredClone(country.look)) : structuredClone(country.look);
  return {
    ...level,
    look: mine,
    painting: { file: 'none', pos: [0, 3, 21], to: [0, 2, 0], fov: 27, act: 'run' },
    camera: { back: 19, up: 1.5, high: 1.4, fov: 27, stop: [lo, hi, 1.6, top + 3], ...camera },
    async build({ w, root, rest, stage }) {
      if (!MADE.has(country.id)) MADE.set(country.id, country.make());
      const whole = MADE.get(country.id),
        land: Country = whole.of ? { ...whole, ...whole.of(level) } : whole;
      const groups = {},
        into = (name?: string) => {
          if (!name) return root;
          if (!groups[name]) root.add((groups[name] = new Group()));
          return groups[name];
        },
        put = (g, m, to = root, shade = true) => {
          const q = new Mesh(g, m);
          q.castShadow = q.receiveShadow = shade;
          to.add(q);
          return q;
        },
        parts = {},
        deep = Math.min(shell.floor, 0) - 7,
        still: Solid[] = [];
      /** where he can only crawl, the roof is cut open toward us, or nobody would see him */
      const crawl = (b) =>
        [
          ...shell.blocks.map((q) => [q.u0, q.u1, q.y1]),
          ...shell.ledges.map((l) => [
            l.path[0][0],
            l.path[l.path.length - 1][0],
            Math.max(...l.path.map((p) => p[1])),
          ]),
        ].some(([u0, u1, y]) => y < b.y0 - 0.2 && y > b.y0 - 1.35 && Math.min(u1, b.u1) - Math.max(u0, b.u0) > 1.5);
      // ---- what stands still is one body
      for (const b of shell.blocks) {
        if (b.group || b.look === 'none' || SPECIAL.includes(b.look) || !lasts(b)) continue;
        const wall = b.id === 'left' || b.id === 'right';
        if (wall) continue;
        still.push(
          solidOfBlock(b, {
            deep: b.y0 <= shell.floor + 1 ? deep : undefined,
            front: open.includes(b.id) || crawl(b) ? -0.35 : undefined,
          }),
        );
      }
      for (const l of shell.ledges)
        if (isGround(l) && !SPECIAL.includes(l.look) && !land.own?.includes(l.look) && (l.clay ?? 'firm') === 'firm')
          still.push(solidOfLedge(l, () => deep));
      // the ground goes on where the place ends
      for (const [side, end] of [
        [-1, lo],
        [1, hi],
      ]) {
        const near = still.filter((s) => (side < 0 ? s.u0 < end + 4 : s.u1 > end - 4)),
          y1 = near.length ? Math.max(...near.map((s) => (side < 0 ? topOf(s, s.u0 + 0.3) : topOf(s, s.u1 - 0.3)))) : 0,
          from = near.length
            ? side < 0
              ? Math.min(...near.map((s) => s.u0))
              : Math.max(...near.map((s) => s.u1))
            : end;
        still.push(
          solidOfBlock({
            id: '',
            u0: side < 0 ? from - 16 : from,
            u1: side < 0 ? from : from + 16,
            y0: deep,
            y1,
            depth: 1,
            clay: 'firm',
          }),
        );
      }
      for (const [u0, u1, y0, y1, front, back] of extra)
        still.push(solidOfBlock({ id: '', u0, u1, y0, y1, depth: 1, clay: 'firm' }, { front, back }));
      const all = [...still, ...joints(still)],
        flatAll = (u, y, some = all) => {
          let d = 99;
          for (const s of some) d = Math.min(d, s.at(u, y));
          return d;
        };
      /** (land.sits:) what looks away from us is never seen, and is left out */
      const seen = (g) => {
        if (!land.sits || !g.index) return g;
        const N = g.attributes.normal,
          I = g.index.array,
          keep = [];
        for (let i = 0; i < I.length; i += 3)
          if (Math.max(N.getZ(I[i]), N.getZ(I[i + 1]), N.getZ(I[i + 2])) > -0.5) keep.push(I[i], I[i + 1], I[i + 2]);
        g.setIndex(keep);
        return g;
      };
      const press = land.press,
        R = land.round;
      /** the body as a field: near these solids */
      const bodyOf = (some: Solid[], push = press, round = R): Field => {
        // most questions come one behind the other: what is known from the side is kept
        let X = NaN,
          Y = NaN,
          near = [],
          flat = 99,
          open = 0;
        return (x, y, z) => {
          if (x !== X || y !== Y) {
            X = x;
            Y = y;
            near = [];
            flat = 99;
            let above = 99;
            for (const s of some) {
              const q = s.at(x, y);
              above = Math.min(above, s.at(x, y + 0.45));
              if (q > 2.5) continue;
              flat = Math.min(flat, q);
              near.push(q, (s.front + s.back) / 2, (s.front - s.back) / 2);
            }
            open = step(-0.7, -0.12, flat) * step(-0.12, 0.3, above); // here is something to stand on
          }
          let d = 99;
          for (let i = 0; i < near.length; i += 3) {
            const a = near[i] + round,
              b = Math.abs(z - near[i + 1]) - near[i + 2] + round,
              // exact from the side; rounded over toward us and away from us
              e = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
            d = Math.min(d, e);
          }
          if (d > 1.4 || d < -1.4) return d;
          // where he goes, the clay is exactly where the rules have it
          const aside = Math.max(step(0.75, 1.25, z), step(-0.8, -1.6, z)),
            p = push(x, y, z),
            // (in front of him nothing may stand higher than what he stands on: he would sink into it)
            free = aside * (1 - (p > 0 && z > -0.8 ? 1 : 0.7) * open) + (1 - aside) * (1 - open) * (p < 0 ? 0.6 : 0);
          return d - p * free;
        };
      };
      /** what is driven in or comes up stands in a hole of its own */
      const sockets = shell.blocks.filter((q) => q.look === 'stone');
      const STEP = 11,
        CELL = land.cell ?? 0.24,
        yTop = Math.max(...still.map((s) => s.y1)) + 1.2;
      for (let x = lo - 16; x < hi + 16; x += STEP) {
        const some = all.filter((s) => s.u1 > x - 2 && s.u0 < x + STEP + 2);
        if (!some.length) continue;
        const whole = bodyOf(some),
          here = sockets.filter((q) => q.u1 > x - 1 && q.u0 < x + STEP + 1),
          through = holes.filter((q) => Math.abs(q[0] - x - STEP / 2) < STEP / 2 + q[2] + 1.5),
          f =
            here.length || through.length
              ? (u, y, z) => {
                  let d = whole(u, y, z);
                  if (z < -1.2)
                    for (const [a, b, r] of through) {
                      // pressed through with a thumb: a round lip toward us, wider again behind
                      const e = Math.hypot(u - a, (y - b) * 1.04) + 0.09 * bumps(u * 1.3, y * 1.3, a),
                        lip = r + 0.42 * step(-2.75, -1.9, z) ** 2 + 0.25 * step(-3.3, -4.6, z);
                      d = Math.max(d, lip - e);
                    }
                  for (const q of here) d = Math.max(d, Math.min(u - q.u0 + 0.12, q.u1 + 0.12 - u, y - q.y0, z + 1.9));
                  return d;
                }
              : whole,
          y0 = Math.max(deep, Math.min(...some.map((s) => s.y0)) - 0.8),
          y1 = Math.min(yTop, Math.max(...some.map((s) => s.y1)) + 1.2),
          // nets that meet share their seam: the same grid everywhere
          g = (v) => Math.floor(v / CELL) * CELL,
          n = net(f, [g(x) - CELL, g(y0), g(-4.2)], [g(x + STEP) + CELL, y1, 2.4], CELL, (u, y) => flatAll(u, y, some));
        if (n.I.length)
          put(
            seen(
              skinned(
                n,
                f,
                over
                  ? (x, y, z, nx, ny, nz, o) => {
                      land.paint(x, y, z, nx, ny, nz, o);
                      over(x, y, z, nx, ny, nz, o);
                    }
                  : land.paint,
              ),
            ),
            land.cover,
          );
        await rest();
      }
      // ---- pieces by themselves: they move, crack, break or hang
      const ropes = new Map(),
        hang = (to, us: number[], y, z, ends = [y, y]) => {
          const over = still.filter((s) => s.u0 < us[0] && s.u1 > us[0] && s.y0 > y + 0.6).map((s) => s.y0 + 0.5),
            // what goes by together is drawn together, and what is out of the picture is not
            k = to === root ? Math.floor(us[0] / 24) : 0,
            all = ropes.get(to) ?? ropes.set(to, new Map()).get(to),
            top = Math.min(y + 17, ...over),
            mid = (us[0] + us[1]) / 2,
            list = all.get(k) ?? all.set(k, []).get(k);
          // something narrow hangs on one rope that forks
          if (us[1] - us[0] < 1.3 && top > y + 2)
            list.push(twine([mid, y + 1, z], [mid, top, z]), ...us.map((u) => twine([u, y, z], [mid, y + 1.06, z])));
          else list.push(...us.map((u, i) => twine([u, ends[i], z], [u, top, z])));
        };
      let seed = 1;
      for (const q of [...shell.ledges, ...shell.blocks]) {
        const path = q.path as [number, number][] | undefined;
        if (SPECIAL.includes(q.look) || land.own?.includes(q.look) || q.id === 'left' || q.id === 'right') continue;
        if (path ? isGround(q) && (q.clay ?? 'firm') === 'firm' : !q.group && lasts(q)) continue;
        seed++;
        if (land.sits && path && !q.group && lasts(q)) {
          const [a, b] = [path[0], path[path.length - 1]];
          if ([0.06, 0.3, 0.5, 0.7, 0.94].every((t) => {
            const u = a[0] + (b[0] - a[0]) * t;
            return still.some((s) => s.front > 0.9 && s.at(u, heightOn(path, u) - 0.12) < 0);
          })) continue; // prettier-ignore
        }
        const to = into(q.group),
          sd = seed * 13.7,
          special = land.special?.(q);
        let f: Field, box, paint, cover;
        if (path) {
          const a = path[0],
            b = path[path.length - 1],
            wide = b[0] - a[0],
            mid = (a[0] + b[0]) / 2,
            thick = Math.min(land.dish.thick, 0.24 + wide * 0.16),
            // (what he slides down is a bowl on ropes, however long it is)
            back = isGround(q) && !(land.sits && q.clay === 'glazed' && Math.abs(a[1] - b[1]) > 0.8);
          // a dish: flat on top, round below, longer than deep
          f = (x, y, z) => {
            const h = heightOn(path, x),
              D = Math.hypot((x - mid) / (wide / 2 + 0.1), (y - h) / (thick + 0.12), z / 1.18) - 1,
              bowl = D * Math.min(thick + 0.12, wide / 2) * 0.85 - (land.dish.press?.(x + sd, y, z) ?? 0) * 0.8,
              lid = y - h,
              // its rim is round, as a thumb leaves it
              t = Math.max(0, 0.14 - Math.abs(bowl - lid));
            return Math.max(bowl, lid) + (t * t) / 0.56;
          };
          const low = Math.min(...path.map((p) => p[1])) - thick - 0.5,
            up = Math.max(...path.map((p) => p[1])) + 0.3;
          box = [
            [a[0] - 0.4, low, -1.5],
            [b[0] + 0.4, up, 1.5],
          ];
          if (back) {
            const s = solidOfLedge(q, () => Math.min(...path.map((p) => p[1])) - 1.2);
            f = bodyOf([s]);
            box = [
              [a[0] - 0.6, s.y0 - 0.6, -3.8],
              [b[0] + 0.6, up, 2.2],
            ];
          } else {
            const held =
              still.some((s) => s.at(a[0] - 0.15, a[1] - 0.1) < 0) ||
              still.some((s) => s.at(b[0] + 0.15, b[1] - 0.1) < 0);
            if (!held)
              hang(
                to,
                [a[0] + Math.min(0.4, wide * 0.15), b[0] - Math.min(0.4, wide * 0.15)],
                Math.min(a[1], b[1]) - 0.05,
                -0.55,
                // on what slopes, each rope ends where it holds
                land.sits ? [0, 1].map((i) => heightOn(path, i ? b[0] - Math.min(0.4, wide * 0.15) : a[0] + Math.min(0.4, wide * 0.15)) - 0.05) : undefined, // prettier-ignore
              );
          }
          ({ paint, cover } = land.dish);
        } else {
          const w = special?.grow ?? 0, // (pieces of one body reach into each other a little, and show no seam)
            isStone = q.look === 'stone',
            s = solidOfBlock(w ? { ...q, u0: q.u0 - w, u1: q.u1 + w, y0: q.y0 - w, y1: q.y1 + w } : q, {
              front: isStone ? 0.86 : 1.1,
              back: -1.7,
            }),
            free = isStone && special?.press ? push2(special.press, sd) : (special?.press ?? push2(land.press, sd)),
            much = isStone && special?.press ? 1 : 0.5;
          f = special?.field ?? bodyOf([s], (x, y, z) => much * free(x, y, z), special?.round ?? 0.3);
          box = [
            [q.u0 - 0.5, q.y0 - 0.5, -2.2],
            [q.u1 + 0.5, q.y1 + 0.5, 1.7],
          ];
          paint = land.paint;
          cover = land.moving ?? land.cover;
        }
        if (special) ({ paint, cover } = { paint, cover, ...special });
        if (box[1].some((v, i) => v - box[0][i] < 0.05)) continue;
        const small = Math.min(box[1][0] - box[0][0], 12),
          n = net(
            f,
            box[0],
            box[1],
            small < 5 ? 0.12 : land.sits && path && small > 8 ? 0.21 : land.sits ? 0.17 : 0.15,
          );
        if (n.I.length) parts[q.id] = put(seen(skinned(n, f, paint, 0.35)), cover, to);
        await rest();
      }
      for (const [to, all] of ropes) for (const list of all.values()) put(join(list), land.rope, to);
      // ---- the soft wall
      for (const b of shell.bands) {
        if (land.band?.(b, put)) {
          await rest();
          continue;
        }
        // it has run down from above in folds, thick at the foot, and its upper edge hangs in scallops
        const folds: Field = (x, y, z) => {
            const fold = bumps(x * 1.5 + 0.3 * bumps(x, y * 0.5, 2), y * 0.12, b.u0),
              fine = bumps(x * 3.1 + 5, y * 0.2, 4),
              t = Math.min(1, Math.max(0, (y - b.y0) / (b.y1 - b.y0))),
              high = b.y1 - 0.1 + 0.34 * bumps(x * 0.8, 9, b.u0) + 0.12 * fine,
              q = Math.max(b.u0 - 0.1 - x + 0.3 * fine, x - b.u1 - 0.1 + 0.3 * fine, b.y0 - 0.3 - y, y - high),
              thick = 0.3 + 0.24 * fold + 0.1 * fine + 0.35 * (1 - t) ** 2 + 0.16 * step(0.5, 0, high - y),
              d =
                Math.hypot(Math.max(q + 0.25, 0), Math.max(Math.abs(z + 1.8) - thick + 0.25, 0)) +
                Math.min(0, Math.max(q, Math.abs(z + 1.8) - thick) + 0.25) -
                0.25;
            return d * 0.8;
          },
          f = land.soft.shape?.(b) ?? folds,
          n = net(f, [b.u0 - 0.7, b.y0 - 0.5, -3], [b.u1 + 0.7, b.y1 + 0.8, -0.6], 0.17);
        if (n.I.length) put(skinned(n, f, land.soft.paint, 0.6), land.soft.cover);
        await rest();
      }
      // ---- things
      const things = [],
        falls = [],
        pools = [];
      for (const [i, t] of level.things.entries()) {
        const at = w.things[w.level.things.indexOf(t)] ?? { u: t.u, y: t.y, on: 0 };
        if (t.kind === 'water') {
          const g = land.water(lo - 20, hi + 20);
          g.position.y = t.y;
          root.add(g);
          pools.push([g, at]);
        } else if (t.kind === 'slip' && land.fall) {
          const m = land.fall(t.w ?? 1, t.y, t.y1 ?? t.y + 2, i);
          m.position.x = t.u;
          root.add(m);
          falls.push([m, at]);
        } else if (['sponge', 'plate', 'needle'].includes(t.kind)) {
          const m = land.thing(t.kind, t.w ?? (t.kind === 'plate' ? 1.4 : 1.2), i);
          m.position.set(t.u, t.y, 0);
          root.add(m);
          if (t.kind !== 'needle') things.push([m, at]);
        }
      }
      await rest();
      // ---- far away
      if (land.far) {
        const { field, box, cell, paint } = land.far;
        for (let x = lo - 60; x < hi + 60; x += 32) {
          const n = net(field, [x - 0.01, ...box[0]], [x + 32 + cell, ...box[1]], cell);
          if (n.I.length) put(skinned(n, field, paint, 0.7), land.farCover ?? land.cover, root, false);
          await rest();
        }
        // the mountain with the three stalks, seen again and again as he goes
        if (land.far.peak) {
          const p = mountain(0, -1, 0, 1.35),
            f: Field = (x, y, z) => p(x, y, z) - 0.25 * bumps(x * 0.5, y * 0.9, z * 0.5),
            n = net(f, [-9, -4, -9], [9, 17, 9], 0.5),
            g = skinned(n, f, (x, y, z, ...q) => paint(x + 40, y, z - 40, ...q), 0.6);
          for (let x = lo + 26; x < hi + 30; x += 78)
            put(g, land.farCover ?? land.cover, root, false).position.set(x, 0, -48);
          await rest();
        }
      }
      const ground = (u) => {
          let y = -99;
          for (const s of still) if (s.u0 <= u && s.u1 >= u) y = Math.max(y, topOf(s, u));
          return y;
        },
        around = await land.around({ root, w, stage, level, lo, hi, ground, free: (u, y) => flatAll(u, y), rest });
      const each = await more?.(kit(root), root, w, rest);
      const ridges = new Map();
      let beat = -1;
      return {
        relight(_, l) {
          // the haze begins behind where he walks, however far back the eye stands
          const back = stage.camera.position.z;
          l.fog.near = back + (mine.fog.near - 21);
          l.fog.far = back + (mine.fog.far - 21);
          relight?.(w, l);
        },
        update(w: World, f: Frame) {
          for (const g in groups) {
            const G = w.groups[g];
            if (G) groups[g].position.set(G.du, G.dy, 0);
          }
          for (const id in parts) parts[id].visible = !isGone(w, id);
          for (const [m, t] of things) {
            m.position.set(t.u, t.y, 0);
            if (t.def?.kind === 'sponge') m.scale.y = 1 - 0.45 * t.on;
            else if (t.def?.kind === 'plate') m.scale.y = 1 - 0.5 * t.on;
          }
          for (const [g, t] of pools) g.position.y = t.y;
          for (const [m, t] of falls) {
            const run = t.data?.run ?? 1;
            m.visible = run > 0;
            m.scale.x = m.scale.z = Math.max(0.05, run);
          }
          around?.(w, f);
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
            if (r.shell !== undefined && r.shell !== shell.id) continue;
            const at = r.path.length + r.path[0][0] + r.path[r.path.length - 1][0] + r.depth;
            if (ridges.get(r)?.at === at || r.path.length < 2) continue;
            const old = ridges.get(r);
            if (old) {
              root.remove(old.m);
              old.m.geometry.dispose();
            }
            const m = put(land.ridge(r.path, r.depth), land.soft.cover);
            ridges.set(r, { m, at });
          }
        },
      };
    },
  } as Place;
}
/** A straight rope: three thin strands wound round each other, with no more corners than one sees. */
export function twine(from: number[], to: number[]) {
  const r = 0.075,
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    n = Math.max(3, Math.ceil(long / 0.17)),
    // across it, in the picture
    ax = (to[1] - from[1]) / long,
    ay = -(to[0] - from[0]) / long;
  return join(
    [0, 1, 2].map((q) =>
      strand(
        Array.from({ length: n + 1 }, (_, i) => {
          const a = i * 1.2 + (q * Math.PI * 2) / 3,
            c = Math.cos(a) * r * 0.52,
            t = i / n;
          return [
            from[0] + (to[0] - from[0]) * t + c * ax,
            from[1] + (to[1] - from[1]) * t + c * ay,
            from[2] + Math.sin(a) * r * 0.52,
          ];
        }),
        r * 0.62,
        { sides: 5, step: 0.18 },
      ),
    ),
  );
}
const push2 = (p, sd) => (x, y, z) => p(x + sd, y + sd * 0.3, z);
/** How high a solid is at u. */
function topOf(s: Solid, u: number) {
  let a = s.y0,
    b = s.y1 + 0.02;
  if (s.at(u, b - 0.05) < 0) return s.y1;
  for (let i = 0; i < 12; i++) {
    const m = (a + b) / 2;
    if (s.at(u, m) < 0) a = m;
    else b = m;
  }
  return a;
}
export { melt };
