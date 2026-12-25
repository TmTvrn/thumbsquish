/**
 * Clay cloth in the wind (A-16): sculpted sheets of thin clay fabric hung from ropes or horns.
 * Everything acts on twos (when `f.beat` changes):
 *   - travelling wave down the sheet in the wind
 *   - leans and billows in his wake when he runs past
 *   - shy variant curls up and turns away when he stands near facing it, then peeks back when he looks away
 * Palette stays in warm earth / clay tones (never lime or strong purple).
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import type { Frame } from '../../core/frame';
import { clamp } from '../../core/math';
import type { World } from '../../core/world';
import { noise } from '../sculpt';
import type { Being } from '.';

export type ClothPhase = 'wave' | 'billow' | 'shy' | 'peek';

export interface ClothSpot {
  /** Top-center anchor where the cloth hangs from a rope or horn. */
  x: number;
  y: number;
  z: number;
  /** Width of the hanging sheet (default 0.95). */
  w?: number;
  /** Length of the hanging sheet (default 1.55). */
  h?: number;
  /** Earth/clay tint (never lime or strong purple). */
  tint?: string;
  /** If true, curls and turns away when he faces it nearby, then peeks back when he looks away. */
  shy?: boolean;
  /** Optional torn lower corner ('left' | 'right') for a ragged missing clay chunk. */
  torn?: 'left' | 'right';
  seed?: number;
}

export interface ClothState {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  tint: string;
  shy: boolean;
  torn?: 'left' | 'right';
  seed: number;
  phase: ClothPhase;
  /** Wind wave clock (advances on twos). */
  wave: number;
  /** Extra billow amplitude from wind gusts or him running past (0..1). */
  amp: number;
  /** Sideways lean from his wake (-1..1). */
  lean: number;
  /** Spring velocity for lean. */
  vLean: number;
  /** Shy curl amount (0 = hanging open, 1 = curled away). */
  curl: number;
  /** Y-axis turn away from him (radians). */
  turn: number;
  /** Beats spent in shy state. */
  shyBeats: number;
}

export interface HeroCue {
  x: number;
  y: number;
  vx: number;
  face: number;
}

/** Earth-dyed clay cloth palette (no lime, no purple). */
const TINTS = ['#c88e58', '#b56348', '#d4bfa6', '#728792'];

export function createClothState(spots: ClothSpot[]): ClothState[] {
  return spots.map((s, i) => {
    const seed = s.seed ?? i + 1;
    return {
      x: s.x,
      y: s.y,
      z: s.z,
      w: s.w ?? 0.95,
      h: s.h ?? 1.55,
      tint: s.tint ?? TINTS[(seed - 1) % TINTS.length],
      shy: !!s.shy,
      torn: s.torn,
      seed,
      phase: 'wave',
      wave: seed * 1.37,
      amp: 0,
      lean: 0,
      vLean: 0,
      curl: 0,
      turn: 0,
      shyBeats: 0,
    };
  });
}

/** One beat (on twos, dt = 1/12s) of cloth motion: wind wave, run-past wake lean/billow, and shy curl/peek. */
export function stepClothBeat(items: ClothState[], hero: HeroCue, dt = 1 / 12) {
  for (const c of items) {
    c.wave += dt * (2.8 + 0.35 * (c.seed % 3));
    const dx = hero.x - c.x,
      midY = c.y - c.h * 0.5,
      dy = hero.y + 0.5 - midY,
      near = Math.abs(dx) < 3.4 && Math.abs(dy) < 2.6;

    // run-past wake: fast motion nearby pushes the cloth in his direction and makes it billow
    if (near && Math.abs(hero.vx) > 0.6) {
      const k = 1 - Math.abs(dx) / 3.4,
        push = clamp(hero.vx / 4.5, -1.4, 1.4) * k;
      c.vLean += push * 7.2 * dt;
      c.amp = clamp(c.amp + Math.abs(push) * 1.6 * dt, 0, 1);
    } else {
      c.amp = Math.max(0, c.amp - 1.2 * dt);
    }

    // damped spring for lean
    const spring = -18 * c.lean - 5.2 * c.vLean;
    c.vLean += spring * dt;
    c.lean = clamp(c.lean + c.vLean * dt, -1, 1);

    // shy variant: if he stands near and faces it, curl and turn away; when he looks away, peek back
    if (c.shy) {
      const close = Math.abs(dx) < 3.8 && Math.abs(dy) < 2.8,
        facing = (c.x - hero.x) * (hero.face || 1) > 0 || Math.abs(dx) < 0.55,
        watched = close && facing;
      if (watched) {
        c.curl = clamp(c.curl + 2.8 * dt, 0, 1);
        const away = dx === 0 ? 1 : Math.sign(dx);
        c.turn += (away * 1.15 * c.curl - c.turn) * clamp(6 * dt, 0, 1);
        c.shyBeats++;
        c.phase = 'shy';
      } else {
        c.shyBeats = 0;
        c.curl = Math.max(0, c.curl - 2.1 * dt);
        c.turn *= Math.max(0, 1 - 5.5 * dt);
        c.phase = c.curl > 0.08 ? 'peek' : Math.abs(c.lean) > 0.12 || c.amp > 0.15 ? 'billow' : 'wave';
      }
    } else {
      c.phase = Math.abs(c.lean) > 0.12 || c.amp > 0.15 ? 'billow' : 'wave';
    }
  }
}

