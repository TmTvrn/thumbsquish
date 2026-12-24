/** The one that gets tired, in grey blocks: a lopsided lump that is nearly all mouth and underbite, galloping on two thick fists, two odd small eyes high up.
 * It faces right as built and turns to the left. It changes pose on twos, and its body says what it is at from far off.
 * Also the clay it coughs up, which nobody else draws. Reads only what rules.ts keeps. */
// @ts-nocheck
import { BoxGeometry, Group, Mesh, SphereGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Frame } from '../../core/frame';
import { clamp } from '../../core/math';
import type { World } from '../../core/world';
import { LIME, kit } from '../places/grey-blocks';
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

/** Its own greys: darker than the ground, so that it stands out, pale teeth, and a black mouth. */
const HIDE = '#4a4642',
  BELLY = '#6a645e',
  TOOTH = '#e8e2d6',
  MAW = '#141010',
  TONGUE = '#cdb0aa';
/** How far behind him it is, so that it never hides him. */
const BEHIND = -1.35;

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
  // two odd small eyes, high up
  const eyes = [
    [0.55, 3.15, 0.45, 0.27],
    [-0.05, 3.55, -0.15, 0.18],
  ].map(([x, y, z, r], i) => {
    const g = new Group(),
      E = kit(g);
    body.add(g);
    g.position.set(x, y, z);
    E.tube(
      HIDE,
      [
        [-0.25, -0.75, 0],
        [-0.1, -0.35, 0],
        [0, -0.05, 0],
      ],
      r * 0.55,
      { n: 8 },
    );
    E.add(lump(12 + i, 0.02), 0.85, 0, 0, 0, { s: r });
    const pupil = E.add(lump(1, 0), 0.02, r * 0.75, 0, r * 0.45, { s: r * 0.42 }),
      lid = E.add(lump(14, 0.02), HIDE, 0, 0, 0, { s: r * 1.12 });
    return { g, pupil, lid, r, y };
  });
  // three knobs on its back: one goes with every blow on the head
  const knobs = [
    [-1.25, 3.0, 0.42],
    [-0.75, 3.2, 0.5],
    [-1.6, 2.5, 0.36],
  ].map(([x, y, h], i) =>
    K.add(lump(20 + i, 0.1, 18), 0.78, x, y, 0.25, { s: [0.2, h, 0.2], r: [0, 0, 0.45 + 0.1 * i] }),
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

  let beat = -1,
    face = 1,
    turned = 0;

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
      lids = 0.3,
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
        lids = 1;
        open = out ? 0.12 : 0.05;
        droop = 0.5;
        lean = -0.03;
        break;
      }
      case IDLE:
        high = n % 10 < 5 ? 0.99 : 1.02;
        lids = n % 31 < 2 ? 1 : 0.25;
        break;
      case SEE: {
        // down first, then up and held, then forward and low
        if (t < 0.17) {
          high = 0.78;
          wide = 1.16;
          open = 0.05;
          lids = 0.5;
        } else if (t < SECONDS.see - 0.17) {
          lean = 0.5;
          up = 0.5;
          high = 1.12;
          wide = 0.93;
          open = 0.95 + (n % 2) * 0.08;
          lids = 0;
          fist[0] = [0.35, 0.9];
          fist[1] = [0.15, 0.6];
        } else {
          lean = -0.22;
          high = 0.82;
          wide = 1.12;
          ahead = 0.15;
          open = 0.6;
          lids = 0.35;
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
        lids = 0.15 + 0.45 * wear;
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
        lids = 0.3;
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
        lids = 0.45;
        fist[0] = [0.15, k === 1 ? 0.7 : 0];
        break;
      }
      case PANT: {
        const k = Math.floor(n / 3) % 2;
        high = (k ? 0.72 : 0.64) + (t < 0.2 ? 0.1 : 0);
        wide = k ? 1.14 : 1.2;
        lids = 1;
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
          lids = 0.85;
          lean = k ? 0.04 : -0.02;
        }
        break;
      case GULP:
        lean = t < 0.3 ? 0.4 : -0.05;
        high = t < 0.3 ? 1.08 : t < 0.6 ? 0.8 : 0.95;
        wide = t < 0.3 ? 0.95 : t < 0.6 ? 1.2 : 1.04;
        open = t < 0.3 ? 0.5 : 0;
        lids = 0.9;
        break;
      case GAG: {
        const k = Math.floor(n / 2) % 2;
        lean = k ? -0.25 : 0.05;
        high = k ? 0.8 : 1.0;
        wide = k ? 1.14 : 0.98;
        open = k ? 0.8 : 0.3;
        loll = 0.6;
        lids = 0.1;
        break;
      }
      case FLAT: {
        // as flat as a dish, then a shiver
        const k = t < 0.2 ? 0.85 : 1;
        high = 0.2 * k + (t > 1.2 && n % 2 ? 0.015 : 0);
        wide = 1.5 + (t < 0.2 ? 0.2 : 0);
        open = 0.3;
        lids = 0.05;
        loll = 1;
        droop = 0.4;
        break;
      }
      case PEEL: {
        const k = t / SECONDS.peel;
        if (k < 0.3) {
          high = 0.3 + k;
          wide = 1.4;
          lids = 0.8;
        } else if (k < 0.65) {
          high = 1.35;
          wide = 0.72;
          up = 0.15;
          open = 0.5;
          lids = 0.4;
        } else {
          high = n % 2 ? 0.92 : 1.06;
          wide = n % 2 ? 1.1 : 0.95;
          lean = n % 2 ? 0.1 : -0.1;
          lids = 0.2;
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
    eyes.forEach((e, i) => {
      const shut = clamp(lids + (i ? 0.08 : 0), 0, 1);
      e.lid.scale.set(e.r * 1.12, e.r * 1.12 * Math.max(0.01, shut), e.r * 1.12);
      e.lid.position.y = e.r * (1 - shut) * 0.95;
      e.lid.visible = shut > 0.02;
      e.pupil.visible = shut < 0.9;
      e.pupil.scale.setScalar(e.r * (b.s === SEE ? 0.26 : 0.42));
      e.g.position.y = e.y - droop * (i ? 0.55 : 0.35) + (b.s === FLAT ? 1.5 : 0) + (b.s === SEE && t > 0.2 ? 0.2 : 0);
    });
    const hits = w.flags.cr_round ?? 0;
    knobs.forEach((k, i) => (k.visible = lair.shell !== 'crown' || i >= hits));
    fists.forEach((q, i) => {
      const [x, y] = fist[i];
      q.g.position.set(0.15 + x + ahead, y - up * 0.6, q.z);
      q.g.scale.set(b.s === FLAT ? 1.4 : 1, b.s === FLAT ? 0.3 : 1, 1);
      q.g.rotation.z = -lean * 0.6;
    });
    turn.scale.setScalar(1);

    // ---- which way it faces: it turns through us, one drawing
    if (b.dir !== face) {
      face = b.dir;
      turned = n + 1;
    }
    turn.rotation.y = n < turned ? -Math.PI / 2 : face > 0 ? 0 : Math.PI;
    all.position.set(b.u, lair.ground(b.u) + b.y, BEHIND);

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
