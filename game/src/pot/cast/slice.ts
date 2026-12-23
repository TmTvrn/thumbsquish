/**
 * src/pot/cast/slice.ts: Slice. Cut clean in half by the wire, and determined to be cheerful about it.
 * The cut is the smile: the wire bowed a little on its way through. The eyes are two nicks it left in passing, and they never stop laughing.
 * Marbled clay all the way through, so when the top half slides off, the stripes come apart, and only his gift lines them up again.
 */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Matrix4, Mesh, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clay, detail } from '../../view/clay';
import { LIME, Marks, cutInto, type Mark } from './marks';
import { noise3, rowNormals, toward } from './mesh';
import { Limbs, TIP, arm, follow, reach } from './limbs';
import { ASK, cl, keys, type Actor, type Cue } from './act';
const { attribute, mix, overrideNode, positionLocal, sin, smoothstep, texture, varying, vec3, vec4 } = TSL as any; // shading sums, untyped on purpose

const SEG = 48,
  TOP = 0.97,
  mix2 = (a: number, b: number, k: number) => a + (b - a) * k;
/** A gumdrop: how wide it is, by height and by angle. */
const wide = (y: number, a: number) => {
  const t = cl(y / TOP, 0, 1),
    base =
      t < 0.12
        ? 0.88 + 0.12 * Math.sin((t / 0.12) * 1.5708)
        : t < 0.42
          ? 1
          : Math.sqrt(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2.5));
  return (
    0.375 * base * (1 + 0.035 * Math.sin(a * 2 + 1) + 0.03 * noise3(Math.cos(a) * 1.7 + 4, y * 3, Math.sin(a) * 1.7))
  );
};
/** The cut: lowest in the middle, up at the corners, and leaning a little. */
const cut = (x: number) => 0.43 + 0.92 * x * x + 0.07 * x;
const DEEP = 0.88; // deep: how much flatter front to back
const edge = (a: number): [number, number, number] => {
  let y = 0.46;
  for (let i = 0; i < 9; i++) y = cut(wide(y, a) * Math.sin(a));
  const r = wide(y, a);
  return [r * Math.sin(a), y, r * Math.cos(a) * DEEP];
};
function half(top: boolean): BufferGeometry {
  const pos: number[] = [],
    idx: number[] = [],
    nSide = 13,
    nCap = 7,
    W = SEG + 1,
    hard: number[] = [];
  for (let j = 0; j <= nSide; j++)
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2 + Math.PI,
        e = edge(a),
        t = j / nSide;
      let y: number, r: number;
      if (top) {
        const u = Math.sin((t * Math.PI) / 2),
          y0 = e[1];
        y = y0 + (TOP - y0) * u;
        r = wide(Math.min(y, TOP * 0.9999), a);
        if (j === nSide) r = 0;
      } else {
        y = e[1] * (1 - t);
        r = wide(y, a);
        if (t > 0.999) r *= 0.96;
      }
      pos.push(r * Math.sin(a), y, r * Math.cos(a) * DEEP);
    }
  for (let j = 0; j < nSide; j++)
    for (let i = 0; i < SEG; i++) {
      const q = j * W + i;
      if (top) idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W);
      else idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1);
    }
  const s0 = pos.length / 3;
  for (let j = 0; j <= nCap; j++)
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2 + Math.PI,
        e = edge(a),
        k = 1 - j / nCap,
        x = e[0] * k;
      pos.push(x, cut(x), e[2] * k);
      hard.push(1);
    }
  for (let j = 0; j < nCap; j++)
    for (let i = 0; i < SEG; i++) {
      const q = s0 + j * W + i;
      if (top) idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1);
      else idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W);
    }
  if (!top) {
    const b = pos.length / 3;
    pos.push(0, 0.004, 0);
    for (let i = 0; i < SEG; i++) idx.push(nSide * W + i, b, nSide * W + i + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute('normal') as BufferAttribute,
    v = new Vector3(),
    w = new Vector3();
  for (let j = 0; j <= nSide + 1 + nCap; j++) {
    const a = j * W,
      b = a + SEG;
    if (b < n.count) {
      v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  if (top) for (let i = 0; i <= SEG; i++) n.setXYZ(nSide * W + i, 0, 1, 0);
  for (let i = 0; i <= SEG; i++) n.setXYZ(s0 + nCap * W + i, 0, top ? -1 : 1, 0);
  const c = new Float32Array(pos.length / 3);
  c.fill(1, s0, s0 + (nCap + 1) * W);
  g.setAttribute('face', new BufferAttribute(c, 1));
  return g;
}
let halves: [BufferGeometry, BufferGeometry] | null = null;
/** Two clays folded into each other and never quite mixed; and between them, his. Everything is painted where it was before he came apart, so the stripes go with their half. */
function marbled(marks: Marks) {
  const m = clay({ color: 0xffffff, gloss: 0.12, bump: 0.3, size: 1.2 }),
    p: any = varying(attribute('rest', 'vec3')),
    what: any = varying(attribute('what', 'vec3')),
    face = what.x,
    isUp = what.y,
    lime = smoothstep(0.4, 0.6, what.z),
    still = (n: any) => (overrideNode as any)(positionLocal, () => p, n),
    g: any = texture(detail(), p.xy.mul(0.55)),
    g2: any = texture(detail(), p.zy.mul(0.6).add(0.2));
  m.colorNode = still(m.colorNode);
  m.normalNode = still(m.normalNode);
  m.roughnessNode = still(m.roughnessNode);
  const w = sin(p.x.mul(5.2).add(p.z.mul(3.4)))
      .mul(0.055)
      .add(sin(p.z.mul(7.5).sub(p.x.mul(2.1)).add(1)).mul(0.032))
      .add(g.w.add(g2.w).sub(1).mul(0.02)),
    h = p.y.add(p.x.mul(0.3)).add(p.z.mul(0.16)).add(w).toVar(),
    band = (a: number, b: number, s = 0.006) => smoothstep(a - s, a + s, h).mul(smoothstep(b - s, b + s, h).oneMinus());
  const dark = band(-1, 0.075)
      .add(band(0.135, 0.185))
      .add(band(0.262, 0.355))
      .add(band(0.4, 0.418))
      .add(band(0.487, 0.52))
      .add(band(0.862, 0.93))
      .add(band(0.965, 2)),
    red = band(0.205, 0.236).add(band(0.443, 0.468)).add(band(0.818, 0.836)),
    cream = vec3(0.74, 0.55, 0.37),
    brown = vec3(0.105, 0.043, 0.024),
    rust = vec3(0.42, 0.115, 0.045),
    his = new Color(LIME);
  const b: any = (m.colorNode as any).rgb;
  m.colorNode = vec4(
    b.mul(mix(mix(mix(cream, rust, red.min(1)), brown, dark.min(1)), vec3(his.r, his.g, his.b), lime)),
    1,
  );
  m.roughnessNode = (m.roughnessNode as any).sub(lime.mul(0.1));
  m.normalNode = (m.normalNode as any)
    .add(
      vec3(
        sin(p.x.mul(210).add(g.z.mul(9)))
          .mul(0.09)
          .mul(face),
        0,
        0,
      ),
    )
    .normalize(); // the wire dragged
  cutInto(m, marks, {
    inside: 0x2a1108,
    ragged: 0.0012,
    lip: 0.012,
    at: p,
    front: smoothstep(0.02, 0.2, p.z).mul(face.oneMinus()).mul(isUp),
  });
  return m;
}

export function createSlice(): Actor {
  halves ??= [half(false), half(true)];
  const marks = new Marks(24),
    root = new Group(),
    all = new Group();
  root.add(all);
  // all of him is one mesh: the lower half, the upper half, which is moved as one piece, and the seam: his clay, squeezed between the two and spun between them afresh, so it can stretch like gum
  const SR = 9,
    W = SEG + 1,
    at = (g: BufferGeometry, n: string) => g.getAttribute(n).array as Float32Array,
    lo = at(halves[0], 'position'),
    hi = at(halves[1], 'position'),
    hn = at(halves[1], 'normal'),
    nl = lo.length / 3,
    nu = hi.length / 3,
    n = nl + nu + SR * W,
    rim = Array.from({ length: W }, (_, i) => edge((i / SEG) * Math.PI * 2 + Math.PI));
  const rest = new Float32Array(n * 3),
    what = new Float32Array(n * 3),
    idx: number[] = [...(halves[0].index!.array as Uint16Array)];
  for (const i of halves[1].index!.array as Uint16Array) idx.push(i + nl);
  const solid = idx.length;
  for (let j = 0; j < SR - 1; j++)
    for (let i = 0; i < SEG; i++) {
      const q = nl + nu + j * W + i;
      idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W);
    }
  rest.set(lo);
  rest.set(hi, nl * 3);
  for (let j = 0; j < SR; j++)
    for (let i = 0; i < W; i++) {
      const o = (nl + nu + j * W + i) * 3,
        e = rim[i];
      rest[o] = e[0];
      rest[o + 1] = e[1] + j * 0.008;
      rest[o + 2] = e[2];
      what[o + 2] = 1;
    }
  for (let q = 0; q < 2; q++) {
    const c = at(halves[q], 'face');
    for (let i = 0; i < c.length; i++) {
      const o = ((q ? nl : 0) + i) * 3;
      what[o] = c[i];
      what[o + 1] = q;
    }
  }
  const pos = new Float32Array(rest),
    nor = new Float32Array(n * 3),
    g = new BufferGeometry();
  nor.set(at(halves[0], 'normal'));
  nor.set(hn, nl * 3);
  g.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
  g.setAttribute('normal', new BufferAttribute(nor, 3).setUsage(DynamicDrawUsage));
  g.setAttribute('rest', new BufferAttribute(rest, 3));
  g.setAttribute('what', new BufferAttribute(what, 3));
  g.setIndex(idx);
  const mesh = new Mesh(g, marbled(marks));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  all.add(mesh);
  const OOZE = Float32Array.from({ length: W }, (_, i) => {
    const a = (i / SEG) * 6.2832;
    return 0.05 + 0.022 * noise3(Math.cos(a) * 2.2, 7, Math.sin(a) * 2.2) + 0.012 * Math.sin(a * 5 + 1);
  });
  // the hollow in his belly, under the smile; and two sleeves, pulled out of the same marbled clay
  const HOLE = { x: 0, y: 0.215, r: 0.115 },
    belly = (x: number, y: number) => {
      const r = wide(y, Math.asin(cl(x / 0.375, -0.95, 0.95)));
      return DEEP * Math.sqrt(Math.max(0.001, r * r - x * x));
    },
    limbs = new Limbs(
      { ...HOLE, skin: belly },
      {
        n: 8,
        flat: 1,
        wide: (k) => 0.06 + 0.032 * k * k,
        color: (k) =>
          [0xb98d5f, 0x2f150c, 0xc89d6c, 0xc89d6c, 0x7a2a12, 0xc89d6c, 0x2f150c, 0x2f150c, 0xc89d6c, 0x7a2a12][
            Math.round(k * 9)
          ],
        hand: 0xecc99c,
        big: 0.125,
        stiff: 0.05,
      },
    ),
    A = [arm(), arm()];
  all.add(limbs.mesh);
  let dir = 1;
  const F = {
      slide: 0.05,
      lift: 0,
      tip: 0,
      twist: 0,
      nod: 0,
      x: 0,
      y: 0,
      lean: 0,
      sq: 0,
      turn: 0,
      eye: 1,
      wide: 0,
      far: 0,
      arcX: 0,
      blink: 0,
    },
    G = { ...F },
    Z0 = { ...F, slide: 0, eye: 1 },
    names = Object.keys(F) as (keyof typeof F)[],
    kept = new Float32Array(18),
    L: Mark[] = [0, 1].map(() => ({ p: new Array(14).fill(0), w: new Array(7).fill(0) }));
  let was = '';
  const MU = new Matrix4(),
    T1 = new Matrix4(),
    T2 = new Matrix4();
  return {
    root,
    height: 1,
    pose(c: Cue) {
      const { t, mode, beat } = c,
        fresh = was !== mode;
      was = mode;
      Object.assign(G, Z0);
      let snap = 0.7,
        lime = c.given ? 1 : 0,
        gap = 0.05,
        d = Math.sign(c.lookX || 1),
        bounce = Math.abs(Math.sin(t * 6));
      const lx = cl(c.lookX, -1, 1);
      A[0].out = A[1].out = 0;
      if (fresh || Math.abs(c.lookX) > 0.35) dir = Math.sign(c.lookX || 1);
      /** Off she goes: slower, then quicker, a teeter at the very edge, and a shove back into place. */
      const slip = (s: number, a: number, dir: number, far = 0.34) => {
        G.slide =
          dir *
          keys(
            s,
            [a, 0],
            [a + 0.75, far * 0.55],
            [a + 1.0, far],
            [a + 1.35, far * 1.06],
            [a + 1.5, -0.05, 1],
            [a + 1.7, 0],
          );
        G.tip =
          -dir *
          keys(
            s,
            [a, 0],
            [a + 0.8, 0.09],
            [a + 1.05, 0.4],
            [a + 1.2, 0.33],
            [a + 1.35, 0.44],
            [a + 1.5, -0.06, 1],
            [a + 1.7, 0],
          );
        G.x = dir * keys(s, [a + 1.1, 0], [a + 1.38, -0.09], [a + 1.5, 0.13, 1], [a + 1.9, 0]);
        G.lean = -dir * keys(s, [a + 1.1, 0], [a + 1.38, -0.1], [a + 1.5, 0.12, 1], [a + 1.8, 0]);
        if (s > a + 0.95 && s < a + 1.48) {
          G.eye = 0.05;
          G.wide = 0.6;
        }
      };
      if (mode === 'need') {
        // so very cheerful, all by himself. his top goes; he gets it just in time. and when nobody is looking, not cheerful
        const s = t % 5.4,
          side = Math.floor(t / 5.4) % 2 ? -1 : 1;
        G.lift = 0.02;
        G.nod = 0.03;
        if (s < 1) G.tip = 0.06 * Math.sin(t * 9);
        slip(s, 0.9, side, 0.42);
        if (s > 1.7 && s < 2.4) G.lift += 0.03 * (beat % 2);
        if (c.level && c.far < 10) {
          G.turn = lx * 0.4;
          G.arcX = lx;
        }
        if (s > 2.9) {
          G.eye = keys(s, [2.9, 1], [3.3, -0.8], [4.7, -0.8], [4.85, 1, 1]);
          G.sq = keys(s, [2.9, 0], [3.4, 1.1], [4.7, 1.0], [4.85, -0.9, 1], [5.3, 0]);
          G.nod = keys(s, [3, 0.03], [3.5, 0.24], [4.7, 0.24], [4.85, -0.08, 1]);
          G.slide = side * keys(s, [3, 0], [4.6, 0.09], [4.85, 0, 1]);
        }
      } else if (mode === 'see') {
        // hello! hello! never better! (talks with the whole top half)
        const s = t < 4.6 ? t : 0.9 + ((t - 0.9) % 3.7),
          talk = s > 0.5 && s < 2.3;
        G.y = 0.2 * Math.max(0, Math.sin(cl((t - 0.12) / 0.38, 0, 1) * Math.PI));
        G.sq = keys(t, [0, 0.9], [0.12, -0.9, 1], [0.45, -0.3], [0.52, 1, 1], [0.8, 0]);
        G.turn = lx * 0.35;
        if (talk) {
          G.lift = [0.09, 0.02, 0.12, 0.05, 0, 0.1][beat % 6];
          G.nod = -G.lift * 1.6;
          G.tip = [0.06, -0.05, 0.1, 0][(beat >> 1) % 4];
        }
        slip(s, 1.7, d, 0.35);
        if (s > 1.7 && s < 2.7) G.lift += 0.03 * (beat % 2);
        if (s > 3.3) {
          G.lift = 0.05 * (beat % 2);
          G.nod = -0.05;
        }
      } else if (mode === 'ask') {
        // one hand keeps his head on. The other explains. When both are wanted, well: whoops
        const own = ASK.own(t),
          him = ASK.him(t),
          op = ASK.open(t),
          br = ASK.breath(t),
          D = dir,
          b = 0.125,
          far = A[D > 0 ? 0 : 1],
          near = A[D > 0 ? 1 : 0],
          off = keys(t, [1.95, 0], [2.15, 1], [2.75, 1], [2.86, 0, 1]),
          sl = keys(t, [2.1, 0], [2.6, 0.24], [2.78, 0.33], [2.9, -0.05, 1], [3.1, 0]);
        reach(
          far,
          Math.min(1, t * 5 + 0.2),
          [-D * 0.33, 0.33, 0.05],
          [-D * mix2(0.66, 0.7, off), mix2(0.74, 0.12, off), 0.12],
          [-D * mix2(0.31, 0.6, off) + sl * D * 0.2, mix2(0.9, 0.3, off) + 0.02 * br, mix2(0.16, 0.36, off)],
          D > 0 ? mix2(0.75, Math.PI - 0.5, off) : mix2(Math.PI - 0.75, 0.5, off),
          0,
          off > 0.5 ? 1 : -1,
        );
        if (t < 1.1 && own > 0.02)
          reach(
            near,
            own,
            [D * 0.33, 0.3, 0.1],
            [D * 0.72, 0.42, 0.3],
            [HOLE.x + D * (HOLE.r + 0.035 + TIP * b - ASK.tapOwn(t)), HOLE.y + 0.08, 0.44],
            D > 0 ? Math.PI + 0.25 : -0.25,
            1,
          );
        else if (t < 1.9)
          reach(
            near,
            him,
            [D * 0.33, 0.3, 0.1],
            [D * 0.52, 0.42, 0.2],
            [D * (0.6 + ASK.tapHim(t)), 0.36, 0.3],
            (D > 0 ? 0 : Math.PI) + D * cl(0.6 * c.lookY - 0.1, -0.7, 0.7),
            1,
          );
        else
          reach(
            near,
            Math.max(0.7, op),
            [D * 0.33, 0.28, 0.1],
            [D * 0.62, 0.1, 0.3],
            [D * 0.62, 0.3 + 0.025 * br, 0.38],
            D > 0 ? 0.35 : Math.PI - 0.35,
            0,
          );
        G.slide = D * (sl + (sl ? 0 : 0.02 * Math.sin(t * 7)));
        G.tip = -D * keys(t, [2.1, 0], [2.6, 0.12], [2.78, 0.4], [2.9, -0.06, 1], [3.1, 0]);
        G.turn = lx * 0.18;
        G.arcX = lx;
        G.lift = (t > 0.3 && t < 0.85) || (t > 1.2 && t < 1.8) ? [0.06, 0.01, 0.08, 0.03][beat % 4] : 0.01;
        G.nod = keys(t, [0, 0], [0.3, 0.14], [0.86, 0.12], [1.1, -0.04]) - G.lift;
        G.far = t < 0.9 ? -0.7 : 0;
        G.sq =
          keys(
            t,
            [0, 0],
            [0.1, 0.8],
            [0.3, -0.5],
            [0.86, 0],
            [1.02, 0.8],
            [1.24, -0.6],
            [1.9, 0],
            [2.05, 0.7],
            [2.3, -0.2],
          ) -
          0.14 * br;
        G.lean = -D * keys(t, [0.9, 0], [1.02, -0.05], [1.24, 0.07], [1.9, 0]);
        if (t > 2.35 && t < 2.86) {
          G.eye = 0.05;
          G.wide = 0.65;
        } else G.eye = 1.15;
        snap = 0.85; // and beams
      } else if (mode === 'miss') {
        // wait, you forgot the... he forgot the
        const D = dir,
          sk = ASK.sink(t),
          m = ASK.miss(t);
        reach(
          A[D > 0 ? 1 : 0],
          Math.min(1, m),
          [D * 0.33, 0.3, 0.1],
          [D * 0.6, 0.42 - 0.3 * sk, 0.2],
          [D * (0.5 + 0.34 * m), 0.46 - 0.38 * sk, 0.3],
          (D > 0 ? 0 : Math.PI) + D * (0.2 - 1.2 * sk),
          0,
        );
        G.lean = -D * 0.14 * keys(t, [0, 0], [0.3, 1, 2], [0.62, 1], [0.95, 0]);
        G.slide = D * keys(t, [0.1, 0], [0.6, 0.3], [0.95, 0.12], [1.3, 0.07]);
        G.tip = -G.slide * 0.9;
        G.eye = keys(t, [0, 0.1], [0.6, 0], [0.95, -0.8]);
        G.wide = t < 0.65 ? 0.6 : 0;
        G.sq = 1.2 * sk - 0.4 * (1 - sk);
        G.nod = 0.24 * sk;
        G.arcX = D;
        snap = 0.85;
      } else if (mode === 'gift') {
        // it lands in the smile. for once the eyes stop laughing, and are simply open
        lime = keys(t, [0, 0.3, 1], [0.3, 0.34], [1.15, 1]);
        gap = keys(t, [0, 0.16, 1], [0.3, 0.13], [1.15, 0.075], [2.4, 0.075], [2.55, 0.05]);
        G.slide = keys(t, [0, 0.12 * d], [0.4, 0.1 * d], [1.1, 0]);
        G.tip = keys(t, [0, -0.16 * d], [1.1, 0]);
        G.x = keys(t, [0, -0.1 * d], [0.5, 0]);
        G.sq = keys(t, [0, 0.8], [0.35, 0], [2.2, 0.06], [2.45, 1.2], [2.62, -1.1, 1], [2.9, 0]);
        G.eye = keys(t, [0, 0, 1], [2.3, 0], [2.5, 1.2, 1]);
        G.wide = keys(t, [0, 0.5, 1], [0.8, 0.75], [1.25, 1.05], [2.3, 1.05], [2.45, 0, 1]);
        G.nod = keys(t, [0.9, 0], [1.3, 0.13], [2, 0.13], [2.3, 0]);
        G.y = 0.26 * Math.sin(cl((t - 2.6) / 0.4, 0, 1) * Math.PI);
        G.far = keys(t, [1.1, 0], [1.35, -0.8], [2, -0.8], [2.2, 0]);
        G.blink = t > 1.7 && t < 1.78 ? 1 : 0;
      } else if (mode === 'glad') {
        // tries to slide off, out of habit. does not. tries again, to be sure
        const s = t % 3.4,
          h = (x: number) => 0.24 * Math.sin(cl(x / 0.36, 0, 1) * Math.PI);
        G.slide = keys(s, [0, 0], [0.45, 0.12], [0.6, -0.04, 1], [0.8, 0], [1.2, -0.13], [1.35, 0.04, 1], [1.6, 0]);
        G.tip = -G.slide * 0.9;
        G.wide = s > 1.5 && s < 1.9 ? 0.7 : 0;
        G.eye = s > 1.5 && s < 1.9 ? 0 : 1.15;
        G.y = s > 2 ? h((s - 2) % 0.45) : 0;
        G.sq = s > 2 ? ((s - 2) % 0.45 > 0.36 ? 1 : -0.6) : 0;
        G.twist = keys(s, [2, 0], [2.3, 0.5, 2], [2.8, -0.4, 2], [3.3, 0]);
        gap = 0.05 + Math.abs(G.slide) * 0.35;
      } else if (mode === 'leave') {
        // over the top half goes, the lime stretches, and the rest of him is pulled after it. again. again
        const s = (t % 0.8) / 0.8,
          v = Math.hypot(c.vx, c.vy) > 0.3 ? 1 : 0,
          dir = Math.sign(c.vx || 1);
        if (v || t > 0.6) {
          gap = 0.04 + 0.62 * Math.sin(Math.PI * s) * (0.4 + 0.6 * v);
          G.slide = dir * 0.34 * Math.sin(Math.PI * 2 * s);
          G.tip = -dir * (s < 0.5 ? 0.9 * Math.sin(Math.PI * 2 * s) : -0.35 * Math.sin(Math.PI * 2 * s));
          G.sq = s > 0.88 ? 1 : -0.3;
          G.wide = s < 0.4 ? 0.8 : 0;
          G.eye = s < 0.4 ? 0 : 1.2;
          snap = 1;
        } else {
          G.nod = 0.25;
          G.eye = 0;
          G.wide = 0.6;
        }
      } else if (mode === 'idle') {
        const s = t % 5,
          u = Math.max(0, c.lookY);
        G.sq = 0.16 * Math.sin(t * 2.2) - 0.3 * u;
        G.turn = lx * 0.4;
        G.tip = 0.06 * Math.sin(t * 2.6) - 0.08 * lx * u;
        G.nod = -0.26 * u;
        G.far = u;
        G.lift = s > 3 && s < 3.6 ? 0.05 * (beat % 2) : 0;
        G.blink = s > 1.2 && s < 1.3 ? 1 : 0;
        G.arcX = lx * 0.7; // his top half looks up for him
      } else if (mode === 'pedal') {
        // the bottom half stays, the top half does the jumping
        const s = t % 1;
        gap = keys(s, [0, 0.04], [0.42, 0.34, 2], [0.52, 0.36], [0.6, 0.0, 1], [0.8, 0.04]);
        G.sq = keys(s, [0, 0], [0.4, -0.3], [0.6, 1.7, 1], [1, 0]);
        G.eye = s > 0.35 && s < 0.62 ? 0 : 1.2;
        G.wide = s > 0.35 && s < 0.6 ? 0.8 : 0;
        G.tip = 0.08 * Math.sin(t * 6.283);
        snap = 0.95;
      } else if (mode === 'cheer') {
        const s = t % 0.5;
        G.y = 0.3 * Math.sin(cl((s - 0.08) / 0.34, 0, 1) * Math.PI);
        G.sq = s < 0.08 || s > 0.42 ? 1 : -0.7;
        G.eye = 1.25;
        gap = 0.05 + 0.12 * bounce;
        G.twist = 0.5 * Math.sin(t * 6.28);
        G.lift = 0;
        G.nod = -0.12 * bounce;
        snap = 0.9;
      }
      toward(F, G, names, fresh && mode !== 'gift' ? 0.5 : snap);
      if (!fresh || mode === 'gift') {
        F.blink = G.blink;
        F.eye = G.eye;
        F.wide = G.wide;
      }
      const sq = 1 - 0.11 * F.sq,
        w = 1 / Math.sqrt(sq);
      all.position.set(F.x, F.y, 0);
      all.rotation.set(0, F.turn, F.lean);
      all.scale.set(w, sq, w);
      if (lime <= 0) gap = 0.004;
      follow(limbs, A, 0.8);
      limbs.dish(cl(lime * 1.15, 0, 1));
      // the top half slides along the bow of the cut, so it climbs as it goes
      const sx = F.slide,
        dy = 0.92 * sx * sx * 0.55 + 0.07 * sx + F.lift + gap,
        py = 0.46;
      MU.makeTranslation(sx, dy + py, 0)
        .multiply(T1.makeRotationZ(F.tip + sx * 0.5 * (Math.abs(sx) > 0.02 ? 1 : 0)))
        .multiply(T2.makeRotationY(F.twist))
        .multiply(T1.makeRotationX(-F.nod))
        .multiply(T2.makeTranslation(0, -py, 0));
      const ew = 0.056;
      for (let n = 0; n < 2; n++) {
        const s = n ? 1 : -1,
          x = s * 0.112 + 0.012 * F.arcX + 0.01,
          y = 0.675 + 0.012 * s,
          e = F.eye,
          r = F.blink ? 0.1 : F.wide,
          { p, w: W } = L[n] as { p: number[]; w: number[] };
        for (let i = 0; i <= 6; i++) {
          const u = (i / 6) * 2 - 1,
            k = r > 0.05 ? 0.4 : 1;
          p[i * 2] = x + u * ew * k + 0.013 * lx * (r > 0.05 ? 1 : 0);
          p[i * 2 + 1] = y + (r > 0.05 ? 0.3 * e : e) * 0.034 * (1 - u * u) + F.far * 0.02;
          W[i] = 0.0035 + 0.0085 * (1 - u * u) + r * 0.024 * Math.sqrt(1 - (u * 0.85) ** 2);
        }
        marks.g[n].set(x + 0.02 * lx - 0.006, y + 0.012 + F.far * 0.02, 0.0125, r > 0.3 ? 1.1 : 0);
      }
      marks.set(L);
      marks.light.value.setRGB(1.6 * c.light, 1.35 * c.light, 1.05 * c.light);
      const U = MU.elements;
      let moved = lime !== kept[17] || lime < 1;
      for (let i = 0; i < 16; i++) if (Math.abs(U[i] - kept[i]) > 1e-3) moved = true;
      if (!moved && Math.abs(gap - kept[16]) < 1e-3) return;
      for (let i = 0; i < 16; i++) kept[i] = U[i];
      kept[16] = gap;
      kept[17] = lime;
      for (let i = 0, o = nl * 3; i < nu * 3; i += 3, o += 3) {
        const x = hi[i],
          y = hi[i + 1],
          z = hi[i + 2],
          a = hn[i],
          b = hn[i + 1],
          d = hn[i + 2];
        pos[o] = U[0] * x + U[4] * y + U[8] * z + U[12];
        pos[o + 1] = U[1] * x + U[5] * y + U[9] * z + U[13];
        pos[o + 2] = U[2] * x + U[6] * y + U[10] * z + U[14];
        nor[o] = U[0] * a + U[4] * b + U[8] * d;
        nor[o + 1] = U[1] * a + U[5] * b + U[9] * d;
        nor[o + 2] = U[2] * a + U[6] * b + U[10] * d;
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      g.setDrawRange(0, lime > 0 ? idx.length : solid);
      if (lime <= 0) return;
      const long = cl((gap - 0.1) / 0.6, 0, 1),
        fat = cl(lime * 1.6 - 0.6, 0, 1);
      for (let i = 0; i <= SEG; i++) {
        const e = rim[i],
          ooze = OOZE[i] * (1 - 0.8 * long);
        let grow = 1;
        if (lime < 1) {
          const a = (i / SEG) * 6.2832;
          grow = Math.min(
            1.02,
            lime * (1 + 0.35 * (1 - lime) * noise3(Math.cos(a) * 1.3, beat * 0.2, Math.sin(a) * 1.3)),
          );
        }
        for (let j = 0; j < SR; j++) {
          const v = j / (SR - 1),
            tube = Math.sin(Math.PI * v),
            k = grow * (j === 0 || j === SR - 1 ? 0.94 : 0.985) * (1 - long * 0.62 * tube) + (ooze * tube * fat) / 0.36,
            x = e[0] * k,
            y = cut(x) - (j === 1 ? 0.012 : 0.004),
            z = e[2] * k,
            o = (nl + nu + j * W + i) * 3;
          pos[o] = x + (U[0] * x + U[4] * y + U[8] * z + U[12] - x) * v;
          pos[o + 1] = y + (U[1] * x + U[5] * y + U[9] * z + U[13] - y) * v - tube * ooze * 0.22 * (1 - long);
          pos[o + 2] = z + (U[2] * x + U[6] * y + U[10] * z + U[14] - z) * v;
        }
      }
      rowNormals(pos, nor, nl + nu, SR, SEG, false, -1);
    },
  };
}
