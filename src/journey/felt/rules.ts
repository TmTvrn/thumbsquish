/** What the places of the felt country share, without a picture in it: loose wool, nets of threads, wind that is breathed, dew, and ground that ravels. */
import { clamp } from '../../core/math';
import type { Ledge, ThingDef } from '../../core/level';
import type { World } from '../../core/world';
import { FLUFF, isRound, shed, windOn } from '../../rules/hero/fluff';
import { heightOf } from '../../rules';
import { mindOf } from '../../rules/mind';
import { bulkOf } from '../../rules/tuning';
import { ledge } from '../level/stretch';

type At = [number, number];
/** Loose wool on the ground (or hanging in the air): `w` wide round u. */
export const wool = (id: string, shell: string, u: number, y: number, w = 3): ThingDef => ({
  id,
  kind: 'wool',
  shell,
  u,
  y,
  w,
});
/** Something to lie flat in. */
export const print = (shell: string, n: 1 | 2, u: number, y: number): ThingDef => ({
  id: `print-${shell}${n}`,
  kind: 'print',
  shell,
  u,
  y,
});
/** Deep felt: it gives, and springs back. `y` is its top. */
export const felt = (id: string, shell: string, u: number, y: number, w = 2.4): ThingDef => ({
  id,
  kind: 'sponge',
  shell,
  u,
  y: y - 0.35,
  w,
});

// ---- nets: threads so far apart that clay drops through them, and a ball of fluff does not
const netsOf = (shell: string) => `${shell}net`;
export const net = (shell: string, id: string, a: At, b: At): Ledge =>
  ledge(id, [a, b], { group: netsOf(shell), look: 'net' });
/** Far below everything, where a net is that does not bear him. */
const AWAY = -90;
function nets(w: World, shell: string) {
  const G = w.groups[netsOf(shell)];
  if (!G) return;
  G.vy = 0;
  G.dy = w.hero.shell === shell && isRound(w) ? 0 : AWAY;
}

// ---- wind: somebody big, asleep, breathes out
export interface Gust {
  id: string;
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  /** How hard, units a second. */ x: number;
  y: number;
  /** A breath takes `period`, begins at `at`, and blows for `blow`. */ period: number;
  at: number;
  blow: number;
  /** It only blows while this flag is up. */ flag?: string;
}
/** The fibres lean this long before it comes. */
export const WARN = 1.1;
/** power: how hard it blows now, 0..1. warn: 0..1 how near the next one is. */
export function breathOf(g: Gust, t: number) {
  const p = (((t - g.at) % g.period) + g.period) % g.period,
    left = g.period - p;
  return {
    power: p < g.blow ? clamp(Math.min(p / 0.25, (g.blow - p) / 0.35), 0, 1) : 0,
    warn: left < WARN && g.blow < g.period ? 1 - left / WARN : 0,
  };
}
const inside = (g: Gust, u: number, y: number) => u > g.u0 && u < g.u1 && y > g.y0 && y < g.y1;
/** The wind where he is; and it is heard, a moment before and when it comes. */
function blow(w: World, shell: string, gusts: Gust[], dt: number) {
  const h = w.hero;
  let x = 0,
    y = 0;
  for (const g of gusts) {
    if (g.flag && !w.flags[g.flag]) continue;
    const now = breathOf(g, w.t);
    if (inside(g, h.u, h.y + 0.3)) {
      x += g.x * now.power;
      y += g.y * now.power;
    }
    if (h.u < g.u0 - 9 || h.u > g.u1 + 9) continue;
    const was = breathOf(g, w.t - dt),
      at = { shell, u: (g.u0 + g.u1) / 2, y: g.y0 };
    if (now.warn > 0 && was.warn === 0) w.events.push({ type: 'gear', id: 'breath', ...at, power: 0.6 });
    if (now.power > 0 && was.power === 0) w.events.push({ type: 'gear', id: 'blow', ...at, power: 1 });
  }
  w.flags.windx = x;
  w.flags.windy = y;
}
/** Does this wind lift him, as he is? (For whoever draws it, and the tests.) */
export const lifts = (w: World, g: Gust) => g.y * windOn(w.hero.size, 1).up > 2;

// ---- dew: a drop swells on a thread, trembles, and falls. It only washes the wool off him
export interface Dew {
  id: string;
  u: number;
  y: number;
  /** How far it falls. */ to: number;
  period: number;
  at: number;
}
/** It is seen to swell for so long, then falls so fast. */
export const SWELL = 1.3,
  FALLS = 9;
