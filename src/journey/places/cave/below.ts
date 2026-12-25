/**
 * The cave below, built for real (A-17):
 * - Still glossy black water in `low` where only his three eyes show, with concentric surface rings
 *   around him and from ceiling drips (on twos).
 * - Thick slow translucent amber/rust sap with internal warm light and slow oozing blobs (on twos)
 *   in front of a wet stone niche.
 * - Sculpted wet clay stone ledges matching the cave's brick/oxblood/ochre palette, with pale walkable
 *   top edges. The flyer stays a simple pale stand-in (B-20 replaces it later).
 */
// @ts-nocheck
import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { fbm, join } from '../../sculpt';
import { damp1 } from './small';
import { BELOW } from './level';

const {
  abs,
  clamp,
  dot,
  exp,
  float,
  length,
  max,
  mix,
  normalView,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} = TSL as any;

const lin = (h: string) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};

/** Where the pale flyer stand-in perches: each ledge in order, then back up on the main way. */
const STOPS: [number, number][] = [
  [2.45, BELOW.fly[0].y + 0.3],
  [3.85, BELOW.fly[1].y + 0.3],
  [2.3, BELOW.fly[2].y + 0.3],
  [2.55, BELOW.fly[3].y + 0.3],
  [3.05, -0.32],
];

/** Ceiling drip positions over the dark pool: [x, ceilingY, z, periodSecs, phase]. */
const DRIPS: [number, number, number, number, number][] = [
  [-2.1, -1.48, -0.15, 3.4, 0.15],
  [-0.35, -1.42, 0.05, 4.1, 0.58],
  [0.95, -1.52, -0.1, 3.7, 0.82],
];

