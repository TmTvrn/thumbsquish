/** The one with the eye, which gets tired: a lopsided lump that is nearly all mouth and underbite, galloping on two thick fists, and out of its back one long stalk with one enormous eye.
 * Eye, lids, stalk and hide are the ones that look into the cave (parts.ts). The body is a stand-in until it is painted (art/thumbsquish/START-HERE.md).
 * It faces right as built and turns to the left. It changes pose on twos, and its body says what it is at from far off.
 * Also the clay it coughs up, which nobody else draws. Reads only what rules.ts keeps. */
// @ts-nocheck
import { BoxGeometry, Group, Mesh, SphereGeometry, Vector3 } from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Frame } from '../../core/frame';
import { clamp } from '../../core/math';
import type { World } from '../../core/world';
import { LIME, kit } from '../places/grey-blocks';
import { cap, eyeball, flesh, stalk } from './parts';
import {
  EAT,
  FLAT,
  GAG,
  GULP,
  IDLE,
  PANT,
  PEEL,
  RUN,
  SECONDS,
  SEE,
  SKID,
  SLEEP,
  SNAP,
  TURN,
  beastOf,
  coughedUp,
  isSet,
  tired,
  type Lair,
} from './rules';

/** Its colours: the hide of the cave's eye (HIDE is only the name of it here: `skin` takes its place), bone and black. */
const HIDE = '#4a4642',
  BELLY = '#7d4a50',
  TOOTH = '#dccbb2',
  MAW = '#140a0a',
  TONGUE = '#b8706c',
  BONE = '#c4a98c';
/** The eye: how big. */
const EYE = 0.68;
/** How far behind him it is, so that it never hides him. */
const BEHIND = -1.35,
  DEG = Math.PI / 180;

/** A thumbed lump, round at [1, 1, 1]. */
function lump(seed: number, rough = 0.12, detail = 26) {
  const q = new SphereGeometry(1, detail, Math.round(detail * 0.65)),
    a = q.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i),
      d = 1 + rough * Math.sin(x * 2.6 + seed) * Math.sin(y * 3.1 + seed * 2) * Math.sin(z * 2.3 + seed * 3);
    a.setXYZ(i, x * d, y * d, z * d);
  }
  q.computeVertexNormals();
  return q;
}
/** A row of blunt teeth, up (1) or down (-1), along the front of a jaw. */
function teeth(n: number, rx: number, rz: number, up: number, seed: number) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = -1.25 + (2.5 * i) / (n - 1),
      h = 0.34 + 0.16 * Math.abs(Math.sin(i * 2.7 + seed)),
      g = new BoxGeometry(0.22, h, 0.22);
    g.rotateZ(0.18 * Math.sin(i * 3.3 + seed));
    g.translate(Math.cos(a) * rx, (up * h) / 2, Math.sin(a) * rz);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

