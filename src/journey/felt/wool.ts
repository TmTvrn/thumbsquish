/**
 * What the felt country is made of, for its things and creatures: combed wool and yarn.
 *   fleece(tint)       the material of loose wool: soft, its edges full of light       tuft(kind)   a clump of it: a soft heart, locks combed round it, fine hairs that stand off. About 1 round its middle
 *   yarn(tint)         the material of a thread: two plies twisted round each other    thread(...)  a thread along points, to be joined       line(...)    a thread between two ends that move
 *   many(...)          one small shape many times over, put anew when it moves         blend(...)   a geometry in one colour, light at one end
 * Every shape here carries `skin` (its colour, and 0 at the root .. 1 at the tip), as the sculpted land does.
 */
// @ts-nocheck
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  Sphere,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { relief } from '../materials/matter';
import { tri } from '../materials/three-sides';
import { slotOf } from '../materials/textures';
import { rgb } from '../materials/living';
import { boulder, dice, join, noise, strand, v3 } from '../sculpt';
const { attribute, clamp, dot, float, mix, normalGeometry, normalView, normalViewGeometry, positionGeometry, positionView, pow, smoothstep, uv, varying } = TSL as any; // prettier-ignore

export const RED = '#c4473d',
  WOOL = '#fbf0de';
const kept = new Map();
/** Made once, however many places ask. */
export const once = (name: string, make: () => any) => (kept.has(name) ? kept : kept.set(name, make())).get(name);
export const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** `lit`: a uniform, how warm it glows from inside. */
export const fleece = (tint = WOOL, glow = 0.7, lit = null) =>
  once(`fleece${tint}${glow}${lit ? lit.uuid : ''}`, () => {
    const m = new MeshStandardNodeMaterial({ metalness: 0 }),
      s = varying(attribute('skin', 'vec4')),
      t = tri(positionGeometry.div(2.2), normalGeometry, float(slotOf('felt'))).toVar(),
      f = clamp(dot(normalViewGeometry, positionView.negate().normalize()).abs(), 0, 1),
      c = s.rgb.mul(rgb(tint)).mul(mix(float(0.84), float(1.1), smoothstep(0.2, 0.75, t.a)));
    m.colorNode = c;
    m.roughness = 1;
    m.side = DoubleSide;
    m.normalNode = normalViewGeometry; // (a lock of wool is lit as the clump it lies on)
    // light gets into the ends of it, and round its edge
    const e = c.mul(pow(float(1).sub(f), 2).mul(glow).add(s.w.mul(0.12)));
    m.emissiveNode = lit ? e.add(rgb('#ffb060').mul(lit)) : e;
    return m;
  });

const lin = (c) => new Color(c);
/** One colour all over, `to` where t (0..1 of each point) is 1. */
export function blend(g: BufferGeometry, color, to = color, t: (x, y, z, i) => number = () => 0, w = t) {
  const a = lin(color),
    b = lin(to),
    P = g.attributes.position,
    s = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i), i],
      k = t(...p);
    s.set([a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k, w(...p)], i * 4);
  }
  g.setAttribute('skin', new BufferAttribute(s, 4));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skin'].includes(k)) g.deleteAttribute(k);
  return g;
}

