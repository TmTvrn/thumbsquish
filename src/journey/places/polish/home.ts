/** It can move, and it does the rest; and then it carries him home. What was inside the Polisher comes along. */
import type { World } from '../../../core/world';
import { clamp, damp, mix, smooth } from '../../../core/math';
import { gravityFor, jumpOf, launch } from '../../../rules/tuning';
import { mindOf, setMode } from '../../../rules/mind';
import { GAG, IDLE, PANT, RUN, SEE, SKID, beastOf, giveBack, keep, type Beast } from '../../beast/rules';
import { isOut, keepPolisher, polisherOf, says } from '../../salt/polisher';
import { FREE, ID } from './boss';
import { homeOf } from '../../level/cup';
import { CUP, REST, STUCK, groundOf } from './land';

/** Seconds: it rears; it runs; it comes down on the smooth one; somebody peeps; it gives him his clay back; he may go. */
export const FINALE = { rears: 0.35, runs: 1.6, lands: 3, peeps: 3.7, coughs: 5.9, gives: 6.4, view: 7, end: 7.4 };
/** Where it catches it. */
export const CRASH = 14.6,
  /** ...and where he lands who was in it */ WEE = 9.2;
/** How high he sits on it. */
export const BACK = 3.15;
/** What he does with it, or it with him. */
export const WAITS = 0,
  UP = 1,
  RIDES = 2,
  THERE = 3;
const SPEED = 8.5;

const say = (w: World, b: Beast, id: string, power = 1) =>
  w.events.push({ type: 'beast', id, shell: ID, u: b.u, y: groundOf(b.u) + b.y, power });
const be = (b: Beast, s: number) => Object.assign(b, { s, t: 0 });

export function finale(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    b = beastOf(w, ID),
    p = polisherOf(w, ID),
    G = w.groups.po_beast;
  // it waits until he stands
  if (!f.po_f && !(h.on && h.mode !== 'hurt')) return;
  const before = f.po_f ?? 0,
    now = before + dt,
    at = (t: number) => before < t && now >= t,
    // called back to his stamp in the middle of it: then it is over at once
    isOff = w.events.some((e) => e.type === 'back');
  f.po_f = now;
  if (!before) {
    setMode(h, 'held');
    h.vx = 0;
    h.act = null;
    h.squash = 0;
    f.po_from = p.u;
    p.take = 0;
    G.dy = -40; // nothing holds it any more
  }
  b.t += dt;
  if (at(FINALE.rears)) {
    be(b, SEE);
    b.dir = -1;
    say(w, b, 'see');
    says(w, ID, { u: STUCK, y: 0 }, 'crack');
  }
  if (now < FINALE.lands) {
    // the other one does not hurry even now
    p.u = mix(f.po_from, CRASH, smooth(0, 1, now / FINALE.lands));
    p.dir = 1;
    p.tilt = damp(p.tilt, 0, 4, dt);
    p.y = damp(p.y, 0, 4, dt);
    p.lit = 1;
    p.notice = Math.min(1, now);
    h.look = { shell: ID, u: b.u, y: 3 };
  }
  if (at(FINALE.runs)) {
    be(b, RUN);
    b.ran = 0;
    say(w, b, 'mad');
  }
  if (b.s === RUN && now >= FINALE.runs && now < FINALE.lands) {
    const k = clamp((now - FINALE.runs) / (FINALE.lands - FINALE.runs), 0, 1);
    b.ran += dt;
    b.u = mix(STUCK, CRASH + 1, k);
    b.y = 4 * Math.sin(Math.PI * clamp((k - 0.55) / 0.45, 0, 1)) ** 0.8;
    if (Math.floor(b.ran / 0.5) !== Math.floor((b.ran - dt) / 0.5)) say(w, b, 'stride');
  }
  if (at(FINALE.lands)) {
    p.gone = 1;
    p.lit = 0;
    b.y = 0;
    b.u = CRASH + 1;
    be(b, SKID);
    f.po_broke = w.t;
    f.thump = (f.thump ?? 0) + 1;
    h.look = null;
    says(w, ID, { u: CRASH, y: 0 }, 'shatter');
  }
  if (b.s === SKID && b.t > 0.7) be(b, IDLE);
  if (at(FINALE.coughs)) {
    be(b, GAG);
    say(w, b, 'cough');
  }
  if (at(FINALE.gives) || isOff) giveBack(w, ID);
  // and what was in it: somebody very small
  if (now >= FINALE.peeps && now < FINALE.coughs) w.shot = { shell: ID, u: WEE + 2.2, y: 2.3, view: 14 };
  else if (now < FINALE.view) w.shot = { shell: ID, u: 20.5, y: 4.2, view: 29, keep: h.u };
  else if (w.shot?.shell === ID) w.shot = null;
  if (now >= FINALE.end || isOff) {
    f.po_round = FREE;
    f.po_broke ??= w.t;
    p.gone = 1;
    w.company = null;
    w.shot = null;
    G.dy = -40;
    b.u = Math.min(b.u, CRASH + 1);
    b.y = 0;
    be(b, IDLE);
    if (h.mode === 'held') setMode(h, h.on ? 'ground' : 'air');
  }
  keepPolisher(w, ID, p);
  keep(w, ID, b);
}
const rideOf = (w: World) => w.flags.po_ride ?? WAITS;

