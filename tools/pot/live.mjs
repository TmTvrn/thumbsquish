// The page as a player gets it: lamp, hints, pause, title. Real time, real keys.
//   node tools/pot/live.mjs shots/live.png "level=gym" "2 ! key:Enter 1 ! down:ArrowRight 1 up:ArrowRight ! key:Escape .3 ! key:Escape cue:end 6 !"  [--size 960x540] [--touch 1] [--cols 3]
//   numbers wait (seconds); ! takes a picture; key: down: up: tap:x,y  js:<code>  cue:<id>  ear:<seconds> says how loud it is
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { browse, complaints, listenIn, options, ready, serve, sizeOf } from '../browser.mjs';
const [[out = 'shots/live.png', query = '', script = '2 !'], opt] = options(),
  [W, H] = sizeOf(opt.size ?? '960x540');
mkdirSync(dirname(out), { recursive: true });
const s = await serve(),
  b = await browse({ sound: true }),
  c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: !!opt.touch, isMobile: !!opt.touch }),
  p = await c.newPage(),
  log = [],
  pics = [],
  wait = (sec) => new Promise((r) => setTimeout(r, sec * 1000));
complaints(p, (text) => log.push(text));
await listenIn(p);
const t0 = Date.now();
await p.goto(`${s.url}/pot.html?dpr=1&${query}`);
const err = await ready(p);
if (err) log.push(err);
console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
for (const a of script.split(/\s+/).filter(Boolean)) {
  if (a === '!') pics.push([(await p.screenshot()).toString('base64'), ((Date.now() - t0) / 1000).toFixed(1)]);
  else if (/^[\d.]+$/.test(a)) await wait(+a);
  else {
    const [k, v] = [a.slice(0, a.indexOf(':')), a.slice(a.indexOf(':') + 1)];
    if (k === 'key') await p.keyboard.press(v);
    else if (k === 'down') await p.keyboard.down(v);
    else if (k === 'up') await p.keyboard.up(v);
    else if (k === 'tap') {
      const [x, y] = v.split(',').map(Number);
      if (opt.touch) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
    } else if (k === 'cue')
      await p.evaluate((id) => {
        const { w } = window.__g;
        w.events.push({ type: 'cue', id, shell: w.hero.shell, u: w.hero.u, y: w.hero.y });
      }, v);
    else if (k === 'ear')
      console.log(
        'ear',
        a,
        JSON.stringify(
          await p.evaluate(async (sec) => {
            const e = window.__ear;
            if (!e) return 'no sound yet';
            const b = new Float32Array(e.fftSize);
            let s = 0,
              n = 0,
              peak = 0;
            for (const t = performance.now(); performance.now() - t < sec * 1000;) {
              e.getFloatTimeDomainData(b);
              for (const v of b) {
                s += v * v;
                peak = Math.max(peak, Math.abs(v));
              }
              n += b.length;
              await new Promise((r) => setTimeout(r, 90));
            }
            return {
              state: e.context.state,
              rms: +(10 * Math.log10(s / n + 1e-12)).toFixed(1),
              peak: +peak.toFixed(2),
              clock: +e.context.currentTime.toFixed(1),
            };
          }, +v),
        ),
      );
    else if (k === 'js') console.log(JSON.stringify(await p.evaluate((x) => (0, eval)(x), v)));
  }
}
if (pics.length) {
  const cols = Number(opt.cols ?? Math.min(3, pics.length)),
    w = Math.min(W, Math.floor(1800 / cols)),
    q = await b.newPage({ viewport: { width: cols * (w + 4), height: 400 } });
  await q.setContent(
    `<body style="margin:0;background:#111;display:flex;flex-wrap:wrap;gap:4px;color:#fff;font:12px sans-serif">${pics.map(([d, l]) => `<div style="position:relative"><img width=${w} src="data:image/png;base64,${d}"><b style="position:absolute;left:4px;top:2px">${l}</b></div>`).join('')}`,
  );
  await q.screenshot({ path: out, fullPage: true });
}
console.log([...new Set(log)].slice(0, 8).join('\n') || 'no errors', '->', out);
await b.close();
await s.close();
process.exit(log.length ? 1 : 0);
