/**
 * src/pot/cast/thumb.ts: a child's thumb, and as much of the hand as fits in the picture. Enormous, warm, and careful.
 * Made the way a good model-maker makes a hand: big soft shapes, one crease where it bends, a nail, and the whorls that started all this.
 * Its own space: the thumb lies along +x with the tip at 0, the pad looks down, the nail up. `root` stands on the spot it will press.
 */
import { Color, Group, Mesh } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clay, detail } from '../../view/clay';
import { capsule, noise3, skin, smin } from './mesh';
import { clamp, mix as lerp } from '../../types';
import { keys } from './act';
const {
  positionLocal,
  smoothstep,
  mix,
  vec3,
  vec4,
  float,
  sin,
  length,
  normalView,
  positionViewDirection,
  pow,
  clamp: tclamp,
  dot,
  uniform,
  texture,
} = TSL as any;

const nail = (x: number, y: number, z: number) => {
  const a = (x - 0.5) / 0.4,
    b = z / 0.36;
  return Math.hypot(a, b) - 1 + (a > 0.3 ? (a - 0.3) * 0.25 : 0) + (y < 0 ? 9 : 0);
};
const J0 = [0.5, 0, 0],
  J1 = [1.15, 0.03, 0],
  J2 = [1.25, 0.06, 0],
  J3 = [2.0, 0.12, -0.02],
  J4 = [2.0, 0.12, -0.02],
  J5 = [3.2, -0.05, -0.35],
  J6 = [3.3, -0.05, -0.5],
  J7 = [4.6, 0.5, -1.35],
  J8 = [4.5, 0.7, -1.5],
  J9 = [6.6, 1.35, -1.5],
  J10 = [3.7, 1.25, -1.0],
  J11 = [3.9, 0.7, -2.7],
  FINGERS: number[][][] = [
    [
      [3.55, 1.45, -0.95],
      [2.1, 1.62, -0.92],
      [1.35, 0.86, -0.86],
    ],
    [
      [3.5, 1.35, -1.75],
      [1.75, 1.3, -1.85],
      [1.0, 0.5, -1.75],
    ],
    [
      [3.6, 1.0, -2.5],
      [2.05, 0.8, -2.7],
      [1.4, 0.0, -2.55],
    ],
  ];
