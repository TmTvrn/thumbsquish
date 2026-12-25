/**
 * The canyon's two lessons, as seen: the amber cap that throws him up, and the way into the hollow: a plug of clay-stone on a rope, which runs over a horn in the rock and a crook hung from the sky to the dish.
 * Rules: level.ts. The plug moves as the dish moves, and rocks when he bumps into it.
 */
// @ts-nocheck
import { Group, Mesh, MeshPhysicalNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mindOf } from '../../../rules/mind';
import { T, scaleOf } from '../../../rules/tuning';
import { bell, facing, ray, rgb } from '../../materials/living';
import { matter } from '../../materials/matter';
import { boulder, join, noise, strand } from '../../sculpt';
import { longRope, ropeMat } from './bridge';
import { THUD } from './clay';
import { CAP, level } from './level';
import { tone } from './shapes';

const { float, mix, positionLocal, positionWorld, pow, smoothstep, uniform, vec3 } = TSL as any;
const plug = level.shell.blocks.find((b) => b.id === 'plug'),
  /** where the plug hangs shut, and where the rope turns: at the crook over the dish, at the horn over the hole */
  AT = { x: 10.34, y: 1.9, z: -0.56 },
  CROOK = { x: 4.66, y: 6.4, z: -0.45 },
  HORN = { x: 10.34, y: 6.1, z: -0.56 },
  KNOB = 1.32;

/** A rope that hangs from (0, 0, 0) and is as long as `len` says: what would reach further is gathered up at its end, inside the knot. */
function hanging(long: number) {
  const len = uniform(long),
    m = ropeMat(true);
  m.positionNode = vec3(positionLocal.x, positionLocal.y.max(len.negate()).add(THUD), positionLocal.z);
  const q = new Mesh(
    longRope(
      [
        [0, 0, 0],
        [0, -long / 2, 0],
        [0, -long, 0],
      ],
      0.085,
    ),
    m,
  );
  q.frustumCulled = false;
  q.receiveShadow = true;
  return { mesh: q, len };
}

