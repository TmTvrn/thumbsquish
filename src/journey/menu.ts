/** The one panel over the picture, and only while the game stands still: the pause screen and its pages, or a few plain words when something has gone wrong. Keys, pad and fingers all work it. */
import type { Input } from '../core/input';
import { settings } from '../core/settings';
import type { Device } from '../input';
import { KEYS, type Key } from '../input/keys';
import { controlsFor, JOBS, keyFor } from './controls';
import { desktop } from './desktop';
import { language, LANGUAGES, say } from './words';

/** The way in for a finger: a small dark lump with two strokes pressed in, like the marks of input/touch.ts. */
const MARK =
  '<svg viewBox="-60 -60 120 120" width="100%" height="100%" aria-hidden="true"><path d="M-49-11C-45-34-25-51-3-50C22-51 44-42 50-19C56 1 51 25 35 39C17 53-9 52-28 46C-47 39-54 11-49-11Z" fill="#4a2e23" stroke="#f3dcc0" stroke-opacity=".8" stroke-width="3"/><g stroke-linecap="round" stroke-width="12"><path d="M-12-18V18M17-18V18" stroke="#1c100e" transform="translate(1.5 2.5)"/><path d="M-12-18V18M17-18V18" stroke="#f3dcc0"/></g></svg>';

export interface LevelCard {
  title: string;
  /** What he brought to its end, and how quickly; empty while he has not been there. */ note: string;
  /** Each place he has been to: its number in the level, and how many of its hollows he has lain in, of how many. */
  places: {
    id: string;
    n: number;
    found: number;
    of: number;
    here: boolean;
    /** minutes and seconds */ best: string;
  }[];
}
export interface PauseActions {
  device(): Device;
  resume(): void;
  checkpoint(): void;
  /** The levels he has been in, with what he may begin at. */ levels(): LevelCard[];
  /** Begin at that place, whole. */ choose(place: string): void;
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
  const b = el('button', { type: 'button' }, say(text));
  b.addEventListener('click', act);
  return b;
}

