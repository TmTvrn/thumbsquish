// The pot, unrolled: u across (one whole turn, the DOOR side in the middle), y up. Outside, inside, and the flat places beside them.
//   node tools/pot/map.mjs [shots/map.png] [--part out|in|all] [--y 0,16] [--size 5] [--no-reach] [--on lift,crust] [--trace file.json]
// Ledges are coloured by clay; pale fans show how high and far he can jump from each end (dashed: a spring). --on shows movers as moved by those flags.
// --trace draws a walk over it: [[shell, u, y], ...] (tests/pot.test.ts writes one of the bot's when TRACE is set).
import { build } from 'esbuild';
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const argv = process.argv.slice(2),
  opt = {};
let out = 'shots/map.png';
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--no-reach') opt.noreach = 1;
  else if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
  else out = argv[i];
}
const tmp = `${tmpdir()}/wheel-map-${process.pid}.mjs`;
await build({
  stdin: {
    contents:
      "export * from './src/pot/level/pot'; export * from './src/core/geometry'; export * from './src/core/level'; export * from './src/core/world'; export * from './src/core/math'; export * from './src/rules/tuning';",
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  outfile: tmp,
  logLevel: 'error',
});
const { pot, walkR, wallTop, wrap, T, jumpOf, speedOf, gravityFor, TAU } = await import(tmp);
rmSync(tmp);
const flags = new Set((opt.on ?? '').split(',')),
  size = Number(opt.size ?? 5),
  C = { wet: '#6b3a28', firm: '#c8794f', dry: '#e6d3b0', fired: '#f08a3c', glazed: '#9fd8c8' },
  S = 34,
  moved = (g) => {
    let du = 0,
      dy = 0;
    for (const t of pot.things)
      if (t.kind === 'mover' && t.group === g && flags.has(t.flag)) {
        du += t.du ?? 0;
        dy += t.dy ?? 0;
      }
    return [du, dy];
  };
const body = [],
  esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
  text = (x, y, s, f = '#fff', z = 11, a = 'middle') =>
    body.push(
      `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${f}" font-size="${z}" text-anchor="${a}" font-family="DejaVu Sans">${esc(s)}</text>`,
    );
const trace = opt.trace ? JSON.parse(readFileSync(opt.trace, 'utf8')) : [];
function panel(sh, ox, oy, y0, y1, title) {
  const flat = !!sh.flat,
    W = flat ? 19 : TAU * 5.1,
    X = (u) =>
      ox +
      (flat ? (u - (sh.id === 'floor' ? -9 : 0)) * S * (sh.id === 'floor' ? 0.9 : 1) : (wrap(u) / TAU + 0.5) * W * S),
    Y = (y) => oy + (y1 - y) * S,
    H = (y1 - y0) * S,
    k = (y) => (flat ? 1 : (W * S) / TAU / walkR(sh, y) / S),
    clipId = `c${sh.id}${Math.round(y0)}`;
  body.push(
    `<clipPath id="${clipId}"><rect x="${ox}" y="${oy}" width="${W * S}" height="${H}"/></clipPath><rect x="${ox}" y="${oy}" width="${W * S}" height="${H}" fill="${sh.side < 0 ? '#1b1a22' : '#241d1c'}"/><g clip-path="url(#${clipId})">`,
  );
  for (let y = Math.ceil(y0); y <= y1; y++) {
    body.push(`<path d="M${ox} ${Y(y)}h${W * S}" stroke="#fff" stroke-opacity="${y % 5 ? 0.05 : 0.18}"/>`);
    if (y % 5 === 0) text(ox + 4, Y(y) - 3, y, '#aaa', 11, 'start');
  }
  if (!flat)
    for (const [u, n] of [
      [-Math.PI / 2, 'SLIP'],
      [0, 'DOOR'],
      [Math.PI / 2, 'HANDLE'],
      [Math.PI * 0.985, 'DRY'],
    ])
      if (sh.side > 0) {
        body.push(`<path d="M${X(u)} ${oy}v${H}" stroke="#8fb4ff" stroke-opacity=".25" stroke-dasharray="3 7"/>`);
        text(X(u) - (n === 'DRY' ? 14 : 0), oy + 14, n, '#8fb4ff', 13);
      }
  const wide = (u0, u1, f) => {
    if (flat) return f(X(u0), X(u1));
    if (u1 - u0 > TAU - 0.01) return f(ox, ox + W * S);
    const a = X(u0),
      w = ((u1 - u0) / TAU) * W * S;
    f(a, a + w);
    if (a + w > ox + W * S) f(a - W * S, a + w - W * S);
  };
  for (const b of sh.bands)
    wide(b.u0, b.u1, (a, c) =>
      body.push(
        `<rect x="${a}" y="${Y(b.y1)}" width="${c - a}" height="${(b.y1 - b.y0) * S}" fill="#5a3a7a" fill-opacity="${b.grow ? 0.12 : 0.35}"/>`,
      ),
    );
  if (!opt.noreach && !flat)
    for (const l of sh.ledges) {
      // how far a jump from each end carries
      if (l.path.at(-1)[0] - l.path[0][0] > 6 || l.id.startsWith('glaze')) continue;
      const [gu, gy] = moved(l.group),
        h = jumpOf(size),
        g = gravityFor(h),
        v = speedOf(size);
      for (const [end, d] of [
        [l.path[0], -1],
        [l.path.at(-1), 1],
      ])
        for (const [boost, dash] of [
          [1, ''],
          [T.spring, '4 4'],
        ]) {
          let x = 0,
            y = 0,
            vy = Math.sqrt(2 * g * h * boost),
            p = '';
          for (let t = 0; t < 1.3 && y > -2.5; t += 0.03) {
            p += `${p ? 'L' : 'M'}${(X(end[0] + gu) + d * x * S * k(end[1])).toFixed(1)} ${Y(end[1] + gy + y).toFixed(1)}`;
            x += v * 0.03;
            y += vy * 0.03;
            vy -= g * (vy < 0 ? T.fall : 1) * 0.03;
          }
          body.push(
            `<path d="${p}" fill="none" stroke="#c6e65a" stroke-opacity="${dash ? 0.16 : 0.28}" stroke-dasharray="${dash}"/>`,
          );
        }
    }
  for (const t of pot.things)
    if (t.shell === sh.id) {
      if (t.kind === 'slip')
        body.push(
          `<rect x="${X(t.u) - (t.w / 2) * S * k(t.y)}" y="${Y(t.y)}" width="${t.w * S * k(t.y)}" height="${(t.y - t.y1) * S}" fill="#a8785c" fill-opacity=".45"/>`,
        );
      if (t.kind === 'water')
        body.push(
          `<rect x="${ox}" y="${Y(t.y)}" width="${W * S}" height="${(t.y - y0) * S}" fill="#2a5a9a" fill-opacity=".45"/>`,
        );
      if (t.kind === 'frieze')
        wide(t.u - t.span / 2, t.u + t.span / 2, (a, c) => {
          body.push(
            `<rect x="${a}" y="${Y(t.y + 0.55)}" width="${c - a}" height="${1.1 * S}" fill="#fff" fill-opacity=".07" stroke="#fff" stroke-opacity=".25" stroke-dasharray="2 3"/>`,
          );
          text((a + c) / 2, Y(t.y) + 4, t.art, '#ccc', 11);
        });
    }
  for (const b of sh.blocks)
    wide(b.u0, b.u1, (a, c) => {
      body.push(
        `<rect x="${a}" y="${Y(b.y1)}" width="${c - a}" height="${(b.y1 - b.y0) * S}" fill="${C[b.clay]}" fill-opacity=".85" stroke="#000"/>`,
      );
      text((a + c) / 2, Y((b.y0 + b.y1) / 2) + 4, b.id, '#000', 10);
    });
  for (const l of sh.ledges) {
    const [gu, gy] = moved(l.group);
    if (l.path.at(-1)[0] - l.path[0][0] > 6 && !flat) {
      body.push(`<rect x="${ox}" y="${Y(l.path[0][1] + gy)}" width="${W * S}" height="7" fill="${C[l.clay]}"/>`);
      continue;
    }
    const base = X(l.path[0][0] + gu),
      pts = l.path.map(([u, y]) => [
        base + (flat ? (u - l.path[0][0]) * S * (sh.id === 'floor' ? 0.9 : 1) : ((u - l.path[0][0]) / TAU) * W * S),
        Y(y + gy),
      ]);
    for (const off of [0, -W * S])
      if (!off || pts.at(-1)[0] > ox + W * S) {
        body.push(
          `<path d="M${pts.map(([x, y]) => `${(x + off).toFixed(1)} ${(y + 3).toFixed(1)}`).join('L')}" fill="none" stroke="${C[l.clay]}" stroke-width="7" ${l.group ? 'stroke-dasharray="10 3"' : ''}/>`,
        );
        const m = pts[Math.floor(pts.length / 2)];
        text(m[0] + off, m[1] + 18, l.id, C[l.clay], 11);
      }
  }
  const MARK = {
    print: ['●', '#ff7ac0'],
    friend: ['☻', '#ffe066'],
    finial: ['♟', '#fff'],
    check: ['⚑', '#8fd0ff'],
    plate: ['▬', '#ffd27a'],
    sponge: ['▦', '#ffe98a'],
    wire: ['∿', '#ddd'],
    needle: ['✶', '#f66'],
    hint: ['✎', '#bbb'],
    pedal: ['▤', '#ffd27a'],
    thumb: ['☟', '#fbb'],
    prop: ['◇', '#8fd8c8'],
  };
  for (const t of pot.things)
    if (t.shell === sh.id && MARK[t.kind]) {
      const [g, c] = MARK[t.kind];
      text(X(t.u), Y(t.y) - 4, g, c, 20);
      text(X(t.u), Y(t.y) - 22, t.kind === 'hint' ? t.art : t.id, c, 10);
    }
  for (const d of pot.doors)
    for (const e of [d.a, d.b])
      if (e.shell === sh.id) {
        body.push(
          `<circle cx="${X(e.u)}" cy="${Y(e.y + 0.6)}" r="${0.6 * S}" fill="#000" fill-opacity=".6" stroke="#8fd0ff"/>`,
        );
        text(X(e.u), Y(e.y + 0.6) + 4, d.id, '#8fd0ff', 10);
      }
  let p = '',
    last = null;
  for (const [s, u, y] of trace) {
    if (s !== sh.id) {
      last = null;
      continue;
    }
    const x = X(u);
    p += `${last === null || Math.abs(x - last) > 80 ? 'M' : 'L'}${x.toFixed(1)} ${(Y(y) - 5).toFixed(1)}`;
    last = x;
  }
  if (p) body.push(`<path d="${p}" fill="none" stroke="#b6ff3c" stroke-width="1.6" stroke-opacity=".8"/>`);
  if (sh.side > 0 && !flat)
    body.push(`<path d="M${ox} ${Y(sh.top[0])}h${W * S}" stroke="#fff" stroke-dasharray="8 6" stroke-opacity=".4"/>`);
  body.push('</g>');
  text(ox + (W * S) / 2, oy - 8, title, '#fff', 15); // the frame: one screen
  body.push(
    `<rect x="${ox + W * S - 12.8 * S - 6}" y="${oy + 6}" width="${12.8 * S}" height="${7.2 * S}" fill="none" stroke="#fff" stroke-opacity="${opt.noreach ? 0 : 0.12}"/>`,
  );
  return [W * S, H];
}
const part = opt.part ?? 'all',
  [a, b] = (opt.y ?? '').split(',').map(Number),
  sh = pot.shells;
let x = 20,
  w = 0,
  h = 0;
if (part !== 'in') {
  const [pw, ph] = panel(sh.out, x, 34, opt.y ? a : -1, opt.y ? b : 27, 'OUTSIDE');
  x += pw + 30;
  h = ph;
  w = x;
}
if (part !== 'out') {
  const [pw, ph] = panel(sh.in, x, 34, opt.y ? a : 1, opt.y ? b : 17.5, 'INSIDE');
  x += pw + 30;
  w = x;
  h = Math.max(h, ph);
}
if (part === 'all') {
  panel(sh.floor, x - 30 - 32 * S, 34 + 17.4 * S, -17, -12.5, 'FLOOR');
  panel(sh.shelf, x, 34, 30.5, 49.5, 'SHELF (three boards)');
  w = x + 19 * S + 20;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${Math.ceil(h + 50)}"><rect width="100%" height="100%" fill="#101016"/>${body.join('')}</svg>`;
mkdirSync(dirname(resolve(out)), { recursive: true });
if (out.endsWith('.svg')) {
  writeFileSync(out, svg);
  console.log('->', out);
  process.exit();
}
// a browser draws the picture; at most three run on this machine (same seats as tools/pot/shot.mjs)
const { chromium } = await import('playwright'),
  { chrome } = await import('../browser.mjs'),
  { openSync, writeSync } = await import('node:fs'),
  alive = (f) => {
    try {
      process.kill(Number(readFileSync(f, 'utf8')), 0);
      return true;
    } catch {
      return false;
    }
  };
let seat = '';
for (const t0 = Date.now(); !seat;) {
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
    await new Promise((r) => setTimeout(r, 500));
  }
}
process.on('exit', () => rmSync(seat, { force: true }));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(1));
const br = await chromium.launch(chrome),
  page = await br.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h + 50) } });
await page.setContent(`<body style="margin:0">${svg}`);
await page.screenshot({ path: out });
await br.close();
console.log('->', out);
process.exit(0);
