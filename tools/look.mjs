// A place of the world as a picture, next to the painting it is built after.
//   node tools/look.mjs canyon shots/a.png                       the painting's own camera; also writes shots/a-vs.jpg: painting above, ours below
//   node tools/look.mjs canyon shots/a.png --crop 0.5,0.4,0.3,0.4   both, only that part of the picture (left, top, width, height, 0..1), drawn big
//   node tools/look.mjs cave shots/b.png --at 3,0 --keys "r0.6 ! r+j0.3 ! l1 !"     the playing camera: puts him there, plays keys (r l u d j s t c, joined by +, seconds), a picture at every ! (b-0.png, b-1.png ...)
//   --close 4     the camera on him, so many times nearer (with --at)     --sheet     all the pictures of --keys on one JPG, in reading order: how to see movement without a graphics card
//   --size 1280x720   --wait 2 (let it live for so long first)   --cost (triangles, draw calls)   --eval "js, sees g"   --size1 5 (how many pinches he has)
// At most two of these run at once on this machine: others wait their turn.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { browse, keys, options, ready, seat, serve, sizeOf } from './browser.mjs';
const [[area = 'canyon', out = 'shots/look.png'], opt] = options(),
  root = fileURLToPath(new URL('..', import.meta.url)),
  crop = opt.crop?.split(',').map(Number),
  [W, H] = sizeOf(opt.size ?? '1280x720'),
  hold = !opt.at && !opt.keys;
mkdirSync(dirname(resolve(out)), { recursive: true });
/** --yard: src/journey/life/yard.ts stands where the canyon is, and is told its light and view. */
const yard = opt.yard && {
  name: 'yard',
  enforce: 'pre',
  resolveId: (id, from) =>
    id === './canyon' && from?.endsWith('journey/places/index.ts') ? `${root}src/journey/life/yard.ts` : undefined,
  transformIndexHtml: (html) =>
    html.replace(
      '<body>',
      `<body><script>window.__yard = ${JSON.stringify({ light: opt.yard, view: opt.view?.split(',').map(Number) })}</script>`,
    ),
};
await seat('look', 2);
const s = await serve({ root, plugins: yard ? [yard] : [] }),
  b = await browse(),
  p = await b.newPage({ viewport: { width: W, height: H } });
let bad = 0;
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
  `${s.url}/?still&dpr=1&area=${area}${hold ? '&hold' : ''}${opt.at ? `&at=${opt.at}` : ''}${opt.size1 ? `&size=${opt.size1}` : ''}${opt.pose ? `&pose=${opt.pose}` : ''}`,
);
const err = await ready(p);
if (err) {
  console.log(err);
  process.exit(1);
}
const taken = [];
const snap = (name) =>
  p
    .evaluate(
      ([c, W, H, close]) => {
        const g = window.__g,
          k = g.stage.camera,
          h = g.w.hero;
        if (close) {
          k.clearViewOffset();
          k.updateMatrixWorld();
          const at = k.position
              .clone()
              .set(h.u, h.y + 0.75, 0)
              .project(k),
            part = 1 / close;
          c = [(at.x + 1) / 2 - part / 2, (1 - at.y) / 2 - part / 2, part];
        }
        if (c) k.setViewOffset(W, H, c[0] * W, c[1] * H, c[2] * W, c[2] * H);
        g.draw();
        g.draw();
        return document.getElementById('c').toDataURL('image/png');
      },
      [crop, W, H, Number(opt.close === true ? 4 : (opt.close ?? 0))],
    )
    .then((u) => {
      taken.push(u);
      writeFileSync(name, Buffer.from(u.split(',')[1], 'base64'));
      console.log(name);
    });
if (opt.wait) await p.evaluate((n) => window.__g.run(n), Number(opt.wait));
if (opt.eval) console.log(await p.evaluate((js) => new Function('g', js)(window.__g), opt.eval));
if (opt.keys) {
  let n = 0;
  for (const word of String(opt.keys).split(/\s+/))
    if (word === '!') await snap(out.replace(/\.png$/, `-${n++}.png`));
    else {
      const [shell, u, y] = await p.evaluate(([i, sec]) => {
        window.__g.run(sec, i);
        const h = window.__g.w.hero;
        return [h.shell, h.u, h.y];
      }, keys(word));
      console.log(word, shell, u.toFixed(2), y.toFixed(2));
    }
} else await snap(out);
if (opt.sheet && taken.length > 1) {
  const u = await p.evaluate(
    async ([all, W, H]) => {
      const across = Math.min(4, Math.ceil(Math.sqrt(all.length))),
        w = Math.min(W, 640),
        h = Math.round((w * H) / W),
        c = Object.assign(document.createElement('canvas'), {
          width: across * w,
          height: Math.ceil(all.length / across) * h,
        }),
        x = c.getContext('2d');
      for (let i = 0; i < all.length; i++) {
        const img = new Image();
        img.src = all[i];
        await img.decode();
        x.drawImage(img, (i % across) * w, Math.floor(i / across) * h, w, h);
      }
      return c.toDataURL('image/jpeg', 0.85);
    },
    [taken, W, H],
  );
  writeFileSync(out.replace(/\.png$/, '.jpg'), Buffer.from(u.split(',')[1], 'base64'));
  console.log(out.replace(/\.png$/, '.jpg'));
}
if (opt.cost) console.log(await p.evaluate(() => JSON.stringify(window.__g.stage.cost)));
const file = await p.evaluate(() => window.__g.places[0].painting.file);
await b.close();
await s.close();
const paint = ['L7', file]
  .map((f) => resolve(root, `art/thumbsquish/look-1/${f}.png`))
  .find((f, i) => existsSync(f) && (i || area === 'shore'));
if (hold && paint) {
  const c = crop ? `crop=iw*${crop[2]}:ih*${crop[2]}:iw*${crop[0]}:ih*${crop[1]},` : '';
  try {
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
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    console.log('no ffmpeg here, so no picture beside the painting');
  }
}
process.exit(bad ? 1 : 0);
