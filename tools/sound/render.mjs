// The tunes in tools/sound (tunes.ts, worlds.ts) as mp3 files, with a few numbers about each.   node tools/sound/render.mjs <folder> [jig air kitchen wax felt salt]
import { createServer } from 'vite';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [dir = 'shots/tunes', ...only] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const s = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
    logLevel: 'error',
  }),
  { ALL: first, SR } = await s.ssrLoadModule('/tools/sound/tunes.ts'),
  { WORLDS } = await s.ssrLoadModule('/tools/sound/worlds.ts'),
  ALL = { ...first, ...WORLDS };
for (const [id, make] of Object.entries(ALL)) {
  if (only.length && !only.includes(id)) continue;
  const t0 = Date.now(),
    [L, R] = make(),
    o = new Int16Array(L.length * 2);
  let bad = 0;
  for (let i = 0; i < L.length; i++) {
    if (!Number.isFinite(L[i] + R[i])) bad++;
    o[2 * i] = L[i] * 32767;
    o[2 * i + 1] = R[i] * 32767;
  }
  const r = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      's16le',
      '-ar',
      String(SR),
      '-ac',
      '2',
      '-i',
      '-',
      '-af',
      'loudnorm=I=-16:TP=-1.5:LRA=11,volumedetect',
      '-ar',
      '44100',
      '-b:a',
      '160k',
      join(dir, `tune-${id}.mp3`),
    ],
    { input: Buffer.from(o.buffer), maxBuffer: 1e8 },
  );
  console.log(
    id,
    (L.length / SR).toFixed(1) + ' s of music,',
    bad,
    'bad samples,',
    /mean_volume: [-\d.]+ dB/.exec(String(r.stderr))?.[0],
    'made in',
    ((Date.now() - t0) / 1000).toFixed(1) + ' s',
  );
}
await s.close();
process.exit(0);
