/**
 * The helper (b2/helper-c): a plump dumpling with a frilled hem, the colour of the inside of a shell. It leaps at a wall, splats itself into a round flat thing, and in its flat body a drawing moves that shows one of his tricks. No word in it.
 */
// @ts-nocheck
import { CanvasTexture, CircleGeometry, Group, Mesh, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import type { Frame } from '../../../core/frame';
import type { World } from '../../../core/world';
import { boulder, join, noise, strand } from '../../sculpt';
import { dyed, face, flesh, hewn } from '../clay';
import { createHelperState, stepHelperBeat, type HelperState, type Lesson } from './rules';

export * from './rules';

/** Draw one frame (0..5) of a wordless stop-motion lesson onto a 128x128 canvas. */
function drawLesson(ctx: CanvasRenderingContext2D, lesson: Lesson, frame: number, ink: string) {
  const t = frame / 5;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground line
  ctx.beginPath();
  ctx.moveTo(18, 98);
  ctx.lineTo(110, 98);
  ctx.stroke();

  const blob = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // three tiny eyestalk dots
    for (const ox of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.arc(cx + ox * 1.25, cy - ry - (ox ? 7 : 11), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + ox * 0.6, cy - ry + 3);
      ctx.lineTo(cx + ox * 1.25, cy - ry - (ox ? 7 : 11));
      ctx.stroke();
    }
  };

  if (lesson === 'spring') {
    const squash = frame < 2 ? 1 : 0;
    const y = squash ? 88 : 88 - Math.sin(((frame - 1) / 4) * Math.PI) * 52;
    blob(64, y, squash ? 20 : 11, squash ? 9 : 18);
    // upward arc arrow
    ctx.beginPath();
    ctx.moveTo(64, 72);
    ctx.lineTo(64, 24);
    ctx.moveTo(54, 34);
    ctx.lineTo(64, 24);
    ctx.lineTo(74, 34);
    ctx.stroke();
  } else if (lesson === 'slam') {
    const y = frame < 2 ? 32 : frame < 4 ? 32 + (frame - 1) * 26 : 86;
    blob(64, y, frame >= 4 ? 22 : 16, frame >= 4 ? 10 : 14);
    ctx.beginPath();
    ctx.moveTo(64, 20);
    ctx.lineTo(64, 78);
    ctx.moveTo(54, 68);
    ctx.lineTo(64, 78);
    ctx.lineTo(74, 68);
    ctx.stroke();
  } else if (lesson === 'throw') {
    blob(36, 86, 13, 12);
    // dashed arc + flying clay chunk
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(46, 78);
    ctx.quadraticCurveTo(72, 24, 98, 72);
    ctx.stroke();
    ctx.setLineDash([]);
    const cx = 46 + t * 52,
      cy = 78 - Math.sin(t * Math.PI) * 44;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // call: chunk zips back into him with concentric waves
    blob(38, 86, 13, 12);
    const cx = 98 - t * 50,
      cy = 84 - Math.sin(t * Math.PI) * 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    for (let r = 1; r <= 2; r++) {
      ctx.beginPath();
      ctx.arc(52, 76, 8 + r * 9 + (frame % 2) * 3, -0.7, 0.7);
      ctx.stroke();
    }
  }
}

/** The picture pressed into its clay: the groove, and the light on its lower edge. */
function press(ctx: CanvasRenderingContext2D, lesson: Lesson, frame: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#dcc7a0';
  ctx.fillRect(0, 0, 256, 256);
  for (const [off, ink] of [
    [1.4, '#fff1d2'],
    [-0.5, '#7d5a3c'],
    [0.3, '#4e3222'],
  ]) {
    ctx.setTransform(2, 0, 0, 2, off * 2, off * 2);
    drawLesson(ctx, lesson, frame, ink);
  }
}

const CORAL = ['#d9836f', '#d47a68', '#de8d78'];
/** Its hem: a thick ring of folds, lying flat (y up) or standing (z towards the eye). */
const frill = (R: number, r: number, folds: number, stands = false) => {
  const pts = Array.from({ length: folds * 8 }, (_, i) => {
    const a = (i / (folds * 8)) * Math.PI * 2,
      w = Math.sin(a * folds),
      q = R * (1 + 0.075 * w + 0.03 * noise(Math.cos(a) * 2, Math.sin(a) * 2, 5)),
      u = 0.024 * w;
    return stands ? [Math.cos(a) * q, Math.sin(a) * q, u] : [Math.cos(a) * q, u, Math.sin(a) * q];
  });
  return dyed(strand(pts, r, { sides: 9, step: 0.045, closed: true, bark: 0.25 }), '#d9826e');
};

