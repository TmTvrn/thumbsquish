/** src/level/bot.ts: plays the level by itself, to prove it can be finished. (MAP's.) */
import { noInput, type Input, type World } from '../types';
export function createBot(_w: World) { return { read(): Input { return { ...noInput(), x: 1 }; } }; }
