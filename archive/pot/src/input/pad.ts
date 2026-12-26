/**
 * Gamepads with the standard layout, looked at once a frame.
 * Stick or d-pad to move, down to press, up to aim. A jumps, X or B throws, Y or a shoulder button calls, a trigger presses, Start pauses.
 */
const pressed = (b?: GamepadButton) => !!b && (b.pressed || b.value > 0.4);
export interface PadState {
  x: number;
  y: number;
  jump: boolean;
  squash: boolean;
  throw: boolean;
  call: boolean;
  any: boolean;
}
/** One pad's state. was: the last one, so that a stick resting on the edge does not flicker. */
export function readPad(gp: Pick<Gamepad, 'axes' | 'buttons'>, was: PadState | null): PadState {
  const b = gp.buttons,
    on = (...k: number[]) => k.some((n) => pressed(b[n])),
    ax = gp.axes[0] ?? 0,
    ay = gp.axes[1] ?? 0,
    far = Math.hypot(ax, ay),
    dead = 0.24;
  const amount = Math.min(1, Math.max(0, (Math.abs(ax) - dead) / 0.5));
  let x = far > dead ? Math.sign(ax) * amount : 0,
    y = -ay;
  if (x !== 0) x = Math.sign(x) * Math.max(0.3, Math.abs(x));
  const down = y < (was?.squash ? -0.42 : -0.58),
    up = y > (was && was.y > 0 ? 0.42 : 0.58);
  if (down && Math.abs(ax) > 0.35) x = Math.sign(ax); // pressing and running at once: the pull wants the whole stick
  if (on(14)) x = -1;
  if (on(15)) x = 1;
  const d = down || on(13),
    u = up || on(12);
  const s = {
    x,
    y: u ? 1 : d ? -1 : 0,
    jump: on(0),
    squash: d || on(6, 7),
    throw: on(1, 2),
    call: on(3, 4, 5),
    any: false,
  };
  s.any = x !== 0 || u || d || s.jump || s.squash || s.throw || s.call;
  return s;
}
export function createPad(used: () => void) {
  const was = new Map<number, PadState>(),
    out: PadState = { x: 0, y: 0, jump: false, squash: false, throw: false, call: false, any: false };
  let active: Gamepad | null = null,
    start = false;
  const started = new Set<number>();
  const pads = (): readonly (Gamepad | null)[] => {
    try {
      return navigator.getGamepads?.() ?? [];
    } catch {
      return [];
    } // some pages may not ask
  };
  /** Start, kept from the moment it goes down until it is asked for. */
  const watch = () => {
    for (const gp of pads()) {
      if (!gp || !gp.connected) continue;
      if (!pressed(gp.buttons[9])) started.delete(gp.index);
      else if (!started.has(gp.index)) {
        started.add(gp.index);
        start = true;
        used();
      }
    }
  };
  return {
    /** B is down: back, in a menu. */
    get back() {
      return pads().some((gp) => !!gp?.connected && pressed(gp.buttons[1]));
    },
    menu(): boolean {
      watch();
      const m = start;
      start = false;
      return m;
    },
    read(): PadState {
      Object.assign(out, { x: 0, y: 0, jump: false, squash: false, throw: false, call: false, any: false });
      watch();
      for (const gp of pads()) {
        if (!gp || !gp.connected || gp.buttons.length < 4) continue;
        const s = readPad(gp, was.get(gp.index) ?? null);
        was.set(gp.index, s);
        if (!s.any) continue;
        active = gp;
        if (s.x) out.x = s.x;
        if (s.y) out.y = s.y;
        out.jump ||= s.jump;
        out.squash ||= s.squash;
        out.throw ||= s.throw;
        out.call ||= s.call;
        out.any = true;
      }
      if (out.any) used();
      return out;
    },
    rumble(strong: number, weak: number, ms: number) {
      const a = (
        active as unknown as { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } } | null
      )?.vibrationActuator;
      try {
        a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch(() => {});
      } catch {
        /* no motors, no matter */
      }
    },
  };
}
