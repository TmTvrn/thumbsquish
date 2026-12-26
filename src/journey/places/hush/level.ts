/** Hush as the rules see it. One idea: somebody here cannot bear that anything moves (../../salt/polisher.ts).
 * A hall of perfect things, where one only has to keep still when the light comes over. Then crust that does not let him keep still. Then a light that never leaves the only way up: it goes to whatever stirs, so something else has to. Then a long slide straight through it, as perfect as everything here.
 * And the one with the eye, half white. Bursting beside it knocks some of the white off; but that is a noise. */
import type { Shell, ThingDef } from '../../../core/level';
import type { World } from '../../../core/world';
import { clamp, damp } from '../../../core/math';
import { check, land, ledge, wall, type Stretch } from '../../level/stretch';
import { body, crust, flat, lookOnce, white } from '../../salt/white';
import { glide, isOut, keepPolisher, light, polisherOf, rounds, says, type Post } from '../../salt/polisher';
import { GAG, IDLE, SLEEP, beastOf, isSet, keep, set } from '../../beast/rules';

const LOW = 1.5,
  /** the stones between the crusts */ STONE1 = 2.1,
  STONE2 = 3.2,
  RUNG = 1.25;
export const TOP = LOW + 4 * RUNG,
  /** after the slide */ END = 0.9,
  /** where it puts whoever stirred before the way up: nobody gets there by himself */ GALLERY = 6,
  SLIDE: [number, number][] = [
    [65, TOP],
    [66.6, TOP - 0.5],
    [70, 4],
    [74, 2.5],
    [77.4, 2],
    [79, 2.45],
  ],
  /** the one with the eye: its middle */ STUCK = 100.6;
/** Things it has made perfect, on their stones; and the empty places among them. */
export const PLINTHS: [id: string, u0: number, u1: number, top: number][] = [
  ['hu_plinth1', -2.7, -0.7, 0.8],
  ['hu_plinth2', 19.4, 21.4, LOW + 0.8],
  ['hu_plinth4', 83.4, 85.4, END + 0.8],
];
export const POSTS: Post[] = [
  { from: -99, lo: 2.6, hi: 17, half: 2.2, speed: 3, y: 0, shelf: { u: -1.7, y: 0.8 } },
  {
    from: 21.8,
    lo: 25,
    hi: 44,
    half: 2.3,
    /* a little faster than he is with all his clay: he can run after it */ speed: 4.4,
    y: LOW,
    shelf: { u: 20.4, y: LOW + 0.8 },
  },
  {
    from: 46.2,
    lo: 42,
    hi: 56.2,
    half: 3.1,
    speed: 0,
    y: LOW,
    shelf: { u: 49.2, y: GALLERY },
    shade: (u, y) => u < 52 && y > GALLERY - 0.3,
  },
  { from: 60.6, lo: 71, hi: 75.4, half: 4, speed: 0, y: 1, shelf: { u: 62.2, y: TOP } },
  { from: 81, lo: 89, hi: 103, half: 2.2, speed: 2.8, y: END, shelf: { u: 84.4, y: END + 0.8 } },
];
/** The row of crusts from u on, `up` higher each time. */
const row = (id: string, u: number, n: number, y: number, up: number) =>
  Array.from({ length: n }, (_, i) => crust(`${id}${i}`, u + i * 1.7, u + (i + 1) * 1.7, y + i * up));

