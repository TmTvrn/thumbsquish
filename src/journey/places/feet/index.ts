/** Under the big ones' feet, after L9b: a red plain thick with dust, and feet like nobody's that come down out of the sky. A long amber bladder that one of them presses, and a shelf above.
 * What may be stood on is in level.ts, a foot in foot.ts, the land in land.ts, the dust in dust.ts. */
// @ts-nocheck
import { DoubleSide, Group, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { float, length, mix as blend, positionLocal, pow, smoothstep, uniform, uv } from 'three/tsl';
import type { Frame } from '../../../core/frame';
import { clamp, mix } from '../../../core/math';
import type { World } from '../../../core/world';
import { STAMPED } from '../../../rules/clay/hand';
import { bigOne } from '../../life';
import { stand } from '../../materials/contact';
import { facing, rgb } from '../../materials/living';
import { matter } from '../../materials/matter';
import { boulder, join, strand } from '../../sculpt';
import { tone } from '../canyon/shapes';
import { sky } from '../canyon/sky';
import type { Look, Place } from '../place';
import { pebble } from '../rope/clay';
import { dust } from './dust';
import { hide, leg, nail, toes } from './foot';
import { far, ground, hump, life, mountain, near, plain, rocks, SHADE, stones } from './land';
import * as level from './level';

/** Low red sun from behind his left shoulder, and dust that takes everything away soon. */
const look: Look = {
  key: { dir: [-0.86, 0.36, 0.5], color: '#ffb27a', power: 3.9 },
  rim: { dir: [-0.5, 0.35, -0.8], color: '#ff8a4c', power: 1.6 },
  sky: { up: '#a08490', down: '#8c4c3c', power: 1.15, hero: 1.3 },
  env: {
    up: '#7c6468',
    mid: '#c98058',
    down: '#6b2f1c',
    power: 0.45,
    cards: [
      { dir: [-0.86, 0.36, 0.5], size: [0.5, 0.5], color: '#ffb070', power: 14 },
      { dir: [0.8, 0.4, 0.3], size: [0.8, 1.2], color: '#a88088', power: 1 },
    ],
  },
  fog: { color: '#b57a5c', near: 20, far: 62 },
  back: '#b57a5c',
  focus: { near: [10.5, 14.5], far: [22, 50], size: 0.011 },
  bloom: { power: 0.3, from: 1.1 },
  exposure: 1,
  vignette: 0.5,
};
/** L9b's sky, on the canyon sky's grid */
const DUSK = {
  grid: [
    'ca775a b0715c 9c6f64 926f6a 886b6a 7f6769 796567',
    'd77d58 bd755c a56f61 976f64 8d6d67 866967 7f6767',
    'e98453 ca7958 b0735c 9f6f5f 946d67 8b6b64 866962',
    'f48a50 d78058 bc755a a9715c 9c6d61 936b62 8c6961',
    'f68e53 dc8457 c37858 b27358 a56f5c 9a6b5c 936b5c',
    'e48857 d38057 c17857 b47354 a96f57 a06b58 9a6958',
    'ca7853 c17553 b87151 b26d50 ab6b4f a5674f a0654f',
    'b96e4f b96e4f b96e4f b56a4e b0674a ab6349 a76147',
  ],
  lit: '#e09a72',
  shade: '#a87a72',
  warm: '#ffb070',
  sun: [0.07, 0.34, 0.036],
  sunColor: '#ffd071',
};
/** The shadow under one foot, on the ground: wide and soft while it is high, darker and tighter just before and while it falls. */
function blob(root) {
  const dark = uniform(0),
    edge = uniform(0),
    m = new MeshBasicNodeMaterial({ color: '#100302', transparent: true, depthWrite: false, side: DoubleSide });
  const d = length(uv().sub(0.5).mul(2));
  // smoothstep requires edge0 < edge1 in WGSL/GLSL; invert via (1 - smoothstep(edge, 1, d))
  const core = float(1).sub(smoothstep(edge, float(1), d));
  const rim = float(1).sub(smoothstep(float(0.55), float(1), d)).mul(0.55);
  m.opacityNode = core.add(rim).clamp(0, 1).mul(dark);
  // Covers the full ground crust (y = 0.19, z = -1.2..1.62) and wraps gently over the bright front lip
  const g = new PlaneGeometry(2, 2, 1, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      v = pos.getY(i); // +1 back, 0 front-top edge, -1 front-lip drop
    if (v > 0.5) pos.setXYZ(i, x, 0.19, -1.2);
    else if (v > -0.5) pos.setXYZ(i, x, 0.19, 1.62);
    else pos.setXYZ(i, x, -0.12, 1.66);
  }
  const q = new Mesh(g, m);
  q.position.set(0, 0, 0);
  q.renderOrder = 3;
  q.frustumCulled = false;
  root.add(q);
  return { q, dark, edge };
}
/** Whatever throws him up is amber, with a little light held in it. */
function amber() {
  const m = new MeshPhysicalNodeMaterial(),
    edge = pow(float(1).sub(facing()), 2.2);
  m.colorNode = blend(rgb('#7a3806'), rgb('#c26d10'), smoothstep(-0.1, 0.32, positionLocal.y));
  m.roughness = 0.16;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.08;
  m.emissiveNode = rgb('#ff9a2e').mul(0.14).add(rgb('#ffc890').mul(edge).mul(0.4));
  return m;
}

export const feet: Place = {
  ...level.level,
  look,
  painting: {
    file: 'L9b',
    pos: [6.1, 2.6, 20.6],
    to: [6.1, 3.5, 0],
    fov: 29,
    act: 'run',
    at: [5.4, 0],
    pose(w) {
      w.t = 3.75;
    },
  },
  camera: { back: 18.5, up: 2.8, high: -0.9, fov: 28, stop: [-9.4, 48.6, 2.6, 8.8] },
  async build({ root, rest, stage }) {
    const put = (g, m, to = root, cast = true, whole = false) => {
        const q = new Mesh(g, m);
        q.castShadow = cast;
        q.receiveShadow = true;
        q.frustumCulled = !whole;
        to.add(q);
        return q;
      },
      C = near(),
      P = pebble(),
      land = ground(SHADE);
    for (const g of land) put(g, C, root, false);
    await rest();
    const ends = rocks();
    put(join(ends), C);
    put(hump(), C, root, false);
    const night = new MeshBasicNodeMaterial({ color: '#0a0605' });
    for (const [x, y, z, a, b] of [
      [-7.5, 1, -2.75, 2.7, 3],
      [level.out.u + 0.25, level.TOP + 1.6, -3.4, 2.6, 4.2],
    ])
      put(new PlaneGeometry(a, b), night, root, false).position.set(x, y, z);
    await rest();
    // ---- the feet: two shapes of leg, turned about so that no two neighbours are alike
    const HEEL = -1.5,
      H = hide(),
      N = nail(),
      legs = [leg(1), leg(4)],
      three = [toes(2), toes(5)];
    await rest();
    const F = level.FEET.map((q, i) => {
      const g = new Group(),
        rock = new Group(),
        body = new Group(),
        s = q.half / 1.5,
        side = i % 2 ? -1 : 1;
      root.add(g);
      g.add(rock);
      rock.add(body);
      rock.position.z = HEEL; // it tips back on this, and his flat edge shows under its toes
      body.position.z = -HEEL;
      g.position.x = q.u;
      const it = new Group();
      it.scale.set(side * s, 1, 0.94);
      it.position.z = -0.1;
      body.add(it);
      put(legs[i % 2], H, it);
      const toe = put(three[(i >> 1) % 2], N, it);
      return { g, rock, body, toe };
    });
    // the rest of the herd, going the same way, pale with distance
    const calm = [leg(7, { cols: 26, tall: 12 }), leg(9, { cols: 26, tall: 12 })],
      few = toes(8, 10);
    put(
      join(
        [
          [-9.5, -9, 1.5],
          [-2.5, -13.5, 1.8],
          [12.5, -10, 1.6],
          [21, -15, 2],
          [31, -11, 1.7],
          [46, -14, 1.9],
          [3.5, -24, 1.9],
          [-15, -22, 2.1],
          [37, -25, 2.1],
        ].flatMap(([x, z, s], i) =>
          [calm[i % 2], few].map((g) =>
            g
              .clone()
              .scale(s, s, s)
              .rotateY(0.35 * Math.sin(i * 2.4))
              .translate(x, -0.15, z),
          ),
        ),
      ),
      matter({ layer: 'brick', tint: '#98747a', size: 3, bump: 2, rough: 0.85, cavity: 0.8, vertexColors: true }),
      root,
      false,
    ).receiveShadow = false;
    await rest();
    const D = far();
    put(join([plain(), mountain()]), D, root, false);
    put(stones(), P, root, false);
    await rest();
    // ---- the bladder: its thin end lies in the print, under the foot; the fat end is where one stands
    const Q = level.FEET[level.PRESSES],
      B = level.BULB,
      A = amber();
    put(
      strand(
        [
          [Q.u - 0.5, -0.02, 0.35],
          [Q.u + 0.9, 0.06, 0.55],
          [B.u - 1.1, 0.04, 0.2],
          [B.u - 0.4, 0.08, 0.05],
        ],
        (t) => 0.12 + 0.05 * t + 0.025 * Math.sin(t * 40),
        { sides: 12, step: 0.05, bark: 0.05, seed: 3 },
      ),
      A,
    );
    const bulb = new Group(),
      pod = new Group();
    root.add(bulb, pod);
    put(boulder([B.w / 2 + 0.08, 0.31, 0.75], { seed: 4, rough: 0.04, scale: 0.9, detail: 26 }), A, bulb).position.y =
      0.04;
    bulb.position.x = B.u;
    // a dry seed of something lies on it: it goes up at every stamp, and shows what the fat end does
    put(
      join(
        [
          boulder([0.52, 0.44, 0.48], { seed: 7, rough: 0.12, scale: 1.2, detail: 18 }),
          ...[-0.7, 0.1, 0.9].map((q) =>
            boulder(0.14, { seed: 3, rough: 0.1, detail: 8 }).translate(0.5 * Math.sin(q), 0.43 * Math.cos(q), 0),
          ),
        ].map((g) => tone(g, (x, y) => [1.0 * (0.8 + 0.4 * y), 0.62 * (0.8 + 0.4 * y), 0.5 * (0.8 + 0.4 * y)])),
      ),
      P,
      pod,
    );
    await rest();
    const shade = level.FEET.map(() => blob(root)),
      puff = dust(root, P);
    /** what was stamped off him: pressed flat while it is stuck in the print, a round lump once it has been shaken loose */
    const lime = matter({ layer: 'skin', tint: '#8fc414', size: 0.9, by: 'local', rough: 0.45, bump: 1 }),
      pats = Array.from({ length: 6 }, (_, i) => {
        const g = new Group();
        put(
          join([
            boulder([0.42, 0.13, 0.42], { seed: 2 + i, rough: 0.12, detail: 12 }),
            boulder([0.2, 0.09, 0.2], { seed: 7 + i, rough: 0.12, detail: 8 }).translate(0.3, -0.02, 0.2),
          ]),
          lime,
          g,
        );
        g.visible = false;
        root.add(g);
        return g;
      });
    await rest();
    const alive = life(land, ends);
    for (const [x, y, z, s] of [
      [-17, 1.9, -40, 1.15],
      [13, 2.2, -47, 1.3],
      [43, 2, -42, 1.2],
    ]) {
      const beast = bigOne({ skin: 'clay', seed: 3 + x });
      beast.root.position.set(x, y, z);
      beast.root.scale.setScalar(s);
      beast.root.traverse((q) => {
        q.castShadow = false;
      });
      alive.push(beast);
    }
    for (const b of alive) root.add(b.root);
    const air = sky(stage.renderer, DUSK);
    root.add(...air.root);
    let beat = -1;
    /** how a foot holds itself: changes on the beat */
    function pose(w: World, i: number) {
      const { g, rock, body, toe } = F[i],
        p = level.step(w, i),
        under = w.flags.sole === i + 1 && p >= 1.66,
        gather = p >= level.WARN && p < level.FALL ? clamp((p - level.WARN) / 0.5, 0, 1) : 0,
        hit = p >= 1.66 && p < 1.95 ? Math.sin(((p - 1.66) / 0.29) * Math.PI) : 0;
      g.userData.wob = gather > 0.9 ? 0.07 * (Math.floor(w.t * 12) % 2 ? 1 : -1) : 0;
      body.scale.set(1 + 0.07 * hit, 1 - 0.12 * hit + 0.08 * gather, 1);
      rock.rotation.x = under ? -0.27 : -0.1 * gather; // toes up: it is about to
      // the toes spread and lift, and press down together
      toe.scale.set(1 + 0.16 * gather + (under ? 0.14 : 0), 1, 1);
      toe.position.set(0, 0.17 * gather + (under ? 0.1 : 0) - 0.05 * hit, 0.05 * gather);
    }
    /** the fat end quivers while the foot on the other end gathers itself, and jumps when it lands; the seed flies up onto the shelf and rolls back */
    function bladder(w: World, f: Frame) {
      const p = level.step(w, level.PRESSES),
        a = p - level.DOWN,
        kick = a >= 0 && a < 0.35 ? Math.sin((a / 0.35) * Math.PI) : 0,
        stirs = p >= level.WARN && p < level.FALL ? (f.beat % 2 ? 0.09 : -0.09) : 0,
        flat = a >= 0.35 && a < 1 ? 0.3 : 0; // while the foot stands there it stays taut
      bulb.scale.set(1 - 0.2 * kick - stirs * 0.6, 1 + 1.7 * kick + stirs + flat, 1);
      const B = level.BULB,
        land = level.SHELF + 1.2,
        rest = 0.82 + (stirs ? Math.abs(stirs) : 0);
      let x = B.u + 0.1,
        y = rest;
      if (a >= 0 && a < 1) {
        x = mix(B.u + 0.1, land, a * a);
        y = mix(rest, level.TOP + 0.3, Math.sin((a * Math.PI) / 2)) + 1.6 * Math.sin(a * Math.PI);
      } else if (a >= 1 && a < 1.7) {
        x = mix(land, level.SHELF - 0.3, clamp((a - 1.3) / 0.4, 0, 1));
        y = level.TOP + 0.3;
      } else if (a >= 1.7 && a < 2.2) {
        const q = (a - 1.7) / 0.5;
        x = mix(level.SHELF - 0.3, B.u + 0.1, q);
        y = mix(level.TOP + 0.3, rest, q * q);
      }
      pod.position.set(x, y, -0.75);
      pod.rotation.z = -x * 1.3;
    }
    return {
      relight(w, l) {
        const z = stage.camera.position.z;
        l.fog.near = z + 1;
        l.fog.far = z + 58;
      },
      update(w: World, f: Frame) {
        stand(level.shell, w);
        air.update(stage.camera.position, f.t);
        for (const b of alive) b.update(w, f);
        const isNew = f.beat !== beat;
        beat = f.beat;
        F.forEach(({ g }, i) => {
          const y = level.soleY(w, i),
            p = level.step(w, i),
            q = level.FEET[i],
            // how near the fall is: it grows through the warning, and lasts until the foot goes up again
            near = p < level.FALL ? clamp((p - level.WARN) / (level.FALL - level.WARN), 0, 1) : p < 2.5 ? 1 : 0,
            { q: m, dark, edge } = shade[i],
            r = q.half * mix(1.32, 0.98, near);
          if (isNew) pose(w, i);
          const base = q.y ?? 0;
          g.position.set(q.u + (g.userData.wob ?? 0), base + y, 0);
          m.position.set(q.u, base, 0);
          g.rotation.z = 0.05 * clamp(y / 3, 0, 1);
          m.scale.set(r, 1, 1);
          dark.value = mix(0.62, 0.94, near);
          edge.value = mix(0.22, 0.76, near);
        });
        if (isNew) {
          bladder(w, f);
          puff(w);
          const left = w.chunks.filter((l) => l.state === 'taken' && l.shell === 'feet');
          pats.forEach((g, i) => {
            const l = left[i];
            g.visible = !!l;
            if (!l) return;
            const s = (l.n ?? 1) ** 0.33,
              loose = w.t - l.t >= STAMPED,
              wob = loose && f.beat % 8 < 2 ? 0.18 : 0; // it stirs: take me
            // stuck: still, until that foot gathers itself to stamp again, and then it quivers: it is about to come free
            const under = level.FEET.findIndex((F) => Math.abs(F.u - l.u) < F.half),
              p = under < 0 ? 0 : level.step(w, under),
              stirs = !loose && p >= level.WARN && p < level.FALL ? (f.beat % 2 ? 1 : -1) : 0;
            g.position.set(
              l.u + 0.07 * stirs,
              l.y + (loose ? 0.24 + wob * 0.2 : 0.04 + 0.1 * Math.abs(stirs)) * s,
              0.35,
            );
            if (loose) g.scale.set(0.9 - wob, 2.1 + 2 * wob, 0.9 - wob).multiplyScalar(s);
            else g.scale.set(1.5 + 0.2 * stirs, stirs ? 1 + 0.4 * stirs : 0.45, 1.3).multiplyScalar(s);
          });
        }
      },
    };
  },
};
