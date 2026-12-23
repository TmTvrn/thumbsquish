/**
 * src/pot/cast/limbs.ts: what the offcuts need to ask for a piece of him. The hollow: dark and round with a red-brown edge, exactly like the ones in the dishes,
 * so whoever knows a dish knows this too. And two arms, that are only there while they are asking: each in its owner's own stuff.
 * Hollow and arms are one mesh. Nothing in it is worked out while nothing in it moves.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Mesh,
  type MeshStandardNodeMaterial,
} from 'three/webgpu';
import { clay } from '../../view/clay';
import { nearer } from './scratch';
import { LIME } from './marks';

/** The hollow. at: its middle; r: how wide the dark is; skin(x, y): how far out the body is there, and `floor`, how deep the hollow really is. */
export interface HollowDef {
  x: number;
  y: number;
  r: number;
  skin(x: number, y: number): number;
  floor?(x: number, y: number): number;
}
export interface ArmLook {
  /** sides of the tube, and how much flatter it is than wide */ n: number;
  flat: number;
  /** half its width at a place along it, 0 shoulder .. 1 wrist */ wide(k: number): number;
  /** its colour there */ color(k: number): number;
  hand: number;
  /** size of the hand */ big: number;
  /** 0 bends like dough, 1 breaks like cardboard */ stiff: number;
}
/** Where an arm is: shoulder, elbow, hand. out 0..1: how much of it has come out. point: 1 one finger, 0 an open hand. turn: which way the fingers go. roll: the palm up (1) or down (-1). */
export interface Arm {
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ey: number;
  ez: number;
  hx: number;
  hy: number;
  hz: number;
  turn: number;
  point: number;
  roll: number;
  out: number;
}
export const arm = (): Arm => ({
  sx: 0,
  sy: 0,
  sz: 0,
  ex: 0,
  ey: 0,
  ez: 0,
  hx: 0,
  hy: 0,
  hz: 0,
  turn: 0,
  point: 0,
  roll: 1,
  out: 0,
});
export const ARM = Object.keys(arm()) as (keyof Arm)[];

const RING = 9,
  FINGERS = 4,
  FR = 5,
  TAU = Math.PI * 2,
  HA = 28;
let shared: MeshStandardNodeMaterial | null = null;
const stuff = () => {
  if (!shared) {
    shared = clay({ color: 0xffffff, gloss: 0.22, bump: 0.22, size: 1, vertexColors: true });
    nearer(shared, 0.05);
  }
  return shared;
};

