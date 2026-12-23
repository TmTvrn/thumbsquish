// A place of the world as a picture, next to the painting it is built after.
//   node tools/look.mjs canyon shots/a.png                       the painting's own camera; also writes shots/a-vs.jpg: painting above, ours below
//   node tools/look.mjs canyon shots/a.png --crop 0.5,0.4,0.3,0.4   both, only that part of the picture (left, top, width, height, 0..1), drawn big
//   node tools/look.mjs cave shots/b.png --at 3,0 --keys "r0.6 ! r+j0.3 ! l1 !"     the playing camera: puts him there, plays keys (r l u d j s t c, joined by +, seconds), a picture at every ! (b-0.png, b-1.png ...)
//   --size 1280x720   --wait 2 (let it live for so long first)   --cost (triangles, draw calls)   --eval "js, sees g"   --size1 5 (how many pinches he has)
// At most two of these run at once on this machine: others wait their turn.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const argv = process.argv.slice(2),
  opt = {},
  pos = [];
for (let i = 0; i < argv.length; i++)
  if (argv[i].startsWith('--'))
    opt[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i];
  else pos.push(argv[i]);
const [area = 'canyon', out = 'shots/look.png'] = pos,
  root = fileURLToPath(new URL('..', import.meta.url)),
  crop = opt.crop?.split(',').map(Number),
  [W, H] = (opt.size ?? '1280x720').split('x').map(Number),
  hold = !opt.at && !opt.keys;
mkdirSync(dirname(resolve(out)), { recursive: true });
let slot = '';
const free = () => {
  if (slot) rmSync(slot, { recursive: true, force: true });
  slot = '';
};
process.on('exit', free);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
while (!slot) {
  for (const n of [0, 1]) {
    const d = `/tmp/look-slot-${n}`;
    try {
      mkdirSync(d);
      slot = d;
      break;
    } catch {
      try {
        if (Date.now() - statSync(d).mtimeMs > 150000) rmSync(d, { recursive: true, force: true });
      } catch {}
    }
  }
  if (!slot) await new Promise((r) => setTimeout(r, 400));
}
const s = await createServer({ root, server: { port: 0, hmr: false, ws: false, watch: null }, logLevel: 'error' });
await s.listen();
const b = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let bad = 0;
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', (e) => {
  bad++;
  console.log('ERROR', String(e.stack).slice(0, 700));
});
p.on('console', (m) => {
  if (/WebSocket|vite|WebGL-0x|404/i.test(m.text())) return;
  if (
    m.type() === 'error' ||
    /built in/.test(m.text()) ||
    (m.type() === 'warning' && /THREE|TSL|shader/i.test(m.text()))
  )
    console.log(m.type() === 'log' ? '' : m.type().toUpperCase(), m.text().slice(0, 600));
});
await p.goto(
  `http://127.0.0.1:${s.httpServer.address().port}/world.html?still&dpr=1&area=${area}${hold ? '&hold' : ''}${opt.at ? `&at=${opt.at}` : ''}${opt.size1 ? `&size=${opt.size1}` : ''}${opt.pose ? `&pose=${opt.pose}` : ''}`,
);
await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 100000 });
const err = await p.evaluate(() => window.__g.error);
if (err) {
  console.log(err);
  process.exit(1);
}
const snap = (name) =>
  p
    .evaluate(
      ([c, W, H]) => {
        const g = window.__g,
          k = g.stage.camera;
        if (c) k.setViewOffset(W, H, c[0] * W, c[1] * H, c[2] * W, c[2] * H);
        g.draw();
        g.draw();
        return document.getElementById('c').toDataURL('image/png');
      },
      [crop, W, H],
    )
    .then((u) => {
      writeFileSync(name, Buffer.from(u.split(',')[1], 'base64'));
      console.log(name);
    });
if (opt.wait) await p.evaluate((n) => window.__g.run(n), Number(opt.wait));
if (opt.eval) console.log(await p.evaluate((js) => new Function('g', js)(window.__g), opt.eval));
if (opt.keys) {
  let n = 0;
  const K = {
    r: { x: 1 },
    l: { x: -1 },
    u: { y: 1 },
    d: { squash: true, y: -1 },
    j: { jump: true },
    s: { squash: true },
    t: { throw: true },
    c: { call: true },
  };
  for (const q of String(opt.keys).split(/\s+/))
    if (q === '!') await snap(out.replace(/\.png$/, `-${n++}.png`));
    else {
      const m = q.match(/^([a-z+]*)([\d.]+)$/);
      await p
        .evaluate(
          ([i, t]) => {
            window.__g.run(t, i);
            const h = window.__g.w.hero;
            return [h.shell, h.u, h.y];
          },
          [
            Object.assign(
              {},
              ...(m[1] || '')
                .split('+')
                .filter(Boolean)
                .map((c) => K[c]),
            ),
            Number(m[2]),
          ],
        )
        .then((h) => console.log(q, h[0], h[1].toFixed(2), h[2].toFixed(2)));
    }
} else await snap(out);
if (opt.cost) console.log(await p.evaluate(() => JSON.stringify(window.__g.stage.cost)));
const file = await p.evaluate(() => window.__g.areas[0].painting.file);
await b.close();
await s.close();
free();
const paint = ['L7', file]
  .map((f) => resolve(root, `../art/thumbsquish/look-1/${f}.png`))
  .find((f, i) => existsSync(f) && (i || area === 'shore'));
if (hold && paint) {
  const c = crop ? `crop=iw*${crop[2]}:ih*${crop[2]}:iw*${crop[0]}:ih*${crop[1]},` : '';
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    paint,
    '-i',
    out,
    '-filter_complex',
    `[0]${c}scale=${W}:${H}[a];[1]scale=${W}:${H}[b];[a][b]vstack`,
    '-q:v',
    '3',
    out.replace(/\.png$/, '-vs.jpg'),
  ]);
  console.log(out.replace(/\.png$/, '-vs.jpg'));
}
process.exit(bad ? 1 : 0);
