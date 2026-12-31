// Serves the kit's folder and loads one of its pages in headless Chrome; the page puts its results, as JSON, in
// <pre id="out">. Used by icons.mjs and check.mjs. Chrome: CHROME=/path/to/chrome, else the usual install places.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { dirname, join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// The request's path, or one with a NUL for one that doesn't decode (%zz): answered 403 as outside the folder.
const decoded = (url) => { try { return decodeURIComponent(new URL(url, 'http://x').pathname); } catch { return '\0'; } };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

export function findChrome() {
  const chrome = process.env.CHROME || [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find(existsSync);
  if (!chrome) throw new Error('Chrome not found: set CHROME.');
  return chrome;
}

// A static server for the kit's folder on 127.0.0.1 (port 0: any free one); a folder's path serves its `index`.
export function serve(port, { index } = {}) {
  const server = createServer(async (req, res) => {
    let path = join(root, decoded(req.url));
    if (path.includes('\0') || (path !== root && !path.startsWith(root + sep))) { res.writeHead(403).end(); return; }
    if (index && path.endsWith(sep)) path = join(path, index);
    let body;
    try { body = await readFile(path); } catch { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)));
}

export async function runPage(page, { budget = 8000 } = {}) {
  const server = await serve(0);
  const url = `http://127.0.0.1:${server.address().port}/${page}`;
  // On Linux (CI) there is no GPU: WebGL runs on SwiftShader.
  // SWIFTSHADER=1 does the same anywhere, to see what CI will see.
  const soft = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const linux = process.platform === 'linux' ? ['--no-sandbox', ...soft] : process.env.SWIFTSHADER ? soft : [];
  try {
    const dom = await new Promise((ok, fail) => execFile(findChrome(),
      ['--headless=new', ...linux, '--window-size=1200,900', `--virtual-time-budget=${budget}`, '--dump-dom', url],
      { maxBuffer: 64 * 1024 * 1024, timeout: 180000 }, 
      // (its page done, a Chrome that fails as it closes has done its work: a loaded machine, a display gone to sleep)
      (err, stdout) => (err && !/<pre id="out">\{[\s\S]*\}<\/pre>/.test(stdout || '') ? fail(err) : ok(stdout))));
    const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
    if (!m || m[1].startsWith('pending')) throw new Error(`${page} did not finish (${m ? m[1] : 'no output'}).`);
    const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    return JSON.parse(unescape(m[1]));
  } finally {
    server.close();
  }
}
