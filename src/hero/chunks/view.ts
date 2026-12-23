/** The pieces he has torn off himself. They are little creatures of the same clay: they fly long, land with a splat, sag, and come home hopping. */
// @ts-nocheck
import { InstancedMesh, Matrix4, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { exp, length, uv, vec4 } from 'three/tsl';
import { along, createPats } from '../../render/clay-pieces';
import { createBlobs } from './metaballs';
import { MODEL } from '../acting';
import { delta } from '../../core/geometry';
import { rulesOf } from '../../rules/tuning';
import { wrap } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';

export function createChunks(stage) {
  const P = createPats(20),
    mind = new Map(),
    ghosts = [],
    F = createBlobs(stage.scene);
  stage.scene.add(P.mesh);
  // the soft dark round each one, where it lies or sticks
  const sm = new MeshBasicNodeMaterial();
  {
    const r = length(uv().sub(0.5).mul(2));
    sm.colorNode = vec4(0.03, 0.014, 0.01, 1);
    sm.opacityNode = exp(r.mul(r).mul(-3)).sub(0.05).max(0).mul(0.85);
  }
  sm.transparent = true;
  sm.depthWrite = false;
  sm.polygonOffset = true;
  sm.polygonOffsetFactor = -2;
  sm.polygonOffsetUnits = -4;
  const dark = new InstancedMesh(new PlaneGeometry(1, 1), sm, 16),
    M4 = new Matrix4();
  dark.frustumCulled = false;
  dark.count = 0;
  stage.scene.add(dark);
  let shades = 0;
  const shade = (x, y, z, w, d, wall) => {
    if (shades < 16) {
      wall
        ? M4.set(w, 0, 0, x, 0, d, 0, y, 0, 0, 1, z, 0, 0, 0, 1)
        : M4.set(w, 0, 0, x, 0, 0, 1, y, 0, -d, 0, z, 0, 0, 0, 1);
      dark.setMatrixAt(shades++, M4);
    }
  };
  /** A half of a china shell, flying off: v how long ago it burst, s which half. */
  const bursts = [],
    shell = (m, v, s) => {
      const c = Math.cos(s * v * 7),
        n = Math.sin(s * v * 7),
        b = 0.27 * (v > 0.55 ? (0.75 - v) / 0.2 : 1);
      P.add(
        [m.bx + s * (0.1 + 1.7 * v), m.by + 1.5 * v - 6.5 * v * v, m.bz + 0.5 * v],
        [b * c, b * n, 0],
        [-b * n * 0.9, b * c * 0.9, 0],
        [0, 0, b],
        1,
        s,
        0,
        0,
        m.own,
      );
    };
  /** Drawn every frame because their places are smooth; how they look changes on the beat. */
  function update(w: World, f: Frame, newBeat, held, at, scale, bulk = null, hand = 0) {
    P.begin();
    F.begin();
    shades = 0;
    const h = w.hero,
      own = rulesOf(w).chunksMerge;
    // one that has run into another: its rules are over, but its clay is still on the way in
    if (own)
      for (const [id, m] of mind)
        if (!w.chunks.some((l) => l.id === id)) {
          mind.delete(id);
          if (m.st !== 'stuck' || m.wall) continue;
          let to = null,
            d = 0.9;
          for (const l of w.chunks)
            if (l.state === 'stuck') {
              const q = Math.hypot(l.u - m.at[0], l.y - m.at[1]);
              if (q < d) {
                d = q;
                to = l;
              }
            }
          if (to)
            ghosts.push({ t: 0, x: m.at[0] - to.u, y: m.at[1] - to.y, z: m.at[2], n: m.n, to: to.id, own: m.own, id });
        }
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i],
        l = w.chunks.find((l) => l.id === g.to);
      g.t += f.dt;
      if (!l || l.state !== 'stuck' || g.t > 0.7) {
        ghosts.splice(i, 1);
        continue;
      }
      const e = Math.min(1, g.t / 0.7),
        k = e * e * (3 - 2 * e);
      g.k = k;
      g.u = l.u + g.x * (1 - k);
      g.v = l.y + g.y * (1 - k);
      g.m = g.n * (1 - k) + 0.02;
    }
    if (own && bulk?.amount && w.chunks.length) F.him(bulk.bag.cx, bulk.bag.cy, 0, bulk.R * 0.86);
    for (const l of w.chunks) {
      if (l.state === 'given' || l.state === 'taken' || l.shell !== stage.cam.shell) continue;
      const s = w.level.shells[l.shell];
      if (s.side < 0 && !s.flat && Math.abs(wrap(l.u * s.side - stage.cam.a)) > 1.74) continue; // where the pot is cut open for us to look in, there is no ledge under it either
      let m = mind.get(l.id);
      if (!m)
        mind.set(
          l.id,
          (m = {
            st: '',
            age: 0,
            load: 0,
            px: 0,
            py: 0,
            dx: 1,
            dy: 0,
            sp: 0,
            born: 0,
            u: l.u,
            y: l.y,
            tilt: 0,
            n: l.n ?? 1,
          }),
        );
      {
        let n = l.n ?? 1;
        for (const g of ghosts) if (g.to === l.id) n -= g.n * (1 - g.k);
        n = Math.max(0.6, n);
        m.n += (n - m.n) * (1 - Math.exp(-16 * f.dt));
        m.wall = l.on === 'wall';
        let c = ghosts.some((g) => g.to === l.id) ? 1 : 0;
        if (own)
          for (const o of w.chunks)
            if (o !== l) c = Math.max(c, 1 - Math.max(0, Math.hypot(o.u - l.u, o.y - l.y) - 0.6) / 0.3);
        m.near = (m.near ?? 0) + (Math.min(1, c) - (m.near ?? 0)) * (1 - Math.exp(-7 * f.dt));
      }
      const nn = m.n;
      const wall = l.on === 'wall' && l.state === 'stuck';
      if (m.st !== l.state) {
        m.st = l.state;
        m.age = 0;
      }
      if (newBeat) {
        const dt = 1 / 12,
          dx = delta(s, l.u, m.u) * l.r,
          dy = l.y - m.y,
          v = Math.hypot(dx, dy) / dt;
        if (v > 0.5) {
          m.dx = dx;
          m.dy = dy;
        }
        m.sp = v;
        m.u = l.u;
        m.y = l.y;
        m.age += dt;
        m.load = h.on === 'chunk' + l.id ? Math.min(1, m.load + dt * 0.5) : Math.max(0, m.load - dt);
        m.on = h.on === 'chunk' + l.id;
        m.born += dt;
      }
      const p = stage.onStage(s, l.u, l.y, l.r);
      m.at = [p.x, p.y, p.z];
      const a = m.age,
        id = (l.id * 0.37) % 1,
        r = 0.225 * nn ** 0.33,
        old = 1 - Math.exp(-a / 7),
        wob = Math.exp(-a * 7) * Math.cos(a * 30);
      m.own = id;
      if (l.china) m.china = 1;
      const ch = l.china || (m.china && l.state === 'home' && a < 0.16) ? 1 : 0;
      if (m.china) {
        if (!ch && l.state === 'home') {
          m.china = 0;
          bursts.push({ t: 0, bx: p.x, by: p.y + 0.3, bz: p.z, own: id });
        } else {
          m.bx = p.x;
          m.by = p.y + 0.3;
          m.bz = p.z;
        }
      } // half-way home the shell gives, and there he is inside it, soft as ever
      if (l.state === 'fly') {
        const k = Math.min(0.62, 0.12 + m.sp * 0.04),
          [X, Y, Z] = along([m.dx, m.dy, 0.001], r, k);
        own && !ch
          ? F.add([p.x, p.y + 0.12, p.z], X, Y, Z, id, { id: l.id })
          : P.add([p.x, p.y + 0.12, p.z], X, Y, Z, ch, 0, 0, 0.35, id);
      } else if (l.state === 'home') {
        // perks up, squashes, and off: hop, hop, hop
        const ph = a * 3.6 + id,
          hop = Math.abs(Math.sin(ph * Math.PI)),
          on = a < 0.12,
          k = ch ? 0.05 * Math.sin(a * 90) : on ? -0.45 : a < 0.2 ? 0.5 : -0.3 + 0.65 * hop,
          lean = Math.sign(m.dx) * 0.6 * hop * (on ? 0 : 1),
          [X, Y, Z] = along([lean, 1, 0], r, k);
        own && !ch
          ? F.add([p.x, p.y + 0.14 + (on ? 0 : 0.3 * hop), p.z], X, Y, Z, id, { id: l.id })
          : P.add(
              [p.x + (ch ? 0.02 * Math.sin(a * 110) : 0), p.y + 0.14 + (on ? 0 : 0.3 * hop), p.z],
              X,
              Y,
              Z,
              ch,
              0,
              0,
              0.35,
              id,
            );
      } else if (ch) {
        // a glazed pebble. It rolled here, and rocks till it is still
        const c = Math.cos(0.5 * wob),
          n = Math.sin(0.5 * wob),
          b = 0.29;
        P.add(
          [p.x, p.y + 0.2, p.z + 0.02],
          [b * c, b * n, 0],
          [-b * n * 0.86, b * c * 0.8, -b * 0.3],
          [0, b * 0.32, b * 0.86],
          1,
          0,
          0.12,
          0.85,
          id,
          0,
          0.1,
        );
        shade(p.x, p.y + 0.015, p.z, 0.78, 0.7, false);
      } else if (wall) {
        // pressed on by a thumb. It bears him, and slowly thinks better of it
        const sag = Math.min(1, 0.1 + 0.45 * old + m.load * 0.8),
          sq = m.on ? 0.8 : 1,
          w0 = 0.345 * (1 + 0.3 * wob) * (2 - sq),
          hh = 0.28 * (1 + 0.2 * wob) * sq * (1 + 0.35 * m.load),
          out = 0.46 * (1 - 0.35 * wob);
        own
          ? F.add(
              [p.x, p.y + 0.02 - 0.05 * m.load, p.z - 0.1],
              [w0, 0, 0],
              [0, hh, 0.05 * m.load],
              [0, 0.06 - 0.2 * m.load, out],
              id,
              { id: l.id, dent: a < 0.07 ? 0 : 0.8 },
            )
          : P.add(
              [p.x, p.y + 0.02 - 0.05 * m.load, p.z - 0.1 * s.side ** 2],
              [w0, 0, 0],
              [0, hh, 0.05 * m.load],
              [0, 0.06 - 0.2 * m.load, out],
              0,
              0,
              1,
              a < 0.07 ? 0 : 0.95,
              id,
              sag,
              0.12,
            );
        shade(p.x - 0.03, p.y - 0.12, p.z - 0.2, w0 * 3.1, hh * 3.5, true);
      } else {
        // lying: the thumb came down slantwise, from our side
        const sq = m.on ? 0.72 : 1,
          wide = 0.325 * nn ** 0.3 * (1 + 0.35 * wob) * (m.on ? 1.12 : 1) * (1 + 0.1 * old),
          high = 0.34 * nn ** 0.42 * (1 - 0.5 * wob) * sq * (1 - 0.14 * old);
        own
          ? F.add([p.x, p.y + 0.015, p.z], [wide, 0, 0], [0, high * 0.32, -wide * 0.9], [0, high, wide * 0.16], id, {
              id: l.id,
              flat: !l.on?.startsWith('chunk'),
              dent: (a < 0.07 ? 0 : 0.75 * nn ** -0.3) * (1 - m.near),
              dentAt: [0.1 * Math.sin(id * 40), -0.62, 0.72],
            })
          : P.add(
              [p.x, p.y + 0.015, p.z],
              [wide, 0, 0],
              [0, high * 0.32, -wide * 0.9],
              [0, high, wide * 0.16],
              0,
              0,
              1,
              a < 0.07 ? 0 : 0.9 * nn ** -0.35,
              id,
              0.15 + 0.5 * old,
              -0.22,
            );
        shade(p.x, p.y + 0.02, p.z + 0.02, wide * 3.3, wide * 2.9, false);
        if (!own)
          for (const o of w.chunks)
            if (
              o.id > l.id &&
              o.state === 'stuck' &&
              o.on !== 'wall' &&
              o.shell === l.shell &&
              !o.china &&
              Math.abs(o.y - l.y) < 0.3
            ) {
              const gap = delta(s, o.u, l.u) * l.r,
                far = Math.abs(gap);
              if (far > 0.12 && far < 0.74) {
                const q = 1 - far / 0.86,
                  thin = 0.13 + 0.16 * q;
                P.add(
                  [p.x + gap / 2, (p.y + stage.onStage(s, o.u, o.y, o.r).y) / 2 + 0.012, p.z],
                  [far * 0.62, 0, 0],
                  [0, thin * 0.25, -0.24 - 0.1 * q],
                  [0, thin, 0.05],
                  0,
                  0,
                  0,
                  0.5,
                  id,
                  0.4,
                  -0.2,
                );
              }
            }
      } // two that lie close run together
    }
    for (const g of ghosts) {
      const wide = 0.325 * g.m ** 0.3,
        high = 0.34 * g.m ** 0.42;
      F.add([g.u, g.v + 0.015, g.z], [wide, 0, 0], [0, high * 0.32, -wide * 0.9], [0, high, wide * 0.16], g.own, {
        id: g.id,
        flat: g.y * (1 - g.k) < 0.04,
      });
    }
    for (const [id, m] of mind)
      if (m.china && !w.chunks.some((l) => l.id === id)) {
        m.china = 0;
        bursts.push({ t: 0, bx: m.bx, by: m.by, bz: m.bz, own: m.own });
      } // he was too quick for it: it bursts all the same
    for (const b of bursts) {
      b.t += f.dt;
      shell(b, b.t, -1);
      shell(b, b.t, 1);
    }
    while (bursts.length && bursts[0].t > 0.75) bursts.shift();
    if (held.on && held.r > 0) {
      // what he has in his hand, and the string of clay it is still hanging on by
      const M = MODEL * scale,
        W = (q) => [at.x + q[0] * M, at.y + q[1] * M, at.z + q[2] * M],
        c = W(bulk ? bulk.carried(hand, held.p) : held.p),
        [X, Y, Z] = along(held.dir, 0.15 * held.r, 0.1);
      P.add(c, X, Y, Z, 0, 0, 0, 0.3, 0.3);
      if (held.from) {
        const b = W(bulk ? bulk.body(held.from) : held.from),
          d = c.map((v, i) => v - b[i]),
          len = Math.hypot(...d),
          mid = c.map((v, i) => (v + b[i]) / 2),
          t = 0.05 + 0.03 / Math.max(0.3, len);
        const [X2, Y2, Z2] = along(d, 1, 0),
          n = (v, q) => v.map((e) => e * q);
        P.add(mid, n(X2, t), n(Y2, len * 0.62), n(Z2, t), 0, 0, 0, 0, 0.6);
        P.add(b, ...along(d, 0.12, 0.25), 0, 0, 0, 0, 0.1);
      }
    }
    F.end(newBeat);
    P.end();
    dark.count = shades;
    dark.visible = shades > 0;
    dark.instanceMatrix.needsUpdate = true;
    if (newBeat && mind.size > 24)
      for (const id of mind.keys()) if (!w.chunks.some((l) => l.id === id)) mind.delete(id);
  }
  return { update };
}
