/** What is in the cave below: black water, cut open like the rock; thick amber sap that runs down from the way above; somebody small in the corner; and a pale flyer (a stand-in) that shows the way back up. The rock itself is in rock.ts and draw.ts. */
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
import { boulder, join, strand } from '../../sculpt';
import { facing } from '../../materials/living';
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

/** Add warm amber bounce light from the slow sap fall + depth crevice darkening to damp clay. */
function withCaveLight(m: any, darkDeep = 0.0) {
  const pw = positionWorld,
    sapPos = vec3(BELOW.sap.u, -1.85, 0.22),
    dist = length(pw.sub(sapPos)),
    sapGlow = exp(dist.mul(-0.72)).mul(smoothstep(-1.35, -0.92, pw.y).oneMinus()),
    // Warm sunbeam bounce spilling faintly into the left side of the lower pocket
    sunSpill = exp(pow(pw.x.add(0.8).div(2.4), 2).negate())
      .mul(smoothstep(-3.6, -1.6, pw.y))
      .mul(0.08);
  if (darkDeep > 0) {
    // Deepen recessed crevices on the back wall & lower basin like cave/rock.ts
    const crevice = smoothstep(-2.35, -1.45, pw.z).mul(0.75).add(0.25);
    m.colorNode = m.colorNode.mul(mix(float(1), crevice, float(darkDeep)));
  }
  m.emissiveNode = m.emissiveNode.add(lin('#ff8820').mul(sapGlow.mul(0.5))).add(lin('#e8924a').mul(sunSpill));
  return m;
}

