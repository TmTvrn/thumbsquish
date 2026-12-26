/** The small ones of the salt country: a warm pebble on two feet with one eye far too big for it, which goes first wherever it looks and nearly tips it over. When the white has caught one it stands there smooth and pale, in the middle of what it was doing, its lid not quite shut.
 *  And who was inside the Polisher: nobody ever saw anybody so small, so pale, or so worried. */
// @ts-nocheck
import { Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalNodeMaterial, IcosahedronGeometry, Quaternion, SphereGeometry, Vector3 } from 'three/webgpu'; // prettier-ignore
import { attribute } from 'three/tsl';
import { dyed, face, flesh, hewn } from '../friends/clay';
import { boulder, dice, join, strand } from '../sculpt';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { porcelain } from './clays';

const indexed = (g) => {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
};
/** body, darker under it, lid */
const DYES = [
  ['#b9654c', '#a9583f', '#8f4634'],
  ['#c98d62', '#bb7f55', '#9c6342'],
  ['#7f9c9a', '#74908f', '#5c7474'],
];
const ER = 0.2,
  AT = [0.03, 0.56, 0.1];
let made = null;
function parts() {
  if (made) return made;
  const clay = flesh({ size: 0.8 }),
    wet = new MeshPhysicalNodeMaterial({ roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 });
  wet.colorNode = attribute('color', 'vec3');
  const bodies = DYES.map(([a, b, c], k) => {
      const p = hewn([0.33, 0.3, 0.29], {
          seed: k * 5 + 4,
          cuts: 70,
          uneven: 0.05,
          dyes: [a, b],
          detail: 30,
          sits: 0.8,
        }),
        // the bed the eye lies in
        ring = Array.from({ length: 10 }, (_, i) => {
          const q = (i / 10) * 6.283;
          return [AT[0] + Math.cos(q) * ER * 0.86, AT[1] - 0.1, AT[2] + Math.sin(q) * ER * 0.86];
        });
      return join(
        [
          p.g.translate(0, 0.32, 0),
          dyed(strand(ring, 0.06, { sides: 7, step: 0.06, closed: true, bark: 0.3 }), c),
          // two short arms, never alike
          dyed(strand([[-0.27, 0.34, 0.1], [-0.4, 0.27, 0.17], [-0.4, 0.17, 0.23]], (t) => 0.055 - 0.012 * t, { sides: 7, step: 0.05 }), b), // prettier-ignore
          dyed(strand([[0.27, 0.36, 0.1], [0.41, 0.36, 0.16], [0.46, 0.46, 0.18]], (t) => 0.055 - 0.012 * t, { sides: 7, step: 0.05 }), b), // prettier-ignore
        ].map(indexed),
      );
    }),
    feet = DYES.map(([, , c]) =>
      join(
        [-1, 1].map(
          (s) =>
          indexed(dyed(boulder([0.12, 0.075, 0.16], { seed: s + 5, rough: 0.12, detail: 14 }).translate(0.15 * s, 0.06, 0.05 + 0.03 * s), c)), // prettier-ignore
        ),
      ),
    ),
    ball = join(
      [
        dyed(boulder(ER, { rough: 0.015, detail: 22 }), '#f1e6cf', 0.1),
        dyed(boulder([ER * 0.55, ER * 0.58, ER * 0.2], { rough: 0.02, detail: 14 }).translate(0, 0, ER * 0.87), '#15100f', 0), // prettier-ignore
        dyed(boulder(ER * 0.13, { rough: 0, detail: 8 }).translate(ER * 0.2, ER * 0.24, ER * 1.04), '#fffaf0', 0),
      ].map(indexed),
    ),
    lids = DYES.map(([, , c]) => {
      const cap = new SphereGeometry(ER * 1.16, 20, 8, 0, 6.2832, 0, 1.5),
        hem = strand(
          Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 6.283) * ER * 1.12, 0.01, Math.sin((i / 12) * 6.283) * ER * 1.12]), // prettier-ignore
          ER * 0.13,
          { sides: 6, step: 0.05, closed: true, bark: 0.3 },
        );
      return join([dyed(cap, c), dyed(hem, c)].map(indexed));
    });
  return (made = { clay, wet, bodies, feet, ball, lids });
}
/** Smooth and white all over, and still the shape of somebody: hopping, peeping round, ducking, waving. */
const CASES = [],
  /** how far toward us its eye is */ EZ = 0.18;
