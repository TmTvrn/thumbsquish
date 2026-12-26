/** The first morning there is: the sun, the cup of shell it shines into, and whoever he has met, come to sit round it. */
// @ts-nocheck
import { AdditiveBlending, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SphereGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { buildCrust, createCrustState } from '../../friends/crust';
import { buildHelper, createHelperState } from '../../friends/helper';
import { homeOf } from '../../level/cup';
import { rgb } from '../../materials/living';
import { softNoise } from '../../materials/noise';
import { pearl } from '../../salt/clays';
import { bumps, melt, net, skinned, step } from '../../worlds/field';
import { colours, lay, over } from '../../worlds/shapes';
import { CUP, HOME } from './land';
const { clamp, dot, exp, float, mix, normalView, normalize, positionView, positionWorld, smoothstep, uniform, uv, vec3 } = TSL as any; // prettier-ignore

/** A soft round thing a long way off, brightest in its middle, with bands of haze before its foot, and all its light round it. */
export function sun(root: Group) {
  const g = new Group(),
    up = uniform(0),
    m = new MeshBasicNodeMaterial({ fog: false }),
    f = clamp(dot(normalView, normalize(positionView.negate())), 0, 1),
    haze = softNoise(vec3(positionWorld.x.mul(0.05), positionWorld.y.mul(0.5), 2))
      .mul(0.5)
      .add(0.5);
  m.colorNode = mix(rgb('#ff9a5a'), rgb('#ffe6ae'), smoothstep(0, 0.55, f)).mul(mix(float(1), float(2.3), up)).mul(haze.mul(0.12).add(0.9)); // prettier-ignore
  const a = new MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false, blending: AdditiveBlending }),
    r = uv().sub(0.5).length().mul(2);
  a.colorNode = mix(rgb('#ff8a5a'), rgb('#ffcf96'), exp(r.mul(-4)));
  a.opacityNode = exp(r.mul(-4.2)).sub(0.015).max(0).mul(0.75).mul(up);
  const ball = new Mesh(new SphereGeometry(8, 48, 32), m),
    glow = new Mesh(new PlaneGeometry(110, 110), a);
  glow.renderOrder = 52;
  glow.position.z = 3;
  g.add(ball, glow);
  root.add(g);
  g.visible = false;
  return (u: number, k: number, home: number) => {
    g.visible = k > 0;
    up.value = Math.min(1, k * 1.2);
    g.position.set(u + 13, -14 + 21 * k + 2 * home, -75);
  };
}
const [WHITE, CREAM, ROSE, SEA, RED] = colours('#f8efe6', '#f0dcc8', '#eaa391', '#a5cfc7', '#8d4436');
/** The last cup: a bowl of mother-of-pearl grown into the ground, its lip low on our side so that he is seen in it. */
export function cup(root: Group) {
  const R = 1.24,
    y0 = CUP.y,
    f = (x, y, z) => {
      const X = x - CUP.u,
        a = Math.atan2(z, X),
        r = Math.hypot(X, z * 1.12),
        // the lip: high at the sides and behind, a thumb's breadth in front, in soft lobes
        lip = y0 + 0.36 - 0.27 * step(0.05, 0.75, z) + 0.12 * step(0, -0.8, z) + 0.05 * Math.cos(a * 7 + 1),
        ring = Math.hypot(r - R - 0.05 * Math.cos(a * 7 + 1), (y - lip) * 0.9) - 0.13,
        wall = Math.max(Math.abs(r - R + 0.1 * (lip - y)) - 0.09, y - lip, y0 - 0.4 - y),
        floor = Math.max(r - R, Math.abs(y - y0 + 0.07 - 0.05 * r * r) - 0.05),
        foot = Math.max(Math.hypot((r - R - 0.14) / 0.42, (y - y0 + 0.12) / 0.3) - 1, -9) * 0.28;
      return melt(melt(melt(ring, wall, 0.14), floor, 0.16), foot, 0.16) - 0.015 * bumps(x * 3, y * 3, z * 3);
    },
    g = skinned(
      net(f, [CUP.u - 2, HOME - 0.35, -1.75], [CUP.u + 2, HOME + 0.8, 1.75], 0.072),
      f,
      (x, y, z, nx, ny, nz, o) => {
        const r = Math.hypot(x - CUP.u, z * 1.12),
          a = Math.atan2(z, x - CUP.u);
        lay(o, CREAM, ROSE, step(-0.2, 0.9, Math.sin(a * 7 + y * 6 + bumps(x * 2, y * 2, z * 2))) * 0.7);
        over(o, SEA, 0.5 * step(0.3, 1, Math.sin(y * 17 + a * 2)));
        const out = step(R + 0.05, R + 0.22, r);
        over(o, RED, 0.75 * out * step(0.25, -0.05, y - y0));
        o.mix = Math.max(0, out * step(0.3, 0.8, ny));
        over(o, WHITE, o.mix);
      },
    ),
    clay = pearl({ thin: 0.12, much: 0.9 }),
    m = new Mesh(g, clay);
  m.castShadow = m.receiveShadow = true;
  root.add(m);
}
/** The rock lady and the coral one have come all this way. They sit left and right of it, and at first they only wait. */
export function company(root: Group) {
  const her = Object.assign(createCrustState('polish', CUP.u + 3.4, HOME, -1), { phase: 'glad', vein: 1, gift: 1, lid: 0.26 }), // prettier-ignore
    it = createHelperState('polish', CUP.u + 5.3, HOME, 'call'),
    all = [
      { b: buildCrust(her, { held: true, yaw: -0.35 }), u: CUP.u + 3.4, z: -1.7, off: 0 },
      { b: buildHelper(it, { held: true, steps: false }), u: CUP.u + 5.5, z: -1.1, off: 5 },
    ].map((q) => {
      const g = new Group();
      g.position.set(q.u, HOME, q.z);
      g.add(q.b.root);
      root.add(g);
      g.visible = false;
      // the little pieces of a face throw no shadow of their own
      q.b.root.traverse((m) => {
        if (!m.geometry) return;
        m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere();
        if (m.geometry.boundingSphere.radius * m.scale.x < 0.42) m.castShadow = false;
      });
      return { ...q, g };
    });
  return (w, f, isHere: boolean) => {
    for (const { b, g, off } of all) {
      g.visible = isHere;
      if (!isHere) continue;
      b.update(w, f);
      const home = homeOf(w),
        n = (f.beat + off) % (home ? 10 : 34),
        k = [0.9, 0.84, 1.12, 1.06, 0.97][n] ?? 1;
      // glad, but they do not make a noise about it
      const s = home ? k : 1 + (k - 1) * 0.35;
      g.scale.set(2 - s, s, 2 - s);
    }
  };
}
