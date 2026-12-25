/**
 * Life in the cave (A-26): small, tactile, non-Earth stop-motion clay flora & fauna
 * along the wet ledges, pool rim (right of u = 0), and sap niche.
 * Inspired by the B-3 cave plant sheet: dusty-rose puff-bulb nodders, hanging cream/rose
 * drip-threads with teardrop tips, tiny slate-blue cave-polyp clusters, and a quirky
 * clay peeker in the sap niche. Everything animates strictly on twos (f.beat) and uses
 * instancing to stay light on draw calls and triangles.
 */
// @ts-nocheck
import {
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three/webgpu';
import { damp1 } from './small';
import { BELOW } from './level';

/** Shy puff-bulb nodders along the wet ledges and pool rim (all right of u = 0): [u, y, z, scale, phase]. */
export const NODDERS: [number, number, number, number, number][] = [
  [1.92, BELOW.fly[0].y, -0.32, 0.85, 0.1],
  [2.12, BELOW.fly[0].y, -0.42, 1.05, 0.45],
  [2.85, BELOW.fly[0].y, -0.38, 0.9, 0.8],
  [3.55, BELOW.fly[0].y, -0.44, 0.78, 0.25],
  [3.45, BELOW.fly[1].y, -0.34, 0.92, 0.6],
  [4.18, BELOW.fly[1].y, -0.36, 0.75, 0.95],
  [1.85, BELOW.fly[2].y, -0.32, 0.88, 0.3],
  [2.68, BELOW.fly[2].y, -0.36, 0.8, 0.7],
  [2.18, BELOW.fly[3].y, -0.32, 0.82, 0.5],
  [2.92, BELOW.fly[3].y, -0.35, 0.72, 0.15],
  [4.35, BELOW.niche.y, -0.42, 0.95, 0.4],
  [6.15, BELOW.niche.y, -0.45, 0.85, 0.85],
  [7.48, BELOW.niche.y, -0.38, 0.95, 0.2],
  [7.72, BELOW.niche.y, -0.26, 0.72, 0.65],
];

/** Hanging clay drip-threads under the niche overhang and ledge rims: [u, y, z, length, phase]. */
export const THREADS: [number, number, number, number, number][] = [
  [4.82, BELOW.nicheRoof.y0, 0.22, 0.34, 0.1],
  [5.48, BELOW.nicheRoof.y0, 0.18, 0.28, 0.35],
  [5.92, BELOW.nicheRoof.y0, -0.22, 0.4, 0.6],
  [6.45, BELOW.nicheRoof.y0, 0.2, 0.3, 0.85],
  [6.95, BELOW.nicheRoof.y0, -0.25, 0.36, 0.2],
  [7.42, BELOW.nicheRoof.y0, 0.16, 0.26, 0.5],
  [7.85, BELOW.nicheRoof.y0, -0.18, 0.32, 0.75],
  [3.42, BELOW.fly[1].y - 0.2, 0.16, 0.26, 0.15],
  [4.12, BELOW.fly[1].y - 0.2, -0.2, 0.3, 0.55],
  [1.92, BELOW.fly[2].y - 0.2, 0.18, 0.28, 0.4],
  [2.65, BELOW.fly[2].y - 0.2, -0.18, 0.24, 0.8],
  [2.22, BELOW.fly[3].y - 0.2, 0.18, 0.25, 0.25],
  [2.88, BELOW.fly[3].y - 0.2, -0.16, 0.22, 0.7],
  [1.62, -1.18, 0.2, 0.35, 0.3],
];

/** Tiny slate-blue clay cave-polyp bead clusters tucked along ledge corners: [u, y, z, r, phase]. */
const POLYPS: [number, number, number, number, number][] = [
  [1.86, BELOW.fly[0].y + 0.03, 0.26, 0.048, 0.1],
  [1.96, BELOW.fly[0].y + 0.04, 0.32, 0.056, 0.25],
  [2.04, BELOW.fly[0].y + 0.03, 0.24, 0.042, 0.4],
  [3.08, BELOW.fly[0].y + 0.03, 0.3, 0.052, 0.55],
  [3.18, BELOW.fly[0].y + 0.04, 0.24, 0.044, 0.7],
  [3.36, BELOW.fly[1].y + 0.03, 0.28, 0.048, 0.2],
  [3.46, BELOW.fly[1].y + 0.04, 0.22, 0.055, 0.35],
  [4.24, BELOW.fly[1].y + 0.03, 0.26, 0.046, 0.5],
  [1.78, BELOW.fly[2].y + 0.03, 0.26, 0.05, 0.65],
  [1.88, BELOW.fly[2].y + 0.04, 0.2, 0.044, 0.8],
  [2.76, BELOW.fly[2].y + 0.03, 0.28, 0.048, 0.15],
  [2.1, BELOW.fly[3].y + 0.03, 0.24, 0.046, 0.45],
  [2.96, BELOW.fly[3].y + 0.03, 0.22, 0.05, 0.9],
  [4.18, BELOW.niche.y + 0.03, 0.32, 0.054, 0.12],
  [4.28, BELOW.niche.y + 0.04, 0.26, 0.046, 0.28],
  [6.02, BELOW.niche.y + 0.03, 0.34, 0.05, 0.42],
  [6.12, BELOW.niche.y + 0.04, 0.28, 0.044, 0.58],
  [7.55, BELOW.niche.y + 0.03, 0.26, 0.052, 0.74],
  [7.66, BELOW.niche.y + 0.04, 0.32, 0.046, 0.88],
  [7.74, BELOW.niche.y + 0.03, 0.22, 0.042, 0.05],
];

/** Pure reactive state (on twos) for unit testing and view updates. */
export function nodderPose(heroU: number, heroY: number, u: number, y: number, beat: number, phase: number) {
  const d = Math.hypot(heroU - u, heroY + 0.35 - y),
    shy = d < 1.25 ? Math.max(0, 1 - d / 1.25) : 0,
    idle = Math.sin(beat * 0.35 + phase * 6.28),
    scaleY = 1 - 0.58 * shy + 0.04 * idle,
    tiltZ = (heroU < u ? -1 : 1) * shy * 0.65 + idle * 0.1;
  return { shy, scaleY, tiltZ };
}

export function peekerPose(heroU: number, heroY: number, beat: number) {
  const near = heroY < -1.3 && heroU > 3.6 && heroU < 5.9,
    behind = heroY < -1.3 && heroU >= 5.9,
    lean = near ? -0.35 : 0,
    hop = behind ? Math.abs(Math.sin(beat * 0.95)) * 0.2 : Math.sin(beat * 0.4) * 0.025,
    wiggle = behind ? Math.sin(beat * 1.4) * 0.38 : Math.sin(beat * 0.45) * 0.1;
  return { near, behind, lean, hop, wiggle };
}

export function caveLife(root: Group) {
  const g = new Group();
  root.add(g);

  // ---- 1. Shy puff-bulb nodders (2 InstancedMeshes: stalks + dusty-rose clay bulbs)
  const stalkMat = damp1('oxblood', '#756862', { wet: 0.45, rough: 0.55 });
  const bulbMat = damp1('ochre', '#d69c94', { wet: 0.35, rough: 0.5 });
  const stalkGeo = new CylinderGeometry(0.022, 0.042, 0.26, 7);
  stalkGeo.translate(0, 0.13, 0);
  const bulbGeo = new SphereGeometry(0.095, 9, 7);

  const stalks = new InstancedMesh(stalkGeo, stalkMat, NODDERS.length);
  const bulbs = new InstancedMesh(bulbGeo, bulbMat, NODDERS.length);
  stalks.frustumCulled = bulbs.frustumCulled = false;
  g.add(stalks, bulbs);

  // ---- 2. Hanging clay drip-threads (2 InstancedMeshes: cream strands + glossy rose teardrop tips)
  const strandMat = damp1('ochre', '#d9cbb8', { wet: 0.55, rough: 0.45 });
  const tipMat = new MeshPhysicalNodeMaterial({
    color: '#d9a49c',
    roughness: 0.22,
    clearcoat: 0.9,
    emissive: '#3a221c',
    emissiveIntensity: 0.25,
  });
  const strandGeo = new CylinderGeometry(0.014, 0.01, 1, 6);
  strandGeo.translate(0, -0.5, 0);
  const tipGeo = new SphereGeometry(0.036, 7, 6);

  const strands = new InstancedMesh(strandGeo, strandMat, THREADS.length);
  const tips = new InstancedMesh(tipGeo, tipMat, THREADS.length);
  strands.frustumCulled = tips.frustumCulled = false;
  g.add(strands, tips);

  // ---- 3. Tiny slate-blue cave-polyp bead clusters (1 InstancedMesh)
  const polypMat = new MeshPhysicalNodeMaterial({
    color: '#6d8296',
    roughness: 0.35,
    clearcoat: 0.75,
    emissive: '#1e2c38',
    emissiveIntensity: 0.25,
  });
  const polypGeo = new SphereGeometry(1, 8, 6);
  const polyps = new InstancedMesh(polypGeo, polypMat, POLYPS.length);
  polyps.frustumCulled = false;
  g.add(polyps);

  // ---- 4. Quirky sap-niche peeker (warm cream-ochre clay pebble-body + two nodding crest-knobs)
  const peeker = new Group();
  const PEEK_U = 6.38,
    PEEK_Y = BELOW.niche.y;
  peeker.position.set(PEEK_U, PEEK_Y, -0.22);
  g.add(peeker);
  const peekerMat = damp1('ochre', '#d8b798', { wet: 0.4, rough: 0.52 });
  const body = new Mesh(new SphereGeometry(0.14, 10, 8), peekerMat);
  body.scale.set(1.05, 0.92, 0.9);
  body.position.set(0, 0.13, 0);
  const knobL = new Mesh(new SphereGeometry(0.055, 8, 6), bulbMat);
  const knobR = new Mesh(new SphereGeometry(0.055, 8, 6), bulbMat);
  knobL.position.set(-0.07, 0.26, 0.02);
  knobR.position.set(0.07, 0.26, 0.02);
  const eyeMat = new MeshPhysicalNodeMaterial({ color: 0x161214, roughness: 0.08, clearcoat: 1 });
  const pe1 = new Mesh(new SphereGeometry(0.032, 6, 5), eyeMat);
  const pe2 = new Mesh(new SphereGeometry(0.032, 6, 5), eyeMat);
  pe1.position.set(-0.048, 0.16, 0.11);
  pe2.position.set(0.048, 0.16, 0.11);
  peeker.add(body, knobL, knobR, pe1, pe2);

  let beat = -1;
  const M = new Matrix4(),
    P = new Vector3(),
    Q = new Quaternion(),
    S = new Vector3(),
    Z = new Vector3(0, 0, 1);

  return {
    update(w, f) {
      if (f.beat === beat) return;
      beat = f.beat;
      const h = w.hero,
        here = h.shell === 'cave',
        hu = here ? h.u : -99,
        hy = here ? h.y : 99;

      // 1. Update shy puff-bulb nodders on twos
      for (let i = 0; i < NODDERS.length; i++) {
        const [u, y, z, s, ph] = NODDERS[i],
          { scaleY, tiltZ } = nodderPose(hu, hy, u, y, beat, ph);
        Q.setFromAxisAngle(Z, tiltZ);
        P.set(u, y - 0.01, z);
        S.set(s, s * scaleY, s);
        M.compose(P, Q, S);
        stalks.setMatrixAt(i, M);

        const tipH = 0.26 * s * scaleY;
        P.set(u - Math.sin(tiltZ) * tipH, y - 0.01 + Math.cos(tiltZ) * tipH, z);
        S.set(s * (1 + (1 - scaleY) * 0.25), s * (0.9 + 0.12 * scaleY), s);
        M.compose(P, Q, S);
        bulbs.setMatrixAt(i, M);
      }
      stalks.instanceMatrix.needsUpdate = true;
      bulbs.instanceMatrix.needsUpdate = true;

      // 2. Update hanging clay drip-threads on twos
      for (let i = 0; i < THREADS.length; i++) {
        const [u, y, z, len, ph] = THREADS[i],
          d = Math.hypot(hu - u, hy + 0.35 - (y - len)),
          gust = d < 1.4 ? (1 - d / 1.4) * (hu < u ? 0.32 : -0.32) : 0,
          sway = Math.sin(beat * 0.32 + ph * 6.28) * 0.11 + gust;
        Q.setFromAxisAngle(Z, sway);
        P.set(u, y + 0.02, z);
        S.set(1, len, 1);
        M.compose(P, Q, S);
        strands.setMatrixAt(i, M);

        P.set(u + Math.sin(sway) * len, y + 0.02 - Math.cos(sway) * len, z);
        S.set(0.85, 1.35, 0.85);
        M.compose(P, Q, S);
        tips.setMatrixAt(i, M);
      }
      strands.instanceMatrix.needsUpdate = true;
      tips.instanceMatrix.needsUpdate = true;

      // 3. Update tiny slate-blue cave-polyps on twos
      for (let i = 0; i < POLYPS.length; i++) {
        const [u, y, z, r, ph] = POLYPS[i],
          d = Math.hypot(hu - u, hy + 0.2 - y),
          tuck = d < 1.1 ? 1 - d / 1.1 : 0,
          bob = Math.sin(beat * 0.4 + ph * 6.28) * 0.08,
          rr = r * (1 - 0.55 * tuck + bob);
        M.makeScale(rr * 1.05, rr * (0.95 - 0.3 * tuck), rr).setPosition(u, y - tuck * 0.02, z);
        polyps.setMatrixAt(i, M);
      }
      polyps.instanceMatrix.needsUpdate = true;

      // 4. Update quirky sap-niche peeker on twos
      const pk = peekerPose(hu, hy, beat);
      peeker.position.x = PEEK_U + pk.lean * 0.25;
      peeker.position.y = PEEK_Y + pk.hop;
      peeker.rotation.z = pk.lean * 0.45;
      knobL.position.y = 0.26 + pk.wiggle * 0.05;
      knobR.position.y = 0.26 - pk.wiggle * 0.05;
    },
  };
}
