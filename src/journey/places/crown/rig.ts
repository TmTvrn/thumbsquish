/** The rigged frame, pulleys, braided hemp ropes, cratered hanging stone, dish & glowing amber cup pips, rising amber cap, and three-lobed fold gate. */
// @ts-nocheck
import { CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, TorusGeometry } from 'three/webgpu';
import { length, smoothstep, uv } from 'three/tsl';
import { rgb } from '../../materials/living';
import { boulder, join, noise, strand } from '../../sculpt';
import { longRope } from '../canyon/bridge';
import { skin } from '../canyon/shapes';
import { amber, dome, stalk } from '../climb/lamps';
import { string } from '../rope/clay';
import { amberAccent, old, slate } from './clay';
import { clean, tone } from './land';
import * as level from './level';

/** Where the two wheels sit that the rope runs over. */
export const PULLEY = 10.4;

const strip = clean;

/** A sculpted grooved clay pulley wheel turning about z. */
function pulleyWheel(r = 0.58, seed = 1) {
  const line = [
    [0.001, 0.22],
    [0.18, 0.22],
    [0.24, 0.11],
    [0.58, 0.09],
    [0.78, 0.18],
    [0.95, 0.2],
    [1.0, 0.13],
    [0.92, 0.0],
    [1.0, -0.13],
    [0.95, -0.2],
    [0.78, -0.18],
    [0.58, -0.09],
    [0.24, -0.11],
    [0.001, -0.14],
  ];
  const g = skin(
    36,
    line.length * 2,
    (u, t) => {
      const k = t * (line.length - 1),
        i = Math.min(line.length - 2, Math.floor(k)),
        f = k - i,
        a = u * Math.PI * 2,
        q =
          (line[i][0] + (line[i + 1][0] - line[i][0]) * f) *
          r *
          (1 + 0.02 * noise(Math.cos(a) * 2, Math.sin(a) * 2, seed));
      return [Math.cos(a) * q, Math.sin(a) * q, (line[i][1] + (line[i + 1][1] - line[i][1]) * f) * r * 1.25, 0];
    },
    { shut: true, flip: true, push: (x, y, z) => 0.01 * noise(x * 7, y * 7, z * 7 + seed) },
  );
  strip(g);
  return tone(g, (x, y) => {
    const q = Math.hypot(x, y) / r;
    return q < 0.25 ? 0.72 : q > 0.78 ? 1.08 : 0.84;
  });
}