export const shell: Shell = land('hush', {
  floor: -5,
  ledges: [
    flat('hu_in', -10, 14.6, 0),
    ...PLINTHS.map(([id, a, b, y]) => flat(`${id}top`, a, b, y)),
    // out of reach of any jump but one
    flat('hu_niche', 3.2, 5.8, 2.75),
    flat('hu_step1', 8.2, 10.6, 0.9),
    flat('hu_low', 14.5, 23, LOW),
    ...row('hu_a', 23, 4, LOW, 0.12),
    flat('hu_stone1', 29.8, 32.4, STONE1),
    ...row('hu_b', 32.4, 4, STONE1 + 0.25, 0.25),
    flat('hu_stone2', 39.2, 41.6, STONE2),
    ...row('hu_c', 41.6, 2, STONE2 - 0.5, -0.6),
    flat('hu_foot', 45, 60.1, LOW),
    // up through the light that stays
    flat('hu_rung1', 56.6, 58.9, LOW + RUNG),
    flat('hu_rung2', 53.4, 55.9, LOW + 2 * RUNG),
    flat('hu_rung3', 56.4, 58.9, LOW + 3 * RUNG),
    flat('hu_gallery', 46.4, 50.6, GALLERY),
    flat('hu_top', 60, 65.05, TOP),
    ledge('hu_slide', SLIDE, { clay: 'glazed' }),
    flat('hu_far', 81.6, 116, END),
  ],
  blocks: [
    wall('left', -13, -9.6, -5, 14),
    wall('right', 113.4, 117, -5, 14),
    ...PLINTHS.map(([id, a, b, y]) => body(id, a, b, y - 0.8, y)),
    body('hu_step1in', 8.2, 10.6, 0, 0.9),
    body('hu_lowin', 14.5, 23, -5, LOW),
    body('hu_stone1in', 29.8, 32.4, -5, STONE1),
    body('hu_stone2in', 39.2, 41.6, -5, STONE2),
    body('hu_footin', 45, 60, -5, LOW),
    { ...body('hu_topin', 60, 64.8, -5, TOP), end: true },
    body('hu_farin', 81.6, 113.4, -5, END),
    // it fills the way
    { ...wall('hu_stuck', STUCK - 2, STUCK + 1.6, END, END + 9), group: 'hu_stuck', end: true, look: 'none' },
  ],
});
export const things: ThingDef[] = [
  check('hush', -5),
  check('hush', 17.4, LOW, '2'),
  check('hush', 47.4, LOW, '3'),
  check('hush', 61.4, TOP, '4'),
  check('hush', 87, END, '5'),
  white('hu_white1', 'hush', 3, 6, 0, 1.4),
  white('hu_white2', 'hush', 39.6, 41.4, STONE2, 0.9),
  white('hu_white3', 'hush', 62.6, 66.8, TOP - 0.6, 4, 1.3),
  white('hu_white4', 'hush', 93.4, STUCK - 2, END, 1.4),
  { id: 'print-hush1', kind: 'print', shell: 'hush', u: 4.5, y: 2.75 },
  { id: 'print-hush2', kind: 'print', shell: 'hush', u: 47.2, y: GALLERY },
];
export const from = { u: -7.2, y: 0.02 },
  out = { u: 111, y: END + 0.02 };

/** A small one that has not understood yet: it hops about in the hall until the light has it. */
export const HOPPER = { u: 7, y: 0 };
/** What happens once he has burst beside the one with the eye, in seconds: its eye opens wide; it is heard; the light is on it; up, and away with it. */
export const TAKEN = { heard: 1.7, lit: 2.9, up: 4, off: 4.9, end: 9, view: 6.4 };
/** From the top: the slide, and what stands over it. */
export const VIEW = { u: 70, y: 4.6, view: 27, secs: 2.6 },
  /** Coming in: the small one, and what comes gliding over it. */ FIRST = { u: 5, y: 3.8, view: 27, secs: 5.2 };
/** So near he has to burst. */
const NEAR = 4.6;

