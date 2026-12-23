// What a picture costs, in numbers that hold on any machine.   node tools/cost.mjs [canyon,cave] [--at 0,0.5] [--keys "r1 j0.3"] [--by] [--root ../other/game]
//   for every pass: draws, triangles, vertex-shader runs, pixels of its target; for the scene: texture looks per pixel of each shader, bytes sent to the card per frame,
//   memory in textures and buffers, shaders made, milliseconds of our own code per frame.   --by lists every mesh.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const argv = process.argv.slice(2),
  opt = {},
  pos = [];
for (let i = 0; i < argv.length; i++)
  if (argv[i].startsWith('--'))
    opt[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i];
  else pos.push(argv[i]);
const root = opt.root ? resolve(opt.root) : fileURLToPath(new URL('..', import.meta.url)),
  places = (pos[0] ?? 'canyon,rope,feet,cave,climb,shore').split(',');

/** Runs in the page before anything else: counts what goes through WebGL. */
function watchGL() {
  const G = (window.__gl = { sent: 0, programs: 0, tex: new Map(), buf: new Map(), rb: new Map() }),
    P = WebGL2RenderingContext.prototype,
    bound = {},
    size = (f) =>
      ({
        0x8058: 4,
        0x8c43: 4,
        0x881a: 8,
        0x8c3a: 4,
        0x8229: 1,
        0x822b: 2,
        0x8cac: 4,
        0x81a6: 4,
        0x88f0: 4,
        0x81a5: 2,
      })[f] ?? 4,
    wrap = (n, f) => {
      const was = P[n];
      P[n] = function (...a) {
        f.call(this, ...a);
        return was.apply(this, a);
      };
    };
  wrap('bindTexture', (t, x) => (bound[t] = x));
  wrap('bindBuffer', (t, x) => (bound[t] = x));
  wrap('bindRenderbuffer', (t, x) => (bound[t] = x));
  wrap('texStorage2D', (t, l, f, w, h) =>
    G.tex.set(bound[t], w * h * size(f) * (l > 1 ? 4 / 3 : 1) * (t === 0x8513 ? 6 : 1)),
  );
  wrap('texStorage3D', (t, l, f, w, h, d) => G.tex.set(bound[t], w * h * d * size(f) * (l > 1 ? 4 / 3 : 1)));
  wrap('texImage2D', (t, l, f, w, h) => typeof h === 'number' && l === 0 && G.tex.set(bound[t], w * h * size(f)));
  wrap('renderbufferStorageMultisample', (t, s, f, w, h) => G.rb.set(bound[t], w * h * s * size(f)));
  wrap('renderbufferStorage', (t, f, w, h) => G.rb.set(bound[t], w * h * size(f)));
  wrap('bufferData', (t, d) => G.buf.set(bound[t], typeof d === 'number' ? d : (d?.byteLength ?? 0)));
  wrap('bufferData', (t, d) => (G.sent += typeof d === 'number' ? 0 : (d?.byteLength ?? 0)));
  wrap('bufferSubData', (t, o, d, s = 0, n = 0) => (G.sent += n ? n * (d.BYTES_PER_ELEMENT ?? 1) : d.byteLength));
  wrap('linkProgram', () => G.programs++);
  for (const [n, k] of [
    ['deleteTexture', 'tex'],
    ['deleteBuffer', 'buf'],
    ['deleteRenderbuffer', 'rb'],
  ])
    wrap(n, (x) => G[k].delete(x));
}
/** Runs in the page: one picture, every draw written down. */
function onePicture() {
  const g = window.__g,
    B = g.stage.renderer.backend,
    draws = [],
    was = B.draw;
  /** How many different points a draw uses. */
  const points = (q) => {
    const all = q.attributes.position?.count ?? 3,
      { start, count } = q.drawRange;
    if (!q.index || count >= q.index.count) return Math.min(all, count);
    return new Set(q.index.array.slice(start, start + count)).size;
  };
  B.draw = function (o, info) {
    const q = o.object,
      n = o.geometry.index ? o.geometry.index.count : (o.geometry.attributes.position?.count ?? 3),
      range = o.geometry.drawRange.count,
      inst = q.isInstancedMesh ? q.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1,
      frag = o.getNodeBuilderState().fragmentShader ?? '',
      state = o.getNodeBuilderState();
    draws.push({
      pass: `${o.context.width}x${o.context.height}${o.context.sampleCount > 1 ? ' x' + o.context.sampleCount : ''}`,
      shadow:
        o.material.name === 'ShadowMaterial' ||
        !!o.material.isShadowPassMaterial ||
        o.context.width === o.context.height,
      name: q.name || q.parent?.name || o.material.name || q.geometry.type,
      mat: o.material.id,
      tris: (Math.min(n, range) / 3) * inst,
      verts: points(o.geometry) * inst,
      looks: (frag.match(/\btexture(Lod|Bias|Grad)?\(/g) ?? []).length,
      glsl: frag.length,
      vglsl: (state.vertexShader ?? '').length,
    });
    return was.call(this, o, info);
  };
  g.draw();
  B.draw = was;
  return draws;
}
const s = await createServer({ root, server: { port: 0, hmr: false, ws: false, watch: null }, logLevel: 'error' });
await s.listen();
const b = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-precise-memory-info',
  ],
});
const mb = (n) => (n / 1048576).toFixed(1),
  k = (n) => Math.round(n / 1000);
