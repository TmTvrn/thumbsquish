/** src/ui/index.ts: title, pause, captions. As little as possible. (Director's.) */
import type { Frame, World } from '../types';
export function createUi(_w: World) { return { update(_w: World, _f: Frame) {}, paused: false }; }
