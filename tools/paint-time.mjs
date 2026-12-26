// How long this machine, without a graphics card, paints one picture: slow, but it goes up and down with the work every point takes, as a phone's card does.
//   node tools/paint-time.mjs [canyon,rope] [--roots ../before,.] [--at 0,0.5] [--by] (--by: how much of it each material takes)
// The quickest of several tries, with the copies of the code taking turns, so that whatever else runs here disturbs both alike.
import { resolve } from 'node:path';
import { browse, options, ready, serve } from './browser.mjs';
const [[list = 'canyon'], opt] = options(),
  roots = String(opt.roots ?? '.').split(','),
  servers = await Promise.all(roots.map((r) => serve({ root: resolve(r), cacheDir: resolve(r, '.vite-same') }))),
  b = await browse();
/** Runs in the page. */
const paint = (n) => {
  const g = window.__g,
    r = g.stage.renderer,
    gl = r.backend.gl,
    one = new Uint8Array(4);
  window.__paint ??= (n) => {
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      r._nodes.nodeFrame.update();
      const from = performance.now();
      g.draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); // waits until it is painted
      best = Math.min(best, performance.now() - from);
    }
    return best;
  };
  return window.__paint(n);
};
for (const area of list.split(',')) {
  const pages = [];
  for (const s of servers) {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } });
    await p.goto(`${s.url}/?still&dpr=1&area=${area}&at=${opt.at ?? '0,0.5'}`);
    const err = await ready(p);
    if (err) console.log(area, err);
    await p.evaluate(() => window.__g.run(0.5, null));
    await p.evaluate(paint, 2);
    pages.push(p);
  }
  const best = pages.map(() => Infinity);
  for (let k = 0; k < 6; k++)
    for (const [i, p] of pages.entries()) best[i] = Math.min(best[i], await p.evaluate(paint, 2));
  console.log(`${area.padEnd(8)} ${best.map((t) => `${t.toFixed(0)} ms`).join('  ->  ')}`);
  if (opt.by)
    console.log(
      await pages.at(-1).evaluate(() => {
        const all = window.__paint(4),
          by = new Map();
        window.__g.stage.scene.traverseVisible((o) => {
          if (o.isMesh) by.set(o.material, [...(by.get(o.material) ?? []), o]);
        });
        return [...by]
          .map(([m, of]) => {
            for (const o of of) o.visible = false;
            const without = window.__paint(2);
            for (const o of of) o.visible = true;
            return [all - without, `${m.name || m.type} m${m.id}, ${of.length} things, ${of[0].name || of[0].geometry.type}`]; // prettier-ignore
          })
          .sort((x, y) => y[0] - x[0])
          .slice(0, 12)
          .map(([t, n]) => `   ${t.toFixed(0).padStart(5)} ms  ${n}`)
          .join('\n');
      }),
    );
  for (const p of pages) await p.close();
}
process.exit(0);
