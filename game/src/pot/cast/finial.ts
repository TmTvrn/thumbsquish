/**
 * src/pot/cast/finial.ts: the knob off the lid of something very expensive. White porcelain, turned, painted, gilt. She never moves.
 * The room is reflected in her exactly, by sums and not by a picture: she is the only truly smooth thing there is.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
const {
  abs,
  attribute,
  cameraViewMatrix,
  clamp,
  dot,
  exp,
  float,
  max: tmax,
  mix,
  normalView,
  normalize,
  positionGeometry,
  positionViewDirection,
  pow,
  reflect,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any; // shading sums, untyped on purpose

const HEAD = { y: 1.075, r: 0.225 };
/** Radius by height, from the foot up: a chess pawn's grace. Smoothed below. */
const PROFILE: [number, number][] = [
  [0, 0],
  [0.29, 0],
  [0.33, 0.006],
  [0.352, 0.03],
  [0.35, 0.056],
  [0.322, 0.078],
  [0.3, 0.088],
  [0.3, 0.098],
  [0.312, 0.112],
  [0.304, 0.135],
  [0.262, 0.17],
  [0.204, 0.225],
  [0.16, 0.3],
  [0.13, 0.39],
  [0.114, 0.49],
  [0.11, 0.58],
  [0.12, 0.645],
  [0.15, 0.69],
  [0.2, 0.713],
  [0.226, 0.727],
  [0.232, 0.743],
  [0.222, 0.758],
  [0.186, 0.772],
  [0.158, 0.782],
  [0.156, 0.792],
  [0.172, 0.802],
  [0.175, 0.814],
  [0.162, 0.827],
  [0.132, 0.839],
  [0.112, 0.852],
  [0.105, 0.866],
];
function points(): [number, number][] {
  const out: [number, number][] = [],
    p = PROFILE,
    n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const a = p[Math.max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[Math.min(n - 1, i + 2)],
      m = i < 2 ? 1 : i < 9 || i > 15 ? 2 : 3;
    for (let k = 0; k < m; k++) {
      const t = k / m,
        f = (j: 0 | 1) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([Math.max(0, f(0)), Math.max(0, f(1))]);
    }
  }
  const a0 = Math.asin(0.105 / HEAD.r);
  for (let i = 0; i <= 22; i++) {
    const a = a0 + ((Math.PI - 0.13 - a0) * i) / 22;
    out.push([Math.sin(a) * HEAD.r, HEAD.y - Math.cos(a) * HEAD.r]);
  }
  const top = HEAD.y + HEAD.r;
  for (let i = 0; i <= 7; i++) {
    const a = 0.6 + ((Math.PI - 0.6) * i) / 7;
    out.push([Math.sin(a) * 0.046, top + 0.036 - Math.cos(a) * 0.046]);
  }
  return out;
}
function body(seg = 48): BufferGeometry {
  const P = points(),
    n = P.length,
    pos = new Float32Array(n * (seg + 1) * 3),
    nor = new Float32Array(pos.length),
    idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(n - 1, i + 1)],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    for (let j = 0; j <= seg; j++) {
      const t = (j / seg) * Math.PI * 2 + Math.PI,
        s = Math.sin(t),
        c = Math.cos(t),
        o = (i * (seg + 1) + j) * 3;
      pos.set([P[i][0] * s, P[i][1], P[i][0] * c], o);
      nor.set([(dy / l) * s, -dx / l, (dy / l) * c], o);
      if (i < n - 1 && j < seg) {
        const q = i * (seg + 1) + j;
        idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  const a = new Float32Array(pos.length / 3);
  for (let i = 0; i < a.length; i++) a[i] = (i % (seg + 1)) / seg;
  g.setAttribute('round', new BufferAttribute(a, 1));
  g.setIndex(idx);
  return g;
}

const N = 1024,
  COBALT = '#1d3f9c';
/** Paint: alpha is how much cobalt, colour is the wash. A brush that swells and thins, done in small dabs. */
function brush(g: CanvasRenderingContext2D, pts: number[], w: number, col = COBALT, thin = 1, a = 0.94) {
  g.fillStyle = col;
  const n = pts.length / 2,
    P = (i: number) => {
      const k = Math.max(0, Math.min(n - 1, i));
      return [pts[k * 2], pts[k * 2 + 1]];
    };
  for (let i = 0; i < n - 1; i++) {
    const p0 = P(i - 1),
      p1 = P(i),
      p2 = P(i + 1),
      p3 = P(i + 2),
      m = 60;
    for (let k = 0; k <= m; k++) {
      const t = k / m,
        u = (i + t) / (n - 1),
        f = (j: number) =>
          0.5 *
          (2 * p1[j] +
            (p2[j] - p0[j]) * t +
            (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t +
            (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3),
        r = w * (1 - thin + thin * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, 0.04 + u * 0.92))), 0.6));
      g.globalAlpha = a;
      g.beginPath();
      g.arc(f(0), f(1), Math.max(0.6, r), 0, 7);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}
/** Her face, on a square that covers the front of her head (-1..1 both ways). open: 0 asleep .. 1 looking. */
function face(c: HTMLCanvasElement, open: number) {
  c.width = c.height = N;
  const g = c.getContext('2d')!,
    S = N / 2;
  g.clearRect(0, 0, N, N);
  const X = (x: number) => S + x * S,
    Y = (y: number) => S - y * S,
    q = (...p: number[]) => p.map((v, i) => (i & 1 ? Y(v) : X(v)));
  for (const s of [-1, 1]) {
    const b = g.createRadialGradient(X(s * 0.47), Y(-0.24), 0, X(s * 0.47), Y(-0.24), S * 0.19);
    b.addColorStop(0, 'rgba(226,108,92,.42)');
    b.addColorStop(0.6, 'rgba(226,108,92,.2)');
    b.addColorStop(1, 'rgba(226,108,92,0)');
    g.fillStyle = b;
    g.fillRect(0, 0, N, N);
  }
  for (const s of [-1, 1]) {
    const cx = s * 0.33,
      cy = 0.0,
      w = 0.185,
      lift = 0.17 * open,
      drop = -0.105 + 0.02 * open;
    if (open > 0.02) {
      // the white of the glaze, an iris in two washes, and a pupil that looks straight at you
      g.save();
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40,
          x = cx - w + 2 * w * t;
        g.lineTo(X(x), Y(cy + lift * Math.sin(Math.PI * t) ** 0.8));
      }
      for (let i = 40; i >= 0; i--) {
        const t = i / 40,
          x = cx - w + 2 * w * t;
        g.lineTo(X(x), Y(cy + drop * Math.sin(Math.PI * t) ** 0.8));
      }
      g.closePath();
      g.clip();
      g.fillStyle = 'rgba(214,226,246,.35)';
      g.fillRect(0, 0, N, N);
      for (const [r, col] of [
        [0.128, '#5f83cf'],
        [0.112, '#2f57b4'],
        [0.062, '#0d1b4d'],
      ] as const) {
        g.fillStyle = col;
        g.beginPath();
        g.arc(X(cx), Y(cy + 0.035), r * S, 0, 7);
        g.fill();
      }
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283;
        brush(
          g,
          [
            X(cx) + Math.cos(a) * 0.068 * S,
            Y(cy + 0.035) + Math.sin(a) * 0.068 * S,
            X(cx) + Math.cos(a) * 0.1 * S,
            Y(cy + 0.035) + Math.sin(a) * 0.1 * S,
          ],
          2.2,
          '#9db9ee',
          1,
          0.8,
        );
      }
      g.restore();
      brush(
        g,
        q(cx - w, cy, cx - w * 0.7, cy + lift * 0.72, cx, cy + lift, cx + w * 0.7, cy + lift * 0.72, cx + w, cy),
        7.5,
      );
      brush(
        g,
        q(cx - w, cy, cx - w * 0.6, cy + drop * 0.8, cx, cy + drop, cx + w * 0.6, cy + drop * 0.8, cx + w, cy),
        4,
        COBALT,
        1,
        0.75,
      );
    } else
      brush(
        g,
        q(cx - w, cy + 0.012, cx - w * 0.62, cy - 0.066, cx, cy - 0.103, cx + w * 0.62, cy - 0.066, cx + w, cy + 0.012),
        10.5,
      );
    const k = open > 0.45 ? 1 : -1,
      base = open > 0.45 ? lift : drop;
    for (let i = 0; i < 5; i++) {
      const t = 0.14 + i * 0.18,
        x = cx - w + 2 * w * t,
        y = cy + base * Math.sin(Math.PI * t) ** 0.8,
        out = (t - 0.5) * 1.5;
      brush(g, q(x, y, x + out * 0.03, y + k * 0.038, x + out * 0.075, y + k * 0.062), 3.6, COBALT, 0.7);
    }
    brush(
      g,
      q(cx - s * 0.15, cy + 0.27 + open * 0.045, cx, cy + 0.335 + open * 0.06, cx + s * 0.19, cy + 0.275 + open * 0.03),
      4.6,
      '#38589f',
      1,
      0.82,
    ); // a brow, thin as a hair
  }
  brush(g, q(-0.022, -0.17, 0.0, -0.187, 0.028, -0.172), 3.2, '#6d83b8', 1, 0.8);
  // the mouth: small, red, and turned up a little more on one side than the other
  brush(g, q(-0.084, -0.352, -0.036, -0.345, 0, -0.36, 0.04, -0.345, 0.094, -0.343), 7.2, '#b3262a');
  brush(g, q(-0.05, -0.372, 0.004, -0.391, 0.056, -0.369), 8.4, '#c4373a', 1, 0.9);
  brush(g, q(-0.1, -0.349, -0.04, -0.357, 0, -0.364, 0.045, -0.355, 0.112, -0.332), 2.6, '#701319');
  // a parting painted over the brow, like a doll's, and one curl
  brush(g, q(0.0, 0.93, -0.02, 0.8, -0.2, 0.66, -0.46, 0.55, -0.66, 0.36), 5.2);
  brush(g, q(0.0, 0.93, 0.03, 0.8, 0.22, 0.665, 0.48, 0.55, 0.68, 0.36), 5.2);
  brush(g, q(0.0, 0.8, -0.03, 0.7, 0.01, 0.62, 0.055, 0.645, 0.035, 0.69), 4.2);
}
/** The rest of her: lines round every edge, and one sprig that climbs the stem. u: round, v: height 0..1.4 */
function sprig(c: HTMLCanvasElement) {
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!,
    H = 1.4,
    Y = (y: number) => 1024 - (y / H) * 1024,
    ring = (y: number, w: number, a: number) => {
      for (let x = 0; x < 1024; x += 2) {
        g.globalAlpha = a * (0.9 + 0.1 * Math.sin(x * 0.02));
        g.fillStyle = COBALT;
        g.fillRect(
          x,
          Y(y) - (w * (1 + 0.12 * Math.sin(x * 0.0123 * 2 + y * 90))) / 2,
          2,
          w * (1 + 0.12 * Math.sin(x * 0.0123 * 2 + y * 90)),
        );
      }
      g.globalAlpha = 1;
    };
  ring(0.066, 3.2, 0.92);
  ring(0.15, 2.2, 0.85);
  ring(0.163, 5.4, 0.9);
  ring(0.178, 1.6, 0.7);
  ring(0.662, 2.2, 0.85);
  ring(0.676, 4.6, 0.9);
  ring(0.72, 1.8, 0.8);
  ring(0.814, 3.4, 0.9);
  ring(HEAD.y + HEAD.r + 0.004, 4, 0.9);
  // petals hanging round the foot, painted in one touch each
  for (let i = 0; i < 24; i++) {
    const x = (i + 0.5) * (1024 / 24);
    brush(g, [x, Y(0.185), x - 7, Y(0.215), x, Y(0.247)], 3.4, COBALT, 1, 0.8);
    brush(g, [x, Y(0.185), x + 7, Y(0.215), x, Y(0.247)], 3.4, '#4a6cc0', 1, 0.7);
  }
  // the sprig, front and centre (u = 0.5)
  const cx = 512;
  brush(g, [cx - 14, Y(0.27), cx + 22, Y(0.34), cx - 20, Y(0.43), cx + 16, Y(0.52), cx - 4, Y(0.6)], 3.2, COBALT, 0.6);
  for (let i = 0; i < 7; i++) {
    const y = 0.3 + i * 0.043,
      s = i % 2 ? 1 : -1,
      x = cx + 18 * Math.sin((y - 0.27) * 34);
    brush(
      g,
      [x, Y(y), x + s * 26, Y(y + 0.012), x + s * 50, Y(y + 0.036)],
      7.5 - i * 0.5,
      i % 3 ? COBALT : '#4a6cc0',
      1,
      0.85,
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    brush(
      g,
      [cx, Y(0.61), cx + Math.cos(a) * 15, Y(0.61 + Math.sin(a) * 0.017)],
      6,
      i % 2 ? '#4a6cc0' : COBALT,
      1,
      0.9,
    );
  }
}

export function createFinial() {
  const m = new MeshStandardNodeMaterial(),
    fc = document.createElement('canvas'),
    bc = document.createElement('canvas');
  face(fc, 0);
  sprig(bc);
  const tx = (c: HTMLCanvasElement) => {
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      return t;
    },
    ft = tx(fc),
    bt = tx(bc),
    night = uniform(1),
    lamp: any = uniform(new Color(1, 0.8, 0.56)),
    moon: any = uniform(new Color(0.42, 0.58, 1));
  const p: any = varying(positionGeometry),
    hp = p.sub(vec3(0, HEAD.y, 0)).div(HEAD.r),
    onHead = smoothstep(0.868, 0.872, p.y).mul(smoothstep(0.02, 0.06, p.z)),
    fp: any = texture(ft, hp.xy.mul(0.5).add(0.5)),
    ang = varying(attribute('round', 'float')) as any,
    bp: any = texture(bt, vec2(ang, p.y.div(1.4)));
  // canvas pixels come premultiplied and are handed over plain: alpha is the paint
  const white = vec3(0.86, 0.865, 0.87),
    skinned = mix(white, bp.rgb, bp.a),
    col = mix(skinned, fp.rgb, fp.a.mul(onHead)),
    line = (y: number, w: number) => float(1).sub(smoothstep(w * 0.7, w, abs(p.y.sub(y)))),
    gold = tmax(line(0.743, 0.0042), line(0.092, 0.0036)).toVar();
  m.colorNode = vec4(mix(col, vec3(1.0, 0.68, 0.27), gold), 1);
  m.metalnessNode = gold;
  m.roughnessNode = mix(float(0.09), float(0.2), gold);
  m.envMapIntensity = 0.8;
  // the room, exactly: a window with four panes to the right behind you, a round lamp to the upper left, a dark table
  const n: any = normalView,
    v: any = positionViewDirection,
    r: any = normalize(cameraViewMatrix.transpose().mul(vec4(reflect(v.negate(), n), 0)).xyz).toVar(),
    fres = pow(clamp(float(1).sub(dot(n, v)), 0, 1), 4)
      .mul(0.9)
      .add(0.055);
  const dirW = vec3(0.72, 0.42, 0.55).normalize(),
    ax = vec3(0.6, 0, -0.8).normalize(),
    up = dirW.cross(ax).negate(),
    wx = dot(r, ax),
    wy = dot(r, up).negate().abs().mul(dot(r, up).sign()),
    front = smoothstep(0.1, 0.3, dot(r, dirW)),
    pane = (lo: any, hi: any, x: any) =>
      smoothstep(lo - 0.006, lo + 0.006, x).mul(smoothstep(hi - 0.006, hi + 0.006, x).oneMinus());
  const win = pane(-0.17, -0.012, wx)
    .add(pane(0.012, 0.17, wx))
    .mul(pane(-0.27, -0.05, wy).add(pane(-0.026, 0.27, wy)))
    .mul(front)
    .mul(wy.mul(0.7).add(0.85));
  const dl = vec3(-0.62, 0.62, 0.5).normalize(),
    k = dot(r, dl),
    bulb = smoothstep(0.965, 0.972, k),
    halo = exp(k.sub(1).mul(26)).mul(0.24);
  const horizon = smoothstep(-0.25, 0.1, r.y).mul(0.05),
    soft = clamp(dot(n, vec3(0.75, 0.2, -0.1)), 0, 1);
  m.emissiveNode = vec3(moon)
    .mul(win.mul(13))
    .add(vec3(lamp).mul(bulb.mul(15).add(halo.mul(5))))
    .add(vec3(0.24, 0.3, 0.45).mul(horizon))
    .mul(fres)
    .add(vec3(moon).mul(pow(soft, 2)).mul(0.05))
    .mul(night);
  const mesh = new Mesh(body(), m);
  mesh.castShadow = mesh.receiveShadow = true;
  const tip = new Group();
  tip.add(mesh);
  let eyes = 0;
  return {
    root: tip,
    mesh,
    light(key: Color, rim: Color, k: number) {
      lamp.value.copy(key);
      moon.value.copy(rim);
      night.value = k;
    },
    /** Painted again, a little more awake. */
    eyes(o: number) {
      const q = Math.round(Math.min(1, Math.max(0, o)) * 6) / 6;
      if (q === eyes) return;
      eyes = q;
      face(fc, q);
      ft.needsUpdate = true;
    },
    /** Tips like something heavy on a round foot: she rolls on the edge of it and never lifts off. */
    wobble(w: number, t: number) {
      if (w <= 0) {
        mesh.position.set(0, 0, 0);
        mesh.rotation.set(0, 0, 0);
        return;
      }
      const lean = 0.42 * w * (0.72 + 0.28 * Math.sin(t * 2.1)),
        dir = t * (3.2 + 2.4 * (1 - w)) + 0.6 * Math.sin(t * 1.3),
        R = 0.335,
        x = Math.cos(dir),
        z = Math.sin(dir); // the edge she stands on, and round it goes
      const ax = z,
        az = -x;
      mesh.quaternion.setFromAxisAngle({ x: ax, y: 0, z: az } as any, lean);
      const e = { x: x * R, z: z * R };
      mesh.position.set(e.x - Math.cos(lean) * e.x, Math.sin(lean) * R, e.z - Math.cos(lean) * e.z);
    },
  };
}