export function caseOf(pose: number) {
  const k = ((pose % 4) + 4) % 4;
  if (CASES[k]) return CASES[k];
  const [lean, up, arm, squat, lookX] = [
      [0.22, 0.12, 0.5, 1, 0.5],
      [-0.18, 0, 0.1, 1.04, -0.7],
      [0.05, 0, -0.2, 0.8, 0],
      [-0.08, 0, 1.1, 1.08, 0.3],
    ][k],
    ball = (x, y, z, a, b, c, r) => (Math.hypot((x - a) / r[0], (y - b) / r[1], (z - c) / r[2]) - 1) * Math.min(...r) * 0.9, // prettier-ignore
    rod = (x, y, z, a, b, r) => {
      const e = b.map((v, i) => v - a[i]),
        p = [x - a[0], y - a[1], z - a[2]],
        t = Math.min(1, Math.max(0, (p[0] * e[0] + p[1] * e[1] + p[2] * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2)));
      return Math.hypot(p[0] - e[0] * t, p[1] - e[1] * t, p[2] - e[2] * t) - r;
    },
    ex = 0.03 + lean * 0.2,
    ey = 0.56 * squat + up,
    f = (X, y, z) => {
      const x = X - lean * (y - 0.3) * 0.5;
      let d = ball(x, y, z, 0, 0.34 * squat + up, 0, [0.37, 0.35 * squat, 0.33]);
      // the eye, far too big for it, and over it the lid with its thick hem, not quite shut
      const [px, py, pz] = [X - ex, y - ey, z - EZ],
        r = Math.hypot(px, py, pz),
        above = py - 0.075 - 0.2 * pz - 0.25 * lookX * px;
      d = melt(d, r - 0.24, 0.045);
      d = melt(d, r - 0.24 - 0.03 * step(-0.012, 0.012, above), 0.02);
      d = melt(d, rod(x, y, z, [-0.28, 0.36 + up, 0.12], [-0.44, 0.3 - 0.1 * arm + up, 0.22], 0.066), 0.07);
      d = melt(d, rod(x, y, z, [0.28, 0.38 + up, 0.12], [0.44, 0.38 + 0.26 * arm + up, 0.2], 0.066), 0.07);
      d = melt(d, ball(X, y, z, -0.17, 0.07, 0.1, [0.15, 0.085, 0.19]), 0.06);
      d = melt(d, ball(X, y, z, 0.18, 0.07 + up * 1.3, 0.06, [0.15, 0.085, 0.19]), 0.06);
      // the hem of white it stands in
      d = melt(d, Math.max(Math.hypot(X, z * 1.1) - 0.36 - 0.07 * bumps(Math.atan2(z, X) * 2, k, 3), Math.abs(y - 0.01) - 0.012), 0.14); // prettier-ignore
      return d - 0.012 * bumps(X * 4, y * 4, z * 4);
    };
  const n = net(f, [-0.68, -0.06, -0.5], [0.72, 1.12, 0.56], 0.042);
  return (CASES[k] = skinned(n, f, (x, y, z, nx, ny, nz, o) => {
    // as on a statue: the round of its iris is only felt, and there is a little shade under its lid
    const [px, py, pz] = [x - ex, y - ey, z - EZ],
      r = Math.hypot(px, py, pz),
      above = py - 0.075 - 0.2 * pz - 0.25 * lookX * px,
      eye = step(0.27, 0.255, r) * step(0.01, -0.01, above) * step(0, 0.06, pz),
      iris = Math.hypot(px - 0.1 * lookX, py + 0.05);
    const v = 1 - eye * (0.75 * step(0.1, 0.085, iris) + 0.35 * step(0.02, 0.012, Math.abs(iris - 0.12)) + 0.35 * step(-0.05, 0, above)); // prettier-ignore
    Object.assign(o, { r: v, g: v, b: v, mix: 0 });
  }));
}
let WHITE = null,
  CHIP = null;
