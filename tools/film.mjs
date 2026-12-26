// A film of a place, as it is played: picture and sound. The player made of code (tests/players/<place>.ts) plays it once unseen, its buttons are noted, and played again frame by frame.
//   node tools/film.mjs gusts shots/gusts.mp4 --from 60 --till 72        seconds of that run
//   --opening (canyon only: the foot that comes down on him, and his name)
//   --size 1280x720   --fps 30   --music 0 (only the noises)   --mute (no sound)   --stills 65,70.5 (pictures instead: shots/gusts-65.png ...)
// It takes about a second for each frame on a machine without a graphics card. Needs ffmpeg.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browse, options, ready, seat, serve, sizeOf } from './browser.mjs';
const [[area = 'canyon', out = 'shots/film.mp4'], opt] = options(),
  root = fileURLToPath(new URL('..', import.meta.url)),
  [W, H] = sizeOf(opt.size ?? (opt.stills ? '1920x1080' : '1280x720')),
  fps = Number(opt.fps ?? 30),
  stills = opt.stills && String(opt.stills).split(',').map(Number),
  from = stills ? 0 : Number(opt.from ?? 0),
  till = stills ? Math.max(...stills) + 0.1 : Number(opt.till ?? 20),
  base = out.replace(/\.\w+$/, '');
mkdirSync(dirname(resolve(out)), { recursive: true });
const s = await serve({ root }),
  b = await browse(),
  p = await b.newPage({ viewport: { width: W, height: H } }),
  page = `${s.url}/?still&dpr=1&area=${area}${opt.size1 ? `&size=${opt.size1}` : ''}`;
p.on('pageerror', (e) => console.log('ERROR', String(e.stack).slice(0, 700)));
const stop = async (code, why) => {
  if (why) console.log(why);
  await b.close();
  await s.close();
  process.exit(code);
};
/** Which buttons are held at each step of the rules. */
await p.goto(page);
let err = await ready(p);
if (err) await stop(1, err);
const held = await p.evaluate(
  async ([area, till, opening]) => {
    const { noInput } = await import('/src/core/input.ts');
    if (opening) return Array.from({ length: till * 120 }, noInput);
    const { w } = window.__g,
      { solve } = await import(`/tests/players/${area}.ts`),
      { mindOf } = await import('/src/rules/mind.ts'),
      script = w.level.script,
      all = [],
      END = {};
    let first = true;
    w.level.script = (q, dt) => {
      script?.(q, dt);
      // (what was held is only written down after the script: so this is the step before)
      if (!first) all.push({ ...mindOf(w).prev });
      first = false;
      if (all.length > till * 120 + 8) throw END;
    };
    try {
      solve(w);
    } catch (e) {
      if (e !== END) throw e;
    }
    // (done: he stands there, and whatever goes on goes on)
    while (all.length < till * 120) all.push(noInput());
    return all;
  },
  [area, till, !!opt.opening],
);
const end = Math.min(till, held.length / 120);
console.log(`${area}: ${from} to ${end.toFixed(1)} s`);
if (end <= from) await stop(1, 'the run is shorter than that');

const wav = `${base}.wav`,
  hasSound = !opt.mute && !stills;
