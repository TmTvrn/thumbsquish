// The journey as a player gets it, in real time (or from the built page): keys, a picture, errors, and how loud it is.
//   node tools/play.mjs shots/play.png "area=canyon" "1 down:ArrowRight 6 up:ArrowRight !" [--page dist-world/journey.html] [--size 640x360]
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const argv = process.argv.slice(2),
  opt = {},
  pos = [];
for (let i = 0; i < argv.length; i++)
  if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
  else pos.push(argv[i]);
const [out = 'shots/play.png', query = '', script = '1 !'] = pos,
  [W, H] = (opt.size ?? '640x360').split('x').map(Number);
let s = null,
  url;
if (opt.page) url = 'file://' + resolve(opt.page) + '?' + query;
else {
  s = await createServer({ server: { port: 0, hmr: false, ws: false, watch: null }, logLevel: 'error' });
  await s.listen();
  url = `http://127.0.0.1:${s.httpServer.address().port}/world.html?${query}`;
}
const b = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  }),
  p = await b.newPage({ viewport: { width: W, height: H } });
let bad = 0;
await p.addInitScript(() => {
  const C = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...r) {
    if (to === this.context.destination && !this.context.__ear) {
      const e = (this.context.__ear = this.context.createAnalyser());
      e.fftSize = 8192;
      window.__ear = e;
      C.call(this, e);
    }
    return C.call(this, to, ...r);
  };
});
p.on('pageerror', (e) => {
  bad++;
  console.log('ERROR', String(e.stack).slice(0, 500));
});
p.on('console', (m) => {
  if (m.type() === 'error' && !/WebSocket|vite|404/i.test(m.text())) {
    bad++;
    console.log('ERROR', m.text().slice(0, 300));
  }
});
await p.goto(url);
await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 90000 });
const err = await p.evaluate(() => window.__g.error);
if (err) {
  console.log(err);
  process.exit(1);
}
const say = () =>
  p.evaluate(() => {
    const g = window.__g,
      h = g.w.hero,
      m = g.w.mass,
      e = window.__ear;
    let l = 'silent';
    if (e) {
      const a = new Float32Array(e.fftSize);
      e.getFloatTimeDomainData(a);
      l = (20 * Math.log10(Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length) + 1e-9)).toFixed(0) + ' dB';
    }
    return `${h.shell} he ${h.u.toFixed(1)},${h.y.toFixed(1)} ${h.mode}  mass ${m?.shell} ${m?.x.toFixed(1)}  home ${m?.home}  t ${g.w.t.toFixed(1)}  ${l}`;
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
