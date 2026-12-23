/**
 * Who else is up at this hour. A moth that keeps to the lamp and now and then sits down on the pot; a snail with a shell of clay, who needs
 * the whole night for the climb and never lets himself be seen getting past a ledge; a small spider on a thread. They want nothing from him, and leave him in peace.
 * Only inside the pot the moth has something to do: it knows the way up. It sits on the wall over the next ledge, pale in the moonlight, and waits.
 * All three are one mesh. Each part of it is stiff, and is only put in its place when somebody can see it.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Matrix4,
  Mesh,
  Vector3,
  type Group,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, damp, mix, smooth, wrap } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { Shell } from '../../core/level';
import type { World } from '../../core/world';
import { delta, ledgeY, wallR } from '../../core/geometry';
import { clay } from '../../render/clay';
import { WAY_IN } from '../level/kit';
import { LAMP } from '../view/stage';
import type { Stage } from '../../render/stage';
import { relief } from '../view/map';
import { nearer, noise } from './scratch';

const { mix: tmix, uniform, vec3, vec4 } = TSL as any; // shading sums, untyped on purpose
const SNAIL = 0,
  HORNS = 1,
  MOTH = 2,
  WINGL = 3,
  WINGR = 4,
  SPIDER = 5,
  THREAD = 6,
  PARTS = 7,
  TAU = Math.PI * 2;
/** Stiff little shapes, part by part. */
class Bits {
  p: number[] = [];
  c: number[] = [];
  idx: number[] = [];
  from: number[] = [];
  private col = new Color();
  part() {
    this.from.push(this.p.length / 3);
    return this;
  }
  /** A tube along points [x, y, z, radius, height of it compared with its width], n-sided, closed where its radius is 0. */
  tube(q: number[][], n: number, color: (k: number, a: number) => number) {
    const at = this.p.length / 3,
      m = q.length,
      T = new Vector3(),
      S = new Vector3(),
      U = new Vector3(0, 0, 1),
      B = new Vector3();
    q.forEach((v, k) => {
      const a = q[Math.max(0, k - 1)],
        b = q[Math.min(m - 1, k + 1)];
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      S.crossVectors(T, U);
      if (S.lengthSq() < 1e-4) S.set(1, 0, 0);
      S.normalize();
      B.crossVectors(S, T);
      for (let i = 0; i <= n; i++) {
        const w = (i / n) * TAU,
          c = Math.cos(w) * v[3],
          s = Math.sin(w) * v[3] * (v[4] ?? 1);
        this.p.push(v[0] + S.x * c + B.x * s, v[1] + S.y * c + B.y * s, v[2] + S.z * c + B.z * s);
        this.col.set(color(k / (m - 1), w));
        this.c.push(this.col.r, this.col.g, this.col.b);
      }
    });
    for (let k = 0; k < m - 1; k++)
      for (let i = 0; i < n; i++) {
        const a = at + k * (n + 1) + i,
          b = a + n + 1;
        this.idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    return this;
  }
  /** A flat shape seen from both sides: rings of the outline `o` drawn in toward its first point. */
  leaf(o: number[], rings: number, color: (k: number, i: number) => number) {
    for (const f of [1, -1]) {
      const at = this.p.length / 3,
        n = o.length / 2;
      for (let k = 0; k <= rings; k++)
        for (let i = 0; i < n; i++) {
          const r = k / rings;
          this.p.push(o[0] + (o[i * 2] - o[0]) * r, o[1] + (o[i * 2 + 1] - o[1]) * r, f * 0.002 + 0.02 * r * (1 - r));
          this.col.set(color(r, i / (n - 1)));
          this.c.push(this.col.r, this.col.g, this.col.b);
        }
      for (let k = 0; k < rings; k++)
        for (let i = 0; i < n - 1; i++) {
          const a = at + k * n + i,
            b = a + n;
          if (f > 0) this.idx.push(a, b, a + 1, a + 1, b, b + 1);
          else this.idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
    }
    return this;
  }
}
function shapes() {
  const b = new Bits(),
    TERRA = 0xb0623a,
    SLIPC = 0xe0c39c,
    SKIN = 0xc9b48e;
  // the snail lies along +y with his back toward +z. The shell is a rolled-up coil, with a stripe of slip on it
  b.part().tube(
    [
      [0, -0.4, 0.0, 0.0],
      [0, -0.33, 0.01, 0.04, 0.7],
      [0, -0.12, 0.03, 0.095, 0.8],
      [0, 0.1, 0.04, 0.1, 0.9],
      [0, 0.27, 0.06, 0.085, 0.95],
      [0, 0.37, 0.075, 0.075, 0.95],
      [0, 0.43, 0.08, 0.04],
      [0, 0.445, 0.08, 0.0],
    ],
    8,
    () => SKIN,
  );
  b.tube(
    Array.from({ length: 34 }, (_, i) => {
      const t = i / 33,
        a = -0.9 - t * 14,
        r = 0.155 * (1 - t) ** 0.8;
      return [Math.cos(a) * r - 0.01, Math.sin(a) * r - 0.03, 0.1 + 0.13 * t, 0.062 * (1 - 0.6 * t) * (i ? 1 : 0.8)];
    }),
    7,
    (k, w) => (Math.sin(w) > 0.1 && Math.sin(w) < 0.95 && Math.cos(w) > 0 ? SLIPC : k < 0.03 ? 0x6e3820 : TERRA),
  );
  b.part();
  for (const f of [-1, 1])
    b.tube(
      [
        [f * 0.025, 0.0, 0.0, 0.019],
        [f * 0.05, 0.09, 0.02, 0.015],
        [f * 0.075, 0.16, 0.03, 0.013],
        [f * 0.08, 0.175, 0.032, 0.027],
        [f * 0.083, 0.2, 0.033, 0.026],
        [f * 0.085, 0.222, 0.034, 0],
      ],
      5,
      (k) => (k > 0.55 ? 0x2a2018 : SKIN),
    ); // one stalk each
  // the moth, head up
  b.part().tube(
    [
      [0, -0.15, 0, 0],
      [0, -0.1, 0.005, 0.028],
      [0, 0, 0.01, 0.036],
      [0, 0.07, 0.015, 0.045],
      [0, 0.12, 0.012, 0.03],
      [0, 0.15, 0.01, 0],
    ],
    6,
    (k) => (k > 0.5 ? 0xd9c7a4 : 0x8a7050),
  );
  for (const f of [-1, 1])
    b.tube(
      [
        [f * 0.012, 0.13, 0.01, 0.006],
        [f * 0.05, 0.19, 0.02, 0.005],
        [f * 0.1, 0.215, 0.02, 0],
      ],
      4,
      () => 0x8a7050,
    );
  const wing = (f: number) =>
    b.part().leaf(
      [
        0, 0.05, 0.02, 0.11, 0.15, 0.2, 0.3, 0.215, 0.335, 0.16, 0.27, 0.04, 0.19, -0.02, 0.215, -0.1, 0.16, -0.19,
        0.07, -0.17, 0.02, -0.03,
      ].map((v, i) => (i & 1 ? v : v * f)),
      5,
      (r, i) =>
        r > 0.95
          ? 0x6f5638
          : r > 0.55 && r < 0.65 && i > 0.2 && i < 0.45
            ? 0x3c2a1c
            : r > 0.72 && r < 0.85
              ? 0xa98d62
              : 0xd8c8a6,
    );
  wing(-1);
  wing(1);
  // the spider, hanging head down, eight elbows
  b.part().tube(
    [
      [0, 0.09, 0, 0],
      [0, 0.07, 0, 0.04],
      [0, 0.02, 0, 0.062],
      [0, -0.035, 0, 0.04],
      [0, -0.05, 0, 0.032],
      [0, -0.085, 0, 0.034],
      [0, -0.11, 0, 0],
    ],
    7,
    (k) => (k > 0.6 ? 0x4a382a : k > 0.2 && k < 0.36 ? 0xa08058 : 0x5e4632),
  );
  for (let i = 0; i < 8; i++) {
    const f = i & 1 ? 1 : -1,
      j = i >> 1,
      up = [0.11, 0.05, -0.02, -0.09][j],
      y = -0.045 - j * 0.012;
    b.tube(
      [
        [f * 0.025, y, 0, 0.007],
        [f * 0.1, y + up * 0.7 + 0.03, 0.05, 0.007],
        [f * (0.14 - j * 0.008), y + up * 1.5, 0.02, 0.003],
      ],
      3,
      () => 0x3e2e22,
    );
  }
  b.part().tube(
    [
      [0, 0, 0, 0.0035],
      [0, 1, 0, 0.0035],
    ],
    3,
    () => 0xb9b2a4,
  );
  b.from.push(b.p.length / 3);
  return b;
}

export function createLife(stage: Stage, w: World) {
  const s = w.level.shells.out as Shell | undefined;
  if (!s || s.flat) return { update() {} };
  const b = shapes(),
    g = new BufferGeometry(),
    rest = new Float32Array(b.p),
    pos = new Float32Array(rest.length),
    nor = new Float32Array(rest.length);
  g.setAttribute('position', new BufferAttribute(rest, 3));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  const rn = (g.getAttribute('normal') as BufferAttribute).array as Float32Array;
  const P = new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage),
    N = new BufferAttribute(nor, 3).setUsage(DynamicDrawUsage);
  g.setAttribute('position', P);
  g.setAttribute('normal', N);
  g.setAttribute('color', new BufferAttribute(new Float32Array(b.c), 3));
  const skin = clay({ color: 0xffffff, gloss: 0.3, bump: 0.12, size: 0.8, vertexColors: true }),
    mesh = new Mesh(g, skin);
  nearer(skin, 0.42);
  const pale: any = uniform(0);
  {
    const b: any = (skin.colorNode as any).rgb;
    skin.colorNode = vec4(tmix(b, b.mul(0.55).add(vec3(0.42, 0.46, 0.5)), pale), 1);
    (skin as any).emissiveNode = vec3(0.1, 0.14, 0.18).mul(b).mul(pale).mul(1.6);
  }
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  (stage.pot as Group).add(mesh); // nearer: the drawings do it too, and would otherwise be drawn over them
  const M = Array.from({ length: PARTS }, () => new Matrix4()),
    on = new Uint8Array(PARTS),
    was = new Uint8Array(PARTS),
    X = new Vector3(),
    Y = new Vector3(),
    Z = new Vector3(),
    O = new Vector3(),
    A = new Matrix4(),
    V = new Vector3();
  const hero = w.hero,
    still = s.ledges.filter((l) => !l.group),
    near = (u: number, y: number) =>
      hero.shell === 'out' ? Math.hypot(delta(s, hero.u, u) * wallR(s, y), hero.y + 0.4 - y) : 99;
  const seen = (f: Frame, u: number, y: number, m = 0.4) => {
    const c = f.cam,
      off = wrap(u - c.a);
    return (
      c.shell === 'out' &&
      Math.abs(off) < 1.6 &&
      Math.abs(Math.sin(off)) * wallR(s, y) < c.view * 0.5 * stage.camera.aspect + m &&
      Math.abs(y - c.y) < c.view * 0.52 + m
    );
  };
  /** The way things stand on the wall at (u, y): X along it, Y up it, Z out. `out` is how far in front, `turn` how far they have turned from upright. */
  const onWall = (m: Matrix4, u: number, y: number, out: number, turn: number, k: number) => {
    const r = wallR(s, y) + relief(u, y, 'out') + out,
      lean = (wallR(s, y + 0.3) - wallR(s, y - 0.3)) / 0.6,
      sn = Math.sin(u),
      cs = Math.cos(u);
    X.set(cs, 0, -sn);
    Y.set(sn * lean, 1, cs * lean).normalize();
    Z.crossVectors(X, Y);
    m.makeBasis(X, Y, Z);
    if (turn) m.multiply(A.makeRotationZ(turn));
    m.scale(V.setScalar(k));
    m.setPosition(r * sn, y, r * cs);
  };

  // ---- the snail: the straightest way up is the one with the fewest things in it
  let best = 0;
  {
    let least = 1e9;
    for (let i = 0; i < 63; i++) {
      const u = i * 0.1;
      let n = 0;
      for (const l of s.ledges) if (ledgeY(s, l, u, 0.05) !== null) n += 1;
      for (const q of s.blocks) {
        const mid = (q.u0 + q.u1) / 2;
        if (Math.abs(wrap(u - mid)) < (q.u1 - q.u0) / 2 + 0.06) n += 1.5;
      }
      for (const d of w.level.doors)
        for (const e of [d.a, d.b]) if (e.shell === 'out' && Math.abs(wrap(u - e.u)) < 0.25) n += 2;
      for (const t of w.things)
        if (
          t.shell === 'out' &&
          !['frieze', 'hint', 'print'].includes(t.def.kind) &&
          Math.abs(wrap(u - t.u)) * wallR(s, t.y) < 1.3
        )
          n += t.def.kind === 'plate' || t.def.kind === 'friend' ? 0.5 : 5;
      if (n < least) {
        least = n;
        best = u;
      }
    }
  }
  const top = (s.top?.[0] ?? 20) - 1.5,
    S = { u: best, y: 0.6, horns: 1, high: 0, step: 0 };
  /** What is in his way in the next stretch: where it ends, or null. */
  const way = (y: number) => {
    for (const l of still) {
      const q = ledgeY(s, l, S.u, 0.06, y);
      if (q !== null && q > y - 0.1 && q - 0.75 < y) return q + 0.4;
    }
    for (const q of s.blocks)
      if (
        !q.group &&
        Math.abs(wrap(S.u - (q.u0 + q.u1) / 2)) < (q.u1 - q.u0) / 2 + 0.06 &&
        q.y1 > y - 0.1 &&
        q.y0 - 0.5 < y
      )
        return q.y1 + 0.4;
    return null;
  };
  // ---- the spider's places: undersides with nothing below for a good while
  const holds: { u: number; y: number; r: number }[] = [];
  for (const l of still)
    for (const t of [0.3, 0.7]) {
      const p = l.path,
        u = mix(p[0][0], p[p.length - 1][0], t),
        y = ledgeY(s, l, u) ?? 0;
      if (y < 3.5 || y > top) continue;
      let free = true;
      for (const q of s.ledges)
        if (q !== l) {
          const v = ledgeY(s, q, u, 0.1, y - 2);
          if (v !== null && v < y && v > y - 3.1) free = false;
        }
      if (free) holds.push({ u, y: y - 0.55, r: wallR(s, y - 0.55) + l.depth * 0.8 });
    }
  const spin = { i: -1, len: 1.2, shy: 0 },
    fly = { mode: 'away' as 'away' | 'in' | 'sit' | 'out', t: 0, wait: 6, u: 0, y: 0, n: 0 };

  // ---- inside: the moth sits where he should go next. When he is nearly there it flutters on; when he falls it comes down to him. It has all night
  const inn = w.level.shells.in as Shell | undefined,
    lead = { next: 0, via: null as number | null, from: -1, t: 9, len: 1, u0: 0, y0: 0, u: 0, y: 0, out: 0 };
  const doors = w.level.doors
    .filter((d) => d.id !== 'mouth')
    .flatMap((d) => [d.a, d.b])
    .filter((q) => q.shell === 'in');
  const spot = (i: number): [number, number] => {
    const [u, y] = WAY_IN[i],
      a = WAY_IN[Math.max(0, i - 1)][0],
      side = i ? Math.sign(delta(inn!, u, a)) || 1 : 1,
      R = wallR(inn!, y),
      x = u + (side * 0.35) / R;
    if (i < WAY_IN.length - 1)
      for (const t of doors)
        if (Math.hypot(delta(inn!, x, t.u) * R, y + 0.63 - t.y) < 1.5) return [t.u + (side * 1.3) / R, t.y + 1.6];
    return [x, y + 1.05];
  }; // over the far half of the ledge: he will not land on it. Never in a doorway: on the shoulder of the arch
  /** Which of its places he needs now. */
  function ahead(): number {
    const R = wallR(inn!, hero.y),
      last = WAY_IN.length - 1,
      by = (i: number) => Math.hypot(delta(inn!, hero.u, WAY_IN[i][0]) * R, hero.y - WAY_IN[i][1]);
    let n = lead.next;
    const [u, y] = spot(n);
    if (n < last && Math.hypot(delta(inn!, hero.u, u) * R, hero.y + 0.5 - y) < 1.5) return n + 1;
    if (!hero.on) return n;
    for (let i = last; i >= 0; i--)
      if (Math.abs(hero.y - WAY_IN[i][1]) < 0.5 && by(i) < 2) return Math.min(last, i + 1); // he stands on one of them: the one after it
    if (WAY_IN[n][1] - hero.y < 3 && WAY_IN[n][1] > hero.y - 1) return n; // he has only stepped aside
    let best = 0,
      d = 1e9;
    for (let i = 0; i <= last; i++) {
      const up = WAY_IN[i][1] - hero.y;
      if (up < 0.3 || up > 3) continue;
      const q = Math.abs(delta(inn!, hero.u, WAY_IN[i][0])) * R + up;
      if (q < d) {
        d = q;
        best = i;
      }
    }
    return d < 1e9 ? best : hero.y < 4 ? 0 : n;
  }
  function guide(f: Frame) {
    if (!inn || inn.flat) {
      on[MOTH] = on[WINGL] = on[WINGR] = 0;
      return;
    }
    const L = lead,
      fresh = L.from < 0;
    if (fresh) {
      L.next = 0;
      L.next = ahead();
      [L.u, L.y] = spot(L.next);
      L.u0 = L.u;
      L.y0 = L.y;
      L.from = L.next;
      L.t = 9;
      L.len = 1;
    }
    L.t += f.dt;
    const to = ahead(),
      goal = spot(to),
      R = wallR(inn, goal[1]),
      way = delta(inn, goal[0], hero.u) * R,
      there = L.via === null ? 0 : delta(inn, L.via, hero.u) * R;
    const near = f.cam.view > 9.5 ? 2.2 : 3.6 /* a phone sees less to the side */,
      via =
        Math.abs(way) < near + 0.6
          ? null
          : L.via !== null && Math.abs(there) > 1.5 && Math.abs(there) < near + 0.9 && there * way > 0
            ? L.via
            : hero.u + (Math.sign(way) * near) / R; // too far round to be seen from here: it waits for him on the way
    if (fresh) {
      L.via = via;
      L.u = L.u0 = via ?? L.u;
    } else if ((to !== L.next || via !== L.via) && L.t > 0.25) {
      L.u0 = L.u;
      L.y0 = L.y;
      L.next = to;
      L.via = via;
      L.t = 0;
      const y = goal[1],
        u = via ?? goal[0];
      L.len = clamp(Math.hypot(delta(inn, u, L.u0) * wallR(inn, y), y - L.y0) / 2.6, 0.9, 3.2);
    }
    const y1 = spot(L.next)[1],
      u1 = L.via ?? spot(L.next)[0],
      e = smooth(0, L.len, L.t),
      T = f.beat / 12,
      air = Math.sin(e * Math.PI),
      m = M[MOTH],
      k = 1.75,
      q = (L.t - L.len) % 4.5,
      hop = L.t > L.len + 1 && q > 3.2 && q < 4.1 ? Math.sin(((q - 3.2) / 0.9) * Math.PI) : 0; // now and then it shows its wings, so that one sees it: here
    L.u = L.u0 + delta(inn, u1, L.u0) * e;
    L.y = mix(L.y0, y1, e);
    const y = L.y + air * (0.35 * Math.sin(T * 7) + 0.3) + hop * 0.22,
      u = L.u + (air * 0.3 * Math.sin(T * 5.3) + hop * 0.12 * Math.sin(T * 9)) / wallR(inn, y),
      c = f.cam,
      vis = Math.abs(wrap(u + c.a)) < 1.7 && Math.abs(y - c.y) < c.view * 0.6 + 1;
    on[MOTH] = on[WINGL] = on[WINGR] = vis ? 1 : 0;
    if (!vis) return;
    const a = -u,
      r = wallR(inn, y) - relief(a, y, 'in') * -1 - 0.06 - air * 1.0 - hop * 0.3,
      tilt = 0.25 * Math.sin(L.next * 2.1) + air * 0.6 * Math.sin(T * 4.7),
      sn = Math.sin(a),
      cs = Math.cos(a);
    X.set(-cs, 0, sn);
    Y.set(0, 1, 0);
    Z.set(-sn, 0, -cs);
    m.makeBasis(X, Y, Z);
    m.multiply(A.makeRotationZ(tilt));
    m.scale(V.setScalar(k));
    m.setPosition(r * sn, y, r * cs);
    const flap = air > 0.05 || hop > 0 ? (f.beat % 2 ? 1.1 : -0.3) : 0.1 + 0.08 * Math.sin(T * 1.7);
    M[WINGL].copy(m).multiply(A.makeRotationY(flap));
    M[WINGR].copy(m).multiply(A.makeRotationY(-flap));
  }
  function moth(f: Frame) {
    const c = f.cam,
      out = c.shell === 'out',
      lamp = Math.abs(LAMP.y - c.y) < c.view * 0.6,
      turn = stage.pot.rotation.y,
      k = 0.95;
    fly.t += f.dt;
    if (!out) {
      fly.mode = 'away';
      fly.t = 0;
      if (c.shell === 'in') {
        pale.value = 1;
        guide(f);
      } else on[MOTH] = on[WINGL] = on[WINGR] = 0;
      return;
    }
    lead.from = -1;
    pale.value = 0;
    if (fly.mode === 'away') {
      fly.wait -= f.dt;
      if (fly.wait <= 0) {
        const q = ++fly.n,
          u = c.a + (q % 2 ? 0.34 : -0.34) * (0.8 + 0.4 * noise(q * 3.3)),
          y = c.y + c.view * (0.12 + 0.16 * noise(q * 5.1));
        fly.wait = 3;
        let ok = near(u, y) > 2.6 && y < top + 1;
        for (const l of s!.ledges) {
          const v = ledgeY(s!, l, u, 0.05, y);
          if (v !== null && v > y - 0.7 && v < y + 1.9) ok = false;
        }
        for (const q of s!.blocks)
          if (Math.abs(wrap(u - (q.u0 + q.u1) / 2)) < (q.u1 - q.u0) / 2 + 0.1 && y > q.y0 - 0.5 && y < q.y1 + 0.5)
            ok = false;
        if (ok) {
          fly.mode = 'in';
          fly.t = 0;
          fly.u = u;
          fly.y = y;
        }
      }
    } else if (fly.mode === 'in' && fly.t > 2.6) {
      fly.mode = 'sit';
      fly.t = 0;
    } else if (fly.mode === 'sit' && (near(fly.u, fly.y) < 1.7 || fly.t > 24)) {
      fly.mode = 'out';
      fly.t = 0;
    } else if (fly.mode === 'out' && fly.t > 1.9) {
      fly.mode = 'away';
      fly.wait = 14 + 16 * noise(fly.n * 7.7);
    }
    if (fly.mode === 'sit' && !seen(f, fly.u, fly.y, 1)) {
      fly.mode = 'away';
      fly.wait = 9;
    }
    const away = fly.mode === 'away';
    if (away && !lamp) {
      on[MOTH] = on[WINGL] = on[WINGR] = 0;
      return;
    }
    on[MOTH] = on[WINGL] = on[WINGR] = 1;
    const b2 = f.beat,
      T = b2 / 12,
      m = M[MOTH];
    let flap: number;
    if (fly.mode === 'sit') {
      onWall(m, fly.u, fly.y, 0.03, 0.25 * Math.sin(fly.n * 2.1), k);
      const q = fly.t % 5;
      flap =
        q > 3.6 && q < 4.6 ? 0.55 * Math.abs(Math.sin((q - 3.6) * 9.4)) : fly.t < 0.5 ? 0.9 * (1 - fly.t * 2) : 0.06;
      if (near(fly.u, fly.y) < 2.6) flap = 0.3 + 0.12 * (b2 % 2);
    } else {
      const a = T * 2.3;
      if (away)
        O.set(
          -8.8 + 1.5 * Math.cos(a) + 0.25 * Math.sin(T * 9),
          LAMP.y - 1.1 + 0.6 * Math.sin(T * 1.7) + 0.25 * Math.sin(T * 7.3),
          -8 + 1.5 * Math.sin(a),
        );
      else O.set(-c.view * 0.62 * stage.camera.aspect, c.y + c.view * 0.62, wallR(s!, c.y) * 0.5 + 2); // from where the lamp is, out of the picture
      V.copy(O);
      const sn = Math.sin(turn),
        cs = Math.cos(turn);
      O.set(V.x * cs - V.z * sn, V.y, V.x * sn + V.z * cs);
      let e = 0;
      if (!away) {
        e = fly.mode === 'in' ? smooth(0, 2.6, fly.t) : 1 - smooth(-0.4, 1.9, fly.t);
        const r = wallR(s!, fly.y) + 0.1;
        V.set(r * Math.sin(fly.u), fly.y, r * Math.cos(fly.u));
        O.lerp(V, e);
        const q = Math.sin(e * Math.PI) + 0.1 * (1 - e);
        O.x += q * 0.5 * Math.sin(T * 8.1);
        O.y += q * (0.5 * Math.sin(T * 6.3) + 0.25 * Math.sin(T * 13));
        V.set(Math.sin(c.a), 0, Math.cos(c.a));
        O.addScaledVector(V, q * 1.1);
      }
      onWall(m, c.a, fly.y || c.y, 0, 0.7 * Math.sin(T * 4.7) - 0.5, k * (away ? 1.3 : 1));
      m.setPosition(O);
      flap = b2 % 2 ? 1.15 : -0.35;
    }
    M[WINGL].copy(m).multiply(A.makeRotationY(flap));
    M[WINGR].copy(m).multiply(A.makeRotationY(-flap));
  }
  function snail(f: Frame) {
    const sees = seen(f, S.u, S.y),
      d = near(S.u, S.y);
    S.high = Math.max(S.high, hero.shell === 'out' ? Math.min(hero.y, top) : 0);
    if (!S.step && hero.y > 6) S.y = hero.y * 0.55;
    S.step = 1; // he has been at it since before you came back
    S.horns = damp(S.horns, d < 1.5 ? 0.12 : 1, d < 1.5 ? 14 : 1.2, f.dt);
    if (S.y < top && S.horns > 0.6) {
      const to = way(S.y);
      if (to === null) S.y += f.dt * (sees ? 0.03 : S.y < S.high - 5 ? 0.12 : 0.03);
      else if (!sees && !seen(f, S.u, to, 0.6)) S.y = to;
    }
    on[SNAIL] = on[HORNS] = sees ? 1 : 0;
    if (!sees) return;
    const crawl = Math.sin(f.beat * 0.35),
      m = M[SNAIL],
      x = S.u + 0.03 * Math.sin(S.y * 1.3);
    onWall(m, x, S.y, 0.06, -0.25 * Math.cos(S.y * 1.3) - 0.5, 1.15);
    m.multiply(A.makeScale(1, 1 + 0.035 * crawl, 1));
    const look = 0.25 * Math.sin(f.beat * 0.09);
    M[HORNS].copy(m)
      .multiply(A.makeTranslation(0, 0.36 - 0.03 * (1 - S.horns), 0.1))
      .multiply(A.makeRotationZ(look))
      .multiply(A.makeScale(0.6 + 0.4 * S.horns, S.horns, 1));
  }
  function spider(f: Frame) {
    on[SPIDER] = on[THREAD] = 0;
    if (!holds.length || f.cam.shell !== 'out') return;
    let q = holds[spin.i];
    if (!q || !seen(f, q.u, q.y - 0.8, 1)) {
      let bd = 9;
      spin.i = -1;
      for (let i = 0; i < holds.length; i++) {
        const h = holds[i],
          dd = Math.abs(wrap(h.u - f.cam.a)) * 4 + Math.abs(h.y - 1 - f.cam.y);
        if (dd < bd && seen(f, h.u, h.y - 0.8, 1)) {
          bd = dd;
          spin.i = i;
          spin.len = 1.3;
        }
      }
      q = holds[spin.i];
      if (!q) return;
    }
    const d = near(q.u, q.y - spin.len);
    spin.shy = d < 2 ? 4 : Math.max(0, spin.shy - f.dt);
    spin.len = damp(
      spin.len,
      spin.shy > 0 ? 0.12 : 1.25 + 0.12 * Math.sin(f.beat * 0.05),
      spin.shy > 0 ? 6 : 0.6,
      f.dt,
    );
    const sway = 0.05 * Math.sin(f.beat * 0.16),
      sn = Math.sin(q.u),
      cs = Math.cos(q.u);
    X.set(cs, 0, -sn);
    Y.set(0, 1, 0);
    Z.set(sn, 0, cs);
    const m = M[SPIDER];
    m.makeBasis(X, Y, Z)
      .multiply(A.makeRotationZ(sway))
      .setPosition(q.r * sn + cs * sway * spin.len, q.y - spin.len, q.r * cs - sn * sway * spin.len);
    const jig = spin.shy > 0 && spin.len > 0.2 ? 1 + 0.12 * (f.beat % 2 ? 1 : -1) : 1;
    M[THREAD].copy(m)
      .multiply(A.makeTranslation(0, 0.08, 0))
      .multiply(A.makeScale(1, spin.len, 1));
    m.multiply(A.makeScale(1.05 * jig, 1.05 / jig, 1.05));
    on[SPIDER] = on[THREAD] = 1;
  }
  return {
    /** for looking at them in the gym */ S,
    fly,
    lead,
    spin,
    holds,
    update(f: Frame) {
      moth(f);
      snail(f);
      spider(f);
      let any = false,
        changed = false;
      for (let k = 0; k < PARTS; k++) {
        if (on[k]) any = true;
        if (!on[k] && !was[k]) continue;
        changed = true;
        was[k] = on[k];
        const e = M[k].elements,
          from = b.from[k],
          to = b.from[k + 1];
        for (let i = from * 3; i < to * 3; i += 3) {
          if (!on[k]) {
            pos[i] = pos[i + 1] = pos[i + 2] = 0;
            continue;
          }
          const x = rest[i],
            y = rest[i + 1],
            z = rest[i + 2],
            a = rn[i],
            c = rn[i + 1],
            d = rn[i + 2];
          pos[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
          pos[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
          pos[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          nor[i] = e[0] * a + e[4] * c + e[8] * d;
          nor[i + 1] = e[1] * a + e[5] * c + e[9] * d;
          nor[i + 2] = e[2] * a + e[6] * c + e[10] * d;
        }
      }
      mesh.visible = any;
      if (changed && any) P.needsUpdate = N.needsUpdate = true;
    },
  };
}
