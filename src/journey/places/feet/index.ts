/** Under the big ones' feet, in grey blocks: broad soft lopsided pads that come down, a long amber bladder that one of them presses, and a shelf above. What may be stood on is in level.ts. */
// @ts-nocheck
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu';
import { length, smoothstep, uniform, uv } from 'three/tsl';
import type { Frame } from '../../../core/frame';
import { clamp, mix } from '../../../core/math';
import type { World } from '../../../core/world';
import { STAMPED } from '../../../rules/clay/hand';
import { BOUNCE, DARK, FAR, LIME, MID, WALK, giant, kit } from '../grey-blocks';
import { lighter } from './lump';
import { greyLight, ground, joinStill, ledgeLine } from '../grey-place';
import type { Place } from '../place';
import * as level from './level';

const BITS = 14;
/** The shadow under one foot, on the ground: faint and wide while it is high, small, dark and sharp just before and while it falls. */
function blob(root) {
  const dark = uniform(0),
    edge = uniform(0),
    m = new MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false });
  m.opacityNode = smoothstep(1, edge, length(uv().sub(0.5).mul(2))).mul(dark);
  const q = new Mesh(new PlaneGeometry(2, 2), m);
  q.rotation.x = -Math.PI / 2;
  q.position.set(0, 0.08, 0.1);
  root.add(q);
  return { q, dark, edge };
}

