// (TRACE=1 before it: how long each player stood on what, and the way of those who did not get through.)
// Simulate clumsy newcomers across all places of a level, headless at 120 Hz.
//   node tools/clumsy.mjs [--level canyon] [--place rope] [--players 80] [--seed 42] [--max 150] [--json shots/clumsy.json]
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};

const players = Number(arg('players', '25'));
const seed = Number(arg('seed', '42'));
const maxSecs = Number(arg('max', '120'));
const level = arg('level', 'canyon');
const place = arg('place', '');
const jsonOut = arg('json', '');

const s = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { runClumsy } = await s.ssrLoadModule('/tools/clumsy/run.ts');
  const report = await runClumsy(players, seed, maxSecs, level, place);

  const pad = (v, n) => String(v).padEnd(n);
  const rpad = (v, n) => String(v).padStart(n);

  console.log(
    `Clumsy players: N=${report.players}, seed=${report.seed}, cap=${maxSecs}s/place (ran in ${(report.elapsedMs / 1000).toFixed(1)}s)\n`,
  );
  console.log(
    `${pad('Place', 8)} ${rpad('Clear', 6)} ${rpad('Quick', 6)} ${rpad('Mid', 6)} ${rpad('Slow', 6)} ${rpad('Bites', 6)} ${rpad('Falls', 6)} ${rpad('Lost', 5)}  Stuck spots (u:count)`,
  );
  console.log('-'.repeat(88));

  for (const p of report.places) {
    const stuck = p.topStuck.length ? p.topStuck.map((x) => `u=${x.u}(${x.count})`).join(', ') : '-';
    console.log(
      `${pad(p.place, 8)} ${rpad(`${p.clearPct.toFixed(0)}%`, 6)} ${rpad(`${p.quickSec.toFixed(0)}s`, 6)} ${rpad(`${p.midSec.toFixed(0)}s`, 6)} ${rpad(`${p.slowSec.toFixed(0)}s`, 6)} ${rpad(p.avgBites.toFixed(2), 6)} ${rpad(p.avgFalls.toFixed(2), 6)} ${rpad(p.avgPinchesLost.toFixed(1), 5)}  ${stuck}`,
    );
  }

  const sumMid = report.places.reduce((acc, p) => acc + p.midSec, 0);
  const sumQuick = report.places.reduce((acc, p) => acc + p.quickSec, 0);
  const sumSlow = report.places.reduce((acc, p) => acc + p.slowSec, 0);
  console.log('-'.repeat(88));
  console.log(
    `Sum of place medians: quick=${(sumQuick / 60).toFixed(1)}m  mid=${(sumMid / 60).toFixed(1)}m  slow=${(sumSlow / 60).toFixed(1)}m`,
  );
  console.log(
    `Whole-journey clear:  ${report.wholeClearPct.toFixed(0)}%  (finishers: quick=${(report.wholeSecs.quick / 60).toFixed(1)}m, mid=${(report.wholeSecs.mid / 60).toFixed(1)}m, slow=${(report.wholeSecs.slow / 60).toFixed(1)}m)`,
  );

  if (jsonOut) {
    mkdirSync(dirname(resolve(jsonOut)), { recursive: true });
    writeFileSync(resolve(jsonOut), JSON.stringify(report, null, 2));
    console.log(`\nWrote JSON: ${jsonOut}`);
  }
} finally {
  await s.close();
}