export function beastView(root: Group) {
  const all = new Group(),
    turn = new Group(),
    tilt = new Group(),
    body = new Group();
  root.add(all);
  all.add(turn);
  turn.add(tilt);
  tilt.add(body);
  const K = kit(body);
  const part = (geo, grey, x, y, z, s = 1, to = body) => {
    const m = K.add(geo, grey, x, y, z, { s });
    if (to !== body) to.add(m);
    return m;
  };
  // the hump of its back, lopsided, and the belly under it
  part(lump(3, 0.16, 40), HIDE, -0.25, 1.95, 0, [1.35, 1.15, 1.05]);
  part(lump(8), HIDE, -0.85, 2.45, -0.1, [0.8, 0.7, 0.75]);
  part(lump(5), BELLY, -0.3, 1.25, 0.15, [1.05, 0.7, 0.95]);
  part(lump(2), HIDE, -1.15, 0.45, 0.25, [0.42, 0.45, 0.45]); // a stump of a hind end
  // the jaws
  const upper = new Group(),
    lower = new Group(),
    U = kit(upper),
    L = kit(lower);
  body.add(upper, lower);
  upper.position.set(0.15, 1.75, 0);
  lower.position.set(0.1, 1.35, 0);
  U.add(lump(11, 0.08), HIDE, 0.72, 0.2, 0, { s: [1.0, 0.45, 0.95] });
  U.add(teeth(6, 0.86, 0.78, -1, 4), TOOTH, 0.7, 0.0, 0);
  const maw = part(lump(1, 0.02), MAW, 0.55, 1.5, 0.05, [0.95, 0.5, 0.78]);
  // the underbite: further out than all the rest of its face
  L.add(lump(7, 0.1, 34), HIDE, 0.95, -0.4, 0, { s: [1.28, 0.55, 1.05] });
  L.add(teeth(7, 1.12, 0.9, 1, 9), TOOTH, 0.95, -0.14, 0);
  L.add(new BoxGeometry(0.34, 0.85, 0.3), TOOTH, 1.9, 0.12, 0.5, { r: [0, 0, -0.22] }); // one tusk too long
  const tongue = new Group(),
    T = kit(tongue);
  lower.add(tongue);
  T.add(lump(4, 0.05), TONGUE, 0.35, 0, 0, { s: [0.55, 0.12, 0.42] });
  const tip = new Group(),
    Ti = kit(tip);
  tongue.add(tip);
  tip.position.set(0.8, 0, 0.1);
  Ti.add(lump(6, 0.05), TONGUE, 0.4, 0, 0, { s: [0.55, 0.14, 0.4] });
  tongue.position.set(0.9, -0.08, 0.2);
  // the eye on its stalk. It is built facing us and mirrored when it turns, so that its lids stay on our side
  const skin = flesh('#78404c', 1.7),
    { material, pupil } = eyeball(),
    head = new Group(),
    ball = new Mesh(new SphereGeometry(1, 48, 32), material),
    lid = new Mesh(cap(3), skin),
    low = new Mesh(cap(8, 0.13), skin),
    held = new Group(),
    neck = stalk(flesh('#78404c', 1.7, true)),
    E = { x: 1.2, y: 4, lid: 0.2, low: 0, pupil: 1, brow: 0, roll: 0, bend: 0.3, yaw: 0.6, pitch: 0 },
    from = new Vector3(),
    to = new Vector3();
  held.add(ball, lid, low);
  held.scale.setScalar(EYE);
  head.add(held, neck.mesh);
  all.add(head);
  // three knobs on its back: one goes with every blow on the head
  const knobs = [
    [-1.25, 3.0, 0.42],
    [-0.75, 3.2, 0.5],
    [-1.6, 2.5, 0.36],
  ].map(([x, y, h], i) =>
    K.add(lump(20 + i, 0.1, 18), BONE, x, y, 0.25, { s: [0.2, h, 0.2], r: [0, 0, 0.45 + 0.1 * i] }),
  );
  // two fists to gallop on
  const fists = [0.75, -0.85].map((z, i) => {
    const g = new Group(),
      F = kit(g);
    tilt.add(g);
    const arm = F.tube(
      HIDE,
      [
        [-0.3, 1.45, 0],
        [0.1, 0.9, z * 0.25],
        [0.05, 0.35, 0],
      ],
      0.34,
      { n: 12 },
    );
    F.add(lump(30 + i, 0.14), HIDE, 0.18, 0.34, 0, { s: [0.55, 0.38, 0.46] });
    g.position.set(0.15, 0, z);
    return { g, arm, z };
  });
  // what it has coughed up lies about: his own clay, so his colour
  const pats = Array.from({ length: 6 }, (_, i) => {
    const g = new Group(),
      P = kit(g);
    P.boulder(LIME, 0, 0, 0, [0.36, 0.27, 0.34], 2 + i, 0.18);
    P.boulder(LIME, 0.26, -0.08, 0.15, [0.18, 0.13, 0.18], 7 + i, 0.18);
    g.visible = false;
    root.add(g);
    return g;
  });
  // puffs: asleep it blows them, panting too, and its feet raise them
  const puffs = Array.from({ length: 6 }, (_, i) => {
    const m = kit(root).add(lump(i, 0.2, 12), '#d2d2d2', 0, 0, 0, { cast: false });
    m.visible = false;
    return m;
  });

  all.traverse((o) => {
    if (o.material?.color?.getHexString?.() === HIDE.slice(1)) o.material = skin;
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  let beat = -1,
    face = 1,
    turned = 0;

  /** Where the eye is and what it says. It leads: the body follows what it has seen. x ahead of its middle, y above the ground. */
  function see(w: World, lair: Lair, b, n: number, wear: number, high: number, up: number, isTurning: boolean) {
    const h = w.hero,
      t = b.t,
      away = (h.u - b.u) * face,
      /** he has got into the crack: only the eye still fits */ inside = lair.mad && b.s === SNAP && h.u > lair.hi + 2;
    const q = { x: 1.3, y: 3.9, lid: 0.15, low: 0.1, pupil: 1, brow: 0, roll: 0, bend: 0.4, at: 'him', quick: 0.6 };
    switch (b.s) {
      case SLEEP: {
        const out = Math.floor(n / 9) % 2;
        Object.assign(q, { x: 2.5, y: out ? 0.72 : 0.66, lid: 0.95, low: 0.95, bend: 0.7, roll: -0.2, at: 'us' });
        break;
      }
      case IDLE:
        Object.assign(q, { lid: n % 31 < 2 ? 0.95 : 0.2, low: n % 31 < 2 ? 0.95 : 0.15 });
        break;
      case SEE:
        if (t < 0.17) Object.assign(q, { x: 0.7, y: 2.9, lid: 0.9, low: 0.9, bend: 0.8 });
        else if (t < SECONDS.see - 0.17)
          // up it shoots: him!
          Object.assign(q, {
            x: 1.1,
            y: 5.1 + (n % 2) * 0.07,
            lid: -0.35,
            low: 0,
            pupil: t < 0.34 ? 0.45 : 1.5,
            quick: 0.9,
          });
        else Object.assign(q, { x: 2.7, y: 2.6, lid: 0.12, low: 0.3, brow: -0.45, pupil: 0.8, bend: 0 });
        break;
      case RUN: {
        // thrown far forward, and pulled along behind its own look. The closer he is the longer it gets
        const k = Math.floor(b.ran * (12 - 5 * wear)) % 4,
          near = clamp(1 - (away - 3) / 5, 0, 1);
        Object.assign(q, {
          x: 2.5 + [0, 0.15, 0.3, 0.1][k] + 0.7 * near * (1 - wear),
          y: (lair.mad ? 3.0 : 3.3) + [0.12, -0.1, -0.05, 0.16][k] - 1.3 * wear,
          lid: lair.mad ? (n % 26 < 2 ? 0.9 : 0.05 - 0.3 * near) : 0.12 + 0.4 * wear,
          low: 0.25 + 0.2 * wear,
          brow: -0.4 * (1 - wear) + 0.35 * wear + 0.25 * near,
          pupil: 0.75 + 0.8 * near,
          roll: [-0.12, 0.06, 0.12, 0][k],
          bend: 0.15 - 0.5 * wear,
        });
        break;
      }
      case TURN:
      case SKID: // it stops, the eye does not
        Object.assign(q, { x: t < 0.25 ? 3.6 : 2.6, y: 2.2, lid: -0.3, pupil: 0.6, bend: -0.2, quick: 0.8 });
        break;
      case SNAP: {
        const k = Math.floor(t * 6) % 3;
        if (inside)
          // far in after him, as far as it goes
          Object.assign(q, {
            x: 3.4 + [0, 0.5, 0.75][k],
            y: 1.0 + (n % 2) * 0.05,
            lid: k === 2 ? 0.7 : 0,
            low: k === 2 ? 0.7 : 0.4,
            brow: -0.3,
            pupil: 1.4,
            bend: -0.1,
          });
        else
          Object.assign(q, {
            x: 1.5 + 0.35 * k,
            y: clamp(h.y - lair.ground(b.u) + 1.7, 2.8, 5) + [0, 0.25, -0.2][k],
            lid: [0.1, -0.1, 0.35][k],
            low: 0.35,
            brow: -0.55,
            pupil: 0.65,
            roll: [0.1, 0.2, -0.2][k],
          });
        break;
      }
      case PANT: {
        // it hangs on the ground and looks up at him: please?
        const k = Math.floor(n / 3) % 2,
          look = t > 1 && n % 40 < 26;
        Object.assign(q, {
          x: 2.5,
          y: 0.72 + 0.05 * k,
          lid: look ? 0.12 : 0.62,
          low: 0.4,
          brow: 0.5,
          pupil: 1.3,
          roll: -0.3,
          bend: 0.6,
          at: look ? 'him' : 'us',
        });
        break;
      }
      case EAT:
      case GULP:
        if (b.s === EAT && t < 0.45) Object.assign(q, { x: 2.6, y: 2.0, lid: -0.3, pupil: 1.6, at: 'food', bend: 0 });
        else if (t < 0.3) Object.assign(q, { lid: 0.95, low: 0.95, y: 3.6 });
        // mmh
        else
          Object.assign(q, {
            x: 0.9,
            y: 3.7 + 0.08 * (Math.floor(n / 3) % 2),
            lid: 0.42,
            low: 0.55,
            brow: 0.12,
            roll: 0.22,
            at: 'us',
          });
        break;
      case GAG:
        Object.assign(q, {
          x: 1.7,
          y: 3.6 + 0.3 * (Math.floor(n / 2) % 2),
          lid: -0.35,
          pupil: 0.4,
          at: 'us',
          bend: 0.7,
        });
        break;
      case FLAT:
        // the only part of it that still stands, and it sways
        Object.assign(q, {
          x: 0.4 + 0.3 * Math.sin(n * 0.7),
          y: 1.7,
          lid: t < 0.3 ? -0.35 : 0.3,
          low: 0.2,
          pupil: t < 0.3 ? 0.4 : 0.8,
          brow: 0.4,
          roll: 0.35 * Math.sin(n * 0.7),
          at: 'us',
          bend: 0.5,
        });
        break;
      case PEEL:
        Object.assign(q, {
          x: 0.8,
          y: 2 + 2 * clamp(t / SECONDS.peel, 0, 1),
          lid: n % 6 < 2 ? 0.9 : 0.1,
          low: n % 6 < 2 ? 0.9 : 0.1,
          roll: n % 2 ? 0.2 : -0.2,
        });
        break;
    }
    // under the edge of the crack it has to duck
    if (lair.mad && b.u + q.x > lair.hi + 0.9) q.y = Math.min(q.y, 1.1);
    const food = q.at === 'food' && w.chunks.find((l) => l.id === b.food),
      dx = food ? (food.u - b.u) * face - q.x : away - q.x,
      dy = (food ? food.y : h.y + 0.5) - lair.ground(b.u) - b.y - q.y,
      yaw = isTurning || q.at === 'us' ? 0.05 : clamp(Math.atan2(dx, 2.2), -0.9, 0.85),
      pitch = isTurning || q.at === 'us' ? 0 : clamp(Math.atan2(dy, Math.hypot(dx, 2.2)), -0.6, 0.6);
    for (const k of ['x', 'y', 'bend']) E[k] += (q[k] - E[k]) * q.quick;
    for (const k of ['lid', 'low', 'pupil', 'brow', 'roll']) E[k] += (q[k] - E[k]) * 0.75;
    E.yaw += (yaw - E.yaw) * 0.7;
    E.pitch += (pitch - E.pitch) * 0.7;
    head.scale.x = face;
    pupil.value = E.pupil;
    ball.rotation.set(-E.pitch, E.yaw, 0, 'YXZ');
    lid.rotation.set((3 + 52 * E.lid) * DEG, 0.12 + 0.3 * Math.max(0, E.lid), 0.25 - 0.14 * E.lid + E.brow, 'YXZ');
    low.visible = E.low > 0.06;
    low.rotation.set(Math.PI + (34 - 26 * E.low) * DEG, 0.3, -0.06 - 0.35 * E.brow, 'YXZ');
    held.position.set(E.x, E.y, 0.55);
    held.rotation.z = E.roll;
    from.set(-0.35, 2.55 * high + up, 0.1);
    to.set(E.x - 0.42, E.y - 0.06, 0.32);
    neck.lay(from, to, E.bend, 0, n, 0.12, 0.62);
  }

  function pose(w: World, lair: Lair, f: Frame) {
    const b = beastOf(w, lair.shell),
      n = f.beat,
      t = b.t,
      wear = tired(lair, b);
    // ---- the whole of it: lean, height, width, each state's own
    let lean = 0,
      high = 1,
      wide = 1,
      up = 0,
      ahead = 0,
      open = 0.18,
      lift = 0,
      loll = 0,
      droop = 0;
    const fist = [
      [0, 0],
      [0, 0],
    ];
    switch (b.s) {
      case SLEEP: {
        const out = Math.floor(n / 9) % 2;
        high = out ? 0.7 : 0.64;
        wide = out ? 1.14 : 1.18;
        open = out ? 0.12 : 0.05;
        droop = 0.5;
        lean = -0.03;
        break;
      }
      case IDLE:
        high = n % 10 < 5 ? 0.99 : 1.02;
        break;
      case SEE: {
        // down first, then up and held, then forward and low
        if (t < 0.17) {
          high = 0.78;
          wide = 1.16;
          open = 0.05;
        } else if (t < SECONDS.see - 0.17) {
          lean = 0.5;
          up = 0.5;
          high = 1.12;
          wide = 0.93;
          open = 0.95 + (n % 2) * 0.08;
          fist[0] = [0.35, 0.9];
          fist[1] = [0.15, 0.6];
        } else {
          lean = -0.22;
          high = 0.82;
          wide = 1.12;
          ahead = 0.15;
          open = 0.6;
          fist[0] = [-0.5, 0];
          fist[1] = [-0.7, 0];
        }
        break;
      }
      case RUN: {
        const k = Math.floor(b.ran * (12 - 5 * wear)) % 4,
          low = 1 - 0.28 * wear;
        lean = [-0.12, -0.02, 0.14, 0.02][k] - 0.05 * wear;
        up = [0.02, 0.32, 0.22, 0][k] * (1 - 0.7 * wear);
        high = [0.88, 1.05, 1.08, 0.86][k] * low;
        wide = [1.13, 0.97, 0.95, 1.14][k];
        open = 0.55 + [0, 0.3, 0.45, 0.1][k] - 0.2 * wear;
        fist[0] = [
          [0.75, 0.25],
          [0.15, 0],
          [-0.65, 0],
          [0, 0.45],
        ][k];
        fist[1] = [
          [-0.55, 0],
          [0.1, 0.5],
          [0.7, 0.3],
          [0.1, 0],
        ][k];
        loll = wear * 0.8;
        droop = wear * 0.6;
        break;
      }
      case TURN:
      case SKID:
        lean = 0.3;
        high = t < 0.17 ? 0.8 : 0.9;
        wide = t < 0.17 ? 1.18 : 1.08;
        ahead = 0.1;
        open = 0.3;
        fist[0] = [0.75, 0];
        fist[1] = [0.5, 0];
        break;
      case SNAP: {
        const k = Math.floor(t * 6) % 3;
        lean = [0.1, 0.42, -0.05][k];
        up = [0, 0.3, 0][k];
        high = [0.9, 1.1, 0.84][k];
        wide = [1.08, 0.94, 1.14][k];
        open = [0.35, 1.0, 0.02][k];
        fist[0] = [0.15, k === 1 ? 0.7 : 0];
        break;
      }
      case PANT: {
        const k = Math.floor(n / 3) % 2;
        high = (k ? 0.72 : 0.64) + (t < 0.2 ? 0.1 : 0);
        wide = k ? 1.14 : 1.2;
        open = k ? 0.55 : 0.7;
        loll = 1;
        droop = 1;
        lean = -0.06;
        fist[0] = [0.45, 0];
        fist[1] = [-0.35, 0];
        break;
      }
      case EAT:
        if (t < 0.45) {
          lean = -0.3;
          open = 0.9;
          ahead = 0.2;
        } else {
          const k = Math.floor(n / 3) % 2;
          high = k ? 0.92 : 0.84;
          wide = k ? 1.04 : 1.1;
          open = k ? 0.22 : 0.0;
          lean = k ? 0.04 : -0.02;
        }
        break;
      case GULP:
        lean = t < 0.3 ? 0.4 : -0.05;
        high = t < 0.3 ? 1.08 : t < 0.6 ? 0.8 : 0.95;
        wide = t < 0.3 ? 0.95 : t < 0.6 ? 1.2 : 1.04;
        open = t < 0.3 ? 0.5 : 0;
        break;
      case GAG: {
        const k = Math.floor(n / 2) % 2;
        lean = k ? -0.25 : 0.05;
        high = k ? 0.8 : 1.0;
        wide = k ? 1.14 : 0.98;
        open = k ? 0.8 : 0.3;
        loll = 0.6;
        break;
      }
      case FLAT: {
        // as flat as a dish, then a shiver
        const k = t < 0.2 ? 0.85 : 1;
        high = 0.2 * k + (t > 1.2 && n % 2 ? 0.015 : 0);
        wide = 1.5 + (t < 0.2 ? 0.2 : 0);
        open = 0.3;
        loll = 1;
        droop = 0.4;
        break;
      }
      case PEEL: {
        const k = t / SECONDS.peel;
        if (k < 0.3) {
          high = 0.3 + k;
          wide = 1.4;
        } else if (k < 0.65) {
          high = 1.35;
          wide = 0.72;
          up = 0.15;
          open = 0.5;
        } else {
          high = n % 2 ? 0.92 : 1.06;
          wide = n % 2 ? 1.1 : 0.95;
          lean = n % 2 ? 0.1 : -0.1;
        }
        break;
      }
    }
    tilt.rotation.z = lean;
    tilt.position.set(ahead, up, 0);
    body.scale.set(wide, high, wide);
    upper.rotation.z = open * 0.42 - droop * 0.06;
    lower.rotation.z = -open * 0.38;
    lower.position.y = 1.35 - open * 0.3;
    maw.scale.set(0.95, 0.12 + 0.6 * open, 0.78);
    maw.visible = open > 0.08;
    tongue.position.set(0.9 + 0.9 * loll, -0.08 - 0.05 * loll, 0.55 * loll + 0.2);
    tongue.scale.setScalar(loll > 0 ? 1 + 0.45 * loll : open > 0.5 ? 1 : 0.5);
    tip.rotation.z = -1.25 * loll + (b.s === PANT && n % 6 < 3 ? 0.18 : 0);
    const hits = w.flags.cr_round ?? 0;
    knobs.forEach((k, i) => (k.visible = lair.shell !== 'crown' || i >= hits));
    fists.forEach((q, i) => {
      const [x, y] = fist[i];
      q.g.position.set(0.15 + x + ahead, y - up * 0.6, q.z);
      q.g.scale.set(b.s === FLAT ? 1.4 : 1, b.s === FLAT ? 0.3 : 1, 1);
      q.g.rotation.z = -lean * 0.6;
    });

    // ---- which way it faces: it turns through us, one drawing
    if (b.dir !== face) {
      face = b.dir;
      turned = n + 1;
    }
    turn.rotation.y = n < turned ? -Math.PI / 2 : face > 0 ? 0 : Math.PI;
    all.position.set(b.u, lair.ground(b.u) + b.y, BEHIND);

    see(w, lair, b, n, wear, high, up, n < turned);

    // ---- puffs of breath and dust
    puffs.forEach((p, i) => {
      let x = 0,
        y = 0,
        r = 0;
      if (b.s === SLEEP || b.s === PANT) {
        const a = ((n + i * 4) % 14) / 14;
        if (i < 3) {
          x = 2.4 + a * 1.1;
          y = (b.s === SLEEP ? 1.0 + a * 2.2 : 0.9 + a * 0.3) + i * 0.1;
          r = (b.s === SLEEP ? 0.1 + 0.16 * a : 0.2 * (1 - a)) * (a < 0.85 ? 1 : 0.4);
        }
      } else if (b.s === RUN || b.s === SKID || b.s === TURN) {
        const a = ((n + i * 2) % 6) / 6,
          far = b.s === RUN ? -1.3 : 1.8;
        if (b.y < 0.2) {
          x = far - (b.s === RUN ? 1 : -0.6) * a * (1.2 + i * 0.2);
          y = 0.2 + a * 0.7 * ((i % 3) / 2);
          r = 0.26 * (1 - a);
        }
      } else if (b.s === FLAT && t < 0.6) {
        const side = i % 2 ? 1 : -1;
        x = side * (2 + t * 3 + (i >> 1) * 0.4);
        y = 0.3 + (i >> 1) * 0.3;
        r = 0.45 * (1 - t / 0.6);
      }
      p.visible = r > 0.02;
      p.position.set(b.u + x * face, lair.ground(b.u) + y, BEHIND + 0.8);
      p.scale.setScalar(r || 1);
    });
  }

  return {
    update(w: World, f: Frame, lair: Lair) {
      all.visible = isSet(w, lair.shell);
      if (f.beat === beat || !all.visible) return;
      beat = f.beat;
      pose(w, lair, f);
      const lying = coughedUp(w, lair.shell);
      pats.forEach((g, i) => {
        const l = lying[i];
        g.visible = !!l;
        if (!l) return;
        const s = (l.n ?? 1) ** 0.33,
          stir = f.beat % 8 < 2 ? 0.14 : 0; // take me back
        g.position.set(l.u, l.y + 0.2 * s, 0.35);
        g.scale.set(s * (1 - stir), s * (1 + 2 * stir), s * (1 - stir));
      });
    },
  };
}