/** It fetches him, takes him on its back, and off they go. Jump gets him down; then it waits, and takes him up again when he stands by it. */
export function ride(w: World, dt: number) {
  const f = w.flags,
    h = w.hero,
    m = mindOf(w),
    b = beastOf(w, ID),
    to = (s: number) => {
      f.po_ride = s;
      f.po_rt = 0;
    };
  if (!isOut(w, ID)) return;
  if (w.events.some((e) => e.type === 'back') && rideOf(w) !== THERE) to(WAITS);
  f.po_rt = (f.po_rt ?? 0) + dt;
  b.t += dt;
  const d = h.u - b.u,
    seat = { u: b.u + 0.1, y: groundOf(b.u) + b.y + BACK },
    isPressed = m.prev.jump && !f.po_jump;
  f.po_jump = m.prev.jump ? 1 : 0;
  const runTo = (u: number, speed: number) => {
    if (b.s !== RUN) {
      be(b, RUN);
      b.ran = 0;
    }
    b.ran += dt;
    if (Math.floor(b.ran / 0.5) !== Math.floor((b.ran - dt) / 0.5)) say(w, b, 'stride', 0.7);
    const go = clamp(u - b.u, -speed * dt, speed * dt);
    if (Math.abs(go) > 1e-6) b.dir = Math.sign(go);
    b.u += go * Math.min(1, (b.ran + 0.1) / 0.4);
    return Math.abs(u - b.u) < 0.05;
  };
  switch (rideOf(w)) {
    case WAITS: {
      const isHere = h.on !== null && !['held', 'lost', 'door', 'hurt'].includes(h.mode) && h.y < 5.5;
      if (Math.abs(d) > 5 && h.u > 0.4) runTo(clamp(h.u - 2.2 * Math.sign(d), 1.5, REST), 8);
      else {
        if (b.s === RUN) be(b, IDLE);
        b.dir = d >= 0 ? 1 : -1;
        f.po_near = isHere && Math.abs(d) < 5.2 && Math.abs(h.vx) < 0.6 ? (f.po_near ?? 0) + dt : 0;
        if (b.u >= REST - 0.1) to(THERE);
        else if ((f.po_near ?? 0) > 0.7 && (f.po_rt ?? 0) > 1) {
          Object.assign(f, { po_su: h.u, po_sy: h.y, po_near: 0 });
          setMode(h, 'held');
          h.act = null;
          h.on = null;
          h.vx = h.vy = 0;
          h.set = h.glaze = 0;
          say(w, b, 'skid', 0.5);
          to(UP);
        }
      }
      break;
    }
    case UP: {
      const k = clamp((f.po_rt ?? 0) / 0.6, 0, 1);
      if (h.mode !== 'held') {
        to(WAITS);
        break;
      }
      h.u = mix(f.po_su, seat.u, smooth(0, 1, k));
      h.y = mix(f.po_sy, seat.y, k) + 1.4 * Math.sin(Math.PI * k);
      if (k >= 1) {
        be(b, RUN);
        b.ran = 0;
        to(RIDES);
      }
      break;
    }
    case RIDES: {
      if (h.mode !== 'held') {
        to(WAITS);
        break;
      }
      const isThere = runTo(REST, SPEED);
      h.face = 1;
      h.u = b.u + 0.1;
      h.y = groundOf(b.u) + BACK + 0.22 * Math.abs(Math.sin((b.ran / 0.5) * Math.PI));
      if (isThere || isPressed) {
        // off its back: thrown, or because he wants to
        setMode(h, 'air');
        h.vx = isThere ? 3.4 : 5;
        h.vy = launch(gravityFor(jumpOf(h.size)), jumpOf(h.size));
        m.fullRise = true;
        h.on = null;
        w.events.push({ type: 'jump', shell: ID, u: h.u, y: h.y, power: 0.6 });
        if (isThere) say(w, b, 'skid', 0.7);
        be(b, isThere ? PANT : SKID);
        to(isThere ? THERE : WAITS);
      }
      break;
    }
    case THERE:
      if (b.s !== IDLE && b.t > 2.2) be(b, IDLE);
      b.dir = 1;
      break;
  }
  f.po_wake = Math.max(f.po_wake ?? 0, h.u + 3 + 14 * homeOf(w));
  // in the cup: all of them together, and the sun
  if (h.act === 'home') w.shot = { shell: ID, u: CUP.u - 2.4, y: 6, view: 24, rate: 1.2 };
  else if (w.shot?.shell === ID) w.shot = null;
  f.po_dawn = Math.max(f.po_dawn ?? 0, smooth(42, 74, h.u));
  keep(w, ID, b);
}
