// What the type check does not see:
//   1. names that do not exist, in the files that opt out of types (// @ts-nocheck)
//   2. names that nobody uses
//   3. imports against the grain: who may use whom is written in LAYERS (docs/architecture.md)
//   4. files that need each other in a circle (types may)
//   5. files the game never reaches
// Part of `npm run check`.
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)),
  /** Each folder of src/, and the folders it may import from. */
  LAYERS = {
    core: [],
    rules: ['core'],
    audio: ['core'],
    input: ['core'],
    render: ['core', 'rules'],
    hero: ['core', 'rules', 'render'],
    journey: ['core', 'rules', 'audio', 'input', 'render', 'hero'],
  },
  code = (dir) =>
    readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && /\.(ts|js|mjs)$/.test(f.name))
      .map((f) => relative(root, join(f.parentPath, f.name)));
let bad = 0;
const complain = (text) => {
  bad++;
  console.log(text);
};

for (const file of code('src')) {
  const layer = file.split('/')[1];
  for (const [, to] of readFileSync(join(root, file), 'utf8').matchAll(/(?:from|import\(?) ?'(\.[^']+)'/g)) {
    const other = normalize(join(file, '..', to)).split('/')[1];
    if (LAYERS[layer] && other !== layer && !LAYERS[layer].includes(other))
      complain(`${file}: ${layer}/ may not use ${other}/ (${to})`);
  }
}

/** What a file imports; `types`: with what it needs only for its types. */
const needs = (file, types = false) =>
  [
    ...readFileSync(join(root, file), 'utf8').matchAll(
      /^(?:import|export)( type)?[^;']*? from '(\.[^']+)'|\bimport\('(\.[^']+)'\)|^import '(\.[^']+)'/gm,
    ),
  ]
    .filter((m) => types || !m[1])
    .map((m) => normalize(join(file, '..', m[2] ?? m[3] ?? m[4])))
    .map((to) => [to, `${to}.ts`, `${to}.js`, `${to}/index.ts`].find((f) => known.has(f)))
    .filter(Boolean);
const known = new Set(code('src')),
  done = new Set(),
  visit = (file, path = []) => {
    if (path.includes(file)) return complain(`in a circle: ${[...path.slice(path.indexOf(file)), file].join(' > ')}`);
    if (done.has(file)) return;
    for (const to of needs(file)) visit(to, [...path, file]);
    done.add(file);
  };
visit('src/journey/main.ts');
const used = new Set();
(function use(file) {
  if (used.has(file)) return;
  used.add(file);
  needs(file, true).forEach(use);
})('src/journey/main.ts');
/** Opened by a tool only. */
const TOOLS_ONLY = ['src/journey/life/yard.ts', 'src/files.d.ts'];
for (const file of known)
  if (!used.has(file) && !TOOLS_ONLY.includes(file)) complain(`${file}: the game never reaches it`);

const copy = mkdtempSync(join(tmpdir(), 'names-'));
for (const f of ['src', 'tests', 'tsconfig.json']) cpSync(join(root, f), join(copy, f), { recursive: true });
symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
for (const f of code('src')) {
  const text = readFileSync(join(copy, f), 'utf8');
  if (text.includes('// @ts-nocheck')) writeFileSync(join(copy, f), text.replace('// @ts-nocheck', '//'));
}
try {
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['--noEmit', '--noUnusedLocals', '--checkJs'], {
    cwd: copy,
    encoding: 'utf8',
  });
} catch (e) {
  // twice declared, not there, not exported, not found, did you mean; never used
  for (const line of e.stdout.split('\n'))
    if (/error TS(2300|2304|2305|2307|2440|2451|2459|2552|2614|2724|6133|6192|6196|6198|6199|18004):/.test(line))
      complain(line);
}
rmSync(copy, { recursive: true });
process.exit(bad ? 1 : 0);
