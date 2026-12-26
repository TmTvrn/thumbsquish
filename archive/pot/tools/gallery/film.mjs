// Films each piece of the game for the gallery page: a short silent loop and a still for every entry in tools/gallery/clips.mjs.
//   node tools/gallery/film.mjs <folder> [--only id,id] [--jobs 2] [--sheet shots/sheet.png]     clips that are already there are kept, unless named in --only
// A clip: { id, level?, at: [thing id | {shell,u,y}, dx, dy], size?, face?, cam: ['me'|thing id|{shell,u,y}, dx, dy, view], still?: true (camera does not go with him), js?, pre?, do, bot?: [from, to] }
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLIPS } from './clips.mjs';
import { browse, keys, options, ready, serve } from '../browser.mjs';
const [[dir = 'shots/gallery'], opt] = options(),
  S = 480,
  jobs = Number(opt.jobs ?? 2),
  FPS = 24;
mkdirSync(dir, { recursive: true });
const only = opt.only?.split(','),
  todo = CLIPS.filter((c) => (only ? only.includes(c.id) : !existsSync(join(dir, `${c.id}.mp4`))));
if (opt.worker === undefined) {
  await Promise.all(
    Array.from(
      { length: jobs },
      (_, n) =>
        new Promise((ok) =>
          spawn(
            process.execPath,
            [
              fileURLToPath(import.meta.url),
              dir,
              '--worker',
              String(n),
              '--jobs',
              String(jobs),
              '--only',
              todo.map((c) => c.id).join(','),
            ],
            { stdio: 'inherit' },
          ).on('exit', ok),
        ),
    ),
  );
  if (opt.sheet) {
    const have = todo.filter((c) => existsSync(join(dir, `${c.id}.mp4`))),
      b = await browse(),
      p = await b.newPage({ viewport: { width: 1500, height: 400 } }),
      fs = await import('node:fs'),
      pic = (f) => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`;
    for (const c of have)
      spawnSync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-i',
        join(dir, `${c.id}.mp4`),
        '-vf',
        'thumbnail=1,scale=180:-1,select=not(mod(n\\,8)),tile=8x1',
        '-frames:v',
        '1',
        join(dir, `_${c.id}.jpg`),
      ]);
    await p.setContent(
      `<body style="margin:0;background:#111;color:#fff;font:11px sans-serif">${have.map((c) => `<div>${c.id}</div><img style="width:1500px;display:block" src="${pic(join(dir, `_${c.id}.jpg`))}">`).join('')}`,
    );
    await p.screenshot({ path: opt.sheet, fullPage: true });
    await b.close();
    for (const c of have) rmSync(join(dir, `_${c.id}.jpg`), { force: true });
  }
  process.exit(0);
}
const s = await serve(),
  b = await browse();
const steps = (t = '') =>
  t
    .split(/\s+/)
    .filter(Boolean)
    .map((a) => {
      const [held, sec] = keys(a);
      return [held, Math.max(1, Math.round(sec * FPS))];
    });
let bot = null,
  gym = null; // the bot's game goes on from clip to clip, so those are filmed in order, by one worker
const W = +opt.worker,
  films = todo.filter((c) => c.bot).sort((a, q) => a.bot[0] - q.bot[0]),
  rest = todo.filter((c) => !c.bot),
  own = films.length && jobs > 1 ? 1 : 0;
const mine =
  own && W === 0 ? films : [...rest.filter((_, i) => i % (jobs - own) === W - own), ...(!own && W === 0 ? films : [])];
for (const c of mine) {
  const t0 = Date.now(),
    log = [];
  let p = c.bot ? bot : c.level ? gym : null;
  const half = !!c.bot || (!!c.level && !/^hero-(run|jump|spring|slam|throw|call|small|splat)/.test(c.id)); // what changes on twos is filmed on twos
  if (!p) {
    p = await b.newPage({ viewport: { width: S, height: S } });
    p.on('pageerror', (e) => console.log(c.id, 'ERR', String(e.stack).slice(0, 300)));
    await p.goto(
      `${s.url}/index.html?still&dpr=1&${c.bot ? 'bot&greet&wait=0' : `level=${c.level ?? 'pot'}&go&wait=0.5`}`,
    );
    await ready(p, 120000);
    if (c.bot) bot = p;
    if (c.level) gym = p;
  }
  await p.evaluate(async (c) => {
    const g = window.__g,
      w = g.w,
      G = await import('/src/core/geometry.ts'),
      spot = (x) =>
        x === 'me'
          ? w.hero
          : typeof x === 'string'
            ? (w.things.find((t) => t.def.id === x) ??
              (() => {
                throw new Error('no thing ' + x);
              })())
            : x,
      side = (q, dx) => q.u + (dx || 0) / Math.max(1, G.walkR(w.level.shells[q.shell], q.y));
    window.__cam = () => {};
    window.__each = null;
    window.__u = undefined;
    w.hero.act = null;
    w.shot = null;
    w.chunks.length = 0;
    g.taleOf = (await import('/src/pot/level/tale.ts')).taleOf;
    if (c.level === 'cast') w.things.find((t) => t.def.id === 'fin').y = c.id === 'finial' ? 5 : -60;
    if (c.at) {
      const q = spot(c.at[0]);
      g.set({
        shell: q.shell,
        u: side(q, c.at[1]),
        y: q.y + (c.at[2] ?? 0) + 0.05,
        size: c.size ?? 5,
        face: c.face ?? 1,
      });
    }
    if (c.js) await new Function('g', 'w', `return (async () => { ${c.js} })()`)(g, w);
    if (c.cam) {
      const y0 = spot(c.cam[0]).y;
      window.__cam = () => {
        const q = spot(c.cam[0]);
        w.shot = {
          shell: q.shell,
          u: c.still ? (window.__u ??= side(q, c.cam[1])) : side(q, c.cam[1]),
          y: (c.up ? q.y : y0) + c.cam[2],
          view: c.cam[3] / 1.35,
          rate: 9,
        };
      };
      window.__cam();
      g.draw(0, true);
    }
    if (c.bot) {
      let n = 0;
      while (w.t < c.bot[0] - 3.05) {
        g.sim(Math.min(1, c.bot[0] - 3 - w.t));
        if (n++ % 10 === 0) await new Promise((r) => setTimeout(r));
      }
      while (w.t < c.bot[0] - 1 / 48) g.run(1 / 24, null, true);
    }
    window.__each = c.each ? new Function('g', 'w', 'k', c.each) : null;
    window.__k = 0;
  }, c);
  const film = async (list, keep) => {
    for (const [i, n] of list)
      for (let k = 0; k < n; k += half ? 2 : 1) {
        const j = await p.evaluate(
          ([i, keep, half]) => {
            const g = window.__g;
            window.__cam();
            window.__each?.(g, g.w, (window.__k += half ? 2 : 1) / 24);
            if (half) g.run(1 / 24, i, true);
            g.run(1 / 24, i, !keep);
            return keep ? document.getElementById('c').toDataURL('image/jpeg', 0.93) : '';
          },
          [i, keep, half],
        );
        if (keep) log.push(Buffer.from(j.slice(j.indexOf(',') + 1), 'base64'));
      }
  };
  try {
    await film(steps(c.pre), false);
    await film(c.bot ? [[null, Math.round((c.bot[1] - c.bot[0]) * FPS)]] : steps(c.do), true);
  } catch (e) {
    console.log(c.id, 'FAILED', String(e).slice(0, 300));
    if (!c.bot && !c.level) await p.close();
    continue;
  }
  const tmp = join(dir, `_${c.id}`);
  mkdirSync(tmp, { recursive: true });
  log.forEach((f, k) => writeFileSync(join(tmp, `${String(k).padStart(4, '0')}.jpg`), f));
  const poster = Math.min(log.length - 1, Math.round((c.poster ?? 0.5) * log.length));
  const r = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-framerate',
      half ? '12' : '24',
      '-i',
      join(tmp, '%04d.jpg'),
      '-c:v',
      'libx264',
      '-crf',
      '24',
      '-preset',
      'slow',
      '-pix_fmt',
      'yuv420p',
      '-r',
      '24',
      '-movflags',
      '+faststart',
      join(dir, `${c.id}.mp4`),
    ],
    { stdio: 'inherit' },
  );
  writeFileSync(join(dir, `${c.id}.jpg`), log[poster]);
  rmSync(tmp, { recursive: true, force: true });
  if (!c.bot && !c.level) await p.close();
  console.log(
    `${c.id}: ${log.length} pictures, ${((Date.now() - t0) / 1000).toFixed(0)} s${r.status ? ' ffmpeg failed' : ''}`,
  );
}
await b.close();
await s.close();
process.exit(0);
