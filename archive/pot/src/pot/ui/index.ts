/**
 * The few things that are not in the world: the dark before the lamp goes on, which key does the thing
 * scratched on the wall, pause, and what he found. No boxes, no fonts.
 */
import type { Frame } from '../../core/frame';
import type { Thing, World } from '../../core/world';
import { delta, wallTop, walkR } from '../../core/geometry';
import { lastInput } from '../../input';
import { T, scaleOf } from '../../rules/tuning';
import { scratched } from './letters';

const INK = '#ead9c0',
  LIT = '#b9d63a',
  div = (css: string, html = '', tag = 'div') => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    e.innerHTML = html;
    return e;
  };
// ---- small chunks of clay with a mark pressed in
const LUMP = 'M-41-8C-42-30-30-41-8-42C14-44 34-41 40-22C46-4 44 20 32 33C18 45-14 45-29 36C-41 28-41 10-41-8Z',
  WIDE =
    'M-92-6C-94-28-80-39-46-40C0-43 50-43 78-37C95-31 95-10 92 10C89 30 74 38 40 40C0 42-46 43-74 37C-91 30-91 12-92-6Z';
const chunk = (mark: string, o: { wide?: boolean; hold?: boolean; h?: number } = {}) => {
  const h = o.h ?? 50,
    w = o.wide ? h * 2.05 : h,
    vb = o.wide ? '-100 -50 200 100' : '-50 -50 100 100';
  const round = (more: string) =>
    `<${o.wide ? 'rect x="-108" y="-57" width="216" height="114" rx="52"' : 'circle r="60"'} fill="none" stroke="${LIT}" stroke-width="7" stroke-linecap="round" pathLength="100" ${more}/>`;
  /* not a tap: a ring closes round it while it is held */ return `<svg width="${w}" height="${h}" viewBox="${vb}" style="overflow:visible${o.hold ? `;margin:0 ${Math.round(h * 0.14)}px` : ''}">${o.hold ? round('opacity=".22"') + round('stroke-dasharray="100 100" style="animation:ring 1.5s linear infinite"') : ''}<g${o.hold ? ' style="animation:hold 1.5s steps(9) infinite"' : ''}><path d="${o.wide ? WIDE : LUMP}" fill="#1a0d08" opacity=".5" transform="translate(3 6)"/><path d="${o.wide ? WIDE : LUMP}" fill="#8d5a41"/><path d="${o.wide ? WIDE : LUMP}" fill="none" stroke="#c08a66" stroke-width="3" opacity=".6" transform="translate(-1.5 -2) scale(.95)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="9"><g stroke="#c9946f" transform="translate(1.6 2.4)" opacity=".7">${mark}</g><g stroke="#2c150d">${mark}</g></g></g></svg>`;
};
const ARROW: Record<string, string> = {
  l: '<path d="M10-20L-14 0L10 20"/>',
  r: '<path d="M-10-20L14 0L-10 20"/>',
  u: '<path d="M-20 10L0-14L20 10"/>',
  d: '<path d="M-20-10L0 14L20-10"/>',
};
const X = '<path d="M-14-16L14 16M14-16L-14 16"/>',
  A = '<path d="M-16 18L0-18L16 18M-9 6H9"/>',
  Z = '<path d="M-14-15H14L-14 15H14"/>',
  C = '<path d="M15-11C5-22-17-16-17 0S5 22 15 11"/>',
  HOP = '<path d="M-20 10Q0-26 20 10"/>',
  FLING = '<path d="M-22 16Q-8-24 20-4M20-4h.1"/>',
  DOT = '<circle r="5"/>';
const stick = (dx: number, dy: number) =>
  `<circle r="7" opacity=".45"/><path d="M0 0L${dx * 24} ${dy * 24}"/><path d="M${dx * 24} ${dy * 24}h.1" stroke-width="22"/>`;