export const feet: Place = {
  ...level.level,
  look: greyLight('#c2c2c2'),
  painting: {
    file: '',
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
  async build({ root, rest }) {
    const K = lighter(kit(root));
    ground(K, [[-14, 0.05], ...ledgeLine(level, 'flat'), [level.SHELF + 0.1, 0]], -7);
    ground(K, [...ledgeLine(level, 'shelf'), [62, level.TOP]], -7); // where they always tread, the ground is worn into a print
    for (const F of level.FEET) {
      K.add(new TorusGeometry(F.half * 1.06, 0.1, 8, 40), WALK, F.u, F.y ?? 0, 0.1, {
        r: [Math.PI / 2, 0, 0],
        s: [1, 0.86, 0.7],
      });
      K.add(new CylinderGeometry(F.half, F.half, 0.02, 36), 0.46, F.u, F.y ?? 0, 0.1, { s: [1, 1, 0.86], cast: false });
    }
    const HEEL = -1.5;
    const F = level.FEET.map((q, i) => {
      const g = new Group(),
        rock = new Group(),
        body = new Group(),
        toes = new Group(),
        G = lighter(kit(body), 36),
        T = lighter(kit(toes), 26),
        s = q.half / 1.5,
        z = -0.1,
        /** which way this one is lopsided */ side = i % 2 ? -1 : 1;
      root.add(g);
      g.add(rock);
      rock.add(body);
      rock.position.z = HEEL; // it tips back on this, and his flat edge shows under its toes
      body.position.z = -HEEL;
      body.add(toes);
      g.position.x = q.u;
      // a broad soft pad, fuller on one side
      G.boulder(FAR, 0, 0.42, z, [1.62 * s, 0.42, 1.4], 3 + i, 0.07);
      G.boulder(FAR, 0.42 * side * s, 0.82, z - 0.2, [1.25 * s, 0.7, 1.15], 8 + i, 0.14);
      const toe = [
        [-1.12, 0.42, -0.25],
        [-0.28, 0.62, 0.05],
        [0.82, 0.5, -0.05],
      ].map(([dx, r, back]) =>
        T.boulder(FAR, dx * side * s, 0.38, z + 1.08 + back, [r * s, 0.36 + 0.1 * r, 0.44], 4 + r + i, 0.1),
      );
      for (const m of toe) ((m.userData.moves = true), (m.userData.x = m.position.x));
      // what it hangs from: a thick bent stalk with knuckles, out of the picture
      const stalk = [
        [0.3 * side * s, 1.0, z - 0.4],
        [0.9 * side * s, 3.0, z - 0.9],
        [-0.2 * side * s, 5.6, z - 1.3],
        [0.7 * side * s, 24, z - 2.6],
      ];
      G.tube(FAR, stalk, 0.62 * s, { n: 30 });
      G.boulder(FAR, ...stalk[1], [0.95 * s, 0.8, 0.9], 5 + i, 0.18);
      G.boulder(FAR, ...stalk[2], [0.85 * s, 1.05, 0.85], 9 + i, 0.2);
      return { g, rock, body, toe };
    });
    await rest();
    // the ground goes on behind, and the rest of the herd stands on it, going the same way, pale with distance
    K.add(new BoxGeometry(120, 0.2, 38), 0.44, 3, -0.2, -21.5, { cast: false });
    for (const [x, z, s] of [
      [-9.5, -9, 1.5],
      [-2.5, -13, 1.7],
      [12.5, -10, 1.5],
      [20, -15, 1.9],
      [31, -11, 1.6],
      [44, -14, 1.8],
    ]) {
      K.tube(
        0.5,
        [
          [x, 0.6, z],
          [x + 1.1 * s, 3.5 * s, z - 0.4],
          [x - 0.6, 22, z - 1],
        ],
        0.6 * s,
        { n: 16, cast: false },
      );
      K.boulder(0.5, x, 0.55 * s, z + 0.3, [1.8 * s, 0.65 * s, 1.35 * s], 3, 0.1, { cast: false });
      K.boulder(0.5, x + 0.9 * s, 3.3 * s, z - 0.4, [0.9 * s, 0.75 * s, 0.8 * s], 6, 0.18, { cast: false });
    }
    giant(K, -22, -1, -52, 1.7, 0.42);
    giant(K, 8, -1, -64, 1.9, 0.44);
    giant(K, 40, -1, -58, 1.6, 0.42);
    await rest();
    // the crack he is making for, up on the shelf
    const e = level.out.u - 17,
      t = level.TOP;
    K.slab(
      MID,
      [
        [14.9 + e, -0.2 + t],
        [15.2 + e, 3 + t],
        [16.3 + e, 6.2 + t],
        [19 + e, 8.4 + t],
        [28 + e, 9 + t],
        [28 + e, -1 + t],
      ],
      -0.9, // behind him: it must not hide him
      -3.6,
      [
        [
          [16.1 + e, 0.03 + t],
          [16.15 + e, 1.7 + t],
          [16.8 + e, 3.4 + t],
          [17.5 + e, 2.2 + t],
          [17.8 + e, 0.05 + t],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(4.5, 5, 0.3), 0.04, 17 + e, 2 + t, -3.3);
    // the mouth he comes out of, from the rope lift: behind him, so that nothing hides him
    K.slab(
      MID,
      [
        [-11, -0.2],
        [-10.6, 2.6],
        [-8.6, 4],
        [-6.4, 3.4],
        [-5.6, 1.6],
        [-5.5, -0.2],
      ],
      -0.95,
      -2.9,
      [
        [
          [-8.3, 0.04],
          [-8.4, 1.2],
          [-7.5, 2.1],
          [-6.5, 1.7],
          [-6.3, 0.9],
          [-6.3, 0.04],
        ],
      ],
      { bevel: 0.3 },
    );
    K.add(new BoxGeometry(3, 2.6, 0.2), 0.04, -7.3, 1.2, -2.8);
    for (const [x, y, z, h, s] of [
      [-4.6, 0, -1.8, 1.6, 2],
      [-1.6, 0, -2.0, 1.0, 5],
      [5.7, 0.05, -2.0, 1.1, 3],
      [11.4, 0, -2.2, 0.8, 4],
      [25.2, 0, -2.2, 0.9, 2],
      [37.2, level.TOP, -1.9, 1.3, 5],
      [45.6, level.TOP, -2.0, 1.0, 3],
    ])
      K.plant(x, y, z, h, MID, s);
    K.boulder(0.05, 0.2, -1.5, 6, [2.1, 1.3, 1], 5);
    K.plant(12.6, -2.6, 6.3, 1.7, 0.05, 2);
    // the bladder: its thin end lies in the print, under the foot; the fat end is where one stands
    const P = level.FEET[level.PRESSES],
      B = level.BULB;
    K.tube(
      BOUNCE,
      [
        [P.u - 0.5, -0.02, 0.35],
        [P.u + 0.9, 0.04, 0.55],
        [B.u - 1.1, 0.02, 0.2],
        [B.u - 0.4, 0.06, 0.05],
      ],
      0.13,
      { n: 30 },
    );
    const bulb = new Group(),
      pod = new Group(),
      thrown = lighter(kit(pod), 24);
    root.add(bulb, pod);
    lighter(kit(bulb), 36).boulder(BOUNCE, 0, 0.04, 0, [B.w / 2 + 0.08, 0.31, 0.75], 4, 0.04);
    bulb.position.x = B.u;
    // a dry seed of something lies on it: it goes up at every stamp, and shows what the fat end does
    thrown.boulder(DARK, 0, 0, 0, [0.52, 0.44, 0.48], 7, 0.14);
    for (const q of [-0.7, 0.1, 0.9]) thrown.boulder(DARK, 0.5 * Math.sin(q), 0.43 * Math.cos(q), 0, 0.14, 3, 0.1);
    await rest();
    K.slab(
      0.4,
      [
        [-60, 1],
        [-34, 5],
        [-12, 2.4],
        [8, 6],
        [30, 2.2],
        [60, 5],
        [60, -6],
        [-60, -6],
      ],
      -40,
      -43,
    );
    await joinStill(root, rest);
    const grey = new MeshStandardNodeMaterial({ color: '#d8d8d8', roughness: 0.95 });
    const shade = level.FEET.map(() => blob(root)),
      dust = new InstancedMesh(new SphereGeometry(1, 8, 6), grey, level.FEET.length * BITS),
      at = new Matrix4();
    dust.frustumCulled = false;
    root.add(dust);
    /** what was stamped off him: pressed flat while it is stuck in the print, a round lump once it has been shaken loose */
    const pats = Array.from({ length: 6 }, (_, i) => {
      const g = new Group(),
        G = kit(g);
      G.boulder(LIME, 0, 0, 0, [0.42, 0.13, 0.42], 2 + i, 0.14);
      G.boulder(LIME, 0.3, -0.02, 0.2, [0.2, 0.09, 0.2], 7 + i, 0.14);
      g.visible = false;
      root.add(g);
      return g;
    });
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
      toe.forEach((m, k) => {
        m.position.x = m.userData.x * (1 + 0.22 * gather + (under ? 0.2 : 0));
        m.position.y = 0.44 + 0.22 * gather + (under && k === 1 ? 0.16 : 0);
      });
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
    function puff(w: World) {
      level.FEET.forEach((q, i) => {
        const a = (level.step(w, i) - 1.66) / 0.7;
        for (let k = 0; k < BITS; k++) {
          const side = k % 2 ? 1 : -1,
            far = 0.3 + ((k * 0.37) % 1),
            r = a >= 0 && a < 1 ? (0.08 + 0.09 * ((k * 0.61) % 1)) * (1 - a * a) : 0,
            go = 1 - (1 - clamp(a, 0, 1)) ** 2;
          at.makeScale(r, r * 0.8, r);
          at.setPosition(
            q.u + side * (q.half * 1.05 + 1.5 * far * go),
            (q.y ?? 0) + 0.1 + 1.3 * ((k * 0.23) % 1) * Math.sin(Math.PI * clamp(a, 0, 1) * 0.8),
            0.4 + 1.1 * ((k * 0.53) % 1),
          );
          dust.setMatrixAt(i * BITS + k, at);
        }
      });
      dust.instanceMatrix.needsUpdate = true;
    }
    return {
      update(w: World, f: Frame) {
        const isNew = f.beat !== beat;
        beat = f.beat;
        F.forEach(({ g }, i) => {
          const y = level.soleY(w, i),
            p = level.step(w, i),
            q = level.FEET[i],
            // how near the fall is: it grows through the warning, and lasts until the foot goes up again
            near = p < level.FALL ? clamp((p - level.WARN) / (level.FALL - level.WARN), 0, 1) : p < 2.5 ? 1 : 0,
            { q: m, dark, edge } = shade[i],
            r = q.half * mix(1.45, 1, near);
          if (isNew) pose(w, i);
          const base = q.y ?? 0;
          g.position.set(q.u + (g.userData.wob ?? 0), base + y, 0);
          m.position.y = base + 0.08;
          g.rotation.z = 0.05 * clamp(y / 3, 0, 1);
          m.position.x = q.u;
          m.scale.set(r, 1.5, 1);
          dark.value = mix(0.3, 0.85, near * near);
          edge.value = mix(0.1, 0.9, near);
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
