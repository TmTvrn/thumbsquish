/**
 * Burrs as seen: how each holds itself, what it feels, the beads that run ahead of its hook and the claws that close where it will land, the thread, and what it has caught. And the wool that drifts by, and the littlest one.
 * All of it from the rules (burrs.ts, little.ts). Bodies and faces change on twos; the hook, the thread and whatever hangs on it move with the rules.
 */
// @ts-nocheck
import { Group, MeshStandardNodeMaterial, SphereGeometry } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { aimsOf, BURR, burrOf, puffsOf, type Burr, type Puffs } from './burrs';
import { burrFigure, claw, hideOf, hookShape, type Mood } from './burr-shape';
import { littleOf } from './little';
import { fleece, line, many, once, put, RED, tuft, WOOL } from './wool';

/** What shines a little by itself: the beads its look runs along. */
const ember = (color, power) =>
  once(`ember${color}`, () => new MeshStandardNodeMaterial({ color, roughness: 0.8, emissive: color, emissiveIntensity: power })); // prettier-ignore
const WARN = () => ember('#ffc46a', 0.55),
  HOT = () => ember('#ff5a2c', 0.9);

/** Loose wool that its thread drags round it, once it has him by his coat: the way he is going, or could. */
export function swirl(root: Group, b: Burr) {
  const all = many(root, tuft('small'), fleece(WOOL), 9, { shade: false });
  let turned = 0;
  return (w: World, f: Frame) => {
    const m = burrOf(w, b);
    all.begin();
    if (m.phase === 'snag') {
      const wide = b.r + 1.1,
        // on the way he goes already, or under it from the side he has it by
        way = Math.abs(m.turn) > 0.3 ? Math.sign(m.turn) : w.hero.u < b.u ? 1 : -1,
        from = Math.atan2(w.hero.y + 0.5 - b.y, w.hero.u - b.u);
      turned += f.dt * 0.375;
      for (let i = 0; i < 9; i++) {
        const k = (i / 9 + turned) % 1,
          a = from + way * (0.35 + 2.6 * k),
          up = Math.sin(a),
          s = (Math.sin(k * Math.PI) + 0.02) * Math.min(1, 0.45 + 0.3 * b.r) * (0.2 + 0.05 * (i % 3));
        // long, and lying along the way they go
        all.add(
          b.u + Math.cos(a) * wide,
          b.y + up * (up < 0 ? wide - 0.4 : wide),
          -0.3,
          s * 1.7,
          s * 0.85,
          s,
          a + 1.57,
        );
      }
    }
    all.end();
  };
}

interface Seen {
  puffs?: Puffs[];
  little?: boolean;
  /** what this one does besides, once a picture. `q`: its pose, still to be changed */
  more?(b: Burr, one, m, w: World, f: Frame, q): void;
}
const pose = () => ({ x: 0, y: 0, lid: 0.4, brow: 0, mood: 'sulk' as Mood, wide: 0.34, tilt: 0, turn: 0, sx: 1, sy: 1, dx: 0, dy: 0, spin: 0, wound: 0 }); // prettier-ignore