/** swell 0..1 while it hangs; y where it is while it falls, null before and after. */
export function dewOf(d: Dew, t: number): { swell: number; y: number | null } {
  const p = (((t - d.at) % d.period) + d.period) % d.period,
    fall = p - SWELL;
  if (fall < 0) return { swell: p / SWELL, y: null };
  const y = d.y - FALLS * fall;
  return { swell: 0, y: y > d.to ? y : null };
}
export const DEW_WIDE = 0.45;
function drip(w: World, shell: string, dews: Dew[], dt: number) {
  const h = w.hero;
  for (const d of dews) {
    if (Math.abs(h.u - d.u) > 14) continue;
    const now = dewOf(d, w.t),
      was = dewOf(d, w.t - dt),
      say = (type: string, y: number, power: number) => w.events.push({ type, id: d.id, shell, u: d.u, y, power });
    if (now.swell && now.swell < was.swell + 0.5 && was.swell < 0.55 && now.swell >= 0.55) say('drip', d.y, 0.4);
    if (was.y !== null && now.y === null) say('splash', d.to, 0.2);
    if (now.y === null || h.mode === 'lost' || h.mode === 'door') continue;
    if (Math.abs(h.u - d.u) < DEW_WIDE + 0.3 && now.y > h.y - 0.1 && now.y < h.y + heightOf(w) + 0.15) shed(w, 'wet');
  }
}

// ---- ground that is one long thread: pull its end, and it ravels away behind whoever runs on it
export interface Ravel {
  id: string;
  /** Every piece of it, left to right. */ parts: Ledge[];
  /** How fast it comes after him, at its slowest. */
  speed: number;
  /** Its place shows what becomes of the ball that winds it up. */
  keeps?: boolean;
}
/** A knitted road along a line of points, in pieces about a unit long. A `null` leaves a gap. */
export function knit(id: string, lines: At[][], long = 1): Ledge[] {
  const parts: Ledge[] = [];
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]],
        n = Math.max(1, Math.round((b[0] - a[0]) / long)),
        on = (k: number): At => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      for (let k = 0; k < n; k++) parts.push(ledge(`${id}-${parts.length}`, [on(k), on(k + 1)], { look: 'knit' }));
    }
  return parts;
}
export const startOf = (r: Ravel) => r.parts[0].path[0][0],
  endOf = (r: Ravel) => r.parts[r.parts.length - 1].path[1][0];
/** Its end twitches so long before it goes. */
export const TWITCH = 0.9;
/** Where it has ravelled to; null: it is whole. */
export const frontOf = (w: World, r: Ravel): number | null => w.flags[`${r.id}at`] ?? null;
function ravel(w: World, shell: string, r: Ravel, dt: number) {
  const h = w.hero,
    m = mindOf(w),
    at = `${r.id}at`,
    wait = `${r.id}wait`,
    a = startOf(r),
    b = endOf(r),
    isOnIt = h.shell === shell && !!h.on?.startsWith(`${r.id}-`),
    whole = () => {
      for (const p of r.parts) delete m.crumbled[p.id];
      for (const k of [at, wait, `${r.id}rest`]) delete w.flags[k];
    };
  if (w.flags[at] === undefined) {
    if (!isOnIt || h.u < a + 1) return;
    w.flags[at] = a;
    w.flags[wait] = TWITCH;
    w.events.push({ type: 'gear', id: 'creak', shell, u: a, y: r.parts[0].path[0][1], power: 0.8 });
    return;
  }
  if (h.shell !== shell || w.events.some((e) => e.type === 'back')) return whole();
  if (w.flags[wait] > 0) {
    if ((w.flags[wait] -= dt) <= 0)
      w.events.push({ type: 'gear', id: 'snap', shell, u: a, y: r.parts[0].path[0][1], power: 0.8 });
    return;
  }
  const front = w.flags[at],
    gap = h.u - front;
  // it never lags out of the picture, and it holds back a little when it has him nearly
  const speed = r.speed * (gap < 1.8 && gap > 0 ? 0.72 : 1) + clamp((gap - 5.5) * 0.7, 0, 3);
  if (front < b) w.flags[at] = Math.min(b, front + speed * dt);
  for (const p of r.parts) if (p.path[1][0] <= w.flags[at] + 0.35) m.crumbled[p.id] = 0.5;
  if (front < b) {
    if (Math.floor(front / 1.5) !== Math.floor(w.flags[at] / 1.5))
      w.events.push({ type: 'gear', id: 'ravel', shell, u: front, y: h.y, power: 0.5 });
    return;
  }
  // all of it gone, and he on the near side again: it knits itself up
  const isBack = h.u < a + 0.2 && h.on !== null;
  w.flags[`${r.id}rest`] = isBack ? (w.flags[`${r.id}rest`] ?? 0) + dt : 0;
  if (w.flags[`${r.id}rest`] > 1) {
    whole();
    w.events.push({ type: 'gear', id: 'nod', shell, u: a, y: 0, power: 0.6 });
  }
}

/** Everything of that in one place, once a step. */
export function country(
  w: World,
  dt: number,
  shell: string,
  has: { gusts?: Gust[]; dews?: Dew[]; ravels?: Ravel[] } = {},
) {
  const h = w.hero;
  nets(w, shell);
  for (const r of has.ravels ?? []) ravel(w, shell, r, dt);
  if (h.shell !== shell) return;
  if (h.mode === 'door') w.flags.fluff = 0; // it stays behind in the hole he squeezes through
  blow(w, shell, has.gusts ?? [], dt);
  drip(w, shell, has.dews ?? [], dt);
}
/** Pinches off an amber thing: how high it throws him, whole, with jump held (rules/hero/spring.ts). */
export const bounceHigh = (size: number) => 5.4 * (1 - 0.38 * bulkOf(size));
export { FLUFF, isRound };