/** Half white, and only its eye can move. In the light it shuts it, and plays perfect too. */
function stuck(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    G = w.groups.hu_stuck,
    p = polisherOf(w, 'hush'),
    gone = f.hu_free ? w.t - f.hu_free : -1;
  if (!isSet(w, 'hush')) set(w, 'hush', STUCK, -1, IDLE);
  const b = beastOf(w, 'hush'),
    be = (s: number) => {
      if (b.s !== s) Object.assign(b, { s, t: 0 });
    };
  b.t += dt;
  if (gone < 0) {
    if (h.u > 80 && p.lit > 0.5 && Math.abs(p.u - (STUCK - 1)) < 3.4) be(SLEEP);
    else if (b.s === SLEEP && Math.abs(p.u - (STUCK - 1)) > 3.8) be(IDLE);
    const e = w.events.find(
      (e) => (e.type === 'burst' && Math.abs(e.u - (STUCK - 2)) < NEAR) || (e.type === 'strike' && e.id === 'hu_stuck'),
    );
    if (e && h.shell === 'hush' && h.u > 80) {
      f.hu_free = w.t;
      be(GAG);
      says(w, 'hush', { u: STUCK, y: END }, 'crack');
    }
  } else {
    if (gone < TAKEN.lit) {
      if (b.s === GAG && b.t > 1.1) be(IDLE);
    } else if (gone < TAKEN.up) be(SLEEP);
    else be(IDLE); // it looks back at him as long as it can
    const lift = clamp((gone - TAKEN.up) / (TAKEN.off - TAKEN.up), 0, 1),
      du = 5.2 * Math.max(0, gone - TAKEN.off),
      dy = 1.5 * lift + 0.9 * Math.max(0, gone - TAKEN.off);
    if (G) {
      G.vu = (du - G.du) / dt;
      G.vy = (dy - G.dy) / dt;
      G.du = du;
      G.dy = dy;
    }
    b.u = STUCK + du;
    b.y = dy;
  }
  keep(w, 'hush', b);
}
/** It hears that, comes, and tidies up. */
function takesIt(w: World, dt: number) {
  const f = w.flags,
    now = w.t - f.hu_free,
    p = polisherOf(w, 'hush'),
    at = (t: number) => now >= t && now - dt < t;
  if (now < TAKEN.heard) light(w, 'hush', p, false, dt);
  else if (now < TAKEN.off) {
    light(w, 'hush', p, true, dt);
    glide(p, STUCK, 8, dt);
  } else {
    p.u = STUCK + w.groups.hu_stuck.du;
    p.y = END + w.groups.hu_stuck.dy - 1.5;
    p.dir = 1;
    light(w, 'hush', p, false, dt);
  }
  p.notice = 0;
  if (at(TAKEN.up)) says(w, 'hush', p, 'take');
  if (now > TAKEN.end) p.gone = 1;
  w.hero.look = now < TAKEN.end && w.hero.shell === 'hush' ? { shell: 'hush', u: p.u, y: p.y + 2 } : null;
  if (now < TAKEN.view && w.hero.shell === 'hush')
    w.shot = { shell: 'hush', u: 99 + Math.max(0, now - TAKEN.off) * 2, y: 3.6, view: 19, keep: w.hero.u };
  else if (w.shot?.shell === 'hush') w.shot = null;
  keepPolisher(w, 'hush', p);
}
/** On the slide it stands in his way. Whoever comes as hard as it is knocks it over sideways: so that can be done. It is what he needs to know in the end (../polish/boss.ts). */
export const SWAYS = 1.6;
function bumped(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    p = polisherOf(w, 'hush'),
    since = f.hu_bump ? w.t - f.hu_bump : Infinity;
  if (p.post === 3 && h.set > 0 && h.vx > 3 && since > 4 && Math.abs(h.u - p.u) < 0.7) {
    f.hu_bump = w.t;
    f.thump = (f.thump ?? 0) + 1;
    says(w, 'hush', p, 'clang');
    p.blind = SWAYS;
  }
  p.tilt = damp(p.tilt, since < SWAYS ? Math.cos(since * 5) : 0, 6, dt);
  if (since < SWAYS) p.lit = Math.min(p.lit, 0.4);
  keepPolisher(w, 'hush', p);
}
export function rules(w: World, dt: number) {
  const f = w.flags,
    h = w.hero;
  if (h.shell !== 'hush') {
    // he may have gone on while it was still gliding off
    if (f.hu_free && w.shot?.shell === 'hush') w.shot = null;
    return;
  }
  const isHeld = isOut(w, 'hush') && polisherOf(w, 'hush').take > 0;
  // nobody is there yet; then it comes gliding, and he sees what it does before it comes to him
  if (!isOut(w, 'hush') && h.u < -4.6) return;
  if (!f.hu_free) lookOnce(w, dt, 'hu_first', 'hush', h.u < 1, FIRST);
  if (f.hu_free && !isHeld) takesIt(w, dt);
  else rounds(w, 'hush', POSTS, dt);
  if (!f.hu_free && !isHeld) bumped(w, dt);
  stuck(w, dt);
  if (!f.hu_free) lookOnce(w, dt, 'hu_seen', 'hush', h.on === 'hu_top' && !isHeld, VIEW);
  // the small one hops, and the light comes over it
  if (!f.hu_hopper) {
    const p = polisherOf(w, 'hush');
    if (p.lit >= 1 && Math.abs(p.u - HOPPER.u) < 1.6) {
      f.hu_hopper = w.t;
      w.events.push({ type: 'polisher', id: 'perfect', shell: 'hush', u: HOPPER.u, y: 0.4, power: 0.8 });
    }
  }
}
export const level: Stretch = {
  id: 'hush',
  shell,
  things,
  start: { u: -7.2, y: 0.1 },
  from,
  out,
  rules,
};