/** Everything of the burrs in one place. */
export function burrView(root: Group, w: World, shell: string, burrs: Burr[], o: Seen = {}) {
  const cover = hideOf(),
    all = burrs.map((b, i) => {
      const it = burrFigure(root, b.r, b.r > 1.5 ? 'big' : 'plain'),
        hook = put(root, hookShape(), cover),
        got = put(root, tuft('mid'), fleece(WOOL));
      hook.scale.setScalar(0.25 + 0.05 * b.r);
      return {
        b,
        it,
        hook,
        got,
        line: line(root, RED),
        up: line(root, RED, { z: -0.8 }),
        q: pose(),
        i,
        hx: b.u,
        hy: b.y,
      };
    }),
    beads = [WARN, HOT].map((m) => many(root, once('bead', () => new SphereGeometry(1, 10, 8)), m(), burrs.length * 14, { shade: false })), // prettier-ignore
    claws = [WARN, HOT].map((m) => many(root, claw(), m(), burrs.length * 5, { shade: false })),
    puffs = o.puffs ?? [],
    drift = puffs.length ? many(root, tuft('mid'), fleece(WOOL), 12) : null,
    little = o.little ? { it: burrFigure(root, 0.3, 'little'), line: line(root, RED, { r: 0.026 }), q: pose() } : null;
  let beat = -1;
  return (w: World, f: Frame) => {
    const onBeat = f.beat !== beat;
    beat = f.beat;
    for (const q of [...beads, ...claws]) q.begin();
    if (drift) {
      drift.begin();
      for (const p of puffs)
        if (Math.abs(w.hero.u - (p.gust.u0 + p.gust.u1) / 2) < 30)
          for (const q of puffsOf(w, p)) {
            const k = q.id.length + Number(q.id.slice(-1)),
              s = 0.4 + 0.05 * (f.beat % 2);
            drift.add(q.u, q.y, -0.2, s * 1.12, s * 0.92, s, -0.21 * f.beat + k);
          }
      drift.end();
    }
    for (const one of all) {
      const { b, it, hook, got, q } = one,
        near = Math.abs(w.hero.u - b.u) < 26,
        m = burrOf(w, b);
      it.g.visible = near;
      if (!near) {
        hook.visible = got.visible = false;
        one.line();
        one.up();
        continue;
      }
      const off = b.isOff?.(w),
        tied = m.phase === 'tied';
      if (onBeat) feel(w, f, one, off);
      o.more?.(b, one, m, w, f, q);
      if (onBeat) {
        it.set(q);
        it.wind(q.wound);
        it.wears(Math.min(3, m.wig));
      }
      it.g.rotation.z = q.turn;
      it.eye.spin(q.spin, w.t * 9);
      it.g.scale.set(b.r * q.sx, b.r * q.sy, b.r * q.sx);
      it.g.position.set(b.u + q.dx, b.y + q.dy, -0.75);
      one.up(b.u, b.y + b.r * 0.9, b.u, b.y + 12, 0.05);
      // the hook: swung back while it aims, then out on its thread
      let hx = m.hook.u,
        hy = m.hook.y,
        turn;
      const isIn = off || ['rest', 'look', 'chew', 'hug'].includes(m.phase) || (tied && !b.mate),
        d = Math.hypot(m.to.u - b.u, m.to.y - b.y) || 1,
        tx = (m.to.u - b.u) / d,
        ty = (m.to.y - b.y) / d;
      if (m.phase === 'aim') {
        const k = Math.min(1, m.t / aimsOf(w, b)),
          back = b.r + 0.3 + 0.35 * k,
          shake = m.locked ? 0.03 * (f.beat % 2 ? 1 : -1) : 0;
        hx = b.u - tx * back - ty * shake;
        hy = b.y - ty * back + tx * shake;
        turn = Math.atan2(ty, tx);
        aim(one, w, f, k, m.locked, tx, ty, d);
      } else if (isIn) {
        const swing = 0.22 * Math.sin(w.t * 1.7 + b.u);
        hx = b.u + swing;
        hy = b.y - b.r - 0.5;
        turn = -1.57 + swing;
      } else turn = Math.atan2(hy - b.y, hx - b.u);
      const taut = ['hold', 'snag', 'drag', 'stuck', 'grip'].includes(m.phase),
        lx = hx - b.u,
        ly = hy - b.y,
        l = Math.hypot(lx, ly) || 1;
      hook.visible = !(tied && !b.mate) && l > b.r * 0.6;
      hook.position.set(hx, hy, 0.15);
      hook.rotation.set(m.phase === 'fly' ? w.t * 16 : 0, 0, turn);
      const from = b.r * 0.86;
      if (hook.visible && l > from)
        one.line(b.u + (lx / l) * from, b.y + (ly / l) * from, hx - Math.cos(turn) * 0.15, hy - Math.sin(turn) * 0.15, taut ? 0.055 : 0.042, m.phase === 'reel' ? 0.3 : 0, m.phase === 'hold' || m.phase === 'stuck' ? 0.04 * (f.beat % 2 ? 1 : -1) : 0, -0.5, 0.12); // prettier-ignore
      else one.line();
      // what is on it
      got.visible = m.got === 'puff' || m.got === 'wool';
      if (got.visible) {
        const chews = m.phase === 'chew';
        got.position.set(chews ? b.u : hx, chews ? b.y - b.r * 0.62 : hy, chews ? 0.05 : 0.25);
        got.rotation.z = f.beat * 0.4;
        got.scale.setScalar(chews ? 0.3 + 0.05 * (f.beat % 2) : 0.42);
      }
    }
    for (const q of [...beads, ...claws]) q.end();
    if (little) small(w, f, little, littleOf(w, shell), onBeat);
  };
  /** Its look runs ahead of the hook; where it will come down, claws close. */
  function aim({ b }, w, f, k, locked, tx, ty, d) {
    const i = locked ? 1 : 0,
      s0 = (b.r + 0.35) / d;
    for (let n = 1; n <= 13; n++) {
      const s = (n + ((w.t * 5) % 1)) / 13;
      if (s < s0 || s > k * 1.4 || s > 1) continue;
      const r = (locked ? 0.085 : 0.06) * (0.7 + 0.5 * s);
      beads[i].add(b.u + tx * d * s, b.y + ty * d * s, 0.2, r * 1.6, r, r, Math.atan2(ty, tx));
    }
    if (k < 0.3) return;
    const open = locked ? 0.62 + 0.06 * (f.beat % 2) : 1.25 - 0.5 * k,
      turn = locked ? 0.6 : f.beat * 0.16;
    for (let n = 0; n < 4; n++) {
      const a = turn + (n * Math.PI) / 2,
        s = locked ? 0.4 : 0.32;
      claws[i].add(b.u + tx * d + Math.cos(a) * open, b.y + ty * d + Math.sin(a) * open, 0.3, s, s, s, a + Math.PI); // prettier-ignore
    }
  }
}
/** What goes on in it, once a beat. */
function feel(w: World, f: Frame, { b, q, i }, off) {
  const m = burrOf(w, b),
    h = w.hero,
    jig = f.beat % 2 ? 1 : -1,
    slow = w.t * 0.9 + b.u,
    blinks = (f.beat + i * 17) % 43 < 2,
    ease = (k, to, by = 0.5) => (q[k] += (to - q[k]) * by);
  let lookAt = m.hook,
    turn = 0.05 * Math.sin(slow),
    sx = 1 - 0.012 * Math.sin(slow * 1.7),
    sy = 1 + 0.02 * Math.sin(slow * 1.7),
    dx = 0,
    dy = 0,
    lid = 0.4,
    brow = -0.5,
    wide = 0.36,
    mood: Mood = 'sulk',
    tilt = 0.1 * Math.sin(b.u),
    quick = 0.5;
  q.spin = 0;
  q.wound = m.phase === 'snag' ? (Math.abs(m.turn) / BURR.lap) * 5 : 0;
  switch (off && m.phase !== 'tied' ? 'off' : m.phase) {
    case 'off':
      [lid, brow, mood, wide] = [1, -0.3, 'glad', 0.3];
      break;
    case 'aim': {
      // it draws itself in and back, away from where it is going to throw
      const k = Math.min(1, m.t / aimsOf(w, b)),
        d = Math.hypot(m.to.u - b.u, m.to.y - b.y) || 1;
      dx = (-(m.to.u - b.u) / d) * 0.16 * k * b.r;
      dy = (-(m.to.y - b.y) / d) * 0.16 * k * b.r;
      [sx, sy] = [1 + 0.1 * k, 1 - 0.1 * k + (m.locked ? 0.025 * jig : 0)];
      lookAt = m.to;
      [lid, brow, mood, wide] = m.locked ? [0.42, 1, 'grin', 0.17] : [0.08, 0.35, 'oh', 0.3];
      break;
    }
    case 'fly': {
      const d = Math.hypot(m.hook.u - b.u, m.hook.y - b.y) || 1;
      dx = ((m.hook.u - b.u) / d) * 0.14 * b.r;
      dy = ((m.hook.y - b.y) / d) * 0.14 * b.r;
      [sx, sy, lid, brow, mood, wide, quick] = [0.9, 1.13, -0.05, 0.5, 'oh', 0.2, 1];
      break;
    }
    case 'stuck': // it pulls, and pulls
      [dx, lid, brow, mood, turn] = [0.06 * jig, 0.62, 0.7, 'grin', 0.1 * jig];
      break;
    case 'grip':
    case 'drag': // it has something!
      [lid, brow, mood, wide] = [-0.05, -0.8, 'glad', 0.55];
      break;
    case 'hold':
    case 'snag':
      [lid, brow, mood, wide, turn] = [0.02, -0.9, 'glad', 0.56, 0.04 * jig];
      lookAt = h;
      break;
    case 'hug': // this is all it ever wanted
      [sx, sy, lid, brow, mood, turn] = [1.1, 0.96 + 0.04 * jig, 1, -1, 'glad', 0.08 * jig];
      break;
    case 'reel':
      [lid, brow, wide, mood] = [0.25, -0.6, 0.42, m.got ? 'glad' : 'sulk'];
      break;
    case 'chew': {
      const bite = Math.floor(f.beat / 2) % 2;
      [sx, sy, lid, brow, mood] = [1 + 0.06 * (bite ? 1 : -1), 1 - 0.06 * (bite ? 1 : -1), 0.6, m.t > BURR.chews - 0.7 ? 0.9 : -0.2, m.t > BURR.chews - 0.7 ? 'oh' : 'chew']; // prettier-ignore
      lookAt = m.t > 1 ? h : { u: b.u, y: b.y - 3 };
      break;
    }
    case 'look': {
      // where has it gone? This side. That side
      const side = m.t < 0.35 ? 1 : -1;
      lookAt = { u: b.u + 4 * side, y: b.y - 1 };
      [lid, brow, mood, turn, wide] = [0.05, -1, 'oh', -0.2 * side, 0.44];
      break;
    }
    case 'tied':
      q.wound = 5;
      mood = 'gag';
      if (m.t < 1.6) [q.spin, turn, lid, brow, quick] = [1, -m.t * 11, -0.2, -1, 1];
      else [turn, lid, brow, sx] = [0.3 * Math.sin(w.t * 3) * Math.exp(-(m.t - 1.6) * 0.5), m.t < 2.4 ? 0.1 : 0.62, -0.7, 0.95]; // prettier-ignore
      lookAt = h;
      break;
    default:
      // nothing to do. It looks about, and sighs
      if (m.t < 0.7 && m.t > 0.02) [lid, brow] = [0.55, 0.3];
      if (Math.hypot(h.u - b.u, h.y - b.y) < b.reach + 5) lookAt = h;
      else lookAt = { u: b.u + 5 * Math.sin(Math.floor(slow / 1.4) * 2.3), y: b.y - 1.5 };
  }
  const du = lookAt.u - b.u,
    dv = lookAt.y + (lookAt === h ? 0.5 : 0) - b.y,
    d = Math.hypot(du, dv) || 1,
    far = Math.min(1, d);
  ease('x', (du / d) * far, 0.7);
  ease('y', (dv / d) * far, 0.7);
  q.mood = mood;
  q.tilt = tilt;
  q.lid = blinks && lid < 0.9 && mood !== 'grin' ? 1 : q.lid > 0.98 && lid < 0.9 ? lid : q.lid + (lid - q.lid) * 0.7;
  ease('brow', brow);
  ease('wide', wide, 0.6);
  ease('sx', sx, quick);
  ease('sy', sy, quick);
  ease('dx', dx, quick);
  ease('dy', dy, quick);
  if (m.phase === 'tied' && m.t < 1.6) q.turn = turn;
  else if (Math.abs(q.turn) > 3) q.turn = turn;
  else ease('turn', turn, quick);
}
/** The littlest. It looks up at him all the time; and when it has him it cannot believe it. */
function small(w: World, f: Frame, { it, line, q }, l, onBeat) {
  const h = w.hero,
    s = Math.sign(h.u - l.u) || 1;
  if (Math.abs(h.u - l.u) > 26) {
    it.g.visible = false;
    return line();
  }
  it.g.visible = true;
  if (onBeat) {
    const d = Math.hypot(h.u - l.u, h.y + 0.6 - l.y) || 1,
      hops = l.vy > 0.3 || l.vy < -0.6,
      jig = f.beat % 2 ? 1 : -1,
      threw = l.t < 0.5;
    q.x = (h.u - l.u) / d;
    q.y = Math.max(-0.2, (h.y + 0.6 - l.y) / d) + 0.1;
    q.lid = f.beat % 37 < 2 ? 1 : l.has ? (threw ? -0.25 : -0.05) : threw ? -0.1 : 0.12;
    q.brow = l.has ? -0.5 : -1;
    q.wide = l.has ? 0.52 : 0.42;
    q.mood = l.has ? 'glad' : threw || d < 3.2 ? 'oh' : 'sulk';
    q.tilt = l.has ? 0.12 * Math.sin(f.beat * 0.5) : 0.2 * s;
    // it is tipped over by its own hops, and is short and wide when it lands
    q.turn = hops ? -0.35 * s * Math.sign(l.vy) : l.has ? 0.06 * jig : 0.05 * Math.sin(w.t * 2);
    q.sy = hops ? 1.16 : l.has && Math.abs(h.vx) > 1 ? 0.86 : 1 + 0.03 * Math.sin(w.t * 5);
    q.sx = 2 - q.sy;
    it.set(q);
    it.curl.rotation.z = -0.25 * Math.sign(l.vu) * Math.min(1, Math.abs(l.vu)) + 0.08 * jig * (hops ? 1 : 0);
  }
  it.wind(0);
  it.g.rotation.z = q.turn;
  it.g.scale.set(it.r * q.sx, it.r * q.sy, it.r * q.sx);
  it.g.position.set(l.u, l.y + it.r * 0.98 * q.sy, 0.35);
  if (l.has) line(l.u + 0.2 * s, l.y + 0.3, h.u - 0.2 * s, h.y + 0.45, 0.026, 0.12, 0, 0.4, 0.4);
  else line();
}
