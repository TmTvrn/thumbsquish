/** src/audio/index.ts: sound and music. Silent until the first touch or key. */
import type { Frame, World } from '../types';
export function createAudio(_w: World) { return { update(_w: World, _f: Frame) {}, unlock() {}, set muted(_v: boolean) {} }; }
