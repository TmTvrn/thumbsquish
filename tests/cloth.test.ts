import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/rules';
import { journey } from '../src/journey/level';
import * as canyon from '../src/journey/places/canyon/level';
import { clayCloth, createClothState, deformCloth, stepClothBeat, type ClothSpot } from '../src/journey/life/cloth';

const SPOTS: ClothSpot[] = [
  { x: 0, y: 2.8, z: -0.6, w: 1.0, h: 1.6, seed: 1 },
  { x: 4, y: 2.8, z: -0.6, w: 0.9, h: 1.5, shy: true, seed: 2 },
];

describe('clay cloth in the wind (A-16)', () => {
  it('waves continuously in the wind with the top pinned and no NaNs', () => {
    const items = createClothState(SPOTS);
    const c = items[0];
    const base = new Float32Array([0, 0, 0, 0, -c.h, 0]);
    const posA = new Float32Array(6);
    const posB = new Float32Array(6);

    deformCloth(base, posA, c);
    let maxSwing = 0;
    for (let i = 0; i < 24; i++) {
      stepClothBeat(items, { x: -20, y: 0, vx: 0, face: 1 });
      deformCloth(base, posB, c);
      maxSwing = Math.max(maxSwing, Math.abs(posB[5] - posA[5]));
    }

    // Top vertex (y0 = 0) stays pinned at (0, 0, 0)
    expect(posB[0]).toBeCloseTo(0, 5);
    expect(posB[1]).toBeCloseTo(0, 5);
    expect(posB[2]).toBeCloseTo(0, 5);
    // Bottom hem (y0 = -h) moves in z as the wave travels
    expect(maxSwing).toBeGreaterThan(0.18);
    for (const v of posB) expect(Number.isFinite(v)).toBe(true);
    expect(c.phase).toBe('wave');
  });

  it('leans and billows in his wake when he runs past, then settles back', () => {
    const items = createClothState(SPOTS);
    const c = items[0];

    for (let i = 0; i < 6; i++) stepClothBeat(items, { x: -0.4 + i * 0.2, y: 1.2, vx: 4.5, face: 1 });
    expect(c.lean).toBeGreaterThan(0.12);
    expect(c.amp).toBeGreaterThan(0.15);
    expect(c.phase).toBe('billow');

    // Once he is far away, the spring settles back to rest
    for (let i = 0; i < 48; i++) stepClothBeat(items, { x: 20, y: 0, vx: 0, face: 1 });
    expect(Math.abs(c.lean)).toBeLessThan(0.05);
    expect(c.amp).toBe(0);
    expect(c.phase).toBe('wave');
  });

  it('shy variant curls and turns away when he faces it nearby, then peeks back when he looks away', () => {
    const items = createClothState(SPOTS);
    const shy = items[1];

    // Stand near (x = 2.4, cloth at x = 4) facing right (+1) toward it
    for (let i = 0; i < 10; i++) stepClothBeat(items, { x: 2.4, y: 1.0, vx: 0, face: 1 });
    expect(shy.phase).toBe('shy');
    expect(shy.curl).toBeGreaterThan(0.7);
    expect(Math.abs(shy.turn)).toBeGreaterThan(0.5);

    // Look away (face = -1): peeks back and uncurls
    stepClothBeat(items, { x: 2.4, y: 1.0, vx: 0, face: -1 });
    expect(shy.phase).toBe('peek');
    for (let i = 0; i < 18; i++) stepClothBeat(items, { x: 2.4, y: 1.0, vx: 0, face: -1 });
    expect(shy.curl).toBeLessThan(0.05);
    expect(Math.abs(shy.turn)).toBeLessThan(0.05);
    expect(shy.phase).toBe('wave');
  });

  it('clayCloth() updates strictly on twos (f.beat) and keeps all mesh positions finite', () => {
    const w = createWorld(journey([{ ...canyon.level, start: { u: -4, y: 0.1 } }]));
    const cloth = clayCloth(SPOTS);
    expect(cloth.root.children).toHaveLength(2);

    const cam = { shell: 'canyon', a: 0, y: 1, view: 20, cut: 0 };
    const w0 = cloth.items[0].wave;
    cloth.update(w, { t: 0.01, dt: 1 / 60, beat: 0, cam, events: [] });
    const w1 = cloth.items[0].wave;
    expect(w1).toBeGreaterThan(w0);

    // Same beat: no update (strictly on twos)
    cloth.update(w, { t: 0.02, dt: 1 / 60, beat: 0, cam, events: [] });
    expect(cloth.items[0].wave).toBe(w1);

    // Next beat: updates again
    cloth.update(w, { t: 0.09, dt: 1 / 60, beat: 1, cam, events: [] });
    expect(cloth.items[0].wave).toBeGreaterThan(w1);

    // Every vertex stays finite
    cloth.root.traverse((obj: any) => {
      const pos = obj.geometry?.attributes?.position?.array;
      if (!pos) return;
      for (let i = 0; i < pos.length; i++) expect(Number.isFinite(pos[i])).toBe(true);
    });
  });
});
