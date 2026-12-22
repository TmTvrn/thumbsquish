/** src/hero/lumps.ts: the pieces he has torn off himself. They are little creatures of the same clay: they fly long, land with a splat, sag, and come home hopping. */
// @ts-nocheck
import { LIME, along, createPieces } from './pieces';
import { MODEL } from './actor';
import { delta } from '../geom';
import { wrap, type Frame, type World } from '../types';

export function createLumps(stage) {
  const P = createPieces(16, { round: 5, rough: 0.7, bump: 0.6, spots: true }), mind = new Map(); stage.scene.add(P.mesh);
  /** Drawn every frame because their places are smooth; how they look changes on the beat. */
  function update(w: World, f: Frame, newBeat, held, at, scale) {
    P.begin(); const h = w.hero;
    for (const l of w.lumps) {
      if (l.state === 'given' || l.state === 'taken' || l.shell !== stage.cam.shell) continue; const s = w.level.shells[l.shell]; if (s.side < 0 && !s.flat && Math.abs(wrap(l.u * s.side - stage.cam.a)) > 1.74) continue; // where the pot is cut open for us to look in, there is no ledge under it either
      let m = mind.get(l.id); if (!m) mind.set(l.id, (m = { st: '', age: 0, load: 0, px: 0, py: 0, dx: 1, dy: 0, sp: 0, born: 0, u: l.u, y: l.y, tilt: 0 })); const wall = l.on === 'wall' && l.state === 'stuck';
      if (m.st !== l.state) { m.st = l.state; m.age = 0; }
      if (newBeat) { const dt = 1 / 12, dx = delta(s, l.u, m.u) * l.r, dy = l.y - m.y, v = Math.hypot(dx, dy) / dt; if (v > 0.5) { m.dx = dx; m.dy = dy; } m.sp = v; m.u = l.u; m.y = l.y; m.age += dt; m.load = h.on === 'lump' + l.id ? Math.min(1, m.load + dt * 0.5) : Math.max(0, m.load - dt); m.on = h.on === 'lump' + l.id; m.born += dt; }
      const p = stage.onStage(s, l.u, l.y, l.r), a = m.age, id = (l.id * 0.37) % 1, r = 0.21, wob = Math.exp(-a * 7) * Math.cos(a * 30);
      if (l.state === 'fly') { const k = Math.min(0.62, 0.12 + m.sp * 0.04), [X, Y, Z] = along([m.dx, m.dy, 0.001], r, k); P.add([p.x, p.y + 0.12, p.z], X, Y, Z, LIME, 0, 0, 0, id); }
      else if (l.state === 'home') { // perks up, squashes, and off: hop, hop, hop
        const ph = a * 3.6 + id, hop = Math.abs(Math.sin(ph * Math.PI)), on = a < 0.12, k = on ? -0.45 : a < 0.2 ? 0.5 : -0.3 + 0.65 * hop, lean = Math.sign(m.dx) * 0.6 * hop * (on ? 0 : 1), [X, Y, Z] = along([lean, 1, 0], r, k); P.add([p.x, p.y + 0.14 + (on ? 0 : 0.3 * hop), p.z], X, Y, Z, LIME, 0, 0.1, 0, id); }
      else if (wall) { // pressed on by a thumb. It bears him, and slowly thinks better of it
        const sag = Math.min(1, 0.12 + a * 0.03 + m.load * 0.9), sq = m.on ? 0.8 : 1, w0 = 0.4 * (1 + 0.3 * wob) * (2 - sq), hh = 0.3 * (1 + 0.2 * wob) * sq * (1 + 0.35 * m.load), out = 0.44 * (1 - 0.35 * wob); P.add([p.x, p.y + 0.02 - 0.05 * m.load, p.z - 0.1 * s.side ** 2], [w0, 0, 0], [0, hh, 0.05 * m.load], [0, -0.14 * m.load, out], LIME, 0, 1, a < 0.07 ? 0 : 0.75, id, sag * 0.6); }
      else { const sq = m.on ? 0.72 : 1, wide = 0.4 * (1 + 0.35 * wob) * (m.on ? 1.12 : 1), high = 0.27 * (1 - 0.5 * wob) * sq; P.add([p.x, p.y + 0.02, p.z], [wide, 0, 0], [0, 0, -wide * 0.95], [0, high, 0], LIME, 0, 1, a < 0.07 ? 0 : 0.5, id); }
    }
    if (held.on && held.r > 0) { // what he has in his hand, and the string of clay it is still hanging on by
      const M = MODEL * scale, W = (q) => [at.x + q[0] * M, at.y + q[1] * M, at.z + q[2] * M], c = W(held.p), [X, Y, Z] = along(held.dir, 0.15 * held.r, 0.1); P.add(c, X, Y, Z, LIME, 0, 0, 0, 0.3);
      if (held.from) { const b = W(held.from), d = c.map((v, i) => v - b[i]), len = Math.hypot(...d), mid = c.map((v, i) => (v + b[i]) / 2), t = 0.05 + 0.03 / Math.max(0.3, len); const [X2, Y2, Z2] = along(d, 1, 0), n = (v, q) => v.map((e) => e * q); P.add(mid, n(X2, t), n(Y2, len * 0.62), n(Z2, t), LIME, 0, 0, 0, 0.6); P.add(b, ...along(d, 0.12, 0.25), LIME, 0, 0, 0, 0.1); }
    }
    P.end(); if (newBeat && mind.size > 24) for (const id of mind.keys()) if (!w.lumps.some((l) => l.id === id)) mind.delete(id);
  }
  return { update };
}