export const white = () => (WHITE ??= porcelain({ veins: 0.25, mirror: 0.35, lit: 0.2, shade: true }));
const lay = (g, m) => {
  const q = new Mesh(g, m);
  q.castShadow = q.receiveShadow = true;
  return q;
};
/** One that nobody will wake: only the white of it. */
export function cased(root: Group, u: number, y: number, z: number, seed = 1, size = 1) {
  const m = lay(caseOf(seed), white());
  m.position.set(u, y, z);
  m.rotation.y = 0.5 * Math.sin(seed * 5.1);
  m.scale.setScalar(size);
  root.add(m);
  return m;
}

/** One hop, drawing by drawing: how high, and how much taller than wide. It ducks, is off at once, hangs, and lands in a heap. */
const HOP = [
  [0, 0.78],
  [0, 0.68],
  [0.34, 1.25],
  [0.55, 1.12],
  [0.62, 1],
  [0.52, 1.05],
  [0.22, 1.2],
  [0, 0.66],
  [0, 0.86],
  [0, 1.06],
  [0, 1],
];
/** A small one. set(true): the white has it. act(): what it does in this drawing. */
export function small(root: Group, u: number, y: number, z: number, seed = 1, size = 1) {
  const P = parts(),
    k = ((seed % 3) + 3) % 3,
    g = new Group(),
    it = new Group(),
    head = new Group(),
    ball = lay(P.ball, P.wet),
    lid = lay(P.lids[k], P.clay),
    shell = lay(caseOf(seed), white()),
    feet = lay(P.feet[k], P.clay);
  // its body's shadow is enough for all of it
  ball.castShadow = lid.castShadow = feet.castShadow = false;
  head.position.set(...AT);
  head.add(ball, lid);
  it.add(lay(P.bodies[k], P.clay), head);
  g.add(it, feet, shell);
  g.position.set(u, y, z);
  g.scale.setScalar(size);
  root.add(g);
  shell.visible = false;
  let isSet = false,
    look = 0,
    lidAt = 0,
    was = -99;
  const own = (seed * 7) % 23;
  return {
    g,
    shell,
    set(on: boolean) {
      isSet = on;
      shell.visible = on;
      it.visible = feet.visible = !on;
    },
    /** to: where it looks, in its own place (x, y). hop: it hops. glad: it beams. lift: how high its ground is from where it was put */
    act(beat: number, o: { x: number; y?: number; hop?: boolean; glad?: boolean; x0?: number }) {
      if (isSet) {
        // caught it only trembles, now and then
        g.position.x = (o.x0 ?? u) + (beat % 31 < 5 ? 0.018 * (beat % 2 ? 1 : -1) : 0);
        return;
      }
      const to = Math.max(-1.1, Math.min(1.1, o.x * 0.45)),
        t = beat + own,
        blink = t % 43 < 3 ? [0.6, 1, 0.5][t % 43] : t % 43 === 9 ? 1 : 0;
      if (o.hop && was < beat - HOP.length) was = beat;
      const [h, tall] = HOP[beat - was] ?? [0, 1 + 0.015 * ((t >> 2) % 2)];
      // the eye goes first; the body comes after it, too far
      look += (to - look) * 0.7;
      it.rotation.set(0, it.rotation.y + (look * 0.4 - it.rotation.y) * 0.4, -0.16 * look);
      head.rotation.set(-Math.max(-0.5, Math.min(0.7, (o.y ?? 0) * 0.3)), look * 0.42, 0);
      lidAt += ((blink || (o.glad ? 0.12 : 0.34)) - lidAt) * 0.8;
      lid.rotation.x = -0.95 + 1.5 * lidAt;
      it.position.y = h;
      it.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
      feet.position.y = h * 1.04 - (h > 0.3 ? 0.07 : 0);
      feet.rotation.x = h > 0.2 ? 0.5 : 0;
      g.position.x = o.x0 ?? u;
    },
    /** the first drawing of a hop, whatever it was doing */ jump: (beat) => (was = beat),
  };
}