/** Builds a sculpted, closed volumetric clay cloth slab:
 *  - thicker rolled clay edge all around the perimeter and hem
 *  - draped over-fold where it hangs over a rope or horn at the top
 *  - two or three thumbprint dents pressed into the clay face
 *  - optional torn lower corner */
function sheetGeometry(w: number, h: number, seed: number, torn?: 'left' | 'right', cols = 9, rows = 13) {
  const faceCount = (cols + 1) * (rows + 1),
    count = faceCount * 2,
    base = new Float32Array(count * 3),
    uvs = new Float32Array(count * 2),
    colors = new Float32Array(count * 3),
    idx: number[] = [];

  // Deterministic thumbprint dents [u, v, radius, depth]
  const dents: [number, number, number, number][] = [
    [0.34 + 0.16 * noise(seed, 1.3), 0.44 + 0.1 * noise(seed, 2.1), 0.16, 0.048],
    [0.64 + 0.14 * noise(seed, 3.7), 0.68 + 0.08 * noise(seed, 4.9), 0.15, 0.042],
  ];

  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        k = j * (cols + 1) + i,
        // subtle hand-rolled taper and organic clay hem
        taper = 1 - 0.07 * v + 0.06 * Math.sin(v * Math.PI),
        hem = 0.065 * noise(u * 5.2, seed * 3.1) * v * v;

      let x = (u - 0.5) * w * taper,
        y = -(v * h + hem),
        tearShade = 1;

      // Draped top fold wrapping backward over the horn/rope with a pinched crease just underneath
      const wrap = Math.max(0, 1 - v / 0.17),
        wrapAngle = wrap * Math.PI * 0.9,
        yWrap = 0.15 * Math.sin(wrapAngle),
        crease = Math.exp(-(((v - 0.18) / 0.055) ** 2)),
        zWrap = -0.22 * (1 - Math.cos(wrapAngle)) - 0.055 * crease;
      y += yWrap;

      // Optional torn lower corner: diagonal jagged missing clay chunk
      if (torn) {
        const cornerU = torn === 'right' ? u : 1 - u,
          tear = cornerU * 0.9 + v * 1.05 - 1.56 + 0.07 * noise(u * 9, v * 9, seed + 11);
        if (tear > 0) {
          const pull = Math.min(0.45, tear * 1.15);
          x += (torn === 'right' ? -1 : 1) * pull * w * 0.72;
          y += pull * h * 0.68;
          tearShade = 1 - 0.22 * Math.min(1, tear * 3);
        }
      }

      // Soft vertical folds pinched at the top wrap + clay unevenness
      const fold =
        0.045 * Math.sin(u * Math.PI * 3 + seed) * (1 - 0.4 * v) + 0.022 * noise(u * 5.5, v * 5.5, seed);

      // Thumbprint dents pressed into the clay face
      let dent = 0;
      for (const [du, dv, dr, depth] of dents) {
        const d2 = ((u - du) / dr) ** 2 + ((v - dv) / (dr * 1.15)) ** 2;
        if (d2 < 3.5) dent += depth * Math.exp(-d2);
      }

      // Thicker rolled perimeter edge & hem so it reads as sculpted clay rather than paper
      const edgeU = Math.abs(u - 0.5) * 2,
        edgeV = Math.max(0, (v - 0.12) / 0.88),
        border = Math.max(edgeU, edgeV > 0.7 ? (edgeV - 0.7) / 0.3 : 0),
        rim = Math.max(0, (border - 0.56) / 0.44),
        halfT = 0.02 + 0.042 * rim * rim + 0.01 * noise(u * 7, v * 7, seed + 5),
        zMid = fold + zWrap;

      // Front vertex (k) and back vertex (k + faceCount)
      const zFront = zMid + halfT - dent,
        zBack = zMid - halfT - dent * 0.35;

      base[k * 3] = x;
      base[k * 3 + 1] = y;
      base[k * 3 + 2] = zFront;
      uvs[k * 2] = u;
      uvs[k * 2 + 1] = 1 - v;

      const bk = k + faceCount;
      base[bk * 3] = x;
      base[bk * 3 + 1] = y;
      base[bk * 3 + 2] = zBack;
      uvs[bk * 2] = u;
      uvs[bk * 2 + 1] = 1 - v;

      // Subtle clay shading: darker in thumbprint dents, top crease & torn edge; slightly lighter on rolled rim
      const shadeFront = clamp(
          (0.95 + 0.09 * rim - 2.6 * dent - 0.14 * crease + 0.06 * noise(u * 8, v * 8, seed + 2)) * tearShade,
          0.62,
          1.12,
        ),
        shadeBack = clamp(shadeFront * 0.84, 0.55, 1.0);
      colors[k * 3] = colors[k * 3 + 1] = colors[k * 3 + 2] = shadeFront;
      colors[bk * 3] = colors[bk * 3 + 1] = colors[bk * 3 + 2] = shadeBack;
    }
  }

  // Front face triangles
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i,
        b = a + 1,
        c = a + (cols + 1),
        d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  // Back face triangles (reversed winding)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = faceCount + j * (cols + 1) + i,
        b = a + 1,
        c = a + (cols + 1),
        d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  // Closed perimeter edge strips (thick clay rim)
  const stitch = (f0: number, f1: number) => {
    const b0 = f0 + faceCount,
      b1 = f1 + faceCount;
    idx.push(f0, f1, b0, f1, b1, b0);
  };
  for (let i = 0; i < cols; i++) stitch(i, i + 1); // top wrap edge
  for (let i = 0; i < cols; i++) stitch(rows * (cols + 1) + i + 1, rows * (cols + 1) + i); // bottom hem
  for (let j = 0; j < rows; j++) stitch((j + 1) * (cols + 1), j * (cols + 1)); // left edge
  for (let j = 0; j < rows; j++) stitch(j * (cols + 1) + cols, (j + 1) * (cols + 1) + cols); // right edge

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(base), 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { g, base };
}

