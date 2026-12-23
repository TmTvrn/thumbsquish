/**
 * The pot's wall. Only the piece in front of the camera exists: a net of clay that slides along with the picture and is
 * pushed into shape on the graphics card, always at the same points of the pot, so nothing swims. Growing the neck costs nothing extra.
 */
import {
  BufferAttribute,
  BufferGeometry,
  FrontSide,
  DoubleSide,
  Mesh,
  MeshStandardNodeMaterial,
  Vector4,
} from 'three/webgpu';
import * as TSL from 'three/tsl';
import { TAU, clamp, wrap } from '../../core/math';
import type { CamState } from '../../core/frame';
import type { Shell } from '../../core/level';
import { wallR, wallTop } from '../../core/geometry';
import { dress, weave } from '../../render/clay';
import { ENV } from './stage';
import { NA, STEP, clayAt, film, type WallMap } from './map';
const {
  Fn,
  attribute,
  cos,
  cross,
  float,
  floor,
  int,
  ivec2,
  mix: tmix,
  normalize,
  sin,
  smoothstep,
  texture,
  textureLoad,
  uniform,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} = TSL as any; // node types are more trouble than help here

const COLS = 156,
  ROWS = 150,
  EVERY = 2,
  DA = (TAU / NA) * EVERY,
  DY = 0.12;
export const REF = 30 / TAU; // detail is laid round the pot as if it were 30 units about, so that it meets itself
/** The wall's own marks and shade at an angle and height (nodes). `m`: which bit of clay, `y`: where in the room. */
export function wallSkin(map: WallMap, a: any, y: any, m: any) {
  const mk: any = film(map.marks, vec2(a.div(TAU), m.sub(map.m0).div(map.high))).toVar(),
    st: any = texture(map.state, vec2(a.div(TAU), y.sub(map.y0).div(map.tall))).toVar();
  return {
    slope: mk.xy.sub(0.5).mul(2.5),
    cav: mk.z.mul(2).sub(1),
    tone: mk.w.mul(2).sub(1),
    occ: st.x,
    wet: st.y,
    dry: st.z,
    paint: st.w,
  };
}
export const wetFix = { k: uniform(0) }; // 1 while the neck is being raised: water shines on it

