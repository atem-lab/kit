#!/usr/bin/env node
// Writes the cursor's pictures into src/name.css, as mark.js draws them now (faviconSvg, the cursor's 8 × 16 only): run it
// after a change to a cursor's colours. The checks fail while name.css holds old ones.
//   npm run name-css
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { faviconSvg, products } from '../src/mark.js';

/** name.css's text with its `--cursor` lines written anew. */
export async function nameCss(css) {
  for (const p of Object.keys(products)) {
    const svg = faviconSvg(p).replace('viewBox="0 0 16 16"', 'viewBox="4 0 8 16" preserveAspectRatio="none"');
    const start = `.name${p === 'atem' ? '' : `[data-of=${p}]`} { --cursor: `, at = css.indexOf(`\n${start}`) + 1;
    if (!at) throw new Error(`name.css has no line "${start}"`);
    css = css.slice(0, at) + `${start}url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}"); }` + css.slice(css.indexOf('\n', at));
  }
  return css;
}

const file = fileURLToPath(new URL('../src/name.css', import.meta.url));
if (process.argv[1] === fileURLToPath(import.meta.url)) await writeFile(file, await nameCss(await readFile(file, 'utf8')));
