/**
 * Four reactive grey plants (B-9), one instanced draw per kind, acting on twos.
 *   puff (puff-cairn), ring (chime-spindles), cling (velcro-bur), spit (cup-spitter).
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
  Vector3,
} from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { join } from '../../sculpt';
import {
  createPlantState,
  stepPlantsBeat,
  type PlantKind,
  type PlantPhase,
  type PlantSpot,
  type PlantState,
} from './rules';
import { createSpitterRule, stepSpitterRule, type SpitterRule } from './spit';

export type { PlantKind, PlantPhase, PlantSpot, PlantState, SpitterRule };
export { createPlantState, stepPlantsBeat, createSpitterRule, stepSpitterRule };

function geomFor(kind: PlantKind) {
  if (kind === 'puff') {
    const a = new CylinderGeometry(0.24, 0.34, 0.22, 12).translate(0, 0.11, 0);
    const b = new CylinderGeometry(0.18, 0.28, 0.22, 12).translate(0, 0.31, 0);
    const c = new CylinderGeometry(0.12, 0.2, 0.18, 12).translate(0, 0.49, 0);
    return join([a, b, c]);
  }
  if (kind === 'ring') {
    const stem = new CylinderGeometry(0.06, 0.09, 0.9, 10).translate(0, 0.45, 0);
    const collar = new CylinderGeometry(0.14, 0.14, 0.12, 10).translate(0, 0.65, 0);
    return join([stem, collar]);
  }
  if (kind === 'cling') {
    const dome = new SphereGeometry(0.22, 10, 8).translate(0, 0.18, 0);
    const n1 = new SphereGeometry(0.08, 6, 6).translate(0.16, 0.24, 0.08);
    const n2 = new SphereGeometry(0.08, 6, 6).translate(-0.15, 0.26, 0.06);
    const n3 = new SphereGeometry(0.08, 6, 6).translate(0, 0.36, 0);
    return join([dome, n1, n2, n3]);
  }
  // spit: chunky funnel-cup bulb
  const base = new CylinderGeometry(0.18, 0.26, 0.32, 12).translate(0, 0.16, 0);
  const cup = new CylinderGeometry(0.36, 0.18, 0.38, 14).translate(0, 0.48, 0);
  return join([base, cup]);
}

export function reactivePlants(spots: PlantSpot[], shell = 'canyon') {
  const root = new Group(),
    items = createPlantState(spots),
    spitters = spots.filter((s) => s.kind === 'spit').map((s) => createSpitterRule(shell, s.x, s.y, s.aim)),
    byKind = new Map<PlantKind, { mesh: InstancedMesh; list: PlantState[] }>(),
    m = new Matrix4(),
    p = new Vector3(),
    q = new Quaternion(),
    e = new Euler(),
    s = new Vector3();

  for (const kind of ['puff', 'ring', 'cling', 'spit'] as PlantKind[]) {
    const list = items.filter((c) => c.kind === kind);
    if (!list.length) continue;
    const mat = new MeshStandardNodeMaterial({ color: 0x94918c, roughness: 0.82, metalness: 0 });
    const mesh = new InstancedMesh(geomFor(kind), mat, list.length);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    byKind.set(kind, { mesh, list });
  }

  let lastBeat = -1,
    wasAir = false;
  const write = () => {
    for (const [, { mesh, list }] of byKind) {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        p.set(c.x, c.y, c.z);
        e.set(0, 0, c.rot);
        q.setFromEuler(e);
        s.set(c.sx, c.sy, c.sz);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  write();

  return {
    root,
    items,
    spitters,
    update(w: World, f: Frame) {
      const h = w.hero,
        landed = wasAir && h.on !== null;
      wasAir = h.on === null;
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      const spitPhases = spitters.map((sp) => stepSpitterRule(sp, w, 1 / 12));
      stepPlantsBeat(items, { x: h.u, y: h.y, vx: h.vx, landed }, spitPhases, 1 / 12);
      write();
    },
  };
}
