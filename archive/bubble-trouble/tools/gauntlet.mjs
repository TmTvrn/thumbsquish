#!/usr/bin/env node
/**
 * tools/gauntlet.mjs — deterministic screenshot + telemetry capture for review rounds.
 *
 *   npm run build && node tools/gauntlet.mjs --out=gauntlet/round-1
 *
 * Serves the production build (dist/) with `vite preview`, opens each scenario
 * in a fresh browser context (clean localStorage) with ?qa=1, waits for the
 * game to boot, then FREEZES the real-time ticker and drives the real frame
 * loop at a fixed dt through window.__game.qa (src/app/qa.ts). Every shot is
 * therefore taken at an exact game moment (e.g. 0.12 s after the second
 * squish), whatever the browser's frame rate.
 *
 * Output: NN_name.png per scenario (1280×720 CSS px at --dpr, default 1) and
 * telemetry.json: per-shot sim/render telemetry plus every console error,
 * console warning, page error, failed request, HTTP >= 400 response and
 * cross-origin request.
 *
 * Driver warnings: headless Chromium on SwiftShader logs "GPU stall due to
 * ReadPixels" for ANY WebGL canvas (it reads the frame back for software
 * compositing). The harness proves this on every run with a control page (a
 * bare WebGL canvas that only calls gl.clear) and reports those lines apart,
 * under environmentDriverWarnings, only when the control page logs the same
 * text. Every other warning counts.
 *
 * Options: --out=DIR (default gauntlet/latest) --dpr=N --only=03,04
 *          --dev  serve the sources with a private vite dev server instead of dist/
 *                 (no build needed; safe to run several at once)
 * Env: CHROMIUM_PATH=/path/to/chrome to use a preinstalled browser.
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    return m ? [m[1], m[2] ?? true] : [a, true];
  }),
);
const outDir = resolve(ROOT, String(args.out ?? 'gauntlet/latest'));
const dpr = Number(args.dpr ?? 1);
const only = args.only ? String(args.only).split(',') : null;
const dev = !!args.dev;
const VW = 1280;
const VH = 720;

if (!dev && !existsSync(join(ROOT, 'dist/index.html'))) {
  console.error('dist/ is missing: run `npm run build` first');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

/**
 * In-page helpers (serialised into page.evaluate). `g` is window.__game.
 * stepUntil runs fixed 1/fps frames until cond(g) is true or maxS game seconds pass.
 */
const PAGE_HELPERS = `
  window.__qaUntil = (cond, maxS, fps) => {
    const g = window.__game;
    const dt = 1 / fps;
    let t = 0;
    while (t < maxS) {
      g.qa.step(dt, fps, false);
      t += dt;
      if (cond(g)) return +t.toFixed(3);
    }
    return -1;
  };
`;

/**
 * Scenarios. `query` is added to qa=1&mute=1&quality=high. `run(page)` drives
 * the frozen game to the moment to capture and returns notes for telemetry.
 */
