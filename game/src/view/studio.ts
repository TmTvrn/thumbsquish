/** src/view/studio.ts: the room behind, far out of focus. Painted small and stretched: that is the blur. */
import { CanvasTexture, LinearFilter, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import type { Stage } from './stage';
export function createStudio(stage: Stage) {
  const W = 256, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#161a2b'); sky.addColorStop(0.55, '#1d1c28'); sky.addColorStop(1, '#2a1a14'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, col: string, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
  glow(212, 40, 70, 'rgba(90,130,220,.55)'); g.fillStyle = 'rgba(150,185,255,.5)'; for (const [x, y] of [[198, 18], [214, 18], [198, 42], [214, 42]]) g.fillRect(x, y, 13, 21);
  glow(30, 20, 80, 'rgba(255,178,92,.5)');
  for (const y of [66, 104]) { g.fillStyle = 'rgba(60,38,28,.95)'; g.fillRect(0, y, W, 4); g.fillStyle = 'rgba(255,190,120,.10)'; g.fillRect(0, y, W, 1); }
  const pots = ['#2c4a55', '#5b4034', '#314a6b', '#6b5a48', '#22303f', '#7a4a30', '#3d5a4e']; let x = 6, k = 0;
  for (const y of [66, 104]) { x = y === 66 ? 4 : 12; while (x < W) { const w = 9 + ((k * 7) % 13), h = 12 + ((k * 11) % 21); g.fillStyle = pots[k % pots.length]; g.beginPath(); g.ellipse(x + w / 2, y - h * 0.42, w / 2, h * 0.42, 0, 0, 7); g.fill(); g.fillRect(x + w * 0.32, y - h, w * 0.36, h * 0.5); g.fillStyle = 'rgba(190,215,255,.35)'; g.fillRect(x + w * 0.68, y - h * 0.62, 1.6, h * 0.34); g.fillStyle = 'rgba(255,205,150,.28)'; g.fillRect(x + w * 0.2, y - h * 0.62, 1.4, h * 0.3); x += w + 4 + ((k * 5) % 9); k++; } }
  glow(128, 96, 5, 'rgba(255,150,60,.9)', 0.8);
  const s = document.createElement('canvas'); s.width = 72; s.height = 45; s.getContext('2d')!.drawImage(c, 0, 0, 72, 45);
  const t = new CanvasTexture(s); t.colorSpace = SRGBColorSpace; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false;
  const m = new MeshBasicNodeMaterial({ map: t, toneMapped: false, depthWrite: false }), q = new Mesh(new PlaneGeometry(1, 1), m); q.renderOrder = -10; stage.scene.add(q);
  return { update() { const cam = stage.camera, d = 70, h = 2 * d * Math.tan((cam.fov * Math.PI) / 360) * 1.25; q.scale.set(Math.max(h * 1.6, h * cam.aspect * 1.05), h, 1); q.position.set(0, 0, -d).applyMatrix4(cam.matrixWorld); q.quaternion.copy(cam.quaternion); q.position.y -= (stage.cam.y - 10) * 0.25; } };
}
