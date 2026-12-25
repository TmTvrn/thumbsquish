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
import { join } from '../../sculpt';
import { createSmallState, stepSmallBeat, type LumpState, type SmallKind, type SmallSpot } from './rules';

export type { SmallKind, SmallSpot, LumpState };
export { createSmallState, stepSmallBeat };

function geomFor(kind: SmallKind) {
  if (kind === 'stack') {
    const body = new CylinderGeometry(0.28, 0.3, 0.22, 14).translate(0, 0.11, 0);
    const eye = new SphereGeometry(0.055, 8, 8).translate(0, 0.12, 0.28);
    return join([body, eye]);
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

  let lastBeat = -1;
  const write = () => {
    for (const [kind, { mesh, list, mat }] of byKind) {
      let glowSum = 0;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        p.set(c.x, c.y, c.z);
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
  };
  write();

  return {
    root,
    items,
    update(w: World, f: Frame) {
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      const h = w.hero,
        chunks = w.chunks.filter((ch) => ch.shell === h.shell).map((ch) => ({ x: ch.u, y: ch.y, vx: ch.vx, vy: ch.vy }));
      stepSmallBeat(items, { x: h.u, y: h.y, vx: h.vx, chunks }, 1 / 12);
      write();
    },
  };
}