export interface Wall {
  mesh: Mesh;
  rim: Mesh | null;
  update(cam: CamState, grow: number, wob: number, t: number): void;
}
export function makeWall(map: WallMap): Wall {
  const s: Shell = map.shell,
    side = s.side,
    col0 = uniform(0, 'int'),
    edge = uniform(new Vector4(-1e3, 1e3, 0, 0)),
    wob = uniform(0),
    clock = uniform(0),
    rows = Array.from({ length: ROWS + 1 }, () => new Vector4(0, 4, 0, 0)),
    uRows: any = uniformArray(rows as any);
  const pos: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) pos.push(i, j, 0);
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const k = j * (COLS + 1) + i,
        q = k + COLS + 1;
      if (side > 0) idx.push(k, k + 1, q, k + 1, q + 1, q);
      else idx.push(k, q, k + 1, k + 1, q, q + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const m = new MeshStandardNodeMaterial();
  m.side = FrontSide;
  const cell: any = attribute('position', 'vec3'),
    vP: any = varying(vec4(), 'wP'),
    vN: any = varying(vec3(), 'wN'),
    vT: any = varying(vec3(), 'wT'),
    vB: any = varying(vec3(), 'wB');
  const high = (c: any, row: any) => {
    const j = floor(row).toVar(),
      at = (k: number) => (textureLoad(map.rough, ivec2(c, int(j).add(k))) as any).x;
    return tmix(at(0), at(1), row.sub(j));
  };
  m.positionNode = Fn(() => {
    const row: any = uRows.element(int(cell.y)).toVar(),
      c = col0.add(int(cell.x).mul(EVERY)).toVar(),
      a = float(c)
        .mul(TAU / NA)
        .clamp(edge.x, edge.y)
        .toVar(),
      n = c.add(NA * 8).mod(NA),
      S = sin(a).toVar(),
      C = cos(a).toVar();
    const h: any = high(
        n,
        row.w
          .sub(map.m0)
          .div(STEP)
          .clamp(0, map.rows - 1.01),
      ),
      r = row.y
        .add(h.mul(side))
        .add(
          wob
            .mul(
              sin(a.mul(2).add(clock.mul(5)).add(row.x.mul(0.35)))
                .add(sin(a.mul(3).sub(clock.mul(8))))
                .mul(0.5),
            )
            .mul(smoothstep(map.bend, map.bend + 9, row.x)),
        )
        .toVar();
    vP.assign(vec4(a, row.x, row.w, h));
    vT.assign(vec3(C, 0, S.negate()));
    vN.assign(normalize(vec3(S, row.z.negate(), C)).mul(side));
    vB.assign(normalize(vec3(S.mul(row.z), 1, C.mul(row.z))));
    return vec3(S.mul(r), row.x, C.mul(r));
  })();
  const k = wallSkin(map, vP.x, vP.y, vP.z),
    at = vec2(vP.x.mul(REF), vP.z),
    shine = wetFix.k.mul(smoothstep(map.bend - 1, map.bend + 2, vP.y)),
    deep = smoothstep(-0.25, -1.1, vP.w);
  dress(m, {
    N: normalize(vN),
    T: vT,
    B: vB,
    at,
    slope: k.slope,
    cav: k.cav,
    tone: k.tone,
    occ: k.occ.mul(deep.mul(0.6).oneMinus()),
    state: vec4(k.wet.max(shine), k.dry.mul(shine.oneMinus()), s.clay === 'fired' ? 1 : 0, s.clay === 'glazed' ? 1 : 0),
    paint: s.id === 'out' ? k.paint : undefined,
    env: side < 0 ? ENV.well : undefined,
    glow: side < 0 ? k.paint : undefined,
    frost: { side, a: vP.x, y: vP.y },
  });
  m.emissiveNode = (m.emissiveNode ?? (vec3(0) as any)).add(
    (side > 0 ? vec3(0.012, 0.024, 0.055) : vec3(0.55, 0.27, 0.085))
      .mul(smoothstep(side > 0 ? 1.1 : 0.7, 1.69, vP.w.negate()).pow(side > 0 ? 1 : 1.6))
      .mul(
        (texture(weave(), vec2(vP.x.mul(0.9), vP.y.mul(0.3))) as any).w
          .mul(2)
          .sub(0.35)
          .max(side > 0 ? 0.05 : 0.8)
          .min(side > 0 ? 9 : 1.05),
      ),
  ); // something glimmers at the other end of a hole
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.castShadow = side > 0;
  mesh.receiveShadow = true;

  // ---- inside, where the near wall was cut away: the raw edge the wire left
  let cut: Mesh | null = null;
  if (side < 0) {
    const p: number[] = [],
      ix: number[] = [];
    for (let e = 0; e < 2; e++)
      for (let j = 0; j <= ROWS; j++)
        for (let k = 0; k < 3; k++) {
          p.push(e, j, k);
          if (j < ROWS && k < 2) {
            const q = (e * (ROWS + 1) + j) * 3 + k;
            ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3);
          }
        }
    const G = new BufferGeometry();
    G.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    G.setIndex(ix);
    const M = new MeshStandardNodeMaterial(),
      q: any = attribute('position', 'vec3'),
      cP: any = varying(vec3(), 'cP'),
      cT: any = varying(vec3(), 'cT');
    M.side = DoubleSide;
    M.positionNode = Fn(() => {
      const row: any = uRows.element(int(q.y)).toVar(),
        sg = q.x.mul(2).sub(1),
        a = tmix(edge.x, edge.y, q.x).toVar(),
        S = sin(a).toVar(),
        C = cos(a).toVar(),
        r = row.y
          .add(q.z.mul(0.34))
          .add(sin(row.x.mul(1.3).add(q.x)).mul(0.04))
          .sub(0.05);
      cP.assign(vec3(r, row.x, q.z));
      cT.assign(vec3(C, 0, S.negate()).mul(sg));
      return vec3(S.mul(r), row.x, C.mul(r));
    })();
    const N = normalize(cT);
    dress(M, {
      N,
      T: normalize(cross(vec3(0, 1, 0), N)),
      B: vec3(0, 1, 0),
      at: vec2(cP.x, cP.y),
      slope: vec2(sin(cP.y.mul(9).add(cP.x.mul(4))).mul(0.12), 0),
      cav: float(0),
      tone: float(0),
      occ: float(1),
      state: vec4(0.25, 0, 0, 0),
      env: ENV.well,
    });
    cut = new Mesh(G, M);
    cut.frustumCulled = false;
    mesh.add(cut);
  }

  // ---- the lip, and what we see of the far inside
  let rim: Mesh | null = null;
  const rimRows = Array.from({ length: 12 }, () => new Vector4()),
    uRim: any = uniformArray(rimRows as any);
  const LIP: [number, number][] = [
    [0, -0.5],
    [0, -0.14],
    [0.03, -0.03],
    [0.11, 0.04],
    [0.22, 0.055],
    [0.33, 0.02],
    [0.4, -0.07],
    [0.43, -0.22],
    [0.45, -0.7],
    [0.48, -1.6],
    [0.5, -3],
    [0.5, -5],
  ];
  if (side > 0) {
    const N = 180,
      K = LIP.length,
      p: number[] = [],
      nn: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= N; i++)
      for (let k = 0; k < K; k++) {
        const A = LIP[Math.max(0, k - 1)],
          B = LIP[Math.min(K - 1, k + 1)],
          dx = -(B[0] - A[0]),
          dy = B[1] - A[1],
          l = Math.hypot(dx, dy);
        p.push(i, k, 0);
        nn.push((-dy / l) * -1, (-dx / l) * -1 * -1, 0);
        if (i < N && k < K - 1) {
          const q = i * K + k;
          ix.push(q, q + K, q + 1, q + 1, q + K, q + K + 1);
        }
      }
    const G = new BufferGeometry();
    G.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    G.setAttribute('nr', new BufferAttribute(new Float32Array(nn), 3));
    G.setIndex(ix);
    const M = new MeshStandardNodeMaterial();
    M.side = DoubleSide;
    const q: any = attribute('position', 'vec3'),
      nr: any = attribute('nr', 'vec3'),
      rP: any = varying(vec4(), 'rP'),
      rN: any = varying(vec3(), 'rN'),
      rT: any = varying(vec3(), 'rT'),
      top = uniform(0);
    M.positionNode = Fn(() => {
      const row: any = uRim.element(int(q.y)).toVar(),
        a = q.x.mul(TAU / N).toVar(),
        S = sin(a).toVar(),
        C = cos(a).toVar(),
        c = int(q.x.mul(NA / N)).mod(NA),
        h = high(c, float((s.top![0] - 0.02 - map.m0) / STEP)),
        un = sin(a.mul(3).add(1))
          .mul(0.03)
          .add(sin(a.mul(7)).mul(0.018)),
        r = row.y.add(h.mul(row.z)).add(
          wob.mul(
            sin(a.mul(2).add(clock.mul(5)).add(row.x.mul(0.35)))
              .add(sin(a.mul(3).sub(clock.mul(8))))
              .mul(0.5),
          ),
        );
      rP.assign(vec4(a, row.x.sub(top), float(s.top![0]).add(row.x.sub(top)), row.w));
      rT.assign(vec3(C, 0, S.negate()));
      rN.assign(normalize(vec3(S.mul(nr.x), nr.y, C.mul(nr.x))));
      return vec3(S.mul(r), row.x.add(un.mul(row.w)), C.mul(r));
    })();
    const kk = wallSkin(map, rP.x, float(s.top![0] - 0.2), rP.z),
      N0 = normalize(rN),
      fade = smoothstep(-4.6, -0.2, rP.y);
    dress(M, {
      N: N0,
      T: rT,
      B: normalize(cross(N0, rT)),
      at: vec2(rP.x.mul(REF), rP.z.add(rP.w)),
      slope: kk.slope.mul(0.6),
      cav: kk.cav,
      tone: kk.tone,
      occ: fade.mul(0.92).add(0.06),
      state: vec4(1, 0, 0, 0),
      frost: { side, a: rP.x, y: rP.y.add(top) },
    });
    rim = new Mesh(G, M);
    rim.frustumCulled = false;
    rim.castShadow = rim.receiveShadow = true;
    rim.userData.top = top;
  }
  return {
    mesh,
    rim,
    update(cam, grow, wobble, t) {
      const half = COLS / 2,
        a = wrap(cam.a),
        span = 1.74;
      col0.value = (Math.round(a / DA) - half) * EVERY;
      if (side < 0) edge.value.set(a - span, a + span, 0, 0);
      wob.value = wobble;
      clock.value = t;
      const top = s.top ? wallTop(s, grow) - 0.45 : s.profile[s.profile.length - 1][0],
        reach = cam.view * (side > 0 ? 0.66 : 0.78) + 0.8;
      let step = DY;
      while ((reach * 2) / step > ROWS - 2) step *= 2;
      const j0 = Math.max(Math.floor(map.m0 / step), Math.floor((cam.y - reach) / step)),
        n = clamp(Math.ceil((Math.min(top, cam.y + reach) - j0 * step) / step), 1, ROWS);
      for (let j = 0; j <= n; j++) {
        const y = clamp((j0 + j) * step, map.m0, top),
          e = 0.05;
        rows[j].set(y, wallR(s, y), (wallR(s, y + e) - wallR(s, y - e)) / (2 * e), clayAt(s, y, grow));
      }
      g.setDrawRange(0, n * COLS * 6);
      if (cut) for (let j = n + 1; j <= ROWS; j++) rows[j].copy(rows[n]);
      if (rim) {
        const T = wallTop(s, grow),
          see = T < cam.y + reach + 4 && T > cam.y - reach - 1;
        rim.visible = see;
        if (see) {
          rim.userData.top.value = T;
          LIP.forEach(([o, v], i) => {
            const y = T + v;
            rimRows[i].set(y, wallR(s, Math.min(y, T)) - o, i < 5 ? 1 : 0.4, i < 2 ? 0 : 1);
          });
        }
      }
    },
  };
}
