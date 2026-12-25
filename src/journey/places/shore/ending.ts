/** The shore at the end (A-22 + A-35 `end-3`, Home in the Warm Cup): whoever he has helped gathers near the cup and celebrates on twos as he comes home, a wet glossy mirror-stone shows his faint reflection, and arriving in the warm glowing cup holds a 10-second peaceful tableau that any key cuts short. */
// @ts-nocheck
import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  SphereGeometry,
  Vector2,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Frame } from '../../../core/frame';
import type { Input } from '../../../core/input';
import type { World } from '../../../core/world';
import { clamp } from '../../../core/math';
import { mindOf } from '../../../rules/mind';
import { scaleOf } from '../../../rules/tuning';
import { homeOf } from '../../level/cup';
import { rgb } from '../../materials/living';
import { boulder, join } from '../../sculpt';
import { face, flesh, hewn } from '../../friends/clay';
import { buildCrust, createCrustState } from '../../friends/crust';
import { buildHelper, createHelperState } from '../../friends/helper';
const { exp, float, length, mix, normalLocal, positionLocal, pow, sin, smoothstep, uniform } = TSL as any;

/** Length of the Home in the Warm Cup ending tableau (seconds). */
export const END_LEN = 10;

/** Where the wet mirror-stone stands beside the shore path between the cup (11.75) and the end hole (16.1). */
export const MIRROR = { u: 14.25, y: 1.21, z: -1.18, reach: 2.6 };

/** Bitmask of currently pressed inputs so fresh key presses cut the ending short immediately. */
const inputMask = (i: Input) =>
  (i.x < -0.1 ? 1 : 0) |
  (i.x > 0.1 ? 2 : 0) |
  (i.y < -0.1 ? 4 : 0) |
  (i.y > 0.1 ? 8 : 0) |
  (i.jump ? 16 : 0) |
  (i.squash ? 32 : 0) |
  (i.throw ? 64 : 0) |
  (i.call ? 128 : 0);

/** How far into the ending tableau we are (seconds). 0 when inactive. */
export const endOf = (w: World) => w.flags.endBeat ?? 0;

/** Begin the 10-second Home in the Warm Cup tableau. */
export function beginEnd(w: World) {
  w.flags.endBeat = 0.001;
  w.flags.endDone = 0;
  w.flags.endHeld = inputMask(mindOf(w).prev);
}

/** Cut the ending tableau short immediately and hand camera/control back. */
export function cutEnd(w: World) {
  w.flags.endBeat = 0;
  w.flags.endDone = 1;
  delete w.flags.endHeld;
  if (w.shot?.shell === 'shore') w.shot = null;
}

/** Advance the shore ending tableau by dt seconds. Any fresh key cuts it short immediately. */
export function endBeat(w: World, dt: number) {
  const h = w.hero;
  if (h.shell !== 'shore') {
    if (endOf(w) > 0) {
      w.flags.endBeat = 0;
      delete w.flags.endHeld;
      if (w.shot?.shell === 'shore') w.shot = null;
    }
    return;
  }

  if (!endOf(w)) {
    if (!w.flags.endDone && h.act === 'home' && homeOf(w) > 0) beginEnd(w);
    else return;
  }

  // If he already hopped out of the cup, release the tableau right away
  if (h.act !== 'home') {
    cutEnd(w);
    return;
  }

  const mask = inputMask(mindOf(w).prev),
    held = w.flags.endHeld ?? 0;
  // Once a previously-held key is released, clear its bit; any newly pressed bit cuts it short at once
  if (mask & ~held) {
    cutEnd(w);
    return;
  }
  w.flags.endHeld = held & mask;

  const t = (w.flags.endBeat = endOf(w) + dt);
  if (t >= END_LEN) {
    cutEnd(w);
    return;
  }

  // ---- Beat 1-2 (0 .. 3.0s): warm medium frame on the glowing cup, blooming stalks & cheering friends
  // ---- Beat 3-4 (3.0 .. 10.0s): slow glide wide into the full night shore tableau with the sleepy wader
  const k = clamp((t - 3.0) / 6.2, 0, 1);
  w.shot = {
    shell: 'shore',
    u: 11.75 - 1.75 * k,
    y: 2.55 + 0.55 * k,
    view: 15.6 + 5.2 * k,
    rate: t < 3.0 ? 1.8 : 1.2,
  };
}

