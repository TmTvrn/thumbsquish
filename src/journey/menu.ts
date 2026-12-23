/** The one panel over the picture, and only while the game stands still: the pause screen, or a few plain words when something has gone wrong. Keys, pad and fingers all work it. */
import type { Input } from '../core/input';
import { settings } from '../core/settings';
import type { Device } from '../input';

const CONTROLS: Record<Device, [string, string][]> = {
  keys: [
    ['Walk', 'Left and right arrows, or A and D'],
    ['Jump', 'X or Space. Hold it on anything bouncy'],
    ['Press down', 'Hold Down or S'],
    ['Spring', 'Press down, then jump'],
    ['Slam', 'Press down while in the air'],
    ['Throw clay', 'C, J or E. Hold to throw far'],
    ['Aim up', 'Hold Up or W while you throw'],
    ['Call it back', 'Z, K or Q'],
    ['Pause', 'Esc or P'],
  ],
  pad: [
    ['Walk', 'Stick or d-pad'],
    ['Jump', 'A. Hold it on anything bouncy'],
    ['Press down', 'Stick down, or a trigger'],
    ['Spring', 'Press down, then A'],
    ['Slam', 'Press down while in the air'],
    ['Throw clay', 'X or B. Hold to throw far'],
    ['Aim up', 'Push up while you throw'],
    ['Call it back', 'Y or a shoulder button'],
    ['Pause', 'Start'],
  ],
  touch: [
    ['Walk', 'Left thumb, slide sideways'],
    ['Jump', 'Right thumb, anywhere. Hold on anything bouncy'],
    ['Press down', 'Pull the left thumb down'],
    ['Spring', 'Press down, then jump'],
    ['Slam', 'Press down while in the air'],
    ['Throw clay', 'The lump with the arc. Hold to throw far'],
    ['Aim up', 'Push the left thumb up while you throw'],
    ['Call it back', 'The lump with the open mouth'],
    ['Pause', 'The mark in the top corner'],
  ],
};
/** The way in for a finger: a small dark lump with two strokes pressed in, like the marks of input/touch.ts. */
const MARK =
  '<svg viewBox="-60 -60 120 120" width="100%" height="100%" aria-hidden="true"><path d="M-49-11C-45-34-25-51-3-50C22-51 44-42 50-19C56 1 51 25 35 39C17 53-9 52-28 46C-47 39-54 11-49-11Z" fill="#4a2e23" stroke="#c98d6c" stroke-opacity=".4" stroke-width="3"/><g stroke-linecap="round" stroke-width="12"><path d="M-12-18V18M17-18V18" stroke="#b77b5d" stroke-opacity=".6" transform="translate(1.5 2.5)"/><path d="M-12-18V18M17-18V18" stroke="#1c100e"/></g></svg>';

export interface PauseActions {
  device(): Device;
  resume(): void;
  checkpoint(): void;
  startOver(): void;
  /** A setting was changed. */ changed(): void;
  /** The mark in the corner was touched. */ ask(): void;
}

type Attrs = Record<string, string>;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  e.append(...kids);
  return e;
}
function button(text: string, act: () => void) {
  const b = el('button', { type: 'button' }, text);
  b.addEventListener('click', act);
  return b;
}

