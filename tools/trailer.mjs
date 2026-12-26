// The trailer: films every shot that is not there yet (tools/film.mjs), then cuts them together on the beat of the canyon's tune.
//   node tools/trailer.mjs            into dist/trailer.mp4; the shots are kept in shots/trailer
//   --only 3,4 (film these again)     --cut (cut what is there, film nothing)     --size 1920x1080
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { options, sizeOf } from './browser.mjs';
/** One bar of the tune, in seconds (journey/sound.ts). */
const BAR = (60 / 92) * 4,
  TUNE = 'src/journey/music/air.mp3';
/** Place, where in the run of the player made of code, how many bars. */
const SHOTS = [
  ['canyon', 0.3, 2, '--opening'],
  ['rope', 5, 1],
  ['feet', 3.2, 1.5],
  ['chase', 3.6, 1.5],
  ['chase', 29.5, 2],
  ['roots', 6, 1],
  ['gnaw', 35, 1.5],
  ['tufts', 20, 1],
  ['gusts', 60, 1.5],
  ['nest', 30, 1.5],
  ['climb', 58.6, 1.5],
  ['shells', 20, 1],
  ['hush', 40, 1.5],
  ['dawn', 34, 4.5],
];
const [, opt] = options(),
  [W, H] = sizeOf(opt.size ?? '1280x720'),
  FPS = 24,
  dir = 'shots/trailer',
  only = opt.only && String(opt.only).split(',').map(Number),
  run = (cmd, args) => {
    const r = spawnSync(cmd, args, { stdio: 'inherit' });
    if (r.status) process.exit(r.status);
  };
mkdirSync(dir, { recursive: true });
mkdirSync('dist', { recursive: true });
const files = SHOTS.map(([place, from, bars, ...more], i) => {
  const file = `${dir}/${i}-${place}-${from}-${bars}-${H}.mp4`;
  if (only?.includes(i)) rmSync(file, { force: true });
  if (!existsSync(file) && !opt.cut)
    run('node', ['tools/film.mjs', place, file, '--from', String(from), '--till', String(from + bars * BAR + 0.1), '--size', `${W}x${H}`, '--fps', String(FPS), '--music', '0', ...more]); // prettier-ignore
  return [file, bars * BAR];
}).filter(([f]) => existsSync(f));
const all = files.reduce((n, [, t]) => n + t, 0),
  cut = files
    .map(
      ([, t], i) =>
        `[${i}:v]trim=0:${t},setpts=PTS-STARTPTS,fps=${FPS}[v${i}];[${i}:a]atrim=0:${t},apad=whole_dur=${t},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${t - 0.06}:d=0.06[a${i}]`,
    ) // prettier-ignore
    .join(';'),
  n = files.length;
run('ffmpeg', [
  '-loglevel', 'error', '-y', ...files.flatMap(([f]) => ['-i', f]), '-i', TUNE, '-filter_complex',
  `${cut};${files.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${n}:v=1:a=1[v][noise];[${n}:a]atrim=0:${all},afade=t=out:st=${all - 2.5}:d=2.5,volume=0.8[tune];[noise]volume=0.9[n];[n][tune]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[a];[v]fade=t=out:st=${all - 1.2}:d=1.2[o]`,
  '-map', '[o]', '-map', '[a]', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'dist/trailer.mp4',
]); // prettier-ignore
console.log(`dist/trailer.mp4, ${all.toFixed(1)} s, ${n} shots`);
