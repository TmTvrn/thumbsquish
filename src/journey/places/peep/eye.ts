/** The big one's eye at the holes: the same puppet as in the cave (beast/parts.ts, `hooded`), on twos. It comes up into a hole, looks where he is, droops when nothing moves, opens wide when something did, is screwed up with a pinch in it; and at the last hole it comes in on its stalk and is stuck.
 * With it: the evening behind the holes, and the light of its look on the ground, so that one sees where one is seen. */
// @ts-nocheck
import { AdditiveBlending, Euler, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, Vector2, Vector3 } from 'three/webgpu'; // prettier-ignore
import * as TSL from 'three/tsl';
import { clamp, damp, mix } from '../../../core/math';
import { hide } from '../../beast/hide';
import { softNoise } from '../../materials/noise';
import { hooded } from '../../beast/parts';
import { AIMS, AIMS_FOR, BRIDGE, COMING, doing, FREE, GONE, holeOf, HOLES, ID, LOOKS, SHUT, SHUT_FOR, since, STUCK, suspects } from './level'; // prettier-ignore
const { exp, float, length, smoothstep, uniform, uv, vec2, vec3, positionWorld, sin, time } = TSL as any;
const DEG = Math.PI / 180,
  LAST = HOLES.length - 1,
  v = (x, y, z) => new Vector3(x, y, z);

