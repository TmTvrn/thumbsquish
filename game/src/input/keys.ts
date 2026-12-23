/**
 * src/input/keys.ts: the keyboard. By the place of the key, not its letter, so it works on every layout.
 * Two hands: arrows to move, X (or space) to jump, C to throw, Z to call. Or WASD to move, space to jump, J to throw, K to call.
 * One hand: WASD, space, E to throw, Q to call; or arrows with Enter to jump, right Ctrl to throw, / to call.
 */
export type Key = 'l' | 'r' | 'u' | 'd' | 'jump' | 'throw' | 'call';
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
  KeyK: 'call',
  KeyQ: 'call',
  Slash: 'call',
};
export function createKeys(target: Window, used: () => void) {
  const down = new Map<string, Key>(),
    tapped = new Set<Key>();
  let last: 'l' | 'r' = 'r';
  const typing = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return (
      !!t && typeof t.closest === 'function' && !!t.closest('input, textarea, select, button, a, [contenteditable]')
    );
  };
  target.addEventListener('keydown', (e) => {
    const k = KEYS[e.code];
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
    /** Call once the state has been read: a tap shorter than a frame has now been seen. */
    seen: () => tapped.clear(),
  };
}
