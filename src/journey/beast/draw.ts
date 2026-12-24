/** The one with the eye, wherever all of it is seen: the chase, and on top of the sleeper. This puts it where rules.ts says it is, on twos.
 *   body.ts   the clay it is made of, one skin        hide.ts   its hide, layer by layer        fins.ts   the bellows on its back
 *   rig.ts    how a pose bends it                      acts.ts   which pose it is in             parts.ts  its eye and the stalk, which also look into the cave
 * It faces right as built and turns to the left. Its fins, belly, lips and tongue come after the rest.
 * Also the clay it coughs up, which nobody else draws, and the dust and grit it throws about. Reads only what rules.ts keeps. */
// @ts-nocheck
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  TSL,
  Vector3,
} from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Frame } from '../../core/frame';
import { clamp } from '../../core/math';
import type { World } from '../../core/world';
import { dice, noise } from '../sculpt';
import { LIME, kit } from '../places/grey-blocks';
import { act } from './acts';
import { rest, rig } from './rig';
import {
  FLAT,
  RUN,
  SKID,
  SLEEP,
  SNAP,
  TURN,
  WEDGE,
  WEDGED,
  beastOf,
  coughedUp,
  isSet,
  tired,
  type Lair,
} from './rules';

const { normalView, smoothstep } = TSL;
/** How far behind him it is, so that it never hides him; and its middle is a little further back than the rules' (its lip has to end at FRONT). */
const BEHIND = -2,
  SET = -0.22;
/** It is turned a little to us, or its mouth would never be seen: the sheet does the same. */
const SHOWS = 0.5;
/** What comes late, and how: [how hard it is pulled after, how much it swings on]. */
const LATE = {
  puff: [0.5, 0.35],
  trail: [0.45, 0.45],
  belly: [0.4, 0.5],
  skew: [0.7, 0.2],
  wag: [0.4, 0.5],
  tail: [0.5, 0.4],
};
/** Grit and dust, at most so much of it. */
const GRIT = 40;