const hand = (x: number, y: number, z: number) => {
  let d = smin(
    capsule(x, y * 1.12, z, J0, J1, 0.47, 0.5),
    Math.hypot((x - 0.62) / 1.15, (y + 0.13) * 1.15, z) - 0.46,
    0.12,
  ); // the last joint, with its soft pad
  d = smin(d, capsule(x, y, z, J2, J3, 0.46, 0.475), 0.1);
  d = smin(d, capsule(x, y, z, J4, J5, 0.47, 0.66), 0.16); // the crease between, and on down
  let h = capsule(x, y, z, J6, J7, 0.86, 1.2);
  h = smin(h, capsule(x, y, z, J8, J9, 1.12, 0.86), 0.5);
  h = smin(h, capsule(x, y, z, J10, J11, 0.62, 0.55), 0.35);
  for (let i = 0; i < 3; i++) {
    const q = FINGERS[i],
      a = q[0],
      b = q[1],
      c = q[2],
      f = smin(capsule(x, y, z, a, b, 0.47, 0.4), capsule(x, y, z, b, c, 0.41, 0.34), 0.09);
    h = smin(h, f, 0.13);
  }
  d = smin(d, h, 0.22);
  const n = nail(x, y, z);
  if (n < 0.3) {
    const up =
        Math.sqrt(Math.max(0, 0.25 - z * z * 0.92)) -
        0.02 +
        (x > 0.8 ? -(x - 0.8) * 0.06 : 0) -
        (x < 0.4 ? (0.4 - x) ** 2 * 1.5 : 0) +
        0.012,
      plate = Math.max(n * 0.33, y - up, -0.2 - y + up);
    d = smin(d, Math.max(plate, 0 - 9), 0.018);
  }
  d +=
    0.022 * Math.exp(-(((x - 1.22) / 0.05) ** 2)) * (y < 0.1 ? 1 : 0.4) +
    0.012 * Math.exp(-(((x - 1.36) / 0.04) ** 2)) * (y > 0 ? 1 : 0);
  return Math.abs(d) > 0.3 ? d : d + 0.014 * noise3(x * 1.7, y * 1.7, z * 1.7);
};
export function createThumb() {
  const m = clay({ color: 0xd8926a, gloss: 0.22, bump: 0.1, size: 3.2 }),
    p = positionLocal,
    warm: any = uniform(new Color(1, 0.8, 0.6)),
    day = uniform(0),
    g = texture(detail(), p.xz.mul(0.35)),
    skinCol = new Color(0xd8926a),
    base = vec3(skinCol.r, skinCol.g, skinCol.b).mul(g.z.sub(0.5).mul(0.25).add(1));
  const a = p.x.sub(0.5).div(0.4),
    b = p.z.div(0.36),
    nd = length(vec3(a, b, 0)).sub(1),
    top = smoothstep(0.24, 0.32, p.y),
    onNail = smoothstep(0.02, -0.02, nd).mul(top),
    rim = smoothstep(0.22, 0.0, nd.abs()).mul(top).mul(onNail.oneMinus()),
    moon = smoothstep(0.05, -0.03, length(vec3(a.sub(1.05), b.mul(0.8), 0)).sub(0.62)).mul(onNail),
    white = smoothstep(-0.8, -0.88, a.sub(b.mul(b).mul(0.35).negate().add(0).mul(-1))).mul(onNail);
  // blood under the skin: tips, knuckles and the fold of the nail are pinker
  const red = smoothstep(1.0, -0.1, p.x)
      .mul(0.75)
      .add(smoothstep(0.35, 0, length(p.sub(vec3(1.4, 0.5, 0)))))
      .add(rim.mul(0.5))
      .add(smoothstep(0.7, 0.1, length(p.sub(vec3(2.1, 2.0, -0.9)))))
      .add(
        smoothstep(2.0, 1.2, p.x)
          .mul(smoothstep(-0.45, -0.6, p.z))
          .mul(0.8),
      )
      .min(1),
    col = mix(base, base.mul(vec3(1.12, 0.74, 0.7)), red.mul(0.75));
  const whorl = sin(length(vec3(p.x.sub(0.5).mul(0.82), p.z, 0).add(vec3(g.w.sub(0.5).mul(0.1), 0, 0))).mul(74))
      .mul(smoothstep(0.02, -0.16, p.y))
      .mul(smoothstep(1.15, 0.9, p.x)),
    cuff = smoothstep(5.55, 5.6, p.x);
  m.colorNode = vec4(
    mix(
      mix(
        mix(col.mul(whorl.mul(0.035).add(1)), base.mul(vec3(1.2, 0.98, 1.0)), onNail).mul(rim.mul(-0.22).add(1)),
        base.mul(vec3(1.3, 1.36, 1.42)),
        tclamp(moon.mul(0.45).add(white.mul(0.7)), 0, 1),
      ),
      vec3(0.62, 0.66, 0.7).mul(
        sin(p.y.mul(1.4).add(p.z.mul(1)).mul(22))
          .mul(0.13)
          .add(0.85),
      ),
      cuff,
    ),
    1,
  );
  m.roughnessNode = mix(m.roughnessNode as any, float(0.3), onNail);
  m.normalNode = (m.normalNode as any).add(vec3(whorl.mul(0.05), whorl.mul(0.05), 0)).normalize();
  const edge = pow(float(1).sub(tclamp(dot(normalView, positionViewDirection), 0, 1)), 2.2);
  m.emissiveNode = vec3(warm)
    .mul(vec3(0.95, 0.32, 0.16))
    .mul(edge.mul(0.26).add(0.035))
    .mul(day.mul(0.8).add(0.2)); // the light goes a little way in
  const mesh = new Mesh(skin(hand, [-0.35, -0.95, -3.7], [6.9, 2.7, 0.75], 0.114), m),
    arm = new Group(),
    root = new Group();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(-0.55, 0.5, 0);
  arm.add(mesh);
  root.add(arm);
  let mode = '',
    at = 0,
    beat = -1;
  const T = { roll: 0.95, tip: 0.5, turn: 0, dx: 0 };
  return {
    root,
    /** on: 0 away, 1 pressed all the way down. squash is how thick what lies under it still is. */
    pose(on: number, now: string, t: number, b: number, key: Color, dawn: number) {
      if (now !== mode) {
        mode = now;
        at = t;
      }
      const s = t - at;
      warm.value.copy(key);
      day.value = dawn;
      if (b !== beat) {
        beat = b;
        const G = { roll: 0.95, tip: 0.5, turn: -0.12, dx: 0 };
        if (mode === 'pass') {
          G.tip = 0.62 + 0.05 * Math.sin(s * 2.1);
          G.turn = -0.12 + 0.05 * Math.sin(s * 1.3);
          G.roll = 0.8 + 0.07 * Math.sin(s * 1.7);
        } // looking along the shelf, the way you run a finger along book spines
        else if (mode === 'stop') {
          G.tip = keys(s, [0, 0.62], [0.18, 0.8, 2], [0.9, 0.78], [1.3, 0.55], [2, 0.5]) + 0.012 * Math.sin(s * 9);
          G.turn = keys(s, [0, -0.12], [0.9, -0.1], [1.4, -0.26], [2.2, -0.2]);
          G.roll = keys(s, [0, 0.8], [1, 0.85], [1.5, 1.02]);
        } else if (mode === 'up') {
          G.tip = 0.62;
          G.roll = 1;
        } else G.tip = 0.5 - 0.12 * clamp(on * 1.2 - 0.2, 0, 1);
        for (const k of ['roll', 'tip', 'turn', 'dx'] as const) T[k] += (G[k] - T[k]) * 0.45;
      }
      const away = (1 - on) * (1 - on * 0.25);
      arm.position.set(away * 1.6, 0.13 + away * 6.2, 0.05 * away);
      arm.rotation.set(lerp(T.roll, 0.82, on * on), T.turn, T.tip, 'YZX');
    },
  };
}
