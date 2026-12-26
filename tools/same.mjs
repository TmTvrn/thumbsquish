// Has tidying changed what is seen or how much it costs? Pictures of every place from two copies of the code, compared point by point.
//   git worktree add ../before <commit>  (and link node_modules into it), then
//   node tools/same.mjs ../before [canyon,rope] [--out shots/same] [--spots 3]      "same" or how many points differ; before and after are kept where they do
// Give each picture the same second of the same world: whatever is scattered or moves is the same twice, so any difference is ours.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browse, options, ready, serve } from './browser.mjs';
const [[before, list], opt] = options(),
  here = fileURLToPath(new URL('..', import.meta.url)),
  out = opt.out ?? 'shots/same',
  N = Number(opt.spots ?? 3),
  roots = [resolve(before), here];
mkdirSync(out, { recursive: true });
const servers = await Promise.all(roots.map((root) => serve({ root, cacheDir: resolve(root, '.vite-same') }))),
  b = await browse(),
  first = await b.newPage();
await first.goto(`${servers[0].url}/?still&dpr=1&area=canyon`);
const all = list ? list.split(',') : await first.evaluate(async () => (await import('/src/journey/level/levels.ts')).PLACES); // prettier-ignore
await first.close();
/** Runs in the page: him on ledges at the beginning, in the middle and at the end of the place, a second later. */
const pictures = async ([area, N]) => {
  const g = window.__g,
    shown = [],
    { w } = g,
    ledges = w.level.shells[area].ledges.map((l) => l.path[Math.floor(l.path.length / 2)]).sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < N; i++) {
    const [u, y] = ledges[Math.floor(((i + 0.5) / N) * ledges.length)];
    Object.assign(w.hero, { u, y: y + 0.05, vu: 0, vy: 0 });
    g.run(1, null);
    g.draw();
    g.draw();
    shown.push([document.getElementById('c').toDataURL('image/png'), JSON.stringify(g.stage.cost)]);
  }
  return shown;
};
let changed = 0;
for (const area of all) {
  const got = [];
  for (const s of servers) {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } });
    p.on('pageerror', (e) => console.log(area, 'ERROR', String(e.stack).slice(0, 300)));
    await p.goto(`${s.url}/?still&dpr=1&area=${area}`);
    const err = await ready(p);
    got.push(err ? String(err) : await p.evaluate(pictures, [area, N]).catch((e) => e.message));
    await p.close();
  }
  if (got.some((g) => typeof g === 'string')) {
    console.log(
      area,
      got.map((g) => (typeof g === 'string' ? g : 'fine')),
    );
    changed++;
    continue;
  }
  const p = await b.newPage();
  for (let i = 0; i < N; i++) {
    const [[a, costA], [c, costC]] = got.map((g) => g[i]),
      far = await p.evaluate(
        async (two) => {
          const [x, y] = await Promise.all(
            two.map(async (src) => {
              const img = new Image();
              img.src = src;
              await img.decode();
              const k = new OffscreenCanvas(img.width, img.height).getContext('2d');
              k.drawImage(img, 0, 0);
              return k.getImageData(0, 0, img.width, img.height).data;
            }),
          );
          let n = 0;
          for (let j = 0; j < x.length; j += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(x[j + k] - y[j + k]))) > 6) n++; // prettier-ignore
          return (400 * n) / x.length;
        },
        [a, c],
      );
    console.log(`${area} ${i}: ${far < 0.05 ? 'same' : `${far.toFixed(2)} % differs`}  ${costA === costC ? costC : `${costA} -> ${costC}`}`); // prettier-ignore
    if (far < 0.05) continue;
    changed++;
    [a, c].forEach((u, k) => writeFileSync(`${out}/${area}-${i}-${k ? 'after' : 'before'}.png`, Buffer.from(u.split(',')[1], 'base64'))); // prettier-ignore
  }
  await p.close();
}
console.log(changed ? `${changed} changed, see ${out}` : 'all the same');
await b.close();
await Promise.all(servers.map((s) => s.close()));
process.exit(changed ? 1 : 0);
