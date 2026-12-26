/** The white that creeps: a bed of small crystals that stands up out of the ground, dark and blue at its feet and blinding at its points, leaning outwards where it is still on its way. It grows on twos, each point a little too far and back again. Where it stands deep there is a cold breath full of flakes over it. */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3, Vector4 } from 'three/webgpu'; // prettier-ignore
import * as TSL from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { groundAt } from '../../rules';
import { isGone } from '../../rules/level/space';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { dice, spots } from '../sculpt';
import { BEAT, ice } from './clays';
import { thingOf } from './white';
const { positionWorld, smoothstep, uniform, vec3 } = TSL as any;

const M = new Matrix4(),
  Q = new Quaternion(),
  R = new Quaternion(),
  P = new Vector3(),
  S = new Vector3(),
  Z = new Vector3(0, 0, 1),
  X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0);
/** A bunch of six-sided needles from one foot, 1 high. */
export function bunch(seed: number, n = 7) {
  const d = dice(seed + 40),
    pos = [],
    tip = [];
  for (let i = 0; i < n; i++) {
    const tall = i ? 0.3 + 0.5 * d() : 1,
      r = (0.07 + 0.05 * d()) * (i ? 0.8 : 1.15),
      a = i * 2.4 + d(),
      out = i ? 0.1 + 0.13 * d() : 0,
      lean = i ? 0.25 + 0.5 * d() : 0.06,
      turn = d() * 6,
      at = (k, y, q) => {
        const x = Math.cos(turn + (k * Math.PI) / 3) * r * q,
          z = Math.sin(turn + (k * Math.PI) / 3) * r * q,
          s = y * tall * Math.sin(lean),
          h = y * tall * Math.cos(lean);
        return [x + Math.cos(a) * (out + s), h - x * Math.cos(a) * 0.4 - z * Math.sin(a) * 0.4, z + Math.sin(a) * (out + s)]; // prettier-ignore
      },
      put = (...q) => {
        for (const [k, y, s] of q) {
          pos.push(...at(k, y, s));
          tip.push(Math.max(0, y) * (0.45 + 0.55 * tall));
        }
      };
    for (let k = 0; k < 6; k++) {
      const s = 0.72 + 0.12 * (k % 2);
      put([k, -0.12, 1], [k + 1, 0.74, s], [k + 1, -0.12, 1], [k, -0.12, 1], [k, 0.74, s], [k + 1, 0.74, s]);
      put([k, 0.74, s], [0, 1, 0], [k + 1, 0.74, s]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('tip', new BufferAttribute(new Float32Array(tip), 1));
  g.computeVertexNormals();
  return g;
}
let ICE = null,
  BUNCHES = null;
export const iceClay = () => (ICE ??= ice());
export const bunches = () => (BUNCHES ??= [1, 2, 3].map((s) => bunch(s)));

/** Along the edge of something white, where it is still growing: crystals planted on its skin. */
export function frosted(g: BufferGeometry, n: number, keep, seed = 1, size = 0.3) {
  const all = spots(g, n, keep, seed),
    m = new InstancedMesh(bunches()[seed % 3], iceClay(), Math.max(1, all.length)),
    d = dice(seed);
  all.forEach((s, i) => {
    Q.setFromUnitVectors(Y, s.n);
    R.setFromAxisAngle(Y, d() * 6.28);
    const k = size * (0.5 + 0.9 * s.r);
    M.compose(s.p, Q.multiply(R), S.set(k, k, k));
    m.setMatrixAt(i, M);
  });
  m.count = all.length;
  return m;
}

/** A bed of white over a stretch of ground. */
export function bed(root, w: World, def) {
  const t = thingOf(w, def.id),
    wide = def.w ?? 2,
    high = (def.y1 ?? def.y + 0.7) - def.y,
    strong = def.s ?? 1,
    n = Math.ceil(wide * 7),
    d = dice(Math.round(def.u * 13) + 5),
    m = new InstancedMesh(bunches()[Math.abs(Math.round(def.u)) % 3], iceClay(), n),
    all = Array.from({ length: n }, (_, i) => {
      const x = ((i + 0.15 + 0.7 * d()) / n - 0.5) * wide,
        z = [-0.85, 0.45, -0.3, 0.95, 0.1][i % 5] + 0.3 * (d() - 0.5);
      return {
        x,
        z,
        turn: d() * 6.28,
        lean: (d() - 0.5) * 0.35,
        size: 0.55 + 0.75 * d() ** 2,
        // it stands on whatever ground is there
        ground: groundAt(w, def.shell, def.u + x, 0.1, def.y - 0.35, def.y + high),
        now: 0,
        v: 0,
      };
    }).map((q) => ({ ...q, foot: q.ground?.y ?? null, on: q.ground?.id }));
  m.castShadow = false;
  m.receiveShadow = true;
  m.frustumCulled = false;
  root.add(m);
  const air = high > 1.9 ? breath(root, def, wide, high) : null;
  let quiet = false;
  return (f: Frame) => {
    const k = (t.data.w ?? wide) / wide,
      hold = t.data.power ?? strong,
      rise = t.y - def.y,
      y1 = t.data.y1 ?? def.y1 ?? def.y + 0.7,
      isOn = k > 0.01 && hold > 0;
    air?.(f, isOn, t, y1);
    if (!isOn && quiet) return;
    let any = false;
    for (let i = 0; i < n; i++) {
      const q = all[i],
        in0 = isOn && q.foot !== null ? Math.min(1, Math.max(0, (k / 2 - Math.abs(q.x) / wide) * wide * 1.3 + 0.12)) : 0, // prettier-ignore
        // what it stood on has broken: it is gone with it
        to =
          q.foot === null || isGone(w, q.on) || q.foot > y1 + 0.05
            ? 0
            : in0 * q.size * (0.34 + 0.13 * Math.min(2.2, hold));
      q.v = q.v * 0.42 + (to - q.now) * 0.55;
      q.now = Math.max(0, q.now + q.v);
      if (q.now > 0.01) any = true;
      // now and then one of them clicks a little further
      const click = (f.beat + i * 7) % 41 < 2 ? 1.14 : 1,
        tall = q.now * click,
        edge = Math.min(1, Math.max(0, 1 - (k / 2 - Math.abs(q.x) / wide) * wide * 1.1));
      Q.setFromAxisAngle(Z, q.lean - Math.sign(q.x) * 0.6 * edge);
      R.setFromAxisAngle(Y, q.turn);
      M.compose(P.set(t.u + q.x, (q.foot ?? -99) + rise - 0.02, q.z), Q.multiply(R), S.set(0.25 + tall * 0.75, tall, 0.25 + tall * 0.75)); // prettier-ignore
      if (q.now <= 0.01) M.makeScale(0, 0, 0);
      m.setMatrixAt(i, M);
    }
    m.visible = any;
    quiet = !isOn && !any;
    m.instanceMatrix.needsUpdate = true;
  };
}
/** The cold over a deep bed: a haze without an edge at its sides, a clear shore at its top, and flakes that drift in it. */
function breath(root, def, wide, high) {
  const TOP = uniform(new Vector4()),
    m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    x = positionWorld.x.sub(TOP.x),
    y = positionWorld.y,
    n = softNoise(vec3(positionWorld.x.mul(0.45).add(BEAT.mul(0.02)), y.mul(0.7).sub(BEAT.mul(0.025)), 3)),
    shore = TOP.y.add(softNoise(vec3(positionWorld.x.mul(1.1), BEAT.mul(0.06), 1)).mul(0.16)),
    side = smoothstep(TOP.z, TOP.z.sub(1.6), x.abs().add(n.mul(0.45))),
    // threads of cold that lean and curl, and nothing between them
    wisp = smoothstep(
      0.12,
      0.62,
      softNoise(vec3(positionWorld.x.mul(0.8).add(n.mul(1.3)), y.mul(0.42).sub(BEAT.mul(0.035)), 7)),
    );
  m.colorNode = rgb('#e2f3f3');
  m.opacityNode = wisp
    .mul(0.34)
    .add(0.05)
    .add(smoothstep(0.4, 0, shore.sub(y)).mul(wisp.mul(0.3).add(0.22)))
    .mul(smoothstep(0, 0.14, shore.sub(y)))
    .mul(side)
    .mul(TOP.w)
    .clamp(0, 0.7);
  const sheets = [-0.75, 0.75].map((z) => {
      const q = new Mesh(new PlaneGeometry(wide + 0.6, high + 0.8), m);
      q.position.set(def.u, def.y + high / 2 + 0.1, z);
      q.renderOrder = 60;
      root.add(q);
      return q;
    }),
    c = Math.ceil(wide * high * 2.2),
    g = new OctahedronGeometry(1, 0).scale(0.06, 0.13, 0.035),
    d = dice(Math.round(def.u) + 3),
    luck = Array.from({ length: c }, () => [d() - 0.5, d(), d() * 2 - 1, d()]);
  g.setAttribute('tip', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.9), 1));
  const flakes = new InstancedMesh(g, iceClay(), c);
  flakes.frustumCulled = false;
  root.add(flakes);
  return (f, isOn, t, y1) => {
    TOP.value.set(t.u, y1, wide / 2 + 0.2, isOn ? 1 : 0);
    flakes.visible = sheets[0].visible = sheets[1].visible = isOn && y1 > def.y + 0.1;
    if (!flakes.visible) return;
    for (let i = 0; i < c; i++) {
      const [a, b, z, s] = luck[i],
        up = (b * high + f.beat * 0.02 * (0.5 + s)) % high,
        y = def.y + up,
        k = y < y1 - 0.1 ? 0.5 + 0.8 * s ** 3 : 0;
      Q.setFromAxisAngle(P.set(a, s, z).normalize(), f.beat * 0.12 * (1 + s) + i);
      M.compose(P.set(t.u + a * wide + 0.15 * Math.sin(f.beat * 0.07 + i), y, z * 1.1), Q, S.set(k, k, k));
      flakes.setMatrixAt(i, M);
    }
    flakes.instanceMatrix.needsUpdate = true;
  };
}
/** Salt so sharp that only shell stands it: splinters, dark against the light and flashing, that come in volleys; and fine dust between them that shows which way it goes. */
export function wind(root, q) {
  const wide = q.u1 - q.u0,
    high = q.y1 - q.y0,
    n = Math.ceil(20 + wide * high * 7),
    [dx, dy] = q.dir ?? [0, 1],
    g = new OctahedronGeometry(1, 0).scale(0.34, 0.05, 0.035),
    x = g.attributes.position,
    // the point goes ahead, and is the bright end
    tip = new Float32Array(x.count);
  for (let i = 0; i < x.count; i++) {
    tip[i] = 0.12 + 0.6 * Math.max(0, x.getX(i) / 0.34);
    if (Math.abs(x.getX(i)) < 0.1) x.setX(i, 0.1);
  }
  g.setAttribute('tip', new BufferAttribute(tip, 1));
  g.computeVertexNormals();
  const m = new InstancedMesh(g, iceClay(), n),
    dust = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    ON = uniform(0),
    along = positionWorld.x.mul(dx).add(positionWorld.y.mul(dy)),
    across = positionWorld.x.mul(dy).sub(positionWorld.y.mul(dx)),
    mx = (q.u0 + q.u1) / 2,
    my = (q.y0 + q.y1) / 2;
  dust.colorNode = rgb('#f6efe6');
  dust.opacityNode = smoothstep(0.1, 0.75, softNoise(vec3(along.mul(0.5).sub(BEAT.mul(0.42)), across.mul(5.5), 2)))
    .mul(0.55)
    .add(0.05)
    .mul(smoothstep(wide / 2 + 0.35, wide / 2 - 0.45, positionWorld.x.sub(mx).abs()))
    .mul(
      smoothstep(
        high / 2 + 0.5,
        high / 2 - 0.9,
        positionWorld.y
          .sub(my)
          .abs()
          .add(
            softNoise(vec3(positionWorld.x.mul(1.3), BEAT.mul(0.13), 4))
              .mul(0.35)
              .add(0.4),
          ),
      ),
    )
    .mul(ON);
  const sheet = new Mesh(new PlaneGeometry(wide + 0.8, high + 1.1), dust);
  sheet.position.set(mx, my, 0.7);
  sheet.renderOrder = 61;
  root.add(m, sheet);
  m.frustumCulled = false;
  const d = dice(Math.round(q.u0 * 3)),
    luck = Array.from({ length: n }, () => [d(), d(), d(), d()]),
    wrap = (v) => v - Math.floor(v),
    a = Math.atan2(dy, dx);
  return (on: number, f: Frame) => {
    const beat = f.beat;
    ON.value = on;
    m.visible = sheet.visible = on > 0;
    m.count = on === 1 ? n : Math.ceil(n * 0.25 * on);
    for (let i = 0; i < m.count; i++) {
      const [p, r, z, s] = luck[i],
        // volleys: they go together, five in a bunch
        go = (beat / 12) * (on === 1 ? 9 : 3) * (0.85 + 0.3 * luck[(i / 5) | 0][3]),
        u = wrap(p + (dx * go) / wide),
        v = wrap(r + (dy * go) / high),
        k = (0.45 + 0.9 * s * s) * (on === 1 ? 1 : 0.7);
      R.setFromAxisAngle(X, i + beat * 0.7);
      Q.setFromAxisAngle(Z, a + (z - 0.5) * 0.18).multiply(R);
      M.compose(P.set(q.u0 + u * wide, q.y0 + v * high, (z - 0.5) * 1.7), Q, S.set(k * 1.25, k, k));
      m.setMatrixAt(i, M);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
