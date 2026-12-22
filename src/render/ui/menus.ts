/**
 * src/render/ui/menus.ts — pause menu, game-over screen and the ending (overlays layer).
 *
 * Owner: ui agent. zIndex: pause 600, game over and ending 700. Each screen sets
 * eventMode 'static' only while visible.
 */

import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { AppView } from '../../app/types';
import { GAME_OVER_INPUT_DELAY } from '../../sim/constants';
import type { GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { Button } from './button';
import { fmtDepth } from './announce';
import { drawSpeaker, glass, mixHex, softDiscTexture } from './draw';
import { Sparks } from './sparks';
import { type TextKit, UI, clamp01, easeOutBack, easeOutCubic, fmt, setText, textStyle, vgrad } from './theme';

export interface Screen {
  update(dt: number, s: Readonly<GameState>, app: AppView): void;
  reset?(): void;
}

/** Full-bleed scrim that follows the visible rect (letterbox included). */
export class Scrim {
  readonly g = new Graphics();
  private key = '';
  constructor(
    private readonly ctx: RenderContext,
    private readonly top = 0.72,
    private readonly mid = 0.5,
    private readonly bottom = 0.8,
  ) {}
  sync(): void {
    const v = this.ctx.view.visible;
    const key = `${v.x}|${v.y}|${v.w}|${v.h}`;
    if (key === this.key) return;
    this.key = key;
    this.g.clear();
    this.g.rect(v.x - 2, v.y - 2, v.w + 4, v.h + 4).fill(
      vgrad([
        [0, UI.inkDeep, this.top],
        [0.5, UI.inkDeep, this.mid],
        [1, UI.inkDeep, this.bottom],
      ]),
    );
  }
}

function glyphs(kit: TextKit, text: string, size: number, color: number, parent: Container): Array<{ t: Text; x: number }> {
  const style = textStyle({
    size,
    fill: vgrad([
      [0, mixHex(color, 0xffffff, 0.6)],
      [0.55, color],
      [1, mixHex(color, 0x000000, 0.3)],
    ]),
    strokeW: Math.round(size * 0.13),
  });
  const out: Array<{ t: Text; x: number }> = [];
  const widths: number[] = [];
  const ts: Array<Text | null> = [];
  for (const ch of text) {
    if (ch === ' ') {
      widths.push(size * 0.3);
      ts.push(null);
      continue;
    }
    const t = new Text({ text: ch, style, resolution: kit.res });
    t.anchor.set(0.5, 0.55);
    widths.push(t.width - size * 0.11);
    ts.push(t);
  }
  let x = -widths.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    const cx = x + widths[i] / 2;
    x += widths[i];
    if (!t) continue;
    t.x = cx;
    parent.addChild(t);
    out.push({ t, x: cx });
  }
  return out;
}

// ------------------------------------------------------------------ pause