/** Flat strips: each a line of points, how wide at each, and the way it is lit. */
export function strips(all: { p: Vector3[]; n: Vector3[]; w: (t: number) => number; dark?: number }[]) {
  const P = [],
    N = [],
    S = [],
    I = [];
  for (const { p, n, w, dark = 0.62 } of all) {
    const b = P.length / 3,
      last = p.length - 1;
    p.forEach((q, i) => {
      const t = i / last,
        go = p[Math.min(last, i + 1)].clone().sub(p[Math.max(0, i - 1)]),
        side = go.cross(n[i]).normalize(),
        wide = w(t),
        k = dark + (1.06 - dark) * Math.min(1, t * 1.6);
      for (const s of i === last ? [0] : [-1, 1]) {
        P.push(q.x + side.x * wide * s, q.y + side.y * wide * s, q.z + side.z * wide * s);
        const m = n[i]
          .clone()
          .addScaledVector(side, 0.55 * s)
          .normalize();
        N.push(m.x, m.y, m.z);
        S.push(k, k * (0.93 + 0.07 * t), k * (0.84 + 0.14 * t), t);
      }
      if (!i) return;
      const c = b + i * 2;
      if (i === last) I.push(c - 2, c - 1, c);
      else I.push(c - 2, c - 1, c, c, c - 1, c + 1);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('skin', new BufferAttribute(new Float32Array(S), 4));
  g.setIndex(I);
  return g;
}
/** locks: combed ones that lie round it in curls. hairs: fine ones that stand off, so that it has no edge. */
export function clump(
  seed: number,
  locks: number,
  hairs: number,
  o: { flat?: number; detail?: number; heart?: number; long?: number } = {},
) {
  const d = dice(seed),
    list = [],
    flat = o.flat ?? 1,
    axis = v3(d() - 0.5, 0.4 + d(), d() - 0.5).normalize(),
    // three or four puffs that have run into each other
    puffs = Array.from({ length: 5 }, (_, i) => v3(0.34 * Math.cos(i * 2.4 + seed), 0.2 * Math.sin(i * 1.9 + seed), 0.3 * Math.sin(i * 2.4 + seed))), // prettier-ignore
    far = (u) => {
      let r = 0.5;
      for (const p of puffs) {
        const b = u.dot(p),
          q = b * b - p.lengthSq() + 0.27;
        if (q > 0) r = Math.max(r, b + Math.sqrt(q));
      }
      return r;
    };
  for (let i = 0; i < locks + hairs; i++) {
    const hair = i >= locks,
      n = hair ? hairs : locks,
      k = hair ? i - locks : i,
      y = 1 - (2 * (k + 0.5)) / n,
      a = k * 2.39996 + seed + (hair ? 1 : 0),
      q = Math.sqrt(1 - y * y),
      out = v3(Math.cos(a) * q, y, Math.sin(a) * q)
        .add(v3(d() - 0.5, d() - 0.5, d() - 0.5).multiplyScalar(0.7))
        .normalize(),
      way = axis
        .clone()
        .cross(out)
        .addScaledVector(v3(d() - 0.5, d() - 0.3, d() - 0.5), 1.1),
      p = [],
      nn = [],
      steps = hair ? 3 : 4,
      long = hair ? (0.3 + 0.4 * d()) * (o.long ?? 1) : 0.9 + 0.5 * d(),
      curl = (d() - 0.5) * (hair ? 1.4 : 3.2);
    way.addScaledVector(out, -way.dot(out)).normalize();
    const side = way.clone().cross(out),
      lift = hair ? (0.1 + 0.32 * d()) * (o.long ?? 1) : 0.01 + 0.09 * d();
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        // it goes round the clump, curling, and its end comes off a little
        u = out
          .clone()
          .addScaledVector(way, long * t * Math.cos(curl * t * 0.5))
          .addScaledVector(side, long * t * Math.sin(curl * t * 0.5))
          .normalize(),
        at = u
          .clone()
          .multiplyScalar(far(u) + (hair ? -0.12 + lift * t ** 1.4 * 1.2 : 0.012 + lift * Math.sin(t * 2.6)));
      nn.push(
        u
          .clone()
          .lerp(v3(0, 1, 0), 0.15)
          .normalize(),
      );
      at.y *= flat;
      p.push(at);
    }
    list.push({
      p,
      n: nn,
      w: hair ? (t) => 0.0095 * (1.15 - t * 0.7) : (t) => (0.017 + 0.009 * (k % 3)) * Math.sin(0.35 + 2.55 * t) ** 0.6, // prettier-ignore
      dark: hair ? 1 : 0.8 + 0.22 * d(),
    });
  }
  const core = boulder(1, { seed, rough: 0, detail: o.detail ?? 16 }),
    P = core.attributes.position,
    u = v3(0, 0);
  for (let i = 0; i < P.count; i++) {
    u.fromBufferAttribute(P, i).normalize();
    const r = (o.heart ?? 1) * far(u) * (1 + 0.05 * noise(u.x * 5 + seed, u.y * 5, u.z * 5));
    P.setXYZ(i, u.x * r, u.y * r * flat, u.z * r);
  }
  core.computeVertexNormals();
  blend(core, '#e0cdb0', '#fdf5e6', (x, y) => Math.min(1, Math.max(0, 0.6 + y * 0.8)), () => 0); // prettier-ignore
  return join([core, strips(list)]);
}
/** big: seen close, in heaps. mid: on him. small: on its way through the air. */
export const tuft = (kind: 'big' | 'mid' | 'small') =>
  once(`tuft${kind}`, () =>
    kind === 'big'
      ? clump(3, 56, 84, { flat: 0.88, detail: 10 })
      : kind === 'mid'
        ? clump(8, 48, 96, { detail: 8, heart: 0.88, long: 1.3 })
        : clump(5, 22, 70, { detail: 6, heart: 0.72, long: 1.7 }),
  );

const ORDER = new Quaternion(),
  TURN = new Quaternion(),
  at = new Matrix4(),
  p3 = new Vector3(),
  s3 = new Vector3(),
  X = new Vector3(1, 0, 0),
  Z = new Vector3(0, 0, 1);
/** One shape many times. begin(); add(x, y, z, size x, y, z, turned in the picture, turned over); end(). `still`: placed once, and gone when out of the picture. */
export function many(root, geo, material, n: number, o: { shade?: boolean; still?: boolean } = {}) {
  const m = new InstancedMesh(geo, material, Math.max(1, n));
  m.castShadow = o.shade ?? true;
  m.receiveShadow = true;
  if (!o.still) {
    m.frustumCulled = false;
    m.userData.moves = true;
    m.instanceMatrix.setUsage(DynamicDrawUsage);
  }
  m.count = 0;
  m.visible = false;
  root.add(m);
  return {
    m,
    begin() {
      m.count = 0;
    },
    add(x, y, z, sx, sy = sx, sz = sx, turn = 0, over = 0) {
      if (m.count >= n) return;
      ORDER.setFromAxisAngle(Z, turn);
      if (over) ORDER.multiply(TURN.setFromAxisAngle(X, over));
      m.setMatrixAt(m.count++, at.compose(p3.set(x, y, z), ORDER, s3.set(sx, sy, sz)));
    },
    end() {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (o.still) m.computeBoundingSphere();
    },
  };
}

// ---- yarn
/** Two plies, wound round each other: seen in the picture, felt in the light. `by`: how many turns a unit. */
export const yarn = (tint = RED, by = 4.2) =>
  once(`yarn${tint}${by}`, () => {
    const m = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.96 }),
      q = uv(),
      ply = q.y.mul(by).add(q.x).fract().sub(0.5).mul(2).abs().toVar(), // 0 on a ply, 1 between two
      hair = q.y.mul(by * 9).add(q.x.mul(5)).sin().mul(0.5).add(0.5), // prettier-ignore
      h = float(1).sub(ply.mul(ply)),
      f = clamp(dot(normalView, positionView.negate().normalize()), 0, 1),
      c = rgb(tint).mul(mix(float(0.42), float(1.12), smoothstep(0, 0.75, h))).mul(hair.mul(0.16).add(0.9)); // prettier-ignore
    m.colorNode = c;
    m.normalNode = relief(h.mul(0.022), normalView);
    m.emissiveNode = c.mul(pow(float(1).sub(f), 2).mul(0.5));
    return m;
  });