export function way() {
  const root = new Group(),
    put = (g, m, cast = true, to = root) => {
      const q = new Mesh(g, m);
      q.castShadow = cast;
      q.receiveShadow = true;
      q.frustumCulled = false;
      to.add(q);
      return q;
    };
  // ---- the cap: a soft amber dome, a little light held in it
  const cap = new Group();
  cap.position.set(CAP.u, 0, 0);
  root.add(cap);
  {
    const g = boulder([CAP.w / 2, CAP.top, 0.62], { seed: 31, rough: 0.035, scale: 0.9, detail: 24 }),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      // the lower half is pressed flat into a lip on the ground
      P.setY(i, y > 0 ? y : y * 0.12);
    }
    g.computeVertexNormals();
    const m = new MeshPhysicalNodeMaterial(),
      f = facing(),
      edge = pow(float(1).sub(f), 2.2),
      d = ray(vec3(CAP.u, 0.06, 0));
    m.colorNode = mix(rgb('#6e3206'), rgb('#b8660f'), smoothstep(0, CAP.top, positionWorld.y));
    m.roughness = 0.14;
    m.metalness = 0;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.08;
    m.emissiveNode = rgb('#ff9a2e')
      .mul(bell(d, float(0.27)).mul(0.85).add(0.04))
      .add(rgb('#ffc890').mul(edge).mul(0.4));
    m.transparent = true;
    m.opacityNode = float(0.68).add(edge.mul(0.3));
    put(g, m, true, cap);
    // and what got caught in it: you can see into it
    const seeds = join(
      [
        [-0.3, 0.12, 0.1, 0.07],
        [0.18, 0.17, -0.12, 0.05],
        [0.34, 0.09, 0.18, 0.04],
        [-0.02, 0.07, 0.24, 0.035],
      ].map(([x, y, z, r], i) => boulder(r, { seed: i + 50, rough: 0.2, detail: 8 }).translate(x, y, z)),
    );
    put(seeds, matter({ layer: 'brick', tint: '#5a2410', size: 0.6, rough: 0.5 }), false, cap);
    // and a collar of the ground's clay where it sits
    const ring = strand(
      Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return [CAP.u + Math.cos(a) * (CAP.w / 2) * 1.02, 0.015, Math.sin(a) * 0.63];
      }),
      (t) => 0.05 + 0.012 * noise(t * 17, 3),
      { sides: 8, step: 0.09, bark: 0.3, seed: 4 },
    );
    put(ring, matter({ layer: 'ochre', tint: '#9a5c2c', size: 1.4, rough: 0.6, bump: 1.2 }), false);
  }
  // ---- the plug: a lump of pale clay, pressed into the hole by thumbs. Smaller than the hole, so its dark rim shows round it
  const stone = new Group();
  stone.position.set(AT.x, AT.y, AT.z);
  root.add(stone);
  {
    const g = boulder([0.93, 1.05, 0.34], { seed: 23, rough: 0.14, scale: 1.0, detail: 40 }),
      P = g.attributes.position,
      dents = [
        [-0.42, 0.36, 0.25, 0.12],
        [0.3, 0.5, 0.2, 0.09],
        [0.12, -0.08, 0.34, 0.14],
        [-0.3, -0.5, 0.24, 0.1],
        [0.48, -0.36, 0.19, 0.09],
        [-0.6, -0.08, 0.14, 0.06],
      ],
      sunk = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        y = P.getY(i),
        z = P.getZ(i);
      if (z <= 0) continue;
      let d = 0;
      for (const [a, b, r, deep] of dents)
        d = Math.max(d, deep * Math.max(0, 1 - ((x - a) ** 2 + (y - b) ** 2) / r ** 2));
      sunk[i] = d;
      P.setZ(i, z - d + 0.05 * noise(x * 4.5, y * 4.5, 3));
    }
    g.computeVertexNormals();
    const clay = matter({
      layer: 'ochre',
      tint: '#b08a78',
      size: 1.1,
      rough: 0.78,
      contrast: 1.2,
      bump: 1.6,
      vertexColors: true,
    });
    let i = 0;
    put(
      tone(g, (x, y) => {
        const s = (0.7 + 0.3 * Math.min(1, Math.max(0, y + 0.8))) * (1 - 2.2 * sunk[i++]);
        return [s, s * 0.98, s * 0.97];
      }),
      clay,
      true,
      stone,
    );
    const loop = strand(
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return [Math.sin(a) * 0.17, KNOB - 0.06 + Math.cos(a) * 0.15, 0];
      }),
      () => 0.085,
      { sides: 10, step: 0.05, bark: 0.2, seed: 8 },
    );
    put(
      tone(loop, () => [0.9, 0.85, 0.8]),
      clay,
      true,
      stone,
    );
  }
  // ---- the horn that grows out of the rock over the hole, and the crook the sky holds over the dish
  const bone = matter({
    layer: 'brick',
    tint: '#7f4a3a',
    size: 1.1,
    bump: 2.4,
    rough: 0.62,
    contrast: 1.4,
    vertexColors: true,
  });
  const horns = join([
    strand(
      [
        [11.3, 5.55, -2.2],
        [10.75, 6.05, -1.35],
        [10.34, 5.93, -0.6],
        [10.08, 6.04, -0.5],
        [10.04, 6.3, -0.48],
      ],
      (t) => 0.25 - 0.16 * t,
      { sides: 14, step: 0.07, bark: 0.4, seed: 12 },
    ),
    strand(
      [
        [4.24, 6.06, -0.5],
        [4.4, 6.32, -0.47],
        [4.7, 6.34, -0.45],
        [5.02, 6.2, -0.45],
        [5.14, 6.42, -0.45],
      ],
      (t) => 0.05 + 0.11 * Math.sin(Math.PI * (0.12 + 0.8 * t)),
      { sides: 12, step: 0.05, bark: 0.4, seed: 13 },
    ),
  ]);
  put(
    tone(horns, () => [1, 1, 1]),
    bone,
  );
  // ---- the rope: the span between them, what holds the crook up, coiled lashings at the crook/horn/plug, and the two ends that move
  const coil = (x: number, y: number, z: number, r = 0.13, turns = 3, h = 0.24) =>
    longRope(
      Array.from({ length: turns * 6 + 1 }, (_, i) => {
        const t = i / (turns * 6),
          a = t * turns * Math.PI * 2;
        return [x + Math.cos(a) * r, y + (t - 0.5) * h, z + Math.sin(a) * r];
      }),
      0.042,
    );
  const twine = ropeMat(true);
  put(
    join([
      longRope(
        [
          [4.52, 6.36, -0.3],
          [4.72, 6.52, -0.42],
          [5.3, 6.4, -0.45],
          [7.6, 5.98, -0.5],
          [9.9, 6.06, -0.54],
          [10.34, 6.16, -0.56],
        ],
        0.085,
      ),
      longRope(
        [
          [4.74, 6.42, -0.52],
          [4.7, 9, -0.55],
          [4.62, 12, -0.55],
          [4.62, 21, -0.55],
        ],
        0.085,
      ),
      coil(CROOK.x, CROOK.y - 0.04, -0.42, 0.14, 3, 0.26),
      coil(HORN.x, HORN.y - 0.02, HORN.z, 0.14, 3, 0.24),
    ]),
    twine,
    false,
  );
  // knot tied onto the plug's clay ring (rides up with the stone)
  put(coil(0, KNOB + 0.07, 0, 0.11, 3, 0.22), twine, false, stone);
  const toDish = hanging(CROOK.y - 4.24 + 0.7),
    toPlug = hanging(HORN.y - AT.y - KNOB);
  toDish.mesh.position.set(CROOK.x, CROOK.y, -0.36);
  toPlug.mesh.position.set(HORN.x, HORN.y, HORN.z);
  root.add(toDish.mesh, toPlug.mesh);

  let beat = -1,
    bump = 0,
    against = false,
    squash = 0,
    speed = 0;
  return {
    root,
    /** returns how much the dish shivers just now (the other end of the same rope) */
    update(w, f) {
      const h = w.hero,
        dy = w.groups.plug?.dy ?? 0,
        here = h.shell === 'canyon',
        now = here && !w.flags.plug && h.on && h.u > plug.u0 - T.half * scaleOf(h.size) - 0.07 && h.y < 2;
      if (now && !against) bump = 1;
      against = now;
      if (f.beat !== beat) {
        beat = f.beat;
        bump = bump < 0.06 ? 0 : bump * 0.82;
      }
      const rock = bump * Math.sin(beat * 2.1),
        y = AT.y + dy + 0.05 * Math.abs(rock);
      stone.position.set(AT.x + 0.05 * rock, y, AT.z);
      stone.rotation.z = -0.035 * rock;
      const shiver = 0.045 * rock;
      toPlug.len.value = HORN.y - y - KNOB;
      toDish.len.value = CROOK.y - (4.3 + (w.groups.dish?.dy ?? 0) - shiver);
      // the cap: gives under him, deep when he comes down on it, and wobbles after
      const sp = mindOf(w).spring,
        down = sp?.id === 'cap' ? Math.max(0, Math.min(0.75, (CAP.top - h.y) / CAP.top)) : h.on === 'cap' ? 0.18 : 0;
      for (const e of f.events) if (e.id === 'cap' && e.type === 'bounce') speed -= 7;
      speed += ((down - squash) * 190 - speed * 8) * f.dt;
      squash = Math.max(-0.35, Math.min(0.75, squash + speed * f.dt));
      cap.scale.set(1 + 0.22 * squash, 1 - squash, 1 + 0.22 * squash);
      return -shiver;
    },
  };
}