/** What to press, by what is in the player's hands. [mark, wide, hold] and '+' together or '>' then. */
type Key = [string, boolean?, boolean?] | '+' | '>';
const WAYS: Record<'keys' | 'pad' | 'touch', Record<string, Key[]>> = {
  keys: {
    run: [[ARROW.l], [ARROW.r]],
    jump: [[X]],
    press: [[ARROW.d]],
    print: [[ARROW.d, false, true]],
    crawl: [[ARROW.d], '+', [ARROW.r]],
    spring: [[ARROW.d, false, true], '>', [X]],
    slam: [[X], '>', [ARROW.d]],
    throw: [[C]],
    throwUp: [[ARROW.u], '+', [C]],
    call: [[Z]],
    plate: [[ARROW.d], '+', [C]],
    drop: [[ARROW.d], '+', [C]],
    gift: [[C]],
    pull: [[ARROW.d], '+', [ARROW.r]],
    door: [[ARROW.u]],
    rim: [[ARROW.u], [ARROW.d, false, true]],
    ring: [[ARROW.d, false, true]],
    wheel: [[ARROW.d], '+', [ARROW.r]],
    crawlL: [[ARROW.d], '+', [ARROW.l]],
    up: [[X]],
    string: [[ARROW.u]],
  },
  pad: {
    run: [[stick(1, 0)]],
    jump: [[A]],
    press: [[stick(0, 1)]],
    print: [[stick(0, 1), false, true]],
    crawl: [[stick(0.7, 0.7)]],
    spring: [[stick(0, 1), false, true], '>', [A]],
    slam: [[A], '>', [stick(0, 1)]],
    throw: [[X]],
    throwUp: [[stick(0, -1)], '+', [X]],
    call: [[X, false, true]],
    plate: [[stick(0, 1)], '+', [X]],
    drop: [[stick(0, 1)], '+', [X]],
    gift: [[X]],
    pull: [[stick(0.7, 0.7)]],
    door: [[stick(0, -1)]],
    rim: [[stick(0, -1)], [stick(0, 1), false, true]],
    ring: [[stick(0, 1), false, true]],
    wheel: [[stick(0.7, 0.7)]],
    crawlL: [[stick(-0.7, 0.7)]],
    up: [[A]],
    string: [[stick(0, -1)]],
  },
  touch: {
    run: [[stick(1, 0)]],
    jump: [[HOP]],
    press: [[stick(0, 1)]],
    print: [[stick(0, 1), false, true]],
    crawl: [[stick(0.7, 0.7)]],
    spring: [[stick(0, 1), false, true], '>', [HOP]],
    slam: [[HOP], '>', [stick(0, 1)]],
    throw: [[FLING]],
    throwUp: [[stick(0, -1)], '+', [FLING]],
    call: [[FLING, false, true]],
    plate: [[stick(0, 1)], '+', [FLING]],
    drop: [[stick(0, 1)], '+', [FLING]],
    gift: [[FLING]],
    pull: [[stick(0.7, 0.7)]],
    door: [[stick(0, -1)]],
    rim: [[stick(0, -1)], [stick(0, 1), false, true]],
    ring: [[stick(0, 1), false, true]],
    wheel: [[stick(0.7, 0.7)]],
    crawlL: [[stick(-0.7, 0.7)]],
    up: [[HOP]],
    string: [[stick(0, -1)]],
  },
};
void DOT;
// ---- what he found
const PRINT = (on: boolean, ink = INK, lit = LIT) =>
  `<svg width="30" height="38" viewBox="-15 -19 30 38" fill="none" stroke="${on ? lit : ink}" stroke-width="1.7" stroke-linecap="round" opacity="${on ? 1 : 0.28}">${[3, 6, 9, 12].map((r) => `<path d="M${-r} ${r * 0.9}C${-r * 1.15} ${-r * 0.9} ${-r * 0.5} ${-r * 1.4} 0 ${-r * 1.4}S${r * 1.15} ${-r * 0.9} ${r} ${r * 0.9}"/>`).join('')}<path d="M0 0V9M-5 13Q0 16 5 13"/></svg>`;
