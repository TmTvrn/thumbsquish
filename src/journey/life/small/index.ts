/**
 * Four small creatures (B-8; their bodies in clay.ts), one instanced draw per kind, acting on twos.
 */
// @ts-nocheck
import { Color, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { RUN, SKID, SNAP, beastOf, isSet } from '../../beast/rules';
import { bodyFor, PILE, skinFor, WICK } from './clay';
import { createSmallState, stepSmallBeat, type LumpState, type SmallKind, type SmallSpot } from './rules';

export type { SmallKind, SmallSpot, LumpState };
export { createSmallState, stepSmallBeat };

export function smallLumps(spots: SmallSpot[]) {
  const root = new Group(),
    items = createSmallState(spots),
    byKind = new Map<SmallKind, { mesh: InstancedMesh; list: LumpState[]; mat: any }>(),
    m = new Matrix4(),
    p = new Vector3(),
    q = new Quaternion(),
    e = new Euler(),
    s = new Vector3();

  for (const kind of ['stack', 'flyer', 'jumper', 'glow'] as SmallKind[]) {
    const list = items.filter((c) => c.kind === kind);
    if (!list.length) continue;
    const mat = skinFor(kind);
    const mesh = new InstancedMesh(bodyFor(kind), mat, list.length);
    if (kind === 'stack') list.forEach((c, i) => mesh.setColorAt(i, new Color(PILE[c.tier])));
    mesh.frustumCulled = false; // its instances wander
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    byKind.set(kind, { mesh, list, mat });
  }

  let lastBeat = -1,
    beatCount = 0;
  const write = () => {
    for (const [kind, { mesh, list, mat }] of byKind) {
      let glowSum = 0;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        p.set(c.x, c.y, c.z + c.zOff);
        e.set(0, 0, c.rot);
        q.setFromEuler(e);
        s.set(c.sx, c.sy, c.sz);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
        glowSum += c.glow;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (kind === 'glow') WICK.value = 0.1 + 0.9 * (glowSum / list.length);
    }
  };
  write();

  return {
    root,
    items,
    update(w: World, f: Frame) {
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      beatCount++;
      const h = w.hero,
        chunks = w.chunks
          .filter((ch) => ch.shell === h.shell)
          .map((ch) => ({ x: ch.u, y: ch.y, vx: ch.vx, vy: ch.vy })),
        b = isSet(w, h.shell) ? beastOf(w, h.shell) : null,
        threat = b
          ? { x: b.u, y: b.y, dir: b.dir || 1, charging: b.s === RUN || b.s === SNAP || b.s === SKID }
          : undefined;
      stepSmallBeat(items, { x: h.u, y: h.y, vx: h.vx, chunks, threat }, 1 / 12);
      write();
    },
  };
}
