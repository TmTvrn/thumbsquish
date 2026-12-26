/** Him from last time (race.ts): a hasty model of him in pale unfired clay, half there. It never is in the way: it stands a little behind him and casts no shadow. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { boulder, join, strand } from './sculpt';
import { hide } from './materials/living';
import type { createRace } from './race';

/** Boulders and strands in one: only what both of them have. */
const one = (list) =>
  join(
    list.map((g) => {
      const q = g.index ? g.toNonIndexed() : g;
      for (const k in q.attributes) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
      return q;
    }),
  );
export function createGhost(stage, race: ReturnType<typeof createRace>) {
  let g = null,
    body,
    stalks,
    beat = -1,
    seen = 0;
  function make() {
    const m = hide({ layer: 'ochre', tint: '#d9c6b4', size: 1.4, rough: 0.95 });
    m.transparent = true;
    m.opacity = 0.6;
    g = new Group();
    body = new Mesh(one([boulder([0.42, 0.4, 0.34], { seed: 5, detail: 24 }).translate(0, 0.38, 0), boulder([0.13, 0.09, 0.14], { seed: 6, detail: 10 }).translate(-0.2, 0.05, 0.12), boulder([0.13, 0.09, 0.14], { seed: 7, detail: 10 }).translate(0.2, 0.05, 0.12)]), m); // prettier-ignore
    const eye = (x, y) => [
      strand([[x * 0.5, 0.62, 0], [x * 0.9, 0.62 + (y - 0.62) * 0.6, 0.02], [x, y, 0.03]], () => 0.05, { sides: 8, step: 0.08 }), // prettier-ignore
      boulder([0.125, 0.125, 0.12], { seed: 3 + y, detail: 14 }).translate(x, y, 0.04),
    ];
    stalks = new Mesh(one([...eye(-0.24, 0.98), ...eye(0.02, 1.16), ...eye(0.27, 0.94)]), m);
    g.add(body, stalks);
    for (const q of [body, stalks]) q.renderOrder = 3;
    stage.scene.add(g);
  }
  return {
    update(w, f, wanted: boolean) {
      const q = wanted ? race.other(w) : null;
      if (!q) {
        if (g) g.visible = false;
        seen = 0;
        return;
      }
      if (!g) make();
      g.visible = true;
      g.position.set(q.u, q.y, -0.55);
      if (f.beat === beat) return;
      beat = f.beat;
      seen++;
      // by drawings, like him: long when it flies, wide when it is flat, rocking when it walks
      const fast = Math.min(1, Math.hypot(q.vu, q.vy) / 9),
        tall = (1 - 0.68 * q.flat) * (1 + 0.28 * Math.min(1, Math.abs(q.vy) / 9)),
        s = (0.62 + 0.025 * Math.min(13, q.size)) * Math.min(1, seen / 4);
      g.scale.set(s / Math.sqrt(tall), s * tall, s / Math.sqrt(tall));
      g.rotation.z = Math.abs(q.vu) > 0.5 && Math.abs(q.vy) < 1 ? (beat % 4 < 2 ? 0.09 : -0.09) : -0.02 * q.vu;
      stalks.rotation.z = 0.05 * Math.max(-8, Math.min(8, q.vu)) + 0.05 * fast * (beat % 2 ? 1 : -1);
    },
  };
}
