/**
 * The cave below, in grey blocks: the dark pool (still black water where only his three eyes show),
 * the slow amber sap fall in front of a niche with something small behind it, and four grey ledges
 * with a pale little flyer that waits on the next ledge and moves on when he comes close.
 * Everything animated moves on twos (f.beat).
 */
// @ts-nocheck
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
} from 'three/webgpu';
import { DARK, kit, MID, WALK } from '../grey-blocks';
import { BELOW } from './level';

/** Where the pale flyer perches: each ledge in order, then back up on the main way. */
const STOPS: [number, number][] = [
  [2.45, BELOW.fly[0].y + 0.3],
  [3.85, BELOW.fly[1].y + 0.3],
  [2.3, BELOW.fly[2].y + 0.3],
  [2.55, BELOW.fly[3].y + 0.3],
  [3.05, -0.32],
];

export function below(root: Group) {
  const g = new Group();
  root.add(g);
  const K = kit(g);

  // ---- back wall behind the right-hand lower cavern (strictly below `way`, no extra rock tris)
  K.add(new PlaneGeometry(8.5, 2.8), DARK, 4.6, -2.65, -1.95, { cast: false });

  // ---- the four grey ledges leading from the pool back up (light grey = walkable)
  for (const l of BELOW.fly) {
    const w = l.u1 - l.u0,
      u = (l.u0 + l.u1) / 2;
    K.add(new BoxGeometry(w, 0.16, 1.35), WALK, u, l.y - 0.08, -0.05, { cast: false });
    // small middle-grey underside bracket so each ledge reads cleanly in silhouette
    K.add(new BoxGeometry(w * 0.72, 0.18, 0.9), MID, u, l.y - 0.23, -0.18, { cast: false });
  }

  // ---- the niche floor & low overhang behind the sap fall
  {
    const n = BELOW.niche,
      w = n.u1 - n.u0,
      u = (n.u0 + n.u1) / 2;
    K.add(new BoxGeometry(w, 0.22, 1.6), WALK, u, n.y - 0.11, -0.05, { cast: false });
    K.add(new BoxGeometry(w, 1.5, 1.6), MID, u, n.y - 0.97, -0.05, { cast: false });
    // low ceiling lip over the niche so he visibly ducks under it behind the sap fall
    const r = BELOW.nicheRoof,
      rw = r.u1 - r.u0,
      ru = (r.u0 + r.u1) / 2,
      rh = r.y1 - r.y0;
    K.add(new BoxGeometry(rw, rh, 1.65), MID, ru, (r.y0 + r.y1) / 2, -0.05, { cast: false });
    // back stop wall of the niche (strictly below `way`)
    K.add(new BoxGeometry(0.45, 1.2, 1.7), DARK, n.u1 + 0.18, n.y + 0.45, -0.05, { cast: false });
  }

  // ---- subtle grey-block rim marking the drop-down crevice on `way`
  K.add(new BoxGeometry(0.95, 0.06, 1.25), DARK, (BELOW.drop.u0 + BELOW.drop.u1) / 2, -0.04, 0.02, { cast: false });

  // ---- something small inside the niche (grey stand-in): tiny lump with two little nubs
  const smallOne = new Group();
  smallOne.position.set(BELOW.prize.u, BELOW.prize.y, 0);
  g.add(smallOne);
  {
    const Ks = kit(smallOne);
    Ks.add(new SphereGeometry(0.22, 12, 8), WALK, 0, 0.2, 0, { s: [1.1, 0.9, 0.95], cast: false });
    Ks.add(new SphereGeometry(0.08, 8, 6), 0.78, -0.1, 0.38, 0.08, { cast: false });
    Ks.add(new SphereGeometry(0.08, 8, 6), 0.78, 0.1, 0.38, 0.08, { cast: false });
  }

  // ---- the dark pool: plain black still water surface + dark cut-face in front of z = 0
  // Everything below POOL_Y is behind the dark front face, so only his three eyes show above it.
  {
    const surfaceMat = new MeshStandardNodeMaterial({
      color: 0x030406,
      roughness: 0.18,
      metalness: 0.02,
      envMapIntensity: 0.15,
    });
    const surface = new Mesh(new PlaneGeometry(8.6, 3.2), surfaceMat);
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(0.3, BELOW.poolY, -0.72);
    surface.renderOrder = 2;
    g.add(surface);

    const faceMat = new MeshStandardNodeMaterial({
      color: 0x020305,
      roughness: 0.35,
      metalness: 0,
      envMapIntensity: 0.05,
      transparent: true,
      opacity: 0.97,
      depthWrite: false,
    });
    const face = new Mesh(new PlaneGeometry(8.6, 1.65), faceMat);
    face.position.set(0.3, BELOW.poolY - 0.825, 0.84);
    face.renderOrder = 3;
    g.add(face);
  }

  // ---- the slow fall: thick amber sap sheet + oozing blobs in front of the niche, moving on twos
  const sapMat = new MeshStandardNodeMaterial({
    color: '#c98a35',
    roughness: 0.22,
    metalness: 0,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const sapGroup = new Group();
  sapGroup.position.set(BELOW.sap.u, 0, 0.52);
  g.add(sapGroup);
  const sapH = BELOW.sap.y - BELOW.niche.y + 0.12,
    sapMid = (BELOW.sap.y + BELOW.niche.y - 0.12) / 2;
  const sheet = new Mesh(new BoxGeometry(BELOW.sap.w * 0.88, sapH, 0.1), sapMat);
  sheet.position.set(0, sapMid, 0);
  sheet.renderOrder = 3;
  sapGroup.add(sheet);

  const blobGeo = new CylinderGeometry(0.11, 0.14, 0.36, 8);
  const blobs = Array.from({ length: 5 }, (_, i) => {
    const m = new Mesh(blobGeo, sapMat);
    m.position.set((i - 2) * 0.15, sapMid, 0.04);
    m.renderOrder = 3;
    sapGroup.add(m);
    return { m, phase: i * 0.2 + (i % 2) * 0.07 };
  });

  // ---- the pale little flyer: grey ball with two flaps (NOT a moth), moving on twos
  const flyer = new Group();
  g.add(flyer);
  const Kf = kit(flyer);
  Kf.add(new SphereGeometry(0.16, 12, 8), 0.86, 0, 0, 0, { cast: false });
  const flapGeo = new BoxGeometry(0.22, 0.025, 0.14),
    flapL = new Group(),
    flapR = new Group();
  flapL.position.set(-0.12, 0.02, 0);
  flapR.position.set(0.12, 0.02, 0);
  flyer.add(flapL, flapR);
  kit(flapL).add(flapGeo, 0.76, -0.1, 0, 0, { cast: false });
  kit(flapR).add(flapGeo, 0.76, 0.1, 0, 0, { cast: false });

  // flyer state
  let beat = -1,
    stop = 0,
    flyT = 1,
    fromX = STOPS[0][0],
    fromY = STOPS[0][1],
    toX = STOPS[0][0],
    toY = STOPS[0][1];
  flyer.position.set(fromX, fromY, 0.08);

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
      const t = beat / 12;

      // 1. Slow sap fall: oozes down on twos
      const dropSpan = sapH;
      for (const b of blobs) {
        const p = (t * 0.38 + b.phase) % 1;
        b.m.position.y = BELOW.sap.y - p * dropSpan;
        b.m.scale.set(1 - 0.18 * p, 0.85 + 0.45 * p, 1);
      }
      sheet.scale.x = 1 + 0.04 * Math.sin(beat * 0.7);

      // 2. Small stand-in in the niche: gentle idle bob, excited hop when he visits
      const nearPrize =
        w.hero.shell === 'cave' &&
        Math.hypot(w.hero.u - BELOW.prize.u, w.hero.y - BELOW.prize.y) < 1.8;
      smallOne.position.y =
        BELOW.prize.y + (nearPrize ? Math.abs(Math.sin(beat * 0.9)) * 0.22 : Math.sin(beat * 0.35) * 0.03);

      // 3. Pale flyer: waits on its ledge until he is close, then flutters to the next
      const h = w.hero;
      if (h.shell === 'cave') {
        if (flyT >= 1) {
          const d = Math.hypot(h.u - toX, h.y + 0.45 - toY);
          if (stop < STOPS.length - 1 && d < 1.35) hopTo(stop + 1);
          else if (stop > 0 && h.y < BELOW.poolY - 0.15 && h.u < 2.2) hopTo(0);
        }
      }
      if (flyT < 1) {
        flyT = Math.min(1, flyT + 1 / 7); // ~7 twos = ~0.58s hop
        const s = flyT * flyT * (3 - 2 * flyT);
        flyer.position.x = fromX + (toX - fromX) * s;
        flyer.position.y = fromY + (toY - fromY) * s + Math.sin(flyT * Math.PI) * 0.35;
        const a = (beat % 2 === 0 ? 0.7 : -0.45);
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
