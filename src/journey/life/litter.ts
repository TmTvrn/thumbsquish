/**
 * The ground at his feet (B-22):
 * Four clay ground-litter kinds — crumbs, not-quite-pebbles, shed skins, hollow pods —
 * placed in wind-swept heaps along edges and rock bases, NEVER in the middle of the walkable path (|z| < 0.35).
 * Crumbs and pebbles roll/kick aside on twos when he runs past; skins and pods rock in his draft.
 * One InstancedMesh draw call per kind, tinted to match B-10's red-land ochre/rust dust.
 */
// @ts-nocheck
import {
  CylinderGeometry,
  DodecahedronGeometry,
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
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { clamp } from '../../core/math';

export type LitterKind = 'crumb' | 'pebble' | 'skin' | 'pod';

export interface LitterHeap {
  x: number;
  y: number;
  /** Edge z (must lie outside the center running lane |z| < 0.35; enforced automatically) */
  z: number;
  kind: LitterKind;
  count?: number;
  spread?: number;
  seed?: number;
}

export interface LitterPiece {
  kind: LitterKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  rollable: boolean;
  seed: number;
}

/** Minimum distance from z = 0 so the middle of the walkable path stays completely clear. */
export const CLEAR_LANE_HALF = 0.36;

/** Deterministic pseudo-random in [0, 1). */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

/** Push any z coordinate safely outside the center running strip. */
function keepOffCenter(z: number, preferredSide: number): number {
  if (Math.abs(z) >= CLEAR_LANE_HALF) return z;
  const side = z === 0 ? preferredSide : Math.sign(z);
  return side * (CLEAR_LANE_HALF + 0.06);
}

/** Generate wind-swept heaps of ground litter pieces. */
export function createLitterState(heaps: LitterHeap[]): LitterPiece[] {
  const out: LitterPiece[] = [];
  for (let h = 0; h < heaps.length; h++) {
    const heap = heaps[h],
      count = heap.count ?? 10,
      spread = heap.spread ?? 0.9,
      baseSeed = heap.seed ?? h * 37 + 11,
      side = heap.z >= 0 ? 1 : -1,
      baseZ = keepOffCenter(heap.z, side);

    for (let i = 0; i < count; i++) {
      const s = baseSeed + i * 13.7,
        ang = hash(s) * Math.PI * 2,
        rad = Math.pow(hash(s + 1.3), 0.7) * spread,
        dx = Math.cos(ang) * rad * 1.35,
        dz = Math.sin(ang) * rad * 0.45,
        z = keepOffCenter(baseZ + dz, side),
        scale = 0.72 + hash(s + 2.7) * 0.65;

      out.push({
        kind: heap.kind,
        x: heap.x + dx,
        y: heap.y,
        z,
        vx: 0,
        vz: 0,
        rx: hash(s + 3.1) * 0.4,
        ry: hash(s + 4.9) * Math.PI * 2,
        rz: hash(s + 5.7) * 0.4,
        scale,
        rollable: heap.kind === 'crumb' || heap.kind === 'pebble',
        seed: s,
      });
    }
  }
  return out;
}

/** Step one beat (1/12s on twos): kick nearby rollable pieces when he runs past, rock non-rollables. */
export function stepLitterBeat(
  pieces: LitterPiece[],
  hero: { x: number; y: number; vx: number },
  dt = 1 / 12,
) {
  const speed = Math.abs(hero.vx),
    dir = Math.sign(hero.vx) || 1;
  for (const p of pieces) {
    const dx = p.x - hero.x,
      dy = Math.abs(p.y - hero.y);

    if (speed > 0.35 && dy < 0.85 && Math.abs(dx) < 1.15 && Math.abs(p.z) < 1.15) {
      if (p.rollable) {
        const kick = clamp(speed * 0.45, 0.5, 2.8) * (0.75 + hash(p.seed) * 0.5);
        p.vx += dir * kick * 0.65;
        p.vz += Math.sign(p.z) * kick * 0.28;
      } else {
        // Shed skins and hollow pods rock slightly in his draft
        p.rz += dir * 0.14;
      }
    }

    if (Math.abs(p.vx) > 0.01 || Math.abs(p.vz) > 0.01) {
      p.x += p.vx * dt;
      p.z = keepOffCenter(p.z + p.vz * dt, p.z >= 0 ? 1 : -1);
      p.rz -= p.vx * dt * 4.2;
      p.rx += p.vz * dt * 3.5;
      p.vx *= 0.68;
      p.vz *= 0.68;
      if (Math.abs(p.vx) < 0.02) p.vx = 0;
      if (Math.abs(p.vz) < 0.02) p.vz = 0;
    } else if (!p.rollable) {
      p.rz *= 0.72;
    }
  }
}

/** Shared red-land clay dust palette matching B-10 (hide.ts ochre #a3683a / rust #935034). */
const PALETTE: Record<LitterKind, number> = {
  crumb: 0xa3683a, // ochre dust crumb
  pebble: 0x8d6c58, // not-quite-pebble dry clay
  skin: 0xc2a17f, // pale dry shed clay skin
  pod: 0x935034, // hollow warm-rust pod
};

function geomFor(kind: LitterKind) {
  if (kind === 'crumb') {
    return new DodecahedronGeometry(0.065, 0).scale(1.2, 0.65, 0.95).translate(0, 0.035, 0);
  }
  if (kind === 'pebble') {
    // Not quite a pebble: slightly pinched clay lump with a flat bottom
    return new SphereGeometry(0.095, 8, 6).scale(1.25, 0.62, 0.92).translate(0, 0.05, 0);
  }
  if (kind === 'skin') {
    // Curled dry clay shed-skin crescent
    return new TorusGeometry(0.1, 0.03, 6, 10, Math.PI * 1.15).rotateX(Math.PI / 2).translate(0, 0.03, 0);
  }
  // pod: hollow pinched clay pod
  return new CylinderGeometry(0.06, 0.095, 0.14, 7, 1, true).rotateZ(Math.PI / 2.3).translate(0, 0.065, 0);
}

/** Build instanced ground litter (one draw call per kind) acting on twos. */
export function groundLitter(heaps: LitterHeap[]) {
  const root = new Group(),
    pieces = createLitterState(heaps),
    byKind = new Map<LitterKind, { mesh: InstancedMesh; list: LitterPiece[] }>(),
    m = new Matrix4(),
    p = new Vector3(),
    q = new Quaternion(),
    e = new Euler(),
    s = new Vector3();

  for (const kind of ['crumb', 'pebble', 'skin', 'pod'] as LitterKind[]) {
    const list = pieces.filter((c) => c.kind === kind);
    if (!list.length) continue;
    const mat = new MeshStandardNodeMaterial({
      color: PALETTE[kind],
      roughness: kind === 'skin' ? 0.92 : 0.86,
      metalness: 0,
    });
    const mesh = new InstancedMesh(geomFor(kind), mat, list.length);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    root.add(mesh);
    byKind.set(kind, { mesh, list });
  }

  let lastBeat = -1;
  const write = () => {
    for (const { mesh, list } of byKind.values()) {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        p.set(c.x, c.y, c.z);
        e.set(c.rx, c.ry, c.rz);
        q.setFromEuler(e);
        s.setScalar(c.scale);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  write();

  return {
    root,
    pieces,
    update(w: World, f: Frame) {
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      const h = w.hero;
      stepLitterBeat(pieces, { x: h.u, y: h.y, vx: h.vx }, 1 / 12);
      write();
    },
  };
}