/** A picture that only adds light. */
function light(w, h, color, much) {
  const m = new MeshBasicNodeMaterial();
  Object.assign(m, { transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  m.colorNode = color.mul(much);
  m.opacityNode = float(1);
  return new Mesh(new PlaneGeometry(w, h), m);
}
export function eye(root: Group, wide: number[]) {
  // ---- the evening behind each hole, and what of it falls in
  const q = uv().sub(0.5).mul(2);
  const evening = new MeshBasicNodeMaterial(),
    y = uv().y,
    cloud = smoothstep(0.1, 0.6, softNoise(vec3(positionWorld.x.mul(0.5).add(time.mul(0.03)), positionWorld.y.mul(1.5), 2))); // prettier-ignore
  evening.fog = false;
  evening.colorNode = TSL.mix(vec3(0.95, 0.36, 0.1), vec3(0.16, 0.26, 0.33), smoothstep(0.36, 0.64, y))
    .add(vec3(0.75, 0.3, 0.1).mul(exp(length(q.add(vec2(0.1, 0.12)).mul(3.2)).negate())))
    .add(vec3(0.3, 0.12, 0.08).mul(cloud));
  HOLES.forEach((o, i) => {
    const r = wide[i],
      far = new Mesh(new PlaneGeometry(r * 7, r * 7), evening),
      near = light(r * 5.2, r * 5.2, vec3(1.0, 0.46, 0.16), exp(length(q).mul(-4.2)).mul(0.4).mul(smoothstep(1, 0.6, length(q)))); // prettier-ignore
    far.position.set(o.u, o.y, -7);
    near.position.set(o.u, o.y, -2.05);
    root.add(far, near);
  });
  // ---- where it looks: a soft patch on the wall behind him and along the ground
  const seen = uniform(0),
    power = uniform(0),
    beat01 = sin(time.mul(1.3)).mul(0.06).add(0.94),
    /** where the hole is, that stays free */ hole = uniform(new Vector2()),
    edge = smoothstep(1, 0.25, length(q)).mul(smoothstep(1.15, 1.7, length(positionWorld.xy.sub(hole)))),
    tint = TSL.mix(vec3(1, 0.62, 0.26), vec3(1.0, 0.24, 0.1), seen),
    patch = light(1, 1, tint, edge.mul(power).mul(beat01).mul(0.16)),
    pool = light(
      1,
      1,
      tint,
      smoothstep(1, 0.35, length(q.mul(vec2(1, 1))))
        .mul(power)
        .mul(beat01)
        .mul(0.55),
    );
  patch.position.z = -1.95;
  pool.rotation.x = -Math.PI / 2;
  root.add(patch, pool);

  // ---- the eye
  const E = hooded(hide({ rest: true })),
    Q = new Quaternion(),
    G = new Quaternion(),
    turn = new Euler(),
    at = v(0, -50, 0),
    from = v(0, 0, 0),
    neck = v(0, 0, -1),
    knees = [v(0, 0, 0), v(0, 0, 0)],
    scale = v(1, 1, 1),
    P = { hi: 46, lo: -46, knit: 0.2, jut: 0.2, pout: 0, pupil: 1.1, up: -3, side: 0, gx: 0, gy: 0, roll: 0, hiSlant: 0, in: 0, shake: 0, sq: 1 }, // prettier-ignore
    T = { ...P };
  root.add(E.root);
  let beat = -1,
    wasAt = -1,
    blink = 0;
  return (w, f) => {
    const n = holeOf(w),
      o = HOLES[n],
      now = doing(w),
      t = since(w),
      h = w.hero,
      isHere = h.shell === ID,
      sure = suspects(w),
      calm = clamp((w.flags.pe_calm ?? 0) / 0.85, 0, 1),
      [a, b, c, d] = o.sees,
      on = now === LOOKS || now === AIMS ? 1 : now === COMING ? 0.35 : 0;
    E.root.visible = isHere && !(now === GONE && P.up < -2.6);
    power.value = damp(power.value, isHere ? on : 0, 9, f.dt);
    seen.value = damp(seen.value, now === AIMS ? 1 : sure, 12, f.dt);
    const floor = n === LAST ? 14.5 : Math.max(c + (n === 3 || n === 4 ? 0 : 1), n >= 5 ? 14.5 : n < 3 ? 0 : c),
      top = Math.min(d, o.y + 2.6);
    patch.position.set((a + b) / 2, (floor + top) / 2, -1.95);
    patch.scale.set((b - a) * 1.25, (top - floor) * 1.35, 1);
    hole.value.set(o.u, o.y);
    pool.position.set((a + b) / 2, floor + 0.04, -0.6);
    pool.scale.set(b - a, 2.6, 1);
    pool.visible = n !== 3 && n !== 4;
    if (f.beat === beat || !E.root.visible) return;
    beat = f.beat;
    if (n !== wasAt) {
      wasAt = n;
      P.up = -3.4;
      P.side = h.vx > 0 ? -1 : 1;
    }
    // ---- what it does, as a pose
    Object.assign(T, { hi: 46, lo: -46, knit: 0.2, jut: 0.25, pout: 0, pupil: 1.1, up: 0, side: 0, roll: 0, hiSlant: 0, in: 0, shake: 0, sq: 1 }); // prettier-ignore
    const dx = h.u - o.u,
      dy = h.y + 0.5 - o.y;
    T.gx = clamp(Math.atan2(dx, 4.2) / DEG, -48, 48);
    T.gy = clamp(Math.atan2(dy, 4.2) / DEG, -38, 34);
    if (now === GONE) Object.assign(T, { up: -3.6, hi: 24, side: P.side * 1.02 });
    else if (now === COMING) Object.assign(T, { up: t < 0.25 ? -1.5 : -0.12, hi: 30, lo: -38, pupil: 0.8, gx: T.gx * 0.3 });
    else if (now === LOOKS) {
      // nothing moves: heavier and heavier. Something did: wide open
      Object.assign(T, { hi: mix(50, 14, calm) + 22 * sure, lo: mix(-46, -30, calm) - 12 * sure, pupil: mix(1.1, 1.5, calm) - 0.45 * sure, roll: 5 * Math.sin(f.t * 0.9), jut: 0.3 + 0.4 * calm, hiSlant: -10 * sure, shake: 0.03 * sure }); // prettier-ignore
      if (blink-- < 0) blink = 26 + ((f.beat * 7) % 30);
      if (blink > 0 && blink < 2 && sure < 0.2) Object.assign(T, { hi: 2, lo: -4 });
      if (calm > 0.55) T.gy -= 14;
    } else if (now === SHUT) {
      // screwed up as tight as it goes; then one slit of it, blinking
      const k = t / SHUT_FOR;
      Object.assign(T, { hi: k > 0.75 ? 16 * (f.beat % 6 < 3 ? 1 : 0.2) : 1, lo: k > 0.75 ? -12 : -3, knit: 1, jut: 0.1, pout: 0.8, shake: 0.09 * (1 - k), roll: 9 * Math.sin(f.beat * 1.7) * (1 - k), up: -0.12, sq: 0.9 + 0.05 * (f.beat % 2), gx: 0, gy: 0 }); // prettier-ignore
    } else if (now === AIMS) {
      const k = t / AIMS_FOR;
      Object.assign(T, { hi: mix(40, 16, k), lo: -30, pupil: mix(1, 0.55, k), knit: 0.8, jut: 0.9, in: k > 0.45 ? -0.16 : 0, shake: 0.03, roll: -10 }); // prettier-ignore
    } else if (now === STUCK) {
      // shot in; pulls; and screws itself up when he walks over it
      const under = Math.hypot(h.u - 70.2, h.y - 15.7) < 1.7 && !!h.on,
        pull = t > 0.5 ? Math.max(0, Math.sin(t * 2.4)) : 0;
      Object.assign(T, { in: 1, hi: under ? 2 : t < 0.3 ? 62 : mix(48, 20, pull), lo: under ? -4 : mix(-50, -20, pull), knit: under ? 1 : 0.4 + 0.6 * pull, pout: 0.5 * pull, pupil: t < 1.4 ? 0.6 : 1.2, shake: 0.05 * pull, roll: 6 * Math.sin(t * 1.3), sq: under ? 0.9 : 1, gx: clamp((h.u - 70.2) * 16, -55, 55), gy: clamp((h.y - 14.9) * 20, -10, 40) }); // prettier-ignore
    } else if (now === FREE) Object.assign(T, { in: t < 0.16 ? 0.5 : 0, up: t < 1.6 ? 0 : -4.2, hi: t < 1.6 ? 64 : 20, pupil: 0.6, gx: 40 }); // prettier-ignore
    const quick = now === AIMS || now === SHUT || (now === STUCK && t < 0.4) || sure > 0.4 ? 0.75 : 0.42;
    for (const k in T) P[k] += (T[k] - P[k]) * (k === 'in' ? 0.8 : k === 'up' ? 0.5 : quick);
    // ---- laid anew
    const size = (n === LAST ? mix(1.36, 0.95, P.in) : 1.0) * 1,
      s = f.beat % 2 ? 1 : -1,
      jig = P.shake * s,
      [ball] = [BRIDGE[1]],
      out = n === LAST ? P.in : 0;
    at.set(
      mix(o.u + P.side * 1.6, ball[0], out) + jig * 0.5,
      mix(o.y + P.up, ball[1] - 0.95, Math.max(0, out)) + jig,
      mix(
        -3.05 + 3.6 * Math.min(0, out) - 2.9 * clamp((Math.abs(P.up) + Math.abs(P.side) - 0.5) / 0.7, 0, 1),
        0,
        Math.max(0, out),
      ), // out of the hole, it is behind the wall
    );
    Object.assign(E.lids, { hi: P.hi, lo: P.lo, knit: P.knit, jut: P.jut, pout: P.pout, hiSlant: P.hiSlant });
    E.pupil.value = P.pupil;
    Q.setFromEuler(turn.set(-P.gy * 0.35 * DEG, P.gx * 0.4 * DEG, P.roll * DEG, 'YXZ'));
    G.setFromEuler(turn.set(-P.gy * DEG, P.gx * DEG, 0, 'YXZ'));
    from.set(o.u + 0.3, o.y - (out > 0 ? 0.35 : 0.6), out > 0 ? -5.5 : -9);
    neck.set(out > 0 ? 1 : 0.15, out > 0 ? -0.1 : -0.2, out > 0 ? -0.15 : -1);
    // the stalk lies along the bridge he will walk
    const thick = 0.42 * size;
    knees[0].set(mix(o.u, 77, out), mix(o.y, 15.2 - thick, out), mix(-6, -0.7, out));
    knees[1].set(mix(o.u, 73.2, out), mix(o.y, 14.95 - thick + 0.03 * jig, out), mix(-4.5, 0, out));
    scale.set(1 / Math.sqrt(P.sq), P.sq, 1);
    E.lay({ from, to: at, size, scale, face: Q, gaze: G, neck, knees: out > 0.02 ? knees : [], thick: [0.5, 0.43], folds: mix(0.5, 0.12, out), run: P.shake * 10, beat }); // prettier-ignore
  };
}
