// The music and the sounds, one mp3 each, for the gallery page.   node tools/gallery-sound.mjs <folder>
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2] ?? 'shots/gallery';
mkdirSync(dir, { recursive: true });
/** Music: [scene, seconds, friends, how high the pot is]. */
const MUSIC = {
  'music-radio': ['night', 16, 0, 0],
  'music-climb': ['climb', 30, 0, 0],
  'music-climb-friends': ['climb', 30, 3, 0],
  'music-inside': ['deep', 30, 0, 0],
  'music-rise': ['run', 24, 3, 0.5],
  'music-shelf': ['shelf', 20, 3, 0],
  'music-end': ['end', 26, 3, 0],
  'music-lullaby': ['memory', 40, 0, 0],
};
/** Sounds: [name, seconds in, pitch, take], as the game plays them. */
const SOUND = {
  'sound-ow': [
    ['ouch', 0],
    ['ouch', 0.9, 1, 1],
    ['ouch', 1.8, 1.15, 0],
  ],
  'sound-voice': [
    ['ask', 0],
    ['oh', 1],
    ['yay', 2],
    ['hmm', 3],
    ['eep', 4.1],
    ['wow', 4.9],
    ['effort', 6.2],
    ['sad', 7.2],
  ],
  'sound-jump': [
    ['hop', 0],
    ['hop', 0.5, 1, 1],
    ['squash', 1.2],
    ['spring', 1.8],
    ['boing', 2.8],
  ],
  'sound-land': [
    ['pat', 0],
    ['pat', 0.3, 1, 1],
    ['land', 0.8],
    ['slam', 1.5],
    ['splat', 2.5],
    ['peel', 3.6],
  ],
  'sound-throw': [
    ['tear', 0],
    ['fling', 0.25],
    ['stick', 0.8],
    ['tear', 1.7, 1, 1],
    ['fling', 1.95, 1, 1],
    ['stick', 2.5, 1, 1],
  ],
  'sound-call': [
    ['call', 0],
    ['gulp', 1, 0.95],
    ['gulp', 1.3, 1.02, 1],
    ['gulp', 1.6, 1.1, 2],
  ],
  'sound-world': [
    ['plate', 0],
    ['unplate', 1.1],
    ['wire', 2],
    ['crack', 3.2],
    ['crumble', 3.8],
    ['splash', 5],
    ['drip', 6, 1, 0],
    ['drip', 6.4, 1, 2],
    ['hole', 7],
  ],
  'sound-china': [
    ['tink', 0],
    ['tink', 1.2, 1, 1],
  ],
  'sound-friends': [
    ['creak', 0, 0.72],
    ['creak', 0.8, 1.25, 1],
    ['paper', 1.8, 0.9],
    ['paper', 2.6, 1.3, 1],
    ['slideUp', 3.6],
    ['slideDown', 4.4],
  ],
};
const s = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await s.listen();
const port = s.httpServer.address().port,
  b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }),
  p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', String(e)));
await p.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
await p.goto(`http://127.0.0.1:${port}/blank`);
await p.evaluate(async () => {
  const m = await import('/src/audio/band.ts');
  window.Band = m.Band;
  window.kiln = new m.Kiln();
  while (!window.kiln.fire(400)) await new Promise((r) => setTimeout(r));
});
for (const [id, how] of [...Object.entries(SOUND), ...Object.entries(MUSIC)]) {
  const pcm = await p.evaluate(async (how) => {
    const R = 44100,
      list = Array.isArray(how[0]),
      [scene, len, fr, grow] = list ? ['hush', Math.max(...how.map((q) => q[1])) + 1.6, 0, 0] : how,
      ctx = new OfflineAudioContext(2, len * R, R),
      band = new window.Band(ctx, window.kiln),
      mem = scene === 'memory';
    band.scene = mem ? 'hush' : scene;
    band.grow = grow;
    ['crust', 'cutout', 'slice'].slice(0, fr).forEach((x) => band.players.add(x));
    const n = scene === 'night';
    band.full.gain.value = n ? 0 : 1;
    band.thin.gain.value = n ? 1 : 0;
    if (scene === 'deep') {
      band.wellM.gain.value = 0.6;
      band.well.gain.value = 0.34;
      band.room.gain.value = 0.04;
    }
    if (list) how.forEach(([name, at, rate = 1, k = 0]) => band.play(name, { at, rate, k, gain: 0.8 }));
    if (mem) {
      band.known = 13;
      band.memory(12, true);
    }
    band.update(0.6);
    for (let t = 0.25; t < len; t += 0.25)
      ctx.suspend(t).then(() => {
        band.update(0.6);
        ctx.resume();
      });
    const a = await ctx.startRendering(),
      L = a.getChannelData(0),
      Q = a.getChannelData(1),
      o = new Int16Array(L.length * 2);
    for (let i = 0; i < L.length; i++) {
      o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767;
      o[2 * i + 1] = Math.max(-1, Math.min(1, Q[i])) * 32767;
    }
    const u = new Uint8Array(o.buffer);
    let t = '';
    for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(t);
  }, how);
  const raw = Buffer.from(pcm, 'base64'),
    sec = raw.length / 176400,
    music = id.startsWith('music');
  const r = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      's16le',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-i',
      '-',
      '-af',
      `loudnorm=I=-17:TP=-1.5${music ? `,afade=t=out:st=${sec - 1.5}:d=1.5` : ''},volumedetect`,
      '-ar',
      '44100',
      '-b:a',
      '128k',
      join(dir, `${id}.mp3`),
    ],
    { input: raw },
  );
  console.log(id, sec.toFixed(1) + ' s', /mean_volume: [-\d.]+ dB/.exec(String(r.stderr))?.[0]);
}
await b.close();
await s.close();
process.exit(0);
