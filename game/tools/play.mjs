// The journey as a player gets it, in real time (or from the built page): keys, a picture, errors, and how loud it is.
//   node tools/play.mjs shots/play.png "area=canyon" "1 down:ArrowRight 6 up:ArrowRight !" [--page dist-world/journey.html] [--size 640x360]
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { browse, complaints, listenIn, options, ready, serve, sizeOf } from './shared.mjs';
const [[out = 'shots/play.png', query = '', script = '1 !'], opt] = options(),
  [W, H] = sizeOf(opt.size ?? '640x360');
mkdirSync(dirname(resolve(out)), { recursive: true });
const s = opt.page ? null : await serve(),
  b = await browse({ sound: true }),
  p = await b.newPage({ viewport: { width: W, height: H } });
let bad = 0;
complaints(p, (text) => {
  bad++;
  console.log('ERROR', text);
});
await listenIn(p);
await p.goto(`${s ? `${s.url}/world.html` : `file://${resolve(opt.page)}`}?${query}`);
const err = await ready(p, 90000);
if (err) {
  console.log(err);
  process.exit(1);
}
const say = () =>
  p.evaluate(() => {
    const g = window.__g,
      h = g.w.hero,
      e = window.__ear;
    let l = 'silent';
    if (e) {
      const a = new Float32Array(e.fftSize);
      e.getFloatTimeDomainData(a);
      l = (20 * Math.log10(Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length) + 1e-9)).toFixed(0) + ' dB';
    }
    return `${h.shell} he ${h.u.toFixed(1)},${h.y.toFixed(1)} ${h.mode}  pinches ${h.size}/${h.max}  lumps ${g.w.lumps.length}  t ${g.w.t.toFixed(1)}  ${l}`;
  });
let n = 0;
for (const q of script.split(/\s+/)) {
  if (q === '!') {
    const f = out.replace('.png', `-${n++}.png`);
    await p.screenshot({ path: f });
    console.log(f, await say());
  } else if (q.startsWith('down:')) await p.keyboard.down(q.slice(5));
  else if (q.startsWith('up:')) await p.keyboard.up(q.slice(3));
  else if (q.startsWith('key:')) await p.keyboard.press(q.slice(4));
  else await p.waitForTimeout(Number(q) * 1000);
}
await b.close();
await s?.close();
process.exit(bad ? 1 : 0);