/** Hand-pressed clay slab: rounded edges and thumb-dented sides, keeping the walkable top flat at +h/2. */
function claySlab(w: number, h: number, d: number, seed: number, flatTop = false, sx = 10, sy = 4, sz = 4) {
  const g = new BoxGeometry(w, h, d, sx, sy, sz),
    pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const nx = x / (w * 0.5 || 1),
      ny = y / (h * 0.5 || 1),
      nz = z / (d * 0.5 || 1);
    // Softly bevel corners so nothing looks like a sharp box
    const edge = Math.max(0, Math.hypot(nx, ny, nz) - 1.0);
    const shrink = 1 - Math.min(0.22, edge * 0.18);
    x *= shrink;
    z *= shrink;
    if (!flatTop || ny < 0.85) y *= shrink;
    // Hand-pressed fbm relief
    const n1 = fbm(x * 1.4 + seed * 3.1, y * 2.1 + seed, z * 1.6, 2),
      n2 = fbm(x * 3.2 + seed, y * 3.0, z * 2.7 + seed * 1.7, 2);
    const bump = 0.055 * n1 + 0.018 * n2;
    x += bump * nx;
    z += bump * (0.6 + 0.4 * Math.abs(nz));
    if (flatTop && ny > 0.85) {
      // Keep top surface level for walking, with tiny natural clay undulation
      y = h * 0.5 + 0.012 * n1;
    } else {
      // Underside hangs slightly organic like pressed clay
      y += bump * (ny < -0.5 ? 1.4 : 0.7);
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Add warm amber bounce light from the slow sap fall onto a damp clay material. */
function withSapBounce(m: any) {
  const sapPos = vec3(BELOW.sap.u, -1.85, 0.25),
    dist = length(positionWorld.sub(sapPos)),
    glow = exp(dist.mul(-0.72)).mul(smoothstep(-0.95, -1.35, positionWorld.y));
  m.emissiveNode = m.emissiveNode.add(lin('#ff8d28').mul(glow.mul(0.55)));
  return m;
}

export function below(root: Group) {
  const g = new Group();
  root.add(g);

  // ---- 1. Sculpted wet stone & flyer ledges (merged into 2 draw calls: pale ochre tops + wet oxblood stone)
  const tops: [any, [number, number, number]][] = [];
  const stones: [any, [number, number, number]][] = [];

  for (let i = 0; i < BELOW.fly.length; i++) {
    const l = BELOW.fly[i],
      w = l.u1 - l.u0,
      u = (l.u0 + l.u1) / 2;
    // Pale walkable top cap (exact top at l.y)
    tops.push([claySlab(w, 0.14, 1.38, 11 + i * 7, true, 10, 2, 4), [u, l.y - 0.07, -0.04]]);
    // Sculpted wet dark stone body underneath
    stones.push([claySlab(w * 0.88, 0.28, 1.15, 31 + i * 5, false, 8, 3, 3), [u, l.y - 0.24, -0.14]]);
  }

  // Niche floor (pale walkable top + sculpted wet stone base) & low wet stone overhang + back stop
  {
    const n = BELOW.niche,
      w = n.u1 - n.u0,
      u = (n.u0 + n.u1) / 2;
    tops.push([claySlab(w, 0.18, 1.62, 53, true, 12, 2, 4), [u, n.y - 0.09, -0.04]]);
    stones.push([claySlab(w * 0.98, 1.48, 1.56, 59, false, 10, 4, 3), [u, n.y - 0.92, -0.08]]);
    const r = BELOW.nicheRoof,
      rw = r.u1 - r.u0,
      ru = (r.u0 + r.u1) / 2,
      rh = r.y1 - r.y0;
    stones.push([claySlab(rw, rh + 0.06, 1.66, 67, false, 10, 3, 4), [ru, (r.y0 + r.y1) / 2, -0.04]]);
    // Back stop rock of the niche (strictly below `way`)
    stones.push([claySlab(0.55, 1.25, 1.7, 73, false, 4, 5, 4), [n.u1 + 0.18, n.y + 0.45, -0.04]]);
    // Subtle dark wet stone rim marking the drop-down crevice on `way`
    stones.push([claySlab(0.95, 0.07, 1.26, 79, true, 6, 2, 3), [(BELOW.drop.u0 + BELOW.drop.u1) / 2, -0.045, 0.02]]);
    // Craggy dark clay back wall behind the right-hand lower cavern (strictly below `way`)
    stones.push([claySlab(8.6, 2.75, 0.45, 83, false, 14, 6, 2), [4.6, -2.65, -1.95]]);
  }

  const topMat = withSapBounce(damp1('ochre', '#d49a4c', { wet: 0.65, rough: 0.42, bump: 1.0 }));
  const stoneMat = withSapBounce(damp1('oxblood', '#5c2629', { wet: 0.82, rough: 0.36, bump: 1.25 }));

  const topMesh = new Mesh(join(tops), topMat);
  topMesh.receiveShadow = true;
  topMesh.castShadow = false;
  topMesh.frustumCulled = false;

  const stoneMesh = new Mesh(join(stones), stoneMat);
  stoneMesh.receiveShadow = true;
  stoneMesh.castShadow = false;
  stoneMesh.frustumCulled = false;

  g.add(topMesh, stoneMesh);

  // ---- 2. Still glossy black water with concentric surface rings (around hero & drips, on twos)
  const uBeat = uniform(0),
    uHero = uniform(new Color(0, 0, 0)), // r = hero.u, g = inPool (0..1), b = splash pulse
    uDrip0 = uniform(0),
    uDrip1 = uniform(0),
    uDrip2 = uniform(0);

  {
    const surfMat = new MeshPhysicalNodeMaterial();
    surfMat.colorNode = vec3(0.008, 0.01, 0.016);
    surfMat.roughness = 0.06;
    surfMat.metalness = 0.04;
    surfMat.clearcoat = 1.0;
    surfMat.clearcoatRoughness = 0.05;
    surfMat.envMapIntensity = 0.38;

    const pw = positionWorld;
    // Helper: expanding concentric ring band from (cx, cz) at progress p (0..1)
    const ring = (cx: any, cz: any, p: any, maxR: number, strength: any) => {
      const d = length(vec2(pw.x.sub(cx), pw.z.sub(cz)));
      const r1 = p.mul(maxR),
        r2 = p.mul(maxR).sub(0.28);
      const w1 = exp(pow(d.sub(r1).div(0.055), 2).negate());
      const w2 = exp(pow(d.sub(r2).div(0.055), 2).negate()).mul(smoothstep(0.18, 0.32, p)).mul(0.55);
      const fade = smoothstep(0.0, 0.08, p).mul(smoothstep(1.0, 0.25, p));
      return w1.add(w2).mul(fade).mul(strength);
    };

    // Continuous subtle rings radiating from hero when he is floating in the dark pool
    const heroPhaseA = uBeat.mul(0.045).fract(),
      heroPhaseB = uBeat.mul(0.045).add(0.5).fract(),
      heroRings = ring(uHero.r, float(0), heroPhaseA, 1.55, uHero.g)
        .add(ring(uHero.r, float(0), heroPhaseB, 1.55, uHero.g.mul(0.85)));

    // Drip impact rings
    const dripRings = ring(float(DRIPS[0][0]), float(DRIPS[0][2]), uDrip0, 1.15, float(0.8))
      .add(ring(float(DRIPS[1][0]), float(DRIPS[1][2]), uDrip1, 1.15, float(0.8)))
      .add(ring(float(DRIPS[2][0]), float(DRIPS[2][2]), uDrip2, 1.15, float(0.8)));

    const allRings = clamp(heroRings.add(dripRings), 0, 1.2);
    // Warm amber reflection from the slow sap fall on the right side of the water
    const sapRefl = exp(pow(pw.x.sub(BELOW.sap.u - 0.55).div(1.2), 2).negate())
      .mul(smoothstep(-1.4, 0.4, pw.z))
      .mul(0.26);
    // Subtle cool sheen on the ring crests so they read clearly in the dark pocket
    surfMat.emissiveNode = vec3(0.24, 0.3, 0.4)
      .mul(allRings.mul(0.65))
      .add(lin('#ff8d28').mul(sapRefl));

    const surface = new Mesh(new PlaneGeometry(8.6, 3.2, 24, 8), surfMat);
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(0.3, BELOW.poolY, -0.72);
    surface.renderOrder = 2;
    surface.frustumCulled = false;
    g.add(surface);

    // Front cut-face of the black water (in front of z = 0 so only his three eyes show above POOL_Y)
    const faceMat = new MeshPhysicalNodeMaterial();
    faceMat.transparent = true;
    faceMat.depthWrite = false;
    faceMat.roughness = 0.25;
    faceMat.envMapIntensity = 0.06;
    const fy = uv().y; // 1 at top meniscus (POOL_Y), 0 at bottom
    const meniscus = smoothstep(0.955, 1.0, fy);
    faceMat.colorNode = mix(vec3(0.002, 0.003, 0.006), vec3(0.008, 0.012, 0.02), fy);
    faceMat.emissiveNode = vec3(0.12, 0.16, 0.22).mul(meniscus.mul(0.55));
    faceMat.opacityNode = float(0.97);

    const face = new Mesh(new PlaneGeometry(8.6, 1.65), faceMat);
    face.position.set(0.3, BELOW.poolY - 0.825, 0.84);
    face.renderOrder = 3;
    face.frustumCulled = false;
    g.add(face);
  }

  // ---- 2b. Ceiling drips falling into the black pool (1 InstancedMesh, moving on twos)
  const dripMat = new MeshPhysicalNodeMaterial();
  dripMat.colorNode = vec3(0.16, 0.22, 0.3);
  dripMat.emissiveNode = vec3(0.18, 0.24, 0.32);
  dripMat.roughness = 0.08;
  dripMat.clearcoat = 1.0;
  const dripGeo = new SphereGeometry(0.045, 8, 6);
  const dripsMesh = new InstancedMesh(dripGeo, dripMat, DRIPS.length);
  dripsMesh.frustumCulled = false;
  g.add(dripsMesh);

  // ---- 3. Thick slow translucent amber/rust sap with internal warm light (moving on twos)
  const sapMat = new MeshPhysicalNodeMaterial();
  sapMat.transparent = true;
  sapMat.depthWrite = false;
  sapMat.roughness = 0.14;
  sapMat.metalness = 0;
  sapMat.clearcoat = 1.0;
  sapMat.clearcoatRoughness = 0.07;

  const sapV = uv(),
    fres = pow(float(1).sub(abs(dot(normalize(normalView), vec3(0, 0, 1)))).clamp(0, 1), 2.0),
    ooze = sin(sapV.y.mul(14).add(uBeat.mul(0.38))).mul(0.5).add(0.5),
    amberCore = mix(lin('#b84410'), lin('#e88a1e'), ooze.mul(0.65).add(0.25));
  sapMat.colorNode = amberCore;
  // Warm internal glow strongest in the thick core + bright honey-amber rim
  sapMat.emissiveNode = mix(lin('#d95814'), lin('#ffb444'), ooze.mul(0.55).add(fres.mul(0.45)))
    .mul(float(0.55).add(fres.mul(0.65)));
  sapMat.opacityNode = float(0.82).add(fres.mul(0.12));

  const sapGroup = new Group();
  sapGroup.position.set(BELOW.sap.u, 0, 0.52);
  g.add(sapGroup);

  const sapH = BELOW.sap.y - BELOW.niche.y + 0.1,
    sapMid = (BELOW.sap.y + BELOW.niche.y - 0.1) / 2;
  // Gently curved translucent sap curtain (1 draw)
  const curtainGeo = new PlaneGeometry(BELOW.sap.w * 0.92, sapH, 8, 12);
  {
    const pos = curtainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i);
      pos.setZ(i, Math.cos((x / (BELOW.sap.w * 0.5)) * 1.4) * 0.07 + Math.sin(y * 3.5 + x * 4) * 0.02);
    }
    curtainGeo.computeVertexNormals();
  }
  const curtain = new Mesh(curtainGeo, sapMat);
  curtain.position.set(0, sapMid, 0);
  curtain.renderOrder = 3;
  curtain.frustumCulled = false;
  sapGroup.add(curtain);

  // 6 slow oozing sap blobs (1 InstancedMesh, moving on twos)
  const blobGeo = new SphereGeometry(0.11, 10, 8);
  const blobMesh = new InstancedMesh(blobGeo, sapMat, 6);
  blobMesh.renderOrder = 3;
  blobMesh.frustumCulled = false;
  sapGroup.add(blobMesh);
  const blobSeeds = Array.from({ length: 6 }, (_, i) => ({
    x: (i - 2.5) * 0.135,
    z: 0.05 + (i % 2) * 0.03,
    phase: i * 0.17 + (i % 3) * 0.05,
  }));

  // Glossy amber sap puddle at the foot of the fall (1 draw)
  const puddle = new Mesh(new SphereGeometry(0.55, 14, 8), sapMat);
  puddle.scale.set(1.05, 0.14, 0.85);
  puddle.position.set(0, BELOW.niche.y + 0.02, -0.05);
  puddle.renderOrder = 3;
  sapGroup.add(puddle);

  // ---- 4. Something small inside the niche (sculpted warm clay pebble-critter with two bead eyes)
  const smallOne = new Group();
  smallOne.position.set(BELOW.prize.u, BELOW.prize.y, 0);
  g.add(smallOne);
  {
    const bodyMat = withSapBounce(damp1('ochre', '#cfa166', { wet: 0.45, rough: 0.52 }));
    const body = new Mesh(new SphereGeometry(0.22, 12, 8), bodyMat);
    body.scale.set(1.12, 0.88, 0.95);
    body.position.set(0, 0.2, 0);
    const eyeMat = new MeshPhysicalNodeMaterial({ color: 0x161214, roughness: 0.1, clearcoat: 1 });
    const e1 = new Mesh(new SphereGeometry(0.055, 8, 6), eyeMat),
      e2 = new Mesh(new SphereGeometry(0.055, 8, 6), eyeMat);
    e1.position.set(-0.085, 0.34, 0.14);
    e2.position.set(0.085, 0.34, 0.14);
    smallOne.add(body, e1, e2);
  }

  // ---- 5. Pale little flyer stand-in (simple pale clay ball + two flaps, moving on twos; B-20 replaces later)
  const flyer = new Group();
  g.add(flyer);
  const flyerMat = new MeshPhysicalNodeMaterial({
    color: '#dfd6c5',
    roughness: 0.65,
    emissive: '#3a342c',
    emissiveIntensity: 0.35,
  });
  flyer.add(new Mesh(new SphereGeometry(0.15, 12, 8), flyerMat));
  const flapGeo = new BoxGeometry(0.22, 0.024, 0.13),
    flapL = new Group(),
    flapR = new Group();
  flapL.position.set(-0.11, 0.02, 0);
  flapR.position.set(0.11, 0.02, 0);
  flyer.add(flapL, flapR);
  const fl = new Mesh(flapGeo, flyerMat),
    fr = new Mesh(flapGeo, flyerMat);
  fl.position.set(-0.1, 0, 0);
  fr.position.set(0.1, 0, 0);
  flapL.add(fl);
  flapR.add(fr);

  // Animation state (all updated strictly on twos: f.beat)
  let beat = -1,
    stop = 0,
    flyT = 1,
    fromX = STOPS[0][0],
    fromY = STOPS[0][1],
    toX = STOPS[0][0],
    toY = STOPS[0][1];
  flyer.position.set(fromX, fromY, 0.08);
  const M = new Matrix4();
  const dripUniforms = [uDrip0, uDrip1, uDrip2];

  const hopTo = (next: number) => {
    fromX = flyer.position.x;
    fromY = flyer.position.y;
    stop = next;
    toX = STOPS[next][0];
    toY = STOPS[next][1];
    flyT = 0;
  };

  return {
    update(w, f) {
      if (f.beat === beat) return;
      beat = f.beat;
      uBeat.value = beat;
      const t = beat / 12;

      // 1. Dark pool concentric rings around hero & ceiling drips
      const h = w.hero,
        inPool = h.shell === 'cave' && (h.on === 'pool' || (h.y < BELOW.poolY + 0.15 && h.u < 2.1));
      uHero.value.setRGB(h.u, inPool ? 1 : 0, 0);

      for (let i = 0; i < DRIPS.length; i++) {
        const [dx, cy, dz, per, ph] = DRIPS[i],
          c = (t / per + ph) % 1;
        // 0..0.18: falling from ceiling into pool; 0.18..0.65: concentric ring expanding on surface
        if (c < 0.18) {
          const p = c / 0.18,
            y = cy - p * p * (cy - BELOW.poolY);
          M.makeScale(0.75, 1.45, 0.75).setPosition(dx, y, dz);
          dripUniforms[i].value = 0;
        } else {
          M.makeScale(0, 0, 0).setPosition(dx, cy, dz);
          dripUniforms[i].value = Math.min(1, (c - 0.18) / 0.45);
        }
        dripsMesh.setMatrixAt(i, M);
      }
      dripsMesh.instanceMatrix.needsUpdate = true;

      // 2. Thick slow amber sap oozing blobs (on twos)
      for (let i = 0; i < blobSeeds.length; i++) {
        const b = blobSeeds[i],
          p = (t * 0.32 + b.phase) % 1,
          y = BELOW.sap.y - p * sapH,
          sx = 0.95 - 0.18 * p,
          sy = 1.35 + 0.65 * p;
        M.makeScale(sx, sy, 0.85).setPosition(b.x, y, b.z);
        blobMesh.setMatrixAt(i, M);
      }
      blobMesh.instanceMatrix.needsUpdate = true;
      curtain.scale.x = 1 + 0.035 * Math.sin(beat * 0.65);

      // 3. Small clay critter in the niche: gentle idle bob, excited hop when he visits
      const nearPrize =
        h.shell === 'cave' && Math.hypot(h.u - BELOW.prize.u, h.y - BELOW.prize.y) < 1.8;
      smallOne.position.y =
        BELOW.prize.y + (nearPrize ? Math.abs(Math.sin(beat * 0.9)) * 0.22 : Math.sin(beat * 0.35) * 0.025);

      // 4. Pale flyer stand-in: waits on next ledge until he is close, then moves on to the one after
      if (h.shell === 'cave' && flyT >= 1) {
        const d = Math.hypot(h.u - toX, h.y + 0.45 - toY);
        if (stop < STOPS.length - 1 && d < 1.35) hopTo(stop + 1);
        else if (stop > 0 && h.y < BELOW.poolY - 0.15 && h.u < 2.2) hopTo(0);
      }
      if (flyT < 1) {
        flyT = Math.min(1, flyT + 1 / 7);
        const s = flyT * flyT * (3 - 2 * flyT);
        flyer.position.x = fromX + (toX - fromX) * s;
        flyer.position.y = fromY + (toY - fromY) * s + Math.sin(flyT * Math.PI) * 0.35;
        const a = beat % 2 === 0 ? 0.7 : -0.45;
        flapL.rotation.z = -a;
        flapR.rotation.z = a;
      } else {
        flyer.position.x = toX;
        flyer.position.y = toY + Math.sin(beat * 0.45) * 0.04;
        const a = Math.sin(beat * 0.45) * 0.18 + 0.15;
        flapL.rotation.z = -a;
        flapR.rotation.z = a;
      }
    },
  };
}
