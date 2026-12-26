/**
 * His name in the clay he is made of, thrown down in front of the camera letter by letter, each one
 * pressed flat by a thumb. The U is a pot, and somebody lives in it. Seen once: after the thumb.
 */
import {
  AmbientLight,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  SphereGeometry,
} from 'three/webgpu';
import { lights } from 'three/tsl';
import type { Frame } from '../../core/frame';
import type { World } from '../../core/world';
import { clamp, smooth } from '../../core/math';
import { strokes } from '../ui/letters';
import { clay } from '../../render/clay';
import type { Stage } from '../../render/stage';

type P = [number, number];
const wob = (n: number) => {
  const s = Math.sin(n * 91.7) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};
const LIME = new Color(0x9dbb1c),
  GRAPE = new Color(0x6f2f97),
  FAT = 0.205;

/** One letter as one piece: fat uneven lines melted together, dented by thumbs, spotted; its outline cut exactly, front and back sharing the rim. */
function letter(lines: P[][], seed: number, spots: number, fat = FAT): { geo: BufferGeometry; x0: number; x1: number } {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (const l of lines)
    for (const [x, y] of l) {
      a = Math.min(a, x);
      b = Math.max(b, x);
      c = Math.min(c, y);
      d = Math.max(d, y);
    }
  const M = fat * 1.5,
    S = 0.026,
    W = Math.ceil((b - a + 2 * M) / S),
    H = Math.ceil((d - c + 2 * M) / S);
  const all = lines.flat(),
    pick = (n: number) => all[Math.floor((wob(n) + 0.5) * (all.length - 1))];
  const thumbs = Array.from({ length: 2 + Math.floor(all.length / 22) }, (_, k) => {
      const p = pick(seed * 7 + k * 3);
      return [
        p[0] + wob(k + seed) * 0.08,
        p[1] + wob(k * 5 + seed) * 0.08,
        fat * (0.66 + 0.2 * wob(seed + k * 9)),
        wob(k * 2 + seed) * 3,
      ] as const;
    }),
    dots = Array.from({ length: spots }, (_, k) => {
      const p = pick(seed * 3 + k * 11);
      return [
        p[0] + wob(k * 3 + seed) * 0.16,
        p[1] + wob(k * 7 + seed) * 0.16,
        0.085 + 0.06 * (wob(seed * 5 + k) + 0.5),
      ] as const;
    });
  /** How far inside the clay a point is. */
  const inside = (x: number, y: number) => {
    let e = 0;
    for (const l of lines) {
      let best = 1e9;
      for (let k = 0; k < Math.max(1, l.length - 1); k++) {
        const [ax, ay] = l[k],
          [bx, by] = l[Math.min(k + 1, l.length - 1)],
          L = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9,
          t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L, 0, 1);
        best = Math.min(best, (x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2);
      }
      e += Math.exp(-Math.sqrt(best) / 0.045);
    }
    return (
      fat * (1 + 0.13 * Math.sin(x * 7 + seed * 3) * Math.cos(y * 6 + seed) + 0.04 * Math.sin(x * 15 + y * 11 + seed)) +
      0.045 * Math.log(e + 1e-9)
    );
  };
  const face = (x: number, y: number, v = inside(x, y)): [number, number] => {
    let z = Math.sqrt(1 - (1 - clamp((v / fat) * 1.25, 0, 1)) ** 2) * fat * 0.95,
      spot = 0;
    const deep = clamp((v / fat) * 5, 0, 1);
    for (const [tx, ty, r, turn] of thumbs) {
      const dx = (x - tx) * Math.cos(turn) + (y - ty) * Math.sin(turn),
        dy = (y - ty) * Math.cos(turn) - (x - tx) * Math.sin(turn),
        k = Math.hypot(dx / 0.85, dy / 1.2) / r;
      if (k < 1.5)
        z +=
          deep *
          (-0.42 * fat * (1 - smooth(0, 1.05, k)) +
            0.075 * fat * Math.exp(-(((k - 1.12) / 0.16) ** 2)) +
            0.0045 * Math.sin(Math.hypot(dx, dy + r * 1.3) * 175) * (1 - smooth(0.55, 1, k)));
    }
    for (const [sx, sy, r] of dots) {
      const w = Math.atan2(y - sy, x - sx),
        k = Math.hypot(x - sx, y - sy) / (r * (1 + 0.07 * Math.sin(w * 2 + seed) + 0.05 * Math.sin(w * 3 + seed * 2)));
      spot = Math.max(spot, 1 - smooth(0.92, 1.04, k));
      z += deep * 0.022 * (1 - smooth(0.7, 1.06, k));
    }
    return [z, spot];
  };
  const g = new Float32Array((W + 1) * (H + 1)),
    X = (i: number) => a - M + i * S,
    Y = (j: number) => c - M + j * S;
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const v = inside(X(i), Y(j));
      g[j * (W + 1) + i] = Math.abs(v) < 0.004 ? -0.004 : v;
    }
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    idx: number[] = [],
    known = new Map<string, number>(),
    C = new Color(),
    e = 0.006;
  const put = (id: string, x: number, y: number, side: number) => {
    const old = known.get(id);
    if (old !== undefined) return old;
    const [z, spot] = side ? face(x, y) : [0, face(x, y, 0.001)[1]];
    let nx: number, ny: number, nz: number;
    if (side) {
      nx = -(face(x + e, y)[0] - face(x - e, y)[0]) / (2 * e);
      ny = (face(x, y + e)[0] - face(x, y - e)[0]) / (2 * e);
      nz = 1;
      if (side < 0) {
        nx *= 0.55;
        ny *= 0.55;
        nz = -1;
      }
    } else {
      nx = -(inside(x + e, y) - inside(x - e, y));
      ny = inside(x, y + e) - inside(x, y - e);
      nz = 0;
    }
    const n = Math.hypot(nx, ny, nz) || 1;
    C.copy(LIME)
      .lerp(GRAPE, spot)
      .multiplyScalar(0.9 + 0.13 * Math.sin(x * 11 + seed) * Math.sin(y * 9));
    pos.push(x, -y, side < 0 ? -z * 0.55 : z);
    nor.push(nx / n, ny / n, nz / n);
    col.push(C.r, C.g, C.b);
    known.set(id, pos.length / 3 - 1);
    return pos.length / 3 - 1;
  };
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k: [number, number][] = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ],
        v = k.map(([p, q]) => g[q * (W + 1) + p]);
      if (v.every((q) => q <= 0)) continue;
      for (const side of [1, -1]) {
        const poly: number[] = [];
        for (let s = 0; s < 4; s++) {
          const [p, q] = k[s],
            [p2, q2] = k[(s + 1) % 4],
            v0 = v[s],
            v1 = v[(s + 1) % 4];
          if (v0 > 0) poly.push(put(`${p},${q},${side}`, X(p), Y(q), side));
          if (v0 > 0 !== v1 > 0) {
            const m = v0 / (v0 - v1),
              low = p + q < p2 + q2 ? `${p},${q}` : `${p2},${q2}`;
            poly.push(put(`${low}${p === p2 ? '|' : '-'}`, X(p) + (p2 - p) * S * m, Y(q) + (q2 - q) * S * m, 0));
          }
        }
        for (let s = 1; s < poly.length - 1; s++)
          if (side > 0) idx.push(poly[0], poly[s + 1], poly[s]);
          else idx.push(poly[0], poly[s], poly[s + 1]);
      }
    }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return { geo, x0: a - fat, x1: b + fat };
}

