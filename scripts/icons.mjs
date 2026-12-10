#!/usr/bin/env node
// Renders every product's icons and link previews with mark.js in headless Chrome and writes them to a folder:
//   node scripts/icons.mjs [out-dir]          (default: dist/icons)
// For each product (ATEM at the root, the others in their slug's folder): favicon.svg, favicon.ico (16, 32, 48),
// favicon-16/32/48.png, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png,
// logo.png and logo-light.png (the name with the colour cursor, on nothing), logo-on-black.png and logo-on-white.png
// (the same on a ground with a margin), og.png. Chrome: CHROME=/path/to/chrome, else the usual install places.
// Each file is drawn by mark.js, so changing the mark there and running this is all a new icon takes.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { root, runPage } from './chrome.mjs';

const out = resolve(process.argv[2] || join(root, 'dist/icons'));
const files = await runPage('scripts/icons.html');
if (files.error) { console.error(`icons: ${files.error}`); process.exit(1); }

for (const [name, b64] of Object.entries(files)) {
  const p = join(out, name);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, Buffer.from(b64, 'base64'));
}
// favicon.ico: the 16, 32 and 48 PNGs inside one ICO.
for (const dir of new Set(Object.keys(files).map((n) => dirname(n)))) {
  const parts = await Promise.all([16, 32, 48].map(async (s) => [s, await readFile(join(out, dir, `favicon-${s}.png`))]));
  const header = Buffer.alloc(6 + 16 * parts.length);
  header.writeUInt16LE(1, 2); header.writeUInt16LE(parts.length, 4);
  let offset = header.length;
  parts.forEach(([s, b], i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(s, e); header.writeUInt8(s, e + 1); header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(b.length, e + 8); header.writeUInt32LE(offset, e + 12); offset += b.length;
  });
  await writeFile(join(out, dir, 'favicon.ico'), Buffer.concat([header, ...parts.map(([, b]) => b)]));
}
console.log(`${Object.keys(files).length} files and the ICOs in ${out}`);
