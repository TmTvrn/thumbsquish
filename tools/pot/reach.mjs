// How forgiving is every jump on the ways to the three friends and to the rim? Takes about a minute.
//   node tools/pot/reach.mjs [--all] [--under 60] [--lag 100] [--only crust,cutout,slice,all]
// The bot plays; each jump it makes (standing, running or sprung, whichever is kindest) is tried 21 times the way a hand would make it: taken off up to 120 ms early or late, jump held
// 80 ms shorter or longer, steering for the place he meant, a tenth of a second behind what he sees. What counts is standing there afterwards. Steps thrown on the wall and the pull are not judged.
import { build } from 'esbuild';
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const argv = process.argv.slice(2),
  opt = (n, d) => {
    const i = argv.indexOf(`--${n}`);
    return i < 0 ? d : argv[i + 1];
  },
  under = Number(opt('under', 60)),
  only = opt('only', 'crust,cutout,slice,all').split(',');
const tmp = `${tmpdir()}/wheel-reach-${process.pid}.mjs`;
await build({
  stdin: {
    contents:
      "export { pot } from './src/pot/level/pot'; export * from './src/pot/level/bot'; export * from './src/pot/level/nav'; export * from './src/rules'; export { noInput } from './src/core/input'; export { delta, walkR } from './src/core/geometry';",
    resolveDir: resolve(dirname(fileURLToPath(import.meta.url)), '../..'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: tmp,
  logLevel: 'error',
});
const { pot, createBot, createWorld, step, noInput, Doing, trialWorld, delta, walkR, DT } = await import(tmp);
rmSync(tmp);

const dt = DT * 2,
  OFF = [-0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12],
  HOLD = [-0.08, 0, 0.08],
  LEAD = 0.12,
  LAG = Math.round(Number(opt('lag', 100)) / 1000 / dt);
/** When the bot itself would press, and for how long. */
function plain(w, level, from, size, m) {
  const t = trialWorld(w, level, from, size),
    d = new Doing(m, dt);
  let at = -1,
    hold = 0.42;
  for (let n = 0; n < 450 && !d.over; n++) {
    const i = d.read(t);
    if (i.jump && at < 0) at = n * dt;
    if (!i.jump && at >= 0) {
      hold = n * dt - at;
      break;
    }
    step(t, i, dt);
  }
  return { at: Math.max(0, at), hold };
}
/** One go by hand. */
function go(w, level, from, size, m, p, off, dh) {
  const t = trialWorld(w, level, from, size),
    h = t.hero,
    s = level.shells[from.shell],
    press = (m.kind === 'jump' && !m.run ? LEAD : p.at) + off;
  let up = false,
    on = 0;
  const thumb = [];
  for (let n = 0; n < 500; n++) {
    const c = n * dt,
      i = noInput(),
      d = delta(s, m.to.u, h.u) * walkR(s, h.y),
      ahead = d - (h.vx * Math.abs(h.vx)) / 60,
      now = Math.abs(ahead) < 0.1 ? 0 : Math.sign(ahead);
    thumb.push(now);
    const steer = thumb.length > LAG ? thumb[thumb.length - 1 - LAG] : now; // the thumb does what the eye saw a moment ago
    i.jump = c >= press && c < press + p.hold + dh;
    if (!h.on && c >= press) up = true;
    if (m.kind === 'spring' && !up) i.squash = true;
    if (up) i.x = steer;
    else if (m.run) i.x = m.dir ?? (Math.sign(d) || 1);
    else if (m.kind === 'jump' && c >= LEAD) i.x = steer;
    if (h.on && up) {
      if ((on += dt) > 0.25) break;
    } else on = 0;
    step(t, i, dt);
    t.events.length = 0;
    if (h.mode === 'lost' || h.shell !== from.shell) return null;
  }
  return h.on;
}
const seen = new Map(),
  t0 = Date.now();
let skipped = 0;
for (const who of only) {
  const w = createWorld(pot),
    bot = createBot(w, { friends: who === 'all' ? undefined : [who], prints: false }),
    check = bot.nav.check.bind(bot.nav);
  bot.nav.check = (from, size, m) => {
    const e = check(from, size, m);
    if (!e) return e;
    if (m.kind === 'step' || m.kind === 'pull') skipped++;
    if (m.kind !== 'jump' && m.kind !== 'spring') return e;
    const key = `${from.on} > ${e.end.on} ${size}`;
    if (seen.has(key) || from.on === e.end.on || e.end.on.startsWith('ridge')) return e;
    const level = bot.nav.local(from),
      s = level.shells[from.shell],
      R = walkR(s, from.y);
    // the bot sometimes gets somewhere while aiming elsewhere. A person aims at the place itself, and picks the way that suits it: standing, running or sprung
    const l = s.ledges.find((q) => q.id === e.end.on),
      g = l?.group ? w.groups[l.group] : undefined,
      to = { ...e.end };
    if (l && m.to.on !== e.end.on) {
      const a = l.path[0][0] + (g?.du ?? 0),
        z = l.path.at(-1)[0] + (g?.du ?? 0),
        mid = (a + z) / 2,
        half = Math.max(0, (z - a) / 2 - 0.45 / R);
      to.u = mid + Math.max(-half, Math.min(half, delta(s, to.u, mid)));
    }
    let best = null;
    for (const k of [m, { kind: 'jump' }, { kind: 'jump', run: true }, { kind: 'spring' }]) {
      if (best?.ok >= 90) break;
      const mm = { kind: k.kind, run: k.run, to: m.to.on === e.end.on ? m.to : to },
        p = plain(w, level, from, size, mm),
        cell = OFF.map((o) => HOLD.map((d) => go(w, level, from, size, mm, p, o, d) === e.end.on)),
        part = (f) => Math.round((100 * f.filter(Boolean).length) / f.length),
        ok = part(cell.flat());
      if (!best || ok > best.ok)
        best = {
          from: from.on,
          to: e.end.on,
          how: mm.kind + (mm.run ? ' run' : ''),
          size,
          way: who,
          up: (e.end.y - from.y).toFixed(1),
          across: (Math.abs(delta(s, mm.to.u, from.u)) * R).toFixed(1),
          ok,
          early: part(cell.slice(0, 3).flat()),
          late: part(cell.slice(4).flat()),
          short: part(cell.map((c) => c[0])),
          long: part(cell.map((c) => c[2])),
        };
    }
    seen.set(key, best);
    return e;
  };
  while (w.t < 400 && !w.flags.finale && !w.flags.end) {
    const i = bot.read();
    if (w.hero.mode === 'held') w.flags.skip = 1;
    step(w, i);
    w.events.length = 0;
  }
}
const all = [...seen.values()].sort((a, b) => a.ok - b.ok),
  bad = all.filter((x) => x.ok < under),
  mean = (k) => Math.round(all.reduce((n, x) => n + x[k], 0) / Math.max(1, all.length));
console.table(argv.includes('--all') ? all : bad);
console.log(
  `${all.length} jumps, ${bad.length} under ${under} %. On average ${mean('ok')} % land (early ${mean('early')}, late ${mean('late')}, short press ${mean('short')}, long press ${mean('long')}). Not judged: ${skipped} steps and pulls. ${((Date.now() - t0) / 1000).toFixed(0)} s`,
);
