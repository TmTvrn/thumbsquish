/** One step of moving him by himself: what the player wants, then pressing (press.ts), running (walk.ts), the pull, jumping and falling (air.ts), and his clay (../clay/hand.ts). */
import { clamp, damp, mix } from '../../core/math';
import { noInput, type Input } from '../../core/input';
import type { World } from '../../core/world';
import { T, gravityFor, jumpOf, rulesOf } from '../tuning';
import { emit, groupOf, setMode, shellOf, waiting, walkR, type Mind } from '../mind';
import { blockAt, slipAt, unstick } from '../level/space';
import { heightOf, measuresOf, type Move } from './body';
import { fromAbove, hasPressed, lieOnFace, pressFlat } from './press';
import { follow, leave, run, wearDown } from './walk';
import { float, fly, jump, waterFor } from './air';
import { endPull, pullBand, raise } from './pull';
import { handleClay } from '../clay/hand';
import { burst, stomp } from './set';
import { grab, pourOver } from './carried';
import { lateSpring, springing } from './spring';
import { gather } from './fluff';

/** Glazed this far he cannot move at all. */
const SET = 0.98;
/** How glaze slows him. Up to 0.8 he can always walk out of it; the last fifth sets like stone. */
const stiffness = (glaze: number) =>
  glaze < 0.8 ? 0.65 * clamp(glaze, 0, 0.8) : 0.52 + 0.48 * clamp((glaze - 0.8) / 0.18, 0, 1);

export function moveHero(w: World, m: Mind, input: Input, dt: number) {
  const h = w.hero,
    s = shellOf(w, h.shell),
    { sets } = rulesOf(w);
  if (h.set > 0 && input.jump && !m.prev.jump) burst(w, m, true);
  if (h.set > 0 && h.on && input.squash && !m.prev.squash) stomp(w, m);
  const isHard = h.set > 0,
    stiff = sets ? (isHard ? 0 : T.set.stiff * h.glaze) : stiffness(h.glaze),
    // hard as shell he can lean, and come down with all his weight; and jump bursts it
    i = isHard ? { ...noInput(), x: input.x, squash: !h.on && input.squash } : stiff >= SET ? noInput() : input;
  const q: Move = {
    ...measuresOf(h.size),
    input: i,
    dt,
    gravity: gravityFor(jumpOf(h.size)),
    radius: walkR(s, h.y),
    stiff,
    isHurt: false,
    isFree: false,
    steer: 0,
    wasGrounded: false,
    ride: undefined,
    height: 0,
    isFlat: false,
    isPulling: false,
    inSlip: false,
  };
  h.y -= m.stepLeft; // the eased picture of small steps is put back on at the end
  if (i.jump && !m.prev.jump) m.jumpBuffer = T.jumpBuffer;
  if (i.squash && !m.prev.squash) m.pressCount++;
  if (!unstick(w, m, q.half, q.low)) h.squash = 1;
  const under = fromAbove(w, m, q);
  if (m.spring && h.mode === 'hurt') m.spring = null;
  if (m.spring) {
    springing(w, m, i, dt);
    handleClay(w, m, i, false, dt);
    return;
  }
  lateSpring(w, m, i, dt);

  // ---- what he can do, and what the player wants
  q.isHurt = h.mode === 'hurt' && h.modeT < T.hurtTime;
  if (h.mode === 'hurt' && !q.isHurt) setMode(h, h.on ? 'ground' : 'air');
  lieOnFace(w, m, hasPressed(i, m.prev), dt);
  q.isFree = !q.isHurt && m.splatLeft <= 0;
  m.peelLeft = Math.max(0, m.peelLeft - dt);
  if (!q.isFree && waiting(m, i)) m.jumpBuffer = T.jumpBuffer; // nothing eats a jump pressed while he cannot answer: it comes as soon as he can
  q.steer = q.isFree && Math.abs(i.x) > 0.2 ? clamp(i.x, -1, 1) : 0;
  q.wasGrounded = h.on !== null;
  if (q.steer !== 0) {
    m.steerSide = q.steer > 0 ? 1 : -1;
    m.steerAge = 0;
  } else m.steerAge += dt;
  if (q.wasGrounded) m.letGoOf = null;

  pressFlat(w, m, q, under);
  q.isFlat = h.squash > 0.5 && q.wasGrounded;
  q.height = mix(q.tall, q.low, h.squash);

  // ---- along the wall, and a ridge that rises under him
  const band = pullBand(w, s);
  q.ride = q.wasGrounded ? groupOf(w, h.on) : undefined;
  q.inSlip = !!slipAt(w, h.shell, h.u, h.y + 0.3);
  q.isPulling = !!band && q.isFree && i.squash && q.wasGrounded && !m.swimming && q.steer !== 0;
  const moved = run(w, m, q);
  if (q.isPulling && Math.abs(h.vx) > 0.5) raise(w, m, band!, moved, q.half, q.low);
  else if (m.pulling) endPull(w, m);

  gather(w, m, q);

  // ---- off the ground
  const isClinging = h.on === null && h.wall !== 0 && h.vy < 0.5 && q.isFree;
  if (h.on) m.coyote = T.coyote;
  if (h.on || isClinging) m.highest = h.y;
  jump(w, m, q, isClinging);
  if (h.on === null && !isHard && q.isFree && !m.climbing && !m.swimming && grab(w, m, q)) {
    handleClay(w, m, i, false, dt);
    return;
  }

  // ---- up and down
  const pool = waterFor(w, q),
    isAfloat = !!pool && h.on === pool.water.def.id,
    isUnder = !!pool && h.y < pool.floatY - 0.03;
  m.swimming = false;
  if (m.climbing) h.vy = 0;
  else if (h.on && !isAfloat && !isUnder) follow(w, m, q);
  else if (pool && h.y < pool.floatY + (h.on ? 0.25 : 0.02) && h.vy <= 2) float(w, m, pool, q);
  else {
    if (h.on) leave(w, m);
    fly(w, m, q, isClinging);
  }
  if (h.y < s.floor && h.mode !== 'lost') {
    m.stepLeft = 0;
    setMode(h, 'lost');
    emit(w, 'lost', h);
    return;
  }

  wearDown(w, m, dt);
  handleClay(w, m, i, q.isFree, dt);
  if (q.isFree) pourOver(w, m, i, dt);
  m.stepLeft = Math.abs(m.stepLeft) < 0.004 || !h.on ? 0 : damp(m.stepLeft, 0, 20, dt);
  h.y += m.stepLeft;
  if (m.stepLeft !== 0 && blockAt(w, h.shell, h.u, h.y, q.half - 0.01, heightOf(w))) {
    h.y -= m.stepLeft;
    m.stepLeft = 0;
  }
}
