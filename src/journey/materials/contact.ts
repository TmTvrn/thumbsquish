/** The ground goes dark right under him and under his mass, so that neither looks pasted on (the idea is canyon/clay.ts's). A place calls `stand()` every picture and puts `grounded()` on what they stand on. */
// @ts-nocheck
import { Vector4 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Shell } from '../../core/level';
import type { World } from '../../core/world';
import { biggestChunk } from '../level/cup';
import { scaleOf } from '../../rules/tuning';

const { abs, exp, float, positionWorld, smoothstep, uniform } = TSL as any;
/** [x, y of the ground under it, how wide, how near the ground 0..1], him and his mass. */
const WHO = [new Vector4(0, -99, 1, 0), new Vector4(0, -99, 1, 0)];
const who = WHO.map((v) => uniform(v));

/** The highest ledge at or below this place: where a shadow would fall. -99 where there is nothing. */
export function groundUnder(shell: Shell, w: World, u: number, y: number) {
  let best = -99;
  for (const l of shell.ledges) {
    const dy = (l.group && w.groups[l.group]?.dy) || 0;
    for (let i = 1; i < l.path.length; i++) {
      const [a, ya] = l.path[i - 1],
        [b, yb] = l.path[i];
      if (u < a || u > b || b === a) continue;
      const g = ya + ((yb - ya) * (u - a)) / (b - a) + dy;
      if (g <= y + 0.15 && g > best) best = g;
    }
  }
  return best;
}

export function stand(shell: Shell, w: World) {
  const h = w.hero,
    m = biggestChunk(w, shell.id),
    set = (v: Vector4, x: number, y: number, wide: number) => {
      const g = groundUnder(shell, w, x, y);
      v.set(x, g, wide, Math.max(0, 1 - (y - g) / 1.6));
    };
  set(WHO[0], h.u, h.y, 0.62 * scaleOf(h.size));
  if (m) set(WHO[1], m.x, m.y, m.r * 1.2);
  else WHO[1].w = 0;
}

export const contact = () => {
  let k = float(1);
  for (const w of who) {
    const p = positionWorld,
      x = p.x.sub(w.x).sub(0.05).div(w.z),
      z = p.z.div(w.z.mul(0.85)),
      near = smoothstep(0.1, 0.4, abs(p.y.sub(w.y))).oneMinus(),
      d = x.mul(x).add(z.mul(z));
    k = k.mul(
      float(1).sub(
        exp(d.mul(-1.5))
          .mul(0.5)
          .add(exp(d.mul(-5)).mul(0.3))
          .mul(w.w)
          .mul(near),
      ),
    );
  }
  return k;
};

/** Puts the shadow on a material: on its colour, on the light it takes from around, and on what it gives off itself. */
export function grounded<M>(m: M & Record<string, any>): M {
  const k = contact();
  if (m.colorNode) m.colorNode = m.colorNode.mul(k);
  if (m.emissiveNode) m.emissiveNode = m.emissiveNode.mul(k);
  m.aoNode = (m.aoNode ?? float(1)).mul(k);
  return m;
}
