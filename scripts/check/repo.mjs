// What the repo says in more than one place, kept the same by a check rather than by hand; and the small files' shaders,
// the same words as src/'s. repo(root, budgets): { name: true or a reason }.
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function repo(root, budgets) {
  const results = {}, read = (f) => readFile(join(root, f), 'utf8');
  const check = async (name, fn) => { try { const out = await fn(); results[name] = out.length ? out.join('; ') : true; } catch (e) { results[name] = String(e && e.stack || e); } };
  const pkg = JSON.parse(await read('package.json')), modules = (await readdir(join(root, 'src'))).filter((f) => f.endsWith('.js'));

  await check('repo: one version: package.json, package-lock.json, the README\'s commands, and an entry in CHANGELOG.md', async () => {
    const lock = JSON.parse(await read('package-lock.json')), out = [];
    for (const [where, v] of [['package-lock.json', lock.version], ['its first package', lock.packages[''].version]]) if (v !== pkg.version) out.push(`${where} says ${v}, package.json ${pkg.version}`);
    for (const f of ['README.md', 'docs/releasing.md']) for (const [, v] of (await read(f)).matchAll(/(?:kit#v|kit\.sh v|atem-kit -- v|\/kit\/v)(\d+\.\d+\.\d+)/g)) if (v !== pkg.version) out.push(`${f} says v${v}`);
    if (!new RegExp(`^## v${pkg.version.replaceAll('.', '\\.')}\\b`, 'm').test(await read('CHANGELOG.md'))) out.push(`CHANGELOG.md has no "## v${pkg.version}"`);
    return out;
  });
  await check('repo: every module has its types, a budget, a line in the README, and a way in by its name', async () => {
    const out = [], readme = await read('README.md');
    // drop.js is name.js's own part: nobody imports it by name.
    for (const f of modules) {
      if (!existsSync(join(root, 'src', f.replace(/\.js$/, '.d.ts')))) out.push(`${f} has no .d.ts`);
      if (!budgets.includes(`dist/min/src/${f}`)) out.push(`${f} has no byte budget`);
      if (!readme.includes(`src/${f}`)) out.push(`the README doesn't name ${f}`);
      if (f !== 'drop.js' && !pkg.exports[`./${f}`]) out.push(`package.json doesn't export ${f}`);
    }
    return out;
  });
  await check('repo: every link in the docs leads somewhere', async () => {
    const out = [];
    for (const f of ['README.md', 'CLAUDE.md', 'CHANGELOG.md', ...(await readdir(join(root, 'docs'))).map((d) => `docs/${d}`)]) {
      for (const [, to] of (await read(f)).matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)) if (!existsSync(join(root, f, '..', to))) out.push(`${f}: ${to}`);
    }
    return out;
  });
  await check('repo: name.css holds the cursor\'s pictures as they are now (npm run name-css)', async () => {
    const { nameCss } = await import('../name-css.mjs'), css = await read('src/name.css');
    return (await nameCss(css)) === css ? [] : ['they are old: run npm run name-css'];
  });
  await check('build: the small shaders are src/\'s, but for comments and spaces', async () => {
    if (!existsSync(join(root, 'dist/min/src'))) return ['dist/min/src is missing: run npm run build'];
    // As the compiler takes them: no comments; a line's own spaces one; none round what isn't a word, but a #'s line kept.
    const plain = (s) => s.replace(/\/\/.*$/gm, '').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n');
    const load = (dir) => import(pathToFileURL(join(root, dir, 'field.js')).href), a = await load('src'), b = await load('dist/min/src'), out = [];
    for (const k of ['FIELD_HEAD', 'FIELD_GLSL', 'PRINT_GLSL', 'QUAD_VS']) if (plain(a[k]) !== plain(b[k])) out.push(`${k} is not the same`);
    return out;
  });
  return results;
}
