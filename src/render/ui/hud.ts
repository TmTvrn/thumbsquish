/**
 * src/render/ui/hud.ts — the two sea-glass side panels (frames in
 * `layers.panels`) and their live readouts (in `layers.hud`):
 *
 *   left : wordmark · SCORE (exact, punches on change) + BEST · ROUND n + name · ENEMIES LEFT
 *          (one row per kind: icon, count, swimming/egg pips) · controls
 *   right: BONUS (drain bar, low-time pulse, HURRY) · MULTIPLIER ring ·
 *          LIVES (tiny Clawds) · EXTRA letters · power-up timers · tips
 *
 * Owner: ui agent.
 */

import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import type { AppView } from '../../app/types';
import { BONUS_BEEP_BELOW, CAPTURE_TIME, ENEMY_INFO, ENEMY_KINDS, EXTRA_COLORS, EXTRA_LETTERS, FIELD_H, FIELD_W, FIELD_X, FIELD_Y, INVINCIBLE_TIME, MULT_MAX, PANEL_LEFT, PANEL_RIGHT, ROUND_COUNT } from '../../sim/constants';
import type { EnemyKind, GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { arc, arrowCap, clawdContext, fishContext, glass, keycap, mixHex, pill, softDiscTexture, touchIcon, well } from './draw';
import { Sparks } from './sparks';
import { Spring, type TextKit, TYPE, UI, clamp, clamp01, damp, easeOutBack, easeOutCubic, fmt, mix, setText, vgrad } from './theme';

const LX = PANEL_LEFT.x;
const LW = PANEL_LEFT.w;
const LCX = LX + LW / 2;
const RX = PANEL_RIGHT.x;
const RW = PANEL_RIGHT.w;
const RCX = RX + RW / 2;
const PAD = 10;

const TIPS = [
  'Line up 3+ fish in one push to raise the multiplier.',
  'Push a blocked bubble to pop it.',
  'Swim over a frozen fish for 100 × multiplier.',
  'Join every jewel bubble for a big bonus.',
  'Blue bubbles bounce once, purple twice.',
  'Thump a wall to stun fish touching it.',
  'Dynamite bubbles go boom. Mind the red zone!',
];

interface KindRow {
  kind: EnemyKind;
  root: Container;
  slot: Graphics;
  icon: Graphics;
  name: Text;
  species: Text;
  count: Text;
  /** Layout the card is drawn for (kinds this round). */
  laid: number;
  iconK: number;
  iconY: number;
  pips: Graphics;
  check: Graphics;
  pop: Spring;
  shown: number;
  key: string;
  alpha: number;
}

export interface Hud {
  update(dt: number, s: Readonly<GameState>, app: AppView): void;
  reset(): void;
}

export function createHud(ctx: RenderContext, kit: TextKit): Hud {
  const frames = new Container({ label: 'ui.panelFrames' });
  ctx.layers.panels.addChild(frames);
  const hud = new Container({ label: 'ui.readouts' });
  ctx.layers.hud.addChild(hud);
  const sparks = new Sparks();

  // ------------------------------------------------------------ static frames
  const fg = new Graphics();
  glass(fg, LX, PANEL_LEFT.y, LW, PANEL_LEFT.h, { r: 22, seed: 3 });
  glass(fg, RX, PANEL_RIGHT.y, RW, PANEL_RIGHT.h, { r: 22, seed: 11 });
  const WX = LX + PAD;
  const WW = LW - PAD * 2;
  const RWX = RX + PAD;
  well(fg, WX, 118, WW, 118);
  well(fg, WX, 246, WW, 110);
  well(fg, RWX, 42, WW, 102);
  well(fg, RWX, 154, WW, 148);
  well(fg, RWX, 312, WW, 88);
  well(fg, RWX, 410, WW, 78);
  well(fg, RWX, 498, WW, 84);
  // Score divider.
  fg.moveTo(WX + 16, 190).lineTo(WX + WW - 16, 190).stroke({ width: 1, color: UI.rim, alpha: 0.18 });
  frames.addChild(fg);
  well(fg, WX, 366, WW, 206);
  // The controls well is dropped in compact mode (small touch screens, where
  // the on-screen pad sits over the panel's lower corner anyway).
  const ctlWell = new Graphics();
  well(ctlWell, WX, 582, WW, 98);
  frames.addChild(ctlWell);
  /** Section labels: their font grows in compact mode (base size kept here). */
  const scalable: Array<{ t: Text; size: number }> = [];
  const grow = (t: Text): Text => {
    scalable.push({ t, size: t.style.fontSize as number });
    return t;
  };

  // ------------------------------------------------------------ wordmark
  const brand = new Container();
  brand.position.set(LCX, 76);
  const b1 = kit.make("Clawd's", { size: 22, fill: vgrad([[0, 0xffc3a8], [1, 0xf0805c]]), strokeW: 5 });
  b1.position.set(-6, -18);
  b1.rotation = -0.06;
  const b2 = kit.make('DEEP DIVE', { size: 25, fill: vgrad([[0, 0xe9fdff], [0.6, 0x86e8ff], [1, 0x3aa8d8]]), strokeW: 5, spacing: 1 });
  b2.position.set(0, 10);
  brand.addChild(b1, b2);
  hud.addChild(brand);

  // ------------------------------------------------------------ left readouts
  const lbl = (s: string, x: number, y: number, size?: number) => {
    const t = grow(kit.label(s, size));
    t.position.set(x, y);
    hud.addChild(t);
    return t;
  };
  lbl('SCORE', LCX, 134);
  // A warm glow flares behind the digits whenever points land (the value
  // itself is always exact; the juice is the punch, not a count-up).
  const scoreGlow = new Sprite(softDiscTexture());
  scoreGlow.anchor.set(0.5);
  scoreGlow.tint = UI.gold;
  scoreGlow.position.set(LCX, 166);
  scoreGlow.alpha = 0;
  hud.addChild(scoreGlow);
  const score = kit.make('0', { size: TYPE.num + 2, strokeW: 5 });
  score.position.set(LCX, 165);
  hud.addChild(score);
  const bestLbl = lbl('BEST', LCX, 205, 11);
  const best = kit.make('0', { size: 19, strokeW: 4 });
  best.tint = UI.gold;
  best.position.set(LCX, 224);
  hud.addChild(best);

  const roundLbl = lbl('ROUND', LCX, 262);
  // Finale accent (round 8 of each lap): a glowing well, a FINAL ROUND label
  // and twinkling stars by the number, for the whole round.
  const finaleGlow = new Graphics();
  finaleGlow.roundRect(WX - 4, 242, WW + 8, 118, 15).stroke({ width: 9, color: 0xff6fcf, alpha: 0.22 });
  finaleGlow.roundRect(WX - 1, 245, WW + 2, 112, 13).stroke({ width: 2.5, color: 0xff8fdc, alpha: 0.95 });
  finaleGlow.roundRect(WX + 2, 248, WW - 4, 106, 11).fill({ color: 0xff6fcf, alpha: 0.1 });
  finaleGlow.visible = false;
  frames.addChild(finaleGlow);
  const finaleLbl = kit.make('FINAL ROUND', { size: 12, weight: '700', fill: 0xffb3e6, stroke: UI.inkDeep, strokeW: 3, shadow: false, spacing: 2 });
  finaleLbl.position.set(LCX, 262);
  finaleLbl.visible = false;
  hud.addChild(finaleLbl);
  const finaleStars: Graphics[] = [];
  for (const sx of [-1, 1]) {
    const g = new Graphics();
    const pts: number[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 3.6 : 9;
      pts.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.poly(pts).fill(vgrad([[0, 0xfff1b8], [1, 0xf2a33a]])).stroke({ width: 1.6, color: UI.ink, join: 'round' });
    g.position.set(LCX + sx * 40, 298);
    g.visible = false;
    hud.addChild(g);
    finaleStars.push(g);
  }
  const round = kit.make('1', { size: 46, strokeW: 6 });
  round.position.set(LCX, 300);
  hud.addChild(round);
  const roundName = kit.make('', { size: 14, weight: '600', fill: UI.muted, stroke: null, shadow: false, wrap: WW - 8, lineHeight: 15 });
  grow(roundName);
  roundName.position.set(LCX, 337);
  hud.addChild(roundName);

  const enemiesLbl = lbl('ENEMIES LEFT', LCX, 382);
  const rowsRoot = new Container();
  hud.addChild(rowsRoot);
  const allClear = kit.make('ALL CLEAR!', { size: 18, fill: UI.good, strokeW: 4 });
  allClear.position.set(LCX, 470);
  allClear.visible = false;
  hud.addChild(allClear);
  const rows = new Map<EnemyKind, KindRow>();
  for (const kind of ENEMY_KINDS) {
    // One roster card per kind (accent bar in the kind's colour); the cards
    // grow to fill the well when a round has few kinds (see layRow).
    const root = new Container();
    root.x = LCX;
    const info = ENEMY_INFO[kind];
    const slot = new Graphics();
    const icon = new Graphics(fishContext(kind));
    icon.scale.set(0.62);
    const name = kit.label(info.name, 10, mixHex(info.color, 0xffffff, 0.6));
    name.anchor.set(0, 0.5);
    const species = kit.make(info.species, { size: 11, weight: '500', fill: UI.muted, stroke: null, shadow: false, anchor: [0, 0.5] });
    const count = kit.make('×0', { size: 20, strokeW: 4 });
    count.anchor.set(0, 0.5);
    const pips = new Graphics();
    const check = new Graphics();
    check.moveTo(-7, 0).lineTo(-2, 5).lineTo(8, -6).stroke({ width: 4.5, color: UI.ink, cap: 'round', join: 'round' });
    check.moveTo(-7, 0).lineTo(-2, 5).lineTo(8, -6).stroke({ width: 2.6, color: UI.good, cap: 'round', join: 'round' });
    root.addChild(slot, icon, name, species, count, pips, check);
    root.visible = false;
    rowsRoot.addChild(root);
    rows.set(kind, { kind, root, slot, icon, name, species, count, laid: -1, iconK: 0.62, iconY: 0, pips, check, pop: new Spring(1, 1, 300, 14), shown: -1, key: '', alpha: 1 });
  }
  /** Card height by number of kinds this round (the well's content area is ~180 px). */
  const cardH = (nk: number) => (nk <= 1 ? 146 : nk === 2 ? 82 : nk === 3 ? 54 : 41);
  /** Icon centre (row-local) for the layout; the tall single-kind card shows the fish up top. */
  const iconAt = (nk: number) => (nk <= 1 ? { x: 0, y: -34 } : nk === 2 ? { x: -WW / 2 + 38, y: -6 } : { x: -WW / 2 + 31, y: 0 });
  function layRow(row: KindRow, nk: number): void {
    if (row.laid === nk) return;
    row.laid = nk;
    const info = ENEMY_INFO[row.kind];
    const h = cardH(nk);
    const w = WW - 8;
    const g = row.slot;
    g.clear();
    g.roundRect(-w / 2, -h / 2, w, h, 10).fill({ color: mixHex(info.color, 0x000000, 0.6), alpha: 0.34 }).stroke({ width: 1, color: info.color, alpha: 0.4 });
    g.roundRect(-w / 2 + 3, -h / 2 + 6, 3.5, h - 12, 1.75).fill({ color: mixHex(info.color, 0xffffff, 0.25), alpha: 0.9 });
    row.iconK = nk <= 1 ? 1.25 : nk === 2 ? 0.8 : nk === 3 ? 0.68 : 0.58;
    const ic = iconAt(nk);
    row.icon.position.set(ic.x, ic.y);
    row.iconY = ic.y;
    row.species.visible = nk <= 2;
    if (nk <= 1) {
      // Tall card: fish on top, then name, species, and the count line.
      row.name.anchor.set(0.5, 0.5);
      row.species.anchor.set(0.5, 0.5);
      row.name.position.set(0, 10);
      row.species.position.set(0, 25);
      row.count.position.set(-30, h / 2 - 22);
    } else {
      row.name.anchor.set(0, 0.5);
      row.species.anchor.set(0, 0.5);
      const tx = -WW / 2 + (nk === 2 ? 66 : 56);
      if (nk === 2) {
        row.name.position.set(tx, -h / 2 + 17);
        row.species.position.set(tx, -h / 2 + 32);
        row.count.position.set(tx, h / 2 - 20);
      } else {
        row.name.position.set(tx, -h / 2 + (nk === 3 ? 13 : 10));
        row.count.position.set(tx, h / 2 - (nk === 3 ? 16 : 13));
      }
    }
    // Species text never exceeds the card.
    row.species.scale.set(1);
    const room = nk <= 1 ? WW - 24 : WW / 2 - 10 - row.species.x;
    row.species.scale.set(Math.min(1, room / Math.max(1, row.species.width)));
    row.count.style.fontSize = nk >= 4 ? 17 : nk <= 1 ? 22 : 20;
    row.pips.y = row.count.y;
    row.check.position.set(WW / 2 - 20, row.count.y);
    row.shown = -1;
  }
  const roundKinds = new Set<EnemyKind>();

  // Controls (bottom of the left panel).
  const ctl = new Container();
  ctl.position.set(LCX, 0);
  hud.addChild(ctl);
  {
    const y0 = 600;
    const small = { size: 13, weight: '600' as const, fill: UI.muted, stroke: null, shadow: false, anchor: [0, 0.5] as [number, number] };
    const arrows = new Container();
    const up = arrowCap(0, 20);
    up.position.set(0, -11);
    const l = arrowCap(3, 20);
    l.position.set(-22, 11);
    const d = arrowCap(2, 20);
    d.position.set(0, 11);
    const r = arrowCap(1, 20);
    r.position.set(22, 11);
    arrows.addChild(up, l, d, r);
    arrows.position.set(-30, y0);
    const swim = kit.make('swim', small);
    swim.position.set(8, y0 + 1);
    const sp = keycap(kit, 'SPACE', { w: 58, h: 20, size: 10 });
    sp.position.set(-30, y0 + 40);
    const push = kit.make('push', small);
    push.position.set(8, y0 + 41);
    const esc = keycap(kit, 'ESC', { w: 32, h: 20, size: 10 });
    esc.position.set(-50, y0 + 70);
    const ps = kit.make('pause', { ...small, size: 12 });
    ps.position.set(-31, y0 + 71);
    const m = keycap(kit, 'M', { w: 20, h: 20, size: 10 });
    m.position.set(16, y0 + 70);
    const mu = kit.make('mute', { ...small, size: 12 });
    mu.position.set(29, y0 + 71);
    ctl.addChild(arrows, swim, sp, push, esc, ps, m, mu);
  }
  // Touch variant of the same block.
  const ctlTouch = new Container();
  ctlTouch.position.set(LCX, 0);
  ctlTouch.visible = false;
  hud.addChild(ctlTouch);
  {
    const small = { size: 13, weight: '600' as const, fill: UI.muted, stroke: null, shadow: false, anchor: [0, 0.5] as [number, number] };
    const rowsT: Array<[Container, string]> = [
      [touchIcon('pad', 30), 'swim'],
      [touchIcon('push', 26), 'push'],
      [touchIcon('pause', 22), 'pause'],
    ];
    rowsT.forEach(([icon, label], i) => {
      const y = 598 + i * 34;
      icon.position.set(-30, y);
      const t = kit.make(label, small);
      t.position.set(8, y + 1);
      ctlTouch.addChild(icon, t);
    });
  }

  // ------------------------------------------------------------ right readouts
  const bonusLbl = lbl('BONUS', RCX, 58);
  const bonus = kit.make('0', { size: 34, strokeW: 6 });
  bonus.position.set(RCX, 94);
  bonus.tint = UI.gold;
  hud.addChild(bonus);
  const hurryTxt = kit.make('HURRY!', { size: 32, strokeW: 6 });
  hurryTxt.position.set(RCX, 94);
  hurryTxt.tint = UI.danger;
  hurryTxt.visible = false;
  hud.addChild(hurryTxt);
  const bonusBar = new Graphics();
  hud.addChild(bonusBar);

  // HURRY: the bonus well pulses red, the side panels' rims glow red and red
  // light bleeds in from the arena edges (soft, under every banner).
  const hurryWell = new Graphics();
  hurryWell.roundRect(RWX, 42, WW, 102, 12).fill({ color: UI.danger, alpha: 0.3 });
  hurryWell.roundRect(RWX - 1, 41, WW + 2, 104, 13).stroke({ width: 2.5, color: 0xff7a66, alpha: 1 });
  hurryWell.roundRect(RWX - 5, 37, WW + 10, 112, 17).stroke({ width: 8, color: UI.danger, alpha: 0.3 });
  hurryWell.visible = false;
  frames.addChild(hurryWell);
  const hurryFrame = new Graphics();
  for (const [x, y, w, h] of [
    [LX, PANEL_LEFT.y, LW, PANEL_LEFT.h],
    [RX, PANEL_RIGHT.y, RW, PANEL_RIGHT.h],
  ]) {
    hurryFrame.roundRect(x - 4, y - 4, w + 8, h + 8, 26).stroke({ width: 10, color: UI.danger, alpha: 0.2 });
    hurryFrame.roundRect(x - 1, y - 1, w + 2, h + 2, 23).stroke({ width: 2.5, color: 0xff6a55, alpha: 0.85 });
  }
  hurryFrame.visible = false;
  frames.addChild(hurryFrame);
  const hurryEdge = new Container({ label: 'ui.hurryEdge' });
  {
    const D = 44;
    const grad = vgrad([
      [0, UI.danger, 0.5],
      [1, UI.danger, 0],
    ]);
    const strip = (len: number) => new Graphics().rect(0, 0, len, D).fill(grad);
    const top = strip(FIELD_W);
    top.position.set(FIELD_X, FIELD_Y);
    const bottom = strip(FIELD_W);
    bottom.scale.y = -1;
    bottom.position.set(FIELD_X, FIELD_Y + FIELD_H);
    const left = strip(FIELD_H);
    left.rotation = -Math.PI / 2;
    left.position.set(FIELD_X, FIELD_Y + FIELD_H);
    const right = strip(FIELD_H);
    right.rotation = Math.PI / 2;
    right.position.set(FIELD_X + FIELD_W, FIELD_Y);
    hurryEdge.addChild(top, bottom, left, right);
  }
  hurryEdge.visible = false;
  hud.addChildAt(hurryEdge, 0);

  const multLbl = lbl('MULTIPLIER', RCX, 170);
  const ringC = { x: RCX, y: 238 };
  const ring = new Graphics();
  hud.addChild(ring);
  const multTxt = kit.make('×1', { size: 34, strokeW: 6 });
  multTxt.position.set(ringC.x, ringC.y + 1);
  hud.addChild(multTxt);
  // "×N MULTIPLIER" lands in the well's label slot above the ring (its own
  // slot: it never collides with an action callout in the arena), always
  // fully inside the well, never on its border.
  const multBadge = new Container();
  const multBadgeBg = new Graphics();
  const multBadgeTxt = kit.make('×2 MULTIPLIER', { size: 13, strokeW: 3.5, spacing: 0.5 });
  multBadge.addChild(multBadgeBg, multBadgeTxt);
  multBadge.position.set(RCX, 171);
  multBadge.visible = false;
  hud.addChild(multBadge);
  let multBadgeT = -1;
  let multBadgeW = 100;
  /** Largest badge scale that keeps the pill inside the multiplier well. */
  const multBadgeFit = () => Math.min((WW - 10) / Math.max(1, multBadgeW), 1.25);

  lbl('LIVES', RCX, 328);
  const livesRoot = new Container();
  hud.addChild(livesRoot);
  // Up to 4 tiny Clawds; from 5 lives on, 3 of them plus a "+n" count.
  const LIFE_ICONS = 4;
  const LIFE_GAP = 33;
  const lifeIcons: Array<{ c: Container; s: Spring }> = [];
  for (let i = 0; i < LIFE_ICONS; i++) {
    const c = new Container();
    const g = new Graphics(clawdContext());
    g.scale.set(0.5);
    c.addChild(g);
    c.position.set(RCX + (i - 1.5) * LIFE_GAP, 362);
    c.scale.set(0);
    livesRoot.addChild(c);
    lifeIcons.push({ c, s: new Spring(0, 0, 320, 15) });
  }
  const livesMore = kit.make('', { size: 20, strokeW: 4.5, anchor: [0, 0.5] });
  livesMore.position.set(RCX + 42, 364);
  hud.addChild(livesMore);
  const livesShown = (lives: number) => (lives > LIFE_ICONS ? 3 : Math.max(0, lives));

  lbl('EXTRA', RCX, 426);
  const letters: Array<{ c: Container; g: Graphics; t: Text; s: Spring; lit: boolean | null }> = [];
  for (let i = 0; i < 5; i++) {
    const c = new Container();
    c.position.set(RCX + (i - 2) * 27, 458);
    const g = new Graphics();
    const t = kit.make(EXTRA_LETTERS[i], { size: 15, strokeW: 3.5 });
    t.y = 0.5;
    c.addChild(g, t);
    hud.addChild(c);
    letters.push({ c, g, t, s: new Spring(1, 1, 320, 12), lit: null });
  }

  // Power-up timers.
  const powerRoot = new Container();
  hud.addChild(powerRoot);
  const powerBars: Array<{ label: Text; bar: Graphics; a: number; color: number }> = [];
  for (const [name, color] of [
    ['INVINCIBLE', UI.gold],
    ['FROZEN FISH', UI.cyan],
  ] as Array<[string, number]>) {
    const label = grow(kit.label(name, 11, color));
    const bar = new Graphics();
    powerRoot.addChild(label, bar);
    powerBars.push({ label, bar, a: 0, color });
  }
  const powerHead = grow(kit.label('POWER-UPS', 12));
  powerHead.position.set(RCX, 514);
  const powerNone = grow(kit.make('none active', { size: 13, weight: '500', fill: UI.muted, stroke: null, shadow: false }));
  powerNone.position.set(RCX, 548);
  powerNone.alpha = 0.6;
  hud.addChild(powerHead, powerNone);

  // Tips.
  const tipFrame = new Graphics();
  well(tipFrame, RWX, 592, WW, 88);
  frames.addChild(tipFrame);
  const tipHead = kit.label('TIP', 11, UI.gold);
  tipHead.position.set(RCX, 606);
  hud.addChild(tipHead);
  const tip = kit.make(TIPS[0], { size: 13, weight: '500', fill: UI.foam, stroke: null, shadow: false, wrap: WW - 14, lineHeight: 16 });
  tip.position.set(RCX, 642);
  hud.addChild(tip);

  // Game over: the live-play readouts (bonus, multiplier, enemy panel,
  // power-ups, tip) are stale, so they fade back; SCORE, BEST, ROUND and
  // LIVES stay lit. Reparented into one fader (positions are stage px).
  const stale = new Container({ label: 'ui.staleReadouts' });
  for (const o of [enemiesLbl, rowsRoot, allClear, bonusLbl, bonus, hurryTxt, bonusBar, multLbl, ring, multTxt, multBadge, powerRoot, powerHead, powerNone, tipHead, tip]) stale.addChild(o);
  hud.addChild(stale);
  let staleK = 1;

  hud.addChild(sparks.root);

  // ------------------------------------------------------------ state
  // The readout always shows the exact recorded score (it never counts up);
  // a change lands as a punch: scale kick, gold flash and a glow flare.
  let lastScore = 0;
  let scoreGlowK = 0;
  const scoreBump = new Spring(1, 1, 380, 13);
  const roundBump = new Spring(1, 1, 300, 12);
  const bonusBump = new Spring(1, 1, 300, 12);
  const multBump = new Spring(1, 1, 260, 10);
  let scoreFlash = 0;
  let multFill = 0;
  let multFlash = 0;
  let lastMult = 1;
  let ringKey = '';
  let tipIdx = 0;
  let tipT = 0;
  let time = 0;
  let newBestShown = false;
  let lastLives = -1;
  let lastLivesRaw = 0;
  let lastBonusDrawn = -1;
  let prevHurry = false;
  let waveT = -1;

  const off: Array<() => void> = [];
  off.push(
    ctx.events.on('points', (e) => {
      // The punch itself comes from the score change (same frame); big
      // awards flare the glow a little harder.
      if (e.quiet) return;
      scoreGlowK = Math.max(scoreGlowK, e.points >= 1000 ? 1 : 0.75);
    }),
    ctx.events.on('multiplierUp', (e) => {
      multBump.kick(9);
      multFlash = 1;
      // Sparks leave from the ring's rim, outward (never across the ×N).
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        sparks.emit(ringC.x + Math.cos(a) * 50, ringC.y + Math.sin(a) * 50, { count: 2, color: [UI.gold, 0xffffff, UI.coral], shape: 'star', speed: [70, 180], angle: a, spread: 0.7, life: [0.35, 0.7], size: [0.5, 1.0] });
      }
      setText(multBadgeTxt, `×${e.mult} MULTIPLIER`);
      multBadgeTxt.scale.set(1);
      const w = Math.min(WW - 10, multBadgeTxt.width + 18);
      multBadgeTxt.scale.set(Math.min(1, (w - 14) / Math.max(1, multBadgeTxt.width)));
      multBadgeW = w;
      const heat = clamp01((e.mult - 1) / (MULT_MAX - 1));
      multBadgeBg.clear();
      pill(multBadgeBg, -w / 2, -11, w, 22, mix(0xffa142, 0xff5d4a, heat), 1, UI.ink);
      multBadgeT = 0;
    }),
    ctx.events.on('multiplierReset', () => {
      multBump.kick(-4);
    }),
    ctx.events.on('extraLetter', (e) => {
      const L = letters[e.letter];
      if (L) {
        L.s.kick(10);
        sparks.emit(L.c.x, L.c.y, { count: 8, color: [EXTRA_COLORS[e.letter], 0xffffff], shape: 'star', speed: [60, 160], life: [0.35, 0.7], size: [0.4, 0.8] });
        sparks.emit(L.c.x, L.c.y, { count: 1, color: EXTRA_COLORS[e.letter], shape: 'ring', speed: [0, 0], life: [0.45, 0.45], size: [1.2, 1.2] });
      }
      if (e.complete) waveT = -0.001;
    }),
    ctx.events.on('roundIntro', () => {
      roundBump.kick(8);
      roundKinds.clear();
    }),
    ctx.events.on('livesChanged', (e) => {
      if (e.delta > 0) {
        const i = Math.min(livesShown(e.lives), LIFE_ICONS) - 1;
        const ic = lifeIcons[i];
        if (ic) sparks.emit(ic.c.x, ic.c.y, { count: 10, color: [UI.clawd, UI.gold, 0xffffff], shape: 'star', speed: [60, 180], life: [0.4, 0.8] });
      }
    }),
    ctx.events.on('bonusLow', () => bonusBump.kick(6)),
    ctx.events.on('hurryStart', () => bonusBump.kick(10)),
  );

  function reset(): void {
    const s = ctx.getState();
    lastScore = s.score;
    scoreGlowK = 0;
    roundKinds.clear();
    for (const r of rows.values()) r.laid = -1;
    sparks.clear();
    lastLives = -1;
    newBestShown = false;
    multBadgeT = -1;
    multFill = (s.mult - 1) / (MULT_MAX - 1);
    lastMult = s.mult;
    for (const ic of lifeIcons) ic.s.snap(0);
  }

  /** Small screens (phone landscape): bigger labels, no controls / tip wells. */
  let compact: boolean | null = null;
  function setCompact(on: boolean): void {
    if (on === compact) return;
    compact = on;
    const k = on ? 1.38 : 1;
    for (const { t, size } of scalable) t.style.fontSize = Math.round(size * k);
    roundName.style.wordWrapWidth = WW - 8;
    roundName.style.lineHeight = Math.round(15 * k);
    ctlWell.visible = !on;
    tipFrame.visible = !on;
    tipHead.visible = tip.visible = !on;
  }

  // ------------------------------------------------------------ drawing helpers
  function drawRing(fill: number, mult: number, flash: number): void {
    // Redrawn only when what it shows changes (fill, step, flash); nothing here animates with time.
    const key = `${fill.toFixed(3)}|${mult}|${flash.toFixed(2)}`;
    if (key === ringKey) return;
    ringKey = key;
    const g = ring;
    g.clear();
    const { x, y } = ringC;
    const R = 46;
    const heat = clamp01((mult - 1) / (MULT_MAX - 1));
    // Glow disc.
    const glow = mix(0x2a8fd0, 0xff7a3a, heat);
    g.circle(x, y, R + 6).fill({ color: glow, alpha: 0.08 + 0.1 * heat + 0.25 * flash });
    g.circle(x, y, R - 9).fill(vgrad([[0, mix(0x1d6d8c, 0x8c3a1d, heat), 0.9], [1, mix(0x072838, 0x2b0f08, heat), 0.95]]));
    g.circle(x, y, R - 9).stroke({ width: 2, color: 0x000a10, alpha: 0.7 });
    // Track + segments (one per multiplier step above ×1).
    const segs = MULT_MAX - 1;
    const gap = 0.16;
    const a0 = -Math.PI / 2;
    const span = (Math.PI * 2) / segs;
    const segColors = [0x5fd8ff, 0xffd166, 0xffa142, 0xff5d4a];
    for (let i = 0; i < segs; i++) {
      const s0 = a0 + i * span + gap / 2;
      const s1 = a0 + (i + 1) * span - gap / 2;
      arc(g, x, y, R, s0, s1, 10, 0x020c12, 0.85);
      arc(g, x, y, R, s0, s1, 7, 0x16485a, 0.6);
      const f = clamp01(fill * segs - i);
      if (f > 0.001) {
        const e = s0 + (s1 - s0) * f;
        const c = segColors[i];
        arc(g, x, y, R, s0, e, 8, c, 1);
        arc(g, x, y, R - 1.5, s0, e, 2.5, mixHex(c, 0xffffff, 0.6), 0.9);
      }
    }
    // Rim and gloss.
    g.circle(x, y, R + 6).stroke({ width: 1.5, color: UI.rim, alpha: 0.35 });
    arc(g, x, y, R - 14, Math.PI * 1.1, Math.PI * 1.45, 3, 0xffffff, 0.55);
    if (flash > 0.01) g.circle(x, y, R + 6 + (1 - flash) * 14).stroke({ width: 3 * flash, color: UI.gold, alpha: flash });
  }

  function drawLetter(i: number, lit: boolean): void {
    const L = letters[i];
    const g = L.g;
    g.clear();
    const c = EXTRA_COLORS[i];
    const r = 12;
    if (lit) {
      g.circle(0, 0, r + 3).fill({ color: c, alpha: 0.25 });
      g.circle(0, 0, r).fill(vgrad([[0, mixHex(c, 0xffffff, 0.35)], [1, mixHex(c, 0x000000, 0.2)]]));
      g.circle(0, 0, r).stroke({ width: 2, color: UI.ink });
      arc(g, 0, 0, r * 0.68, Math.PI * 1.1, Math.PI * 1.45, 2.4, 0xffffff, 0.85);
      L.t.alpha = 1;
      L.t.tint = 0xffffff;
    } else {
      g.circle(0, 0, r).fill({ color: 0xbff4ff, alpha: 0.06 });
      g.circle(0, 0, r).stroke({ width: 1.5, color: c, alpha: 0.45 });
      L.t.alpha = 0.4;
      L.t.tint = mixHex(c, 0xffffff, 0.4);
    }
  }

  function drawPips(row: KindRow, alive: number, eggs: number): void {
    const g = row.pips;
    g.clear();
    const n = Math.min(6, alive + eggs);
    // Swimming fish first (kind-coloured dots), then eggs (cream ovals with
    // kind spots). 1-3 in a row; 4 as 2×2; 5-6 as 3 + 2/3.
    const cols = n <= 3 ? n : n === 4 ? 2 : 3;
    const rowsN = Math.ceil(n / Math.max(1, cols));
    const STEP = 13.5;
    const color = ENEMY_INFO[row.kind].color;
    for (let i = 0; i < n; i++) {
      const col = i % cols;
      const r = Math.floor(i / cols);
      const x = 5.5 + col * STEP;
      const y = (rowsN > 1 ? -STEP / 2 : 0) + r * STEP;
      if (i < alive) {
        g.circle(x, y, 5.6).fill({ color: mixHex(color, 0xffffff, 0.2) }).stroke({ width: 1.8, color: UI.ink });
        g.circle(x - 1.8, y - 1.9, 1.7).fill({ color: 0xffffff, alpha: 0.75 });
      } else {
        g.ellipse(x, y, 4.6, 6).fill({ color: 0xf6efd6 }).stroke({ width: 1.6, color: UI.ink });
        g.circle(x - 1.3, y - 1, 1.5).fill({ color });
        g.circle(x + 1.6, y + 2.2, 1.1).fill({ color });
      }
    }
  }

  function drawPower(s: Readonly<GameState>, dt: number, playing: boolean): void {
    // A bar shows only while its power is really running: FROZEN FISH needs a
    // fish that is frozen right now (no empty bar on game over).
    let frozen = false;
    for (const e of s.enemies) if (e.state === 'captured' || e.state === 'trapped') frozen = true;
    const inv = playing && s.player.state !== 'dead' ? s.player.invincible / INVINCIBLE_TIME : 0;
    const cap = playing && frozen && s.captureLeft > 0 ? (s.captureTotal > 0 ? s.captureLeft / s.captureTotal : s.captureLeft / CAPTURE_TIME) : 0;
    const vals = [inv, cap];
    let y = 512;
    let any = 0;
    for (let i = 0; i < powerBars.length; i++) {
      const pb = powerBars[i];
      const v = clamp01(vals[i] || 0);
      pb.a = v > 0 ? damp(pb.a, 1, 10, dt) : 0;
      const vis = pb.a > 0.01;
      pb.label.visible = pb.bar.visible = vis;
      if (!vis) continue;
      const slide = (1 - pb.a) * 20;
      pb.label.alpha = pb.bar.alpha = pb.a;
      pb.label.position.set(RCX + slide, y);
      const g = pb.bar;
      g.clear();
      const bx = RWX + 8 + slide;
      const bw = WW - 16;
      g.roundRect(bx, y + 9, bw, 12, 6).fill({ color: 0x010b12, alpha: 0.7 }).stroke({ width: 1.2, color: pb.color, alpha: 0.5 });
      const low = v < 0.25 ? 0.5 + 0.5 * Math.sin(time * 18) : 1;
      if (v > 0) {
        g.roundRect(bx + 2, y + 11, Math.max(8, (bw - 4) * v), 8, 4).fill({ color: pb.color, alpha: low });
        g.roundRect(bx + 4, y + 12, Math.max(4, (bw - 8) * v), 2.5, 1.2).fill({ color: 0xffffff, alpha: 0.45 * low });
      }
      y += 34 * pb.a;
      any = Math.max(any, pb.a);
    }
    powerHead.alpha = 1 - any;
    powerNone.alpha = 0.6 * (1 - any);
  }

  // ------------------------------------------------------------ update
  function update(dt: number, s: Readonly<GameState>, app: AppView): void {
    time += dt;

    // Score: the exact recorded value in every frame. A rise lands as a punch
    // (bigger rises punch harder; tally ticks get a light tap each).
    if (s.score !== lastScore) {
      const delta = s.score - lastScore;
      if (delta > 0) {
        const tap = s.tally.active;
        const k = tap ? 2.2 : clamp(2.5 + Math.log10(Math.max(1, delta)) * 1.2, 3, 8);
        scoreBump.kick(k);
        scoreFlash = Math.max(scoreFlash, tap ? 0.6 : 1);
        scoreGlowK = Math.max(scoreGlowK, tap ? 0.5 : clamp01(0.45 + delta / 2000));
      }
      lastScore = s.score;
    }
    setText(score, fmt(s.score));
    const sb = scoreBump.step(dt);
    score.scale.set(Math.min(1.35, Math.max(0.85, sb)));
    scoreFlash = Math.max(0, scoreFlash - dt * 3);
    score.tint = mix(0xffffff, UI.gold, scoreFlash);
    if (score.width > LW - 28) score.scale.set(score.scale.x * ((LW - 28) / score.width));
    scoreGlowK = Math.max(0, scoreGlowK - dt * 2.6);
    scoreGlow.alpha = 0.55 * scoreGlowK;
    scoreGlow.visible = scoreGlowK > 0.01;
    scoreGlow.scale.set((Math.min(LW - 24, score.width + 40) / 256) * (1 + 0.15 * scoreGlowK), (52 / 256) * (1 + 0.2 * scoreGlowK));

    // The attract demo never touches the player's best.
    const hi = s.demo ? app.hiScore : Math.max(app.hiScore, s.score);
    // No best yet: a dash, not a placeholder-looking "0".
    setText(best, hi > 0 ? fmt(hi) : '—');
    const beating = !s.demo && app.hiScore > 0 && s.score > app.hiScore;
    if (beating && !newBestShown) {
      newBestShown = true;
      for (const sx of [-1, 1]) sparks.emit(LCX + sx * 56, 214, { count: 7, color: [UI.gold, 0xffffff], shape: 'star', speed: [50, 150], angle: sx < 0 ? Math.PI : 0, spread: 1.6, life: [0.4, 0.8] });
    }
    setText(bestLbl, beating ? 'NEW BEST!' : 'BEST');
    bestLbl.tint = beating ? mix(UI.gold, 0xffffff, 0.5 + 0.5 * Math.sin(time * 8)) : 0xffffff;

    setText(round, String(s.round));
    round.scale.set(roundBump.step(dt));
    setText(roundName, s.roundName);
    // Finale accent for the whole of round 8 (each lap).
    const finale = (((s.round - 1) % ROUND_COUNT) + ROUND_COUNT) % ROUND_COUNT === ROUND_COUNT - 1;
    finaleGlow.visible = finaleLbl.visible = finale;
    roundLbl.visible = !finale;
    for (const st of finaleStars) st.visible = finale;
    if (finale) {
      const p = 0.5 + 0.5 * Math.sin(time * 3.2);
      finaleGlow.alpha = 0.6 + 0.4 * p;
      round.tint = mix(0xffe7a3, 0xffb3e6, p);
      roundName.tint = mix(UI.gold, 0xffffff, 0.3);
      finaleLbl.tint = mix(0xffffff, 0xffe0f4, p);
      finaleStars.forEach((st, i) => {
        st.rotation = time * (i ? -1.2 : 1.2);
        st.scale.set(0.85 + 0.25 * Math.abs(Math.sin(time * 2.6 + i * 1.6)));
      });
    } else {
      round.tint = 0xffffff;
      roundName.tint = 0xffffff;
    }

    // Enemies by kind.
    for (const k of ENEMY_KINDS) if (s.enemiesLeft.byKind[k] > 0) roundKinds.add(k);
    let anyRow = false;
    const order = ENEMY_KINDS.filter((k) => roundKinds.has(k));
    // Few kinds: bigger cards that fill the well (content area ~394..570).
    const nk = order.length;
    const h = cardH(nk);
    const gap = 6;
    let ry = 482 - ((nk - 1) * (h + gap)) / 2;
    for (const k of ENEMY_KINDS) {
      const row = rows.get(k)!;
      const on = roundKinds.has(k);
      row.root.visible = on;
      if (!on) continue;
      anyRow = true;
      layRow(row, nk);
      const n = s.enemiesLeft.byKind[k];
      let alive = 0;
      let eggs = 0;
      for (const r of s.roster) {
        if (r.kind !== k) continue;
        if (r.status === 'alive') alive++;
        else eggs++;
      }
      const key = `${alive}|${eggs}`;
      if (row.shown !== n) {
        if (row.shown > n) {
          // The row's pop is the feedback: no particles over the roster labels.
          row.pop.kick(8);
        }
        row.shown = n;
        setText(row.count, `×${n}`);
        row.pips.x = Math.min(WW / 2 - 40, row.count.x + row.count.width + 6);
      }
      if (row.key !== key) {
        row.key = key;
        drawPips(row, alive, eggs);
      }
      const done = n === 0;
      row.alpha = damp(row.alpha, done ? 0.5 : 1, 8, dt);
      row.icon.alpha = row.count.alpha = row.name.alpha = row.species.alpha = row.alpha;
      row.slot.alpha = 0.5 + 0.5 * row.alpha;
      row.check.visible = done;
      row.pips.visible = !done;
      row.root.y = ry;
      const ps = row.pop.step(dt);
      row.icon.scale.set(row.iconK * ps);
      row.icon.rotation = Math.sin(time * 2 + ry) * 0.05;
      row.icon.y = row.iconY + Math.sin(time * 2.4 + ry * 0.1) * 1.5;
      ry += h + gap;
    }
    allClear.visible = !anyRow && s.phase === 'clear';

    // Bonus.
    const tallying = s.tally.active;
    const bonusVal = tallying ? s.tally.left : s.bonus;
    const hurry = s.hurry && !tallying;
    if (hurry !== prevHurry) prevHurry = hurry;
    bonus.visible = !hurry;
    hurryTxt.visible = hurry;
    const hurryOn = hurry && s.phase === 'play';
    hurryWell.visible = hurryFrame.visible = hurryEdge.visible = hurryOn;
    if (hurryOn) {
      // Urgent but calm: one heartbeat-like pulse, about 1.1 per second.
      const beat = Math.pow(0.5 + 0.5 * Math.sin(time * 7), 2);
      hurryWell.alpha = 0.45 + 0.55 * beat;
      hurryFrame.alpha = 0.35 + 0.65 * beat;
      hurryEdge.alpha = 0.3 + 0.45 * beat;
    }
    const bscale = bonusBump.step(dt);
    if (hurry) {
      hurryTxt.scale.set(bscale * (1 + 0.06 * Math.sin(time * 14)));
      hurryTxt.tint = mix(UI.danger, 0xffe0d8, 0.5 + 0.5 * Math.sin(time * 10));
      hurryTxt.rotation = Math.sin(time * 23) * 0.03;
    } else {
      setText(bonus, fmt(bonusVal));
      const low = bonusVal < BONUS_BEEP_BELOW && !tallying && s.phase === 'play';
      if (low) {
        const p = 0.5 + 0.5 * Math.sin(time * 9);
        bonus.tint = mix(UI.gold, UI.danger, p);
        bonus.scale.set(bscale * (1 + 0.07 * p));
      } else {
        bonus.tint = tallying ? mix(UI.gold, 0xffffff, 0.5 + 0.5 * Math.sin(time * 20)) : UI.gold;
        bonus.scale.set(bscale);
      }
    }
    const frac = s.bonusStart > 0 ? clamp01(bonusVal / s.bonusStart) : 0;
    const bkey = Math.round(frac * 400) + (hurry ? 1000 : 0) + (bonusVal < BONUS_BEEP_BELOW ? 2000 : 0);
    if (bkey !== lastBonusDrawn || bonusVal < BONUS_BEEP_BELOW) {
      lastBonusDrawn = bkey;
      const g = bonusBar;
      g.clear();
      const bx = RWX + 14;
      const bw = WW - 28;
      const by = 122;
      g.roundRect(bx, by, bw, 9, 4.5).fill({ color: 0x010b12, alpha: 0.75 });
      const col = hurry ? UI.danger : bonusVal < BONUS_BEEP_BELOW ? mix(UI.goldDeep, UI.danger, 0.5 + 0.5 * Math.sin(time * 9)) : UI.gold;
      if (!hurry && frac > 0) {
        g.roundRect(bx + 1.5, by + 1.5, Math.max(6, (bw - 3) * frac), 6, 3).fill({ color: col });
        g.roundRect(bx + 3, by + 2, Math.max(3, (bw - 6) * frac), 2, 1).fill({ color: 0xffffff, alpha: 0.5 });
      } else if (hurry) {
        const p = 0.5 + 0.5 * Math.sin(time * 10);
        g.roundRect(bx + 1.5, by + 1.5, bw - 3, 6, 3).fill({ color: UI.danger, alpha: 0.35 + 0.5 * p });
      }
    }

    // Multiplier ring.
    if (s.mult !== lastMult) {
      if (s.mult < lastMult) multFill = Math.min(multFill, (s.mult - 1) / (MULT_MAX - 1) + 0.0001);
      lastMult = s.mult;
    }
    multFill = damp(multFill, (s.mult - 1) / (MULT_MAX - 1), 7, dt);
    multFlash = Math.max(0, multFlash - dt * 1.6);
    const mb = multBump.step(dt);
    drawRing(multFill, s.mult, multFlash);
    setText(multTxt, `×${s.mult}`);
    multTxt.scale.set(mb);
    const heat = clamp01((s.mult - 1) / (MULT_MAX - 1));
    multTxt.tint = mix(0xd8f6ff, 0xffd166, heat);
    if (multBadgeT >= 0) {
      multBadgeT += dt;
      const k = clamp01(multBadgeT / 0.14);
      const hold = 1.7;
      multBadge.visible = multBadgeT < hold + 0.3;
      // Punch from big to its slot, but never past the well's inner edge.
      const fit = multBadgeFit();
      multBadge.scale.set(Math.min(fit, (1.9 - 0.9 * easeOutCubic(k)) * (1 + 0.03 * Math.sin(time * 9) * (k >= 1 ? 1 : 0))));
      const a = clamp01(multBadgeT / 0.04) * (1 - clamp01((multBadgeT - hold) / 0.3));
      multBadge.alpha = a;
      multBadgeTxt.tint = mix(0xffffff, 0xfff3c4, k >= 1 ? 0.5 + 0.5 * Math.sin(time * 10) : 0);
      multBadge.rotation = 0;
      multLbl.alpha = 1 - a;
      if (multBadgeT > hold + 0.3) multBadgeT = -1;
    } else {
      multBadge.visible = false;
      multLbl.alpha = 1;
    }

    // Lives: up to 4 tiny Clawds, from 5 on 3 of them plus "+n".
    const shownLives = livesShown(s.lives);
    if (lastLives < 0) {
      for (let i = 0; i < LIFE_ICONS; i++) lifeIcons[i].s.snap(i < shownLives ? 1 : 0);
    } else if (shownLives !== lastLives) {
      for (let i = 0; i < LIFE_ICONS; i++) {
        const want = i < shownLives ? 1 : 0;
        if (lifeIcons[i].s.target !== want) {
          lifeIcons[i].s.target = want;
          lifeIcons[i].s.kick(want ? 6 : -2);
          if (!want && s.lives < lastLivesRaw) sparks.emit(lifeIcons[i].c.x, lifeIcons[i].c.y, { count: 8, color: [UI.clawd, 0xffffff], shape: 'dot', speed: [60, 150], life: [0.3, 0.6], size: [0.3, 0.6] });
        }
      }
    }
    lastLives = shownLives;
    lastLivesRaw = s.lives;
    const more = s.lives > LIFE_ICONS ? s.lives - 3 : 0;
    setText(livesMore, more > 0 ? `+${more}` : '');
    const moreW = more > 0 ? livesMore.width + 4 : 0;
    const n = Math.max(1, shownLives);
    const groupW = (n - 1) * LIFE_GAP + 26 + moreW;
    const x0 = RCX - groupW / 2 + 13;
    for (let i = 0; i < LIFE_ICONS; i++) {
      const ic = lifeIcons[i];
      const v = Math.max(0, ic.s.step(dt));
      ic.c.scale.set(v);
      ic.c.visible = v > 0.01;
      ic.c.x = damp(ic.c.x, x0 + i * LIFE_GAP, 14, dt);
      ic.c.y = 362 + Math.sin(time * 3 + i * 0.9) * 1.5;
      ic.c.rotation = Math.sin(time * 2 + i) * 0.04;
    }
    livesMore.x = x0 + (n - 1) * LIFE_GAP + 19;
    livesMore.y = 363;

    // EXTRA letters (a celebratory wave when the word completes).
    if (waveT > -0.5) {
      const before = waveT;
      waveT += dt;
      for (let i = 0; i < 5; i++) if (before < i * 0.07 && waveT >= i * 0.07) letters[i].s.kick(12);
      if (waveT > 0.5) waveT = -1;
    }
    for (let i = 0; i < 5; i++) {
      const L = letters[i];
      const lit = !!s.extra[i];
      if (L.lit !== lit) {
        L.lit = lit;
        drawLetter(i, lit);
      }
      const sc = L.s.step(dt);
      L.c.scale.set(sc);
      L.c.y = 458 + (lit ? Math.sin(time * 3 + i * 0.8) * 1.6 : 0);
    }

    drawPower(s, dt, app.mode !== 'over' && s.phase !== 'over');
    staleK = app.mode === 'over' ? damp(staleK, 0.16, 6, dt) : 1;
    stale.alpha = staleK;
    stale.visible = staleK > 0.01;

    // Tips rotate every 9 s with a soft cross-fade.
    tipT += dt;
    if (tipT > 9) {
      tipT = 0;
      tipIdx = (tipIdx + 1) % TIPS.length;
    }
    const tf = Math.min(1, tipT / 0.4, (9 - tipT) / 0.4);
    if (tipT < 0.05) setText(tip, TIPS[tipIdx]);
    tip.alpha = tf;
    tip.y = 642 + (1 - easeOutBack(Math.min(1, tipT / 0.4))) * 6;

    setCompact(ctx.view.scale < 0.75);
    ctl.visible = !app.touch && !compact;
    ctlTouch.visible = app.touch && !compact;

    // Brand idle.
    b1.y = -18 + Math.sin(time * 2) * 1.5;
    b2.y = 10 - Math.sin(time * 2) * 1.5;

    sparks.update(dt);
  }

  return { update, reset };
}
