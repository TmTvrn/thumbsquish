// Hear with your eyes: renders the sound offline and draws it. node tools/listen.mjs noises|scene:<name>[:friends][:grow][:seconds][:memories] | memory:<nth>[:all::5] | loop:<name>:0:0:<seconds> ...
// Writes shots/sound-<what>.png (spectrogram, 0..8 kHz, plus level) and .wav, and prints loudness and pitch checks.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const s = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await s.listen();
const port = s.httpServer.address().port;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }),
  p = await b.newPage({ viewport: { width: 1600, height: 420 } });
p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 400)));
p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 300)));
await p.route('**/blank', (r) =>
  r.fulfill({ contentType: 'text/html', body: '<canvas id=c width=1600 height=420></canvas>' }),
);
await p.goto(`http://127.0.0.1:${port}/blank`);
for (const what of process.argv.slice(2)) {
  const r = await p.evaluate(async (what) => {
    const { Band, Kiln } = await import('/src/audio/band.ts'),
      t0 = performance.now(),
      kiln = new Kiln();
    while (!kiln.fire(500));
    const made = performance.now() - t0,
      SR = 32000,
      out = { made: Math.round(made), lines: [] };
    const peakHz = (x, lo, hi) => {
      let best = 0,
        f0 = 0;
      const n = Math.min(x.length, 24000),
        o = Math.min(Math.floor(x.length * 0.12), x.length - n);
      for (let f = lo; f < hi; f *= 1.0015) {
        let a = 0,
          c = 0;
        const w = (2 * Math.PI * f) / SR,
          k = 2 * Math.cos(w);
        let q1 = 0,
          q2 = 0;
        for (let i = 0; i < n; i += 1) {
          const q = x[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)) + k * q1 - q2;
          q2 = q1;
          q1 = q;
        }
        a = q1 * q1 + q2 * q2 - k * q1 * q2;
        void c;
        if (a > best) {
          best = a;
          f0 = f;
        }
      }
      return f0;
    };
    const rms = (x) => {
      let m = 0;
      const w = Math.floor(SR * 0.05);
      for (let i = 0; i + w <= x.length; i += w) {
        let e = 0;
        for (let j = 0; j < w; j++) e += x[i + j] ** 2;
        m = Math.max(m, e / w);
      }
      return 10 * Math.log10(m + 1e-12);
    };
    let ctx, dur;
    if (what === 'noises' || what === 'notes') {
      const names = [...kiln.made.keys()].filter((n) =>
        what === 'notes'
          ? /\d$/.test(n)
          : !/\d$/.test(n) && !['room', 'well', 'wheel', 'rain', 'rub', 'slip', 'radio', 'snore', 'frost'].includes(n),
      );
      dur = names.length * 0.7 + 1;
      ctx = new OfflineAudioContext(1, dur * 44100, 44100);
      names.forEach((n, i) => {
        const x = kiln.made.get(n)[0],
          q = ctx.createBufferSource();
        q.buffer = kiln.get(ctx, n)[0];
        q.connect(ctx.destination);
        q.start(i * 0.7);
        q.stop(i * 0.7 + 0.68);
        const m = Number(/\d+$/.exec(n)?.[0]),
          f = m ? 440 * 2 ** ((m - 69) / 12) : 0;
        out.lines.push(
          `${n} ${(x.length / SR).toFixed(2)}s ${rms(x).toFixed(0)}dB` +
            (f ? ` ${(1200 * Math.log2(peakHz(x, f * 0.8, f * 1.25) / f)).toFixed(0)}c` : ''),
        );
      });
    } else {
      const [kind, scene, fr = '0', grow = '0', sec = '24', known = '0'] = what.split(':');
      dur = Number(sec);
      ctx = new OfflineAudioContext(2, dur * 44100, 44100);
      const band = new Band(ctx, kiln);
      band.scene = kind === 'memory' || kind === 'loop' ? 'hush' : scene;
      band.known = Number(known);
      if (kind !== 'scene') band.bloom(1, 0.01);
      if (kind === 'memory') band.memory(Number(scene), fr === 'all');
      if (kind === 'loop') band.hum(scene, 0.5);
      band.grow = Number(grow);
      ['crust', 'cutout', 'slice'].slice(0, Number(fr)).forEach((x) => band.players.add(x));
      band.full.gain.value = scene === 'night' ? 0 : 1;
      band.thin.gain.value = scene === 'night' ? 1 : 0;
      if (scene === 'deep') {
        band.wellM.gain.value = 0.6;
        band.well.gain.value = 0.34;
        band.room.gain.value = 0.04;
      }
      band.update(0.6);
      for (let t = 0.25; t < dur; t += 0.25)
        ctx.suspend(t).then(() => {
          band.update(0.6);
          ctx.resume();
        });
    }
    const buf = await ctx.startRendering(),
      x = buf.getChannelData(0),
      y = buf.numberOfChannels > 1 ? buf.getChannelData(1) : x,
      N = 2048,
      W = 1600,
      H = 420,
      g = document.getElementById('c').getContext('2d'),
      im = g.createImageData(W, H);
    let pk = 0,
      e = 0,
      clip = 0;
    for (let i = 0; i < x.length; i++) {
      const v = Math.max(Math.abs(x[i]), Math.abs(y[i]));
      pk = Math.max(pk, v);
      if (v > 0.999) clip++;
      e += (x[i] * x[i] + y[i] * y[i]) / 2;
    }
    out.lines.push(
      `${what}: ${dur.toFixed(1)}s peak ${pk.toFixed(2)} clipped ${clip} loudness ${(10 * Math.log10(e / x.length + 1e-12)).toFixed(1)} dB rms`,
    );
    const re = new Float32Array(N),
      ii = new Float32Array(N),
      bands = [0, 0, 0, 0, 0],
      edge = [120, 400, 1200, 3500, 20000];
    for (let c = 0; c < W; c++) {
      const o = Math.floor((c / W) * (x.length - N));
      for (let i = 0; i < N; i++) {
        re[i] = x[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
        ii[i] = 0;
      }
      for (let i = 1, j = 0; i < N; i++) {
        let bit = N >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) {
          [re[i], re[j]] = [re[j], re[i]];
        }
      }
      for (let len = 2; len <= N; len <<= 1) {
        const a = (-2 * Math.PI) / len;
        for (let i = 0; i < N; i += len)
          for (let k = 0; k < len / 2; k++) {
            const wr = Math.cos(a * k),
              wi = Math.sin(a * k),
              u = i + k,
              v = u + len / 2,
              tr = re[v] * wr - ii[v] * wi,
              ti = re[v] * wi + ii[v] * wr;
            re[v] = re[u] - tr;
            ii[v] = ii[u] - ti;
            re[u] += tr;
            ii[u] += ti;
          }
      }
      for (let k = 1; k < N / 2; k++) bands[edge.findIndex((q) => (k * 44100) / N < q)] += re[k] ** 2 + ii[k] ** 2;
      for (let r = 0; r < H; r++) {
        const f = 60 * 2 ** (((H - r) / H) * 7.05),
          k = (f * N) / 44100,
          a = Math.hypot(re[Math.round(k)], ii[Math.round(k)]),
          v = Math.max(0, Math.min(1, (20 * Math.log10(a / N + 1e-7) + 82) / 62)),
          q = (r * W + c) * 4;
        im.data[q] = 255 * Math.min(1, v * 1.7);
        im.data[q + 1] = 255 * v * v;
        im.data[q + 2] = 90 * (1 - v) * v * 3;
        im.data[q + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    const tot = bands.reduce((a, q) => a + q, 0);
    out.lines.push('  <120 / 400 / 1200 / 3500 / up: ' + bands.map((q) => Math.round((100 * q) / tot) + '%').join(' '));
    const pcm = new Int16Array(x.length * 2);
    for (let i = 0; i < x.length; i++) {
      pcm[2 * i] = Math.max(-1, Math.min(1, x[i])) * 32767;
      pcm[2 * i + 1] = Math.max(-1, Math.min(1, y[i])) * 32767;
    }
    let str = '';
    const u8 = new Uint8Array(pcm.buffer);
    for (let i = 0; i < u8.length; i += 32768) str += String.fromCharCode(...u8.subarray(i, i + 32768));
    out.pcm = btoa(str);
    return out;
  }, what);
  const name = `shots/sound-${what.replace(/[:.]/g, '-')}`,
    pcm = Buffer.from(r.pcm, 'base64'),
    h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24);
  h.writeUInt32LE(176400, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  writeFileSync(name + '.wav', Buffer.concat([h, pcm]));
  await p.screenshot({ path: name + '.png' });
  console.log(`-- ${what} (made in ${r.made} ms) -> ${name}.png`);
  console.log(r.lines.join('\n'));
}
await b.close();
await s.close();
process.exit(0);