export function createPause(ctx: RenderContext, kit: TextKit): Screen {
  const root = new Container({ label: 'ui.pause' });
  root.zIndex = 600;
  root.visible = false;
  root.eventMode = 'none';
  ctx.layers.overlays.addChild(root);
  const scrim = new Scrim(ctx, 0.7, 0.55, 0.78);
  root.addChild(scrim.g);
  // Swallow taps on the scrim so they never reach the game below.
  scrim.g.eventMode = 'static';

  const card = new Container();
  card.position.set(640, 372);
  root.addChild(card);
  const W = 440;
  const H = 436;
  const g = new Graphics();
  glass(g, -W / 2, -H / 2, W, H, { r: 30, seed: 21 });
  card.addChild(g);
  const titleRoot = new Container();
  titleRoot.y = -H / 2 + 62;
  card.addChild(titleRoot);
  const title = glyphs(kit, 'PAUSED', 66, 0x9fe8ff, titleRoot);
  const info = kit.make('', { size: 17, weight: '600', fill: UI.muted, stroke: null, shadow: false });
  info.y = -H / 2 + 116;
  card.addChild(info);

  const bw = 300;
  const resume = new Button(kit, { label: 'RESUME', key: 'ESC', w: bw, h: 58, primary: true, onTap: () => ctx.commands.resume() });
  const restart = new Button(kit, { label: 'RESTART', key: 'R', w: bw, onTap: () => ctx.commands.restart() });
  const sound = new Button(kit, { label: 'SOUND: ON', key: 'M', w: bw, onTap: () => ctx.commands.toggleMute() });
  const quit = new Button(kit, { label: 'QUIT TO TITLE', key: 'Q', w: bw, color: 0x3a6278, onTap: () => ctx.commands.quitToTitle() });
  const buttons = [resume, restart, sound, quit];
  buttons.forEach((b, i) => {
    b.root.y = -H / 2 + 174 + i * 66;
    card.addChild(b.root);
  });
  const speaker = new Graphics();
  speaker.scale.set(0.8);
  sound.root.addChild(speaker);

  let time = 0;
  let wasOn = false;
  let speakerMuted: boolean | null = null;

  return {
    update(dt, s, app) {
      const on = app.mode === 'pause';
      if (on !== wasOn) {
        wasOn = on;
        root.visible = on;
        root.eventMode = on ? 'static' : 'none';
      }
      if (!on) return;
      time += dt;
      scrim.sync();
      const t = app.modeT;
      root.alpha = clamp01(t / 0.18);
      const k = easeOutBack(clamp01(t / 0.32), 1.6);
      card.scale.set(0.86 + 0.14 * k);
      card.y = 372 + (1 - easeOutCubic(clamp01(t / 0.3))) * 24;
      title.forEach((gl, i) => {
        gl.t.y = Math.sin(time * 2.4 + i * 0.6) * 3;
        gl.t.rotation = Math.sin(time * 1.8 + i) * 0.03;
      });
      setText(info, `${s.roundName}  ·  ${fmtDepth(s.round)}`);
      sound.setLabel(app.muted ? 'SOUND: OFF' : 'SOUND: ON');
      for (const b of buttons) b.showKey(!app.touch);
      if (speakerMuted !== app.muted) {
        speakerMuted = app.muted;
        drawSpeaker(speaker, app.muted, UI.white);
        speaker.x = -bw / 2 + 32;
      }
      buttons.forEach((b, i) => {
        const bk = clamp01((t - 0.06 - i * 0.05) / 0.28);
        b.root.alpha = bk;
        b.update(dt, i === 0 ? 0.015 * (0.5 + 0.5 * Math.sin(time * 4)) : 0);
        b.root.x = (1 - easeOutCubic(bk)) * 30;
      });
    },
  };
}

// ------------------------------------------------------------------ results

const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;

/** Fades and slides a set of rows in, one after another. */
function cascade(items: Container[], t: number, start: number, gap = 0.12): void {
  items.forEach((c, i) => {
    const k = easeOutCubic(clamp01((t - start - i * gap) / 0.35));
    c.alpha = k;
    c.pivot.y = (k - 1) * 18;
  });
}

interface ResultButtons {
  root: Container;
  update(dt: number, t: number, app: AppView): void;
}

/** One big way on (SPACE) and a small way out (Q), live after the input delay. */
function resultButtons(kit: TextKit, y: number, on: { label: string; tap: () => void }, out: () => void): ResultButtons {
  const root = new Container();
  const main = new Button(kit, { label: on.label, key: 'SPACE', w: 300, h: 64, primary: true, onTap: on.tap });
  const quit = new Button(kit, { label: 'SURFACE', key: 'Q', w: 190, h: 50, color: 0x3a6278, size: 18, onTap: out });
  main.root.position.set(640 - 105, y);
  quit.root.position.set(640 + 160, y);
  root.addChild(quit.root, main.root);
  return {
    root,
    update(dt, t, app) {
      main.showKey(!app.touch);
      quit.showKey(!app.touch);
      const k = clamp01((t - GAME_OVER_INPUT_DELAY + 0.1) / 0.3);
      root.alpha = k;
      root.y = (1 - easeOutCubic(k)) * 20;
      main.update(dt, 0.02 * (0.5 + 0.5 * Math.sin(t * 4)));
      quit.update(dt, 0);
    },
  };
}

