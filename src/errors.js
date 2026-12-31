// An app's own errors, told to ATEM's server with everything personal left out: what kind of error, where in our code,
// in which version, on which page. Never the message (it can carry what somebody typed), never an address, a person or
// a number for one. Any app takes it: a page (`watch`), a server's function (`guard`), a framework's own hook
// (`report`). Without JavaScript, the same few words posted to the same address do (docs/errors.md).
//   const { watch } = errors({ app: 'atem-lab.com', version: 'a1b2c3d', page: () => (PAGES.includes(location.pathname) ? location.pathname : '') });
//   watch();

/** In a page's <head>, before any other script: keeps what goes wrong until watch() has loaded and takes it over. */
export const EARLY = "(function(q,h){h=q.hear=function(e){q.length<9&&q.push(e)};addEventListener('error',h);addEventListener('unhandledrejection',h)})(self.atemErrors=[])";

// All that is ATEM's own in this file: where its server listens (`to` is another).
const HOME = 'https://api.atem-lab.com/error';
const FRAMES = 5, AGAIN = 60000, MOST = 20;
const CODE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
// Chrome and Node: "  at name (file:1:2)" or "  at file:1:2". Firefox and Safari: "name@file:1:2".
const FRAME = /(?:^\s*at\s(?:.*\s)?\(?|@)((?:[a-z][\w+.-]*:\/\/|\/)\S*?):(\d+):(\d+)\)?$/i;

// A file of ours by its path under `own`; '' for anyone else's (a browser extension's, Node's). Code that stands in the
// page itself has the page's address, which can name somebody's work: it is called "page" and nothing more.
function ours(file, own) {
  const plain = (s) => s.replace(/^file:\/\//, '');
  const at = plain(file).replace(/[?#].*$/, ''), root = own.map(plain).find((o) => at.startsWith(o));
  if (root === undefined) return '';
  const path = '/' + at.slice(root.length).replace(/^\/+/, '');
  // In the letters the server takes, and no longer than it takes: one file's odd name must not lose the whole report.
  return CODE.test(path) ? path.replace(/[^\w@.()[\]+~/-]/g, '_').replace(/^\/.*(?=.{149}$)/, '/') : 'page';
}

/** What is told of an error: its kind and where in our own code it came from, innermost first. `event` is the browser's, for an error without a stack. */
export function strip(error, own, event) {
  const is = error !== null && typeof error === 'object';
  const name = is && typeof error.name === 'string' ? error.name : '';
  const at = [];
  const add = (file, line, col) => {
    const f = ours(file, own), last = at[at.length - 1];
    if (f && at.length < FRAMES && !(last && last.file === f && last.line === line && last.col === col)) at.push({ file: f, line, col });
  };
  if (is && typeof error.stack === 'string') {
    // Chrome and Node put `Name: message` at the top of the stack: out first, so that nothing in it is read as a place.
    // (Only there: a short message can stand in a file's name too.)
    const said = typeof error.message === 'string' ? error.message : '', top = said ? error.stack.indexOf(said) : -1;
    const head = top === 0 || (top > 0 && /^[^\n@]*: $/.test(error.stack.slice(0, top)));
    for (const l of (head ? error.stack.slice(top + said.length) : error.stack).split('\n')) { const m = FRAME.exec(l.trimEnd()); if (m) add(m[1], +m[2], +m[3]); }
  }
  if (!at.length && event && event.filename) add(event.filename, event.lineno || 0, event.colno || 0);
  return { kind: /^[A-Za-z]\w{0,39}$/.test(name) ? name : is ? 'Error' : 'Thrown', at };
}

/** One app's errors. `report` tells of one, `watch` of every one a page doesn't catch, `guard` of what a server's function throws (and throws it on). None of them ever throws by itself. */
export function errors({ app, version = '', to = HOME, where = typeof document === 'undefined' && typeof importScripts === 'undefined' ? 'server' : 'browser', own = typeof location === 'undefined' ? [] : [location.origin + '/'], page = '', send }) {
  const told = new Map();
  version = String(version).replace(/[^\w.:+-]/g, '-').slice(0, 40);
  const post = send || ((r) => fetch(`${to}/${app}`, {
    // Plain text and no-cors: the browser asks nobody's leave first. No cookies, and of the address only the site.
    method: 'POST', body: JSON.stringify(r), mode: 'no-cors', credentials: 'omit', referrerPolicy: 'origin', keepalive: true,
    signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined,
  }));
  async function tell(error, event, sure) {
    try {
      const { kind, at } = strip(error, own, event);
      if (!at.length && !sure) return; // nobody asked, and nothing of ours in it: an extension's
      // The same one again within a minute is not told again, nor more than MOST different ones: a loop is one error.
      const now = Date.now(), key = JSON.stringify([kind, at[0]]);
      for (const [k, t] of told) if (now - t >= AGAIN) told.delete(k);
      if (told.has(key) || told.size >= MOST) return;
      told.set(key, now);
      await post({ v: 1, where, kind, at, version, page: String(typeof page === 'function' ? page() : page) });
    } catch { /* telling of an error must never make another */ }
  }
  const report = (error) => tell(error, null, true);
  return {
    report,
    guard: (fn) => async function (...args) { try { return await fn.apply(this, args); } catch (e) { await report(e); throw e; } },
    watch(target = globalThis) {
      // The browser's own notice that a size changed again while it was being told of: nothing broke, and no error comes with it.
      const notice = (e) => e.type === 'error' && !e.error && /^ResizeObserver loop/.test(e.message);
      const hear = (e) => { if (!notice(e)) tell(e.type === 'unhandledrejection' ? e.reason : e.error, e); };
      const early = target.atemErrors;
      const both = (what, f) => { for (const t of ['error', 'unhandledrejection']) target[what](t, f); };
      both('addEventListener', hear);
      if (early && early.hear) { both('removeEventListener', early.hear); early.splice(0).forEach(hear); }
      return () => both('removeEventListener', hear);
    },
  };
}
