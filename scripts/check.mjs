#!/usr/bin/env node
// The kit's checks (scripts/check/, listed in docs/checks.md): the modules load; each .d.ts declares the names its module
// exports; the backdrops, the agent and the mark draw what they should and hold up; the repo says the same thing
// everywhere. Then every check again on the small files a page downloads (dist/min, scripts/build.mjs), named `min: …`.
// Pictures go to dist/check/. Each area has a page and a clock of its own (check.html?area=…), a few at a time.
//   npm run check                     (builds first; exit 1 on any failure)
//   npm run check -- source           one part alone: every check on src/, the .d.ts names, the repo, the fonts' bytes, the pictures
//   npm run check -- small            the other: every `min: …` check and the small files' bytes (dist/check/ left as it is)
//   npm run check -- carve agent      only these areas (with source or small before them, only there), and no pictures cleared
// Each check is in one part and only one, so the two add up to the whole; CI runs them on a machine each.
import { readFile, readdir, stat, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, runPage } from './chrome.mjs';
import { run as errorChecks } from './check/errors.mjs';
import { repo } from './check/repo.mjs';

const PARTS = ['source', 'small'], PAGES = ['carve', 'obsidian', 'view', 'ascii', 'mark', 'agent', 'look', 'pass'], AREAS = [...PAGES, 'errors', 'repo'];
const args = process.argv.slice(2), part = PARTS.includes(args[0]) ? args.shift() : '', unknown = args.filter((a) => !AREAS.includes(a));
if (unknown.length) {
  console.error(`check: no such part or area: ${unknown.join(' ')} (${PARTS.join(' or ')}; ${AREAS.join(', ')}; or nothing for all)`);
  process.exit(1);
}
const source = part !== 'small', small = part !== 'source', only = args.length > 0, wanted = (a) => !only || args.includes(a);

// The pages, AT_ONCE of them at a time (each is a Chrome; the longest first).
const AT_ONCE = 3, results = {}, shots = {}, exports = {}, jobs = [], found = [];
const built = existsSync(join(root, 'dist/min/src'));
if (small && !built) results['the small files are built'] = 'dist/min/src is missing: run npm run build';
for (const area of PAGES.filter(wanted)) {
  if (source) jobs.push([area, '', 'scripts/check.html']);
  if (small && built) jobs.push([area, 'min: ', 'dist/min/scripts/check.html']);
}
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job; (job = jobs.shift());) {
    const [area, pre, page] = job;
    let got;
    // (virtual time costs none; a page that hangs still ends)
    try { got = await runPage(`${page}?area=${area}`, { budget: 60000 }); } catch (e) { got = { results: { [`${area}: its checks end`]: String(e.message || e).split('\n')[0] }, shots: {}, exports: {} }; }
    found.push([PAGES.indexOf(area), pre, got]);
  }
}));
for (const [, pre, got] of found.sort((a, b) => a[1].length - b[1].length || a[0] - b[0])) {
  for (const [k, v] of Object.entries(got.results)) results[pre + k] = v;
  if (!pre) { Object.assign(shots, got.shots); Object.assign(exports, got.exports); }
}
if (wanted('errors')) for (const [pre, dir] of [...(source ? [['', 'src']] : []), ...(small && built ? [['min: ', 'dist/min/src']] : [])]) {
  for (const [k, v] of Object.entries(await errorChecks(pathToFileURL(join(root, dir, 'errors.js')).href))) results[pre + k] = v;
}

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
// v0.23.0: giving way whole, a background of one's own and rests in carve + 0.3 KB; the pass from the keyboard and to a
// #place + 0.45 KB; what a living agent is, shared, agent + 0.1 KB (molten - 1 KB); name.css, without its comments.
// The name's cursor writes and takes its colour as a drop in water: name + 0.4 KB, and drop.js, its own module.
const BUDGET = {
  'dist/min/src/field.js': 18000, 'dist/min/src/obsidian.js': 9100, 'dist/min/src/ascii.js': 8000, 'dist/min/src/carve.js': 13250,
  'dist/min/src/molten.js': 9150, 'dist/min/src/mark.js': 5800, 'dist/min/src/name.js': 1600, 'dist/min/src/drop.js': 4600, 'dist/min/src/pass.js': 3950, 'dist/min/src/agent.js': 4300,
  'dist/min/src/tokens.js': 900, 'dist/min/src/errors.js': 2600, 'dist/min/src/name.css': 11500,
};
const FONTS_BUDGET = 308500; // v0.16.0: + Plus Jakarta Sans (the name), 49 KB in two files; v0.23.0: + JetBrains Mono's Latin Extended (ğ, ş, İ), 15 KB, fetched only by a page that uses one
if (source && wanted('repo')) Object.assign(results, await repo(root, Object.keys(BUDGET)));
if (small && !only) for (const [file, max] of Object.entries(BUDGET)) {
  const size = existsSync(join(root, file)) ? (await stat(join(root, file))).size : Infinity;
  results[`bytes: ${file} within ${max}`] = size <= max ? true : `${size} bytes`;
}
if (source && !only) {
  const fonts = (await readdir(join(root, 'fonts'))).filter((f) => f.endsWith('.woff2'));
  let fontBytes = 0;
  for (const f of fonts) fontBytes += (await stat(join(root, 'fonts', f))).size;
  results[`bytes: the fonts within ${FONTS_BUDGET}`] = fontBytes <= FONTS_BUDGET ? true : `${fontBytes} bytes in ${fonts.length} files`;
}

// The pictures are src/'s: the small part draws the same and keeps none, so it leaves the folder alone.
const out = join(root, 'dist/check');
if (source) {
  if (!only) await rm(out, { recursive: true, force: true }); // pictures of checks that are gone go too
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
