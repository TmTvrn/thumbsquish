/** In grey: how the big one shows what is the matter with it. Asleep, dizzy, wound up a turn more each time, and at last a soft round ball that is glad. And the loop it is pulled up by, and the hollow it sat in. */
// @ts-nocheck
import { Group, Mesh, MeshStandardNodeMaterial, SphereGeometry, TorusGeometry } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { burrGrey, rod } from '../../felt/burr-grey';
import { BURR, burrOf } from '../../felt/burrs';
import { homeOf } from '../../level/cup';
import { AWAY, BIG, C, isAwake, isBound, isReeling, isWon, LOOP, pulledOf, REELS, roundOf, ROUNDS } from './boss';
import { GUARD } from './level';

export function big(K, root: Group, w: World) {
  // the hollow, and its soft rim
  const cup = new Group(),
    rim = new MeshStandardNodeMaterial({ color: '#f3e6d2', roughness: 1, emissive: '#ffb86a', emissiveIntensity: 0 });
  const ring = new Mesh(new TorusGeometry(0.95, 0.2, 14, 40), rim);
  ring.rotation.x = Math.PI / 2;
  cup.add(ring);
  cup.position.set(C.u, 0.04, 0);
  root.add(cup);
  // wool all round where it lives
  const soft = new MeshStandardNodeMaterial({ color: '#d9b9a6', roughness: 1 });
  for (let i = 0; i < 34; i++) {
    const m = new Mesh(new SphereGeometry(1, 14, 10), soft),
      a = (i / 33) * Math.PI;
    m.position.set(C.u - Math.cos(a) * (14 + (i % 3)), Math.sin(a) * (10.5 + (i % 2)) - 0.5, -4.5 - (i % 4));
    m.scale.setScalar(1.7 + 0.5 * (i % 3));
    root.add(m);
  }
  const ropes = [rod(root), rod(root), rod(root)],
    knot = new Group();
  K.boulder(0.3, LOOP.u, 11.5, -0.3, [0.5, 0.5, 0.5], 3, 0.06);
  root.add(knot);
  // loose wool that its thread drags round it: the way he is going, or could
  const dust = Array.from({ length: 7 }, (_, i) => {
    const t = new Mesh(new SphereGeometry(0.2 + 0.05 * (i % 3), 12, 9), rim.clone());
    t.visible = false;
    root.add(t);
    return t;
  });
  let turned = 0;
  const swirl = (w: World, f: Frame) => {
    const m = burrOf(w, BIG),
      is = m.phase === 'snag';
    // under it from whichever side he has it by
    turned += f.dt * 1.5;
    const way = Math.abs(m.turn) > 0.3 ? Math.sign(m.turn) : w.hero.u < BIG.u ? 1 : -1,
      from = Math.atan2(w.hero.y + 0.5 - BIG.y, w.hero.u - BIG.u);
    dust.forEach((t, i) => {
      const k = (i / dust.length + turned * 0.25) % 1,
        a = from + way * (0.35 + 2.6 * k);
      t.visible = is;
      t.position.set(BIG.u + Math.cos(a) * 3.1, BIG.y + Math.sin(a) * (Math.sin(a) < 0 ? 2.6 : 3), -0.3);
      t.scale.setScalar(Math.sin(k * Math.PI) + 0.02);
    });
  };
  const draw = burrGrey(K, root, w, 'nest', [GUARD, BIG], {
    little: true,
    more(b, { m, it, hook, line }, w: World, f: Frame) {
      if (b !== BIG) return;
      const round = roundOf(w),
        reels = isReeling(w),
        left = (w.flags.ne_reels ?? 0) / REELS,
        jig = f.beat % 2 ? 1 : -1;
      // every turn stays on it
      const turns = (round / ROUNDS) * 5 + (m.phase === 'snag' ? Math.abs(m.turn) / BURR.lap : 0) * 1.6;
      it.bands.forEach((t, i) => (t.visible = i + 0.4 < turns || isBound(w)));
      if (reels) {
        it.ball.rotation.z = -40 * left * left;
        it.lid.rotation.x = -0.6;
        // its eye goes round and round
        it.pupil.position.set(Math.cos(w.t * 13) * b.r * 0.2, Math.sin(w.t * 13) * b.r * 0.2, b.r * 0.32);
        it.g.position.x = b.u + 0.12 * jig * left;
      } else if (isBound(w)) {
        const up = pulledOf(w);
        it.lid.rotation.x = isWon(w) ? 1.15 : 0.1 + 0.9 * up;
        it.ball.rotation.z = 0.06 * Math.sin(w.t * 1.1);
        // all the wool it has ever got hold of, on it
        if (isWon(w)) for (const t of it.wig) t.visible = true;
        const breath = isWon(w) ? 0.05 * Math.sin(w.t * 1.5) : 0;
        it.g.scale.set(1 + breath, 1 - breath, 1 + breath);
      } else if (!isAwake(w)) {
        const t = w.flags.ne_awake ?? 0;
        it.lid.rotation.x = t ? (t < 0.5 ? 0.5 : -0.4) : 1.15;
        const breath = t ? 0 : 0.04 * Math.sin(w.t * 1.3);
        it.g.scale.set(1 - breath, 1 + breath, 1);
      } else if (w.flags.ne_wind && m.phase !== 'aim') it.g.scale.x *= 1 + 0.03 * Math.sin(w.t * 6);
      const tied = m.phase === 'tied';
      hook.visible = !tied;
      if (tied) line(0, 0, 0, 0);
    },
  });
  return (w: World, f: Frame) => {
    draw(w, f);
    swirl(w, f);
    cup.visible = isWon(w);
    rim.emissiveIntensity = isWon(w) ? 0.25 + 0.9 * homeOf(w) + 0.1 * Math.sin(w.t * 3) : 0;
    const dy = w.groups.ne_loop?.dy ?? AWAY,
      y = LOOP.y + dy;
    if (dy === AWAY) for (const r of ropes) r(0, 0, 0, 0);
    else {
      ropes[0](LOOP.u - LOOP.w / 2, y, LOOP.u, 11.3, 0.09);
      ropes[1](LOOP.u + LOOP.w / 2, y, LOOP.u, 11.3, 0.09);
      ropes[2](LOOP.u, 11.7, BIG.u, BIG.y + BIG.r, 0.09, -0.6);
    }
  };
}
