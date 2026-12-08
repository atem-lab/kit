#!/usr/bin/env node
// What a page downloads: each module of src/ made small, in dist/min/src/ under the same names (they import each other
// as they are, so the folder works on its own). esbuild takes out the JS comments and spaces; then the shaders, which
// are text inside the JS and which no minifier reads, lose their comments and the spaces at the start of their lines.
// src/ stays as it is, to read and to import with a bundler; the release ships dist/min/src as min.zip, and
// atem-lab.com serves it. For the checks, dist/min also gets what scripts/check.html loads beside src/ (the fonts, the
// demo, the checks themselves), so `npm run check` runs every check on the small files too.
//   node scripts/build.mjs
import { transform } from 'esbuild';
import { readFile, writeFile, readdir, mkdir, rm, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './chrome.mjs';

const out = join(root, 'dist/min');
await rm(out, { recursive: true, force: true });
await mkdir(join(out, 'src'), { recursive: true });

// In JS made small by esbuild: the text of each template literal (`…`, outside its ${…}) passed through `shader`; the
// rest as it is. Strings and regular expressions are stepped over, so a backtick or a // in them is never taken for one.
// A / right after one of these words starts a regular expression too (return /x/.test(s)).
const KEYWORD = /(?:^|[^\w$])(?:return|typeof|case|do|else|in|of|void|delete|new|throw|yield|await)\s*$/;
function templates(js, shader) {
  let o = '', i = 0, last = '';
  const depth = []; // for each template open: how many { are open in its ${ } (-1: in its text)
  while (i < js.length) {
    const c = js[i];
    const inText = depth.length && depth[depth.length - 1] === -1;
    if (inText) {
      // A template's text runs to its closing backtick or to a ${ (both outside an escape).
      let j = i, text = '';
      while (j < js.length) {
        if (js[j] === '\\') { text += js[j] + js[j + 1]; j += 2; continue; }
        if (js[j] === '`' || (js[j] === '$' && js[j + 1] === '{')) break;
        text += js[j++];
      }
      o += shader(text);
      if (js[j] === '`') { depth.pop(); o += '`'; i = j + 1; last = '`'; }
      else { depth[depth.length - 1] = 0; o += '${'; i = j + 2; last = '{'; }
      continue;
    }
    if (c === '`') { depth.push(-1); o += c; i++; continue; }
    if (c === '{' && depth.length) { depth[depth.length - 1]++; o += c; i++; last = c; continue; }
    if (c === '}' && depth.length) {
      if (depth[depth.length - 1] === 0) { depth[depth.length - 1] = -1; o += c; i++; continue; }
      depth[depth.length - 1]--; o += c; i++; last = c; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < js.length && js[j] !== c) j += js[j] === '\\' ? 2 : 1;
      o += js.slice(i, j + 1); i = j + 1; last = c; continue;
    }
    // A / where a value can't stand before it starts a regular expression (esbuild leaves no comments).
    if (c === '/' && (last === '' || '(,=:[!&|?{};+-*%<>~^'.includes(last) || KEYWORD.test(o))) {
      let j = i + 1, cls = false;
      while (j < js.length) {
        if (js[j] === '\\') { j += 2; continue; }
        if (js[j] === '[') cls = true; else if (js[j] === ']') cls = false; else if (js[j] === '/' && !cls) break;
        j++;
      }
      j++;
      while (/[a-z]/i.test(js[j] || '')) j++;
      o += js.slice(i, j); i = j; last = '/'; continue;
    }
    o += c; i++;
    if (!/\s/.test(c)) last = c;
  }
  return o;
}

// A shader's text, small: its // comments (to the end of the line) go, then the spaces at the start and end of each
// line, then empty lines. A line stays a line (a #define ends at its line's end). Only text that reads as a shader
// (it has `void main` or `precision`, or a GLSL function or uniform) is touched: other templates (SVG, CSS, messages)
// are left as they are.
const SHADERISH = /\b(void main|precision (high|medium|low)p|uniform |varying |vec[234]|float [a-zA-Z_]+\()/;
function shader(text) {
  if (!SHADERISH.test(text)) return text;
  return text
    .split('\n')
    .map((line) => line.replace(/(^|[^:])\/\/.*$/, '$1').trim())
    .filter((line, k, all) => line !== '' || k === all.length - 1)
    .join('\n');
}

const files = (await readdir(join(root, 'src'))).filter((f) => f.endsWith('.js'));
let before = 0, after = 0;
for (const f of files) {
  const src = await readFile(join(root, 'src', f), 'utf8');
  const { code } = await transform(src, { minify: true, format: 'esm', target: 'es2020', legalComments: 'none' });
  const small = templates(code, shader);
  await writeFile(join(out, 'src', f), small);
  before += src.length; after += small.length;
}
// The CSS and the types as they are (the CSS is small; the types aren't downloaded).
for (const f of (await readdir(join(root, 'src'))).filter((f) => !f.endsWith('.js'))) await cp(join(root, 'src', f), join(out, 'src', f));
// What the checks load beside src/.
await cp(join(root, 'fonts'), join(out, 'fonts'), { recursive: true });
await cp(join(root, 'scripts'), join(out, 'scripts'), { recursive: true });
await cp(join(root, 'demo.html'), join(out, 'demo.html'));
console.log(`build: ${files.length} modules, ${before} → ${after} bytes, in dist/min/src`);
