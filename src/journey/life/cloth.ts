/**
 * Clay cloth in the wind (A-16): sculpted sheets of thin clay fabric hung from ropes or horns.
 * Everything acts on twos (when `f.beat` changes):
 *   - travelling wave down the sheet in the wind
 *   - leans and billows in his wake when he runs past
 *   - shy variant curls up and turns away when he stands near facing it, then peeks back when he looks away
 * Palette stays in warm earth / clay tones (never lime or strong purple).
 */
// @ts-nocheck
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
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

/** Builds a sculpted hanging sheet geometry pinned at y = 0, hanging to y = -h, with gently ragged clay hem and top gathers. */
function sheetGeometry(w: number, h: number, seed: number, cols = 10, rows = 14) {
  const count = (cols + 1) * (rows + 1),
    base = new Float32Array(count * 3),
    uvs = new Float32Array(count * 2),
    idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        k = j * (cols + 1) + i,
        // subtle hand-rolled taper and scalloped hem
        taper = 1 - 0.08 * v + 0.06 * Math.sin(v * Math.PI),
        hem = 0.06 * noise(u * 5.2, seed * 3.1) * v * v,
        x = (u - 0.5) * w * taper,
        y = -(v * h + hem),
        // soft folds pinched at the top where it hangs from a rope/horn
        fold = 0.045 * Math.sin(u * Math.PI * 3 + seed) * (1 - 0.5 * v) + 0.018 * noise(u * 6, v * 6, seed);
      base[k * 3] = x;
      base[k * 3 + 1] = y;
      base[k * 3 + 2] = fold;
      uvs[k * 2] = u;
      uvs[k * 2 + 1] = 1 - v;
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i,
        b = a + 1,
        c = a + (cols + 1),
        d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(base), 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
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
    // travelling cloth wave down the sheet (top pinned at t = 0)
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
      const { g, base } = sheetGeometry(c.w, c.h, c.seed),
        mat = new MeshStandardNodeMaterial({ color: c.tint, roughness: 0.86, metalness: 0, side: DoubleSide });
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
