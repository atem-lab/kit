#!/usr/bin/env node
// CHANGELOG.md and the version, kept in step.
//   node scripts/changelog.mjs notes 0.23.0   prints that version's entry (the release's notes); fails without one
//   npm version minor --no-git-tag-version    runs `raise` by itself (package.json, "version"): "## Next" becomes the
//                                             version's heading, and the commands in the README and docs name it
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url)), [what, version] = process.argv.slice(2);
const log = await readFile(at('CHANGELOG.md'), 'utf8'), fail = (why) => { console.error(`changelog: ${why}`); process.exit(1); };
/** An entry's text, without its heading; null when there is none. */
const entry = (name) => { const [, ...rest] = log.split(`\n## ${name}\n`); return rest.length ? rest[0].split(/\n## |\nBefore that:/)[0].trim() : null; };

if (what === 'notes') {
  const notes = entry(`v${version}`);
  if (!notes) fail(`CHANGELOG.md has no entry for v${version}`);
  console.log(notes);
} else if (what === 'raise') {
  const v = JSON.parse(await readFile(at('package.json'), 'utf8')).version;
  if (entry(`v${v}`) === null) {
    if (!entry('Next')) fail('CHANGELOG.md has nothing under "## Next": write what changed first');
    await writeFile(at('CHANGELOG.md'), log.replace('\n## Next\n', `\n## v${v}\n`));
  }
  for (const f of ['README.md', 'docs/releasing.md']) {
    const text = await readFile(at(f), 'utf8');
    await writeFile(at(f), text.replace(/(kit#v|kit\.sh v|atem-kit -- v|\/kit\/v)\d+\.\d+\.\d+/g, `$1${v}`));
  }
} else fail('say notes <version> or raise');
