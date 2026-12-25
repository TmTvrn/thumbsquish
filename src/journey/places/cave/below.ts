/**
 * The cave below, second go (A-28):
 * - Curved, hand-pressed clay basin & sloping rock bank shaped like cave/rock.ts (zero flat boxes).
 * - Glossy ink-black water that mirrors the warm sunbeam, ceiling rock, and glowing amber sap,
 *   with concentric surface ripples around Thumbsquish's three eyes and ceiling drips (on twos).
 * - Irregular, cantilevered wet clay rock ledges with trodden ochre tops and a deeply folded,
 *   craggy clay back wall.
 * - Thick slow glowing amber/rust sap with internal warm light and oozing blobs on twos.
 */
// @ts-nocheck
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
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
import { fbm, join, noise } from '../../sculpt';
import { damp1 } from './small';
import { BELOW } from './level';

const {
  abs,
  clamp,
  dot,
  exp,
  float,
  length,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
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

/**
 * Organic cantilevered rock shelf: flat walkable ochre cap (top at +h/2) or tapered,
 * pinched, thumb-dented clay rock underside (curved ends, irregular silhouette, no box corners).
 */
function rockLedge(w: number, h: number, d: number, seed: number, cap = false, sx = 12, sy = 4, sz = 4) {
  const g = new BoxGeometry(w, h, d, sx, sy, sz),
    pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const nx = x / (w * 0.5 || 1),
      ny = y / (h * 0.5 || 1),
      nz = z / (d * 0.5 || 1);
    // Taper underside inward like a real cantilevered clay shelf; round ends smoothly
    const underTaper = cap ? 1 - Math.max(0, -ny) * 0.14 : 1 - Math.max(0, -ny) * 0.34;
    const endRound = 1 - 0.16 * nx * nx * nz * nz;
    const corner = Math.max(0, Math.hypot(nx * 0.92, ny * 0.88, nz * 0.92) - 0.92);
    const shrink = Math.max(0.62, (1 - corner * 0.28) * underTaper * endRound);
    x *= shrink;
    z *= shrink;
    if (!cap || ny < 0.82) y *= Math.max(0.68, 1 - corner * 0.22);

    // Hand-pressed clay lumps & thumb dents
    const n1 = fbm(x * 1.55 + seed * 3.1, y * 2.2 + seed, z * 1.7, 2),
      n2 = noise(x * 3.8 + seed, y * 3.4, z * 3.2 + seed * 2.1);
    const frontWave = Math.sin(nx * 2.6 + seed) * 0.08 * (nz > 0 ? 1 : 0.4);
    x += (0.07 * n1 + 0.02 * n2) * nx;
    z += 0.08 * n1 + 0.025 * n2 + frontWave;
    if (cap && ny > 0.82) {
      // Flat walkable top with gentle natural clay roll at the very rim
      const lipRoll = Math.max(0, Math.hypot(nx * 0.9, nz * 0.9) - 0.78) * 0.14;
      y = h * 0.5 + 0.014 * n1 - lipRoll;
    } else {
      // Lumpy hanging lobes on underside
      const lobe = ny < -0.3 ? (0.09 * n1 + 0.04 * Math.sin(x * 2.7 + seed)) : 0.04 * n1;
      y += lobe;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Curved, sloping clay basin & bank beneath fly1 and the sap niche (x = 1.1..8.45, y = -3.95..-2.25).
 * Replaces the old hard vertical black/orange box seam with a sweeping, thumb-dented clay bank
 * that curves naturally down into the dark pool basin on the left.
 */
function curvedBank(x0: number, x1: number, yTop: number, yBot: number, zFront: number, zBack: number) {
  const nx = 26,
    ny = 10,
    nz = 5,
    g = new BoxGeometry(x1 - x0, yTop - yBot, zFront - zBack, nx, ny, nz),
    pos = g.attributes.position,
    cx = (x0 + x1) / 2,
    cy = (yTop + yBot) / 2,
    cz = (zFront + zBack) / 2;
  for (let i = 0; i < pos.count; i++) {
    let lx = pos.getX(i),
      ly = pos.getY(i),
      lz = pos.getZ(i);
    const u = (lx + (x1 - x0) / 2) / (x1 - x0), // 0 (pool edge) .. 1 (right end)
      v = (ly + (yTop - yBot) / 2) / (yTop - yBot), // 0 (bottom) .. 1 (top)
      w = (lz + (zFront - zBack) / 2) / (zFront - zBack); // 0 (back) .. 1 (front)

    // Smooth, rounded clay rock shoulder curving down into the dark water basin on the left (u = 0..0.30)
    const tL = Math.max(0, 1 - u / 0.3);
    const sL = tL * tL * (3 - 2 * tL);
    const wx = cx + lx,
      wy = cy + ly,
      wz = cz + lz;
    const fold = fbm(wx * 0.9 + 4, wy * 1.35, wz * 0.9, 3) * 0.14;
    const dent = noise(wx * 2.4 + 11, wy * 2.6, wz * 2.0) * 0.04;
    // Softly bulge front face like hand-pressed clay, tapering back into the pool on the left
    const frontBulge = Math.sin(v * Math.PI) * 0.14 * w - sL * 0.35 * w;

    let x = wx + sL * (1 - v) * 0.22 + dent * 0.4;
    let y = wy - sL * (yTop - yBot) * 0.78 * v + (v > 0.92 ? 0.015 * fold : fold * 0.65 + dent);
    let z = wz + frontBulge + fold * (0.4 + 0.55 * w) + dent;

    if (v > 0.94 && x > 1.95) {
      const edgeDrop = Math.max(0, w - 0.8) * 0.26;
      y = yTop - edgeDrop + 0.012 * noise(x * 2.5, z * 2.5, 3);
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Craggy, folded clay back wall behind the right-hand lower cavern (x = 1.0..8.6, y = -4.0..-1.15).
 * Deep vertical ridges, swelling clay ribs, and recessed crevices matching cave/rock.ts's deep().
 */
function craggyBackWall() {
  const nx = 28,
    ny = 12,
    g = new PlaneGeometry(7.8, 2.9, nx, ny),
    pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i),
      ly = pos.getY(i),
      x = 4.8 + lx,
      y = -2.55 + ly;
    // Bold clay ribs & folded crevices
    const r1 = 1 - Math.abs(fbm(x * 0.65 + 0.3 * y, y * 0.9, 5, 3)) * 2.2,
      r2 = fbm(x * 1.5 + 3, y * 1.8, 2, 2),
      arch = Math.exp(-(((x - BELOW.sap.u) / 1.45) ** 2)) * 0.42; // recessed hollow behind the sap fall
    const z = -1.85 + 0.34 * (r1 - 0.35) + 0.14 * r2 - arch;
    pos.setXYZ(i, x, y, Math.min(-1.25, z));
  }
  g.computeVertexNormals();
  return g;
}

/** Add warm amber bounce light from the slow sap fall + depth crevice darkening to damp clay. */
function withCaveLight(m: any, darkDeep = 0.0) {
  const pw = positionWorld,
    sapPos = vec3(BELOW.sap.u, -1.85, 0.22),
    dist = length(pw.sub(sapPos)),
    sapGlow = exp(dist.mul(-0.72)).mul(smoothstep(-0.92, -1.35, pw.y)),
    // Warm sunbeam bounce spilling faintly into the left side of the lower pocket
    sunSpill = exp(pow(pw.x.add(0.8).div(2.4), 2).negate()).mul(smoothstep(-3.6, -1.6, pw.y)).mul(0.08);
  if (darkDeep > 0) {
    // Deepen recessed crevices on the back wall & lower basin like cave/rock.ts
    const crevice = smoothstep(-2.35, -1.45, pw.z).mul(0.75).add(0.25);
    m.colorNode = m.colorNode.mul(mix(float(1), crevice, float(darkDeep)));
  }
  m.emissiveNode = m.emissiveNode
    .add(lin('#ff8820').mul(sapGlow.mul(0.5)))
    .add(lin('#e8924a').mul(sunSpill));
  return m;
}

export function below(root: Group) {
  const g = new Group();
  root.add(g);

  // ---- 1. Sculpted wet stone ledges, curved basin bank, and craggy back wall (merged into 3 draws!)
  const tops: [BufferGeometry, [number, number, number]][] = [];
  const stones: (BufferGeometry | [BufferGeometry, [number, number, number]])[] = [];

  for (let i = 0; i < BELOW.fly.length; i++) {
    const l = BELOW.fly[i],
      w = l.u1 - l.u0,
      u = (l.u0 + l.u1) / 2;
    // Trodden pale ochre walkable cap (exact walkable height at l.y)
    tops.push([rockLedge(w, 0.14, 1.38, 11 + i * 7, true, 12, 3, 4), [u, l.y - 0.07, -0.04]]);
    // Tapered, lumpy cantilevered wet-clay rock underside
    if (i > 0) {
      stones.push([rockLedge(w * 0.92, 0.34, 1.18, 31 + i * 5, false, 10, 4, 3), [u, l.y - 0.25, -0.14]]);
    }
  }

  // Niche trodden ochre top + curved organic clay basin bank beneath fly1 & niche (NO vertical box!)
  {
    const n = BELOW.niche,
      w = n.u1 - n.u0,
      u = (n.u0 + n.u1) / 2;
    tops.push([rockLedge(w, 0.16, 1.56, 53, true, 14, 3, 4), [u, n.y - 0.08, -0.05]]);

    // Curved sloping clay bank from the dark pool (x = 1.35) smoothly up under fly1 and the niche (x = 8.45)
    stones.push(curvedBank(1.35, 8.45, n.y - 0.06, -3.95, 0.86, -1.55));

    // Sculpted wet-clay overhang roof over the sap fall & niche
    const r = BELOW.nicheRoof,
      rw = r.u1 - r.u0,
      ru = (r.u0 + r.u1) / 2,
      rh = r.y1 - r.y0;
    stones.push([rockLedge(rw + 0.15, rh + 0.1, 1.68, 67, false, 12, 4, 4), [ru, (r.y0 + r.y1) / 2, -0.04]]);

    // Sculpted clay spout lip where the slow amber sap oozes down
    stones.push([rockLedge(1.15, 0.22, 0.85, 71, false, 8, 3, 3), [BELOW.sap.u, BELOW.sap.y + 0.02, 0.42]]);

    // Back stop rock of the niche (organic clay lobe, strictly below `way`)
    stones.push([rockLedge(0.75, 1.25, 1.72, 73, false, 6, 5, 4), [n.u1 + 0.18, n.y + 0.42, -0.04]]);

    // Subtle dark wet stone rim marking the drop-down crevice on `way`
    stones.push([rockLedge(0.95, 0.07, 1.24, 79, true, 6, 2, 3), [(BELOW.drop.u0 + BELOW.drop.u1) / 2, -0.045, 0.02]]);
  }

  // Materials matching cave/rock.ts (warm ochre tops, deep crimson-oxblood wet clay bank/ledges, dark back wall)
  const topMat = withCaveLight(damp1('ochre', '#c68838', { wet: 0.68, rough: 0.4, bump: 1.15 }));
  const stoneMat = withCaveLight(damp1('oxblood', '#581c1f', { wet: 0.86, rough: 0.34, bump: 1.4 }), 0.4);
  const backMat = withCaveLight(damp1('oxblood', '#381216', { wet: 0.88, rough: 0.32, bump: 1.5 }), 0.72);

  const topMesh = new Mesh(join(tops), topMat);
  topMesh.receiveShadow = true;
  topMesh.castShadow = false;
  topMesh.frustumCulled = false;

  const stoneMesh = new Mesh(join(stones), stoneMat);
  stoneMesh.receiveShadow = true;
  stoneMesh.castShadow = false;
  stoneMesh.frustumCulled = false;

  const backMesh = new Mesh(craggyBackWall(), backMat);
  backMesh.receiveShadow = true;
  backMesh.castShadow = false;
  backMesh.frustumCulled = false;

  g.add(topMesh, stoneMesh, backMesh);

  // ---- 2. Mirror-black still water that reflects the sunbeam, cave rock, and glowing amber sap
  const uBeat = uniform(0),
    uHero = uniform(new Color(0, 0, 0)), // r = hero.u, g = inPool (0..1)
    uDrip0 = uniform(0),
    uDrip1 = uniform(0),
    uDrip2 = uniform(0);

  {
    const surfMat = new MeshPhysicalNodeMaterial();
    // Pitch-black mirror water body with zero flat grey env wash
    surfMat.colorNode = vec3(0.002, 0.003, 0.005);
    surfMat.roughness = 0.03;
    surfMat.metalness = 0.02;
    surfMat.clearcoat = 1.0;
    surfMat.clearcoatRoughness = 0.025;
    surfMat.envMapIntensity = 0.01;

    const pw = positionWorld;
    // Gentle organic water ripples + concentric rings around hero & ceiling drips
    const tSlow = uBeat.mul(0.07),
      w1 = sin(pw.x.mul(3.4).add(tSlow).add(sin(pw.z.mul(2.8).sub(tSlow.mul(0.6))))),
      w2 = sin(pw.z.mul(5.2).sub(tSlow.mul(0.8)).add(pw.x.mul(1.9))),
      rip = w1.mul(0.08).add(w2.mul(0.06));

    const nW = normalize(vec3(w1.mul(0.035).add(w2.mul(0.02)), float(1), w2.mul(0.038).add(w1.mul(0.02))));
    surfMat.normalNode = nW;

    const ring = (cx: any, cz: any, p: any, maxR: number, strength: any) => {
      const d = length(vec2(pw.x.sub(cx), pw.z.sub(cz)));
      const r1 = p.mul(maxR),
        r2 = p.mul(maxR).sub(0.26);
      const c1 = exp(pow(d.sub(r1).div(0.045), 2).negate());
      const c2 = exp(pow(d.sub(r2).div(0.045), 2).negate()).mul(smoothstep(0.16, 0.3, p)).mul(0.55);
      const fade = smoothstep(0.0, 0.08, p).mul(smoothstep(1.0, 0.25, p));
      return c1.add(c2).mul(fade).mul(strength);
    };

    const heroPhaseA = uBeat.mul(0.045).fract(),
      heroPhaseB = uBeat.mul(0.045).add(0.5).fract(),
      heroRings = ring(uHero.r, float(0), heroPhaseA, 1.5, uHero.g)
        .add(ring(uHero.r, float(0), heroPhaseB, 1.5, uHero.g.mul(0.85)));

    const dripRings = ring(float(DRIPS[0][0]), float(DRIPS[0][2]), uDrip0, 1.15, float(0.85))
      .add(ring(float(DRIPS[1][0]), float(DRIPS[1][2]), uDrip1, 1.15, float(0.85)))
      .add(ring(float(DRIPS[2][0]), float(DRIPS[2][2]), uDrip2, 1.15, float(0.85)));

    const allRings = clamp(heroRings.add(dripRings), 0, 1.25);

    // Mirror reflections on deep ink-black water: crisp shimmering ribbons over black depths
    const shimmer = smoothstep(0.05, 0.92, sin(pw.x.mul(5.8).add(w2.mul(2.2))).mul(sin(pw.z.mul(8.5).add(w1.mul(2.4)))));
    // 1. Warm golden sunbeam reflection on the left
    const sunMirror = exp(pow(pw.x.add(1.85).add(rip.mul(2.2)).div(1.25), 2).negate())
      .mul(smoothstep(-1.8, 0.45, pw.z))
      .mul(float(0.16).add(shimmer.mul(0.46)));
    // 2. Subtle warm ceiling clay reflection in the center
    const rockMirror = exp(pow(pw.x.add(0.1).div(1.9), 2).negate())
      .mul(smoothstep(-1.6, 0.3, pw.z))
      .mul(float(0.05).add(shimmer.mul(0.09)));
    // 3. Glowing honey-amber sap reflection on the right edge of the pool
    const sapMirror = exp(pow(pw.x.sub(1.85).add(rip.mul(1.8)).div(1.15), 2).negate())
      .mul(smoothstep(-1.5, 0.55, pw.z))
      .mul(float(0.24).add(shimmer.mul(0.55)));

    const fres = pow(float(1).sub(abs(dot(normalize(normalView), vec3(0, 0, 1)))).clamp(0, 1), 3.0);
    const ringCol = mix(lin('#b8cce6'), lin('#ffd08a'), smoothstep(-0.8, 1.2, pw.x));

    surfMat.emissiveNode = lin('#ffba58')
      .mul(sunMirror.mul(0.65))
      .add(lin('#7a2e1c').mul(rockMirror))
      .add(lin('#ff8e24').mul(sapMirror.mul(0.7)))
      .add(ringCol.mul(allRings.mul(0.65)))
      .mul(float(0.55).add(fres.mul(0.6)));

    // Water spans only the actual basin (-3.9 .. +2.4) so it meets the curved sloping clay bank naturally!
    const surface = new Mesh(new PlaneGeometry(6.3, 2.9, 28, 10), surfMat);
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(-0.75, BELOW.poolY, -0.6);
    surface.renderOrder = 2;
    surface.frustumCulled = false;
    g.add(surface);

    // Subtle dark water front face tucked strictly inside the curved basin (-3.8 .. +1.95),
    // fading organically at its right edge into the curved sloping clay bank (NO sharp black box!).
    const faceMat = new MeshPhysicalNodeMaterial();
    faceMat.transparent = true;
    faceMat.depthWrite = false;
    faceMat.roughness = 0.15;
    faceMat.envMapIntensity = 0.02;
    const fu = uv();
    const meniscus = smoothstep(0.95, 1.0, fu.y);
    const rightFade = smoothstep(1.0, 0.78, fu.x);
    faceMat.colorNode = mix(vec3(0.002, 0.003, 0.005), vec3(0.01, 0.012, 0.018), fu.y);
    faceMat.emissiveNode = mix(lin('#ffb868'), lin('#8eb0d8'), fu.x).mul(meniscus.mul(0.28));
    faceMat.opacityNode = float(0.96).mul(rightFade);

    const face = new Mesh(new PlaneGeometry(5.8, 1.55), faceMat);
    face.position.set(-0.95, BELOW.poolY - 0.775, 0.82);
    face.renderOrder = 3;
    face.frustumCulled = false;
    g.add(face);
  }

  // ---- 2b. Ceiling drips falling into the black pool (1 InstancedMesh, moving on twos)
  const dripMat = new MeshPhysicalNodeMaterial();
  dripMat.colorNode = vec3(0.18, 0.22, 0.28);
  dripMat.emissiveNode = vec3(0.24, 0.26, 0.3);
  dripMat.roughness = 0.06;
  dripMat.clearcoat = 1.0;
  const dripGeo = new SphereGeometry(0.042, 8, 6);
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
    fresSap = pow(float(1).sub(abs(dot(normalize(normalView), vec3(0, 0, 1)))).clamp(0, 1), 2.0),
    ooze = sin(sapV.y.mul(14).add(uBeat.mul(0.38))).mul(0.5).add(0.5),
    amberCore = mix(lin('#b84410'), lin('#e88a1e'), ooze.mul(0.65).add(0.25));
  sapMat.colorNode = amberCore;
  sapMat.emissiveNode = mix(lin('#d95814'), lin('#ffb444'), ooze.mul(0.55).add(fresSap.mul(0.45)))
    .mul(float(0.55).add(fresSap.mul(0.65)));
  sapMat.opacityNode = float(0.82).add(fresSap.mul(0.12));

  const sapGroup = new Group();
  sapGroup.position.set(BELOW.sap.u, 0, 0.52);
  g.add(sapGroup);

  const sapH = BELOW.sap.y - BELOW.niche.y + 0.1,
    sapMid = (BELOW.sap.y + BELOW.niche.y - 0.1) / 2;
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
    const bodyMat = withCaveLight(damp1('ochre', '#cfa166', { wet: 0.45, rough: 0.52 }));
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
