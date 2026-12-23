/**
 * src/render/ui/dive.ts — the drop between rounds. A wall of water rushes up
 * past the arena as Clawd sinks: it covers the cleared board at the very end
 * of the clear and lifts off the next, deeper one as its intro starts.
 *
 * Owner: ui agent. Lives in `layers.hud`, clipped to the arena, under the ribbon.
 */

import { Container, Graphics } from 'pixi.js';
import { biomeForRound, CLEAR_TIME, ROUND_COUNT } from '../../sim/constants';
import type { GameState } from '../../sim/types';
import type { RenderContext } from '../context';
import { lookForRound } from '../env/biomes';
import { bubble } from './draw';
import { ARENA, clamp01, easeInCubic, easeOutCubic, mix, vgrad } from './theme';

const IN = 0.42;
const OUT = 0.6;
/** Height of the ragged, bubbling lip above and below the wall. */
const LIP = 70;

export function createDive(ctx: RenderContext) {
  const root = new Container({ label: 'ui.dive' });
  const mask = new Graphics().rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h).fill({ color: 0xffffff });
  const wall = new Container();
  wall.x = ARENA.x;
  const water = new Graphics();
  const foam = new Graphics();
  wall.addChild(water, foam);
  root.addChild(wall);
  root.mask = mask;
  root.visible = false;
  ctx.layers.hud.addChildAt(mask, 0);
  ctx.layers.hud.addChildAt(root, 1);

  // Bubbles along both lips and scattered through the wall (drawn once).
  for (let i = 0; i < 120; i++) {
    const r = 5 + ((i * 37) % 23);
    const x = (i * 211) % ARENA.w;
    const edge = i % 3;
    const y = edge === 0 ? -20 + ((i * 53) % 60) : edge === 1 ? ARENA.h - 30 + ((i * 71) % 60) : (i * 149) % ARENA.h;
    bubble(foam, x, y, edge === 2 ? r * 0.6 : r, 0xe8fdff, edge === 2 ? 0.5 : 1.2);
  }

  function paint(from: number, to: number): void {
    const a = lookForRound(biomeForRound(from), from).waterTop;
    const b = lookForRound(biomeForRound(to), to).waterBottom;
    water.clear();
    // A wavy-lipped slab, a little lighter at the top like the water it came from.
    water.moveTo(0, 0);
    for (let x = 0; x <= ARENA.w; x += 30) water.lineTo(x, Math.sin(x * 0.021) * 16 + Math.sin(x * 0.055 + 1) * 8);
    for (let x = ARENA.w; x >= 0; x -= 30) water.lineTo(x, ARENA.h + Math.sin(x * 0.024 + 2) * 16 + Math.sin(x * 0.06) * 8);
    water.closePath();
    water.fill(vgrad([[0, mix(a, b, 0.25)], [1, mix(a, b, 0.75)]]));
  }

  /** Seconds since the reveal started, or -1. */
  let reveal = -1;
  let painted = 0;

  ctx.events.on('roundIntro', (e) => {
    // Only a drop from one round to the next (a fresh game just starts).
    if (painted === e.round) reveal = 0;
    painted = 0;
  });

  return {
    reset(): void {
      reveal = -1;
      painted = 0;
      root.visible = false;
    },
    update(dt: number, s: Readonly<GameState>, visible: boolean): void {
      const H = ARENA.h + LIP * 2;
      const left = CLEAR_TIME - s.phaseT;
      let y = Number.NaN;
      if (s.phase === 'clear' && left < IN) {
        if (painted !== s.round + 1) {
          painted = s.round + 1;
          paint(s.round, s.round + 1);
        }
        y = (1 - easeOutCubic(clamp01(1 - left / IN))) * H;
        // Rock Bottom's ending opens over the wall: it simply waits there.
        if (s.round % ROUND_COUNT === 0 && ctx.getApp().mode === 'ending') y = 0;
      } else if (reveal >= 0) {
        if (!ctx.time.paused) reveal += dt;
        const k = clamp01(reveal / OUT);
        y = -easeInCubic(k) * H;
        if (k >= 1) reveal = -1;
      }
      root.visible = visible && !Number.isNaN(y);
      if (root.visible) wall.y = ARENA.y + y;
    },
  };
}
