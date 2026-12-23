// Films the bot's game with its sound, cut together from the pieces you name (seconds of the bot's game). Needs `npm run build` first, and ffmpeg.
//   node tools/movie.mjs shots/trailer.mp4 "0-14 22-31.5 60-75" [--size 1280x720] [--jobs 2] [--dir /tmp/reel] [--query "u=1"] [--only sound|picture|join]
// Pictures in --dir are kept, each under the moment it shows: a run that was cut short goes on where it stopped, and after moving a cut only the new ones are made.
import http from 'node:http';
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const argv = process.argv.slice(2),
  opt = {};
for (let i = 0; i < argv.length;)
  if (argv[i].startsWith('--')) {
    opt[argv[i].slice(2)] = argv[i + 1];
    argv.splice(i, 2);
  } else i++;
const [out = 'shots/movie.mp4', cuts = '0-10'] = argv,
  [W, H] = (opt.size ?? '1280x720').split('x').map(Number),
  dir = opt.dir ?? 'shots/reel',
  jobs = Number(opt.jobs ?? 2),
  FPS = 24,
  here = fileURLToPath(import.meta.url);
mkdirSync(dir, { recursive: true });
mkdirSync(dirname(out), { recursive: true });
const pieces = cuts
    .trim()
    .split(/\s+/)
    .map((c) => c.split('-').map((x) => Math.round(Number(x) * FPS) / FPS)),
  frames = pieces.flatMap(([a, b]) => Array.from({ length: Math.round((b - a) * FPS) }, (_, i) => a + i / FPS)),
  file = (k) => join(dir, `t${String(Math.round(frames[k] * FPS)).padStart(5, '0')}.jpg`),
  wav = join(dir, 'sound.wav');

