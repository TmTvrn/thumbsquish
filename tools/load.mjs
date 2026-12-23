// How long loading takes: when each place was ready, and what held the picture up. Painting itself is switched off, so that only the game's own work counts.
//   npm run build && node tools/load.mjs ["area=canyon,cave"] [--page dist/thumbsquish.html]
import { resolve } from 'node:path';
import { browse, complaints, options, ready } from './browser.mjs';
const [[query = ''], opt] = options(),
  b = await browse(),
  p = await b.newPage({ viewport: { width: 200, height: 112 } });
complaints(p, (text) => console.log('ERROR', text));
await p.addInitScript(() => {
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
    WebGL2RenderingContext.prototype[n] = () => {};
  window.__long = [];
  new PerformanceObserver((l) => window.__long.push(...l.getEntries())).observe({ type: 'longtask', buffered: true });
});
await p.goto(`file://${resolve(opt.page ?? 'dist/thumbsquish.html')}?dpr=0.5&${query}`);
const err = await ready(p, 60000);
if (err) console.log(err);
await p.waitForFunction(() => window.__g.places.every((q) => performance.getEntriesByName(`${q.id} ready`).length));
console.log(
  await p.evaluate(() => {
    const ms = (n) => n.toFixed(0).padStart(6),
      playing = performance.getEntriesByType('mark')[0].startTime,
      stalls = window.__long.filter((l) => l.startTime > playing).map((l) => l.duration);
    return [
      ...performance.getEntriesByType('mark').map((m) => `${ms(m.startTime)} ms  ${m.name}`),
      `${ms(Math.max(0, ...stalls))} ms  longest stall while playing (${stalls.length} over 50 ms)`,
    ].join('\n');
  }),
);
await b.close();
