// Pictures of the game. Starts its own server and one browser, boots once, and lays all pictures out on one sheet.
//   node tools/shot.mjs shots/a.png "u=0.1&y=9.4"                         one picture (query: u y shell size face wait view t)
//   node tools/shot.mjs shots/run.png "u=0&y=0" "r0.4 ! r+j0.2 ! r+j0.2 !"  play, taking a picture at every !
//   steps: r l u (up) s (squash) j t (throw) c (call) w (wait), joined with +, then seconds.  @u,y[,size[,shell]] puts him somewhere.
//          strip 8*0.083  takes 8 pictures 0.083 s apart, keeping the last keys held.   js:<code> runs code in the page (no spaces)
//   options: --size 960x540  --cols 3  --dpr 1  --crop x,y,w,h
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const argv = process.argv.slice(2),
  opt = {};
for (let i = 0; i < argv.length;)
  if (argv[i].startsWith('--')) {
    opt[argv[i].slice(2)] = argv[i + 1];
    argv.splice(i, 2);
  } else i++;
const [out = 'shots/shot.png', query = '', script = '!'] = argv,
  [W, H] = (opt.size ?? '960x540').split('x').map(Number),
  dpr = Number(opt.dpr ?? 1);
mkdirSync(dirname(out), { recursive: true });
// three browsers at most on this machine, whoever starts them: wait for a free seat
{
  const { openSync, readFileSync, rmSync, writeSync } = await import('node:fs'),
    { tmpdir } = await import('node:os'),
    t0 = Date.now();
  let seat = '';
  const alive = (f) => {
    try {
      process.kill(Number(readFileSync(f, 'utf8')), 0);
      return true;
    } catch {
      return false;
    }
  };
  while (!seat) {
    for (let i = 0; i < 3 && !seat; i++) {
      const f = `${tmpdir()}/wheel-seat-${i}`;
      try {
        const h = openSync(f, 'wx');
        writeSync(h, String(process.pid));
        seat = f;
      } catch {
        if (!alive(f)) rmSync(f, { force: true });
      }
    }
    if (!seat) {
      if (Date.now() - t0 > 240000) throw new Error('no free seat in 4 minutes');
      await new Promise((r) => setTimeout(r, 700));
    }
  }
  process.on('exit', () => rmSync(seat, { force: true }));
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(1));
}
const s = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await s.listen();
const port = s.httpServer.address().port;
const b = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr }),
  log = [];
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !/ReadPixels|favicon|404/.test(m.text()))
    log.push(m.text().slice(0, 400));
});
p.on('pageerror', (e) => log.push(String(e.stack).slice(0, 600)));
await p.goto(`http://127.0.0.1:${port}/?still&${query}`);
await p
  .waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 100000 })
  .catch((e) => log.push(e.message));
const err = await p.evaluate(() => window.__g?.error),
  pics = [];
if (err) log.push(err);
const clip = opt.crop
    ? (([x, y, width, height]) => ({ x, y, width, height }))(opt.crop.split(',').map(Number))
    : undefined,
  snap = async (label) => pics.push([(await p.screenshot({ clip })).toString('base64'), label]);
const KEY = {
  r: { x: 1 },
  l: { x: -1 },
  u: { y: 1 },
  s: { squash: true },
  j: { jump: true },
  t: { throw: true },
  c: { call: true },
  w: {},
};
let held = {},
  time = 0;
if (!err)
  for (const a of script
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((x, i, all) =>
      x === 'strip'
        ? []
        : all[i - 1] === 'strip'
          ? Array.from({ length: Number(x.split('*')[0]) }, () => ['~' + x.split('*')[1], '!']).flat()
          : [x],
    )) {
    if (a === '!') await snap(time.toFixed(2));
    else if (a.startsWith('js:')) await p.evaluate((c) => (0, eval)(c), a.slice(3));
    else if (a[0] === '@') {
      const [u, y, size, shell] = a.slice(1).split(',');
      await p.evaluate((o) => window.__g.set(o), {
        u: +u,
        y: +y,
        ...(size ? { size: +size } : {}),
        ...(shell ? { shell } : {}),
      });
    } else {
      const m = a[0] === '~' ? [0, '', a.slice(1)] : a.match(/^([a-z+]+)([\d.]+)$/);
      if (!m) {
        log.push('what is ' + a);
        continue;
      }
      if (a[0] !== '~') held = Object.assign({}, ...m[1].split('+').map((k) => KEY[k]));
      await p.evaluate(([d, i]) => window.__g.run(d, i), [+m[2], held]);
      time += +m[2];
    }
  }
if (pics.length === 1) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(out, Buffer.from(pics[0][0], 'base64'));
} else if (pics.length) {
  const cols = Number(opt.cols ?? Math.min(4, Math.ceil(Math.sqrt(pics.length)))),
    w = Math.min(clip?.width ?? W, Math.floor(1800 / cols));
  await p.setViewportSize({ width: cols * (w + 4), height: 400 });
  await p.setContent(
    `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px;font:12px sans-serif;color:#fff">${pics.map(([d, l]) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${d}"><b style="position:absolute;left:4px;top:2px;text-shadow:0 0 3px #000">${l}</b></div>`).join('')}</body>`,
  );
  await p.screenshot({ path: out, fullPage: true });
}
console.log([...new Set(log)].slice(0, 8).join('\n') || 'no errors', '->', out);
await b.close();
await s.close();
process.exit(log.length ? 1 : 0);
