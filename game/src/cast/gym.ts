/** src/cast/gym.ts: a try-out level to look at the cast and the drawings (?level=cast). (CAST's.) */
import { pot } from '../level/pot';
import { delta } from '../geom';
import { TAU, type Level } from '../types';
const out = pot.shells.out, ring = (id: string, y: number, depth = 1.4) => ({ id, path: Array.from({ length: 60 }, (_, i) => [(i / 59) * TAU, y] as [number, number]), depth, clay: 'firm' as const });
export const castGym: Level = {
  ...pot, id: 'cast', doors: [], zones: [], 
  // a stand-in for the story: they see him, take his gift, are glad. __g.w.things[i].data.force = 'pedal' shows a mode
  script(w, dt) { for (const t of w.things) { if (t.def.kind !== 'friend') continue; t.t += dt; const h = w.hero, near = h.shell === t.shell && Math.hypot(delta(w.level.shells[t.shell], h.u, t.u) * 5, h.y - t.y) < 3, m = (t.data.force as string) ?? (t.on >= 1 ? (t.data.mode === 'gift' && t.t > 3.2 ? 'glad' : t.data.mode === 'glad' ? 'glad' : 'gift') : near ? 'see' : 'need'); if (m !== t.data.mode) { t.data.mode = m; t.t = 0; } } },
  shells: { ...pot.shells, out: { ...out, ledges: [out.ledges[0], ring('r1', 5), ring('r2', 10)], blocks: [], bands: [] } },
  things: [
    { id: 'goat', kind: 'frieze', art: 'goat', shell: 'out', u: 0, y: 5.35, frames: 5, span: 2.0 },
    { id: 'f1', kind: 'friend', who: 'crust', shell: 'out', u: 3.3, y: 5 },
    { id: 'f2', kind: 'friend', who: 'cutout', shell: 'out', u: 3.6, y: 5 },
    { id: 'f3', kind: 'friend', who: 'slice', shell: 'out', u: 3.9, y: 5 },
    { id: 'thumb', kind: 'thumb', shell: 'out', u: 0, y: 10 },
    { id: 'fin', kind: 'finial', shell: 'out', u: 2.2, y: 5 },
  ],
};