export function createMenu(actions: PauseActions) {
  const root = el('div', { id: 'veil', 'data-ui': '' }),
    mark = el('button', { id: 'mark', type: 'button', 'aria-label': say('Pause'), 'data-ui': '' }),
    none = { up: false, down: false, left: false, right: false, ok: false };
  mark.innerHTML = MARK;
  mark.hidden = root.hidden = true;
  mark.addEventListener('click', () => actions.ask());
  document.body.append(mark, root);
  let kind: 'pause' | 'notice' | null = null,
    was: typeof none | null = null,
    shown: Device | null = null,
    /** what Esc does just now */ back: (() => void) | null = null,
    list: HTMLElement | null = null,
    /** a job that waits for its new key */ wantsKey: { k: Key; b: HTMLElement } | null = null;

  const focusable = () =>
    [...root.querySelectorAll<HTMLElement>('button, input')].filter((e) => e.offsetParent !== null);
  /** To the next one, or (across) the nearest one that way on the screen: some pages have several beside each other. */
  function move(by: number, across = false) {
    const all = focusable(),
      at = document.activeElement as HTMLElement,
      k = all.indexOf(at);
    if (k < 0) return all[0]?.focus();
    const a = at.getBoundingClientRect(),
      ax = (a.left + a.right) / 2,
      ay = (a.top + a.bottom) / 2;
    let best: HTMLElement | null = null,
      least = Infinity;
    for (const e of all) {
      const b = e.getBoundingClientRect(),
        dx = (b.left + b.right) / 2 - ax,
        dy = (b.top + b.bottom) / 2 - ay,
        ahead = (across ? dx : dy) * by,
        aside = Math.abs(across ? dy : dx);
      if (e === at || ahead < 6 || (across && aside > a.height)) continue;
      const far = ahead + aside * 0.35;
      if (far < least) [least, best] = [far, e];
    }
    // up and down go round; sideways, where there is nothing beside it, steps on
    (best ?? (across ? all[(k + by + all.length) % all.length] : all[by > 0 ? 0 : all.length - 1]))?.focus();
  }
  function open(as: 'pause' | 'notice', panel: HTMLElement, first: HTMLElement) {
    kind = as;
    was = null;
    root.replaceChildren(panel);
    root.hidden = false;
    root.scrollTop = 0;
    mark.hidden = true;
    first.focus();
  }
  function close() {
    kind = back = list = shown = null;
    wantsKey = null;
    root.hidden = true;
    root.replaceChildren();
    (document.activeElement as HTMLElement | null)?.blur?.(); // the game does not listen to keys on a button
  }
  function controls() {
    const d = actions.device();
    if (!list || d === shown) return;
    shown = d;
    list.replaceChildren(...controlsFor(d).flatMap(([a, b]) => [el('dt', {}, say(a)), el('dd', {}, say(b))]));
  }

  const check = (text: string, on: boolean, set: (on: boolean) => void) => {
    const box = el('input', { type: 'checkbox' });
    box.checked = on;
    box.addEventListener('change', () => {
      set(box.checked);
      actions.changed();
    });
    return el('label', {}, box, say(text));
  };
  const slider = (text: string, get: () => number, set: (v: number) => void, min = 0) => {
    const e = el('input', { type: 'range', min: String(min), max: '100', step: '5' });
    e.value = String(Math.round(get() * 100));
    e.addEventListener('input', () => {
      set(Number(e.value) / 100);
      actions.changed();
    });
    return el('label', {}, el('span', { class: 'name' }, say(text)), e);
  };
  /** A page of the pause screen. Back (Esc, B) goes to the page it came from. */
  function page(
    title: string,
    from: (() => void) | null,
    wide: boolean,
    first: HTMLElement | null,
    ...parts: HTMLElement[]
  ) {
    const home = from && button('Back', from);
    back = from ?? actions.resume;
    list = null;
    shown = null;
    wantsKey = null;
    open(
      'pause',
      el(
        'div',
        { class: wide ? 'panel wide' : 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'title' },
        el('h1', { id: 'title' }, say(title)),
        ...parts,
        ...(home ? [el('div', { class: 'col foot' }, home)] : []),
      ),
      first ?? home!,
    );
  }

  function pause(at = 0) {
    const all = [
      button('Go on', () => actions.resume()),
      button('Back to the last stamp', actions.checkpoint),
      button('Levels', levels),
      button('Settings', options),
      ...(desktop ? [button('Quit', () => desktop!.quit())] : []),
    ];
    const keys = el('dl');
    page(
      'Paused',
      null,
      true,
      all[at],
      el('div', { class: 'col' }, ...all),
      el('div', {}, el('h2', {}, say('Controls')), keys),
    );
    list = keys;
    controls();
  }

  function levels() {
    const cards = actions.levels();
    let first: HTMLElement | null = null;
    page(
      'Levels',
      () => pause(2),
      false,
      null,
      ...cards.map((c) =>
        el(
          'section',
          { class: c.places.length ? 'level' : 'level dark' },
          el('h2', {}, c.places.length ? c.title : '. . .'),
          ...(c.note ? [el('p', { class: 'note' }, c.note)] : []),
          el(
            'div',
            { class: 'row' },
            ...c.places.map((p) => {
              const b = button(String(p.n), () => sure(p.id, c.title, p.n, p.best));
              b.setAttribute(
                'aria-label',
                say('{0}, place {1}, {2} of {3} hollows found', c.title, p.n, p.found, p.of),
              );
              if (p.of) b.append(el('i', {}, '\u25CF'.repeat(p.found) + '\u25CB'.repeat(p.of - p.found)));
              if (p.here) {
                b.className = 'here';
                first = b;
              }
              return b;
            }),
          ),
        ),
      ),
    );
    (first as HTMLElement | null)?.focus();
  }
  function sure(place: string, title: string, n: number, best: string) {
    page(
      n === 1 ? title : `${title}, ${n}`,
      levels,
      false,
      null,
      el('p', {}, say('He begins there whole. What he has found is kept.')),
      ...(best
        ? [
            el('p', { class: 'note' }, say('His best round here: {0}', best)),
            check('It runs along, in pale clay', settings.race, (on) => (settings.race = on)),
          ]
        : []),
      el(
        'div',
        { class: 'col' },
        button('Begin there', () => actions.choose(place)),
      ),
    );
  }

  function options() {
    const volume = slider(
        'Volume',
        () => settings.volume,
        (v) => (settings.volume = v),
      ),
      full = desktop?.isFull ?? (document.fullscreenEnabled ? () => !!document.fullscreenElement : null);
    page(
      'Settings',
      () => pause(3),
      true,
      volume.querySelector('input'),
      el(
        'div',
        {},
        el('h2', {}, say('Sound')),
        volume,
        slider(
          'Music',
          () => settings.music,
          (v) => (settings.music = v),
        ),
        slider(
          'Noises',
          () => settings.noises,
          (v) => (settings.noises = v),
        ),
        check('Sound off', settings.muted, (on) => (settings.muted = on)),
        el('h2', {}, say('Picture and hand')),
        ...(full
          ? [
              check('Full screen', full(), (on) => {
                if (desktop) desktop.full(on);
                else
                  void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
              }),
            ]
          : []),
        el('div', { class: 'col' }, button(`${say('Language')}: ${tongue()}`, languages)),
        check('Less shaking', settings.shake === 0, (on) => (settings.shake = on ? 0 : 1)),
        check('Vibration', settings.rumble, (on) => (settings.rumble = on)),
      ),
      el(
        'div',
        {},
        el('h2', {}, say('To make it kinder')),
        slider(
          'Speed',
          () => settings.speed,
          (v) => (settings.speed = v),
          60,
        ),
        check('Lost clay can always be called back', settings.gentle, (on) => (settings.gentle = on)),
        check('Press down stays down until pressed again', settings.latch, (on) => (settings.latch = on)),
        el('h2', {}, say('Keyboard')),
        el('div', { class: 'col' }, button('Change the keys', keysPage)),
      ),
    );
  }

  const own = (id: string) => LANGUAGES.find(([l]) => l === id)?.[1] ?? 'English',
    tongue = () => own(language());
  /** Each in its own words, so that everybody finds theirs. */
  function languages() {
    const all = ['en', ...LANGUAGES.map(([id]) => id)].map((id) => {
      const b = button(own(id), () => {
        settings.lang = id;
        document.documentElement.lang = id;
        mark.setAttribute('aria-label', say('Pause'));
        actions.changed();
        options();
      });
      b.lang = id;
      if (id === language()) b.className = 'here';
      return b;
    });
    page('Language', options, false, all.find((b) => b.className) ?? null, el('div', { class: 'tongues' }, ...all));
  }

  function keysPage() {
    const rows = JOBS.map(([k, name]) => {
      const b = button(keyFor(k), () => {
        wantsKey = { k, b };
        b.textContent = say('Press a key');
      });
      b.setAttribute('aria-label', `${say(name)}: ${keyFor(k)}`);
      return el('label', { class: 'key' }, el('span', { class: 'name' }, say(name)), b);
    });
    page(
      'Keys',
      options,
      false,
      rows[0].querySelector('button'),
      el('div', {}, ...rows),
      el(
        'div',
        { class: 'col' },
        button('The usual keys', () => {
          settings.keys = {};
          actions.changed();
          keysPage();
        }),
      ),
    );
  }
  /** The next key pressed is for this. Esc leaves it as it was. */
  function takeKey(code: string) {
    const { k, b } = wantsKey!;
    wantsKey = null;
    if (code !== 'Escape' && code !== 'KeyP' && code !== 'Tab') {
      const own = { ...settings.keys };
      for (const j of Object.keys(own) as Key[]) if (own[j] === code) delete own[j]; // one key, one job
      if (KEYS[code] === k) delete own[k];
      else own[k] = code;
      settings.keys = own;
      actions.changed();
    }
    keysPage();
    const n = JOBS.findIndex(([j]) => j === k);
    root.querySelectorAll<HTMLElement>('.key button')[n]?.focus();
    return b;
  }

  /** Keys meant for the panel never reach the game (key-ups do, so that nothing stays held). */
  addEventListener(
    'keydown',
    (e) => {
      if (!kind) return;
      e.stopPropagation();
      if (wantsKey) {
        e.preventDefault();
        if (!e.repeat) takeKey(e.code);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const at = document.activeElement as HTMLInputElement | null,
        inside = !!at && root.contains(at),
        across = e.code === 'ArrowLeft' || e.code === 'ArrowRight',
        to = { Tab: e.shiftKey ? -1 : 1, ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.code];
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) back?.();
      } else if (to) {
        if (inside && at.type === 'range' && across) return;
        e.preventDefault();
        move(to, across);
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
    pause: () => pause(),
    /** One page back; from the first, on with the game. */
    back: () => back?.(),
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
          el('p', { id: 'words' }, say(text)),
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
        if (at?.type !== 'range') move(edge('left') ? -1 : 1, true);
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