async function page(size) {
  const html = readFileSync(new URL('../dist/thumbsquish.html', import.meta.url)),
    s = http.createServer((_q, r) => {
      r.setHeader('content-type', 'text/html');
      r.end(html);
    });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({
      executablePath: '/opt/pw-browsers/chromium',
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    }),
    p = await b.newPage({ viewport: size });
  p.on('pageerror', (e) => console.log('ERR', String(e.stack).slice(0, 500)));
  await p.goto(`http://127.0.0.1:${s.address().port}/?still&bot&wait=0&dpr=1&${opt.query ?? ''}`);
  await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 120000 });
  const err = await p.evaluate(() => window.__g.error);
  if (err) throw new Error(err);
  await p.evaluate(() => {
    // goes to a moment: fast at first, the last three seconds properly, so that everybody is where he should be
    const g = window.__g;
    g.goTo = async (t) => {
      let n = 0;
      while (g.w.t < t - 3.05) {
        g.sim(Math.min(1, t - 3 - g.w.t));
        if (n++ % 10 === 0) await new Promise((r) => setTimeout(r));
      }
      while (g.w.t < t - 1 / 48) g.run(1 / 24, null, true);
    };
  });
  return {
    p,
    end: async () => {
      await b.close();
      s.close();
    },
  };
}
if (opt.worker !== undefined) {
  // ---- one of several: a run of pictures
  const n = Number(opt.worker),
    from = Math.floor((frames.length * n) / jobs),
    to = Math.floor((frames.length * (n + 1)) / jobs),
    todo = Array.from({ length: to - from }, (_, i) => from + i).filter((k) => !existsSync(file(k)));
  if (!todo.length) process.exit(0);
  const { p, end } = await page({ width: W, height: H }),
    t0 = Date.now();
  let was = -9,
    made = 0;
  for (const k of todo) {
    const t = frames[k];
    if (Math.abs(t - was - 1 / FPS) > 0.001) await p.evaluate((x) => window.__g.goTo(x), t);
    was = t;
    const j = await p.evaluate(() => {
      window.__g.run(1 / 24, null, false);
      return document.getElementById('c').toDataURL('image/jpeg', 0.94);
    });
    writeFileSync(file(k), Buffer.from(j.slice(j.indexOf(',') + 1), 'base64'));
    if (++made % 48 === 0)
      console.log(`reel ${n}: ${made}/${todo.length}, ${((Date.now() - t0) / made / 1000).toFixed(2)} s each`);
  }
  await end();
  process.exit(0);
}
if (!opt.only || opt.only === 'sound') {
  // ---- the sound: the same game once more, unseen, playing onto a tape
  const { p, end } = await page({ width: 160, height: 90 }),
    r = await p.evaluate(
      async ({ pieces, FPS }) => {
        const g = window.__g,
          SR = 44100,
          sec = pieces.reduce((s, [a, b]) => s + Math.round((b - a) * FPS) / FPS, 0) + 1.5,
          ctx = new OfflineAudioContext(2, Math.ceil(sec * SR), SR),
          A = g.audio,
          hear = A.update;
        A.record(ctx);
        const list = pieces.flatMap(([a, b]) =>
          Array.from({ length: Math.round((b - a) * FPS) }, (_, i) => a + i / FPS),
        );
        let k = 0,
          was = -9;
        const next = async () => {
          const t = list[k];
          if (t !== undefined) {
            if (Math.abs(t - was - 1 / FPS) > 0.001) {
              A.update = () => {};
              await g.goTo(t);
              A.update = hear;
            }
            was = t;
            g.run(1 / 24, null, true);
            k++;
            if (k / FPS < sec - 0.05) ctx.suspend(k / FPS).then(next);
          }
          void ctx.resume();
        };
        ctx.suspend(0).then(next);
        const buf = await ctx.startRendering(),
          L = buf.getChannelData(0),
          R = buf.getChannelData(1),
          pcm = new Int16Array(L.length * 2);
        let e = 0,
          pk = 0;
        for (let i = 0; i < L.length; i++) {
          pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767;
          pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
          e += L[i] ** 2;
          pk = Math.max(pk, Math.abs(L[i]));
        }
        const u8 = new Uint8Array(pcm.buffer);
        let s = '';
        for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
        return { s: btoa(s), db: (10 * Math.log10(e / L.length + 1e-12)).toFixed(1), pk: pk.toFixed(2), sec };
      },
      { pieces, FPS },
    );
  const pcm = Buffer.from(r.s, 'base64'),
    h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24);
  h.writeUInt32LE(44100 * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  writeFileSync(wav, Buffer.concat([h, pcm]));
  console.log(`sound: ${r.sec.toFixed(1)} s, ${r.db} dB rms, peak ${r.pk}`);
  await end();
}
if (!opt.only || opt.only === 'picture')
  await Promise.all(
    Array.from(
      { length: jobs },
      (_, n) =>
        new Promise((done) =>
          spawn(
            process.execPath,
            [
              here,
              out,
              cuts,
              '--worker',
              String(n),
              '--jobs',
              String(jobs),
              '--size',
              `${W}x${H}`,
              '--dir',
              dir,
              ...(opt.query ? ['--query', opt.query] : []),
            ],
            { stdio: 'inherit' },
          ).on('exit', done),
        ),
    ),
  );
const miss = frames.findIndex((_, k) => !existsSync(file(k)));
if (miss >= 0) {
  console.log(`${frames.length} pictures wanted, the first missing is ${miss}: run it again to go on`);
  process.exit(opt.only === 'sound' ? 0 : 1);
}
if (opt.only !== 'sound') {
  const cut = join(dir, `cut-${process.pid}`),
    half = join(dir, `half-${process.pid}.mp4`);
  mkdirSync(cut);
  frames.forEach((_, k) => symlinkSync(resolve(file(k)), join(cut, `f${String(k).padStart(5, '0')}.jpg`)));
  const sec = frames.length / FPS,
    r = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-framerate',
        String(FPS),
        '-i',
        join(cut, 'f%05d.jpg'),
        ...(existsSync(wav) ? ['-i', wav] : []),
        '-vf',
        `fade=in:0:14,fade=out:${frames.length - 18}:18`,
        ...(existsSync(wav)
          ? [
              '-af',
              `afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, sec - 1.2).toFixed(2)}:d=1.2`,
              '-c:a',
              'aac',
              '-b:a',
              '192k',
              '-shortest',
            ]
          : []),
        '-c:v',
        'libx264',
        '-crf',
        '18',
        '-preset',
        'slow',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        half,
      ],
      { stdio: 'inherit' },
    );
  rmSync(cut, { recursive: true, force: true });
  if (r.status !== 0) {
    rmSync(half, { force: true });
    console.log('ffmpeg failed');
    process.exit(1);
  }
  copyFileSync(half, out);
  rmSync(half);
  console.log(`${out}: ${sec.toFixed(1)} s`);
} // only a finished film takes the old one's place
process.exit(0);