/** How clearly his reflection shows in the wet stone (0..1) from where he stands. */
export const mirrorStrength = (w: World) => {
  if (w.hero.shell !== 'shore') return 0;
  const d = Math.hypot(w.hero.u - MIRROR.u, (w.hero.y - MIRROR.y) * 1.4);
  return clamp(1 - d / MIRROR.reach, 0, 1);
};

/** How many friends are gathered on the shore: whoever he helped in w.friends, or the three stand-ins once the cup is lit. */
export const friendsShown = (w: World) => {
  if (w.friends.length > 0) return Math.min(3, w.friends.length);
  return homeOf(w) > 0 ? 3 : 0;
};

/** Strip extra attributes and ensure an index buffer so join() never returns null. */
const clean = (g) => {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
};

/** Whoever is his friend by now, come to the shore: the rock lady left of the cup, the helper right of it, and a small one by the mirror-stone. */
function company(root: Group) {
  const stand = (kind: 'crust' | 'helper' | 'small', x: number, y: number, z: number, body) => {
    const m = new Group();
    m.position.set(x, y, z);
    m.add(body.root);
    body.root.traverse((q) => {
      q.castShadow = false;
    });
    root.add(m);
    return { m, x, y, z, kind, body };
  };
  const her = Object.assign(createCrustState('shore', 9.4, 0.72, 1), { phase: 'glad', vein: 1, gift: 1, lid: 0.26 }),
    it = createHelperState('shore', 13.4, 1.2, 'call');
  // the small one: a pebble with a face
  const clay = flesh(),
    pebble = new Group(),
    ball = hewn([0.29, 0.27, 0.27], {
      seed: 31,
      cuts: 60,
      dyes: ['#7f9aa0', '#8aa5a6', '#748c96'],
      detail: 40,
      sits: 0.8,
    }),
    look = face(
      {
        eyes: { x: 0.095, y: 0.06, z: 0.19, r: 0.075 },
        skin: '#7f9aa0',
        lid: '#6d868f',
        lips: '#4f646c',
        blush: '#a98f8c',
        mouth: { y: -0.06, z: 0.262, w: 0.05 },
      },
      clay,
    );
  pebble.add(new Mesh(ball.g, clay), look.root);
  pebble.position.y = 0.2;
  const nest = new Group();
  nest.add(pebble);
  return [
    stand('crust', 9.4, 0.72, -1.95, buildCrust(her, { held: true, yaw: 0.35 })),
    stand('helper', 13.4, 1.2, -0.62, buildHelper(it, { held: true, steps: false })),
    stand('small', 15.15, 1.24, -0.78, {
      root: nest,
      update: (w, f) =>
        look.set({
          lid: f.beat % 37 < 2 ? 1 : 0.2,
          lookX: clamp((w.hero.u - 15.15) * 0.4, -1, 1),
          lookY: 0.2,
          brow: -0.4,
          mood: endOf(w) > 0 ? 'oh' : 'glad',
        }),
    }),
  ];
}