export function createMenu(actions: PauseActions) {
  const root = el('div', { id: 'veil', 'data-ui': '' }),
    mark = el('button', { id: 'mark', type: 'button', 'aria-label': 'Pause', 'data-ui': '' }),
    none = { up: false, down: false, left: false, right: false, ok: false };
  mark.innerHTML = MARK;
  mark.hidden = root.hidden = true;
  mark.addEventListener('click', () => actions.ask());
  document.body.append(mark, root);
  let kind: 'pause' | 'notice' | null = null,
    was: typeof none | null = null,
    shown: Device | null = null,
    /** what Esc does just now */ back: (() => void) | null = null,
    list: HTMLElement | null = null;

  const focusable = () =>
    [...root.querySelectorAll<HTMLElement>('button, input')].filter((e) => e.offsetParent !== null);
  function move(by: number) {
    const all = focusable(),
      k = all.indexOf(document.activeElement as HTMLElement);
    all[k < 0 ? 0 : (k + by + all.length) % all.length]?.focus();
  }
  function open(as: 'pause' | 'notice', panel: HTMLElement, first: HTMLElement) {
    kind = as;
    was = null;
    root.replaceChildren(panel);
    root.hidden = false;
    mark.hidden = true;
    first.focus();
  }
  function close() {
    kind = back = list = shown = null;
    root.hidden = true;
    root.replaceChildren();
    (document.activeElement as HTMLElement | null)?.blur?.(); // the game does not listen to keys on a button
  }
  function controls() {
    const d = actions.device();
    if (!list || d === shown) return;
    shown = d;
    list.replaceChildren(...CONTROLS[d].flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]));
  }

  function pause() {
    const goOn = button('Go on', () => actions.resume()),
      volume = el('input', { type: 'range', min: '0', max: '100', step: '5' }),
      check = (text: string, on: boolean, set: (on: boolean) => void) => {
        const box = el('input', { type: 'checkbox' });
        box.checked = on;
        box.addEventListener('change', () => {
          set(box.checked);
          actions.changed();
        });
        return el('label', {}, box, text);
      };
    volume.value = String(Math.round(settings.volume * 100));
    volume.addEventListener('input', () => {
      settings.volume = Number(volume.value) / 100;
      actions.changed();
    });
    const over = button('Start over', () => ask(true)),
      main = el('div', { class: 'col' }, goOn, button('Back to the last checkpoint', actions.checkpoint), over),
      no = button('No, keep going', () => ask(false)),
      sure = el(
        'div',
        { class: 'col', role: 'group', 'aria-labelledby': 'sure' },
        el('p', { id: 'sure' }, 'Start again from the canyon?'),
        button('Yes, start over', actions.startOver),
        no,
      );
    function ask(on: boolean) {
      main.hidden = on;
      sure.hidden = !on;
      back = on ? () => ask(false) : actions.resume;
      (on ? no : over).focus();
    }
    sure.hidden = true;
    back = actions.resume;
    list = el('dl');
    controls();
    const panel = el(
      'div',
      { class: 'panel wide', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'title' },
      el(
        'div',
        {},
        el('h1', { id: 'title' }, 'Paused'),
        main,
        sure,
        el('label', {}, 'Volume', volume),
        check('Sound off', settings.muted, (on) => (settings.muted = on)),
        check('Less shaking', settings.shake === 0, (on) => (settings.shake = on ? 0 : 1)),
        check('Vibration', settings.rumble, (on) => (settings.rumble = on)),
      ),
      el('div', {}, el('h2', {}, 'Controls'), list),
    );
    open('pause', panel, goOn);
  }

  /** Keys meant for the panel never reach the game (key-ups do, so that nothing stays held). */
  addEventListener(
    'keydown',
    (e) => {
      if (!kind) return;
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const at = document.activeElement as HTMLInputElement | null,
        inside = !!at && root.contains(at),
        to = { Tab: e.shiftKey ? -1 : 1, ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.code];
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) back?.();
      } else if (to) {
        if (inside && at.type === 'range' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return;
        e.preventDefault();
        move(to);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (!inside || e.repeat) e.preventDefault();
        else if (at.type === 'checkbox' && e.code === 'Enter') {
          e.preventDefault();
          at.click();
        }
      }
    },
    true,
  );

  return {
    get kind() {
      return kind;
    },
    pause,
    close,
    /** A few words and what can be done about them. */
    notice(text: string, choices: [string, () => void][]) {
      back = list = shown = null;
      const buttons = choices.map(([t, act]) => button(t, act));
      open(
        'notice',
        el(
          'div',
          { class: 'panel', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'words' },
          el('p', { id: 'words' }, text),
          el('div', { class: 'col' }, ...buttons),
        ),
        buttons[0],
      );
    },
    /** Once a picture while the panel is up: up and down move, left and right turn the volume, A presses. */
    pad(i: Input) {
      const now = { up: i.y > 0, down: i.y < 0, left: i.x < -0.5, right: i.x > 0.5, ok: i.jump },
        edge = (k: keyof typeof none) => !!was && now[k] && !was[k],
        at = document.activeElement as HTMLInputElement | null;
      controls();
      if (edge('up')) move(-1);
      else if (edge('down')) move(1);
      else if (edge('left') || edge('right')) {
        if (at?.type !== 'range') move(edge('left') ? -1 : 1);
        else {
          if (edge('left')) at.stepDown();
          else at.stepUp();
          at.dispatchEvent(new Event('input'));
        }
      } else if (edge('ok') && at && root.contains(at)) at.click();
      was = now;
    },
    /** The corner mark is only there for fingers, and never beside the panel. */
    mark(on: boolean) {
      mark.hidden = !on || !!kind;
    },
  };
}
export type Menu = ReturnType<typeof createMenu>;
