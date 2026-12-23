import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const three = fileURLToPath(new URL('./node_modules/three', import.meta.url)); // one three.js, whoever asks
/** `import bytes from './x.bin'` gives a Uint8Array, packed into the script. */
const bin = (): Plugin => ({
  name: 'bin',
  enforce: 'pre',
  load(id) {
    if (id.endsWith('.bin'))
      return `const s=atob("${readFileSync(id).toString('base64')}"),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);export default a;`;
  },
});
/** PAGE: which game to build (tools/build.mjs). Everything goes into one script, because the pages have to work from a single file. */
export default defineConfig({
  base: './',
  resolve: {
    alias: [
      { find: /^three$/, replacement: three + '/build/three.webgpu.js' },
      { find: 'three/webgpu', replacement: three + '/build/three.webgpu.js' },
      { find: 'three/tsl', replacement: three + '/build/three.tsl.js' },
    ],
  },
  plugins: [bin()],
  cacheDir: '.vite',
  build: {
    rolldownOptions: { input: process.env.PAGE ?? 'index.html', output: { codeSplitting: false } },
    target: 'es2022',
    assetsInlineLimit: 1e8,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 9000,
    modulePreload: false,
  },
  server: { host: '127.0.0.1' },
});