/** Build the wet glossy mirror-stone slab and his faint clay reflection on its face (3 draws total, < 1.8k tris). */
function wetMirror(root: Group) {
  const slab = boulder([1.08, 1.38, 0.26], { seed: 42, rough: 0.05, scale: 0.7, detail: 14 });
  // flatten the front face into a wet, water-smoothed mirror facet
  const P = slab.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0.12) P.setZ(i, 0.12 + (P.getZ(i) - 0.12) * 0.12);
  slab.computeVertexNormals();

  const alpha = uniform(0),
    uBeat = uniform(0),
    uHeroLocal = uniform(new Vector2(0, -0.35));

  const wetMat = new MeshPhysicalNodeMaterial({
    color: '#080d17',
    roughness: 0.045,
    metalness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    reflectivity: 0.96,
    envMapIntensity: 0.32,
  });
  // deep obsidian-wet mirror face with subtle cool moonlit bevel rim + faint lime bounce where he stands
  const rim = pow(float(1).sub(normalLocal.z.clamp(0, 1)), 2.5),
    bounce = exp(length(positionLocal.xy.sub(uHeroLocal)).mul(-1.6))
      .mul(alpha)
      .mul(smoothstep(0.2, 0.85, normalLocal.z));
  wetMat.emissiveNode = mix(rgb('#060a14'), rgb('#4c6da0'), rim)
    .mul(0.24)
    .add(rgb('#78bc34').mul(bounce.mul(0.36)));

  const stone = new Mesh(slab, wetMat);
  stone.position.set(MIRROR.u, MIRROR.y + 0.92, MIRROR.z);
  stone.rotation.y = -0.14;
  stone.castShadow = false;
  stone.receiveShadow = true;
  root.add(stone);

  // faint translucent clay reflection of him on the stone face + soft lime bounce disc beneath his feet (+0 extra draws)
  const refl = new Group();
  refl.position.set(MIRROR.u, MIRROR.y + 0.06, MIRROR.z + 0.17);
  refl.rotation.y = -0.14;
  root.add(refl);

  const limeParts = [
    // pear-shaped clay body reflection on the dark stone face
    boulder([0.42, 0.44, 0.12], { seed: 5, rough: 0.07, detail: 10 }).translate(0, 0.42, 0),
    // three little eye stalks
    new CylinderGeometry(0.032, 0.045, 0.22, 6).rotateZ(0.28).translate(-0.16, 0.86, 0.02),
    new CylinderGeometry(0.032, 0.045, 0.28, 6).translate(0, 0.92, 0.02),
    new CylinderGeometry(0.032, 0.045, 0.22, 6).rotateZ(-0.28).translate(0.16, 0.86, 0.02),
    // faint horizontal lime-green wet-stone bounce right beneath his feet on the wet ledge
    new CircleGeometry(0.62, 18).rotateX(-Math.PI / 2).translate(0, -0.02, 0.96),
  ];
  const limeMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const ripple = sin(positionLocal.y.mul(22).add(uBeat.mul(0.8)))
      .mul(0.07)
      .add(0.93),
    isFootGlow = smoothstep(0.35, 0.72, positionLocal.z),
    footRadial = smoothstep(0.05, 0.62, length(positionLocal.xz.sub(new Vector2(0, 0.96)))).oneMinus();
  limeMat.colorNode = mix(rgb('#5b942c'), rgb('#a8e24c'), smoothstep(0, 1.1, positionLocal.y)).mul(ripple);
  limeMat.opacityNode = alpha.mul(mix(float(0.68), footRadial.mul(0.34), isFootGlow));
  const bodyMesh = new Mesh(join(limeParts.map(clean)), limeMat);
  bodyMesh.renderOrder = 10;
  bodyMesh.castShadow = false;
  refl.add(bodyMesh);

  // tiny pale eyes with crisp contrast on the reflection
  const eyeParts = [
    new SphereGeometry(0.075, 8, 6).scale(1, 1, 0.4).translate(-0.2, 0.98, 0.05),
    new SphereGeometry(0.085, 8, 6).scale(1, 1, 0.4).translate(0, 1.08, 0.05),
    new SphereGeometry(0.075, 8, 6).scale(1, 1, 0.4).translate(0.2, 0.98, 0.05),
  ];
  const eyeMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  eyeMat.colorNode = rgb('#e4eef8');
  eyeMat.opacityNode = alpha.mul(0.76);
  const eyeMesh = new Mesh(join(eyeParts.map(clean)), eyeMat);
  eyeMesh.renderOrder = 11;
  eyeMesh.castShadow = false;
  refl.add(eyeMesh);

  return { refl, alpha, uBeat, uHeroLocal };
}

