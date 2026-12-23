// The bot plays the whole game; a picture every few seconds, with what happened in between written under it.
//   node tools/film.mjs shots/film --from 0 --to 90 --every 3 [--size 480x270] [--cols 6] [--query "u=1"] [--touch 390x844]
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
const out = argv[0] ?? 'shots/film',
  [W, H] = (opt.size ?? '480x270').split('x').map(Number),
  from = Number(opt.from ?? 0),
  to = Number(opt.to ?? 60),
  every = Number(opt.every ?? 3),
  cols = Number(opt.cols ?? 6);
mkdirSync(dirname(out), { recursive: true });
const s = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await s.listen();
const port = s.httpServer.address().port;
const b = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  }),
  p = await b.newPage({ viewport: { width: W, height: H } }),
  log = [],
  pics = [];
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !/ReadPixels|favicon|404|GL Driver/.test(m.text()))
    log.push(m.text().slice(0, 300));
});
p.on('pageerror', (e) => log.push(String(e.stack).slice(0, 500)));
await p.goto(`http://127.0.0.1:${port}/?still&bot&wait=0&dpr=1&${opt.query ?? ''}`);
await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 100000 });
const err = await p.evaluate(() => window.__g.error);
if (err) {
  console.log(err);
  process.exit(1);
}
if (from)
  await p.evaluate((x) => {
    for (let t = 0; t < x; t += 5) window.__g.sim(Math.min(5, x - t));
    window.__g.run(0.5, null);
    window.__g.draw(0, true);
  }, from - 0.5);
await p.evaluate(() => {
  window.__log = [];
});
for (let t = from; t < to; t += every) {
  const r = await p.evaluate((d) => {
    const g = window.__g,
      w = g.w,
      n = Math.round(d * 24),
      KEEP = ['cue', 'say', 'friend', 'print', 'hurt', 'lost', 'zone', 'doorOut'];
    for (let k = 0; k < n; k++) g.run(1 / 24, null, k < n - 1);
    const h = w.hero,
      said = window.__log
        .splice(0)
        .filter((e) => KEEP.includes(e.type))
        .map((e) =>
          e.type === 'cue' ? `*${e.id}` : e.type === 'say' ? `${e.who}:${e.mood}` : `${e.type} ${e.id ?? ''}`,
        );
    return { t: w.t, u: h.u, y: h.y, sh: h.shell, m: h.mode, a: h.act, s: h.size, said, end: w.flags.end };
  }, every);
  pics.push([
    (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64'),
    `${(t + every).toFixed(1)}s ${r.sh} u${r.u.toFixed(1)} y${r.y.toFixed(1)} ${r.m}${r.a ? '/' + r.a : ''} s${r.s}`,
    r.said.join(' '),
  ]);
  if (r.end && (pics.ended = (pics.ended ?? 0) + 1) > 2) break;
}
const per = cols * 6,
  sheets = [];
for (let i = 0; i < pics.length; i += per) {
  const w = Math.floor(1800 / cols),
    q = await b.newPage({ viewport: { width: 1800 + cols * 4, height: 400 } });
  await q.setContent(
    `<body style="margin:0;background:#111;display:flex;flex-wrap:wrap;gap:4px;color:#ddd;font:11px sans-serif">${pics
      .slice(i, i + per)
      .map(
        ([d, l, e]) =>
          `<div style="width:${w - 1}px"><img width=${w - 1} style="display:block" src="data:image/jpeg;base64,${d}"><b>${l}</b><div style="color:#fc8;min-height:26px;overflow-wrap:anywhere">${e}</div></div>`,
      )
      .join('')}`,
  );
  const f = `${out}-${String(from).padStart(3, '0')}-${i / per}.png`;
  await q.screenshot({ path: f, fullPage: true });
  sheets.push(f);
  await q.close();
}
console.log([...new Set(log)].slice(0, 8).join('\n') || 'no errors', '->', sheets.join(' '));
await b.close();
await s.close();
process.exit(0);
