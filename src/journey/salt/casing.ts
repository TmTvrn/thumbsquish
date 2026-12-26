/** The white that holds the one with the eye: poured over its back and its fists, smooth as everything else here, in six pieces with a hair of dark between them. A piece that has nothing to hold any more falls off, whole. */
// @ts-nocheck
import { Group, Mesh } from 'three/webgpu';
import { bumps, melt, net, skinned, step } from '../worlds/field';
import { frosted } from './crystals';
import { white } from './small';

/** Ellipsoids round its middle, on the ground: x, y, z, and half its sizes. It looks to the left. */
const LUMPS = [
    [0.95, 1.0, -0.1, 1.55, 1.35, 1.35],
    [1.25, 2.05, -0.35, 1.05, 0.95, 0.95],
    [2.1, 0.35, 0.1, 1.0, 0.55, 0.9],
    [0.25, 0.42, 0.95, 1.25, 0.72, 0.75],
    [-1.35, 0.26, 0.75, 0.85, 0.42, 0.7],
    [0.35, 2.75, -0.1, 0.7, 0.42, 0.7],
  ],
  /** what each piece is round */ HEARTS = [
    [0.1, 3.0, 0.2],
    [-1.5, 0.3, 0.7],
    [1.5, 2.3, 0.2],
    [0.1, 0.5, 1.2],
    [2.2, 0.6, 0.2],
    [0.95, 1.2, 0.7],
  ];
const lump = (x, y, z, [a, b, c, p, q, r]) => {
  const X = (x - a) / p,
    Y = (y - b) / q,
    Z = (z - c) / r,
    k = Math.hypot(X, Y, Z),
    l = Math.hypot(X / p, Y / q, Z / r);
  return l < 1e-6 ? -q : (k * (k - 1)) / l;
};
export function casing(root: Group, rest?) {
  const g = new Group(),
    all = (x, y, z) => {
      let d = 9;
      for (const l of LUMPS) d = melt(d, lump(x, y, z, l), 0.45);
      // runs that came down over it and stopped
      d -= 0.09 * step(0.2, 0.75, bumps(x * 1.6, 3, z * 1.6)) * step(2.6, 0.6, y);
      // a hem on the ground
      d = melt(d, Math.max(Math.hypot((x - 0.5) / 2.75, (z - 0.1) / 1.75) * 1.75 - 1.75 - 0.2 * bumps(Math.atan2(z, x - 0.5) * 2.4, 1, 1), Math.abs(y - 0.02) - 0.02), 0.4); // prettier-ignore
      return d - 0.03 * bumps(x * 1.3, y * 1.3, z * 1.3);
    },
    pieces = HEARTS.map((h, i) => {
      const f = (x, y, z) => {
          // nearer to this heart than to any other, by a ragged line
          const own = Math.hypot(x - h[0], y - h[1], z - h[2]);
          let cut = -9;
          HEARTS.forEach((q, k) => {
            if (k !== i) cut = Math.max(cut, (own - Math.hypot(x - q[0], y - q[1], z - q[2])) * 0.5);
          });
          return Math.max(all(x, y, z), cut + 0.022 + 0.05 * bumps(x * 3, y * 3, z * 3));
        },
        n = net(f, [-2.6, -0.08, -1.7], [3.5, 3.5, 2.3], 0.13),
        m = new Mesh(skinned(n, f, (x, y, z, a, b, c, o) => Object.assign(o, { r: 1, g: 1, b: 1, mix: 0 })), white()); // prettier-ignore
      m.castShadow = m.receiveShadow = true;
      const ice = frosted(m.geometry, i === 5 ? 10 : 22, (s) => Math.abs(all(s.p.x, s.p.y, s.p.z)) < 0.04 && s.n.y > -0.2 && s.p.z > -0.3 && s.p.x < 1.4, i + 2, 0.3); // prettier-ignore
      m.add(ice);
      g.add(m);
      return { m, h, off: -1 };
    });
  root.add(g);
  void rest;
  return {
    g,
    /** gone: how many have come off, 0..6. onDrop is told where one breaks off */
    update(beat: number, gone: number, onDrop?) {
      pieces.forEach((q, i) => {
        const isOff = i < gone;
        if (isOff && q.off < 0) {
          q.off = beat;
          onDrop?.(q.h);
        }
        if (!isOff) q.off = -1;
        const t = q.off < 0 ? 0 : beat - q.off;
        q.m.visible = t < 14;
        // it starts, hangs a moment, tips over toward us and is gone in the ground
        const s = Math.max(0, t - 2) / 12;
        q.m.position.set(t ? 0.05 : 0, -7 * s * s + 1.2 * s, 1.6 * s + (t ? 0.06 : 0));
        q.m.rotation.set(0.5 * s, 0, (i % 2 ? 0.5 : -0.5) * s);
      });
    },
  };
}
