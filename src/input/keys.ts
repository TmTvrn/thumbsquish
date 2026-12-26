/**
 * The keyboard. By the place of the key, not its letter, so it works on every layout.
 * Two hands: arrows to move, X (or space) to jump, C to throw, Z to call. Or WASD to move, space to jump, J to throw, K to call.
 * One hand: WASD, space, E to throw, Q to call; or arrows with Enter to jump, right Ctrl to throw, / to call.
 * Esc or P pauses; they are not keys of the game.
 */
import { settings, type Key } from '../core/settings';
export type { Key };
export const KEYS: Record<string, Key> = {
  ArrowLeft: 'l',
  KeyA: 'l',
  ArrowRight: 'r',
  KeyD: 'r',
  ArrowUp: 'u',
  KeyW: 'u',
  ArrowDown: 'd',
  KeyS: 'd',
  Space: 'jump',
  KeyX: 'jump',
  Enter: 'jump',
  Numpad0: 'jump',
  KeyC: 'throw',
  KeyJ: 'throw',
  KeyE: 'throw',
  ControlRight: 'throw',
  KeyZ: 'call',
  /** where Z is on a German keyboard */ KeyY: 'call',
  KeyK: 'call',
  KeyQ: 'call',
  Slash: 'call',
};
/** What a key does: the player's own choice first. A key that was given another job has lost its old one. */
export function jobOf(code: string): Key | undefined {
  for (const [k, c] of Object.entries(settings.keys)) if (c === code) return k as Key;
  return KEYS[code];
}
/** A key's name as people say it. */
export const nameOf = (code: string) =>
  ({
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ControlRight: 'Right Ctrl',
    ControlLeft: 'Left Ctrl',
    ShiftLeft: 'Left Shift',
    ShiftRight: 'Right Shift',
    AltLeft: 'Left Alt',
    AltRight: 'Right Alt',
  })[code] ??
  code
    .replace(/^(Key|Digit)/, '')
    .replace(/^Numpad(.)/, 'Num $1')
    .replace(/([a-z])([A-Z])/g, '$1 $2');
export function createKeys(target: Window, used: () => void) {
  const down = new Map<string, Key>(),
    tapped = new Set<Key>();
  let last: 'l' | 'r' = 'r',
    menu = false;
  const typing = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return (
      !!t && typeof t.closest === 'function' && !!t.closest('input, textarea, select, button, a, [contenteditable]')
    );
  };
  /** Esc works from anywhere; P not while something is being written. A button or a slider of the pause screen may have the focus. */
  const pause = (e: KeyboardEvent) => {
    if (e.code !== 'Escape' && e.code !== 'KeyP') return false;
    const t = e.target as HTMLElement | null,
      writing = !!t?.closest?.('input:not([type=range]):not([type=checkbox]), textarea, [contenteditable]');
    if (e.metaKey || e.altKey || (e.ctrlKey && !down.has('ControlRight')) || (e.code === 'KeyP' && writing))
      return true;
    e.preventDefault();
    if (!e.repeat) {
      menu = true;
      used();
    }
    return true;
  };
  target.addEventListener('keydown', (e) => {
    if (pause(e)) return;
    const k = jobOf(e.code);
    if (
      !k ||
      e.metaKey ||
      e.altKey ||
      (e.ctrlKey && e.code !== 'ControlRight' && !down.has('ControlRight')) ||
      typing(e)
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    down.set(e.code, k);
    tapped.add(k);
    if (k === 'l' || k === 'r') last = k;
    used();
  });
  target.addEventListener('keyup', (e) => {
    down.delete(e.code);
    if (e.key === 'Meta') down.clear();
  }); // the Mac forgets to say when keys held with Cmd are let go
  const drop = () => {
    down.clear();
    tapped.clear();
  };
  target.addEventListener('blur', drop);
  target.document?.addEventListener('visibilitychange', drop);
  const has = (k: Key) => {
    if (tapped.has(k)) return true;
    for (const v of down.values()) if (v === k) return true;
    return false;
  };
  return {
    /** Which way, when both are down: the one pressed last. */
    x: () => {
      const l = has('l'),
        r = has('r');
      return l && r ? (last === 'l' ? -1 : 1) : +r - +l;
    },
    has,
    /** Esc or P went down since this was last asked. */
    menu: () => {
      const m = menu;
      menu = false;
      return m;
    },
    /** Call once the state has been read: a tap shorter than a frame has now been seen. */
    seen: () => tapped.clear(),
  };
}
