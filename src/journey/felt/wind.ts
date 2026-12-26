/**
 * The wind of the felt country, as one sees it. Nothing of it is drawn but what it moves:
 *   long fibres that stand in its way: they tremble and lean toward whoever draws the breath, a full second before it comes; then they lie flat, wave after wave
 *   bits of fluff and single hairs that it carries along
 *   over a breath from below, tufts that dance on it: small ones high, big ones low. So does he
 * On twos, all of it.
 */
// @ts-nocheck
import { BufferAttribute, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { World } from '../../core/world';
import { rgb } from '../materials/living';
import { dice, v3 } from '../sculpt';
import { breathOf, type Gust } from './rules';
import { fleece, many, once, put, rnd, strips, tuft, WOOL } from './wool';
const { attribute, float, mix, normalViewGeometry, positionGeometry, sin, uniform, varying, vec3 } = TSL as any;

/** Where fibres can stand: the highest ground at u near y. */
function groundUnder(shell, u: number, y: number): number | null {
  let best = null;
  for (const l of shell.ledges) {
    const a = l.path[0],
      b = l.path[l.path.length - 1];
    if (l.look === 'net' || l.group || u < a[0] || u > b[0]) continue;
    let i = 1;
    while (l.path[i][0] < u) i++;
    const [q, r] = [l.path[i - 1], l.path[i]],
      top = q[1] + ((r[1] - q[1]) * (u - q[0])) / (r[0] - q[0]);
    if (top < y + 1.5 && top > y - 3 && (best === null || top > best)) best = top;
  }
  return best;
}
/** The fibres of one gust: one mesh, bent in the shader. */
function fibres(root, shell, g: Gust, seed: number) {
  const d = dice(seed),
    wide = g.u1 - g.u0,
    list = [],
    feet = [],
    n = Math.min(110, Math.round(wide * 8));
  for (let i = 0; i < n; i++) {
    const u = g.u0 + wide * ((i + d()) / n),
      y = groundUnder(shell, u, g.y0);
    if (y === null) continue;
    // in bunches; most of them behind him, a few short ones before him
    const front = i % 7 === 0,
      z = front ? 0.95 + 0.3 * d() : -0.75 - 1.2 * d() ** 2,
      many = front ? 3 : 7;
    for (let k = 0; k < many; k++) {
      const x = u + (d() - 0.5) * 0.7,
        zz = z + (d() - 0.5) * 0.5,
        h = (front ? 0.16 : 0.42) * (0.45 + 1.05 * d()),
        out = (d() - 0.5) * 1.1,
        p = [0, 0.36, 0.7, 1].map((t) => v3(x + out * h * t * t, y - 0.06 + h * t, zz));
      list.push({ p, n: p.map((_, j) => v3(out * 0.8, 0.45 + 0.2 * j, 0.75).normalize()), w: (t) => 0.012 * (1.1 - 0.75 * t), dark: 0.72 }); // prettier-ignore
      for (let j = 0; j < 7; j++) feet.push(x, y - 0.06, h, d());
    }
  }
  if (!list.length) return null;
  const geo = strips(list),
    lean = uniform(0),
    shiver = uniform(0),
    now = uniform(0),
    foot = attribute('foot', 'vec4'),
    m = new MeshStandardNodeMaterial({ metalness: 0, roughness: 1 }),
    s = varying(attribute('skin', 'vec4'));
  geo.setAttribute('foot', new BufferAttribute(new Float32Array(feet), 4));
  const p = positionGeometry,
    up = p.y.sub(foot.y),
    t = up.div(foot.z).clamp(0, 1),
    // a wave runs through them the way it blows
    wave = sin(
      foot.x
        .mul(1.3)
        .sub(now.mul(Math.sign(g.x) * 7))
        .add(foot.w.mul(1.5)),
    ),
    a = lean
      .mul(wave.mul(0.22).add(0.92))
      .add(shiver.mul(sin(now.mul(19).add(foot.w.mul(40)).add(foot.x.mul(2)))))
      .add(sin(now.mul(1.1).add(foot.x.mul(0.8))).mul(0.07))
      .mul(t);
  // bent like a bow: the further up, the more
  m.positionNode = vec3(p.x.add(up.mul(sin(a))), foot.y.add(up.mul(a.mul(0.9).cos())), p.z);
  m.normalNode = normalViewGeometry;
  m.side = 2;
  const c = s.rgb.mul(mix(rgb('#b88668'), rgb('#f0d3a6'), s.w.mul(0.8).add(foot.w.mul(0.3)).clamp(0, 1)));
  m.colorNode = varying(c);
  m.emissiveNode = varying(c.mul(s.w).mul(float(0.16)));
  const mesh = put(root, geo, m);
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 1;
  return { mesh, lean, shiver, now, was: 0 };
}
/** A few hairs that fly together, bent by it: along +x, about 1 long. */
const wisp = () =>
  once('wisp', () => {
    const d = dice(21);
    return strips(
      Array.from({ length: 5 }, (_, i) => {
        const y = (d() - 0.5) * 0.16,
          b = 0.16 * (d() - 0.3),
          l = 0.6 + 0.5 * d();
        return {
          p: [0, 0.3, 0.65, 1].map((t) => v3(-0.5 + l * t + 0.08 * i, y + b * Math.sin(t * 4 + i), 0.05 * (i % 2))),
          n: [0, 1, 2, 3].map(() => new Vector3(0, 0.5, 0.85).normalize()),
          w: (t) => 0.03 * Math.sin(0.4 + 2.4 * t),
          dark: 0.95,
        };
      }),
    );
  });

export function wind(root, shell, gusts: Gust[]) {
  const wisps = many(root, wisp(), fleece('#fff4e2', 0.5), 90, { shade: false }),
    fluffs = many(root, tuft('small'), fleece(WOOL), 60, { shade: false }),
    dance = gusts.some((g) => g.y > 0) ? many(root, tuft('mid'), fleece(WOOL), 12) : null,
    beds = gusts.map((g, i) => fibres(root, shell, g, i * 7 + 3)),
    /** On twos: the picture of a moment holds for two frames. */ held = { beat: -1 };
  return (w: World, beat: number) => {
    if (held.beat === beat) return;
    held.beat = beat;
    const h = w.hero;
    wisps.begin();
    fluffs.begin();
    dance?.begin();
    gusts.forEach((g, gi) => {
      const bed = beds[gi],
        here = (!g.flag || w.flags[g.flag]) && h.u > g.u0 - 18 && h.u < g.u1 + 18,
        now = breathOf(g, w.t);
      if (bed) {
        bed.mesh.visible = h.u > g.u0 - 18 && h.u < g.u1 + 18;
        const blows = here ? now.power : 0,
          warn = here ? now.warn : 0,
          // first it draws them toward itself, then it lays them down
          to = Math.sign(g.x) * (1.25 * blows - 0.75 * warn * warn);
        bed.was += (to - bed.was) * (blows ? 0.65 : 0.4);
        bed.lean.value = bed.was;
        bed.shiver.value = 0.05 * blows + 0.13 * warn + (g.y > 0 ? 0.22 * blows : 0);
        bed.now.value = w.t;
      }
      if (!here) return;
      const wide = g.u1 - g.u0,
        high = g.y1 - g.y0,
        turn = Math.atan2(g.y, g.x),
        run = Math.hypot(g.x, g.y),
        k = Math.min(1, now.power + 0.3 * now.warn),
        n = Math.min(34, wide * high * 0.32);
      if (k > 0.04)
        for (let i = 0; i < n; i++) {
          // each has its own lane, and its own speed in it
          const quick = 0.7 + 0.6 * rnd(i + 5),
            // before it blows they are drawn back a little
            along = (((rnd(i + gi) + (now.power > 0 ? w.t * run * 0.15 * quick : -0.04 * now.warn)) % 1) + 1) % 1,
            sway = 0.22 * Math.sin(along * 9 + i),
            x = g.u0 + (g.x > 0 ? along : g.x < 0 ? 1 - along : rnd(i * 3) + (sway * 0.6) / wide) * wide,
            y = g.y0 + (g.y > 0 ? along * high : rnd(i * 3) * high + sway),
            edge = Math.min(1, along * 7, (1 - along) * 7) * k,
            z = i % 3 ? -0.7 - 1.3 * rnd(i * 9) : 0.6 + 0.5 * rnd(i * 9),
            bend = 0.35 * Math.cos(along * 9 + i);
          if (edge < 0.05) continue;
          if (i % 3 === 2) {
            const s = (0.08 + 0.09 * rnd(i + 2)) * edge;
            fluffs.add(x, y, z, s * (1 + 0.7 * now.power), s, s, turn + bend + beat * 0.12 * (i % 2 ? 1 : -1) * (1 - now.power)); // prettier-ignore
          } else {
            const s = (0.35 + 0.5 * rnd(i)) * edge;
            wisps.add(x, y, z, s * (0.7 + 0.9 * now.power), s, s, turn + bend);
          }
        }
      if (g.y > 0 && dance)
        for (let i = 0; i < 4; i++) {
          const r = [0.13, 0.18, 0.32, 0.5][i],
            top = [0.95, 0.8, 0.42, 0.13][i] * high,
            on = Math.min(1, now.power * 1.2) * top,
            y = g.y0 + 0.3 + r * 0.8 + on + (now.power > 0 ? 0.2 * Math.sin(w.t * (5 - i) + i) : now.warn * 0.06 * (beat % 2)), // prettier-ignore
            // lying it is flat, flying it is round
            f = Math.min(1, on);
          dance.add(g.u0 + wide * (0.15 + 0.23 * i), y, -1.3, r * (1.25 - 0.1 * f), r * (0.75 + 0.3 * f), r, now.power > 0 ? w.t * (2.4 - 0.4 * i) + i : i); // prettier-ignore
        }
    });
    wisps.end();
    fluffs.end();
    dance?.end();
  };
}
