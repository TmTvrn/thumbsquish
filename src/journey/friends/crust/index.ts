/**
 * The rock lady (Crust) in grey (B-16):
 * Three askew stacked grey stone cushions (per working pick crust-b + crust-a's cracks and pride),
 * a recessed hollow in her upper back, lime-green clay veins that fill from back to eyes & mouth when mended,
 * and heavy stone lids acting strictly on twos.
 */
// @ts-nocheck
import { Group, Mesh, MeshStandardNodeMaterial, SphereGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { createCrustState, stepCrust, type CrustState } from './rules';

export * from './rules';

export function buildCrust(state: CrustState = createCrustState('canyon', 2, 0, -1)) {
  const root = new Group();
  root.position.set(state.u, state.y, -0.35);

  const stoneMat = new MeshStandardNodeMaterial({ color: 0x8f8a84, roughness: 0.88, metalness: 0 }),
    darkMat = new MeshStandardNodeMaterial({ color: 0x2a2725, roughness: 0.92, metalness: 0 }),
    limeMat = new MeshStandardNodeMaterial({
      color: 0xacc202,
      emissive: 0x5c6d00,
      emissiveIntensity: 0,
      roughness: 0.65,
      metalness: 0,
    });

  // Three askew cushions (bottom wide, mid shifted slightly left, head tilted right — never a snowman)
  const bot = new Mesh(new SphereGeometry(0.72, 16, 12).scale(1.18, 0.56, 1.05), stoneMat);
  bot.position.set(0, 0.36, 0);
  const mid = new Mesh(new SphereGeometry(0.56, 16, 12).scale(1.12, 0.54, 1.0), stoneMat);
  mid.position.set(-0.08, 0.86, 0.04);
  mid.rotation.z = 0.09;
  const head = new Group();
  head.position.set(0.06, 1.32, 0.06);
  const headMesh = new Mesh(new SphereGeometry(0.4, 16, 12).scale(1.06, 0.82, 0.96), stoneMat);
  head.add(headMesh);

  // Recessed hollow in her back (on -face side of mid cushion)
  const hole = new Mesh(new SphereGeometry(0.24, 12, 10).scale(0.85, 0.95, 0.85), darkMat);
  hole.position.set(-state.face * 0.48, 0.94, -0.14);

  // Lime fill plug + 3 progressive seam veins (back -> mid -> face/eyes)
  const fillPlug = new Mesh(new SphereGeometry(0.21, 10, 8), limeMat);
  fillPlug.position.copy(hole.position);
  fillPlug.scale.setScalar(0.001);

  const seamLow = new Mesh(new SphereGeometry(0.58, 14, 8).scale(1.14, 0.09, 1.02), limeMat);
  seamLow.position.set(-0.04, 0.62, 0.02);
  seamLow.scale.setScalar(0.001);

  const seamHigh = new Mesh(new SphereGeometry(0.44, 14, 8).scale(1.08, 0.08, 0.98), limeMat);
  seamHigh.position.set(0.02, 1.08, 0.05);
  seamHigh.scale.setScalar(0.001);

  // Eyes & heavy proud lids on her face (+face side)
  const eyeL = new Mesh(new SphereGeometry(0.075, 10, 8), darkMat);
  const eyeR = new Mesh(new SphereGeometry(0.075, 10, 8), darkMat);
  eyeL.position.set(state.face * 0.32, 0.04, 0.14);
  eyeR.position.set(state.face * 0.32, 0.04, -0.14);
  const lidL = new Mesh(new SphereGeometry(0.085, 10, 8).scale(1.05, 0.6, 1.05), stoneMat);
  const lidR = new Mesh(new SphereGeometry(0.085, 10, 8).scale(1.05, 0.6, 1.05), stoneMat);
  lidL.position.set(state.face * 0.33, 0.09, 0.14);
  lidR.position.set(state.face * 0.33, 0.09, -0.14);
  head.add(eyeL, eyeR, lidL, lidR);

  for (const obj of [bot, mid, headMesh]) obj.castShadow = obj.receiveShadow = true;
  root.add(bot, mid, head, hole, fillPlug, seamLow, seamHigh);

  let lastBeat = -1;
  const pose = () => {
    const p = state.puff,
      v = state.vein;
    bot.scale.set(p, 1 / Math.sqrt(p), p);
    mid.scale.set(p, 1 + (p - 1) * 0.6, p);
    head.rotation.z = state.tilt;
    lidL.position.y = lidR.position.y = 0.11 - state.lid * 0.06;
    fillPlug.scale.setScalar(v > 0.02 ? Math.min(1, v * 2.5) : 0.001);
    seamLow.scale.setScalar(v > 0.25 ? Math.min(1, (v - 0.25) * 2.2) : 0.001);
    seamHigh.scale.setScalar(v > 0.55 ? Math.min(1, (v - 0.55) * 2.4) : 0.001);
    limeMat.emissiveIntensity = v > 0.75 ? (v - 0.75) * 2.2 : 0;
  };
  pose();

  return {
    root,
    state,
    update(w: World, f: Frame) {
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      stepCrust(state, w, 1 / 12);
      pose();
    },
  };
}