/** A thread along points; r is how thick (its radius). uv: round it 0..1, along it in units. */
export function thread(pts, r = 0.045, o: { step?: number; sides?: number; closed?: boolean } = {}) {
  const g = strand(pts, r, { sides: o.sides ?? 6, step: o.step ?? 0.14, closed: o.closed }),
    U = g.attributes.uv;
  for (let i = 0, n = (o.sides ?? 6) + 1; i < U.count; i++) U.setX(i, (i % n) / (n - 1));
  return g;
}
/** A thread whose ends move. Calling it puts it there: from, to, how thick, how deep it hangs through, how much it trembles. No ends: it is not there. */
export function line(root, tint = RED, { z = 0.1, r = 0.05, n = 26 } = {}) {
  const SIDES = 6,
    count = (n + 1) * (SIDES + 1),
    P = new Float32Array(count * 3),
    N = new Float32Array(count * 3),
    U = new Float32Array(count * 2),
    I = [],
    g = new BufferGeometry();
  for (let i = 0; i < n; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * (SIDES + 1) + j,
        b = a + SIDES + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  g.setAttribute('position', new BufferAttribute(P, 3).setUsage(DynamicDrawUsage));
  g.setAttribute('normal', new BufferAttribute(N, 3).setUsage(DynamicDrawUsage));
  g.setAttribute('uv', new BufferAttribute(U, 2).setUsage(DynamicDrawUsage));
  g.setIndex(I);
  g.boundingSphere = new Sphere(new Vector3(), 1);
  const m = new Mesh(g, yarn(tint));
  m.castShadow = m.receiveShadow = true;
  m.visible = false;
  root.add(m);
  const was = [NaN, 0, 0, 0, 0, 0, 0, 0];
  return Object.assign(
    (x0?: number, y0 = 0, x1 = 0, y1 = 0, thick = r, sag = 0, shake = 0, z0 = z, z1 = z0) => {
      const dx = x1 - (x0 ?? x1),
        dy = y1 - y0,
        L = Math.hypot(dx, dy, z1 - z0);
      m.visible = x0 !== undefined && L > 0.03;
      if (!m.visible) return;
      if (!shake && was[0] === x0 && was[1] === y0 && was[2] === x1 && was[3] === y1 && was[4] === thick && was[5] === sag && was[6] === z0 && was[7] === z1) return; // prettier-ignore
      was[0] = shake ? NaN : x0;
      was[1] = y0;
      was[2] = x1;
      was[3] = y1;
      was[4] = thick;
      was[5] = sag;
      was[6] = z0;
      was[7] = z1;
      const flat = Math.hypot(dx, dy) || 1,
        ax = -dy / flat,
        ay = dx / flat;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          bow = 4 * t * (1 - t),
          q = shake * Math.sin(t * 25 + shake * 90) * bow,
          x = x0 + dx * t + ax * q,
          y = y0 + dy * t - sag * bow + ay * q,
          zz = z0 + (z1 - z0) * t,
          // across it, as it hangs just here
          slope = dy - sag * 4 * (1 - 2 * t),
          l = Math.hypot(dx, slope) || 1,
          bx = -slope / l,
          by = dx / l;
        for (let j = 0; j <= SIDES; j++) {
          const a = (j / SIDES) * Math.PI * 2,
            c = Math.cos(a),
            s = Math.sin(a),
            k = i * (SIDES + 1) + j;
          N[k * 3] = bx * c;
          N[k * 3 + 1] = by * c;
          N[k * 3 + 2] = s;
          P[k * 3] = x + bx * c * thick;
          P[k * 3 + 1] = y + by * c * thick;
          P[k * 3 + 2] = zz + s * thick;
          U[k * 2] = j / SIDES;
          U[k * 2 + 1] = t * L;
        }
      }
      for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
      g.boundingSphere.center.set((x0 + x1) / 2, (y0 + y1) / 2, z0);
      g.boundingSphere.radius = L / 2 + sag + 0.3;
    },
    { m },
  );
}
/** Put a mesh there that throws a shadow. */
export function put(root, g, m, shade = true) {
  const q = new Mesh(g, m);
  q.castShadow = shade;
  q.receiveShadow = true;
  root.add(q);
  return q;
}
