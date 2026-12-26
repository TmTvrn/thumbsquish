/** What the potter left about: plates, sponges, needles, the wire, tags, falls of slip, water, the pedal, and the wheel itself. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SplineCurve,
  Vector2,
  Vector3,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { TAU, clamp, damp, mix, smooth, wrap } from '../../core/math';
import type { Frame } from '../../core/frame';
import type { Shell } from '../../core/level';
import type { Thing, World } from '../../core/world';
import { WALK, delta, isOpen, place, wallR as wallOf } from '../../core/geometry';
import { scaleOf } from '../../rules/tuning';
import { nearer } from '../cast/scratch';
import { MIRROR } from '../../render/mirror';
import { WELL, dress, weave } from '../../render/clay';
import { ENV } from './stage';
import type { Stage } from '../../render/stage';
import { potShape } from './studio';
import { holesOf, relief } from './map';
import { Kit, thingMat, type Look } from './shapes';
import { noise, rng, seedOf } from '../../core/noise';
const {
  Fn,
  fract,
  attribute,
  cameraViewMatrix,
  modelWorldMatrix,
  cos,
  float,
  mix: tmix,
  normalize,
  normalLocal,
  pmremTexture,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any;

const wallR = (s: Shell, y: number) => (s.flat ? 0 : wallOf(s, y)),
  C = new Color(),
  D = new Color();
const wood =
    (c: number, k = 5): Look['c'] =>
    (x, y, z) =>
      C.set(c).multiplyScalar(
        0.72 + 0.4 * noise(x * 0.9 + 9, y * k + z * k * 0.8 + 30) + 0.16 * noise(x * 2, y * k * 3 + 7),
      ),
  clayC =
    (c = 0xa9592f): Look['c'] =>
    (x, y, z) =>
      C.set(c).lerp(D.set(0xd39a6c), noise(x * 1.7 + 20, y * 1.7 + z + 20) * 0.6);
const WOOD = { c: wood(0xa06a38), rough: 0.55, grain: 0.16 } as Look,
  STEEL: Look = { c: 0xb8bcc0, rough: 0.26, metal: 0.95, grain: 0.05 },
  CLAY: Look = { c: clayC(), rough: 0.8, grain: 0.5, wob: 0.12 },
  CORK: Look = { c: 0xb98a58, rough: 0.95, grain: 0.7 },
  SPONGE: Look = {
    c: (x, y, z) => C.set(0xd9a33f).multiplyScalar(0.55 + 0.6 * noise(x * 7 + 40, y * 7 + z * 6 + 40)),
    rough: 1,
    grain: 1.0,
    wob: 0.16,
  },
  ENAMEL: Look = { c: 0xe6e2d6, rough: 0.16, grain: 0.05 },
  COBALT: Look = { c: 0x0f4a8c, rough: 0.14, grain: 0.05 },
  IRON: Look = {
    c: (x, y, z) => C.set(0x3a3c40).lerp(D.set(0x7a4a2c), noise(x * 1.9 + 9, y * 2 + z * 2 + 9) ** 2 * 0.7),
    rough: 0.5,
    metal: 0.7,
    grain: 0.4,
  },
  PAPER: Look = { c: 0xe8dcc0, rough: 0.9, grain: 0.15 },
  TWINE: Look = { c: 0xc2a06a, rough: 0.95, grain: 0.2 };
const glaze = (c: number, thin = 0x9a6a44): Look => ({
  c: (_x, y) =>
    C.set(c).lerp(
      D.set(thin),
      c === 0x0d6aa6 || c === 0x1f66a0 ? 0 : 0.2 * smooth(0.35, 0, Math.abs(((y * 1.3) % 1) - 0.5) - 0.42),
    ),
  rough: 0.08,
  grain: 0.03,
});

/** Decorations by name. One unit is his height; they are the potter's, so they are big. */
const PROPS: Record<string, (k: Kit, r: () => number) => void> = {
  mug: (k) => {
    k.lathe(
      [
        [0.001, 0],
        [0.5, 0],
        [0.56, 0.08],
        [0.58, 1.1],
        [0.62, 1.16],
        [0.55, 1.14],
        [0.51, 0.3],
        [0.001, 0.22],
      ],
      ENAMEL,
    )
      .hoop(0.33, 0.075, ENAMEL, 0.62, 0.6, 0, 0, 0, -Math.PI / 2 + 0.05, Math.PI)
      .lathe(
        [
          [0.575, 1.08],
          [0.625, 1.14],
          [0.6, 1.185],
          [0.54, 1.14],
        ],
        COBALT,
      );
  },
  jar: (k, r) => {
    k.lathe(
      [
        [0.001, 0],
        [0.62, 0],
        [0.72, 0.2],
        [0.72, 1.2],
        [0.6, 1.45],
        [0.64, 1.6],
        [0.55, 1.58],
        [0.5, 1.3],
        [0.001, 1.2],
      ],
      glaze(0x9cae9c),
    );
    for (let i = 0; i < 4; i++) {
      const a = r() * 6;
      k.rod(
        0.05,
        0.075,
        2 + r(),
        i % 2 ? WOOD : { c: 0x7a2f22, rough: 0.3, grain: 0.05 },
        Math.cos(a) * 0.2,
        2 + r() * 0.3,
        Math.sin(a) * 0.15,
        (r() - 0.5) * 0.3,
        0,
        (r() - 0.5) * 0.5,
      );
    }
  },
  bucket: (k) => {
    k.lathe(
      [
        [0.001, 0],
        [0.9, 0],
        [1.2, 2],
        [1.27, 2.05],
        [1.16, 2],
        [0.95, 0.6],
      ],
      { c: 0x9aa2a6, rough: 0.35, metal: 0.8, grain: 0.15 },
    )
      .lathe(
        [
          [0.001, 1.6],
          [1.1, 1.6],
        ],
        { c: 0x7a4630, rough: 0.1, grain: 0.1 },
      )
      .hoop(1.2, 0.05, STEEL, 0, 2, 0, 0.5, 0, 0, Math.PI);
  },
  sponge: (k) => {
    k.add(new PlaneGeometry(0.001, 0.001), SPONGE);
    k.box(1.5, 0.6, 1.0, SPONGE, 0, 0.3, 0, 0, 0.3, 0);
  },
  rib: (k) => {
    k.ball(0.8, WOOD, 0, 0.55, -0.2, 1, 0.66, 0.12, 0.2);
  },
  loop: (k) => {
    k.rod(0.09, 0.12, 1.7, WOOD, 0, 0.85, 0, 0, 0, 0.2)
      .rod(0.1, 0.1, 0.25, STEEL, -0.18, 1.75, 0, 0, 0, 0.2)
      .hoop(0.27, 0.028, STEEL, -0.27, 2.12, 0, 0, 0, 0.2);
  },
  brush: (k) => {
    k.rod(0.06, 0.13, 2.2, { c: 0x6e2a1f, rough: 0.25, grain: 0.05 }, 0, 1.3, 0, 0, 0, 0.14)
      .rod(0.14, 0.14, 0.35, STEEL, -0.18, 2.5, 0, 0, 0, 0.14)
      .ball(0.2, { c: 0x4a3524, rough: 0.9, grain: 0.8 }, -0.24, 2.85, 0, 0.85, 1.7, 0.85, 0.14);
  },
  bat: (k) => {
    k.rod(1.5, 1.5, 0.22, WOOD, 0, 0.11, 0);
  },
  bowl: (k) => {
    k.add(
      potShape(2, 1.4, () => 0.5),
      glaze(0x3f8a80),
    );
  },
  vase: (k) => {
    k.add(
      potShape(3, 2.6, () => 0.6),
      glaze(0x0d6aa6),
    );
  },
  cup: (k) => {
    k.add(
      potShape(5, 0.9, () => 0.6),
      glaze(0xb57a32),
    );
  },
  spool: (k) => {
    k.rod(0.5, 0.5, 0.16, WOOD, 0, 0.08, 0).rod(0.5, 0.5, 0.16, WOOD, 0, 0.98, 0).rod(0.3, 0.3, 0.8, TWINE, 0, 0.53, 0);
    for (let i = 0; i < 7; i++)
      k.hoop(0.33, 0.055, TWINE, 0, 0.23 + i * 0.1, 0, Math.PI / 2, 0.03 * (i % 2 ? 1 : -1), 0);
  },
  offcut: (k, r) => {
    k.ball(0.45, CLAY, 0, 0.24, 0, 1 + r() * 0.5, 0.6, 0.8, r() - 0.5).ball(0.28, CLAY, 0.5, 0.15, 0.2, 1.2, 0.6, 1);
  },
  shard: (k, r) => {
    for (let i = 0; i < 3; i++)
      k.ball(
        0.6,
        glaze([0x3f8a80, 0xd9d2c0, 0x155a9c][i]),
        (i - 1) * 0.5,
        0.28,
        r() * 0.2 - 0.2,
        1,
        0.8,
        0.12,
        r() * 2,
      );
  },
};
interface Item {
  o: Group;
  t: Thing;
  s: Shell;
  tick?(w: World, f: Frame): void;
  r: number;
  reach: number;
}

