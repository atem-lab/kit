#!/usr/bin/env node
// The kit's checks (scripts/check.html, listed in the README): the modules load; each .d.ts declares the names its
// module exports; the backdrops, the agent and the mark draw what they should and hold up. Then every check again on the
// small files a page downloads (dist/min, scripts/build.mjs), named `min: …`. Pictures go to dist/check/.
//   npm run check                     (builds first; exit 1 on any failure)
//   npm run check -- source           one part alone: every check on src/, the .d.ts names, the fonts' bytes, the pictures
//   npm run check -- small            the other: every `min: …` check and the small files' bytes (dist/check/ left as it is)
// Each check is in one part and only one, so the two add up to the whole; CI runs them on a machine each.
import { readFile, readdir, stat, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { root, runPage } from './chrome.mjs';

const PARTS = ['source', 'small'];
const args = process.argv.slice(2);
if (args.length > 1 || (args.length && !PARTS.includes(args[0]))) {
  console.error(`check: no such part: ${args.join(' ')} (${PARTS.join(' or ')}, or nothing for both)`);
  process.exit(1);
}
const source = args[0] !== 'small', small = args[0] !== 'source';

// Virtual time, which costs none: the checks use about 61 s of it, and a page that hangs still ends.
const BUDGET_MS = 90000;
const { results, shots, exports } = source ? await runPage('scripts/check.html', { budget: BUDGET_MS }) : { results: {}, shots: {}, exports: {} };
if (small && !existsSync(join(root, 'dist/min/src'))) results['the small files are built'] = 'dist/min/src is missing: run npm run build';
else if (small) for (const [k, v] of Object.entries((await runPage('dist/min/scripts/check.html', { budget: BUDGET_MS })).results)) results[`min: ${k}`] = v;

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
// The backoffice's mark (its own wave, a label in ATEM's face, no blinking cursor): mark + 0.35 KB, tokens + 0.15 KB.
// The name's cursor writes and takes its colour as a drop in water: name + 0.4 KB, and drop.js, its own module.
const BUDGET = {
  'dist/min/src/field.js': 18000, 'dist/min/src/obsidian.js': 9100, 'dist/min/src/ascii.js': 8000, 'dist/min/src/carve.js': 12900,
  'dist/min/src/molten.js': 10200, 'dist/min/src/mark.js': 5800, 'dist/min/src/name.js': 1600, 'dist/min/src/drop.js': 4600, 'dist/min/src/pass.js': 3600, 'dist/min/src/agent.js': 4200,
  'dist/min/src/tokens.js': 900, 'dist/min/src/errors.js': 2500,
};
const FONTS_BUDGET = 293000; // v0.16.0: + Plus Jakarta Sans (the name), 49 KB in two files
if (small) for (const [file, max] of Object.entries(BUDGET)) {
  const size = existsSync(join(root, file)) ? (await stat(join(root, file))).size : Infinity;
  results[`bytes: ${file} within ${max}`] = size <= max ? true : `${size} bytes`;
}
if (source) {
  const fonts = (await readdir(join(root, 'fonts'))).filter((f) => f.endsWith('.woff2'));
  let fontBytes = 0;
  for (const f of fonts) fontBytes += (await stat(join(root, 'fonts', f))).size;
  results[`bytes: the fonts within ${FONTS_BUDGET}`] = fontBytes <= FONTS_BUDGET ? true : `${fontBytes} bytes in ${fonts.length} files`;
}

// The pictures are src/'s: the small part draws the same and keeps none, so it leaves the folder alone.
const out = join(root, 'dist/check');
if (source) {
  await rm(out, { recursive: true, force: true }); // pictures of checks that are gone go too
  await mkdir(out, { recursive: true });
  for (const [name, b64] of Object.entries(shots)) await writeFile(join(out, name), Buffer.from(b64, 'base64'));
}

let failed = 0;
for (const [name, r] of Object.entries(results)) {
  if (r === true) console.log(`  ok    ${name}`);
  // A check that can't run here says why; in CI (which has every font and WebGL) that is a failure.
  else if (r && r.skip && !process.env.CI) console.log(`  skip  ${name}: ${r.skip}`);
  else if (r && r.skip) { failed++; console.log(`  FAIL  ${name}\n        skipped in CI: ${r.skip}`); }
  else { failed++; console.log(`  FAIL  ${name}\n        ${String(r).split('\n')[0]}`); }
}
console.log(`\n${Object.keys(results).length - failed} passed, ${failed} failed${source ? `; pictures in ${out}` : ''}`);
process.exit(failed ? 1 : 0);