export function createGameOver(ctx: RenderContext, kit: TextKit): Screen {
  const root = new Container({ label: 'ui.gameOver' });
  root.zIndex = 700;
  root.visible = false;
  root.eventMode = 'none';
  ctx.layers.overlays.addChild(root);
  const scrim = new Scrim(ctx, 0.94, 0.9, 0.95);
  scrim.g.eventMode = 'static';
  const titleRoot = new Container();
  titleRoot.position.set(640, 170);
  const title = glyphs(kit, 'GAME OVER', 88, 0xff8a72, titleRoot);
  const score = kit.make('0', { size: 104, strokeW: 12 });
  score.position.set(640, 312);
  const best = kit.make('', { size: 26, weight: '600', strokeW: 5, shadow: false });
  best.position.set(640, 394);
  const how = kit.make('', { size: 20, weight: '500', fill: UI.muted, stroke: null, shadow: false });
  how.position.set(640, 436);
  const buttons = resultButtons(kit, 548, { label: 'DIVE AGAIN', tap: () => ctx.commands.start() }, () => ctx.commands.quitToTitle());
  root.addChild(scrim.g, titleRoot, score, best, how, buttons.root);

  return {
    update(dt, s, app) {
      const on = app.mode === 'over';
      root.visible = on;
      if (!on) return;
      const t = app.modeT;
      root.eventMode = t > GAME_OVER_INPUT_DELAY ? 'static' : 'none';
      scrim.sync();
      scrim.g.alpha = clamp01(t / 0.5);
      title.forEach((gl, i) => {
        const k = clamp01((t - 0.05 - i * 0.04) / 0.4);
        gl.t.y = (1 - easeOutBack(k, 2)) * -70;
        gl.t.alpha = clamp01(k * 4);
      });
      setText(score, fmt(s.score));
      const isNew = app.newBest && s.score > 0;
      setText(best, isNew ? 'New best!' : app.hiScore > 0 ? `Best ${fmt(app.hiScore)}` : 'Squish a fish to get on the board');
      best.tint = isNew ? UI.gold : UI.foam;
      setText(how, `${s.roundName}, ${fmtDepth(s.round)} down  ·  ${plural(app.run.fish, 'fish', 'fish')}`);
      cascade([score, best, how], t, 0.35);
      if (isNew) best.scale.set(1 + 0.04 * Math.sin(t * 5));
      else best.scale.set(1);
      buttons.update(dt, t, app);
    },
  };
}

/** A disc that is clear in the middle and solid at its rim: where a bubble shows its film. */
function rimTexture(): Texture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(n / 2, n / 2, n * 0.24, n / 2, n / 2, n / 2);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  r.addColorStop(0.97, 'rgba(255,255,255,0.9)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  return Texture.from(c);
}