/** Deforms `pos` from `base` for one beat of wave, run-past lean, and shy curl. Pure & NaN-free. */
export function deformCloth(base: Float32Array, pos: Float32Array, c: ClothState) {
  const n = base.length / 3,
    invH = 1 / Math.max(0.01, c.h),
    waveAmp = 0.14 + 0.18 * c.amp;
  for (let i = 0; i < n; i++) {
    const x0 = base[i * 3],
      y0 = base[i * 3 + 1],
      z0 = base[i * 3 + 2],
      t = clamp(-y0 * invH, 0, 1),
      pin = t * t;
    // travelling cloth wave down the sheet (top wrap pinned at t = 0)
    const w1 = Math.sin(c.wave - t * 4.2 + x0 * 1.4) * waveAmp * pin,
      w2 = Math.cos(c.wave * 1.65 - t * 6.5 + c.seed) * 0.04 * pin,
      // sideways billow when hero runs past
      leanX = c.lean * c.h * 0.42 * pin,
      leanY = Math.abs(c.lean) * c.h * 0.12 * pin,
      // shy curl: hem tucks up and inward
      curlY = c.curl * c.h * 0.34 * pin,
      curlZ = -c.curl * 0.32 * pin,
      curlX = -x0 * c.curl * 0.24 * t;
    pos[i * 3] = x0 + leanX + curlX;
    pos[i * 3 + 1] = y0 + leanY + curlY;
    pos[i * 3 + 2] = z0 + w1 + w2 + curlZ;
  }
}

/** Creates a group of hanging clay cloth sheets that wave on twos, lean when he runs past, and (if shy) turn away when watched. */
export function clayCloth(spots: ClothSpot[]): Being & { items: ClothState[] } {
  const root = new Group(),
    items = createClothState(spots),
    sheets = items.map((c) => {
      const holder = new Group();
      holder.position.set(c.x, c.y, c.z);
      const { g, base } = sheetGeometry(c.w, c.h, c.seed, c.torn),
        mat = new MeshStandardNodeMaterial({ color: c.tint, roughness: 0.88, metalness: 0, vertexColors: true });
      const mesh = new Mesh(g, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      holder.add(mesh);
      root.add(holder);
      return { holder, g, base, c };
    });

  const apply = () => {
    for (const s of sheets) {
      const attr = s.g.attributes.position as BufferAttribute;
      deformCloth(s.base, attr.array as Float32Array, s.c);
      attr.needsUpdate = true;
      s.g.computeVertexNormals();
      s.holder.rotation.y = s.c.turn;
    }
  };
  apply();

  let lastBeat = -1;
  return {
    root,
    items,
    update(w: World, f: Frame) {
      if (f.beat === lastBeat) return;
      lastBeat = f.beat;
      const h = w.hero;
      stepClothBeat(items, { x: h.u, y: h.y, vx: h.vx, face: h.face }, 1 / 12);
      apply();
    },
  };
}
