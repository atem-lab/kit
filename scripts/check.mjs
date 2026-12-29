#!/usr/bin/env node
// The kit's checks (scripts/check.html, listed in the README): the modules load; each .d.ts declares the names its
// module exports; the backdrops, the agent and the mark draw what they should and hold up. Then every check again on the
// small files a page downloads (dist/min, scripts/build.mjs), named `min: …`. Pictures go to dist/check/.
//   npm run check                     (builds first; exit 1 on any failure)
import { readFile, readdir, stat, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { root, runPage } from './chrome.mjs';

const { results, shots, exports } = await runPage('scripts/check.html', { budget: 60000 });
if (!existsSync(join(root, 'dist/min/src'))) results['the small files are built'] = 'dist/min/src is missing: run npm run build';
else for (const [k, v] of Object.entries((await runPage('dist/min/scripts/check.html', { budget: 60000 })).results)) results[`min: ${k}`] = v;

// The .d.ts files declare what the modules export (values only: consts, functions, re-exports).
for (const [m, names] of Object.entries(exports)) {
  const dts = await readFile(join(root, 'src', `${m}.d.ts`), 'utf8');
  const declared = new Set();
  for (const [, n] of dts.matchAll(/export (?:const|function|let) (\w+)/g)) declared.add(n);
  for (const [, list] of dts.matchAll(/export \{([^}]+)\} from/g)) for (const n of list.split(',')) declared.add(n.trim().split(' as ').pop());
  const missing = names.filter((n) => !declared.has(n)), extra = [...declared].filter((n) => !names.includes(n));
  results[`${m}.d.ts matches ${m}.js`] = !missing.length && !extra.length ? true : `undeclared: ${missing.join(', ') || '-'}; declared but not exported: ${extra.join(', ') || '-'}`;
}

// What a page downloads: each module made small (dist/min/src), and all the fonts, within a budget of bytes (raised on
// purpose, never by drift). v0.17.0: the small files, 67 KB for the nine where src/ is 157 KB.
// v0.18.0: carve + 1.5 KB, what North Star needs of its backdrop (an outside clock, onFrame, the mask, no field, a font, the
// slow machine's way).
// Out of view: field + 0.95 KB (where the canvas is, and a backdrop's time through its rests), agent + 0.3 KB (the same for a
// living one's frames, which molten shares).
const BUDGET = {
  'dist/min/src/field.js': 18000, 'dist/min/src/obsidian.js': 9100, 'dist/min/src/ascii.js': 8000, 'dist/min/src/carve.js': 12900,
  'dist/min/src/molten.js': 10200, 'dist/min/src/mark.js': 5700, 'dist/min/src/name.js': 1200, 'dist/min/src/pass.js': 3600, 'dist/min/src/agent.js': 4200,
  'dist/min/src/tokens.js': 800,
};
const FONTS_BUDGET = 293000; // v0.16.0: + Plus Jakarta Sans (the name), 49 KB in two files
for (const [file, max] of Object.entries(BUDGET)) {
  const size = existsSync(join(root, file)) ? (await stat(join(root, file))).size : Infinity;
  results[`bytes: ${file} within ${max}`] = size <= max ? true : `${size} bytes`;
}
const fonts = (await readdir(join(root, 'fonts'))).filter((f) => f.endsWith('.woff2'));
let fontBytes = 0;
for (const f of fonts) fontBytes += (await stat(join(root, 'fonts', f))).size;
results[`bytes: the fonts within ${FONTS_BUDGET}`] = fontBytes <= FONTS_BUDGET ? true : `${fontBytes} bytes in ${fonts.length} files`;

const out = join(root, 'dist/check');
await rm(out, { recursive: true, force: true }); // pictures of checks that are gone go too
await mkdir(out, { recursive: true });
for (const [name, b64] of Object.entries(shots)) await writeFile(join(out, name), Buffer.from(b64, 'base64'));

let failed = 0;
for (const [name, r] of Object.entries(results)) {
  if (r === true) console.log(`  ok    ${name}`);
  // A check that can't run here says why; in CI (which has every font and WebGL) that is a failure.
  else if (r && r.skip && !process.env.CI) console.log(`  skip  ${name}: ${r.skip}`);
  else if (r && r.skip) { failed++; console.log(`  FAIL  ${name}\n        skipped in CI: ${r.skip}`); }
  else { failed++; console.log(`  FAIL  ${name}\n        ${String(r).split('\n')[0]}`); }
}
console.log(`\n${Object.keys(results).length - failed} passed, ${failed} failed; pictures in ${out}`);
process.exit(failed ? 1 : 0);
