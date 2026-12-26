/** Burrs in grey: a dark ball of hooks with one eye that looks where it aims, dots along the way its hook will go, the thread, and what it has caught. And the wool that drifts by, and the littlest one. */
// @ts-nocheck
import {
  BoxGeometry,
  ConeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { aimsOf, BURR, burrOf, puffsOf, type Burr, type Puffs } from './burrs';
import { littleOf } from './little';

const HIDE = '#3a2430',
  SPIKE = '#1d1218',
  THREAD = '#c4574a',
  WOOL = '#f3e6d2',
  WARN = '#ffd27a',
  HOT = '#ff5a36';
const plain = (color, o = {}) => new MeshStandardNodeMaterial({ roughness: 1, metalness: 0, color, ...o });
/** A straight piece of thread, put between two points. */
export function rod(root: Group, color = THREAD) {
  const m = new Mesh(new BoxGeometry(1, 1, 1), plain(color));
  m.castShadow = true;
  root.add(m);
  return (x0, y0, x1, y1, thick = 0.07, z = 0.1) => {
    const long = Math.hypot(x1 - x0, y1 - y0);
    m.visible = long > 0.02;
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    m.scale.set(Math.max(0.01, long), thick, thick);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  };
}
/** Loose wool that its thread drags round it, once it has him by his coat: the way he is going, or could. */
export function swirl(root: Group, b: Burr) {
  const all = Array.from({ length: 7 }, (_, i) => {
    const t = new Mesh(new SphereGeometry(0.2 + 0.05 * (i % 3), 12, 9), plain(WOOL));
    t.visible = false;
    root.add(t);
    return t;
  });
  let turned = 0;
  return (w: World, f: Frame) => {
    const m = burrOf(w, b),
      wide = b.r + 1.1,
      // on the way he goes already, or under it from the side he has it by
      way = Math.abs(m.turn) > 0.3 ? Math.sign(m.turn) : w.hero.u < b.u ? 1 : -1,
      from = Math.atan2(w.hero.y + 0.5 - b.y, w.hero.u - b.u);
    turned += f.dt * 0.375;
    all.forEach((t, i) => {
      const k = (i / all.length + turned) % 1,
        a = from + way * (0.35 + 2.6 * k),
        up = Math.sin(a);
      t.visible = m.phase === 'snag';
      t.position.set(b.u + Math.cos(a) * wide, b.y + up * (up < 0 ? wide - 0.4 : wide), -0.3);
      t.scale.setScalar((Math.sin(k * Math.PI) + 0.02) * Math.min(1, 0.45 + 0.3 * b.r));
    });
  };
}
/** So many cones, standing out of a ball of radius r. */
function hooks(g: Group, r: number, n: number, long: number) {
  const m = new InstancedMesh(new ConeGeometry(0.09 * Math.sqrt(r) + 0.02, long, 7), plain(SPIKE), n),
    up = new Vector3(0, 1, 0),
    q = new Quaternion(),
    d = new Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.4,
      s = Math.sqrt(1 - y * y);
    d.set(Math.cos(a) * s, y, Math.sin(a) * s);
    q.setFromUnitVectors(up, d);
    m.setMatrixAt(i, new Matrix4().compose(d.clone().multiplyScalar(r + long * 0.35), q, new Vector3(1, 1, 1)));
  }
  m.castShadow = true;
  g.add(m);
}
function burrBall(K, root: Group, r: number) {
  const g = new Group(),
    ball = new Group();
  ball.add(new Mesh(new SphereGeometry(r, 32, 22), plain(HIDE)));
  hooks(ball, r, Math.round(34 + 26 * r), 0.26 + 0.12 * r);
  g.add(ball);
  const eye = new Group(),
    white = new Mesh(new SphereGeometry(r * 0.46, 24, 18), plain('#efe6d8', { emissive: '#efe6d8', emissiveIntensity: 0.7 })), // prettier-ignore
    pupil = new Mesh(new SphereGeometry(r * 0.24, 18, 14), plain('#0a0608')),
    lid = new Mesh(new SphereGeometry(r * 0.52, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), plain('#553745'));
  eye.add(white, pupil, lid);
  eye.position.set(0, 0, r * 0.82);
  g.add(eye);
  g.traverse((o) => (o.castShadow = true));
  // the thread wound round it, turn by turn
  const bands = Array.from({ length: 5 }, (_, i) => {
    const t = new Mesh(new TorusGeometry(r * 1.08, 0.05 + 0.02 * r, 8, 36), plain(THREAD));
    t.rotation.set(0.5 * Math.sin(i * 2.2), 0.7 * Math.sin(i * 1.7 + 1), i);
    t.visible = false;
    g.add(t);
    return t;
  });
  // what it has taken off him, worn on top
  const wig = Array.from({ length: 16 }, (_, i) => {
    const m = new Mesh(new SphereGeometry(r * (0.3 + 0.06 * (i % 3)), 12, 9), plain(WOOL)),
      a = i * 2.4,
      s = 0.75 * Math.sqrt((i + 0.5) / 16);
    m.position.set(Math.cos(a) * s * r, r * (1.02 + 0.25 * (1 - s)), Math.sin(a) * s * r);
    m.visible = false;
    g.add(m);
    return m;
  });
  root.add(g);
  return { g, ball, eye, pupil, lid, bands, wig, r };
}
/** A bit of wool on its way. */
function tuft(root: Group) {
  const g = new Group();
  for (let i = 0; i < 7; i++) {
    const m = new Mesh(new SphereGeometry(0.2 + 0.05 * (i % 3), 10, 8), plain(WOOL));
    m.position.set(0.26 * Math.cos(i * 2.4), 0.24 * Math.sin(i * 2.4), 0.15 * Math.sin(i));
    g.add(m);
  }
  root.add(g);
  return g;
}
/** Everything of the burrs in one place. */
export function burrGrey(
  K,
  root: Group,
  w: World,
  shell: string,
  burrs: Burr[],
  o: { puffs?: Puffs[]; little?: boolean; hangs?(b: Burr): boolean; more?(b: Burr, m, w: World, f: Frame) } = {},
) {
  const all = burrs.map((b) => {
      const it = burrBall(K, root, b.r),
        hook = new Group();
      hook.add(new Mesh(new SphereGeometry(0.17 + 0.04 * b.r, 14, 10), plain(HIDE)));
      hooks(hook, 0.17 + 0.04 * b.r, 12, 0.22);
      root.add(hook);
      it.g.position.set(b.u, b.y, -0.75);
      return { b, it, hook, tuft: tuft(root), line: rod(root), up: rod(root) };
    }),
    dots = new InstancedMesh(new SphereGeometry(1, 10, 8), plain('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.9 }), burrs.length * 14), // prettier-ignore
    // (its colour says how near it is: this one has its own per dot)
    hot = new InstancedMesh(new SphereGeometry(1, 10, 8), plain(HOT, { emissive: HOT, emissiveIntensity: 1.2 }), burrs.length * 14), // prettier-ignore
    at = new Matrix4(),
    put = (m, u, y, s) => m.setMatrixAt(m.count++, at.makeScale(s, s, s).setPosition(u, y, 0.2));
  dots.material.color.set(WARN);
  dots.material.emissive.set(WARN);
  dots.frustumCulled = hot.frustumCulled = false;
  dots.userData.moves = hot.userData.moves = true;
  root.add(dots, hot);
  const puffs = (o.puffs ?? []).flatMap((p) =>
    Array.from({ length: p.n }, (_, k) => {
      return { p, id: `${p.id}-${k}`, g: tuft(root) };
    }),
  );
  const little = o.little ? { it: burrBall(K, root, 0.22), line: rod(root) } : null;
  let beat = -1;
  const pose = new Map();
  return (w: World, f: Frame) => {
    const onBeat = f.beat !== beat;
    beat = f.beat;
    dots.count = hot.count = 0;
    const flying = new Map(puffs.flatMap((q) => puffsOf(w, q.p)).map((q) => [q.id, q]));
    for (const { p, id, g } of puffs) {
      const q = flying.get(id);
      g.visible = !!q;
      if (q) g.position.set(q.u, q.y, -0.2);
      if (q) g.rotation.z = -w.t * 2.4 + id.length;
    }
    for (const { b, it, hook, tuft: fluff, line, up } of all) {
      const m = burrOf(w, b),
        off = b.isOff?.(w),
        tied = m.phase === 'tied',
        /** how it stands there: on twos */ jig = (f.beat % 2 ? 1 : -1) * 1;
      if (onBeat) {
        let turn = 0.06 * Math.sin(w.t * 0.9 + b.u),
          sx = 1,
          sy = 1,
          dx = 0,
          lid = 0.42;
        const aims = aimsOf(w, b);
        if (off || tied) {
          lid = tied && m.t < 2.5 ? -0.5 : 1.1;
          turn = tied ? (m.t < 1.6 ? -m.t * 11 : 0.3 * Math.sin(w.t * 3) * Math.exp(-m.t * 0.3)) : 0;
          sx = tied ? 0.93 : 1;
        } else if (m.phase === 'aim') {
          lid = m.locked ? -0.45 : 0.05;
          const k = Math.min(1, m.t / aims);
          sx = 1 + 0.12 * k;
          sy = 1 - 0.12 * k + (m.locked ? 0.03 * jig : 0);
          turn = m.locked ? 0.04 * jig : 0;
        } else if (m.phase === 'fly') [sx, sy, lid] = [0.88, 1.16, -0.5];
        else if (m.phase === 'stuck') [dx, lid, turn] = [0.08 * jig, 0.2, 0.12 * jig];
        else if (m.phase === 'chew') [sx, sy, lid] = [1 + 0.07 * jig, 1 - 0.07 * jig, 0.75];
        else if (m.phase === 'hug') [sx, sy, lid, turn] = [1.12, 0.95 + 0.05 * jig, 1.1, 0.1 * jig];
        else if (m.phase === 'hold' || m.phase === 'snag') [lid, turn] = [-0.1, 0.05 * jig];
        else if (m.phase === 'look') [lid, turn] = [-0.3, 0.25 * (m.t < 0.35 ? 1 : -1)];
        else if (m.phase === 'rest' && m.t < 0.6) lid = 0.3;
        pose.set(b.id, { turn, sx, sy, dx, lid });
        const wants =
            m.phase === 'rest' || off ? { u: w.hero.u, y: w.hero.y + 0.5 } : m.phase === 'aim' ? m.to : m.hook,
          d = Math.hypot(wants.u - b.u, wants.y - b.y) || 1,
          far = Math.min(1, d);
        it.pupil.position.set(((wants.u - b.u) / d) * b.r * 0.24 * far, ((wants.y - b.y) / d) * b.r * 0.24 * far, b.r * 0.3); // prettier-ignore
        it.lid.rotation.x = lid;
        it.bands.forEach((t, i) => (t.visible = (tied ? 5 : (Math.abs(m.turn) / BURR.lap) * 5 * (m.phase === 'snag')) > i + 0.2)); // prettier-ignore
        it.wig.forEach((t, i) => (t.visible = i < m.wig * 5));
      }
      const q = pose.get(b.id) ?? { turn: 0, sx: 1, sy: 1, dx: 0 };
      it.ball.rotation.z = q.turn;
      it.eye.rotation.z = q.turn * 0.5;
      it.g.scale.set(q.sx, q.sy, q.sx);
      it.g.position.set(b.u + q.dx, b.y, -0.75);
      up(b.u, b.y + b.r, b.u, b.y + (o.hangs?.(b) === false ? b.r : 12), 0.08, -0.8);
      // the hook: swung back while it aims, then out on its thread
      let hx = m.hook.u,
        hy = m.hook.y;
      const isIn = off || ['rest', 'look', 'chew', 'hug'].includes(m.phase) || (tied && !b.mate);
      if (m.phase === 'aim' || isIn) {
        const d = Math.hypot(m.to.u - b.u, m.to.y - b.y) || 1,
          k = m.phase === 'aim' ? Math.min(1, m.t / aimsOf(w, b)) : 0,
          round = m.phase === 'aim' ? 0 : Math.sin(w.t * 1.7 + b.u) * 0.25;
        hx = m.phase === 'aim' ? b.u - ((m.to.u - b.u) / d) * (b.r + 0.35 * k) : b.u + round;
        hy = m.phase === 'aim' ? b.y - ((m.to.y - b.y) / d) * (b.r + 0.35 * k) : b.y - b.r - 0.45;
        if (m.phase === 'aim')
          for (let i = 1; i <= 13; i++) {
            const s = (i + ((w.t * 5) % 1)) / 13;
            if (s > k * 1.4 || s > 1) continue;
            put(m.locked ? hot : dots, b.u + (m.to.u - b.u) * s, b.y + (m.to.y - b.y) * s, (m.locked ? 0.11 : 0.07) * (0.7 + 0.5 * s)); // prettier-ignore
          }
      }
      hook.position.set(hx, hy, 0.15);
      hook.rotation.z = w.t * (m.phase === 'fly' ? 14 : 0.6);
      hook.visible = !(tied && !b.mate);
      line(b.u, b.y, hx, hy, m.phase === 'snag' || m.phase === 'hold' ? 0.09 : 0.06, 0.05);
      // what is on it
      fluff.visible = m.got === 'puff' || m.got === 'wool';
      if (m.phase === 'chew') fluff.position.set(b.u, b.y - b.r * 0.55, 0.1);
      else fluff.position.set(hx, hy, 0.2);
      fluff.scale.setScalar(m.phase === 'chew' ? 0.9 - 0.1 * (f.beat % 2) : 1);
      o.more?.(b, { m, it, hook, line }, w, f);
    }
    dots.instanceMatrix.needsUpdate = hot.instanceMatrix.needsUpdate = true;
    if (little) {
      const l = littleOf(w, shell);
      little.it.g.position.set(l.u, l.y + 0.3, 0.35);
      little.it.ball.rotation.z = -l.u * 2;
      little.it.lid.rotation.x = l.has ? -0.5 : 0.2;
      const s = Math.sign(w.hero.u - l.u) || 1;
      little.it.pupil.position.set(0.05 * s, 0.03, 0.07);
      if (l.has) little.line(l.u, l.y + 0.3, w.hero.u - 0.2 * s, w.hero.y + 0.45, 0.04, 0.35);
      else little.line(0, 0, 0, 0);
    }
  };
}