export class Limbs {
  mesh: Mesh;
  arms = [arm(), arm()];
  private pos: Float32Array;
  private nor: Float32Array;
  private col: Float32Array;
  private P: BufferAttribute;
  private N: BufferAttribute;
  private C: BufferAttribute;
  private g = new BufferGeometry();
  private fill = -1;
  private from: number;
  private to = 0;
  private hollow = 0;
  private lime = 0;
  private gone = false;
  constructor(
    private hole: HollowDef | null,
    private look: ArmLook,
  ) {
    const n = look.n,
      idx: number[] = [],
      rows = (at: number, m: number, w: number, back = false) => {
        for (let j = 0; j < m - 1; j++)
          for (let i = 0; i < w; i++) {
            const a = at + j * (w + 1) + i,
              b = a + w + 1;
            if (back) idx.push(a, b, a + 1, b, b + 1, a + 1);
            else idx.push(a, a + 1, b, b, a + 1, b + 1);
          }
      };
    let k = 0;
    if (hole) {
      this.hollow = k;
      rows(k, 7, HA, true);
      k += 7 * (HA + 1);
      rows(k, 4, HA, true);
      k += 4 * (HA + 1);
      this.lime = k;
      rows(k, 5, HA);
      k += 5 * (HA + 1);
    }
    this.from = idx.length;
    const a0 = k;
    for (let q = 0; q < 2; q++) {
      rows(k, RING + 2, n);
      k += (n + 1) * (RING + 2);
      for (let f = 0; f < FINGERS; f++) {
        rows(k, FR, n);
        k += (n + 1) * FR;
      }
      rows(k, 5, n);
      k += (n + 1) * 5;
    }
    this.pos = new Float32Array(k * 3);
    this.nor = new Float32Array(k * 3);
    this.col = new Float32Array(k * 3);
    this.P = new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage);
    this.N = new BufferAttribute(this.nor, 3).setUsage(DynamicDrawUsage);
    this.C = new BufferAttribute(this.col, 3);
    this.g.setAttribute('position', this.P);
    this.g.setAttribute('normal', this.N);
    this.g.setAttribute('color', this.C);
    this.g.setIndex(idx);
    this.to = idx.length;
    const c = new Color(),
      paint = (i: number, hex: number, f = 1) => {
        c.set(hex);
        this.col[i * 3] = c.r * f;
        this.col[i * 3 + 1] = c.g * f;
        this.col[i * 3 + 2] = c.b * f;
      };
    if (hole) {
      const W = HA + 1;
      for (let i = 0; i < 7 * W; i++) paint(i, 0xb4431c);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < W; i++)
          paint((7 + j) * W + i, 0x43180c, 0.55 + 0.45 * (j / 3) * (0.6 - 0.4 * Math.sin((i / HA) * TAU)));
      for (let j = 0; j < 5 * W; j++) paint(this.lime + j, LIME);
    }
    k = a0;
    for (let q = 0; q < 2; q++) {
      for (let j = 0; j < RING + 2; j++) for (let i = 0; i <= n; i++) paint(k++, look.color(Math.min(1, j / RING)));
      for (let j = 0; j < FINGERS * FR * (n + 1) + 5 * (n + 1); j++) paint(k++, look.hand, j < (n + 1) * FR ? 1.06 : 1);
    }
    this.at = a0;
    this.mesh = new Mesh(this.g, stuff());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    if (hole) this.dish(0);
    this.g.setDrawRange(0, this.from);
  }
  private at: number;
  private v(i: number, x: number, y: number, z: number, a: number, b: number, c: number) {
    const p = this.pos,
      n = this.nor,
      o = i * 3,
      l = Math.sqrt(a * a + b * b + c * c) || 1;
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    n[o] = a / l;
    n[o + 1] = b / l;
    n[o + 2] = c / l;
  }
  /** Edge, dark, and his clay in it. fill 0..1. */
  dish(fill: number) {
    const h = this.hole;
    if (!h || Math.abs(fill - this.fill) < 1e-3) return;
    const { x: X, y: Y, r } = h,
      W = HA + 1,
      e = 0.012,
      first = this.fill < 0;
    this.fill = fill;
    for (let i = 0; i <= HA; i++) {
      const a = (i / HA) * TAU,
        c = Math.cos(a),
        s = Math.sin(a),
        bx = X + c * r * 1.12,
        by = Y + s * r * 1.12,
        z0 = h.skin(bx, by),
        gx = (h.skin(bx + e, by) - h.skin(bx - e, by)) / (2 * e),
        gy = (h.skin(bx, by + e) - h.skin(bx, by - e)) / (2 * e),
        t = r * 0.21;
      if (first) {
        for (let j = 0; j < 7; j++) {
          const w = (j / 6) * Math.PI * 1.3 - 0.47,
            q = Math.cos(w),
            u = Math.sin(w),
            rr = -q * t;
          this.v(
            this.hollow + j * W + i,
            bx + c * rr - gx * u * t * 0.6,
            by + s * rr - gy * u * t * 0.6,
            z0 + u * t * 1.15 + (gx * c + gy * s) * rr,
            -c * q - gx * u,
            -s * q - gy * u,
            u + 0.15,
          );
        }
        for (let j = 0; j < 4; j++) {
          const q = 1.02 * (j / 3),
            x = X + c * r * q,
            y = Y + s * r * q,
            z = Math.max(h.floor ? h.floor(x, y) : -9, h.skin(x, y) - (h.floor ? 0.11 * (1 - q * q) : -0.004));
          this.v(this.hollow + (7 + j) * W + i, x, y, z + 0.008, -c * q * 1.2, -s * q * 1.2, 0.8);
        }
      }
      const sw = fill > 0 ? Math.min(1, fill * 1.05) * (1 + 0.12 * Math.sin(fill * Math.PI)) : 0;
      for (let j = 0; j < 5; j++) {
        const q = [1, 0.97, 0.8, 0.45, 0][j],
          x = X + c * r * q * sw,
          y = Y + s * r * q * sw,
          z = h.skin(x, y) + (fill > 0 ? 0.065 * Math.sqrt(1 - q * q * 0.999) * fill + 0.012 : -0.2);
        this.v(this.lime + j * W + i, x, y, z, c * q * 1.1, s * q * 1.1, 0.9 - 0.4 * q);
      }
    }
    this.P.needsUpdate = this.N.needsUpdate = true;
  }
  /** A tube of `m` rings: gives each ring its middle, two axes across it and two widths. */
  private ring(
    at: number,
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    ra: number,
    rb: number,
    tx: number,
    ty: number,
    tz: number,
    tip: number,
  ) {
    const n = this.look.n;
    for (let i = 0; i <= n; i++) {
      const w = (i / n) * TAU,
        c = Math.cos(w),
        s = Math.sin(w);
      this.v(
        at + i,
        x + ax * c * ra + bx * s * rb,
        y + ay * c * ra + by * s * rb,
        z + az * c * ra + bz * s * rb,
        ax * c * rb + bx * s * ra + tx * tip * ra,
        ay * c * rb + by * s * ra + ty * tip * ra,
        az * c * rb + bz * s * ra + tz * tip * ra,
      );
    }
  }
  /** Puts the arms where `arms` says. Call once a beat, while they are out. */
  pose() {
    const L = this.look,
      n = L.n + 1;
    let k = this.at,
      any = false;
    for (const A of this.arms) {
      const o = Math.min(1, A.out);
      if (o > 0.02) any = true;
      const S = [A.sx, A.sy, A.sz],
        E = [A.ex, A.ey, A.ez],
        H = [A.sx + (A.hx - A.sx) * o, A.sy + (A.hy - A.sy) * o, A.sz + (A.hz - A.sz) * o];
      for (let i = 0; i < 3; i++) E[i] = S[i] + (E[i] - S[i]) * o;
      const pt = (t: number, i: number) => {
        const a = S[i],
          b = E[i],
          c = H[i],
          soft = (1 - t) * (1 - t) * a + 2 * t * (1 - t) * (b * 1.5 - (a + c) * 0.25) + t * t * c,
          hard = t < 0.5 ? a + (b - a) * t * 2 : b + (c - b) * (t * 2 - 1);
        return soft + (hard - soft) * L.stiff;
      };
      for (let j = 0; j <= RING + 1; j++) {
        const t = Math.min(1, j / RING),
          x = pt(t, 0),
          y = pt(t, 1),
          z = pt(t, 2),
          t1 = Math.min(1, t + 0.06),
          t0 = Math.max(0, t - 0.06);
        let tx = pt(t1, 0) - pt(t0, 0),
          ty = pt(t1, 1) - pt(t0, 1),
          tz = pt(t1, 2) - pt(t0, 2);
        const l = Math.hypot(tx, ty, tz) || 1;
        tx /= l;
        ty /= l;
        tz /= l;
        const m = Math.hypot(tx, ty) || 1,
          ax = -ty / m,
          ay = tx / m,
          w = j > RING ? 0.001 : L.wide(t) * (0.35 + 0.65 * o);
        this.ring(k, x, y, z, ax, ay, 0, -ay * tz, ax * tz, m, w, w * L.flat, tx, ty, tz, j > RING ? 1 : 0);
        k += n;
      }
      // the hand: its fingers go `turn`, a palm, one finger that can point, two that fold away, a thumb
      const b = L.big * o,
        dx = Math.cos(A.turn),
        dy = Math.sin(A.turn),
        nx = -dy,
        ny = dx,
        P = A.point,
        up = A.roll,
        side = dx < 0 ? -1 : 1,
        fz = up > 0 ? 0.35 : 0,
        cx = H[0] + dx * b * 0.55,
        cy = H[1] + dy * b * 0.55,
        cz = H[2];
      const finger = (off: number, a: number, len: number, r: number) => {
        const c = Math.cos(a),
          s = Math.sin(a),
          fx = dx * c + nx * s,
          fy = dy * c + ny * s,
          gx = -fy,
          gy = fx,
          x0 = cx + nx * off * b + dx * b * 0.45,
          y0 = cy + ny * off * b + dy * b * 0.45;
        for (let j = 0; j < FR; j++) {
          const t = [0, 0.4, 0.75, 0.95, 1][j],
            w = r * b * [1.0, 1, 0.95, 0.62, 0.01][j],
            curl = (1 - P) * 0.25 * t * t * b;
          this.ring(
            k,
            x0 + fx * len * b * t,
            y0 + fy * len * b * t + curl * (up > 0 ? 1 : -1),
            cz + fz * b * t,
            gx,
            gy,
            0,
            0,
            0,
            1,
            w,
            w * Math.max(0.42, L.flat),
            fx,
            fy,
            0,
            j > 2 ? 0.8 : 0,
          );
          k += n;
        }
      };
      finger(0.18 * side * (1 - P) + 0.1 * side * P, 0.16 * side * (1 - P), 1.15 + 1.15 * P, 0.38);
      finger(-0.34 * side, -0.16 * side, 1.1 * (1 - P) + 0.12, 0.33);
      finger(0.62 * side, 0.5 * side, 0.95 * (1 - P) + 0.1, 0.3);
      finger(up * 0.55 * side, up * (1.15 + 0.2 * P) * side, 0.75 + 0.1 * P, 0.31);
      for (let j = 0; j < 5; j++) {
        const w = -1 + j * 0.5,
          q = Math.sqrt(Math.max(0.0001, 1 - w * w));
        this.ring(
          k,
          cx + dx * w * b * 0.86,
          cy + dy * w * b * 0.86,
          cz,
          nx,
          ny,
          0,
          0,
          0,
          1,
          b * 0.84 * q,
          b * 0.84 * q * Math.max(0.42, L.flat),
          dx,
          dy,
          0,
          w * 1.4,
        );
        k += n;
      }
    }
    if (!any && this.gone) return;
    this.gone = !any;
    this.g.setDrawRange(0, any ? this.to : this.from);
    if (any) this.P.needsUpdate = this.N.needsUpdate = true;
  }
}