export class Things {
  items: Item[] = [];
  private clock = uniform(0);
  private waters: { m: Mesh; t: Thing; s: Shell; lvl: any; face: Mesh }[] = [];
  constructor(
    private stage: Stage,
    w: World,
  ) {
    for (const t of w.things) this.make(t, w);
    this.wheel(w);
    this.scales(w);
    this.hatch(w);
    this.shutters(w);
    this.string(w);
  }
  private put(t: Thing, o: Group, tick?: Item['tick'], back = 0, reach = 3) {
    const s = this.stage,
      sh = this.shells[t.shell];
    (sh.flat ? s.scene : s.pot).add(o);
    this.items.push({ o, t, s: sh, tick, r: sh.side * (WALK - back), reach });
    return o;
  }
  private shells: Record<string, Shell> = {};
  /** On the lightest step, only what is as big as he is throws a shadow. */
  lean(on: boolean) {
    for (const i of this.items)
      i.o.traverse((m) => {
        const q = m as Mesh;
        if (!q.isMesh) return;
        const u = q.userData;
        u.casts ??= q.castShadow;
        if (!q.geometry.boundingSphere) q.geometry.computeBoundingSphere();
        q.castShadow = u.casts && (!on || q.geometry.boundingSphere!.radius > 0.95);
      });
  }
  private make(t: Thing, w: World) {
    this.shells = w.level.shells;
    const d = t.def,
      r = rng(seedOf(d.id)),
      g = new Group(),
      add = (k: Kit) => {
        const m = k.mesh();
        g.add(m);
        return m;
      };
    switch (d.kind) {
      case 'plate': {
        // a button he can weigh down: a thick dish of fired clay on a spring of rolled clay. As many dimples in its edge as it needs pinches, and each pinch on it fills one
        const W = (d.w ?? 1.4) / 2 + 0.06,
          need = d.need ?? 1,
          FIRED: Look = {
            c: (x, y, z) => C.set(0xd6a878).lerp(D.set(0xecc9a0), noise(x * 3 + 20, z * 3 + y * 9 + 20) * 0.7),
            rough: 0.5,
            grain: 0.25,
            wob: 0.012,
          },
          CREAM: Look = { c: 0xb4431c, rough: 0.35, grain: 0.15 };
        const top = add(
          new Kit()
            .lathe(
              [
                [W * 0.82, 0.37],
                [W * 0.74, 0.29],
                [W * 0.62, 0.26],
                [0.001, 0.25],
              ],
              FIRED,
              0,
              0,
              0,
              44,
            )
            .lathe(
              [
                [W * 0.985, 0.39],
                [W * 0.94, 0.42],
                [W * 0.87, 0.415],
                [W * 0.82, 0.37],
              ],
              CREAM,
              0,
              0,
              0,
              44,
            )
            .lathe(
              [
                [0.001, 0.1],
                [W * 0.93, 0.1],
                [W * 0.99, 0.15],
                [W, 0.34],
                [W * 0.985, 0.39],
              ],
              FIRED,
              0,
              0,
              0,
              44,
            ),
        );
        const coil = new Kit();
        for (let i = 0; i < 2; i++)
          coil.hoop(
            W * (0.84 - 0.03 * i),
            0.065,
            CLAY,
            0.02 * i,
            0.05 + i * 0.1,
            0.02,
            Math.PI / 2 + 0.03 * (i ? 1 : -1),
            0,
            0,
          );
        const p = add(coil);
        const spot = (i: number) => (i - (need - 1) / 2) * 0.36,
          dots = new Kit(),
          fills: Mesh[] = [];
        for (let i = 0; i < need; i++) {
          const q = spot(i);
          dots.ball(
            0.098,
            { c: 0x43180c, rough: 0.9 },
            Math.sin(q) * (W - 0.02),
            0.245,
            Math.cos(q) * (W - 0.02),
            1,
            0.95,
            0.5,
          );
          const m = new Kit()
            .ball(0.1, { c: 0x86b80e, rough: 0.55, grain: 0.3, wob: 0.02 }, 0, 0, 0, 1, 0.92, 0.6)
            .mesh();
          m.position.set(Math.sin(q) * (W + 0.01), 0.245, Math.cos(q) * (W + 0.01));
          m.rotation.y = q;
          m.castShadow = false;
          m.scale.setScalar(0.001);
          top.add(m);
          fills.push(m);
        }
        const rings = new Kit();
        for (let i = 0; i < need; i++) {
          const q = spot(i);
          rings.hoop(0.112, 0.022, CREAM, Math.sin(q) * (W + 0.002), 0.245, Math.cos(q) * (W + 0.002), 0, q, 0);
        }
        top.add(dots.mesh(), rings.mesh());
        let on = 0,
          v = 0;
        this.put(t, g, (_w, f) => {
          const n = Number(t.data.load ?? t.data.weight ?? 0),
            of = Math.max(1, Number(t.data.need ?? need)),
            want = clamp(Math.floor(n + 0.01) / of, 0, 1),
            dt = Math.min(f.dt, 0.05);
          v += ((want - on) * 190 - v * 15) * dt;
          on = f.dt ? on + v * dt : want;
          top.position.y = -0.2 * on;
          p.scale.set(1 + 0.05 * on, Math.max(0.12, 1 - 0.8 * on), 1 + 0.05 * on);
          const stays = Number(t.data.stays ?? n),
            twos = Math.floor(f.t * 12) / 12;
          fills.forEach((m, i) => {
            const s1 = m.scale.x,
              to =
                stays > i + 0.01
                  ? 1
                  : n > i + 0.01
                    ? 0.52 + 0.14 * Math.sin(twos * 5.5 - i * 0.9) /* that is only him: it goes when he goes */
                    : 0.001;
            m.scale.setScalar(f.dt ? damp(s1, to, 12, f.dt) : to);
          });
        });
        break;
      }
      case 'sponge': {
        const m = add(new Kit().add(sponge(1.42, 0.46, 1.15), SPONGE, 0, 0.22, 0, 0, 0.1, 0));
        this.put(t, g, () => {
          const q = t.t,
            k = (q < 1.2 ? -0.5 * Math.exp(-q * 5) * Math.cos(q * 26) : 0) - t.on * 0.5;
          m.scale.set(1 - k * 0.45, 1 + k, 1 - k * 0.45);
        });
        t.t = 9;
        break;
      }
      case 'needle': {
        const k = new Kit()
          .ball(0.42, CLAY, 0, 0.1, 0, 1.25, 0.65, 1)
          .rod(0.15, 0.12, 0.5, CORK, 0, 0.42, 0)
          .add(cone(0.05, 1.05), STEEL, 0, 1.15, 0);
        add(k);
        this.put(t, g, (_w, f) => {
          g.rotation.z = 0.1 * Math.sin(seedOf(d.id)) + 0.012 * Math.sin(f.t * 21) * Math.max(0, Math.sin(f.t * 0.9));
        });
        break;
      }
      case 'wire':
        this.wire(t);
        break;
      case 'check': {
        // a paper tag on a stick, as potters mark their batches. Once he has been here it carries his thumb, and nobody else's colour.
        add(new Kit().ball(0.3, CLAY, 0, 0.02, 0, 1.2, 0.6, 1).rod(0.055, 0.045, 1.7, WOOD, 0, 0.85, 0, 0, 0, -0.06));
        const tag = new Group();
        tag.position.set(0.05, 1.62, 0.07);
        g.add(tag);
        tag.add(
          new Kit()
            .rod(0.012, 0.012, 0.2, TWINE, 0, -0.08, 0)
            .add(tagShape(), PAPER, 0, -0.52, 0)
            .hoop(0.045, 0.014, { c: 0x9a5a3a, rough: 0.8 }, 0, -0.26, 0.012)
            .mesh(),
        );
        const mark = new Kit()
          .ball(
            0.15,
            {
              c: (x, y) =>
                C.set(0xacc202).multiplyScalar(0.7 + 0.45 * (0.5 + 0.5 * Math.cos(Math.hypot(x, y * 0.75) * 95))),
              rough: 0.55,
              grain: 0.2,
            },
            0,
            0,
            0,
            1,
            1.28,
            0.14,
          )
          .mesh();
        mark.position.set(0.01, -0.6, 0.015);
        mark.rotation.z = 0.25;
        tag.add(mark);
        let on = 0,
          at = -9;
        this.put(
          t,
          g,
          (w, f) => {
            const here =
              Math.abs(w.check.y - t.y) < 0.02 && Math.abs(w.check.u - t.u) < 1e-3 && w.check.shell === t.shell;
            if (here && !g.userData.on) {
              g.userData.on = true;
              at = f.t;
            }
            on = damp(on, g.userData.on ? 1 : 0, 9, f.dt || 1);
            mark.scale.setScalar(Math.max(0.001, on));
            mark.visible = on > 0.02;
            const q = f.t - at;
            tag.rotation.z =
              0.05 * Math.sin(f.t * 1.3 + t.u) + (q < 3 ? 0.7 * Math.exp(-q * 1.8) * Math.sin(q * 9) : 0);
          },
          0.17,
        );
        break;
      } /* far enough from the wall that no drawing on it can shine through the paper */
      case 'pedal': {
        // the kick wheel's treadle: a cast plate on a bar, and the rod that goes up to the wheel
        add(
          new Kit()
            .box(5.2, 0.35, 0.5, IRON, 0, 0.18, -0.9)
            .box(0.35, 0.9, 0.5, IRON, -2.5, 0.45, -0.9)
            .box(0.35, 0.9, 0.5, IRON, 2.5, 0.45, -0.9),
        );
        const k = new Kit().box(4.4, 0.26, 2.3, IRON, 0, 0, 0.55);
        for (let i = 0; i < 7; i++) k.box(0.13, 0.1, 1.9, IRON, -1.8 + i * 0.6, 0.15, 0.55);
        const plate = add(k);
        const rod = add(new Kit().rod(0.12, 0.12, 13, IRON, 2.35, 7, -0.6));
        // on a plank behind the treadle somebody has drawn round the three who belong there, the way tools are drawn on a tool board: an empty outline is a place to stand
        const board = new Group(),
          chalk = new MeshStandardNodeMaterial(),
          marks: Record<string, { o: Group; fill: Mesh; on: number; v: number }> = {};
        {
          const g1: any = (texture(weave(), positionLocal.xy.add(positionLocal.z).mul(0.9)) as any).w;
          chalk.colorNode = vec4(vec3(0.93, 0.92, 0.88).mul(g1.mul(0.4).add(0.75)), 1);
          chalk.roughnessNode = float(1);
          chalk.emissiveNode = vec3(0.3, 0.29, 0.27).mul(g1.mul(0.7).add(0.55));
        } // chalk throws back what light there is: it has to be read in the dark
        board.add(
          new Kit().box(3.7, 1.9, 0.12, { c: wood(0x3a2114, 3), rough: 0.7, grain: 0.3 }, 0, 1.75, -0.62).mesh(),
        );
        const BLANK: Look = { c: 0xffffff },
          drawn = (q: Kit) => {
            const m = q.mesh();
            m.material = chalk;
            m.castShadow = false;
            return m;
          };
        for (const id in WHO) {
          const p = WHO[id](),
            o = new Group(),
            line = new Kit(),
            low = new Kit(),
            n = p.length;
          for (let i = 0; i < n; i++) {
            const A = p[i],
              B = p[(i + 1) % n],
              dx = B.x - A.x,
              dy = B.y - A.y;
            line
              .add(
                new CylinderGeometry(0.042, 0.042, Math.hypot(dx, dy), 8, 1, true),
                BLANK,
                (A.x + B.x) / 2,
                (A.y + B.y) / 2,
                0,
                0,
                0,
                Math.atan2(-dx, dy),
              )
              .add(...crumb(0.042, BLANK, A.x, A.y, 0));
          }
          low.hoop(0.34, 0.036, BLANK, 0, 0, 0, Math.PI / 2, 0, 0);
          if (id === 'cutout') low.hoop(0.2, 0.03, BLANK, 0, 0, 0, Math.PI / 2, 0, 0);
          const foot = drawn(low);
          foot.scale.set(1.15, 1, id === 'cutout' ? 0.35 : 0.8);
          foot.position.set(0, -0.92 + 0.78, 1.0);
          const f0 = new Mesh(
            new ExtrudeGeometry(new Shape(p.map((q) => new Vector2(q.x * 0.84, 0.05 + q.y * 0.9))), {
              depth: 0.02,
              bevelEnabled: true,
              bevelSize: 0.045,
              bevelThickness: 0.07,
              bevelSegments: 4,
              curveSegments: 6,
            }),
            limeMat(),
          );
          f0.position.z = -0.03;
          f0.receiveShadow = true;
          o.position.set(0, 0.92, -0.52);
          o.add(drawn(line), foot, f0);
          board.add(o);
          marks[id] = { o, fill: f0, on: -1, v: 0 };
        }
        // whoever has found her place has it filled, pressed full of his clay with his own thumb. The story says who (data.filled); if it does not, it is everybody who is here
        g.add(board);
        let on = 0;
        this.put(
          t,
          g,
          (w, f) => {
            const all = ['crust', 'cutout', 'slice'],
              gone = (t.data.missing as string[] | undefined) ?? all.filter((id) => !w.friends.includes(id)),
              full = (t.data.filled as string[] | undefined) ?? all.filter((id) => !gone.includes(id)),
              order = [...w.friends, ...all].filter((id, i, a) => marks[id] && a.indexOf(id) === i),
              dt = Math.min(f.dt, 0.05);
            order.forEach((id, k) => {
              const q = marks[id],
                to = full.includes(id) ? 1 : 0;
              q.o.position.x = -1.1 + k * 1.1;
              if (q.on < 0 || !f.dt) {
                q.on = to;
                q.v = 0;
              } else {
                q.v += ((to - q.on) * 130 - q.v * 14) * dt;
                q.on = Math.max(0, q.on + q.v * dt);
              }
              q.fill.visible = q.on > 0.02;
              q.fill.scale.set(
                0.55 + 0.45 * Math.min(1.1, q.on),
                0.55 + 0.45 * Math.min(1.1, q.on),
                Math.max(0.05, q.on),
              );
            });
            on = damp(on, t.on, 12, f.dt);
            plate.position.y = 0.21;
            board.position.y = -0.41;
            plate.rotation.x = 0.1 * on;
            rod.position.y = -0.35 * on;
          },
          0,
          9,
        );
        break;
      }
      case 'slip':
        this.slip(t, w);
        break;
      case 'water':
        this.water(t);
        break;
      case 'prop': {
        if (d.model === 'mirror-vase') {
          this.looking(t);
          break;
        }
        if (d.model === 'moonbeam') {
          this.beam(t);
          break;
        }
        const k = new Kit(),
          f = PROPS[d.model ?? ''] ?? PROPS.offcut;
        if (d.model === 'handle') {
          this.ear(t);
          break;
        }
        f(k, r);
        const m = add(k);
        m.scale.setScalar(d.s ?? 1);
        m.rotation.y = d.turn ?? (r() - 0.5) * 0.8;
        m.geometry.computeBoundingBox();
        const B = m.geometry.boundingBox!,
          deep = Math.max(B.max.z, B.max.x * 0.5) * (d.s ?? 1);
        this.put(t, g, undefined, Math.max(0.3, deep - 0.28), 4);
        break;
      }
    }
  }
  /** The cutting wire. It is let into the wall along a deep groove, and somebody we do not see draws it out by its toggle and saws: two bright taut strands that meet where it cuts, at knee height. */
  private wire(t: Thing) {
    const d = t.def,
      s = this.shells[d.shell],
      at = 0.55,
      y = d.y + at,
      R = wallR(s, y),
      span = (d as { span?: number }).span ?? 0.5,
      P = (d as { period?: number }).period ?? 4,
      reach = span + 0.34 / R,
      now = uniform(0),
      clk = this.clock,
      RAW: Look = { c: clayC(0xc07a4a), rough: 0.85, grain: 0.6, wob: 0.05 };
    const spot = (u: number, up: number, out: number): [number, number, number] => {
        const a = u * s.side,
          r = R + s.side * (relief(a, up, s.id) + out);
        return [Math.sin(a) * r, up, Math.cos(a) * r];
      },
      face = (u: number) => u * s.side + (s.side < 0 ? Math.PI : 0);
    // the groove: black at the bottom of it, a sharp lip above, and below it the clay that was pushed out and hangs there
    const k = new Kit(),
      n = Math.ceil((2 * reach * R) / 0.13),
      wide = (2 * reach * R) / n;
    for (let i = 0; i <= n; i++) {
      const q = (i / n) * 2 - 1,
        u = d.u + q * reach,
        e = Math.sqrt(Math.max(0, 1 - q * q)) * 0.7 + 0.3,
        ry = face(u);
      k.add(new PlaneGeometry(wide * 1.06, 0.17 * e), { c: 0x1c0b06, rough: 1 }, ...spot(u, y, 0.02), 0, ry, 0).add(
        new PlaneGeometry(wide * 1.06, 0.1 * e),
        { c: 0x020101, rough: 1 },
        ...spot(u, y + 0.02, 0.025),
        0,
        ry,
        0,
      );
    }
    const lips = new Kit(),
      L = Math.ceil((2 * reach * R) / 0.2);
    for (let i = 0; i < L; i++) {
      const q = ((i + 0.5) / L) * 2 - 1,
        u = d.u + q * reach,
        e = Math.sqrt(Math.max(0, 1 - q * q)) * 0.7 + 0.3,
        h = r01(i + 3),
        g = Math.abs(r01(i * 5 + 2));
      lips.add(
        ...crumb(
          0.12,
          RAW,
          ...spot(u, y - 0.12 * e - 0.05 - 0.05 * g, 0.0),
          1.7 + 0.5 * g,
          0.55 + 0.35 * g,
          0.7,
          0.25 * h,
        ),
      );
      if (g > 0.35) lips.add(...crumb(0.1, RAW, ...spot(u, y + 0.115 * e, -0.02), 2.1, 0.35, 0.6, 0.1 * h));
    }
    const slit = new Group(),
      groove = k.mesh(),
      gm = thingMat().clone() as MeshStandardNodeMaterial;
    nearer(gm, 0.36);
    /* it is cut through whatever is drawn there */ groove.material = gm;
    groove.castShadow = false;
    slit.add(groove, lips.mesh());
    slit.userData.free = true;
    // the wire itself: bright steel, and a flash that runs along it from end to end
    const M = new MeshStandardNodeMaterial(),
      along: any = varying(attribute('along', 'float')),
      run = fract(clk.mul(0.75)).mul(1.5).sub(0.25),
      hot = along.sub(run).mul(9).pow(2).negate().exp();
    M.colorNode = vec4(0.82, 0.86, 0.9, 1);
    M.metalnessNode = float(0.85);
    M.roughnessNode = float(0.22);
    M.emissiveNode = vec3(0.2, 0.22, 0.24).add(vec3(1.7, 1.45, 1.3).mul(hot));
    const strand = (second: boolean) => {
        const g = new CylinderGeometry(0.036, 0.036, 1, 8, 1, true).translate(0, 0.5, 0),
          p = g.getAttribute('position'),
          a = new Float32Array(p.count);
        for (let i = 0; i < p.count; i++) a[i] = second ? 1 - p.getY(i) / 2 : p.getY(i) / 2;
        g.setAttribute('along', new BufferAttribute(a, 1));
        const m = new Mesh(g, M);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        slit.add(m);
        return m;
      },
      one = strand(false),
      two = strand(true);
    const grip = new Kit()
      .rod(0.095, 0.095, 0.56, WOOD, 0, 0, 0.05, 0, 0, Math.PI / 2)
      .ball(0.095, WOOD, -0.28, 0, 0.05, 0.7, 1, 1)
      .ball(0.095, WOOD, 0.28, 0, 0.05, 0.7, 1, 1);
    for (const x of [-0.05, 0, 0.05]) grip.hoop(0.108, 0.02, STEEL, x, 0, 0.05, 0, Math.PI / 2, 0);
    const hand = grip.mesh();
    hand.castShadow = true;
    slit.add(hand);
    const pins = new Kit();
    for (const q of [-1, 1]) {
      const u = d.u + q * (reach + 0.06 / R);
      for (let i = 0; i < 4; i++) pins.add(...crumb(0.17 - i * 0.026, RAW, ...spot(u, y, 0.02 + i * 0.11)));
      pins.hoop(0.06, 0.02, STEEL, ...spot(u - (q * 0.05) / R, y, 0.42), Math.PI / 2, 0, 0);
    }
    slit.add(pins.mesh());
    // and crumbs fall out of it wherever it has just been
    const CR = 14,
      cp: number[] = [],
      cn: number[] = [],
      cs: number[] = [],
      ix: number[] = [];
    for (let i = 0; i < CR; i++) {
      const g = new IcosahedronGeometry(0.03 + 0.03 * Math.abs(r01(i + 9)), 0),
        p = g.getAttribute('position'),
        m = g.getAttribute('normal');
      for (let j = 0; j < p.count; j++) {
        ix.push(cp.length / 3);
        cp.push(p.getX(j), p.getY(j), p.getZ(j));
        cn.push(m.getX(j), m.getY(j), m.getZ(j));
        cs.push(i / CR, Math.abs(r01(i * 7 + 1)), r01(i * 3 + 5));
      }
    }
    const cg = new BufferGeometry();
    cg.setAttribute('position', new BufferAttribute(new Float32Array(cp), 3));
    cg.setAttribute('normal', new BufferAttribute(new Float32Array(cn), 3));
    cg.setAttribute('seed', new BufferAttribute(new Float32Array(cs), 3));
    cg.setIndex(ix);
    const cm = new MeshStandardNodeMaterial(),
      sd: any = attribute('seed', 'vec3'),
      age = fract(now.mul(1.15).add(sd.x)).mul(0.87).toVar(),
      was = now.sub(age),
      cu = float(d.u)
        .add(sin(was.div(P).mul(TAU)).mul(span))
        .add(sd.z.mul(0.02))
        .mul(s.side),
      cr = float(R).add(
        float(0.1)
          .add(age.mul(sd.y.mul(0.7).add(0.15)))
          .mul(s.side),
      ),
      fall = float(at - 0.06)
        .sub(age.mul(age).mul(sd.y.mul(1.4).add(1.3)))
        .max(0.03);
    cm.colorNode = vec4(0.5, 0.25, 0.12, 1);
    cm.roughnessNode = float(0.9);
    cm.positionNode = vec3(sin(cu).mul(cr), float(d.y).add(fall), cos(cu).mul(cr)).add(
      positionGeometry.mul(smoothstep(0.87, 0.7, age)),
    );
    const crumbs = new Mesh(cg, cm);
    crumbs.frustumCulled = false;
    crumbs.receiveShadow = true;
    slit.add(crumbs);
    const A = new Vector3(),
      B = new Vector3(),
      H = new Vector3(),
      dir = new Vector3(),
      Y = new Vector3(0, 1, 0),
      pull = (m: Mesh, a: Vector3, b: Vector3) => {
        dir.subVectors(b, a);
        const l = dir.length();
        m.position.copy(a);
        m.scale.set(1, l, 1);
        m.quaternion.setFromUnitVectors(Y, dir.divideScalar(l || 1));
      };
    this.put(
      t,
      slit,
      (w, f) => {
        const du = d.group ? (w.groups[d.group]?.du ?? 0) : 0,
          dy = d.group ? (w.groups[d.group]?.dy ?? 0) : 0;
        slit.position.y = dy;
        slit.rotation.y = du * s.side;
        now.value = w.t;
        const u = t.u - du,
          hum = 0.012 * Math.sin(f.t * 57);
        A.set(...spot(d.u - reach, y, 0.42));
        B.set(...spot(d.u + reach, y, 0.42));
        const a = u * s.side,
          r = R + s.side * WALK;
        H.set(Math.sin(a) * r, y + hum, Math.cos(a) * r);
        pull(one, A, H);
        pull(two, B, H);
        hand.position.copy(H);
        hand.rotation.set(0, face(u), 0.05 * Math.sin(f.t * 31));
      },
      0,
      4,
    );
  }
  /** A great ear of a handle, standing out from the side of the pot from y to y1. It thins away where it would hide him. */
  private ear(t: Thing) {
    const d = t.def,
      s = this.shells[d.shell],
      y0 = d.y,
      y1 = d.y1 ?? d.y + 9,
      N = 46,
      K = 16,
      pos: number[] = [],
      idx: number[] = [],
      nor: number[] = [],
      clay: number[] = [],
      occ: number[] = [],
      out = d.w ?? 3.4,
      P = (i: number, j: number, v: Vector3) => {
        const q = i / N,
          w = (j / K) * TAU,
          a = d.u * s.side,
          bow = Math.pow(Math.sin(Math.min(1, q * 1.02 + 0.0) * Math.PI), 0.62),
          y = mix(y0, y1, q) + 0.9 * Math.sin(q * Math.PI) * (1 - q),
          r = wallR(s, clamp(y, y0, y1)) - 0.25 + out * bow,
          thin = 0.36 + 0.3 * (1 - bow),
          wide = 0.95 + 0.55 * (1 - bow),
          c = Math.cos(w),
          n = Math.sin(w),
          rib = 0.09 * Math.cos(c * 8.5) * (n > 0 ? 1 : 0.4),
          side = c * wide,
          dr = (Math.sign(n) * Math.pow(Math.abs(n), 0.7) * thin + rib) * bow,
          dy = n * thin * (1 - bow) * (q < 0.5 ? -1 : 1);
        return v.set(
          (r + dr) * Math.sin(a) + side * Math.cos(a),
          y + dy + 0.06 * (noise(i * 0.5, j * 0.6) - 0.5),
          (r + dr) * Math.cos(a) - side * Math.sin(a),
        );
      };
    const A = new Vector3(),
      B = new Vector3(),
      E = new Vector3(),
      F = new Vector3(),
      V = new Vector3();
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= K; j++) {
        P(i, j, V);
        pos.push(V.x, V.y, V.z);
        P(Math.max(0, i - 1), j, A);
        P(Math.min(N, i + 1), j, B);
        P(i, j - 1, E);
        P(i, j + 1, F);
        B.sub(A);
        F.sub(E);
        B.cross(F).normalize();
        nor.push(-B.x, -B.y, -B.z);
        clay.push(0, 0, 0, 0);
        occ.push(1);
        if (i < N && j < K) {
          const q = i * (K + 1) + j;
          idx.push(q, q + K + 1, q + 1, q + 1, q + K + 1, q + K + 2);
        }
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setIndex(idx);
    const m = new MeshStandardNodeMaterial(),
      n = varying(attribute('normal', 'vec3')),
      a = d.u * s.side,
      T = vec3(Math.cos(a), 0, -Math.sin(a)),
      B3 = normalize(TSL.cross(n, T) as any),
      hide = uniform(0);
    m.side = 2;
    dress(m, {
      N: normalize(n),
      T,
      B: B3,
      at: vec2(positionLocal.x.mul(Math.cos(a)).sub(positionLocal.z.mul(Math.sin(a))), positionLocal.y),
      slope: vec2(0),
      cav: float(0),
      tone: float(0),
      occ: float(1),
      state: vec4(0),
    });
    const dots = (TSL as any).fract(
      (TSL as any).sin((TSL as any).dot((TSL as any).screenCoordinate.xy.floor(), vec2(12.9898, 78.233))).mul(43758.5),
    );
    m.opacityNode = (TSL as any).select(dots.greaterThan(hide), 1, 0);
    m.alphaTest = 0.5;
    const mesh = new Mesh(g, m),
      o = new Group();
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    o.add(mesh);
    o.userData.free = true;
    this.put(
      t,
      o,
      (_w, f) => {
        hide.value = smooth(1.0, 0.62, Math.abs(wrap(a - f.cam.a)));
        mesh.visible = hide.value < 0.99;
      },
      0,
      20,
    );
  }
  /** The finished vase he sees himself in: black glaze, clear as a mirror. Every bit of it looks along its own reflected ray for him, and finds him as the vase sees him (../mirror.ts). */
  private looking(t: Thing) {
    const d = t.def,
      sc = d.s ?? 1,
      g = new LatheGeometry(
        round(
          (
            [
              [0.001, 0],
              [0.5, 0],
              [0.56, 0.06],
              [0.78, 0.45],
              [0.92, 0.9],
              [0.93, 1.25],
              [0.8, 1.65],
              [0.56, 1.98],
              [0.38, 2.2],
              [0.33, 2.42],
              [0.36, 2.6],
              [0.46, 2.72],
              [0.44, 2.75],
              [0.33, 2.66],
              [0.28, 2.4],
            ] as [number, number][]
          ).map(([x, y]) => new Vector2(x, y)),
        ),
        56,
      ),
      m = new MeshStandardNodeMaterial();
    const T: any = TSL,
      y = positionLocal.y,
      thin = smoothstep(2.35, 2.7, y).add(smoothstep(0.16, 0.02, y)),
      P = T.positionWorld,
      N = normalize(T.normalWorld),
      I = normalize(P.sub(T.cameraPosition)),
      D: any = MIRROR.dir,
      H = normalize(D.sub(I));
    m.colorNode = vec4(tmix(vec3(0.011, 0.012, 0.02), vec3(0.3, 0.12, 0.03), thin.clamp(0, 1)), 1);
    m.roughnessNode = float(0.045);
    // a round vase makes everybody very thin. This one is a little kinder: its glaze is flatter where he looks into it
    const n = normalize(vec3(tmix(N.x, H.x, 0.6), tmix(N.y, H.y, 0.3), tmix(N.z, H.z, 0.6))),
      R = T.reflect(I, n),
      far = T.dot((MIRROR.him as any).sub(P), D).div(T.dot(R, D).max(0.05)),
      at = P.add(R.mul(far))
        .sub(MIRROR.him as any)
        .toVar(),
      p = vec2(T.dot(at, MIRROR.right as any), at.y)
        .div(MIRROR.half as any)
        .toVar(),
      q = vec2(p.x.mul(0.5).add(0.5), p.y.mul(-0.5).add(0.5)),
      inside = T.step(p.abs().x, 0.99)
        .mul(T.step(p.abs().y, 0.99))
        .mul(T.step(0.06, T.dot(R, D)))
        .mul(MIRROR.on as any);
    const see = texture(MIRROR.film.texture, q).mul(inside),
      facing = T.dot(N, I).abs();
    m.emissiveNode = see.rgb.mul(facing.oneMinus().mul(0.35).add(0.5)).mul(thin.clamp(0, 1).oneMinus());
    const mesh = new Mesh(g, m),
      o = new Group();
    mesh.scale.setScalar(sc);
    mesh.castShadow = mesh.receiveShadow = true;
    o.add(mesh);
    this.put(t, o, undefined, 0.45, 5);
  }
  /** Where the moon looks straight down into the pot: a pale shaft standing in the dark, and its spot on the ground. */
  private beam(t: Thing) {
    const m = new MeshBasicNodeMaterial(),
      p: any = positionLocal,
      H = 17,
      clk = this.clock,
      x = p.x.sub(p.y.mul(0.06)).div(p.y.mul(0.035).add(0.95)),
      dust = sin(p.y.mul(0.8).add(x.mul(3)).sub(clk.mul(0.25)))
        .mul(0.12)
        .add(sin(x.mul(5).add(sin(p.y.mul(0.4).add(clk.mul(0.1))).mul(1.3))).mul(0.14))
        .add(0.8);
    m.transparent = true;
    m.depthWrite = false;
    m.blending = AdditiveBlending;
    m.side = 2;
    m.fragmentNode = vec4(
      vec3(0.062, 0.105, 0.155)
        .mul(smoothstep(1.25, 0, x.abs()))
        .mul(dust)
        .mul(smoothstep(H, 3, p.y))
        .mul(smoothstep(-0.2, 1.5, p.y).mul(0.6).add(0.4)),
      1,
    );
    const shaft = new Mesh(new PlaneGeometry(5, H, 1, 1).translate(0.5, H / 2, 0), m),
      spotM = new MeshBasicNodeMaterial(),
      q: any = positionLocal;
    spotM.transparent = true;
    spotM.depthWrite = false;
    spotM.blending = AdditiveBlending;
    spotM.fragmentNode = vec4(vec3(0.07, 0.115, 0.165).mul(smoothstep(1.15, 0.3, vec2(q.x, q.z.mul(1.5)).length())), 1);
    const spot = new Mesh(new PlaneGeometry(2.6, 1.8).rotateX(-Math.PI / 2).translate(0, 0.05, 0), spotM),
      o = new Group();
    shaft.renderOrder = 4;
    spot.renderOrder = 4;
    o.add(shaft, spot);
    this.put(t, o, undefined, 0.15, H);
  }
  /** Liquid clay creeping down the wall: folds that travel, a thick shining skin, a fat lower edge. */
  private slip(t: Thing, w: World) {
    const d = t.def,
      s = this.shells[d.shell],
      y1 = d.y1 ?? 0,
      W = d.w ?? 1,
      H = d.y - y1,
      NX = 20,
      NY = Math.max(8, Math.ceil(H / 0.16)),
      g = new PlaneGeometry(2, 1, NX, NY),
      p = g.getAttribute('position') as BufferAttribute,
      R0 = wallR(s, d.y),
      a0 = d.u * s.side,
      sd = seedOf(d.id) % 100,
      base = new Float32Array(p.count * 4);
    // where there is a hole behind it, it spreads into a curtain and hangs clear of the rim: only somebody curious finds out
    const behind = holesOf(w.level, s).filter((q) => q.y > y1 && q.y < d.y && Math.abs(delta(s, q.u, d.u)) * R0 < 1.2),
      veil = (y: number) =>
        behind.reduce((m, q) => Math.max(m, smooth(q.y - 0.25, q.y + 0.35, y) * smooth(q.y + 2.75, q.y + 1.7, y)), 0);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        v = p.getY(i) + 0.5,
        y = y1 + v * H,
        hang = veil(y),
        ww =
          (1 + 0.8 * behind.reduce((m, q) => Math.max(m, smooth(q.y - 0.3, q.y + 0.2, y)), 0)) *
          (W / 2) *
          (0.82 + 0.4 * noise(y * 0.6, sd) + 0.35 * smooth(0.12, 0, v) - 0.25 * smooth(0.9, 1, v)),
        a = a0 + (x * ww * s.side) / R0;
      base.set([x, y, a, 0], i * 4);
      const r =
        wallR(s, y) +
        s.side *
          Math.max(
            relief(a, y, s.id),
            hang *
              (0.06 + 0.32 * behind.reduce((m, q) => Math.max(m, smooth(q.y + 0.95, q.y + 1.75, y)), 0) - 0.05 * x * x),
          );
      p.setXYZ(i, a, y, r);
    }
    g.setAttribute('flow', new BufferAttribute(base, 4));
    const m = new MeshStandardNodeMaterial(),
      q: any = positionGeometry,
      fl: any = attribute('flow', 'vec4'),
      fx: any = varying(fl),
      clk = this.clock,
      wv = weave();
    // thin threads and fat tongues, each running at its own pace; where there is no slip the skin dips under the wall and is gone
    const thick = (x: any, y: any) => {
      // a smooth heavy sheet: a bead along each edge, a few rivulets that never leave their beds, and slow waves with a steep front
      const n = texture(wv, vec2(x.mul(W * 0.13).add(sd), y.mul(0.014).add(clk.mul(0.004)))).level(0).w,
        ax = x.abs(),
        e = smoothstep(1, 0.55, ax.add(n.sub(0.4).mul(0.12))),
        bead = ax.sub(0.62).div(0.2).pow(2).negate().exp(),
        foot = smoothstep(y1 + 0.9, y1 + 0.1, y),
        t = y.mul(0.62).add(clk.mul(0.55)).add(n.mul(1.1)).add(x.mul(x).mul(-0.35)),
        f = fract(t),
        wave = smoothstep(0, 0.16, f).mul(smoothstep(1, 0.16, f));
      return e
        .mul(float(0.07).add(n.sub(0.4).max(0).mul(0.34)).add(bead.mul(0.05)).add(wave.mul(0.045)).add(foot.mul(0.16)))
        .sub(0.03);
    };
    m.positionNode = Fn(() => {
      const r = q.z.add(thick(fl.x, fl.y).mul(s.side));
      return vec3(r.mul(sin(q.x)), q.y, r.mul(cos(q.x)));
    })();
    const e = 0.04,
      th = thick(fx.x, fx.y).toVar(),
      dx = thick(fx.x.add(e), fx.y)
        .sub(thick(fx.x.sub(e), fx.y))
        .div(e * W),
      dy = thick(fx.x, fx.y.add(e))
        .sub(thick(fx.x, fx.y.sub(e)))
        .div(2 * e),
      T = vec3(cos(fx.z), 0, sin(fx.z).negate()).mul(s.side),
      N = vec3(sin(fx.z), 0, cos(fx.z)).mul(s.side),
      n = normalize(N.sub(T.mul(dx.clamp(-0.95, 0.95))).sub(vec3(0, dy.clamp(-1.2, 1.2), 0)));
    m.normalNode = cameraViewMatrix.transformDirection(modelWorldMatrix.transformDirection(n));
    m.colorNode = vec4(
      tmix(
        vec3(0.075, 0.03, 0.017),
        vec3(0.27, 0.135, 0.08),
        smoothstep(0.42, 0.66, texture(wv, vec2(fx.x.mul(W * 0.35).add(sd), fx.y.mul(0.035).add(clk.mul(0.02)))).w).mul(
          0.8,
        ),
      )
        .mul(1.0)
        .mul(s.side < 0 ? vec3(0.8, 1.5, 2.4) : vec3(1)),
      1,
    );
    m.roughnessNode = tmix(float(0.1), float(0.2), smoothstep(0.02, 0.2, th));
    m.maskNode = th.greaterThan(-0.008);
    m.side = 2;
    m.envNode = pmremTexture(s.side < 0 ? ENV.well : ENV.room).mul(1.5);
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    const o = new Group();
    o.add(mesh);
    o.userData.free = true;
    this.put(t, o, undefined, 0, H + 3);
  }
  /** Black water at the bottom of the pot, with the round moonlit opening lying in it. */
  private water(t: Thing) {
    const s = this.shells[t.def.shell],
      g = new BufferGeometry(),
      N = 64,
      K = 10,
      pos: number[] = [],
      idx: number[] = [];
    for (let k = 0; k <= K; k++)
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU,
          r = k / K;
        pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
        if (k < K && i < N) {
          const q = k * (N + 1) + i;
          idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
        }
      }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute(
      'normal',
      new BufferAttribute(
        Float32Array.from(pos, (_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setIndex(idx);
    const m = new MeshStandardNodeMaterial(),
      lvl = uniform(wallR(s, t.y)),
      p: any = positionGeometry,
      x = varying(p.x.mul(lvl)),
      z = varying(p.z.mul(lvl)),
      clk = this.clock;
    m.positionNode = vec3(p.x.mul(lvl.add(0.25)), 0, p.z.mul(lvl.add(0.25)));
    const w1 = sin(
        x
          .mul(1.7)
          .add(clk.mul(0.7))
          .add(sin(z.mul(1.1).sub(clk.mul(0.4)))),
      ),
      w2 = sin(z.mul(2.3).sub(clk.mul(0.9)).add(x.mul(0.8))),
      n = normalize(vec3(w1.mul(0.02).add(w2.mul(0.012)), 1, w2.mul(0.022).add(w1.mul(0.01))));
    m.normalNode = (TSL as any).cameraViewMatrix.transformDirection(
      (TSL as any).modelWorldMatrix.transformDirection(n),
    );
    m.colorNode = vec4(0.006, 0.008, 0.012, 1);
    m.roughnessNode = float(0.05);
    m.envNode = pmremTexture(ENV.well);
    const rad = x.mul(x).add(z.mul(z)).sqrt().div(lvl),
      wob = w1.mul(0.06).add(w2.mul(0.05));
    m.emissiveNode = vec3(0.012, 0.022, 0.032)
      .mul(smoothstep(0.86, 0.99, sin(x.mul(1.9).add(w2.mul(1.4))).mul(sin(z.mul(4.2).add(w1.mul(1.8))).abs())))
      .add(
        vec3(0.004, 0.007, 0.011)
          .mul(smoothstep(0.35, 1.0, rad.add(wob)))
          .mul(smoothstep(1.02, 0.9, rad).mul(0.6).add(0.4)),
      )
      .add(
        vec3(0.022, 0.04, 0.06).mul(
          smoothstep(0.42, 0.22, vec2(x.sub(0.3), z.add(0.5).mul(0.7)).length().div(lvl).add(wob)),
        ),
      ); // the wall stands in it upside down, and the sky lies in the middle
    // toward us, where the pot is cut open, it thins away: there we look through the skin of it, down at the bottom
    m.transparent = true;
    m.depthWrite = false;
    {
      const far = x
        .mul(sin(WELL.a))
        .add(z.mul(cos(WELL.a)))
        .sub(lvl.mul(CUT))
        .add(w1.mul(0.22))
        .add(w2.mul(0.16))
        .sub(0.2)
        .toVar();
      m.opacityNode = smoothstep(0, 1.1, far)
        .mul(0.5)
        .add(smoothstep(0.6, 4.2, far).mul(0.485));
    }
    // and in front of us it simply gets deeper and bluer: no edge anywhere
    const F = 10,
      fp = new Float32Array((F + 1) * 6),
      fg = new PlaneGeometry(1, 1, 1, F);
    fg.setAttribute('position', new BufferAttribute(fp, 3));
    const fm = new MeshBasicNodeMaterial(),
      fq: any = varying(positionGeometry),
      deep = fq.y
        .negate()
        .add(sin(fq.x.mul(1.3).add(clk.mul(0.5))).mul(0.07))
        .add(sin(fq.x.mul(3.1).sub(clk.mul(0.8))).mul(0.035));
    fm.transparent = true;
    fm.depthWrite = false;
    fm.side = 2;
    fm.fragmentNode = vec4(
      tmix(vec3(0.014, 0.038, 0.056), vec3(0.004, 0.012, 0.02), smoothstep(0.1, 2.2, deep)),
      smoothstep(-0.05, 1.1, deep).mul(0.66),
    );
    const face = new Mesh(fg, fm),
      mesh = new Mesh(g, m);
    mesh.renderOrder = 2;
    face.renderOrder = 3;
    face.frustumCulled = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = false;
    this.stage.pot.add(mesh, face);
    this.waters.push({ m: mesh, t, s, lvl, face });
    this.bed(s);
  }
  /** The scales. The plate pulls a thin line off the small drum, the big drum on the same wheel lets out rope, and what hangs on that comes down. */
  /** The bottom of the pot, cut through like the rest of it: thick raw clay under the water, all the way down out of the picture. */
  private bed(s: Shell) {
    const base = s.ledges.reduce((q, l) => Math.min(q, l.path[0][1]), 99),
      low = s.ledges.find((l) => l.path[0][1] === base),
      y0 = low ? base : s.profile[0][0],
      deep = low?.depth ?? 1,
      NX = 60,
      K = 7,
      pos: number[] = [],
      nor: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= NX; i++) {
      const q = (i / NX) * 2 - 1,
        R = wallR(s, y0),
        x = q * (R + 0.45) * Math.sqrt(1 - CUT * CUT),
        in1 = R - Math.abs(x) - deep,
        hang = 0.09 * noise(x * 2.1 + 40, 3) + 0.05 * noise(x * 6 + 40, 8),
        top = y0 - 0.02 - 0.9 * smooth(-0.35, 1.2, in1) - hang;
      for (let k = 0; k < K; k++) {
        const [v, z, up] = (
          [
            [0.02, 0.9, 1],
            [0.03, 0.3, 1],
            [-0.03, 0.09, 0.75],
            [-0.13, 0, 0.25],
            [-0.6, -0.02 + 0.05 * noise(x * 1.7 + 9, 4), 0],
            [-2, 0.02, 0],
            [-7, 0, 0],
          ] as const
        )[k];
        pos.push(x, top + v, R * CUT - 0.12 + z);
        nor.push(0, up, -Math.sqrt(1 - up * up));
        if (i < NX && k < K - 1) {
          const o = i * K + k;
          idx.push(o, o + 1, o + K, o + 1, o + K + 1, o + K);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setIndex(idx);
    const m = new MeshStandardNodeMaterial(),
      p: any = varying(positionGeometry),
      N = normalize(varying(attribute('normal', 'vec3')));
    m.side = 2;
    const T = vec3(1, 0, 0);
    dress(m, {
      N,
      T,
      B: vec3(0, 1, 0),
      at: vec2(p.x, p.y),
      slope: vec2(sin(p.y.mul(7).add(sin(p.x.mul(0.8)).mul(1.5))).mul(0.1), sin(p.x.mul(5).add(p.y.mul(2))).mul(0.12)),
      cav: sin(p.y.mul(3.1).add(sin(p.x.mul(0.9)))).mul(0.35),
      tone: float(0.2),
      occ: smoothstep(y0 - 4.5, y0 - 0.2, p.y)
        .mul(0.9)
        .add(0.03),
      state: vec4(0.35, 0, 0, 0),
      env: ENV.well,
    });
    const o = new Mesh(g, m);
    o.frustumCulled = false;
    o.receiveShadow = true;
    this.stage.pot.add(o);
    this.rigs.push((_w, f) => {
      o.visible = f.cam.shell === s.id && f.cam.y - f.cam.view * 0.75 < y0 + 0.5;
      o.rotation.y = f.cam.a;
    });
  }
  /** One thin twine goes from tag to tag up the outside, as a potter strings a batch together: only to those he has stamped, and it runs up to a new one while he watches. It hangs slack over everything it meets; while he rides it (data.pull on two tags), the piece between those two stands straight out from the pot, and hums. */
  private string(w: World) {
    const s = this.shells.out ?? Object.values(this.shells).find((q) => !q.flat && q.side > 0),
      tags = s ? w.things.filter((t) => t.def.kind === 'check' && t.def.shell === s.id) : [];
    if (!s || tags.length < 2) return;
    const left = [...tags].sort((a, b) => a.def.y - b.def.y),
      chain = [left.shift()!];
    while (left.length) {
      const at = chain[chain.length - 1],
        low = left
          .filter((t) => t.def.y < left[0].def.y + 0.5)
          .sort((a, b) => Math.abs(wrap(a.def.u - at.def.u)) - Math.abs(wrap(b.def.u - at.def.u)))[0];
      left.splice(left.indexOf(low), 1);
      chain.push(low);
    }
    const Q = 40,
      SIDES = 5,
      KNOT = 1.6,
      OFF = 0.44,
      HANG = 2.3,
      rope = (n: number) => {
        const g = new CylinderGeometry(1, 1, 1, SIDES - 1, n, true),
          m = new Mesh(
            new Kit()
              .add(g, {
                c: (_x, y) => C.set(0xe6cfa0).multiplyScalar(0.8 + 0.25 * Math.sin(y * n * 2.4)),
                rough: 0.9,
                grain: 0.2,
              })
              .geometry(),
            thingMat(),
          );
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        this.stage.pot.add(m);
        return m;
      };
    const T = new Vector3(),
      A = new Vector3(),
      B = new Vector3(),
      lay = (m: Mesh, p: Vector3[], thick: number) => {
        const P = m.geometry.getAttribute('position') as BufferAttribute,
          N = m.geometry.getAttribute('normal') as BufferAttribute;
        p.forEach((q, i) => {
          T.subVectors(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)]).normalize();
          A.set(q.x, 0, q.z).normalize();
          B.crossVectors(T, A).normalize();
          A.crossVectors(B, T);
          for (let k = 0; k < SIDES; k++) {
            const a = (-k / (SIDES - 1)) * TAU,
              c = Math.cos(a),
              d = Math.sin(a),
              o = i * SIDES + k;
            N.setXYZ(o, A.x * c + B.x * d, A.y * c + B.y * d, A.z * c + B.z * d);
            P.setXYZ(o, q.x + N.getX(o) * thick, q.y + N.getY(o) * thick, q.z + N.getZ(o) * thick);
          }
        });
        P.needsUpdate = N.needsUpdate = true;
      };
    const at = (u: number, y: number, out: number) => {
      const a = u * s.side,
        r = wallR(s, y) + out;
      return new Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    };
    const slack = rope((chain.length - 1) * Q),
      taut = rope(Q);
    let made = '',
      tied = '',
      grown = -1,
      laid = -1,
      pts0: Vector3[] = [];
    const drape = (chain: Thing[]) => {
      const all: Vector3[] = [];
      for (let c = 0; c < chain.length - 1; c++) {
        const f = chain[c],
          t = chain[c + 1],
          du = wrap(t.u - f.u),
          dy = t.y - f.y,
          flat = Math.max(0, 1 - Math.abs(dy) / 3),
          us: number[] = [],
          ys: number[] = [],
          out: number[] = [];
        for (let i = 0; i <= Q; i++) {
          const q = i / Q,
            h = Math.sin(q * Math.PI),
            u = f.u + du * q + ((0.12 * Math.sin(q * 9 + c)) / 4) * h,
            y = f.y + KNOT + dy * q - h * (0.25 + 0.75 * flat);
          us.push(u);
          ys.push(y);
          let o = i === 0 || i === Q ? OFF : 0.16;
          for (const l of s.ledges) {
            if (l.group && l.group !== 'rim') continue;
            const p = l.path,
              v = p[0][0] + ((((u - p[0][0]) % TAU) + TAU) % TAU);
            if (
              v < p[p.length - 1][0] + 0.06 &&
              y < p[0][1] + (l.group ? (w.groups.rim?.dy ?? 0) : 0) + 0.2 &&
              y > p[0][1] + (l.group ? (w.groups.rim?.dy ?? 0) : 0) - 0.75
            )
              o = Math.max(o, l.depth * 1.12 + 0.08);
          }
          out.push(o);
        }
        for (let k = 0; k < 40; k++)
          for (let i = 1; i < Q; i++) out[i] = Math.max(out[i], (out[i - 1] + out[i + 1]) / 2 - 0.004);
        for (let i = c ? 1 : 0; i <= Q; i++) all.push(at(us[i], ys[i], out[i]));
      }
      return all;
    };
    this.rigs.push((w, f) => {
      const show = f.cam.shell === s.id,
        on = show ? tags.filter((t) => Number(t.data.pull ?? 0) > 0.02).sort((a, b) => a.y - b.y) : [],
        pull = on.length > 1 ? Math.min(1, Number(on[0].data.pull)) : 0;
      const has = show ? chain.filter((t) => t.data.stamped) : [],
        ends = has.length - 1;
      slack.visible = show && pull === 0 && ends > 0;
      taut.visible = pull > 0;
      if (slack.visible) {
        const now = has.map((t) => `${t.u.toFixed(1)},${t.y.toFixed(1)}`).join(' '),
          who = has.map((t) => t.def.id).join(' ');
        if (who !== tied) {
          const old = tied.split(' ');
          let same = 0;
          while (same < has.length && old[same] === has[same].def.id) same++;
          grown = grown < 0 || !f.dt ? ends : Math.min(grown, Math.max(0, same - 1));
          tied = who;
        }
        if (now !== made) {
          made = now;
          pts0 = drape(has);
          laid = -1;
        }
        grown = f.dt ? Math.min(ends, grown + f.dt * 1.5) : ends;
        if (grown !== laid) {
          laid = grown;
          const n = (chain.length - 1) * Q,
            last = Math.max(1, Math.round(grown * Q)),
            p: Vector3[] = [];
          for (let i = 0; i <= n; i++) p.push(pts0[Math.min(i, last)]);
          lay(slack, p, 0.022);
        }
      }
      if (pull > 0) {
        const a = on[0],
          b = on[on.length - 1],
          du = wrap(b.u - a.u),
          dy = b.y - a.y,
          pts: Vector3[] = [],
          he = clamp((w.hero.y - a.y) / dy, 0.03, 0.97),
          sag = (0.87 * scaleOf(w.hero.size) - KNOT) * pull;
        /* it goes through his hands, and he is heavy */ for (let i = 0; i <= Q; i++) {
          const q = i / Q,
            far = smooth(0, 0.14, q) * smooth(1, 0.86, q),
            hum = 0.035 * pull * Math.sin(f.t * 190) * Math.sin(q * Math.PI * 5);
          pts.push(
            at(
              a.u + du * q + hum / 4,
              a.y +
                KNOT +
                dy * q +
                sag * Math.min(q / he, (1 - q) / (1 - he)) -
                0.9 * (1 - pull) * Math.sin(q * Math.PI),
              OFF + (HANG - OFF) * far * pull + hum,
            ),
          );
        }
        lay(taut, pts, 0.036);
      }
    });
  }
  private scales(w: World) {
    for (const t of w.things) {
      if (t.def.kind !== 'plate' || !t.def.flag) continue;
      const m = w.things.find((q) => q.def.kind === 'mover' && q.def.flag === t.def.flag),
        s = this.shells[t.def.shell],
        l = m && s.ledges.find((q) => q.group === m.def.group && q.look === 'string');
      if (!m || !l || s.flat) continue;
      const R = wallR(s, l.path[0][1]),
        Rp = wallR(s, t.def.y),
        grp = m.def.group!,
        W = (t.def.w ?? 1.4) / 2 + 0.06,
        u0 = l.path[0][0],
        u1 = l.path[l.path.length - 1][0],
        um = (u0 + u1) / 2,
        dir = Math.sign(um - t.def.u) || 1,
        top = l.path[0][1] + 0.95,
        OUTR = 1.5,
        bigR = 0.5,
        smallR = 0.2,
        guideR = 0.24,
        uw = t.def.u + (um - t.def.u) * 0.5;
      const at = (u: number, y: number, r: number) => new Vector3(...place(s, u, y, wallR(s, y) + r)),
        drum = new Group(),
        guide = new Group(),
        LINE: Look = { c: 0xe8dcc0, rough: 0.9, grain: 0.4 };
      const wheelOf = (g: Group, r: number, u: number, y: number, spokes: boolean) => {
        const k = new Kit()
          .rod(r, r, 0.07, WOOD, 0, 0, 0.09, Math.PI / 2, 0, 0)
          .rod(r, r, 0.07, WOOD, 0, 0, -0.09, Math.PI / 2, 0, 0)
          .rod(r * 0.84, r * 0.84, 0.13, TWINE, 0, 0, 0, Math.PI / 2, 0, 0)
          .rod(0.06, 0.06, 0.12, STEEL, 0, 0, 0.16, Math.PI / 2, 0, 0);
        if (spokes) {
          k.rod(smallR + 0.05, smallR + 0.05, 0.04, WOOD, 0, 0, 0.3, Math.PI / 2, 0, 0)
            .rod(smallR, smallR, 0.16, LINE, 0, 0, 0.21, Math.PI / 2, 0, 0)
            .rod(0.05, 0.05, 0.05, STEEL, 0, 0, 0.34, Math.PI / 2, 0, 0);
          for (let i = 0; i < 5; i++) {
            const a = (i * TAU) / 5;
            k.rod(
              0.055,
              0.055,
              0.03,
              { c: 0x4a2a16, rough: 0.9 },
              Math.cos(a) * r * 0.72,
              Math.sin(a) * r * 0.72,
              0.125,
              Math.PI / 2,
              0,
              0,
            );
          }
        }
        g.add(k.mesh());
        const o = new Group();
        o.position.copy(at(u, y, OUTR));
        o.rotation.y = u * s.side;
        o.add(
          g,
          new Kit()
            .rod(0.07, 0.07, OUTR + 0.3, STEEL, 0, 0, -(OUTR + 0.3) / 2, Math.PI / 2, 0, 0)
            .ball(0.26, CLAY, 0, 0, -OUTR + 0.05, 1, 1, 0.6)
            .mesh(),
        );
        this.stage.pot.add(o);
        return o;
      };
      const big = wheelOf(drum, bigR, uw, top, true),
        small = wheelOf(guide, guideR, um, top + bigR - guideR, false),
        strands: Mesh[] = [],
        near = thingMat().clone() as MeshStandardNodeMaterial,
        strand = (r: number, look: Look) => {
          const q = new Mesh(new Kit().rod(r, r, 1, look, 0, 0.5, 0).geometry(), near);
          q.castShadow = q.receiveShadow = true;
          q.frustumCulled = false;
          this.stage.pot.add(q);
          strands.push(q);
          return q;
        };
      const pull = strand(0.034, LINE),
        across = strand(0.062, TWINE),
        hang = strand(0.062, TWINE),
        legA = strand(0.05, TWINE),
        legB = strand(0.05, TWINE),
        knots = new Kit()
          .ball(0.13, TWINE, 0, 0, 0, 1, 1.15, 1)
          .hoop(0.12, 0.04, TWINE, 0, -0.03, 0, Math.PI / 2, 0, 0)
          .mesh(),
        hook = new Kit().ball(0.09, LINE).hoop(0.1, 0.03, STEEL, 0, -0.08, 0, 0, 0, 0).mesh();
      nearer(near, 0.31);
      /* before whatever is drawn behind them, and still behind whoever sits there */ knots.material = near;
      this.stage.pot.add(knots, hook);
      const d = new Vector3(),
        Y = new Vector3(0, 1, 0),
        span = (q: Mesh, a: Vector3, b: Vector3) => {
          d.subVectors(b, a);
          const n = d.length();
          q.position.copy(a);
          q.scale.set(1, n, 1);
          q.quaternion.setFromUnitVectors(Y, d.divideScalar(n || 1));
        };
      const from = at(uw - (dir * smallR) / R, top, OUTR + 0.21),
        over = at(uw + (dir * 0.06) / R, top + bigR * 0.9, OUTR),
        onto = at(um - (dir * 0.04) / R, top + bigR * 0.96, OUTR),
        off = at(um + (dir * guideR * 0.88) / R, top + bigR - guideR, OUTR),
        all = [big, small, knots, hook, ...strands],
        up = t.def.u + (dir * W * 0.7) / Rp;
      this.rigs.push((w, f) => {
        const dy = w.groups[grp]?.dy ?? 0,
          y = l.path[0][1] + dy,
          show =
            f.cam.shell === s.id &&
            f.cam.y + f.cam.view * 0.75 > t.def.y - 1 &&
            f.cam.y - f.cam.view * 0.75 < top + 1 &&
            Math.abs(wrap(um * s.side - f.cam.a)) < 2;
        for (const o of all) o.visible = show;
        if (!show) return;
        const n = Number(t.data.load ?? t.data.weight ?? 0),
          on = clamp(n / Math.max(1, Number(t.data.need ?? t.def.need ?? 1)), 0, 1);
        this.sunk = damp(this.sunk, on, 9, f.dt);
        if (!f.dt) this.sunk = on;
        const eye = at(up, t.def.y + 0.42 - 0.2 * this.sunk, 0.62 + W * 0.68);
        hook.position.copy(eye);
        span(pull, eye, from);
        span(across, over, onto);
        const gap = top + bigR - guideR - y,
          ky = y + Math.min(gap * 0.84, 1.35),
          uk = um + (dir * guideR * 0.5) / R,
          ua = u0 + 0.12 / R,
          ub = u1 - 0.12 / R;
        let lean = 0.08;
        for (let k = 0; k <= 5; k++)
          for (const e of [ua, ub]) lean = Math.max(lean, relief(mix(e, uk, k / 5) * s.side, mix(y, ky, k / 5), s.id));
        lean += 0.06;
        /* its ropes meet behind whoever sits on it: he has a face. But before the wall, however it bulges there */ const knot =
          at(uk, ky, lean);
        knots.position.copy(knot);
        span(hang, knot, off);
        span(legA, at(ua, y - 0.05, lean + 0.04), knot);
        span(legB, at(ub, y - 0.05, lean + 0.04), knot);
        drum.rotation.z = (dir * dy) / bigR;
        guide.rotation.z = (dir * dy) / guideR;
      });
    }
  }
  /** A round wooden lid before a hole. The plate below pulls a thin line off the small hub, the wheel turns, and its rope draws the lid up. Until then a little light leaks out round the edge. */
  private shutters(w: World) {
    for (const d of w.level.doors) {
      if (!d.flag || d.id === 'mouth') continue;
      const plate = w.things.find((t) => t.def.kind === 'plate' && t.def.flag === d.flag),
        RISE = 1.46,
        TOP = 3.16,
        REST = 0.5,
        lids: { o: Group; lid: Mesh; s: Shell; y: number; lift(k: number): number }[] = [];
      let open = 0,
        v = 0,
        since = 0,
        shown = 0,
        sway = 0,
        jolt = 0;
      const board: Look = {
          c: (x, y, z) =>
            C.set(0x8a5a30).multiplyScalar(
              0.62 +
                0.34 * noise(Math.floor((x + 0.2) / 0.37) * 7.3 + 3, 5) +
                0.4 * noise(x * 5 + 9, y * 0.8 + 30) +
                0.2 * noise(x * 14, y * 1.6 + z + 7),
            ),
          rough: 0.62,
          grain: 0.22,
        },
        batten: Look = { c: wood(0x5e3a20, 4), rough: 0.6, grain: 0.2 },
        LINE: Look = { c: 0xe8dcc0, rough: 0.9, grain: 0.4 };
      for (const q of [d.a, d.b]) {
        const s = this.shells[q.shell];
        if (!s || s.flat) continue;
        const o = new Group(),
          y0 = q.y + 0.42,
          R0 = wallR(s, y0),
          a = q.u * s.side,
          wall = (y: number) => s.side * (wallR(s, y0 + y) - R0),
          own = !!plate && plate.def.shell === q.shell;
        o.position.set(R0 * Math.sin(a), y0, R0 * Math.cos(a));
        o.rotation.y = a + (s.side < 0 ? Math.PI : 0);
        this.stage.pot.add(o);
        const k = new Kit().add(
          new LatheGeometry(
            [0.001, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.82, 0.89]
              .map((x) => new Vector2(x, 0.06))
              .concat(new Vector2(0.91, 0.02), new Vector2(0.91, -0.06))
              .reverse(),
            56,
          ),
          board,
          0,
          0,
          0,
          Math.PI / 2,
        );
        for (const x of [-0.56, -0.2, 0.19, 0.55])
          k.box(0.022, 2 * Math.sqrt(0.8 - x * x), 0.012, { c: 0x1c0e07, rough: 1 }, x, 0, 0.06);
        k.box(1.42, 0.16, 0.08, batten, 0, 0.4, 0.09, 0, 0, 0.02)
          .box(1.42, 0.16, 0.08, batten, 0, -0.38, 0.09, 0, 0, -0.015)
          .hoop(0.92, 0.045, STEEL, 0, 0, 0.01)
          .hoop(0.11, 0.03, STEEL, 0, 1.02, 0.03);
        for (const x of [-0.52, 0, 0.52]) for (const y of [-0.38, 0.4]) k.ball(0.04, STEEL, x, y, 0.135, 1, 1, 0.5);
        const lid = k.mesh(),
          z = own ? 0.34 : -0.3;
        if (!own) lid.scale.setScalar(0.96);
        o.add(lid);
        lids.push({ o, lid, s, y: y0, lift: (h) => wall(h) + z });
        if (!own || !plate) continue;
        const zw = wall(TOP) + 0.62,
          wheel = new Group(),
          at = (x: number, y: number, zz: number) => new Vector3(x, y, zz).applyMatrix4(o.matrix);
        o.updateMatrix();
        wheel.position.set(0.5, TOP, zw);
        const turn = new Kit()
          .rod(0.5, 0.5, 0.06, WOOD, 0, 0, 0.09, Math.PI / 2)
          .rod(0.5, 0.5, 0.06, WOOD, 0, 0, -0.09, Math.PI / 2)
          .rod(0.41, 0.41, 0.13, TWINE, 0, 0, 0, Math.PI / 2)
          .rod(0.13, 0.13, 0.14, LINE, 0, 0, 0.2, Math.PI / 2)
          .rod(0.05, 0.05, 0.1, STEEL, 0, 0, 0.3, Math.PI / 2);
        for (let i = 0; i < 5; i++) {
          const b = (i * TAU) / 5;
          turn.rod(
            0.06,
            0.06,
            0.03,
            { c: 0x4a2a16, rough: 0.9 },
            Math.cos(b) * 0.32,
            Math.sin(b) * 0.32,
            0.12,
            Math.PI / 2,
          );
        }
        wheel.add(turn.mesh());
        o.add(
          wheel,
          new Kit()
            .rod(0.06, 0.06, 0.7, STEEL, 0.5, TOP, zw - 0.36, Math.PI / 2)
            .ball(0.24, CLAY, 0.5, TOP, zw - 0.6, 1, 1, 0.6)
            .mesh(),
        );
        const strand = (r: number, look: Look) => {
            const m = new Mesh(new Kit().rod(r, r, 1, look, 0, 0.5, 0).geometry(), thingMat());
            m.castShadow = m.receiveShadow = true;
            m.frustumCulled = false;
            this.stage.pot.add(m);
            return m;
          },
          rope = strand(0.055, TWINE),
          line = strand(0.034, LINE),
          D3 = new Vector3(),
          UP = new Vector3(0, 1, 0);
        const span = (m: Mesh, p0: Vector3, p1: Vector3) => {
          D3.subVectors(p1, p0);
          const n = D3.length();
          m.position.copy(p0);
          m.scale.set(1, n, 1);
          m.quaternion.setFromUnitVectors(UP, D3.divideScalar(n || 1));
        };
        const W = (plate.def.w ?? 1.4) / 2 + 0.06,
          ps = this.shells[plate.def.shell],
          hub = at(0.63, TOP, zw + 0.2),
          eye = (sunk: number) => {
            const y = plate.def.y + 0.4 - 0.2 * sunk,
              u = plate.def.u + (W * 0.72) / wallR(ps, y);
            return new Vector3(...place(ps, u, y, wallR(ps, y) + ps.side * (WALK - W * 0.72)));
          };
        const hook = new Kit().ball(0.08, LINE).hoop(0.09, 0.028, STEEL, 0, -0.08, 0).mesh();
        this.stage.pot.add(hook);
        this.rigs.push((_w, f) => {
          const show =
            f.cam.shell === s.id &&
            f.cam.y + f.cam.view * 0.75 > plate.def.y - 1 &&
            f.cam.y - f.cam.view * 0.75 < y0 + TOP + 1;
          for (const m of [rope, line, hook, wheel]) m.visible = show;
          if (!show) return;
          const e = eye(open > 0 || since > 0 ? 1 : 0),
            y = lid.position.y;
          hook.position.copy(e);
          span(line, e, hub);
          span(rope, at(lid.position.x, y + 1.05, lid.position.z + 0.03), at(0.02, TOP, zw));
          wheel.rotation.z = -y / 0.45;
        });
      }
      this.rigs.unshift((w, f) => {
        const on = isOpen(w, d);
        since = on ? since + f.dt : 0;
        if (!f.dt) {
          open = on ? 1 : 0;
          v = 0;
        } else if (on) {
          v = 0;
          if (since > 0.45) open = Math.min(1, open + f.dt / 1.25);
        } else if (open > 0 || v) {
          v += 9 * f.dt;
          open -= v * f.dt;
          if (open < 0) {
            open = 0;
            v = v > 0.9 ? -v * 0.28 : 0;
          }
        } // up in small jerks, down like a stone
        for (const e of f.events) if (e.type === 'shut' && e.id === d.id) jolt = 0.5;
        jolt -= f.dt;
        const up = jolt > 0 && open === 0; // he tries it, and it is shut
        const q = Math.round(open * 11) / 11;
        if (q !== shown || up) sway = (f.beat % 2 ? 1 : -1) * (up ? 0.04 + 0.08 * jolt : 0.055);
        else sway *= Math.exp(-5 * f.dt);
        shown = q;
        for (const l of lids) {
          const y = REST + RISE * shown + (up && f.beat % 2 ? 0.07 : 0);
          l.lid.position.set(sway * 0.8, y, l.lift(y));
          l.lid.rotation.z = sway;
          l.o.visible = f.cam.shell === l.s.id && Math.abs(l.y - f.cam.y) < f.cam.view * 0.7 + 3;
        }
      });
    }
  }
  private rigs: ((w: World, f: Frame) => void)[] = [];
  private sunk = 0;
  /** Where a way under the wheel comes out on the floor: a trapdoor, propped open, with the dark in it. */
  private hatch(w: World) {
    for (const d of w.level.doors)
      for (const q of [d.a, d.b]) {
        const s = this.shells[q.shell];
        if (!s?.flat || d.id === 'mouth') continue;
        const y = q.y,
          k = new Kit(),
          D: Look = { c: wood(0x7a4c2a, 2), rough: 0.6, grain: 0.2 };
        k.box(2.0, 0.14, 0.16, D, 0, 0.05, 0.78)
          .box(2.0, 0.14, 0.16, D, 0, 0.05, -0.78)
          .box(0.16, 0.14, 1.7, D, -0.98, 0.05, 0)
          .box(0.16, 0.14, 1.7, D, 0.98, 0.05, 0)
          .add(new PlaneGeometry(1.84, 1.5), { c: 0x050304, rough: 1 }, 0, 0.03, 0, -Math.PI / 2, 0, 0);
        for (let i = 0; i < 4; i++)
          k.box(
            0.46,
            1.62,
            0.1,
            { c: wood(i % 2 ? 0x6b4226 : 0x7a4e2e, 2), rough: 0.6, grain: 0.2 },
            -0.7 + i * 0.467,
            0.86,
            -1.02,
            -0.2,
            0,
            0,
          );
        k.box(1.8, 0.16, 0.08, D, 0, 0.45, -0.88, -0.2, 0, 0)
          .box(1.8, 0.16, 0.08, D, 0, 1.25, -1.04, -0.2, 0, 0)
          .hoop(0.11, 0.026, STEEL, 0.55, 0.9, -0.88, -0.2, 0, 0);
        const o = k.mesh();
        o.position.set(s.flat.x + q.u, y, s.flat.z + WALK);
        this.stage.scene.add(o);
        this.frame.push({ o, lo: y - 6, hi: y + 6 });
      }
  }
  /** What carries it all: the shaft and the splash pan; the floor and the high shelf, where the level has them. */
  private frame: { o: Mesh; lo: number; hi: number }[] = [];
  private wheel(w: World) {
    const pan = w.level.shells.out?.ledges.find((l) => l.look === 'pan'),
      sc = this.stage.scene,
      keep = (o: Mesh, lo: number, hi: number) => {
        sc.add(o);
        this.frame.push({ o, lo, hi });
      };
    if (pan) {
      const R = wallR(w.level.shells.out, 0) + pan.depth,
        y = pan.path[0][1];
      keep(
        new Kit()
          .lathe(
            [
              [0.9, y - 1.6],
              [R * 0.7, y - 1.5],
              [R + 0.9, y - 1.25],
              [R + 1.35, y - 0.95],
              [R + 1.45, y - 0.42],
              [R + 1.52, y - 0.36],
              [R + 1.58, y - 0.42],
              [R + 1.5, y - 1.05],
              [R + 1.0, y - 1.42],
              [R * 0.7, y - 1.68],
              [0.9, y - 1.8],
            ],
            {
              c: (x, yy, z) =>
                C.set(0xb9b2a0).lerp(
                  D.set(0x6a3c26),
                  smooth(0.45, 0.75, noise(x * 0.9 + 30, z * 0.9 + yy * 2 + 30)) * 0.85,
                ),
              rough: 0.3,
              grain: 0.12,
            },
            0,
            0,
            0,
            72,
          )
          .rod(1.1, 1.1, 15, IRON, 0, y - 9.2, 0)
          .rod(3.4, 3.4, 0.9, { c: 0x8f8a80, rough: 0.9, grain: 0.6 }, 0, -12.3, 0)
          .mesh(),
        -40,
        12,
      );
    }
    for (const s of Object.values(w.level.shells)) {
      if (!s.flat) continue;
      const y = s.ledges[0]?.path[0][1] ?? 0,
        x0 = s.flat.x + (s.ledges[0]?.path[0][0] ?? -6),
        x1 = s.flat.x + (s.ledges[0]?.path[(s.ledges[0]?.path.length ?? 1) - 1][0] ?? 6),
        z = s.flat.z;
      if (s.id === 'floor') {
        const k = new Kit();
        for (let i = 0; i < 17; i++)
          k.box(
            70,
            0.4,
            2.2,
            { c: wood(i % 3 ? 0x5c3c26 : 0x6b4830, 1.2), rough: 0.6, grain: 0.2 },
            ((i * 7) % 5) - 2,
            y - 0.24 - 0.02 * (i % 2),
            z - 14 + i * 2.24,
          );
        keep(k.mesh(), -60, 2);
      } else {
        const r = rng(9),
          k = new Kit().box(
            x1 - x0 + 24,
            0.7,
            7.5,
            { c: wood(0x7a5230, 2.5), rough: 0.45, grain: 0.14 },
            (x0 + x1) / 2 + 6,
            y - 0.36,
            z - 2.2,
          ),
          G = [0xe4e0d4, 0x1f66a0, 0x6fa894, 0xc48a3c, 0x2f7a80, 0xe9e4d8, 0x0f4a8c, 0x9fc0b0, 0xa86a34];
        let x = x0 + 0.5,
          i = 0;
        while (x < x1 + 10) {
          const h = 2.4 + r() * 3.8,
            kind = [3, 2, 0, 5, 4, 2, 1][i % 7],
            ww = h * (kind === 2 ? 1.2 : 0.8);
          k.add(
            potShape(kind, h, r),
            glaze(G[i % G.length], i % 9 === 0 || i % 9 === 5 ? 0xe4d8c4 : 0x9a6a44),
            x + ww / 2,
            y,
            z - 1.9 - r() * 1.6,
          );
          x += ww + 0.5 + r() * 0.7;
          i++;
        }
        for (const l of s.ledges)
          if (l.look === 'shelf')
            for (let bx = x0 + 1.6; bx < x1; bx += 4.7) {
              const by = l.path[0][1];
              k.box(0.34, 1.5, 0.34, WOOD, bx, by - 1.02, z - 0.9)
                .box(0.34, 0.3, 2.2, WOOD, bx, by - 0.42, z + 0.1)
                .box(0.26, 0.26, 1.9, WOOD, bx, by - 1.0, z - 0.1, -0.72, 0, 0);
            }
        keep(k.mesh(), y - 16, y + 40);
      }
    }
  }
  update(w: World, f: Frame) {
    this.clock.value = f.t;
    const cam = f.cam;
    for (const c of this.frame)
      c.o.visible =
        w.level.shells[cam.shell].side > 0 && cam.y - cam.view * 0.7 < c.hi && cam.y + cam.view * 0.7 > c.lo;
    for (const q of this.waters) {
      q.m.visible = q.face.visible = q.t.shell === cam.shell;
      if (!q.m.visible) continue;
      WELL.water.value = q.t.y;
      q.m.position.y = q.t.y;
      q.lvl.value = wallR(q.s, q.t.y);
      const g = q.face.geometry.getAttribute('position') as BufferAttribute,
        floor = Math.max(q.s.profile[0][0], q.t.y - 6),
        H = q.t.y - floor;
      q.face.position.y = q.t.y;
      q.face.rotation.y = cam.a;
      for (let i = 0; i < g.count; i++) {
        const y = (-H * (i >> 1)) / (g.count / 2 - 1),
          R = wallR(q.s, q.t.y + y) + 0.1;
        g.setXYZ(i, (i & 1 ? 1 : -1) * R * Math.sqrt(1 - CUT * CUT), y, R * CUT);
      }
      g.needsUpdate = true;
    }
    for (const r of this.rigs) r(w, f);
    for (const q of this.items) {
      const t = q.t,
        s = q.s,
        vis =
          t.shell === cam.shell &&
          (!!s.flat ||
            (Math.abs(t.y - cam.y) < cam.view * 0.7 + q.reach &&
              (Math.abs(wrap(t.u * s.side - cam.a)) < 1.8 ||
                (s.side > 0 &&
                  !!s.top &&
                  t.y > s.top[0] - 0.5)))); /* on the rim one sees across the hole to the far side */
      q.o.visible = vis;
      if (!vis) continue;
      if (!q.o.userData.free) {
        const a = t.u * s.side,
          R = wallR(s, t.y) + q.r;
        if (s.flat) q.o.position.set(s.flat.x + t.u, t.y, s.flat.z + R);
        else q.o.position.set(R * Math.sin(a), t.y, R * Math.cos(a));
        q.o.rotation.y = s.flat ? 0 : a + (s.side < 0 ? Math.PI : 0);
      }
      q.tick?.(w, f);
    }
  }
}
/** The three offcuts as somebody would draw round them: a heavy chunk split from the crown down, a gingerbread lady cut with a cutter, a slice with a round top. */
const WHO: Record<string, () => Vector2[]> = {
  crust: () =>
    (
      [
        [-0.42, 0.02],
        [0.42, 0.02],
        [0.48, 0.5],
        [0.43, 0.95],
        [0.12, 1.06],
        [0.04, 0.72],
        [-0.05, 1.08],
        [-0.4, 0.98],
        [-0.48, 0.52],
      ] as [number, number][]
    ).map((q) => new Vector2(...q)),
  cutout: () =>
    (
      [
        [-0.3, 0.02],
        [-0.06, 0.02],
        [0, 0.2],
        [0.06, 0.02],
        [0.3, 0.02],
        [0.24, 0.5],
        [0.44, 0.66],
        [0.38, 0.8],
        [0.18, 0.76],
        [0.26, 1.02],
        [0.14, 1.24],
        [-0.14, 1.24],
        [-0.26, 1.02],
        [-0.18, 0.76],
        [-0.38, 0.8],
        [-0.44, 0.66],
        [-0.24, 0.5],
      ] as [number, number][]
    ).map((q) => new Vector2(...q)),
  slice: () => [
    new Vector2(-0.4, 0.02),
    new Vector2(0.4, 0.02),
    new Vector2(0.45, 0.4),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI;
      return new Vector2(Math.cos(a) * 0.45, 0.66 + Math.sin(a) * 0.45);
    }),
    new Vector2(-0.45, 0.4),
  ],
};
/** His own clay, pressed flat with a thumb: three dents, each with the lines of the thumb in it. */
let lime: MeshStandardNodeMaterial | null = null;
function limeMat() {
  if (lime) return lime;
  const m = (lime = new MeshStandardNodeMaterial()),
    p: any = positionLocal,
    up: any = normalLocal;
  let gx: any = float(0),
    gy: any = float(0),
    deep: any = float(0);
  for (const [x, y, r] of [
    [-0.17, 0.28, 0.2],
    [0.16, 0.42, 0.19],
    [-0.05, 0.72, 0.2],
  ]) {
    const dx = p.x.sub(x),
      dy = p.y.sub(y).mul(0.8),
      l = dx.mul(dx).add(dy.mul(dy)).sqrt().max(0.004),
      G = l.div(r).pow(2).negate().exp(),
      k = l
        .mul(2 / (r * r))
        .mul(G)
        .mul(0.07)
        .add(sin(l.mul(120)).mul(G).mul(0.3));
    gx = gx.add(dx.div(l).mul(k));
    gy = gy.add(dy.div(l).mul(k));
    deep = deep.add(G);
  }
  const g: any = texture(weave(), p.xy.mul(0.7)) as any;
  m.colorNode = vec4(
    tmix(vec3(0.42, 0.56, 0.015), vec3(0.25, 0.37, 0.008), smoothstep(0.3, 1, deep)).mul(g.w.mul(0.5).add(0.75)),
    1,
  );
  m.roughnessNode = float(0.5).add(g.w.mul(0.2));
  m.emissiveNode = vec3(0.02, 0.028, 0.001);
  m.normalNode = normalize(
    cameraViewMatrix.transformDirection(
      modelWorldMatrix.transformDirection(normalize(up.sub(vec3(gx.negate(), gy.negate(), 0).mul(up.z.max(0))))),
    ),
  );
  return m;
}
/** A small chunk, for places where there are many. */
const crumb = (
  r: number,
  look: Look,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  rz = 0,
): [SphereGeometry, Look, number, number, number, number, number, number, number, number, number] => [
  new SphereGeometry(r, 9, 6),
  look,
  x,
  y,
  z,
  0,
  0,
  rz,
  sx,
  sy,
  sz,
];
const round = (p: Vector2[]) => new SplineCurve(p).getPoints(60);
const CUT = Math.cos(1.74);
const r01 = (i: number) => (Math.sin(i * 12.9) * 437.5) % 1;
const cone = (r: number, h: number) => {
  const g = new BufferGeometry(),
    N = 12,
    p: number[] = [],
    n: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    p.push(Math.sin(a) * r, -h / 2, Math.cos(a) * r, Math.sin(a) * r * 0.12, h / 2, Math.cos(a) * r * 0.12);
    n.push(Math.sin(a), 0.05, Math.cos(a), Math.sin(a), 0.05, Math.cos(a));
    if (i < N) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  g.setIndex(ix);
  return g;
};
const tagShape = () => {
  const g = new PlaneGeometry(0.52, 0.74, 6, 8),
    p = g.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      c = smooth(0.18, 0.37, y);
    p.setXYZ(i, x * (1 - 0.42 * c), y, 0.05 * Math.sin(y * 5) * Math.abs(x) * 3);
  }
  g.computeVertexNormals();
  const b = g.clone(),
    n = b.getAttribute('normal') as BufferAttribute,
    ix = b.getIndex()!,
    a = Array.from(ix.array).reverse();
  b.setIndex(a);
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
};
const sponge = (w: number, h: number, d: number) => {
  const b = new BufferGeometry(),
    N = 30,
    K = 18,
    p: number[] = [],
    n: number[] = [],
    ix: number[] = [],
    q = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let j = 0; j <= K; j++)
    for (let i = 0; i <= N; i++) {
      const t = (j / K) * Math.PI,
        a = (i / N) * TAU,
        S = Math.sin(t),
        x = q(Math.cos(a), 0.5) * q(S, 0.45),
        z = q(Math.sin(a), 0.6) * q(S, 0.45),
        y = q(Math.cos(t), 0.5),
        hole = noise(x * 6 + z * 3 + 30, y * 5 + z * 5 + 30) > 0.7 ? 0.93 : 1;
      p.push((x * w * hole) / 2, (y * h * hole) / 2, (z * d * hole) / 2);
      n.push(x, y, z);
      if (j < K && i < N) {
        const o = j * (N + 1) + i;
        ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1);
      }
    }
  b.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  b.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  b.setIndex(ix);
  b.computeVertexNormals();
  return b;
};