const SCENARIOS = [
  {
    id: '00',
    name: 'title',
    what: 'Title screen, 3 s after load (the attract-demo sim runs underneath, fully hidden by the title art, so sim telemetry shows round 1 in play).',
    query: 'seed=7',
    async run(page) {
      await step(page, 3);
    },
  },
  {
    id: '01',
    name: 'round_intro',
    what: 'Round 1 intro banner (Kelp Shallows), 0.8 s into the round intro.',
    query: 'round=1&seed=7&cards=0',
    async run(page) {
      const t = await until(page, `(g) => g.state.phase === 'intro' && g.state.phaseT >= 0.8`, 5, 60);
      await step(page, 1 / 60);
      return { waitedS: t };
    },
  },
  {
    id: '02',
    name: 'gameplay',
    what: 'Round 2 (Tidepool Commons) mid-play in a real game with the bot as the player: 0.1 s after a bubble starts moving once 2+ fish swim.',
    query: 'round=2&autoplay=1&seed=11&cards=0',
    async run(page) {
      await realGame(page);
      await step(page, 9);
      const t = await until(page, `(g) => g.state.enemies.length >= 2 && g.state.bubbles.some((b) => b.moving)`, 40, 30);
      await step(page, 0.1);
      return { waitedS: t };
    },
  },
  {
    id: '03',
    name: 'chain_squish',
    what: 'Staged chain: 1 s after GO the player pushes a bubble down a lane of three stunned fish; 0.3 s after the third squish.',
    query: 'scenario=chain&autoplay=0&seed=7&cards=0',
    async run(page) {
      await until(page, `(g) => g.state.phase === 'play' && g.state.phaseT >= 1`, 8, 60);
      await page.keyboard.press('Space');
      const t = await until(page, `(g) => (g.eventCounts.squish ?? 0) >= 3`, 6, 60);
      await step(page, 0.3);
      return { waitedS: t };
    },
  },
  {
    id: '04',
    name: 'explosion',
    what: 'Staged big dynamite (fuse lit at GO, player standing still): 0.1 s after the 5×5 blast detonates.',
    query: 'scenario=boom&autoplay=0&seed=7&cards=0',
    async run(page) {
      const t = await until(page, `(g) => (g.eventCounts.explode ?? 0) >= 1`, 15, 60);
      await step(page, 0.1);
      return { waitedS: t };
    },
  },
  {
    id: '05',
    name: 'first_encounter',
    what: 'Round 3 (Voltage Alley), player idle, fresh save: the first-encounter card 0.6 s after it opens.',
    query: 'round=3&seed=5',
    async run(page) {
      const t = await until(page, `(g) => !!g.card`, 30, 60);
      await step(page, 0.6);
      return { waitedS: t };
    },
  },
  {
    id: '06',
    name: 'finale_climax',
    what: 'Round 8 (Rock Bottom) in a real game with the bot as the player: 0.1 s after the first squish, blast or kill once 3+ fish swim (else at 45 s).',
    query: 'round=8&autoplay=1&seed=3&cards=0',
    async run(page) {
      await realGame(page);
      await step(page, 6);
      const t = await until(
        page,
        `(g) => { const s = g.state; const c = g.eventCounts; g.__k ??= (c.squish ?? 0) + (c.explode ?? 0) + (c.enemyKilled ?? 0); return s.enemies.length >= 3 && (c.squish ?? 0) + (c.explode ?? 0) + (c.enemyKilled ?? 0) > g.__k; }`,
        45,
        30,
      );
      await step(page, 0.1);
      return { waitedS: t };
    },
  },
  {
    id: '07',
    name: 'round_clear',
    what: 'Round 1 cleared in a real game with the bot as the player: 2.2 s into the clear (bonus tally running).',
    query: 'round=1&autoplay=1&seed=21&cards=0',
    async run(page) {
      await realGame(page);
      const t = await until(page, `(g) => g.state.phase === 'clear'`, 240, 30);
      await step(page, 2.2);
      return { waitedS: t };
    },
  },
  {
    id: '08',
    name: 'game_over',
    what: 'A real (non-demo) game from round 7 with 1 life, the bot playing: the game-over screen 2.5 s after it opens (falls back to an idle player after 150 s).',
    query: 'round=7&autoplay=1&seed=9&cards=0',
    async run(page) {
      await realGame(page);
      await page.evaluate(() => {
        window.__game.game.state.lives = 1;
      });
      let t = await until(page, `(g) => g.mode === 'over'`, 150, 30);
      if (t < 0) {
        // The bot survived: let the fish win.
        await page.evaluate(() => {
          window.__game.app.params.autoplay = false;
        });
        t = await until(page, `(g) => g.mode === 'over'`, 120, 30);
      }
      await step(page, 2.5);
      return { waitedS: t };
    },
  },
  {
    id: '09',
    name: 'fuse_telegraph',
    what: 'Staged big dynamite (fuse lit at GO, player standing still): 1.0 s into the 2.2 s fuse, before the blast.',
    query: 'scenario=boom&autoplay=0&seed=7&cards=0',
    async run(page) {
      const t = await until(page, `(g) => g.state.phase === 'play' && g.state.phaseT >= 1.0`, 8, 60);
      await step(page, 1 / 60);
      return { waitedS: t };
    },
  },
  {
    id: '10',
    name: 'enemy_tell',
    what: 'Round 4 (Spitz Shelf) in a real game with the bot as the player: 0.25 s into the first enemy wind-up or trap charge (an enemy tell).',
    query: 'round=4&autoplay=1&seed=4&cards=0',
    async run(page) {
      await realGame(page);
      const t = await until(page, `(g) => (g.eventCounts.windup ?? 0) + (g.eventCounts.trapCharge ?? 0) >= 1`, 60, 60);
      await step(page, 0.25);
      return { waitedS: t };
    },
  },
  {
    id: '11',
    name: 'hurry',
    what: 'Round 5 (Ricochet Wreck) in a real game with the bot as the player; staged: after 8 s the time bonus is drained to 0, which starts HURRY. 1.5 s after hurryStart.',
    query: 'round=5&autoplay=1&seed=5&cards=0',
    async run(page) {
      await realGame(page);
      await step(page, 8);
      await page.evaluate(() => {
        window.__game.game.bonusF = 0.01; // staged: run the bonus out now
      });
      const t = await until(page, `(g) => (g.eventCounts.hurryStart ?? 0) >= 1`, 5, 60);
      await step(page, 1.5);
      return { waitedS: t };
    },
  },
  {
    id: '12',
    name: 'finale_clear',
    what: 'Round 8 (Rock Bottom) in a real game with the bot as the player: 0.35 s of real time after the last fish goes down and the finale is cleared (the climax beat). The sim is held in hit-stop slow motion then, so sim phaseT still reads 0.',
    query: 'round=8&autoplay=1&seed=3&cards=0',
    async run(page) {
      await realGame(page);
      const t = await until(page, `(g) => g.state.round === 8 && g.state.phase === 'clear'`, 240, 30);
      await step(page, 0.35);
      return { waitedS: t };
    },
  },
  {
    id: '13',
    name: 'ending',
    what: 'The ending after Rock Bottom, 2.5 s after it opens; staged: the last board is emptied so the round clears at once.',
    query: 'round=8&autoplay=1&seed=3&cards=0',
    async run(page) {
      await realGame(page);
      await page.evaluate(() => window.__game.game.stage({ round: 8, cells: [], active: 0 }));
      const t = await until(page, `(g) => g.mode === 'ending'`, 10, 60);
      await step(page, 2.5);
      return { waitedS: t };
    },
  },
];

