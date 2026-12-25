/**
 * Four small creatures as plain grey lumps (B-8), one instanced draw per kind, acting on twos.
 * Smooth grey shapes with two dot eyes at most (amber-tinted glow for wick-lumps).
 */
// @ts-nocheck
import {
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { RUN, SKID, SNAP, beastOf, isSet } from '../../beast/rules';
import { join } from '../../sculpt';
import { createSmallState, stepSmallBeat, type LumpState, type SmallKind, type SmallSpot } from './rules';

export type { SmallKind, SmallSpot, LumpState };
export { createSmallState, stepSmallBeat };

function geomFor(kind: SmallKind) {
  if (kind === 'stack') {
    // Plain clay disc — the pile shares a single wandering eye (per #43)
    return new CylinderGeometry(0.28, 0.3, 0.22, 14).translate(0, 0.11, 0);
  }
  if (kind === 'flyer') {
    const ring = new TorusGeometry(0.26, 0.075, 10, 18).rotateX(Math.PI / 2);
    const e1 = new SphereGeometry(0.04, 8, 8).translate(-0.07, 0.05, 0.25);
    const e2 = new SphereGeometry(0.04, 8, 8).translate(0.07, 0.05, 0.25);
    return join([ring, e1, e2]);
  }
  if (kind === 'jumper') {
    const body = new SphereGeometry(0.26, 12, 10).scale(0.95, 1.18, 0.95).translate(0, 0.28, 0);
    const e1 = new SphereGeometry(0.045, 8, 8).translate(-0.08, 0.36, 0.22);
    const e2 = new SphereGeometry(0.045, 8, 8).translate(0.08, 0.36, 0.22);
    return join([body, e1, e2]);
  }
  // glow: squat amber-lit lump
  const body = new SphereGeometry(0.3, 14, 10).scale(1.08, 0.86, 1.0).translate(0, 0.24, 0);
  const e1 = new SphereGeometry(0.045, 8, 8).translate(-0.09, 0.34, 0.26);
  const e2 = new SphereGeometry(0.045, 8, 8).translate(0.09, 0.34, 0.26);
  return join([body, e1, e2]);
}

export function smallLumps(spots: SmallSpot[]) {
  const root = new Group(),
    items = createSmallState(spots),
    byKind = new Map<SmallKind, { mesh: InstancedMesh; list: LumpState[]; mat: MeshStandardNodeMaterial }>(),
    m = new Matrix4(),
    p = new Vector3(),
    q = new Quaternion(),
    e = new Euler(),
    s = new Vector3();

  for (const kind of ['stack', 'flyer', 'jumper', 'glow'] as SmallKind[]) {
    const list = items.filter((c) => c.kind === kind);
    if (!list.length) continue;
    const mat = new MeshStandardNodeMaterial({
      color: kind === 'glow' ? 0xd49a42 : 0x9b9894,
      emissive: kind === 'glow' ? 0x6b3e08 : 0x000000,
      emissiveIntensity: kind === 'glow' ? 0.8 : 0,
      roughness: 0.78,
      metalness: 0,
    });
    const mesh = new InstancedMesh(geomFor(kind), mat, list.length);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    byKind.set(kind, { mesh, list, mat });
  }

  // One wandering dark eye per stack of 3 discs (hops between tiers on beats)
  const stacks = byKind.get('stack')?.list ?? [],
    stackCount = Math.floor(stacks.length / 3),
    eyeMesh =
      stackCount > 0
        ? new InstancedMesh(
            new SphereGeometry(0.06, 8, 8),
            new MeshStandardNodeMaterial({ color: 0x242220, roughness: 0.5, metalness: 0 }),
            stackCount,
          )
        : null;
  if (eyeMesh) root.add(eyeMesh);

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
      if (kind === 'glow') mat.emissiveIntensity = 0.1 + 0.9 * (glowSum / list.length);
    }
    if (eyeMesh) {
      for (let i = 0; i < stackCount; i++) {
        const tier = Math.floor((beatCount + i * 5) / 8) % 3,
          c = stacks[i * 3 + tier];
        p.set(c.x, c.y + 0.12, c.z + c.zOff + 0.28);
        e.set(0, 0, c.rot);
        q.setFromEuler(e);
        s.set(1, 1, 1);
        m.compose(p, q, s);
        eyeMesh.setMatrixAt(i, m);
      }
      eyeMesh.instanceMatrix.needsUpdate = true;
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
        chunks = w.chunks.filter((ch) => ch.shell === h.shell).map((ch) => ({ x: ch.u, y: ch.y, vx: ch.vx, vy: ch.vy })),
        b = isSet(w, h.shell) ? beastOf(w, h.shell) : null,
        threat = b
          ? { x: b.u, y: b.y, dir: b.dir || 1, charging: b.s === RUN || b.s === SNAP || b.s === SKID }
          : undefined;
      stepSmallBeat(items, { x: h.u, y: h.y, vx: h.vx, chunks, threat }, 1 / 12);
      write();
    },
  };
}