const WHO: Record<string, (c: string) => string> = {
  crust: (c) =>
    `<path d="M-17 12C-20-4-13-14 0-14S20-6 17 12Z"/><path d="M-1-14L-4-6L1-3L-2 4" stroke="${c}" stroke-width="3.4"/><path d="M-10 1l5 1M5 2l5-1M-6 8l4 2l5-1l3-2"/>`,
  cutout: (c) =>
    `<path d="M-15 14L-15-14Q0-10 15-14L15 14Q8 8 0 8T-15 14Z"/><path d="M0-6L2.4-1L8 0L4 3.6L5 9L0 6.4L-5 9L-4 3.6L-8 0L-2.4-1Z" fill="${c}" stroke="${c}"/><path d="M-5-8v.1M5-8v.1" stroke-width="3"/>`,
  slice: (c) =>
    `<path d="M-12 14V2L12-3V14Z"/><path d="M-14-1C-13-14-5-18 2-17S14-12 13-7Z"/><path d="M-13 1L13-5" stroke="${c}" stroke-width="3.4"/><path d="M-6-9q2-2 4 0M3-11q2-2 4 0"/>`,
};
/** One row, or two even ones where one is too wide. */
const rows = (all: string[]) =>
  `<div style="display:flex;gap:9px;justify-content:center;flex-wrap:wrap;margin:0 auto;max-width:${all.length * 39 > Math.min(560, innerWidth * 0.9) ? Math.ceil(all.length / 2) * 39 + 6 : 600}px">${all.join('')}</div>`;