export function createTitle(stage: Stage) {
  let root: Group | null = null,
    t = -1;
  const eyes: Group[] = [],
    WORD = 'THUMBSQUISH',
    GAP = 0.035;
  const build = () => {
    root = new Group();
    const key = new DirectionalLight(0xffd9a8, 3.6),
      rim = new DirectionalLight(0x8fb2ff, 2.6),
      fill = new AmbientLight(0xa8b4d8, 0.85);
    key.position.set(-3.5, 5, 6);
    rim.position.set(6, 2.5, -1.5);
    root.add(key, key.target, rim, rim.target, fill);
    const lit = lights([key, rim, fill]) as never,
      skin = clay({ color: 0xffffff, vertexColors: true, gloss: 0.34, bump: 0.3, size: 0.9 }),
      white = new MeshStandardNodeMaterial({ color: 0xf4ecda, roughness: 0.26 }),
      black = new MeshStandardNodeMaterial({ color: 0x08070c, roughness: 0.12 }),
      lid = clay({ color: 0x7a36a4, gloss: 0.35, bump: 0.35, size: 0.6 }),
      stalk = clay({ color: 0x9dbb1c, gloss: 0.3, bump: 0.35, size: 0.6 });
    for (const m of [skin, white, black, lid, stalk]) (m as unknown as { lightsNode: unknown }).lightsNode = lit;
    let x = 0;
    [...WORD].forEach((ch, i) => {
      const { lines } = strokes(ch, 0, 0),
        big = 1 + wob(i + 23) * 0.12,
        fat = lines.map((l) =>
          l.map(
            ([a, b]) =>
              [a * (ch === 'M' ? 1.15 : ch === 'B' ? 1.1 : 1.06) * big, (ch === 'B' ? b * 1.1 - 0.05 : b) * big] as P,
          ),
        ),
        { geo, x0, x1 } = letter(fat, i + 1, i % 3 === 1 ? 2 : 1, ch === 'B' ? 0.158 : FAT),
        mid = (x0 + x1) / 2;
      geo.translate(-mid, 1, 0);
      const g = new Group(),
        m = new Mesh(geo, skin);
      g.add(m);
      g.position.x = x + (x1 - x0) / 2;
      g.userData = { turn: wob(i + 5) * 0.15, low: wob(i + 31) * 0.1 };
      x += x1 - x0 + GAP;
      root!.add(g);
      if (i === 7)
        [
          [-0.19, 0.95, 0.115],
          [0.02, 1.27, 0.155],
          [0.22, 1.0, 0.115],
        ].forEach(([ex, ey, r], j) => {
          const e = new Group(),
            ball = new Mesh(new SphereGeometry(r, 24, 18), white),
            pupil = new Mesh(new SphereGeometry(r * 0.47, 16, 12), black),
            cap = new Mesh(new SphereGeometry(r * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), lid),
            st = new Mesh(new SphereGeometry(1, 14, 10), stalk);
          st.scale.set(0.055, 0.42, 0.055);
          st.position.set(-ex * 0.22, -0.42, -0.02);
          pupil.position.z = r * 0.7;
          e.add(ball, pupil, cap, st);
          e.position.set(ex, ey, -0.02);
          e.userData = { r, y: ey };
          g.add(e);
          eyes.push(e);
        });
    });
    for (const g of root.children) if (g.userData.turn !== undefined) g.position.x -= (x - GAP) / 2;
    root.userData.width = x - GAP;
    root.visible = false;
    stage.scene.add(root);
  };
  return {
    update(_w: World, f: Frame) {
      for (const e of f.events)
        if (e.type === 'cue' && (e.id === 'shelf' || e.id === 'end')) {
          if (!root) build();
          if (e.id === 'end') {
            t = 0;
            root!.visible = true;
          }
        }
      /* made while nobody looks */ if (t < 0 || !root) return;
      t += f.dt;
      const c = stage.camera,
        d = Math.max(
          c.near * 1.5,
          stage.cam.view / 4 / Math.tan((c.fov * Math.PI) / 360),
        ) /* nearer than anything on the shelf */,
        H = 2 * d * Math.tan((c.fov * Math.PI) / 360),
        W = H * c.aspect,
        s = Math.min((W * 0.88) / root.userData.width, H * 0.22),
        two = Math.floor(t * 12) / 12,
        wide = c.aspect > 0.9;
      c.updateMatrixWorld();
      root.scale.setScalar(s);
      root.position.set(0, H * (wide ? 0.165 : 0.17), -d).applyMatrix4(c.matrixWorld);
      root.quaternion.copy(c.quaternion);
      let i = 0;
      for (const g of root.children) {
        const v = g.userData;
        if (v.turn === undefined) continue;
        const k = two - 0.5 - i * 0.085;
        i++;
        g.visible = k >= 0;
        if (k < 0) continue;
        const [up, sx, sy] =
          k < 0.08
            ? [2.6, 0.8, 1.35]
            : k < 0.16
              ? [0.9, 0.86, 1.25]
              : k < 0.25
                ? [0, 1.3, 0.6]
                : k < 0.33
                  ? [0, 0.92, 1.14]
                  : k < 0.42
                    ? [0, 1.05, 0.95]
                    : [0, 1, 1];
        g.position.y = up + v.low;
        g.scale.set(sx, sy, 1);
        g.rotation.z = v.turn + 0.012 * Math.sin(f.beat * 1.7 + i * 2);
      }
      const look = Math.floor(t / 1.4);
      eyes.forEach((e, j) => {
        const pop = clamp((two - 2.1 - j * 0.33) / 0.16, 0, 1),
          r = e.userData.r,
          blink = Math.floor(two * 12 + j * 9) % 41 < 2;
        e.visible = pop > 0;
        e.scale.setScalar(pop < 1 ? 0.5 + 0.8 * pop : 1);
        e.position.y = e.userData.y - (1 - pop) * 0.4;
        const [lx, ly] = [
          [0, 0],
          [0.4, -0.1],
          [-0.4, 0.05],
          [0, -0.45],
          [0.15, 0.3],
        ][(look + (j === 1 ? 1 : 0)) % 5];
        e.children[1].position.set(lx * r, ly * r, r * Math.sqrt(Math.max(0.1, 0.5 - lx * lx - ly * ly)));
        e.children[2].rotation.x = blink ? 1.15 : -0.5;
      });
    },
  };
}
