/**
 * Two thumbs. Left half: a stick that appears wherever the thumb comes down (down = press, up = aim up and enter holes, down and sideways = both).
 * Right half: jump anywhere; the throw chunk sits up and to the left of where the thumb rests (tap: throw, hold: wind up), and above it the open mouth (call it home, eat).
 * They look like soft chunks of dark clay with a pale rim and a mark in pale clay, so that they stand out from brown, grey and night alike. On a touch screen they are there from the start.
 */
import { clamp } from '../core/math';

export interface StickState {
  x: number;
  up: boolean;
  down: boolean;
}
/** Thumb offset in stick lengths (1 = as far as it goes; +y is down) to what he is told. was: the last answer, so nothing flickers at the edges. */
export function stick(dx: number, dy: number, was: StickState): StickState {
  const run = Math.abs(dx),
    x = run < (was.x !== 0 ? 0.16 : 0.24) ? 0 : Math.sign(dx) * clamp(0.45 + (run - 0.2) * 1.4, 0, 1);
  const down = dy > (was.down ? 0.34 : 0.48) && dy > run * 0.45,
    up = -dy > (was.up ? 0.38 : 0.52) && -dy > run * 0.7;
  return { x: (down || up) && x !== 0 && run > 0.3 ? Math.sign(x) : x, up, down };
}
/** Where things sit, in CSS pixels, for this screen and its notches. */
export function layout(w: number, h: number, pad: { l: number; r: number; b: number }) {
  const u = clamp(Math.min(w, h) / 390, 0.85, 1.35),
    jump = 58 * u,
    thr = 40 * u,
    wide = w > h;
  return {
    reach: 54 * u,
    base: 62 * u,
    knob: 31 * u,
    jump: { x: w - pad.r - jump - 26 * u, y: h - pad.b - jump - 26 * u, r: jump },
    // held upright, the two sit at the two sides of jump's top; lying down, throw has room beside it
    throw: wide
      ? { x: w - pad.r - jump * 2 - thr - 34 * u, y: h - pad.b - jump - 62 * u, r: thr }
      : { x: w - pad.r - jump * 2 - 26 * u, y: h - pad.b - jump * 2 - thr - 20 * u, r: thr },
    call: {
      x: w - pad.r - (wide ? 26 * u + jump * 0.85 : 50 * u),
      y: h - pad.b - jump * 2 - (wide ? 64 : 70) * u,
      r: 30 * u,
    },
    rest: { x: pad.l + 92 * u, y: h - pad.b - 96 * u },
  };
}
/** Which one a right thumb means. A drawn mark is always itself; around them call and throw listen a little further, and the rest is jump. */
export const roleAt = (
  x: number,
  y: number,
  w: number,
  l: ReturnType<typeof layout>,
): 'stick' | 'throw' | 'jump' | 'call' => {
  if (x < w * 0.44) return 'stick';
  const far = (b: { x: number; y: number }) => Math.hypot(x - b.x, y - b.y);
  for (const role of ['jump', 'throw', 'call'] as const) if (far(l[role]) <= l[role].r) return role;
  if (far(l.call) < l.call.r * 1.25) return 'call';
  return far(l.throw) < Math.min(l.throw.r * 1.75, far(l.jump)) ? 'throw' : 'jump';
};

const LUMP = (d: string, mark: string) =>
  `<svg viewBox="-60 -60 120 120" width="100%" height="100%" style="display:block;overflow:visible"><defs><radialGradient id="g" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="#a06b50"/><stop offset=".3" stop-color="#6b4433"/><stop offset=".75" stop-color="#3f261e"/><stop offset="1" stop-color="#23130f"/></radialGradient><filter id="s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#080508" flood-opacity=".6"/></filter></defs><path d="${d}" fill="url(#g)" style="fill-opacity:var(--full,1)" filter="url(#s)"/><path d="${d}" fill="none" stroke="#f3dcc0" stroke-opacity=".8" stroke-width="3"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1c100e" stroke-width="9" transform="translate(1.2 2.5)">${mark}</g><g stroke="#f3dcc0" stroke-width="8">${mark}</g></g></svg>`;
