// What the tools that open the game have in common: their options, a server, a browser, the keys, and a seat to wait for.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';

/** Command line -> [the plain words, { option: value }]. An option without a value is `true`. */
export function options(argv = process.argv.slice(2)) {
  const words = [],
    opt = {};
  for (let i = 0; i < argv.length; i++)
    if (!argv[i].startsWith('--')) words.push(argv[i]);
    else opt[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
  return [words, opt];
}
/** "960x540" -> [960, 540] */
export const sizeOf = (text) => text.split('x').map(Number);

/** The game from source, on a port of its own. */
export async function serve(more = {}) {
  const server = await createServer({
    server: { port: 0, hmr: false, ws: false, watch: null },
    logLevel: 'error',
    ...more,
  });
  await server.listen();
  return { url: `http://127.0.0.1:${server.httpServer.address().port}`, close: () => server.close() };
}
/** The browser that is already there on some machines. Where it is not, `npx playwright install chromium` fetches one, and playwright finds that by itself. */
const THERE = '/opt/pw-browsers/chromium';
export const chrome = existsSync(THERE) ? { executablePath: THERE } : {};
/** Chromium that draws WebGL without a graphics card. `sound`: it may play without being clicked first. */
export const browse = ({ sound = false } = {}) =>
  chromium.launch({
    ...chrome,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      ...(sound ? ['--autoplay-policy=no-user-gesture-required'] : []),
    ],
  });
/** Until the page has built the game. Gives what went wrong, if anything did. */
export const ready = (page, timeout = 100000) =>
  page
    .waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout })
    .then(() => page.evaluate(() => window.__g.error))
    .catch((e) => e.message);
/** Errors and warnings of the page, as they come (not those of vite's own script, which misses its socket). */
export function complaints(page, tell) {
  page.on('pageerror', (e) => tell(String(e.stack).slice(0, 600)));
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/ReadPixels|favicon|404|WebSocket|vite|GL Driver/i.test(m.text()))
      tell(m.text().slice(0, 400));
  });
}
/** Nothing is painted any more, everything else goes on: for whoever only counts, because painting without a graphics card is slow. */
export const withoutPainting = (page) =>
  page.addInitScript(() => {
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
      WebGL2RenderingContext.prototype[n] = () => {};
  });
/** Puts an analyser before the loudspeaker: window.__ear, once there is sound. */
export const listenIn = (page) =>
  page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to === this.context.destination && this.context instanceof AudioContext && !this.context.tapped) {
        this.context.tapped = true;
        const ear = (window.__ear = this.context.createAnalyser());
        ear.fftSize = 8192;
        connect.call(this, ear);
      }
      return connect.call(this, to, ...rest);
    };
  });

const KEY = {
  r: { x: 1 },
  l: { x: -1 },
  u: { y: 1 },
  d: { squash: true, y: -1 },
  s: { squash: true },
  j: { jump: true },
  t: { throw: true },
  c: { call: true },
  w: {},
};
/** "r+j0.35" -> [what is held, seconds], or null when it cannot be read. */
export function keys(word) {
  const m = word.match(/^([rludsjtcw+]*)([\d.]+)$/);
  return m && [Object.assign({}, ...m[1].split('+').map((k) => KEY[k])), Number(m[2])];
}

/** At most `count` of a kind run at once on this machine, whoever starts them: waits for a free seat. */
export async function seat(kind, count) {
  const alive = (file) => {
    try {
      process.kill(Number(readFileSync(file, 'utf8')), 0);
      return true;
    } catch {
      return false;
    }
  };
  for (const t0 = Date.now(); Date.now() - t0 < 240000; await new Promise((r) => setTimeout(r, 700)))
    for (let i = 0; i < count; i++) {
      const file = `${tmpdir()}/${kind}-seat-${i}`;
      try {
        writeSync(openSync(file, 'wx'), String(process.pid));
        process.on('exit', () => rmSync(file, { force: true }));
        for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));
        return;
      } catch {
        if (!alive(file)) rmSync(file, { force: true });
      }
    }
  throw new Error('no free seat in 4 minutes');
}