/** Bot-driven scenarios play a REAL game (lives, best score), not the attract demo. */
async function realGame(page) {
  await page.evaluate(() => window.__game.game.setDemo(false));
}

async function step(page, seconds, fps = 60) {
  return page.evaluate(([s, f]) => window.__game.qa.step(s, f), [seconds, fps]);
}

async function until(page, cond, maxS, fps) {
  return page.evaluate(([c, m, f]) => window.__qaUntil((0, eval)(c), m, f), [cond, maxS, fps]);
}

const DRIVER_WARNING = /GL Driver Message .*GPU stall due to ReadPixels/;

async function startServer() {
  const vite = await import('vite');
  if (!dev) {
    return vite.preview({
      root: ROOT,
      configFile: join(ROOT, 'vite.config.ts'),
      logLevel: 'error',
      preview: { host: '127.0.0.1', port: 0, strictPort: false, open: false },
    });
  }
  // --dev: serve the sources (no build needed; safe next to other runs: own cache dir, no lock).
  const cacheDir = join(tmpdir(), `cdd-gauntlet-${process.pid}-${Date.now()}`);
  const s = await vite.createServer({
    root: ROOT,
    configFile: join(ROOT, 'vite.config.ts'),
    cacheDir,
    logLevel: 'error',
    clearScreen: false,
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null, open: false },
  });
  await s.listen();
  return s;
}