/** Add the gathered friends, wet mirror-stone, and 10-second Home in the Warm Cup tableau to the shore. */
export function ending() {
  const root = new Group();
  const buddies = company(root);
  const mirror = wetMirror(root);
  let beat = -1;

  return {
    root,
    update(w: World, f: Frame) {
      // Ending tableau & instant any-key cut update smoothly every frame
      endBeat(w, f.dt);

      if (f.beat === beat) return;
      beat = f.beat;
      mirror.uBeat.value = f.beat;

      // ---- gathered friends: visible for whoever he helped (or all three once the cup is lit)
      const count = friendsShown(w),
        home = homeOf(w) > 0,
        finale = endOf(w) > 0,
        nearCup = w.hero.shell === 'shore' && w.hero.u > 8.5,
        cheer = home || nearCup;

      buddies.forEach((b, i) => {
        // whoever he has met; and when he comes home without having met anybody, all of them all the same
        b.m.visible =
          w.friends.length && b.kind !== 'small' ? w.friends.includes(b.kind) : i < count || (home && count > 0);
        if (!b.m.visible) return;
        b.body.update(w, f);
        const step = (f.beat + i * 3) % 12;
        if (b.kind === 'crust') {
          // Crust: happy shell-bob and gentle shimmy on twos (extra bouncy during finale)
          const bob = cheer ? (step % 4 < 2 ? (finale ? 0.16 : 0.12) : 0) : step < 2 ? 0.03 : 0;
          b.m.position.y = b.y + bob;
          b.m.rotation.z = cheer ? (step % 4 === 1 ? 0.1 : step % 4 === 3 ? -0.1 : 0) : 0;
          b.m.scale.set(1 + bob * 0.4, 1 - bob * 0.25, 1 + bob * 0.4);
        } else if (b.kind === 'helper') {
          // Helper: proud tall stretch & joyful nod on twos
          const stretch = cheer ? (step % 6 < 3 ? (finale ? 0.22 : 0.18) : -0.05) : step < 3 ? 0.04 : 0;
          b.m.position.y = b.y;
          b.m.scale.set(1 - stretch * 0.3, 1 + stretch, 1 - stretch * 0.3);
          b.m.rotation.z = cheer ? (step % 6 < 3 ? -0.11 : 0.07) : 0;
        } else {
          // Small Buddy: cheerful little hop-hops on twos
          const hop = cheer
            ? [0, 0.24, 0.34, 0.2, 0, 0, 0, 0.24, 0.34, 0.2, 0, 0][step] * (finale ? 1.2 : 1)
            : step < 2
              ? 0.05
              : 0;
          b.m.position.y = b.y + hop;
          b.m.scale.set(1 - hop * 0.25, 1 + hop * 0.35, 1 - hop * 0.25);
        }
      });

      // ---- wet mirror-stone reflection: fades in smoothly as he stands near, mirrors his pose on twos
      const k = mirrorStrength(w);
      mirror.alpha.value = k;
      mirror.refl.visible = k > 0.02;
      if (mirror.refl.visible) {
        const h = w.hero,
          sc = scaleOf(h.size),
          dx = clamp((h.u - MIRROR.u) * 0.36, -0.52, 0.52),
          dy = clamp(h.y - MIRROR.y, -0.1, 0.72),
          tilt = Math.abs(h.vx) < 0.2 && f.beat % 16 < 4 ? 0.08 : 0;
        mirror.uHeroLocal.value.set(dx, -0.45 + dy * 0.65);
        mirror.refl.position.set(MIRROR.u + dx, MIRROR.y + 0.08 + dy * 0.65, MIRROR.z + 0.17);
        mirror.refl.rotation.z = tilt;
        mirror.refl.scale.set(sc * (1 + 0.28 * h.squash) * (h.face < 0 ? -1 : 1), sc * (1 - 0.42 * h.squash), sc);
      }
    },
  };
}
