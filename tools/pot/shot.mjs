// Pictures of the game. Starts its own server and one browser, boots once, and lays all pictures out on one sheet.
//   node tools/pot/shot.mjs shots/a.png "u=0.1&y=9.4"                         one picture (query: u y shell size face wait view t)
//   node tools/pot/shot.mjs shots/run.png "u=0&y=0" "r0.4 ! r+j0.2 ! r+j0.2 !"  play, taking a picture at every !
//   steps: r l u (up) s (squash) j t (throw) c (call) w (wait), joined with +, then seconds.  @u,y[,size[,shell]] puts him somewhere.
//          strip 8*0.083  takes 8 pictures 0.083 s apart, keeping the last keys held.   js:<code> runs code in the page (no spaces)
//   options: --size 960x540  --cols 3  --dpr 1  --crop x,y,w,h
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { browse, complaints, keys, options, ready, seat, serve, sizeOf } from '../browser.mjs';
const [[out = 'shots/shot.png', query = '', script = '!'], opt] = options(),
  [W, H] = sizeOf(opt.size ?? '960x540');
mkdirSync(dirname(out), { recursive: true });
await seat('wheel', 3);
const s = await serve(),
  b = await browse(),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(opt.dpr ?? 1) }),
  log = [],
  pics = [];
complaints(p, (text) => log.push(text));
await p.goto(`${s.url}/pot.html?still&${query}`);
const err = await ready(p);
if (err) log.push(err);
const clip = opt.crop
    ? (([x, y, width, height]) => ({ x, y, width, height }))(opt.crop.split(',').map(Number))
    : undefined,
  snap = async (label) => pics.push([(await p.screenshot({ clip })).toString('base64'), label]);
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
      const step = a[0] === '~' ? [held, Number(a.slice(1))] : keys(a);
      if (!step) {
        log.push('what is ' + a);
        continue;
      }
      held = step[0];
      await p.evaluate(([i, d]) => window.__g.run(d, i), step);
      time += step[1];
    }
  }
if (pics.length === 1) {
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