/** Rock Bottom is cleared: the dive is done. The sim waits; diving on is a choice. */
export function createEnding(ctx: RenderContext, kit: TextKit): Screen {
  const root = new Container({ label: 'ui.ending' });
  root.zIndex = 700;
  root.visible = false;
  root.eventMode = 'none';
  ctx.layers.overlays.addChild(root);
  // Opaque: nothing of the board or the panels shows through the payoff.
  const scrim = new Scrim(ctx, 1, 1, 1);
  scrim.g.eventMode = 'static';
  const bubbles = new Sparks();

  // Clawd in his own bubble, glowing at the bottom of everything.
  const hero = new Container();
  hero.position.set(356, 372);
  const glow = new Sprite(softDiscTexture());
  glow.anchor.set(0.5);
  glow.width = glow.height = 620;
  glow.tint = 0x2fd8cf;
  glow.alpha = 0.3;
  const face = new Sprite();
  let faceK = 1;
  face.anchor.set(0.5);
  void ctx.assets.get('portrait_clawd').then((tex) => {
    if (!tex) return;
    face.texture = tex;
    faceK = 250 / Math.max(tex.width, tex.height);
  });
  // The title's iridescent soap film, slowly turning on the glass.
  const film = new Sprite();
  film.anchor.set(0.5);
  film.blendMode = 'add';
  film.alpha = 0.7;
  const filmMask = new Sprite(rimTexture());
  filmMask.anchor.set(0.5);
  filmMask.width = filmMask.height = 378;
  film.mask = filmMask;
  void ctx.assets.get('bubble_film').then((tex) => {
    if (!tex) return;
    film.texture = tex;
    film.width = film.height = 540;
  });
  const ball = new Graphics();
  ball.circle(0, 0, 184).stroke({ width: 12, color: 0x9ffcf2, alpha: 0.1 });
  ball.circle(0, 0, 190).stroke({ width: 2.5, color: 0xdffffb, alpha: 0.85 });
  ball.moveTo(Math.cos(Math.PI * 1.16) * 160, Math.sin(Math.PI * 1.16) * 160).arc(0, 0, 160, Math.PI * 1.16, Math.PI * 1.36).stroke({ width: 22, color: 0xffffff, alpha: 0.75, cap: 'round' });
  ball.circle(-153, -14, 9).fill({ color: 0xffffff, alpha: 0.7 });
  ball.moveTo(Math.cos(0.35) * 172, Math.sin(0.35) * 172).arc(0, 0, 172, 0.35, 1.05).stroke({ width: 5, color: 0xffffff, alpha: 0.3, cap: 'round' });
  hero.addChild(glow, face, film, filmMask, ball);

  const X = 604;
  const left = (text: string, size: number, y: number, o: { fill?: number; weight?: '500' | '600' | '700'; plain?: boolean } = {}): Text => {
    const t = kit.make(text, { size, weight: o.weight ?? '700', fill: o.fill ?? UI.white, stroke: o.plain ? null : undefined, shadow: !o.plain, anchor: [0, 0.5] });
    t.position.set(X, y);
    return t;
  };
  const head = left('Rock Bottom!', 82, 212, { fill: UI.gold });
  const line = left('1,000 metres down. Nowhere to go but up.', 23, 280, { fill: 0xc9edf3, weight: '500', plain: true });
  const score = left('0', 64, 362);
  const best = left('', 21, 408, { weight: '600', plain: true });
  const stats = left('', 21, 452, { fill: 0xc9edf3, weight: '500', plain: true });
  const buttons = resultButtons(kit, 560, { label: 'NEXT DIVE', tap: () => ctx.commands.resume() }, () => ctx.commands.quitToTitle());
  buttons.root.x = 218;
  root.addChild(scrim.g, bubbles.root, hero, head, line, score, best, stats, buttons.root);
  let drip = 0;

  return {
    update(dt, s, app) {
      const on = app.mode === 'ending';
      if (root.visible && !on) bubbles.clear();
      root.visible = on;
      if (!on) return;
      const t = app.modeT;
      root.eventMode = t > GAME_OVER_INPUT_DELAY ? 'static' : 'none';
      scrim.sync();
      root.alpha = clamp01(t / 0.5);
      const k = easeOutBack(clamp01((t - 0.1) / 0.7), 1.3);
      hero.scale.set(0.7 + 0.3 * k);
      hero.y = 372 + Math.sin(t * 1.3) * 10;
      film.rotation = t * 0.12;
      // Happy hops: up with a stretch, down with a squash.
      const hop = Math.abs(Math.sin(t * 2.6));
      face.y = 14 - hop * 26;
      face.rotation = Math.sin(t * 2.6) * 0.07;
      face.scale.set(faceK * (1 + 0.05 * (0.5 - hop)), faceK * (1 - 0.07 * (0.5 - hop)));
      setText(line, `${fmtDepth(s.round)}etres down. Nowhere to go but up.`);
      setText(score, fmt(s.score));
      setText(best, app.newBest ? 'New best!' : `Best ${fmt(app.hiScore)}`);
      best.tint = app.newBest ? UI.gold : UI.muted;
      const chain = app.run.bestChain;
      setText(stats, `${plural(app.run.fish, 'fish', 'fish')} sent packing${chain > 1 ? `  ·  best push: ${chain} at once` : ''}`);
      cascade([head, line, score, best, stats], t, 0.4, 0.16);
      buttons.update(dt, t - 0.6, app);
      drip += dt * 7;
      while (drip > 1) {
        drip--;
        const v = ctx.view.visible;
        bubbles.emit(v.x + Math.random() * v.w, v.y + v.h + 20, { count: 1, color: 0x9ff2ee, shape: 'bubble', speed: [60, 150], angle: -Math.PI / 2, spread: 0.3, life: [4, 7], size: [0.3, 1.3], drag: 0.05 });
      }
      bubbles.update(dt);
    },
  };
}