for (const area of places) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('ERROR', String(e.stack).slice(0, 500)));
  await p.addInitScript(watchGL);
  const t0 = Date.now();
  await p.goto(
    `http://127.0.0.1:${s.httpServer.address().port}/world.html?still&dpr=1&area=${area}&at=${opt.at ?? '0,0.5'}${opt.size1 ? `&size=${opt.size1}` : ''}`,
  );
  await p.waitForFunction(() => window.__g?.ready || window.__g?.error, null, { timeout: 100000 });
  const ready = Date.now() - t0;
  await p.evaluate(
    (keys) => {
      const g = window.__g,
        K = {
          r: { x: 1 },
          l: { x: -1 },
          d: { squash: true, y: -1 },
          j: { jump: true },
          s: { squash: true },
          t: { throw: true },
          c: { call: true },
        };
      g.draw();
      for (const q of keys.split(/\s+/).filter(Boolean)) {
        const [, a, n] = q.match(/^([a-z+]*)([\d.]+)$/);
        g.run(
          Number(n),
          Object.assign(
            {},
            ...a
              .split('+')
              .filter(Boolean)
              .map((c) => K[c]),
          ),
        );
      }
      g.draw();
    },
    String(opt.keys ?? ''),
  );
  const D = await p.evaluate(onePicture),
    cpu = await p.evaluate(async () => {
      const g = window.__g,
        t = [0, 0],
        N = 48;
      g.run(0.5, { x: 1 });
      const sent = window.__gl.sent;
      for (let i = 0; i < N; i++) {
        const a = performance.now();
        g.run(1 / 24, { x: i < 24 ? 1 : -1 });
        const b = performance.now();
        if (i % 12 === 0) g.draw();
        t[0] += b - a;
        t[1] += i % 12 === 0 ? performance.now() - b : 0;
      }
      const G = window.__gl,
        sum = (m) => [...m.values()].reduce((x, y) => x + y, 0);
      return {
        run: t[0] / N,
        draw: t[1] / 4,
        sent: (G.sent - sent) / 4,
        tex: sum(G.tex),
        rb: sum(G.rb),
        buf: sum(G.buf),
        programs: G.programs,
      };
    }),
    pass = new Map();
  for (const d of D) {
    const key = d.pass + (d.shadow ? ' shadow' : ''),
      q = pass.get(key) ?? { draws: 0, tris: 0, verts: 0 };
    q.draws++;
    q.tris += d.tris;
    q.verts += d.verts;
    pass.set(key, q);
  }
  console.log(
    `\n${area}: ready ${ready} ms; ours ${cpu.run.toFixed(2)} ms/frame, three ${cpu.draw.toFixed(1)}; sent ${k(cpu.sent)} kB/frame; textures ${mb(cpu.tex)} MB, targets ${mb(cpu.rb)}, buffers ${mb(cpu.buf)}; ${cpu.programs} programs`,
  );
  for (const [n, q] of pass)
    console.log(
      `  ${n.padEnd(22)} ${String(q.draws).padStart(3)} draws ${String(k(q.tris)).padStart(5)}k tris ${String(k(q.verts)).padStart(5)}k verts`,
    );
  if (opt.by)
    for (const d of D.filter((d) => d.tris > 2).sort((x, y) => y.tris - x.tris))
      console.log(
        `    ${d.shadow ? 'S' : ' '} ${String(k(d.tris)).padStart(4)}k tris ${String(k(d.verts)).padStart(4)}k verts  ${String(d.looks).padStart(3)} looks  ${String(k(d.glsl)).padStart(3)}k glsl  m${d.mat} ${d.name}`,
      );
  await p.close();
}
await b.close();
await s.close();
process.exit(0);
