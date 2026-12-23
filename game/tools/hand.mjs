// Play it by hand, slowly: the game waits between commands. Keeps one page open.
//   node tools/hand.mjs open 4801 [--size 960x540] [--file dist/thumbsquish.html] [--query "u=0"]     (leave running in the background)
//   node tools/hand.mjs 4801 "r1 r+j0.35 r0.3 w0.5"        does that and prints where the picture is: small frames of what happened, then how it looks now
//   r l u(up) s(down) j(jump) t(throw) c(whistle) w(wait), joined with +, then seconds
//   node tools/hand.mjs 4801 quit
import http from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const argv = process.argv.slice(2),
  opt = {};
for (let i = 0; i < argv.length;)
  if (argv[i].startsWith('--')) {
    opt[argv[i].slice(2)] = argv[i + 1];
    argv.splice(i, 2);
  } else i++;
if (argv[0] !== 'open') {
  const r = await new Promise((ok, no) => {
    const q = http.request({ port: Number(argv[0]), method: 'POST' }, (s) => {
      let b = '';
      s.on('data', (d) => (b += d));
      s.on('end', () => ok(b));
    });
    q.on('error', no);
    q.end(argv.slice(1).join(' '));
  });
  console.log(r);
  process.exit(0);
}
const { chromium } = await import('playwright'),
  port = Number(argv[1]),
  [W, H] = (opt.size ?? '960x540').split('x').map(Number),
  html = readFileSync(opt.file ?? 'dist/thumbsquish.html'),
  dir = resolve(opt.out ?? `shots/hand-${port}`);
mkdirSync(dir, { recursive: true });
const page = http.createServer((_q, r) => {
  r.setHeader('content-type', 'text/html');
  r.end(html);
});
await new Promise((r) => page.listen(0, '127.0.0.1', r));
const b = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  }),
  p = await b.newPage({ viewport: { width: W, height: H } }),
  q = await b.newPage({ viewport: { width: 1200, height: 400 } }),
  log = [];
p.on('pageerror', (e) => log.push(String(e.stack).slice(0, 400)));
await p.goto(`http://127.0.0.1:${page.address().port}/?still&wait=0&dpr=1&${opt.query ?? ''}`);
await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 120000 });
await p.evaluate(() => window.__g.draw(0, true));
const KEY = {
  r: { x: 1 },
  l: { x: -1 },
  u: { y: 1 },
  s: { squash: true, y: -1 },
  j: { jump: true },
  t: { throw: true },
  c: { call: true },
  w: {},
};
let turn = 0,
  clock = 0,
  busy = Promise.resolve();
async function act(cmd) {
  const steps = cmd
      .split(/\s+/)
      .filter(Boolean)
      .map((a) => {
        const m = a.match(/^([rlusjtcw+]+)([\d.]+)$/);
        if (!m) throw new Error(`cannot read "${a}"`);
        return [Object.assign({}, ...m[1].split('+').map((k) => KEY[k] ?? {})), Math.min(20, Number(m[2])), a];
      }),
    total = steps.reduce((s, x) => s + x[1], 0),
    want = Math.min(8, Math.max(1, Math.ceil(total / 0.45))),
    pics = [];
  let done = 0,
    next = total / want;
  const snap = async (label) =>
    pics.push([(await p.screenshot({ type: 'jpeg', quality: 86 })).toString('base64'), label]);
  for (const [keys, sec, name] of steps) {
    let left = sec;
    while (left > 1e-6) {
      const d = Math.min(left, Math.max(0.02, next - done));
      await p.evaluate(([s, k]) => window.__g.run(s, k), [d, keys]);
      left -= d;
      done += d;
      clock += d;
      if (done >= next - 1e-6 && pics.length < want - 1) {
        await snap(`${done.toFixed(2)}s ${name}`);
        next += total / want;
      }
    }
  }
  if (!steps.length) await p.evaluate(() => window.__g.draw(0));
  await snap(`now (${clock.toFixed(1)}s played)`);
  const small = pics.slice(0, -1),
    last = pics[pics.length - 1],
    f = `${dir}/${String(++turn).padStart(3, '0')}.jpg`;
  await q.setContent(
    `<body style="margin:0;background:#111;color:#fff;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:4px;width:1200px">${small.map(([d, l]) => `<div style="position:relative"><img width="${W > H ? 296 : 167}" src="data:image/jpeg;base64,${d}"><b style="position:absolute;left:3px;top:1px">${l}</b></div>`).join('')}<div style="position:relative"><img width="${W > H ? 1196 : 480}" src="data:image/jpeg;base64,${last[0]}"><b style="position:absolute;left:4px;top:2px">${last[1]}</b></div>`,
  );
  await q.screenshot({ path: f, type: 'jpeg', quality: 80, fullPage: true });
  return f + (log.length ? '\nerrors: ' + log.splice(0).join('\n') : '');
}
http
  .createServer((rq, rs) => {
    let c = '';
    rq.on('data', (d) => (c += d));
    rq.on('end', () => {
      busy = busy.then(async () => {
        if (c.trim() === 'quit') {
          rs.end('bye');
          await b.close();
          process.exit(0);
        }
        rs.end(await act(c).catch((e) => 'problem: ' + e.message));
      });
    });
  })
  .listen(port, '127.0.0.1', () => console.log('open on', port));