/** `lessons`: what it shows, one after the other. `wide`: how big it is on the wall. */
export function buildHelper(
  given: HelperState | ((w: World) => HelperState) = createHelperState('canyon', -0.2, 0, 'throw'),
  o: { lessons?: Lesson[]; wide?: number; steps?: boolean; /** somebody else places it */ held?: boolean } = {},
) {
  const own = typeof given !== 'function',
    steps = o.steps ?? own;
  let state = own ? given : createHelperState('', 0, 0);
  const root = new Group(),
    plump = new Group(),
    flat = new Group(),
    clay = flesh({ rough: 0.62, bump: 0.6 }),
    lessons = o.lessons ?? [state.lesson],
    put = (g, m, to) => {
      const q = new Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      to.add(q);
      return q;
    };
  root.add(plump, flat);
  // ---- as it walks about
  const dome = hewn([0.5, 0.64, 0.47], { seed: 12, cuts: 210, uneven: 0.022, dyes: CORAL, sits: 0.34, detail: 72 });
  dome.g.translate(0, 0.27, 0);
  put(join([dome.g, frill(0.53, 0.075, 15).translate(0, 0.16, 0)]), clay, plump);
  const looks = face(
    {
      eyes: { x: 0.17, y: 0.53, z: 0.345, r: 0.115 },
      skin: '#d9826e',
      lid: '#cf7763',
      lips: '#a34d42',
      blush: '#e08f7b',
      mouth: { y: 0.32, z: 0.465, w: 0.09 },
    },
    clay,
  );
  plump.add(looks.root);
  // ---- on the wall
  const back = boulder([0.62, 0.62, 0.1], { seed: 14, rough: 0.05, detail: 40 });
  put(join([dyed(back, '#d47a68'), frill(0.66, 0.095, 17, true), dyed(strand(Array.from({ length: 30 }, (_, i) => [Math.cos((i / 30) * 6.2832) * 0.53, Math.sin((i / 30) * 6.2832) * 0.53, 0.1]), 0.035, { sides: 8, step: 0.05, closed: true, bark: 0.4 }), '#c96f5c')]), clay, flat); // prettier-ignore
  let ctx: CanvasRenderingContext2D | null = null,
    tex: CanvasTexture | null = null;
  const inner = new MeshStandardNodeMaterial({ color: '#dcc7a0', roughness: 0.8, metalness: 0 });
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    ctx = cv.getContext('2d');
    if (ctx) press(ctx, lessons[0], 0);
    tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    inner.map = tex;
    inner.color.set('#ffffff');
  }
  const disc = new CircleGeometry(0.53, 40).translate(0, 0, 0.108);
  put(disc, inner, flat).castShadow = false;
  flat.scale.setScalar(o.wide ?? 1);

  let beat = -1,
    shown = '',
    n = 0;
  const pose = (w?: World, b = 0) => {
    const s = state,
      k = s.flat,
      h = w?.hero,
      dx = h && h.shell === s.shell ? h.u - s.x : 0,
      air = s.phase === 'leap' || s.phase === 'peel';
    if (!o.held) root.position.set(s.x, s.y, s.z);
    const stuck = k > 0.5;
    plump.visible = !stuck;
    flat.visible = stuck;
    if (stuck) {
      // it hits the wall wide and thin, springs back, and settles
      const q = s.phase === 'splat' ? [1.22, 0.9][b % 2] : s.phase === 'peel' ? 0.9 : 1 + 0.012 * (b % 4 < 2 ? 1 : -1);
      flat.scale.set((o.wide ?? 1) * q, (o.wide ?? 1) * (2 - q), o.wide ?? 1);
      flat.rotation.z = s.phase === 'peel' ? 0.2 : 0.05;
      const at = Math.floor(s.t * 4),
        lesson = lessons[Math.floor(at / 18) % lessons.length],
        key = lesson + s.frame;
      if (ctx && tex && key !== shown) {
        shown = key;
        press(ctx, lesson, s.frame);
        tex.needsUpdate = true;
      }
      return;
    }
    const up = s.phase === 'wait' ? Math.max(0, s.y - s.homeY) : 0,
      sq = air ? 1.16 : up > 0.09 ? 1.08 : up < 0.02 ? 0.94 : 1;
    plump.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    plump.rotation.set(air ? -0.35 : 0, Math.max(-0.7, Math.min(0.7, dx * 0.25)), air ? -0.4 + 0.3 * (n++ % 2) : 0);
    looks.set({
      lid: air ? 0.05 : b % 41 < 2 ? 1 : 0.24,
      lookX: Math.max(-1, Math.min(1, dx * 0.2)),
      lookY: air ? 0.8 : 0.15,
      brow: -0.3,
      mood: air ? 'oh' : 'glad',
    });
  };
  pose();

  return {
    root,
    state,
    update(w: World, f: Frame) {
      if (f.beat === beat) return;
      beat = f.beat;
      if (!own) state = given(w);
      if (steps) stepHelperBeat(state, w.hero.shell, w.hero.u, 1 / 12);
      pose(w, f.beat);
    },
  };
}
