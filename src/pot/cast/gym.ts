/** A try-out level to look at the cast and the drawings (?level=cast). */
import { pot } from '../level/pot';
import { delta } from '../../core/geometry';
import { ORDER } from './memories';
import { TAU } from '../../core/math';
import type { Level } from '../../core/level';
const out = pot.shells.out,
  ring = (id: string, y: number, depth = 1.4) => ({
    id,
    path: Array.from({ length: 60 }, (_, i) => [(i / 59) * TAU, y] as [number, number]),
    depth,
    clay: 'firm' as const,
  });
export const castGym: Level = {
  ...pot,
  id: 'cast',
  doors: [],
  zones: [],
  // a stand-in for the story: they see him, take his gift, are glad. __g.w.things[i].data.force = 'pedal' shows a mode
  script(w, dt) {
    for (const t of w.things) {
      if (t.def.kind !== 'friend') continue;
      t.t += dt;
      const h = w.hero,
        off = h.shell === t.shell ? Math.hypot(delta(w.level.shells[t.shell], h.u, t.u) * 5, h.y - t.y) : 99,
        m0 = t.data.mode,
        near = off < (m0 === 'ask' ? 4 : 3),
        m =
          (t.data.force as string) ??
          (t.on >= 1
            ? t.data.mode === 'gift' && t.t > 3.2
              ? 'glad'
              : t.data.mode === 'glad'
                ? 'glad'
                : 'gift'
            : near
              ? 'ask'
              : m0 === 'ask' || (m0 === 'miss' && t.t < 1.3)
                ? 'miss'
                : 'need');
      if (m !== t.data.mode) {
        t.data.mode = m;
        t.t = 0;
      }
    }
  },
  shells: {
    ...pot.shells,
    out: {
      ...out,
      ledges: [out.ledges[0], ring('r1', 5), ring('r2', 10), ring('r3', 15, 1.1), ring('r4', 20, 1.1)],
      blocks: [],
      bands: [],
    },
  },
  things: [
    // ring 1 (y 5): the goat, the cast. ring 2 (y 10): the thumb and the scenes. The pan (y 0): hints. Ring 3 (y 15): prints and more scenes
    { id: 'goat', kind: 'frieze', art: 'goat', shell: 'out', u: 0, y: 5.35, frames: 5, span: 2.0 },
    { id: 'goatin', kind: 'frieze', art: 'goat', shell: 'in', u: 0.5, y: 2.75, span: 2.2 },
    { id: 'pin', kind: 'print', shell: 'in', u: -1, y: 2.4 },
    { id: 'fi', kind: 'friend', who: 'slice', shell: 'in', u: 1.9, y: 2.4 },
    { id: 'f1', kind: 'friend', who: 'crust', shell: 'out', u: 3.0, y: 5 },
    { id: 'f2', kind: 'friend', who: 'cutout', shell: 'out', u: 3.6, y: 5 },
    { id: 'f3', kind: 'friend', who: 'slice', shell: 'out', u: 4.2, y: 5 },
    { id: 'thumb', kind: 'thumb', shell: 'out', u: 0, y: 10 },
    { id: 'fin', kind: 'finial', shell: 'out', u: 2.2, y: 5 },
    ...['making', 'forgotten', 'shelf', 'wheel'].map((art, i) => ({
      id: art,
      kind: 'frieze',
      art,
      shell: 'out',
      u: i * 1.57,
      y: 10.5,
      span: 1.4,
    })),
    ...['fish', 'birds', 'runner', 'hands'].map((art, i) => ({
      id: art,
      kind: 'frieze',
      art,
      shell: 'out',
      u: i * 1.57,
      y: 15.5,
      span: 1.4,
    })),
    ...['friends', 'finial', 'night', 'herd'].map((art, i) => ({
      id: 'z' + art,
      kind: 'frieze',
      art,
      shell: 'out',
      u: i * 1.57,
      y: 20.5,
      span: 1.4,
    })),
    ...['run', 'jump', 'press', 'crawl', 'spring', 'slam'].map((art, i) => ({
      id: 'h' + art,
      kind: 'hint',
      art,
      shell: 'out',
      u: 0.35 + i * 1.0,
      y: 12.6,
    })),
    ...['throw', 'throwUp', 'call', 'plate', 'gift', 'pull', 'wire', 'where']
      .filter((a) => a !== 'throw')
      .map((art, i) => ({
        id: 'h' + art,
        kind: 'hint',
        art,
        shell: 'out',
        u: 0.4 + i * 0.88,
        y: 7.6,
        ...(art === 'where' ? { to: { shell: 'out', u: 3, y: 12 } } : {}),
      })),
    ...ORDER.map((art, i) => ({ id: 'p' + art, kind: 'print', art, shell: 'out', u: i * 0.68, y: 0 })),
  ],
};