/** How far the tip of a pointing finger is from the wrist, for a hand of this size. */
export const TIP = 3.1;
/** Sets an arm out: shoulder, elbow, hand, where the fingers go. */
export function reach(
  a: Arm,
  out: number,
  S: number[],
  E: number[],
  H: number[],
  turn: number,
  point: number,
  roll = 1,
) {
  a.out = out;
  a.sx = S[0];
  a.sy = S[1];
  a.sz = S[2];
  a.ex = E[0];
  a.ey = E[1];
  a.ez = E[2];
  a.hx = H[0];
  a.hy = H[1];
  a.hz = H[2];
  a.turn = turn;
  a.point = point;
  a.roll = roll;
}
/** Eases the arms toward where they should be. An arm that is not out yet starts from where it is going. */
export function follow(l: Limbs, want: Arm[], k: number) {
  let any = false;
  for (let i = 0; i < 2; i++) {
    const a = l.arms[i],
      b = want[i],
      fresh = a.out < 0.03;
    if (b.out <= 0.02 && a.out <= 0.02) {
      a.out = 0;
      continue;
    }
    any = true;
    for (const n of ARM)
      a[n] = fresh && n !== 'out' ? b[n] : b.out <= 0.02 && n !== 'out' ? a[n] : a[n] + (b[n] - a[n]) * k;
  }
  l.pose();
  return any;
}