/** Build the static frame (banded dark slate posts, arch, wheels, top braided rope) and all moving rig groups. */
export function buildRig(root, put) {
  const { STONE, DISH, CAP, GATE } = level;
  const SL = slate({ lichen: 0.35 }),
    SL_STONE = slate({ tint: '#566170', lichen: 0.65 }),
    CH = old({ tile: 11 }),
    CH_CLEAN = old({ lichen: 0.3, tile: 9, crack: 0.4 }),
    RP = string(),
    RP_CLIP = string(PULLEY),
    AMB_RIM = amberAccent(0.75),
    AMB_PIP = amberAccent(1.15);

  // ---- static frame: two banded dark-slate posts, arched top beam, pulley wheels
  const frameParts = [];
  for (const [idx, x] of [DISH.u - 2.1, STONE.u + 3].entries()) {
    const p = strand(
      [
        [x, -0.35, -2.1],
        [x + (idx ? -0.06 : 0.08), 3.6, -2.2],
        [x + (idx ? 0.05 : -0.04), 7.2, -2.05],
        [x, PULLEY + 0.35, -1.85],
      ],
      (t) => 0.33 + 0.03 * Math.sin(t * Math.PI * 14) + 0.04 * (1 - t),
      { sides: 12, step: 0.22, bark: 0.06, seed: 3 + idx * 5 },
    );
    strip(p);
    frameParts.push(
      tone(p, (_, y) => {
        const band = 0.84 + 0.22 * Math.sin(y * 3.1 + idx);
        return [band * 0.96, band * 0.98, band];
      }),
    );
  }
  const arch = strand(
    [
      [DISH.u - 2.1, PULLEY + 0.3, -1.85],
      [DISH.u + 0.4, PULLEY + 0.78, -1.7],
      [(DISH.u + STONE.u) / 2, PULLEY + 0.92, -1.65],
      [STONE.u + 0.6, PULLEY + 0.78, -1.7],
      [STONE.u + 3, PULLEY + 0.3, -1.85],
    ],
    (t) => 0.28 + 0.03 * Math.sin(t * Math.PI * 10),
    { sides: 12, step: 0.24, bark: 0.06, seed: 9 },
  );
  strip(arch);
  frameParts.push(tone(arch, (x) => 0.86 + 0.16 * Math.sin(x * 2.4)));
  for (const [i, wx] of [DISH.u, STONE.u].entries()) {
    const w = pulleyWheel(0.58, 4 + i * 7);
    w.translate(wx, PULLEY, -0.9);
    frameParts.push(w);
    // short axle joining pulley to the overhead arch
    const ax = strand(
      [
        [wx, PULLEY, -0.9],
        [wx, PULLEY + 0.4, -1.35],
        [wx, PULLEY + 0.72, -1.72],
      ],
      0.13,
      { sides: 8, step: 0.14, bark: 0.04, seed: 2 + i },
    );
    strip(ax);
    frameParts.push(tone(ax, () => 0.8));
  }
  put(join(frameParts), SL, root);

  // braided top rope spanning between the two wheels
  const topRope = longRope(
    [
      [DISH.u, PULLEY + 0.56, -0.9],
      [(DISH.u + STONE.u) / 2, PULLEY + 0.5, -0.9],
      [STONE.u, PULLEY + 0.56, -0.9],
    ],
    0.1,
  );
  put(topRope, RP, root);

  // ---- moving: the cratered dark-slate hanging stone
  const stone = new Group();
  root.add(stone);
  const craters = [
    [-0.75, 1.3, 0.55, 0.45],
    [0.55, 1.4, 0.6, 0.48],
    [-0.1, 0.72, 0.65, 0.52],
    [0.95, 0.82, 0.35, 0.4],
  ];
  const mainRock = boulder([STONE.half + 0.12, 1.12, 1.15], { seed: 8, rough: 0.16, scale: 0.85, detail: 22 });
  mainRock.translate(0, 1.08, -0.48);
  // push craters into the front of the hanging stone
  const SP = mainRock.attributes.position;
  for (let i = 0; i < SP.count; i++) {
    const x = SP.getX(i),
      y = SP.getY(i),
      z = SP.getZ(i);
    for (const [cx, cy, cz, r] of craters) {
      const d = Math.hypot(x - cx, y - cy, z - cz) / r;
      if (d < 1) {
        const k = 0.22 * (1 - d * d);
        SP.setXYZ(i, x * (1 - k * 0.25), y - k * 0.12, z - k);
      }
    }
  }
  mainRock.computeVertexNormals();
  const lobeA = boulder([0.78, 0.58, 0.78], { seed: 2, rough: 0.18, detail: 14 }).translate(-0.82, 1.66, -0.4);
  const lobeB = boulder([0.82, 0.56, 0.78], { seed: 12, rough: 0.18, detail: 14 }).translate(0.88, 0.58, -0.32);
  const loop = strip(new TorusGeometry(0.42, 0.13, 10, 22).translate(0, 2.3, -0.7));
  const stoneGeo = join(
    [mainRock, lobeA, lobeB, loop].map((g) =>
      tone(strip(g), (x, y, z, ny) => {
        const s = 0.78 + 0.24 * Math.max(0, ny) + 0.1 * noise(x * 2.2, y * 2.2, z * 2.2);
        return [s * 0.94, s * 0.98, s];
      }),
    ),
  );
  put(stoneGeo, SL_STONE, stone);

  // ---- moving: soft drop-zone shadow on the ground under the stone
  const shade = new Group();
  root.add(shade);
  shade.position.x = STONE.u;
  const shadeMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  shadeMat.colorNode = rgb('#161c2e');
  shadeMat.opacityNode = smoothstep(0.2, 0.98, length(uv().sub(0.5).mul(2))).oneMinus().mul(0.55);
  const shadeMesh = new Mesh(new CircleGeometry(STONE.half, 32).rotateX(-Math.PI / 2), shadeMat);
  shadeMesh.position.set(0, 0.025, -0.1);
  shadeMesh.scale.set(1, 1, 0.86);
  shade.add(shadeMesh);

  // ---- moving: the pale moon-chalk dish with subtle warm amber rim & dark ring underneath
  const dish = new Group();
  root.add(dish);
  const panBody = strip(
    new CylinderGeometry(DISH.w / 2, DISH.w / 2 - 0.38, 0.34, 32).scale(1, 1, 0.76).translate(0, -0.17, 0),
  );
  put(
    tone(panBody, (_, __, ___, ny) => (ny > 0.5 ? 1.06 : 0.88)),
    CH_CLEAN,
    dish,
  );
  const panRim = strip(
    new TorusGeometry(DISH.w / 2, 0.095, 10, 32)
      .rotateX(Math.PI / 2)
      .scale(1, 1, 0.76)
      .translate(0, -0.02, 0),
  );
  put(panRim, AMB_RIM, dish, false);

  // ---- moving: 5 thumb-deep clay cup rings under the dish, hung from its rim and filling with glowing amber pips
  const ringStem = strip(
    strand(
      [
        [0, 0.24, 0],
        [0, 0.48, -0.25],
        [0, 0.72, -0.55],
      ],
      0.065,
      { sides: 7, step: 0.1, bark: 0.04, seed: 11 },
    ),
  );
  const ringGeo = tone(join([strip(new TorusGeometry(0.27, 0.095, 8, 20)), ringStem]), () => 0.76);
  const pipGeo = boulder(0.22, { seed: 5, rough: 0.08, detail: 10 });
  const cups = Array.from({ length: 5 }, () => {
    const g = new Group();
    root.add(g);
    put(ringGeo, SL, g, false);
    const full = put(pipGeo, AMB_PIP, g, false);
    return { g, full };
  });

  // ---- moving: vertical braided hemp ropes (dish side V-bridle to left pulley + stone side to right pulley)
  const ropeA = new Group(),
    ropeB = new Group();
  root.add(ropeA, ropeB);
  // each hangs from its foot (y 0) up; what is above the wheels is not drawn
  const twist = (r) =>
    longRope(
      [0, 3, 6, 9.4].map((y, i) => [0.012 * (i % 2), y, 0]),
      r,
    );
  const span = DISH.w / 2 - 0.16,
    knotY = 1.55;
  const bridle = join([
    longRope(
      [
        [-span, 0, -0.08],
        [-span * 0.5, knotY * 0.5, -0.49],
        [0, knotY, -0.9],
      ],
      0.068,
    ),
    longRope(
      [
        [span, 0, -0.08],
        [span * 0.5, knotY * 0.5, -0.49],
        [0, knotY, -0.9],
      ],
      0.068,
    ),
    longRope(
      [
        [0, knotY - 0.12, -0.9],
        [0, knotY, -0.9],
        [0, knotY + 0.12, -0.9],
      ],
      0.125,
    ),
    longRope(
      [
        [0, knotY, -0.9],
        [0.012, 4.2, -0.9],
        [0, 6.8, -0.9],
        [0.012, 9.4, -0.9],
      ],
      0.095,
    ),
  ]);
  put(bridle, RP_CLIP, ropeA);
  put(twist(0.12), RP_CLIP, ropeB).position.set(0, 0, -0.9);

  // ---- moving: the glowing amber cap that rises in round 3 (same translucent amber as climb/lamps.ts)
  const cap = new Group();
  root.add(cap);
  const capDome = dome(CAP.w / 2, 0.44);
  put(capDome, amber(0.44, 1.15), cap);
  const capStalk = stalk();
  capStalk.scale(1.15, 0.52, 1.15);
  capStalk.translate(0, -0.48, 0);
  put(capStalk, CH, cap);

  // ---- moving: the tall three-lobed moon-chalk fold gate with seafoam-teal creases and ring handle
  const fold = new Group();
  root.add(fold);
  const mid = (GATE.u0 + GATE.u1) / 2,
    wide = (GATE.u1 - GATE.u0) / 2;
  const foldParts = [
    boulder([wide + 0.34, 2.75, 1.35], { seed: 3, rough: 0.12, scale: 0.75, detail: 18 }).translate(mid, 2.3, -0.5),
    boulder([wide + 0.2, 2.35, 1.2], { seed: 7, rough: 0.13, scale: 0.75, detail: 16 }).translate(
      mid + 0.08,
      6.2,
      -0.58,
    ),
    boulder([wide + 0.14, 2.5, 1.05], { seed: 9, rough: 0.13, scale: 0.75, detail: 16 }).translate(
      mid - 0.14,
      9.8,
      -0.72,
    ),
    strip(new TorusGeometry(0.36, 0.11, 8, 22).translate(mid + 0.15, 5.1, 0.85)),
  ];
  put(
    join(
      foldParts.map((g) =>
        tone(strip(g), (x, y, z, ny) => {
          const waist = Math.min(Math.abs(y - 4.35), Math.abs(y - 8.1)),
            crease = waist < 0.7 ? 0.78 + 0.22 * (waist / 0.7) : 1,
            s = (0.86 + 0.18 * Math.max(0, ny) + 0.08 * noise(x * 1.6, y * 1.6, z * 1.6)) * crease;
          return [s, s * 0.99, s * 0.97];
        }),
      ),
    ),
    CH,
    fold,
  );

  return { stone, shade, dish, cups, ropeA, ropeB, cap, fold };
}
