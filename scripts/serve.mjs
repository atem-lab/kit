#!/usr/bin/env node
// A static server for the kit's folder, for demo.html: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// The request's path, or one with a NUL for one that doesn't decode (%zz): answered 403 as outside the folder.
const decoded = (url) => { try { return decodeURIComponent(new URL(url, 'http://x').pathname); } catch { return '\0'; } };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const port = +process.argv[2] || 5460;
createServer(async (req, res) => {
  let path = join(root, decoded(req.url));
  if (path.includes('\0') || (path !== root && !path.startsWith(root + sep))) { res.writeHead(403).end(); return; }
  if (path.endsWith('/')) path = join(path, 'demo.html');
  let body;
  try { body = await readFile(path); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