/** Thick sap with the light low in it: dark orange at the rim, clear in the middle. */
function honey() {
  const m = new MeshPhysicalNodeMaterial(),
    f = facing();
  m.colorNode = lin('#7a2c06');
  m.roughness = 0.12;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.06;
  m.envMapIntensity = 0.6;
  m.emissiveNode = mix(lin('#b43c06'), lin('#ff9a1e'), pow(f, 2.2)).mul(pow(f, 1.3).mul(0.75).add(0.12));
  return m;
}
export function below(root: Group) {
  const g = new Group();
  root.add(g);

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
    surfMat.clearcoat = 0;
    // seen this flat, it would mirror the whole room and turn grey: what it mirrors is laid on by hand below
    surfMat.specularIntensity = 0.12;
    surfMat.envMapIntensity = 0.01;

    const pw = positionWorld;
    // Gentle organic water ripples + concentric rings around hero & ceiling drips
    const tSlow = uBeat.mul(0.07),
      w1 = sin(
        pw.x
          .mul(3.4)
          .add(tSlow)
          .add(sin(pw.z.mul(2.8).sub(tSlow.mul(0.6)))),
      ),
      w2 = sin(pw.z.mul(5.2).sub(tSlow.mul(0.8)).add(pw.x.mul(1.9))),
      rip = w1.mul(0.08).add(w2.mul(0.06));

    const nW = normalize(vec3(w1.mul(0.035).add(w2.mul(0.02)), float(1), w2.mul(0.038).add(w1.mul(0.02))));
    surfMat.normalNode = nW;

    const ring = (cx: any, cz: any, p: any, maxR: number, strength: any) => {
      const d = length(vec2(pw.x.sub(cx), pw.z.sub(cz)));
      const r1 = p.mul(maxR),
        r2 = p.mul(maxR).sub(0.26);
      const c1 = exp(pow(d.sub(r1).div(0.045), 2).negate());
      const c2 = exp(pow(d.sub(r2).div(0.045), 2).negate())
        .mul(smoothstep(0.16, 0.3, p))
        .mul(0.55);
      const fade = smoothstep(0.0, 0.08, p).mul(smoothstep(0.25, 1.0, p).oneMinus());
      return c1.add(c2).mul(fade).mul(strength);
    };

    const heroPhaseA = uBeat.mul(0.045).fract(),
      heroPhaseB = uBeat.mul(0.045).add(0.5).fract(),
      heroRings = ring(uHero.r, float(0), heroPhaseA, 1.5, uHero.g).add(
        ring(uHero.r, float(0), heroPhaseB, 1.5, uHero.g.mul(0.85)),
      );

    const dripRings = ring(float(DRIPS[0][0]), float(DRIPS[0][2]), uDrip0, 1.15, float(0.85))
      .add(ring(float(DRIPS[1][0]), float(DRIPS[1][2]), uDrip1, 1.15, float(0.85)))
      .add(ring(float(DRIPS[2][0]), float(DRIPS[2][2]), uDrip2, 1.15, float(0.85)));

    const allRings = clamp(heroRings.add(dripRings), 0, 1.25);

    // Mirror reflections on deep ink-black water: crisp shimmering ribbons over black depths
    const shimmer = smoothstep(
      0.05,
      0.92,
      sin(pw.x.mul(5.8).add(w2.mul(2.2))).mul(sin(pw.z.mul(8.5).add(w1.mul(2.4)))),
    );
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

    const fres = pow(
      float(1)
        .sub(abs(dot(normalize(normalView), vec3(0, 0, 1))))
        .clamp(0, 1),
      3.0,
    );
    const ringCol = mix(lin('#b8cce6'), lin('#ffd08a'), smoothstep(-0.8, 1.2, pw.x));

    surfMat.emissiveNode = lin('#ffba58')
      .mul(sunMirror.mul(0.65))
      .add(lin('#7a2e1c').mul(rockMirror))
      .add(lin('#ff8e24').mul(sapMirror.mul(0.7)))
      .add(ringCol.mul(allRings.mul(0.65)))
      .mul(float(0.55).add(fres.mul(0.6)));

    const surface = new Mesh(new PlaneGeometry(6.1, 3.1, 28, 10), surfMat);
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(-1.05, BELOW.poolY, -0.73);
    surface.renderOrder = 2;
    surface.frustumCulled = false;
    g.add(surface);
    // the water cut open: brown-black, and one sees him in it, less the deeper he is
    const cut = new MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false });
    cut.roughness = 0.12;
    cut.envMapIntensity = 0.1;
    const d = float(BELOW.poolY).sub(pw.y);
    cut.colorNode = vec3(0.004, 0.003, 0.004);
    cut.emissiveNode = mix(lin('#ffb868'), lin('#c8a090'), smoothstep(-3.5, 1.5, pw.x))
      .mul(smoothstep(0.0, 0.035, d).oneMinus())
      .mul(0.4)
      .add(
        lin('#6a2c14')
          .mul(smoothstep(0, 0.5, d).oneMinus())
          .mul(0.1),
      );
    cut.opacityNode = mix(float(0.86), float(0.985), smoothstep(0.0, 0.8, d));
    const front = new Mesh(new PlaneGeometry(6.0, 1.62), cut);
    front.position.set(-1.05, BELOW.poolY - 0.81, 0.8);
    front.renderOrder = 3;
    front.frustumCulled = false;
    g.add(front);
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

  // ---- 3. The sap: it comes over the edge of the way above, hangs in thick threads, lies in a puddle and runs on over the edge of the floor
  const { u: SU, w: SW, y: SY } = BELOW.sap,
    F = BELOW.niche.y,
    sapMat = honey(),
    sapGroup = new Group();
  sapGroup.position.set(SU, 0, 0);
  g.add(sapGroup);
  const sapH = SY - F + 0.1,
    thread = (x, y0, y1, z0, z1, r, seed, drop) =>
      strand(
        Array.from({ length: 7 }, (_, i) => {
          const t = i / 6;
          return [x + 0.03 * Math.sin(seed + t * 5), y0 + (y1 - y0) * t, z0 + (z1 - z0) * t];
        }),
        (t) =>
          r *
          (1.5 * Math.exp(-t * 7) +
            0.62 +
            (drop ? 0.75 : 0.95) * Math.exp(-(1 - t) * (drop ? 11 : 7)) +
            0.08 * Math.sin(t * 13 + seed)),
        { sides: 12, step: 0.05, bark: 0, seed },
      ),
    clear = (q) => {
      for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
      return q;
    },
    pat = (x, y, z, a, b, c, seed) => boulder([a, b, c], { seed, rough: 0.05, detail: 18 }).translate(x, y, z),
    run = new Mesh(
      join(
        [
          pat(0, SY + 0.1, 0.72, SW * 0.62, 0.12, 0.34, 3),
          thread(-0.33, SY + 0.05, F, 0.86, 0.7, 0.085, 1),
          thread(-0.12, SY + 0.05, F + 0.42, 0.95, 0.96, 0.06, 2, true),
          thread(0.08, SY + 0.05, F, 0.9, 0.72, 0.115, 3),
          thread(0.31, SY + 0.05, F + 0.2, 0.93, 0.92, 0.07, 4, true),
          pat(-0.02, F + 0.02, 0.62, SW * 0.82, 0.075, 0.5, 7),
          thread(-0.28, F + 0.03, F - 0.62, 1.02, 1.2, 0.075, 5, true),
          thread(0.0, F + 0.03, F - 1.15, 1.02, 1.24, 0.095, 6, true),
          thread(0.3, F + 0.03, F - 0.4, 1.02, 1.17, 0.06, 8, true),
        ].map(clear),
      ),
      sapMat,
    );
  run.frustumCulled = false;
  sapGroup.add(run);

  const blobGeo = new SphereGeometry(0.1, 12, 10);
  const blobMesh = new InstancedMesh(blobGeo, sapMat, 6);
  blobMesh.renderOrder = 3;
  blobMesh.frustumCulled = false;
  sapGroup.add(blobMesh);
  const blobSeeds = Array.from({ length: 6 }, (_, i) => ({
    x: i % 2 ? 0.08 : -0.33,
    z: 0.8,
    phase: i * 0.17 + (i % 3) * 0.05,
  }));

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

      // 3. Small clay critter in the niche: gentle idle bob, excited hop when he visits
      const nearPrize = h.shell === 'cave' && Math.hypot(h.u - BELOW.prize.u, h.y - BELOW.prize.y) < 1.8;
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
