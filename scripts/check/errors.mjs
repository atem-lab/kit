// Errors (src/errors.js), in plain Node: what is told, and above all what isn't. What needs a page is in pass.js.
// run(url): every check on that module (src/'s, or the small one), { name: true or a reason }.

/** What the backoffice's server takes of a report (its server/errors.ts): anything else is refused whole. */
const FILE = /^(?:page|\/[\w@.()[\]+~/-]{1,150}\.\w{1,5})$/, VERSION = /^[\w.:+-]{0,40}$/;
const taken = (r) => r.v === 1 && /^[A-Za-z]\w{0,39}$/.test(r.kind) && r.at.length <= 5 && r.at.every((p) => FILE.test(p.file)) && VERSION.test(r.version);

export async function run(url) {
  const { errors, strip, EARLY } = await import(url), results = {};
  const check = async (name, fn) => { try { results[name] = await fn(); } catch (e) { results[name] = String(e && e.stack || e); } };
  const OWN = ['https://a.test/'];
  const fake = (stack, name = 'TypeError', message = 'mara@example.com said no') => ({ name, message, stack });
  await check('errors: every engine\'s stack gives the same places, our own code only', () => {
    const chrome = fake('TypeError: mara@example.com said no\n    at f (https://a.test/app.js?v=1:3:7)\n    at async https://a.test/(main)/b.mjs:9:1\n    at chrome-extension://abc/x.js:1:1\n    at https://a.test.evil/x.js:1:1\n    at https://a.test/share/secret-id?token=1:20:5');
    const others = fake('f@https://a.test/app.js?v=1:3:7\n@https://a.test/(main)/b.mjs:9:1\nx@moz-extension://abc/x.js:1:1\nx@https://a.test.evil/x.js:1:1\nglobal code@https://a.test/share/secret-id?token=1:20:5');
    const want = JSON.stringify({ kind: 'TypeError', at: [{ file: '/app.js', line: 3, col: 7 }, { file: '/(main)/b.mjs', line: 9, col: 1 }, { file: 'page', line: 20, col: 5 }] });
    const got = [chrome, others].map((e) => JSON.stringify(strip(e, OWN)));
    return got.every((g) => g === want) || got.join(' | ');
  });
  await check('errors: a server\'s files by their path under its folder, Node\'s own left out', () => {
    const got = JSON.stringify(strip(fake('Error: x\n    at Object.f (file:///var/task/index.mjs:4:2)\n    at g (/var/task/lib/h.js:8:3)\n    at node:internal/main:1:1\n    at /opt/other.js:1:1', 'Error', 'x'), ['/var/task/']).at);
    return got === '[{"file":"/index.mjs","line":4,"col":2},{"file":"/lib/h.js","line":8,"col":3}]' || got;
  });
  await check('errors: nothing of the message, not even one that looks like a place', () => {
    const said = 'no\n    at https://a.test/secret.js:1:1';
    const got = JSON.stringify(strip(fake(`Error: ${said}\n    at https://a.test/app.js:2:2`, 'mara@example.com', said), OWN));
    return got === '{"kind":"Error","at":[{"file":"/app.js","line":2,"col":2}]}' || got;
  });
  await check('errors: what went wrong before it loaded is kept and told, then left to watch()', async () => {
    const got = [], target = new EventTarget();
    target.addEventListener = target.addEventListener.bind(target);
    new Function('self', 'addEventListener', EARLY)(target, target.addEventListener);
    const say = (n) => target.dispatchEvent(Object.assign(new Event('error'), { error: fake(`x@https://a.test/e${n}.js:1:1`) }));
    say(1); errors({ app: 'a', own: OWN, send: (r) => got.push(r.at[0].file) }).watch(target); say(2);
    await new Promise((r) => setTimeout(r, 0));
    return (got.join() === '/e1.js,/e2.js' && target.atemErrors.length === 0) || `${got.join()}; ${target.atemErrors.length} left`;
  });
  await check('errors: a loop stays small, guard() throws on, and a failing server harms nothing', async () => {
    let n = 0;
    const one = errors({ app: 'a', own: OWN, where: 'server', send: () => { n++; throw new Error('down'); } });
    for (let i = 0; i < 100; i++) await one.report(fake(`x@https://a.test/${i}.js:1:1`));
    const first = n;
    const boom = new Error('mine');
    const threw = await errors({ app: 'a', own: OWN, send: () => Promise.reject(new Error('down')) }).guard(async () => { throw boom; })().then(() => null, (e) => e);
    const gave = await one.guard((a, b) => a + b)(2, 3);
    return (first === 20 && threw === boom && gave === 5) || `${first} told, ${threw}, ${gave}`;
  });
  await check('errors: the request carries no cookie, names only the site, and asks for no leave', async () => {
    const real = globalThis.fetch; let asked;
    globalThis.fetch = (url, o) => { asked = [url, o]; return Promise.resolve(); };
    try { await errors({ app: 'a.test' }).report(new Error('x')); } finally { globalThis.fetch = real; }
    const [url, o] = asked;
    return (url === 'https://api.atem-lab.com/error/a.test' && o.credentials === 'omit' && o.referrerPolicy === 'origin' && o.mode === 'no-cors' && !o.headers && !/"x"/.test(o.body)) || JSON.stringify(asked);
  });
  await check('errors: a short message stands in no file\'s name: Firefox\'s and Safari\'s places stay whole', () => {
    const got = ['app', 'https', 't', 'f'].map((m) => JSON.stringify(strip(fake('f@https://a.test/app.js:3:7', 'Error', m), OWN).at));
    return got.every((g) => g === '[{"file":"/app.js","line":3,"col":7}]') || got.join(' | ');
  });
  await check('errors: an odd file name or version never costs the report: all told is what the server takes', async () => {
    const got = [], long = 'x'.repeat(300);
    for (const file of ['routes/$id.js', 'my%20app.js', 'a,b.js', `${long}/deep.js`, 'plain.js']) await errors({ app: 'a', own: OWN, version: `kit@1.2.0 (${long})`, send: (r) => got.push(r) }).report(fake(`x@https://a.test/${file}:1:1`));
    const bad = got.filter((r) => !taken(r)), names = got.map((r) => r.at[0].file);
    return (got.length === 5 && !bad.length && names[0] === '/routes/_id.js' && names[3].endsWith('/deep.js') && names[4] === '/plain.js') || JSON.stringify(got).slice(0, 400);
  });
  await check('errors: watch() needs no window; a worker is a browser, a server is not', async () => {
    const got = [], say = (app) => errors({ app, own: OWN, send: (r) => got.push(r.where) }).report(fake('x@https://a.test/a.js:1:1'));
    const target = globalThis, was = [target.addEventListener, target.removeEventListener]; let heard = 0;
    target.addEventListener = () => { heard++; }; target.removeEventListener = () => {};
    try { errors({ app: 'a' }).watch()(); await say('a'); globalThis.importScripts = () => {}; await say('b'); } finally { [target.addEventListener, target.removeEventListener] = was; delete globalThis.importScripts; }
    return (heard === 2 && got.join() === 'server,browser') || `${heard} heard, ${got}`;
  });
  return results;
}