/** A bit of it: flat, with corners nobody has cut. */
const splinter = () => {
  const g = new IcosahedronGeometry(1, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + 0.45 * Math.sin(x * 7.1 + y * 3.3 + z * 5.7);
    p.setXYZ(i, x * k, y * k * 0.38, z * k * 0.8);
  }
  g.computeVertexNormals();
  return g;
};
/** Bits of white that fly when something comes off: one draw for a whole place. */
export function chips(root: Group, n = 60) {
  const g = splinter(),
    m = new InstancedMesh(g, (CHIP ??= porcelain({ veins: 0, mirror: 0 })), n),
    d = dice(17),
    bits = Array.from({ length: n }, () => null),
    M = new Matrix4(),
    Q = new Quaternion(),
    V = new Vector3(),
    S = new Vector3();
  m.frustumCulled = false;
  m.castShadow = true;
  m.visible = false;
  root.add(m);
  let next = 0;
  return {
    pop(u, y, z, floor, count = 12, wild = 1, size = 1) {
      for (let i = 0; i < count; i++) {
        const a = d() * 6.283;
        bits[next] = { u: u + 0.3 * wild * Math.cos(a), y: y + 0.4 * wild * d(), z, vx: Math.cos(a) * (1 + 2.4 * d()) * wild, vy: (2.5 + 3.5 * d()) * wild, vz: (d() - 0.3) * 2, floor, r: (0.05 + 0.13 * d() ** 2) * size, t: 0, s: d() }; // prettier-ignore
        next = (next + 1) % n;
      }
    },
    update() {
      let any = false;
      bits.forEach((b, i) => {
        M.makeScale(0, 0, 0);
        if (b && b.t < 40) {
          any = true;
          b.t++;
          if (b.y > b.floor || b.vy > 0) {
            b.u += b.vx / 12;
            b.z += b.vz / 12;
            b.y = Math.max(b.floor + b.r * 0.3, b.y + b.vy / 12);
            b.vy -= 20 / 12;
          }
          const r = b.r * Math.min(1, (40 - b.t) / 8),
            isDown = b.y <= b.floor + b.r * 0.4;
          Q.setFromAxisAngle(V.set(b.s, 0.4, 1 - b.s).normalize(), isDown ? b.s : b.t * (0.5 + b.s));
          M.compose(V.set(b.u, b.y, b.z), Q, S.set(r, r, r));
        }
        m.setMatrixAt(i, M);
      });
      m.visible = any;
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Who was in it. It holds its own hands; both eyes are wide open and never on the same thing. */
export function wee(root: Group) {
  const g = new Group(),
    body = new Group(),
    clay = flesh({ size: 0.7, rough: 0.6 }),
    egg = hewn([0.25, 0.27, 0.22], { seed: 12, cuts: 90, uneven: 0.025, dyes: ['#f0bfa9', '#eab49d', '#f4cab6'], detail: 34, sits: 0.85 }), // prettier-ignore
    arm = (s) =>
      dyed(strand([[0.2 * s, 0.26, 0.08], [0.19 * s, 0.17, 0.2], [0.03 * s, 0.17, 0.25]], (t) => 0.036 - 0.006 * t, { sides: 7, step: 0.04 }), '#e6a892'), // prettier-ignore
    look = face(
      {
        eyes: { x: 0.092, y: 0.37, z: 0.15, r: 0.088 },
        skin: '#e9b09a',
        lid: '#dd9d88',
        lips: '#b96f62',
        blush: '#ec9a86',
        mouth: { y: 0.23, z: 0.212, w: 0.042 },
      },
      clay,
    );
  body.add(
    lay(join([egg.g.translate(0, 0.26, 0), arm(-1), arm(1)].map(indexed)), clay),
    look.root,
    lay(join([-1, 1].map((s) => indexed(dyed(boulder([0.075, 0.045, 0.1], { seed: s + 2, detail: 12 }).translate(0.1 * s, 0.035, 0.05), '#dd9d88')))), clay), // prettier-ignore
  );
  g.add(body);
  root.add(g);
  g.visible = false;
  return {
    g,
    body,
    act(beat: number, dx: number, calm: number) {
      const dart = [0.9, -0.8, 0.2, -1, 0.6][Math.floor(beat / 7) % 5] * (1 - calm) + dx * calm;
      look.set({
        lid: beat % 37 < 2 ? 1 : 0.04 + 0.22 * calm,
        lookX: Math.max(-1, Math.min(1, dart)),
        lookY: 0.25,
        brow: -1 + 0.6 * calm,
        mood: calm > 0.6 ? 'glad' : 'oh',
      });
    },
  };
}