if (hasSound) {
  // the same run once more without a picture, on a clock that only goes on when it is told to
  const q = await b.newPage();
  q.on('pageerror', (e) => console.log('ERROR', String(e.stack).slice(0, 700)));
  await q.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await q.goto(`${s.url}/blank`);
  const data = await q.evaluate(
    async ([area, held, end, music, size, opening]) => {
      const SR = 44100,
        ctx = new OfflineAudioContext(2, Math.ceil(end * SR), SR),
        goOn = ctx.resume.bind(ctx);
      ctx.resume = async () => {};
      window.AudioContext = function () {
        return ctx;
      };
      const { createSound } = await import('/src/journey/sound.ts'),
        { settings } = await import('/src/core/settings.ts'),
        { createWorld, step } = await import('/src/rules/index.ts'),
        { noInput } = await import('/src/core/input.ts'),
        { LOAD } = await import('/src/journey/places/index.ts'),
        { journey } = await import('/src/journey/level/index.ts');
      Object.assign(settings, { volume: 1, muted: false, music, noises: 1 });
      const w = createWorld(journey([await LOAD[area]()], false)),
        sound = createSound();
      if (size) w.hero.size = size;
      // (the page lets him stand for a moment before the run begins: still.ts)
      for (let i = 0; i < 48; i++) step(w, noInput());
      w.events = [];
      if (opening) (await import('/src/journey/level/opening.ts')).beginOpening(w);
      sound.unlock();
      const idle = { events: [], dt: 0, t: 0, beat: 0 };
      for (let i = 0; i < 4000; i++) sound.update(w, idle); // every noise is made before the first is wanted
      await new Promise((r) => setTimeout(r, 1500)); // and the tune is there
      const N = 60;
      let k = 0;
      for (let n = 1; n / N < end; n++)
        ctx.suspend(n / N).then(() => {
          const events = [];
          for (; k < (n * 120) / N; k++) {
            step(w, held[k]);
            events.push(...w.events);
            w.events = [];
          }
          sound.update(w, { events, dt: 1 / N, t: n / N, beat: Math.floor((n / N) * 12) });
          goOn();
        });
      const done = await ctx.startRendering(),
        L = done.getChannelData(0),
        R = done.getChannelData(1),
        pcm = new Int16Array(L.length * 2);
      for (let i = 0; i < L.length; i++) {
        pcm[2 * i] = 32767 * Math.max(-1, Math.min(1, L[i]));
        pcm[2 * i + 1] = 32767 * Math.max(-1, Math.min(1, R[i]));
      }
      const bytes = new Uint8Array(pcm.buffer);
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    },
    [area, held, end, Number(opt.music ?? 1), Number(opt.size1 ?? 0), !!opt.opening],
  );
  writeFileSync(`${wav}.raw`, Buffer.from(data, 'base64'));
  spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-ss', String(from), '-i', `${wav}.raw`, wav], { stdio: 'inherit' }); // prettier-ignore
  rmSync(`${wav}.raw`);
  await q.close();
}

await seat('look', 2);
await p.goto(page);
err = await ready(p);
if (err) await stop(1, err);
await p.evaluate(
  async ([held, opening]) => {
    const g = window.__g,
      c = document.getElementById('c');
    let title = null;
    if (opening) {
      title = (await import('/src/journey/title.ts')).createTitle(g.stage);
      (await import('/src/journey/level/opening.ts')).beginOpening(g.w);
    }
    let k = 0;
    /** To this second of the run; and its picture. */
    window.__to = (t, dt, type) => {
      for (; k < Math.round(t * 120) && k < held.length; k++) g.game.advance(1 / 120, () => held[k]);
      g.game.show(dt);
      title?.update(g.w, { beat: Math.floor(t * 12), t, dt });
      if (!type) return;
      g.stage?.fresh?.();
      g.draw();
      return c.toDataURL(type, 0.95).split(',')[1];
    };
  },
  [held, !!opt.opening],
);
const at = (t, type) => p.evaluate(([t, dt, type]) => window.__to(t, dt, type), [t, 1 / fps, type]);
if (stills) {
  let n = 0;
  for (const t of [...stills].sort((a, b) => a - b)) {
    for (; n / fps < t - 1 / fps; n++) await at(n / fps);
    await at(t, 'image/png');
    writeFileSync(`${base}-${t}.png`, Buffer.from(await at(t, 'image/png'), 'base64'));
    console.log(`${base}-${t}.png`);
  }
} else {
  const sound = hasSound ? ['-i', wav, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [],
    f = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', ...sound, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] }); // prettier-ignore
  const over = new Promise((r) => f.on('close', r));
  for (let n = 0; n / fps < end; n++) {
    const isSeen = n / fps >= from,
      jpg = await at(n / fps, isSeen && 'image/jpeg');
    if (jpg && !f.stdin.write(Buffer.from(jpg, 'base64'))) await new Promise((r) => f.stdin.once('drain', r));
  }
  f.stdin.end();
  await over;
  if (hasSound) rmSync(wav);
  console.log(out);
}
await stop(0);