export const BLOB = [
  'M-51 9C-58-12-47-38-24-48C-8-56 14-50 30-44C49-36 57-14 52 8C49 27 38 45 16 49C-2 54-20 53-35 41C-45 33-48 22-51 9Z',
  'M-52-2C-52-24-42-42-20-49C2-55 21-54 37-39C51-27 55-9 51 13C48 32 32 48 9 50C-14 53-33 49-44 32C-51 21-52 10-52-2Z',
  'M-49-11C-45-34-25-51-3-50C22-51 44-42 50-19C56 1 51 25 35 39C17 53-9 52-28 46C-47 39-54 11-49-11Z',
];

export function createTouch(target: Window, used: () => void) {
  const doc = target.document;
  if (!doc?.body) return null;
  const root = doc.createElement('div'),
    part = (d: number, mark: string) => {
      const e = doc.createElement('div');
      e.style.cssText = 'position:absolute;left:0;top:0;will-change:transform,opacity;transition:opacity .25s';
      e.innerHTML = LUMP(BLOB[d], mark)
        .replaceAll('id="g"', `id="tg${d}"`)
        .replaceAll('url(#g)', `url(#tg${d})`)
        .replaceAll('id="s"', `id="ts${d}"`)
        .replaceAll('url(#s)', `url(#ts${d})`);
      root.append(e);
      return e;
    };
  root.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;transition:opacity .35s;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none';
  root.setAttribute('aria-hidden', 'true');
  const base = part(0, '<path d="M-34 0h.1M34 0h.1M0-34v.1M0 34v.1"/>'),
    knob = part(2, ''),
    jump = part(1, '<path d="M-20 10Q0-26 20 10"/>'),
    thr = part(2, '<path d="M-22 16Q-8-24 20-4"/><path d="M20-4h.1" stroke-width="15"/>'),
    eat = part(0, '<path d="M-24-6Q0 34 24-6Z"/>');
  const probe = doc.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding:0 env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  doc.body.append(root, probe);
  const fingers = new Map<number, 'stick' | 'jump' | 'throw' | 'call'>(),
    tapped = { jump: false, throw: false, call: false, stick: false };
  let L = layout(target.innerWidth, target.innerHeight, { l: 0, r: 0, b: 0 }),
    st: StickState = { x: 0, up: false, down: false },
    cx = 0,
    cy = 0,
    tx = 0,
    ty = 0;
  const at = (e: HTMLElement, x: number, y: number, r: number, press = 1, sy = press) => {
      e.style.width = e.style.height = `${r * 2}px`;
      e.style.transform = `translate(${x - r}px,${y - r}px) scale(${press},${sy})`;
    },
    held = (r: string) => {
      for (const v of fingers.values()) if (v === r) return true;
      return false;
    };
  const draw = () => {
    const s = held('stick'),
      x = s ? cx : L.rest.x,
      y = s ? cy : L.rest.y;
    at(base, x, y, L.base);
    // at rest only rim and dots: he comes out of the holes right behind it
    for (const e of [base, knob]) e.style.setProperty('--full', s ? '1' : '.12');
    base.style.opacity = s ? '.8' : '.6';
    at(knob, x + (s ? tx - cx : 0), y + (s ? ty - cy : 0), L.knob, s && st.down ? 1.12 : 1, s && st.down ? 0.8 : 1);
    knob.style.opacity = s ? '1' : '.7';
    const j = held('jump'),
      t = held('throw');
    at(jump, L.jump.x, L.jump.y, L.jump.r, j ? 1.05 : 1, j ? 0.88 : 1);
    jump.style.opacity = j ? '1' : '.8';
    at(thr, L.throw.x, L.throw.y, L.throw.r, t ? 1.06 : 1, t ? 0.86 : 1);
    thr.style.opacity = t ? '1' : '.8';
    const c = held('call');
    at(eat, L.call.x, L.call.y, L.call.r, c ? 1.06 : 1, c ? 0.86 : 1);
    eat.style.opacity = c ? '1' : '.8';
  };
  const fit = () => {
    const c = target.getComputedStyle(probe),
      n = (v: string) => Number.parseFloat(v) || 0;
    L = layout(target.innerWidth, target.innerHeight, {
      l: n(c.paddingLeft),
      r: n(c.paddingRight),
      b: n(c.paddingBottom),
    });
    draw();
  };
  fit();
  target.addEventListener('resize', fit);
  const show = (on: boolean) => {
    const o = on ? '1' : '0';
    if (root.style.opacity !== o) root.style.opacity = o;
  };
  if (target.matchMedia?.('(pointer: coarse)').matches) root.style.opacity = '1'; // there to be pressed
  const ours = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return !t || typeof t.closest !== 'function' || !t.closest('button, a, input, select, textarea, [data-ui]');
  };
  const steer = () => {
    const dx = tx - cx,
      dy = ty - cy,
      d = Math.hypot(dx, dy);
    if (d > L.reach) {
      tx = cx + (dx / d) * L.reach;
      ty = cy + (dy / d) * L.reach;
    }
    st = stick((tx - cx) / L.reach, (ty - cy) / L.reach, st);
  };
  target.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch' || !ours(e)) return;
      e.preventDefault();
      used();
      show(true);
      let role = roleAt(e.clientX, e.clientY, target.innerWidth, L);
      if (role === 'stick' && held('stick')) return;
      fingers.set(e.pointerId, role);
      tapped[role] = true;
      if (role === 'stick') {
        const m = L.base * 0.8;
        cx = tx = Math.max(m, e.clientX);
        cy = ty = Math.min(target.innerHeight - m * 0.7, e.clientY);
        st = { x: 0, up: false, down: false };
      }
      draw();
    },
    { passive: false },
  );
  target.addEventListener('pointermove', (e) => {
    if (fingers.get(e.pointerId) !== 'stick') return;
    const dx = e.clientX - cx,
      dy = e.clientY - cy,
      d = Math.hypot(dx, dy),
      far = L.reach * 1.25;
    if (d > far) {
      cx += (dx / d) * (d - far);
      cy += (dy / d) * (d - far);
    } // it follows a thumb that wanders, so turning round is always a short way
    tx = e.clientX;
    ty = e.clientY;
    steer();
    draw();
  });
  const lift = (e: PointerEvent) => {
    const r = fingers.get(e.pointerId);
    if (!r) return;
    fingers.delete(e.pointerId);
    if (r === 'stick') st = { x: 0, up: false, down: false };
    draw();
  };
  target.addEventListener('pointerup', lift);
  target.addEventListener('pointercancel', lift);
  const drop = () => {
    fingers.clear();
    st = { x: 0, up: false, down: false };
    draw();
  };
  target.addEventListener('blur', drop);
  doc.addEventListener('visibilitychange', drop);
  // the page itself stays put: no scrolling, zooming, or menus under a long press
  for (const t of ['touchstart', 'touchmove', 'touchend'])
    doc.addEventListener(
      t,
      (e) => {
        if (ours(e) && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart'])
    doc.addEventListener(
      t,
      (e) => {
        if (ours(e)) e.preventDefault();
      },
      { passive: false },
    );
  doc.addEventListener('contextmenu', (e) => {
    if (ours(e)) e.preventDefault();
  });
  return {
    stick: () => st,
    jump: () => tapped.jump || held('jump'),
    throw: () => tapped.throw || held('throw'),
    call: () => tapped.call || held('call'),
    seen: () => {
      tapped.jump = tapped.throw = tapped.call = tapped.stick = false;
    },
    show,
    busy: () => fingers.size > 0,
  };
}