async function main() {
  const server = await startServer();
  const addr = server.httpServer.address();
  const base = `http://127.0.0.1:${addr.port}/`;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });

  // Control: what does this browser log for a bare WebGL canvas?
  const control = await (async () => {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
    const page = await ctx.newPage();
    const lines = [];
    page.on('console', (m) => (m.type() === 'warning' || m.type() === 'error') && lines.push(m.text()));
    await page.setContent(
      `<canvas id=c width=640 height=360></canvas><script>const gl=document.getElementById('c').getContext('webgl2');let t=0;(function f(){t+=.02;gl.clearColor(.5+.5*Math.sin(t),.3,.6,1);gl.clear(gl.COLOR_BUFFER_BIT);requestAnimationFrame(f)})();</script>`,
    );
    await page.waitForTimeout(2500);
    await ctx.close();
    return { lines, driverWarningReproduced: lines.some((l) => DRIVER_WARNING.test(l)) };
  })();

  const shots = [];
  for (const sc of SCENARIOS) {
    if (only && !only.includes(sc.id)) continue;
    const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: dpr });
    const page = await ctx.newPage();
    const origin = new URL(base).origin;
    const log = { consoleErrors: [], consoleWarnings: [], environmentDriverWarnings: 0, pageErrors: [], failedRequests: [], httpErrors: [], externalRequests: [] };
    page.on('console', (m) => {
      const t = m.type();
      const text = m.text();
      if (t === 'warning' && DRIVER_WARNING.test(text) && control.driverWarningReproduced) log.environmentDriverWarnings++;
      else if (t === 'error') log.consoleErrors.push(text);
      else if (t === 'warning') log.consoleWarnings.push(text);
    });
    page.on('pageerror', (e) => log.pageErrors.push(`${e.message}\n${e.stack ?? ''}`));
    page.on('requestfailed', (r) => log.failedRequests.push(`${r.url()} ${r.failure()?.errorText ?? ''}`));
    page.on('response', (r) => r.status() >= 400 && log.httpErrors.push(`${r.status()} ${r.url()}`));
    page.on('request', (r) => {
      const u = r.url();
      if (/^(data|blob|about):/.test(u)) return;
      try {
        if (new URL(u).origin !== origin) log.externalRequests.push(u);
      } catch {}
    });
    const query = `qa=1&mute=1&quality=high&${sc.query}`;
    const started = Date.now();
    let notes = {};
    let telemetry = null;
    let perf = null;
    const file = `${sc.id}_${sc.name}.png`;
    try {
      await page.goto(`${base}?${query}`, { waitUntil: 'load', timeout: 120000 });
      await page.waitForFunction(() => window.__game?.ready === true && !!window.__game.qa, null, { timeout: 120000 });
      await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 30000 }).catch(() => {});
      await page.evaluate(PAGE_HELPERS);
      await page.evaluate(() => window.__game.qa.freeze());
      notes = (await sc.run(page)) ?? {};
      telemetry = await page.evaluate(() => window.__game.qa.telemetry());
      await page.screenshot({ path: join(outDir, file) });
      // After the shot: CPU cost of the frame loop (sim + every render module's update, no GL
      // draw) over the next 60 frames at 1/60 s. GPU time is not measurable on software GL.
      perf = await page.evaluate(() => {
        const g = window.__game;
        const ms = [];
        for (let i = 0; i < 60; i++) {
          const t0 = performance.now();
          g.qa.step(1 / 60, 60, false);
          ms.push(performance.now() - t0);
        }
        ms.sort((a, b) => a - b);
        const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
        return { updateCpuMsMean: +mean.toFixed(2), updateCpuMsP95: +ms[Math.floor(ms.length * 0.95)].toFixed(2), frames: ms.length };
      });
    } catch (err) {
      log.pageErrors.push(`harness: ${err?.stack ?? err}`);
    }
    await ctx.close();
    const wallS = +((Date.now() - started) / 1000).toFixed(1);
    shots.push({ id: sc.id, file, scenario: sc.name, what: sc.what, query, notes, wallS, perf, telemetry, ...log });
    const probs = log.consoleErrors.length + log.consoleWarnings.length + log.pageErrors.length + log.failedRequests.length + log.httpErrors.length + log.externalRequests.length;
    console.log(`${file}  ${telemetry ? `${telemetry.mode}/${telemetry.sim.phase} r${telemetry.sim.round} t=${telemetry.now}s` : 'NO TELEMETRY'}  notes=${JSON.stringify(notes)}  problems=${probs}  (${wallS}s)`);
  }
  await browser.close();
  await server.close?.();
  await new Promise((r) => (server.httpServer?.listening ? server.httpServer.close(r) : r()));

  const sum = (k) => shots.reduce((n, s) => n + (Array.isArray(s[k]) ? s[k].length : s[k]), 0);
  let commit = null;
  try {
    commit = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim();
  } catch {}
  const report = {
    meta: {
      generated: new Date().toISOString(),
      commit,
      viewport: `${VW}x${VH}`,
      dpr,
      build: dev ? 'sources via vite dev server (--dev)' : 'production dist/ via vite preview',
      gl: 'headless Chromium, ANGLE SwiftShader (software GL)',
      timing: 'ticker frozen; frames driven at fixed dt through window.__game.qa.step()',
    },
    totals: {
      shots: shots.length,
      consoleErrors: sum('consoleErrors'),
      pageErrors: sum('pageErrors'),
      consoleWarnings: sum('consoleWarnings'),
      failedRequests: sum('failedRequests'),
      httpErrors: sum('httpErrors'),
      externalRequests: sum('externalRequests'),
      deadRenderModules: shots.reduce((n, s) => n + (s.telemetry?.render.deadModules.length ?? 0), 0),
      environmentDriverWarnings: sum('environmentDriverWarnings'),
    },
    control: {
      what: 'Bare WebGL2 canvas calling only gl.clear() each frame in the same browser. Its warnings show what the environment logs by itself.',
      ...control,
    },
    shots,
  };
  writeFileSync(join(outDir, 'telemetry.json'), JSON.stringify(report, null, 2));
  console.log('totals', JSON.stringify(report.totals));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