const friendsRow = (w: World, ink = INK, lit = LIT, gap = 16) =>
  `<div style="display:flex;gap:${gap}px;justify-content:center">${Object.keys(WHO)
    .map((k) => {
      const on = w.friends.includes(k);
      return `<svg width="46" height="42" viewBox="-22 -20 44 40" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" opacity="${on ? 1 : 0.28}">${WHO[k](on ? lit : 'none')}</svg>`;
    })
    .join('')}</div>`;
const prints = (w: World, ink = INK, lit = LIT) =>
    w.things.filter((t) => t.def.kind === 'print').map((t) => PRINT(w.prints.includes(t.def.id), ink, lit)),
  found = (w: World) => `<div style="margin-bottom:14px">${friendsRow(w)}</div>${rows(prints(w))}`;
/** The same on bright wood in the morning, and flat, so that nothing of it lies over him. */
const atEnd = (w: World) => {
  const ink = '#4a2c1a',
    lit = '#4f7000';
  return `<div style="display:flex;flex-wrap:wrap;gap:6px 26px;align-items:center;justify-content:center">${friendsRow(w, ink, lit, 8)}<div style="max-width:94vw">${rows(prints(w, ink, lit))}</div></div>`;
};

export function createUi(w: World, o: { sound(on: boolean): void; forget(): void; quiet?: boolean; again?: boolean }) {
  const css = document.createElement('style');
  css.textContent = `@keyframes swing{0%,100%{transform:rotate(2.6deg)}50%{transform:rotate(-2.6deg)}}@keyframes hold{0%,20%{transform:scale(1)}30%,92%{transform:scale(1.06,.84)}}@keyframes ring{0%,24%{stroke-dashoffset:100}90%,100%{stroke-dashoffset:0}}@keyframes shake{0%,100%{margin-left:0}20%,60%{margin-left:-7px}40%,80%{margin-left:7px}}[data-ui] button{all:unset;cursor:pointer;padding:12px 18px;display:block;margin:0 auto;opacity:.82;-webkit-tap-highlight-color:transparent}[data-ui] button:hover,[data-ui] button:focus-visible{opacity:1;transform:rotate(-1.2deg) scale(1.05)}`;
  document.head.append(css);
  const root = div('position:fixed;inset:0;z-index:10;pointer-events:none;overflow:hidden'),
    hint = div(
      'position:absolute;left:0;right:0;display:flex;gap:10px;align-items:center;justify-content:center;opacity:0;transition:opacity .3s',
    ),
    veil = div(
      'position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(9,10,20,.72);pointer-events:auto;text-align:center',
    ),
    end = div(
      'position:absolute;left:0;right:0;bottom:2.2%;text-align:center;opacity:0;transition:opacity 1.2s;pointer-events:none;transform-origin:50% 100%',
    ),
    skip = div(
      'position:absolute;right:26px;bottom:calc(24px + env(safe-area-inset-bottom));opacity:0;transition:opacity .2s',
      `<svg width="46" height="46" viewBox="-23 -23 46 46" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle r="18" opacity=".25"/><circle r="18" stroke-dasharray="113.1" stroke-dashoffset="113.1" transform="rotate(-90)"/><path d="M-7-6L-1 0L-7 6M2-6L8 0L2 6"/></svg>`,
    ),
    dot = div(
      'position:absolute;right:calc(10px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top));padding:8px;pointer-events:auto;cursor:pointer;opacity:0;transition:opacity .4s',
      chunk('<path d="M-12-16V16M12-16V16"/>', { h: 34 }),
    );
  for (const e of [veil, end, dot]) e.dataset.ui = '';
  const dark = div(
    `position:absolute;inset:0;background:radial-gradient(circle at 82% 26%,rgba(24,40,84,.35),rgba(5,7,16,.9) 62%);pointer-events:auto;cursor:pointer`,
    `<div style="position:absolute;left:${innerWidth > innerHeight ? '27%' : '30%'};top:-14px;transform-origin:50% 0;animation:swing 3.4s ease-in-out infinite"><svg width="60" height="${Math.round(innerHeight * 0.46)}" viewBox="0 0 60 ${Math.round(innerHeight * 0.46)}" style="overflow:visible"><path d="M30 0V${Math.round(innerHeight * 0.46) - 34}" stroke="#b79f7e" stroke-width="2.4" stroke-dasharray="7 2.6"/><g transform="translate(30 ${Math.round(innerHeight * 0.46) - 20})"><path d="M0-15C9-15 12-6 12 3S7 18 0 18S-12 12-12 3S-9-15 0-15Z" fill="#9a6a3f"/><path d="M-7-6Q-9 4-5 11" stroke="#d9a874" stroke-width="2.6" fill="none" stroke-linecap="round"/></g></svg></div><div data-go style="position:absolute;left:0;right:0;bottom:${o.again ? 9 : 15}%;text-align:center;opacity:.86"></div>`,
  );
  // a page inside a page hears no keys until it has been clicked: ask for what will work
  const ask = dark.querySelector('[data-go]') as HTMLElement,
    touch = matchMedia('(pointer:coarse)').matches,
    word = () => {
      const k = touch ? 'tap' : document.hasFocus() ? 'press any key' : 'click';
      if (ask.dataset.go !== k) {
        ask.dataset.go = k;
        (ask.firstElementChild as HTMLElement).innerHTML = scratched(k, 21);
      }
    },
    start = div('');
  ask.append(start);
  for (const e of ['focus', 'blur']) addEventListener(e, word);
  word();
  root.append(hint, end, skip, dot, veil, dark);
  const ring = skip.querySelectorAll('circle')[1] as SVGCircleElement;
  document.body.append(root);
  if (o.quiet) dark.remove();
  let started = !!o.quiet,
    paused = false,
    sound = true,
    endT = -1,
    showing = '',
    tick = 0,
    padWas = false;
  const done: Record<string, number> = {},
    lines = {
      go: scratched('go on', 24),
      on: scratched('sound on', 24),
      off: scratched('sound off', 24),
      over: scratched('start over', 24),
      again: scratched('again', 24),
      full: scratched('fill the screen', 24),
      small: scratched('small again', 24),
    },
    over = () => {
      o.forget();
      location.reload();
    };
  const begin = () => {
    if (started) return;
    started = true;
    w.events.push({ type: 'cue', id: 'lamp', shell: w.hero.shell, u: w.hero.u, y: w.hero.y });
    [0.2, 0.85, 0.1, 0.6, 0].forEach((v, k) =>
      setTimeout(
        () => {
          dark.style.opacity = String(v);
          if (k === 4) dark.remove();
        },
        70 + k * 85,
      ),
    );
  }; // an old lamp: it thinks about it first
  const button = (html: string, f: () => void) => {
    const b = div('', html, 'button') as HTMLButtonElement;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      f();
    });
    return b;
  };
  const pause = (v: boolean) => {
    if (!started || endT > 0 || v === paused) return;
    paused = v;
    veil.style.display = v ? 'flex' : 'none';
    if (!v) return;
    veil.innerHTML = '';
    const box = div('', `<div style="margin-bottom:22px">${found(w)}</div>`),
      go = button(lines.go, () => pause(false)),
      snd = button(sound ? lines.on : lines.off, () => {
        sound = !sound;
        o.sound(sound);
        snd.innerHTML = sound ? lines.on : lines.off;
      });
    box.append(go, snd);
    if (document.fullscreenEnabled) {
      const full = button(document.fullscreenElement ? lines.small : lines.full, () => {
        const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        p.then(
          () => pause(false),
          () => full.remove(),
        );
      });
      box.append(full);
    }
    box.append(button(lines.over, over));
    veil.append(box);
    go.focus({ preventScroll: true });
  };
  if (o.again) {
    start.style.marginBottom = '2px';
    requestAnimationFrame(() => {
      ask.prepend(div('margin-bottom:16px', found(w)));
    });
    const b = button(scratched('start over', 15), over);
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    ask.dataset.ui = '';
    ask.append(b);
  }
  dark.addEventListener('pointerdown', begin);
  dot.addEventListener('click', () => pause(true));
  veil.addEventListener('click', (e) => {
    if (e.target === veil) pause(false);
  });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (!started) {
      if ((e.target as HTMLElement | null)?.closest?.('button')) return;
      if (!e.metaKey && !e.ctrlKey && !e.altKey) begin();
    } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') pause(!paused);
    else if (e.key === 'm' || e.key === 'M') {
      sound = !sound;
      o.sound(sound);
    }
  });
  let moved = 0;
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') moved = performance.now();
  });
  /** A row of keys, as chunks. */
  const keys = (row: Key[], h = 50) =>
    row
      .map((k) =>
        k === '+'
          ? ''
          : k === '>'
            ? `<svg width="22" height="22" viewBox="-11 -11 22 22" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"><path d="M-7 0H7M2-5L7 0L2 5"/></svg>`
            : chunk(k[0], { wide: k[1], hold: k[2], h }),
      )
      .join('');
  /** Somebody stands there with open hands: the sign hangs over that one's head, for as long as it asks. */
  const wish = div(
    'position:absolute;left:0;top:0;display:flex;opacity:0;transition:opacity .25s;will-change:transform',
  );
  let wishes = '',
    wishT = 0;
  const asking = (f: Frame) => {
    const h = w.hero,
      off = h.mode === 'held' || endT >= 0,
      near = (t: Thing) =>
        Math.abs(t.y - h.y) < 1.6 &&
        Math.abs(delta(w.level.shells[h.shell], t.u, h.u)) * walkR(w.level.shells[h.shell], h.y) < 4.6;
    // the shy one would rather not. What he wants first is that somebody is small and still
    const shy =
        off || h.squash > 0.8
          ? undefined
          : w.things.find(
              (t) =>
                t.def.who === 'cutout' &&
                !t.on &&
                t.shell === h.shell &&
                (t.data.mode === 'see' || t.data.mode === 'need') &&
                !w.friends.includes('cutout') &&
                near(t),
            ),
      who = off
        ? undefined
        : (w.things.find((t) => t.def.kind === 'friend' && t.data.mode === 'ask' && t.shell === h.shell && t.t > 1.6) ??
          shy);
    wishT = who ? wishT + f.dt : 0;
    if (!who) {
      wish.style.opacity = '0';
      wishes = '';
      return false;
    }
    const s = w.level.shells[who.shell],
      px = innerHeight / f.cam.view,
      dev = lastInput(),
      want = `${dev}:${who.def.id}:${who === shy}`;
    if (want !== wishes) {
      wishes = want;
      wish.innerHTML = keys(who === shy ? WAYS[dev].print : WAYS[dev].gift, 44);
      if (!wish.parentElement) root.prepend(wish);
    }
    const x = innerWidth / 2 + Math.sin(delta(s, who.u, f.cam.a)) * walkR(s, who.y) * px,
      y = innerHeight / 2 - (who.y + (who.def.who === 'crust' ? 1.12 : 1.35) - f.cam.y) * px,
      bob = [0, 1, 3, 4, 3, 1][(f.beat >> 1) % 6];
    wish.style.transform = `translate(${Math.round(Math.max(30, Math.min(innerWidth - 30, x)))}px,${Math.round(Math.max(40, y) - bob)}px) translate(-50%,-100%)`;
    wish.style.opacity = '1';
    return true;
  };
  /** How much of himself he has on him, and how much is out there: a row of pinches over his head, for a moment, whenever that changes. */
  const clay = div(
    'position:absolute;left:0;top:0;display:flex;gap:3px;opacity:0;transition:opacity .25s;will-change:transform',
  );
  let clays = '',
    clayT = 0;
  root.prepend(clay);
  const pinches = (f: Frame) => {
    const h = w.hero;
    for (const e of f.events)
      if (e.type === 'throw' || e.type === 'absorb' || e.type === 'empty') {
        clayT = e.type === 'empty' ? 2.4 : 1.6;
        if (e.type === 'empty') {
          clay.style.animation = 'none';
          void clay.offsetWidth;
          clay.style.animation = 'shake .4s';
        }
      }
    clayT -= f.dt;
    const on = clayT > 0 && h.mode !== 'held' && h.mode !== 'door' && h.mode !== 'lost' && endT < 0;
    clay.style.opacity = on ? '1' : '0';
    if (!on) return;
    const want = `${h.size}/${h.max}`;
    if (want !== clays) {
      clays = want;
      clay.innerHTML = Array.from(
        { length: h.max },
        (_, i) =>
          `<svg width="15" height="15" viewBox="-50 -50 100 100" style="overflow:visible"><path d="${LUMP}" fill="${i < h.size ? '#a9cf1c' : 'rgba(20,10,6,.45)'}" stroke="${i < h.size ? '#43560a' : INK}" stroke-width="${i < h.size ? 9 : 7}" stroke-opacity="${i < h.size ? 1 : 0.7}"/></svg>`,
      ).join('');
    }
    const s = w.level.shells[h.shell],
      px = innerHeight / f.cam.view,
      x = innerWidth / 2 + (s.flat ? h.u - f.cam.a : Math.sin(delta(s, h.u, f.cam.a)) * walkR(s, h.y)) * px,
      y = innerHeight / 2 - (h.y + 1.3 * scaleOf(h.size) + 0.22 - f.cam.y) * px;
    clay.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(24, y))}px) translate(-50%,-100%)`;
  };
  const used = new Set<Thing>();
  let at: Thing | null = null /* the drawing the sign belongs to: once he has done what it says, there, it goes */,
    kept = '',
    keptT = 0,
    nil = 0,
    onRim = 0,
    onRing = false,
    onRidge = 0,
    idle = 0; // a hint stays a while: he may be in the air when it matters
  /** Somebody or something else moves him just now: a scene, a door, the string. */
  const carried = () => w.hero.mode === 'held' || w.hero.mode === 'door' || (w.hero.mode === 'cling' && w.hero.vy > 6);
  const near = (): string => {
    const n = nearest();
    if (n) {
      if (n !== kept && (w.hero.on || !kept)) kept = n;
      if (n === kept) keptT = 2.6;
    } else if ((keptT -= 0.15) < 0 || carried()) kept = '';
    return kept;
  };
  const nearest = (): string => {
    let best = '',
      d0 = 3.1;
    at = null;
    const h = w.hero,
      s = w.level.shells[h.shell];
    if (carried()) return '';
    if (idle > 1.4) return 'wheel';
    if (onRidge > 0.9 && (done.up ?? 0) < 2) return 'up';
    if (onRim > 2.2) return onRing ? 'ring' : 'rim';
    /* at the lowest label, once there is one far above to go back to */ if (h.on && h.shell === 'out' && h.y < 1) {
      const low = w.things.find((t) => t.def.id === 'check-pan');
      if (
        low &&
        Math.abs(delta(s, low.u, h.u)) * walkR(s, h.y) < 1.4 &&
        w.things.some((t) => t.def.kind === 'check' && t.shell === 'out' && t.data.stamped && t.y > low.y + T.stringUp)
      )
        return 'string';
    }
    /* she is not for sliding into, and nothing is written about her */ if (
      w.things.some(
        (t) =>
          t.def.kind === 'finial' &&
          t.shell === h.shell &&
          Math.hypot(delta(s, t.u, h.u) * walkR(s, h.y), t.y - h.y) < 3.2,
      )
    )
      return '';
    for (const t of w.things)
      if (
        t.def.kind === 'print' &&
        !t.on &&
        h.on &&
        t.shell === h.shell &&
        Math.abs(t.y - h.y) < 0.6 &&
        Math.abs(delta(s, t.u, h.u)) * walkR(s, h.y) < 1
      )
        return 'print';
    /* he may have opened the first one by falling on it, and learned nothing */ for (const t of w.things)
      if (
        t.def.kind === 'hint' &&
        !used.has(t) &&
        t.shell === h.shell &&
        t.def.art &&
        WAYS.keys[t.def.art] /* some drawings only tell, there is nothing to press */ &&
        Math.abs(t.y - h.y) < 2.6
      ) {
        const d = Math.hypot(delta(s, t.u, h.u) * walkR(s, h.y), (t.y - h.y - 0.7) * 1.6);
        if (d < d0) {
          d0 = d;
          best = t.def.art;
          at = t;
        }
      }
    if (best === 'crawl') {
      let side = 0,
        near = 2.6;
      /* the arrow points to what there is to get under */ for (const b of s.blocks) {
        const dx = delta(s, (b.u0 + b.u1) / 2, h.u) * walkR(s, h.y);
        if (b.y0 > h.y + 0.2 && b.y0 < h.y + 1.3 && Math.abs(dx) < near) {
          near = Math.abs(dx);
          side = dx;
        }
      }
      if (side < 0) best = 'crawlL';
    }
    return best;
  };
  return {
    get started() {
      return started;
    },
    get paused() {
      return paused;
    },
    /** Holding a button during a scene: a ring closes, then the scene is over. */
    skipping(k: number) {
      const on = k > 0.16;
      skip.style.opacity = on ? '.9' : '0';
      if (on) ring.style.strokeDashoffset = String(113.1 * (1 - k));
    },
    update(w: World, f: Frame) {
      let pad: Gamepad | null | undefined;
      try {
        pad = navigator.getGamepads?.()[0];
      } catch {
        /* not here */
      }
      const down = !!pad?.buttons.some((b) => b.pressed);
      if (down && !padWas) {
        if (!started) begin();
        else if (pad!.buttons[9]?.pressed) pause(!paused);
      }
      padWas = down;
      if (!started) return;
      for (const e of f.events) {
        const k =
          e.type === 'throw'
            ? e.mood === 'up'
              ? 'throwUp'
              : e.mood === 'down'
                ? 'drop'
                : 'throw'
            : e.type === 'slam'
              ? e.power
                ? 'slam'
                : ''
              : e.type === 'squash'
                ? 'press'
                : e.type === 'friend'
                  ? 'gift'
                  : e.type;
        if (k) {
          done[k] = (done[k] ?? 0) + 1;
          if (k === kept) {
            nearest();
            if (at && (at as Thing).def.art === k) used.add(at);
            kept = '';
          }
        }
        if (e.type === 'cue' && e.id === 'end') endT = 0;
        if (e.type === 'string' || e.type === 'pour' || e.type === 'door') kept = '';
        if (e.type === 'empty' && w.chunks.length) nil = 3.4;
        else if (e.type === 'call') nil = 0;
      }
      nil -= f.dt; // he has none left: show the whistle, however often he has used it
      if (endT >= 0) {
        endT += f.dt;
        if (endT > 4.6 && end.style.opacity === '0') {
          end.innerHTML = atEnd(w);
          end.append(button(scratched('again', 22, '#4a2c1a'), over));
          end.style.transform = `scale(${Math.min(1, innerHeight / 620)})`;
          end.style.opacity = '1';
          end.style.pointerEvents = 'auto';
        }
      }
      {
        const h = w.hero;
        /* the two rings below the rim are a way down too, for somebody who has been up there and seen who is missing */ onRing =
          !!w.flags.mouth && !!h.on?.startsWith('collar');
        onRim =
          h.on &&
          h.mode === 'ground' &&
          h.shell === 'out' &&
          (onRing || h.y > wallTop(w.level.shells.out, w.grow) - 0.4) &&
          !w.flags.finale &&
          Math.abs(h.vx) < 0.3
            ? onRim + f.dt
            : 0;
        /* the wheel turns, and he does not pull */ idle =
          w.front !== null && h.mode !== 'held' ? (h.mode === 'pull' ? Math.min(idle, 0.4) : idle + f.dt) : 0;
        if (h.mode === 'pull') idle = 0;
        /* the lip he has pulled up is a step: next he has to jump */ if (!h.on?.startsWith('ridge')) {
          if (onRidge > 0.2 && h.vy > 4) done.up = (done.up ?? 0) + 1;
          onRidge = 0;
        } else onRidge = Math.abs(h.vx) < 0.3 && h.mode !== 'pull' ? onRidge + f.dt : 0;
      }
      const asks = asking(f);
      pinches(f);
      if ((tick += f.dt) > 0.15) {
        tick = 0;
        const dev = lastInput(),
          art = asks ? '' : nil > 0 ? 'call' : near(),
          want =
            art &&
            (nil > 0 || (done[art === 'crawlL' ? 'crawl' : art] ?? 0) < (art === 'print' ? 3 : 2)) &&
            WAYS[dev][art]
              ? `${dev}:${art}`
              : '';
        if (want !== showing) {
          showing = want;
          hint.style.opacity = want ? '1' : '0';
          if (want) {
            hint.style[dev === 'touch' ? 'top' : 'bottom'] =
              dev === 'touch' ? 'calc(26px + env(safe-area-inset-top))' : '34px';
            hint.style[dev === 'touch' ? 'bottom' : 'top'] = 'auto';
            hint.innerHTML = keys(WAYS[dev][art]);
          }
        }
      }
      dot.style.opacity = endT < 0 && (lastInput() === 'touch' || performance.now() - moved < 2500) ? '.75' : '0';
      dot.style.pointerEvents = dot.style.opacity === '0' ? 'none' : 'auto';
    },
  };
}
