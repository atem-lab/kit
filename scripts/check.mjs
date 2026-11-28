#!/usr/bin/env node
// The kit's checks: every module loads in a browser; what each exports is what its .d.ts declares; the backdrop draws
// in both themes and with options of its own, and density does what it says; the agent draws in both themes; every
// product's favicon is right to the pixel; a still colour cursor holds still. Pictures go to dist/check/ to look at.
//   node scripts/check.mjs            (exit 1 on any failure)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root, runPage } from './chrome.mjs';

const { results, shots, exports } = await runPage('scripts/check.html', { budget: 15000 });

// The .d.ts files declare what the modules export (values only: consts, functions, re-exports).
for (const [m, names] of Object.entries(exports)) {
  const dts = await readFile(join(root, 'src', `${m}.d.ts`), 'utf8');
  const declared = new Set();
  for (const [, n] of dts.matchAll(/export (?:const|function|let) (\w+)/g)) declared.add(n);
  for (const [, list] of dts.matchAll(/export \{([^}]+)\} from/g)) for (const n of list.split(',')) declared.add(n.trim().split(' as ').pop());
  const missing = names.filter((n) => !declared.has(n)), extra = [...declared].filter((n) => !names.includes(n));
  results[`${m}.d.ts matches ${m}.js`] = !missing.length && !extra.length ? true : `undeclared: ${missing.join(', ') || '-'}; declared but not exported: ${extra.join(', ') || '-'}`;
}

const out = join(root, 'dist/check');
await mkdir(out, { recursive: true });
for (const [name, b64] of Object.entries(shots)) await writeFile(join(out, name), Buffer.from(b64, 'base64'));

let failed = 0;
for (const [name, r] of Object.entries(results)) {
  if (r === true) console.log(`  ok    ${name}`);
  else { failed++; console.log(`  FAIL  ${name}\n        ${String(r).split('\n')[0]}`); }
}
console.log(`\n${Object.keys(results).length - failed} passed, ${failed} failed; pictures in ${out}`);
process.exit(failed ? 1 : 0);
