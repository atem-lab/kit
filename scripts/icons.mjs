#!/usr/bin/env node
// Renders every product's icons and link previews with mark.js in headless Chrome and writes them to a folder:
//   node scripts/icons.mjs [out-dir]          (default: dist/icons)
// For each product (ATEM at the root, the others in their slug's folder): favicon.svg, favicon.ico (16, 32, 48),
// favicon-16/32/48.png, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png, icon-colour-512.png,
// og.png. Chrome: CHROME=/path/to/chrome, else the usual install places.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { dirname, join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || join(root, 'dist/icons'));
const chrome = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(existsSync);
if (!chrome) { console.error('Chrome not found: set CHROME.'); process.exit(1); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  let body;
  try { body = await readFile(path); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/scripts/icons.html`;

const dom = await new Promise((ok, fail) => execFile(chrome,
  ['--headless=new', '--virtual-time-budget=8000', '--dump-dom', url],
  { maxBuffer: 64 * 1024 * 1024, timeout: 120000 }, (err, stdout) => (err ? fail(err) : ok(stdout))));
server.close();

const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
if (!m || m[1] === 'pending') { console.error('The page did not finish rendering.'); process.exit(1); }
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const files = JSON.parse(unescape(m[1]));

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
