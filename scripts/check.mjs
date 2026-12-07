#!/usr/bin/env node
// The kit's checks (scripts/check.html, listed in the README): the modules load; each .d.ts declares the names its
// module exports; the backdrop, the agent and the mark draw what they should and hold up. Pictures go to dist/check/.
//   node scripts/check.mjs            (exit 1 on any failure)
import { readFile, readdir, stat, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { root, runPage } from './chrome.mjs';

const { results, shots, exports } = await runPage('scripts/check.html', { budget: 60000 });

// The .d.ts files declare what the modules export (values only: consts, functions, re-exports).
for (const [m, names] of Object.entries(exports)) {
  const dts = await readFile(join(root, 'src', `${m}.d.ts`), 'utf8');
  const declared = new Set();
  for (const [, n] of dts.matchAll(/export (?:const|function|let) (\w+)/g)) declared.add(n);
  for (const [, list] of dts.matchAll(/export \{([^}]+)\} from/g)) for (const n of list.split(',')) declared.add(n.trim().split(' as ').pop());
  const missing = names.filter((n) => !declared.has(n)), extra = [...declared].filter((n) => !names.includes(n));
  results[`${m}.d.ts matches ${m}.js`] = !missing.length && !extra.length ? true : `undeclared: ${missing.join(', ') || '-'}; declared but not exported: ${extra.join(', ') || '-'}`;
}

// What a page downloads: each module, and all the fonts, within a budget of bytes (raised on purpose, never by drift).
const BUDGET = {
  'src/field.js': 41000, 'src/obsidian.js': 21500, 'src/backdrop.js': 20000, 'src/carve.js': 24000, 'src/molten.js': 17000,
  'src/mark.js': 13000, 'src/pass.js': 10500, 'src/agent.js': 9500, 'src/tokens.js': 2000,
};
const FONTS_BUDGET = 293000; // v0.16.0: + Plus Jakarta Sans (the name), 49 KB in two files
for (const [file, max] of Object.entries(BUDGET)) {
  const size = (await stat(join(root, file))).size;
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
