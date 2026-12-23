/** src/pot/cast/marks.ts: faces cut into clay: cracks, nicks and pricks, drawn exactly in the shader so they stay sharp at any size and can be cut anew on every beat. */
import { Color, Vector4, type MeshStandardNodeMaterial } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { detail } from '../../view/clay';
const {
  Fn,
  If,
  Loop,
  abs,
  cameraViewMatrix,
  clamp: tclamp,
  float,
  int,
  length,
  mix: tmix,
  modelWorldMatrix,
  normalize,
  smoothstep,
  sqrt,
  texture,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
  dot,
} = TSL as any; // shading sums, untyped on purpose

export const LIME = 0xacc202;
/** A mark is a bent line; `w`: half its width at every point. fill: 0 an empty cut, 1 pressed full of lime. */
export interface Mark {
  p: number[];
  w: number[] | number;
  fill?: number;
}
export class Marks {
  a: Vector4[];
  b: Vector4[];
  ua: any;
  ub: any;
  n: any = uniform(0, 'int');
  glint: any;
  light: any = uniform(new Color(1, 0.86, 0.66));
  g = [new Vector4(9, 9, 0.01, 0), new Vector4(9, 9, 0.01, 0)];
  constructor(public max = 40) {
    this.a = Array.from({ length: max }, () => new Vector4(9, 9, 9.1, 9));
    this.b = Array.from({ length: max }, () => new Vector4());
    this.ua = uniformArray(this.a as any, 'vec4');
    this.ub = uniformArray(this.b as any, 'vec4');
    this.glint = uniformArray(this.g as any, 'vec4');
  }
  set(list: Mark[]) {
    let k = 0;
    for (const m of list) {
      const n = m.p.length / 2,
        W = (i: number) => (typeof m.w === 'number' ? m.w : m.w[Math.min(i, m.w.length - 1)]);
      for (let i = 0; i < n - 1 && k < this.max; i++, k++) {
        this.a[k].set(m.p[i * 2], m.p[i * 2 + 1], m.p[i * 2 + 2] + 1e-5, m.p[i * 2 + 3]);
        this.b[k].set(W(i), W(i + 1), m.fill ?? 0, 0);
      }
    }
    this.n.value = k;
  }
  /** Signed distance to the nearest cut (minus = inside it), the way out of it, and how full it is. */
  field(p: any): any {
    return Fn(() => {
      const best = float(9).toVar(),
        dir = vec2(1, 0).toVar(),
        fill = float(0).toVar();
      Loop({ start: int(0), end: this.n, type: 'int', condition: '<' }, ({ i }: any) => {
        const s: any = this.ua.element(i),
          q: any = this.ub.element(i),
          pa = p.sub(s.xy),
          ba = s.zw.sub(s.xy),
          h = tclamp(dot(pa, ba).div(dot(ba, ba)), 0, 1).toVar(),
          v = pa.sub(ba.mul(h)).toVar(),
          l = length(v).toVar(),
          d = l.sub(tmix(q.x, q.y, h));
        If(d.lessThan(best), () => {
          best.assign(d);
          dir.assign(v.div(l.add(1e-5)));
          fill.assign(q.z);
        });
      });
      return vec4(best, dir, fill);
    })();
  }
}
export interface CutLook {
  /** what the inside looks like */ inside: number;
  /** how ragged the edge is, in units */ ragged: number;
  /** width of the broken, lighter lip */ lip: number;
  /** how deep it looks: slope of its walls */ wall?: number;
  /** rest position, if the mesh is bent */ at?: any;
  front?: any;
}
/** Cuts the marks into a clay material (made by clay()). They sit on the side that faces +z in the mesh's own space. */
export function cutInto(m: MeshStandardNodeMaterial, k: Marks, o: CutLook) {
  const p: any = o.at,
    map = detail(),
    g: any = texture(map, p.xy.mul(1.9)).toVar(),
    g2: any = texture(map, p.xy.mul(0.7).add(0.3)),
    on = o.front,
    f: any = k.field(p.xy).toVar(),
    c = new Color(o.inside),
    lime = new Color(LIME);
  const d = f.x
      .add(g.z.sub(0.5).mul(o.ragged * 2))
      .add(g2.z.sub(0.5).mul(o.ragged))
      .toVar(),
    inside = float(1)
      .sub(smoothstep(-0.007, 0.003, d))
      .mul(on)
      .toVar(),
    lip = smoothstep(0, 0.002, d)
      .mul(smoothstep(o.lip, o.lip * 0.2, d))
      .mul(on)
      .toVar(),
    deep = smoothstep(-0.002, -0.03, d),
    full = f.w;
  const base: any = (m.colorNode as any).rgb,
    dark = vec3(c.r, c.g, c.b).mul(tmix(float(1), float(0.16), deep)),
    li = vec3(lime.r, lime.g, lime.b).mul(g.z.mul(0.3).add(0.85));
  m.colorNode = vec4(tmix(tmix(base, base.mul(1.28), lip.mul(full.oneMinus())), tmix(dark, li, full), inside), 1);
  const out: any = vec3(f.y, f.z, 0),
    bulge = smoothstep(-0.05, 0, d).mul(inside).mul(0.9),
    slope = tmix(
      inside
        .mul(smoothstep(-0.035, -0.002, d))
        .mul(-(o.wall ?? 1.6))
        .add(lip.mul(-0.45)),
      bulge,
      full,
    ),
    view = cameraViewMatrix.transformDirection((modelWorldMatrix as any).transformDirection(out));
  m.normalNode = normalize((m.normalNode as any).add(view.mul(slope.mul(on))));
  m.roughnessNode = tmix(m.roughnessNode as any, tmix(float(0.95), float(0.55), full), inside);
  // something still damp, far down in there, that catches the lamp
  const gl = (i: number) => {
    const e = k.glint.element(int(i)) as any,
      v = p.xy.sub(e.xy),
      l = length(v.mul(vec2(1, 1.25)));
    return smoothstep(e.z, e.z.mul(0.55), l)
      .add(smoothstep(e.z.mul(0.42), e.z.mul(0.25), length(v.add(vec2(e.z.mul(-0.9), e.z.mul(-0.75))))).mul(0.5))
      .mul(e.w);
  };
  m.emissiveNode = vec3(k.light)
    .mul(gl(0).add(gl(1)))
    .mul(inside)
    .mul(full.oneMinus());
  void abs;
  void sqrt;
}