/** A lump of dust, not round. */
function crumb() {
  const g = mergeVertices(new IcosahedronGeometry(1, 2).deleteAttribute('uv').deleteAttribute('normal')),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + 0.35 * noise(x * 1.8, y * 1.8, z * 1.8);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function beastView(root: Group) {
  const all = new Group(),
    turn = new Group(),
    body = rig(),
    head = body.eye.group;
  root.add(all);
  turn.add(body.group);
  all.add(turn, head);
  head.traverse((o) => {
    o.frustumCulled = false;
    if (o.isMesh) o.receiveShadow = !o.castShadow;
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
  // breath, dust and grit
  const loose = (geo, color, n) => {
      const m = new InstancedMesh(geo, new MeshStandardNodeMaterial({ color, roughness: 1 }), n);
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.count = 0;
      root.add(m);
      return m;
    },
    puffs = loose(crumb(), '#a98672', 14),
    grit = loose(new IcosahedronGeometry(1, 1), '#8a5c48', GRIT),
    d = dice(4),
    luck = Array.from({ length: GRIT }, () => [d(), d(), d(), d()]),
    M = new Matrix4(),
    turned = new Quaternion(),
    at = new Vector3(),
    size = new Vector3();
  // a puff has no edge: thick where we look through the most of it, nothing at its rim
  Object.assign(puffs.material, {
    transparent: true,
    depthWrite: false,
    opacityNode: smoothstep(0.15, 1, normalView.z).mul(0.5),
  });
  puffs.receiveShadow = false;
  let beat = -1,
    face = 1,
    until = 0,
    was = -1,
    now = null,
    eye = null;
  const swing = {},
    crown = new Vector3();

  function pose(w: World, lair: Lair, f: Frame) {
    const b = beastOf(w, lair.shell),
      n = f.beat,
      h = w.hero,
      floor = lair.ground(b.u),
      from = b.u + SET * b.dir,
      peep = b.s === WEDGE && lair.peep ? lair.peep(w) : { u: b.u + b.dir * 3.2, y: floor + 1.05 },
      { q, e } = act({
        b,
        n,
        wear: tired(lair, b),
        mad: !!lair.mad,
        dx: (h.u - from) * b.dir,
        dy: h.y - floor,
        peep: { x: (peep.u - from) * b.dir, y: peep.y - floor },
        isGone: !!lair.mad && b.s === SNAP && h.u > lair.hi + 2,
      });
    // ---- the clay arrives, the soft parts come after it and swing past
    if (!now) {
      now = rest();
      eye = { ...e, yaw: 0.6, pitch: 0 };
      Object.assign(now, q);
    }
    const hard = b.s !== was ? 1 : 0.8;
    was = b.s;
    for (const k of Object.keys(q)) {
      if (k === 'fist' || k === 'nub') now[k] = q[k];
      else if (LATE[k]) {
        const [pull, on] = LATE[k];
        swing[k] = (swing[k] ?? 0) * on + (q[k] - now[k]) * pull;
        now[k] += swing[k];
      } else now[k] += (q[k] - now[k]) * (k === 'loll' ? 0.6 : hard);
    }
    // ---- which way it faces: it turns through us, one drawing
    if (b.dir !== face) {
      face = b.dir;
      until = n + 1;
    }
    const isTurning = n < until,
      shows = b.s === WEDGE ? SHOWS + 0.3 : SHOWS; // wedged, its mouth is pushed round to our side
    turn.rotation.y = isTurning ? -Math.PI / 2 : face > 0 ? -shows : Math.PI + shows;
    all.position.set(from, floor + b.y, BEHIND);
    // ---- the eye leads
    const food = e.at === 'food' && w.chunks.find((l) => l.id === b.food),
      ahead = (food ? (food.u - from) * face : (h.u - from) * face) - e.x,
      above = (food ? food.y : h.y + 0.5) - floor - b.y - e.y,
      us = isTurning || e.at === 'us',
      yaw = us ? 0.05 : e.at === 'on' ? 1.1 : clamp(Math.atan2(ahead, 2.2), -0.9, 0.85),
      pitch = us || e.at === 'on' ? 0 : clamp(Math.atan2(above, Math.hypot(ahead, 2.2)), -0.6, 0.6);
    // under the edge of the crack it has to duck
    if (lair.mad && b.s !== WEDGE && b.u + e.x > lair.hi + 0.9) e.y = Math.min(e.y, 1.1);
    for (const k of ['x', 'y', 'z', 'bend', 'lead']) eye[k] += (e[k] - eye[k]) * e.quick;
    eye.phase = e.phase;
    eye.swell += (e.swell - eye.swell) * 0.35;
    eye.wave += (e.wave - eye.wave) * 0.6;
    for (const k of ['lid', 'low', 'pupil', 'brow', 'roll', 'shiver']) eye[k] += (e[k] - eye[k]) * 0.75;
    eye.yaw += (yaw - eye.yaw) * 0.7;
    eye.pitch += (pitch - eye.pitch) * 0.7;
    // the fins it has lost on top of the sleeper, one for every blow
    const hits = lair.shell === 'crown' ? (w.flags.cr_round ?? 0) : 0,
      torn = [0, 1, 2, 3].map((i) => (i < hits ? 1 : 0)),
      out = Math.max(0.08, (eye.x - body.crown.x) * 0.42),
      aim = Math.atan2((eye.y - b.y - body.crown.y) * eye.lead + eye.bend * 0.9, out);
    body.lay(now, aim, face, torn);
    // the head is mirrored, not turned, so that its lids stay on our side
    head.scale.x = face;
    crown.copy(body.crown);
    if (isTurning) crown.set(0, crown.y, crown.x);
    else
      crown.set(
        crown.x * Math.cos(shows) - crown.z * face * Math.sin(shows),
        crown.y,
        crown.x * Math.sin(shows) + crown.z * face * Math.cos(shows),
      );
    eye.y -= b.y;
    body.eye.lay(crown, isTurning ? { ...eye, x: 0.3, z: 2.0 } : eye, n);
    eye.y += b.y;
    dust(b, n, from, floor);
  }

  /** Breath when it sleeps, dust where its fists come down, grit wherever something digs or slides. */
  function dust(b, n, u, floor) {
    const t = b.t,
      put = (m, x, y, z, r, k = 0) => {
        if (r < 0.015 || m.count >= m.instanceMatrix.count) return;
        turned.set(Math.sin(k), Math.cos(k * 1.7), 0.3, 1).normalize();
        M.compose(at.set(u + x * face, floor + Math.max(r * 0.5, y), BEHIND + z), turned, size.set(r, r * 0.85, r));
        m.setMatrixAt(m.count++, M);
      },
      /** a cloud is two balls that lie in each other */ cloud = (x, y, z, r, k = 0) => {
        put(puffs, x, y, z, r * 1.25, k);
        put(puffs, x + r * Math.sin(k * 2.4 + 1), y + 0.5 * r, z + 0.2, r * 0.9, k + 3);
      },
      /** grit thrown from x: `age` 0..1, up and back (or ahead) */ spray = (x, z, from, to, back, age, high) => {
        for (let i = from; i < to; i++) {
          const [a, c, e, g] = luck[i],
            s = clamp(age + 0.25 * a, 0, 1),
            y = 4 * high * (0.4 + 0.9 * c) * s * (1 - s);
          put(
            grit,
            x - back * s * (0.8 + 2 * e),
            y,
            z + (g - 0.3) * 1.1,
            (0.012 + 0.06 * a * a * a) * (s < 1 ? 1 : 0),
            i + n,
          );
        }
      };
    puffs.count = grit.count = 0;
    if (b.s === SLEEP)
      for (let i = 0; i < 3; i++) {
        const a = ((n + i * 5) % 15) / 15;
        cloud(2.9 + a, 0.9 + a * 2.2 + i * 0.1, 0.9, (0.07 + 0.14 * a) * (a < 0.85 ? 1 : 0.4), i);
      }
    else if (b.s === RUN && b.y < 0.2) {
      const k = Math.floor((b.ran % 0.5) * 12 + 0.01) % 6;
      // where the fists have come down, and what they kick away behind them
      for (let i = 0; i < 4; i++)
        cloud(
          1.7 - i * 0.25 - k * 0.6,
          0.12 + 0.12 * k * ((i % 3) / 2),
          0.6 + 0.4 * i,
          0.3 * (1 - k / 5) * (0.6 + 0.2 * i),
          i,
        );
      spray(1.3 - k * 0.6, 1, 0, 24, 1.2, k / 6, 0.7);
    } else if (b.s === SKID || b.s === TURN) {
      const a = clamp(t / 0.45, 0, 1);
      for (let i = 0; i < 6; i++)
        cloud(
          1.9 + a * 0.5 - i * 0.62,
          0.14 + 0.16 * a * (i % 3),
          0.5 + 0.3 * (i % 4),
          (0.34 - 0.04 * i) * (1 - 0.7 * a),
          i,
        );
      spray(1.2, 1, 0, GRIT, 2.2, a * 0.8, 1.1);
    } else if (b.s === FLAT && t < 0.6)
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        cloud(side * (2 + t * 3 + (i >> 1) * 0.4), 0.3 + (i >> 1) * 0.3, 0.8, 0.4 * (1 - t / 0.6), i);
      }
    else if (b.s === WEDGE) {
      if (t < 0.4)
        // knocked out of the rock where it hit, up and down it
        for (let i = 0; i < 6; i++) {
          const [a, c, g] = luck[i + 3];
          cloud(
            1.7 - (0.4 + 3 * a) * t,
            0.25 + 2.4 * c + (1 - 2 * t) * t * 2,
            0.7 + 0.8 * g,
            (0.1 + 0.2 * a) * (1 - t / 0.4),
            i,
          );
        }
      const isDigging = (t > WEDGED.heave + 0.25 && t < WEDGED.stuck) || t > WEDGED.lunge + 0.16;
      if (isDigging)
        for (let j = 0; j < 3; j++) spray(-1.7, 0.9 - 1.1 * (j % 2), j * 8, j * 8 + 8, 1.3, ((n + j * 2) % 6) / 6, 1.0);
    }
    for (const m of [puffs, grit]) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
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
