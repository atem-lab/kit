# For coding agents

`@atem-lab/kit`: ATEM's shared backdrops, agent, mark, tokens and fonts. [README.md](README.md) says what each file
is, `docs/<module>.md` what it does; read the page of whatever you change. This file is only what is easy to miss.

## Who uses it

- **North Star** installs a git tag and bundles `src/`.
- **atem-lab.com** copies a tag into its own repo with its `scripts/kit.sh`: the modules from the release's `min.zip`,
  the icons from its `icons.zip`, the fonts, README and LICENSE from the tag's own tarball.

So a tag is what production sites take. Never tag, push or release unless asked.

## Commands

- `npm run demo`: `demo.html` on http://127.0.0.1:5460/, every option live.
- `npm run build`: the small modules, in `dist/min/src`.
- `npm run check`: builds, then runs every check on `src/` and again on the small files (`min: …`). Look at the pictures
  in `dist/check/` too: a check can pass on a picture that looks wrong.
- `npm run check -- source` or `-- small`: one of those two halves alone. CI runs them apart, on a machine each; a check
  belongs to one half and only one (`scripts/check.mjs`).
- `SWIFTSHADER=1 npm run check`: with WebGL in software, as CI has it. Some minutes; the normal run takes under one.
- `npm run check -- carve`: one area alone (`scripts/check/carve.js`), in seconds; `-- source carve agent` for more.
- `npm run name-css`: writes the cursor's pictures into `name.css` after a change to a cursor's colours.
- `npm run types`: type-checks the `.d.ts` files (`check` compares only the names they declare).
- `npm run icons [out]`: every product's icons, logos and link preview.

`check` and `icons` need Chrome; `CHROME=/path/to/chrome` when it isn't in a usual place.

## What changes together

- `src/tokens.js` ↔ `src/tokens.css`; `blink` in `tokens.js` ↔ `name-blink` in `src/name.css`.
- `src/mark.js` ↔ `src/name.css`: ATEM's letter spacing, the cursor's seat after each face (`SEAT`; `--gap`, `--drop`), and its
  pictures (`faviconSvg`'s, inlined there).
- Each `src/*.js` ↔ its `.d.ts`.
- `package.json` ↔ `package-lock.json`: the same version (`npm version … --no-git-tag-version` raises both, and the docs with them).
- `STYLE` and `HEAD` in `src/pass.js` ↔ its opening comment, docs/pass.md, and the consumers' pages, which hold
  copies of both.
- Behaviour or an option ↔ its page in `docs/`; a new check ↔ docs/checks.md; what an app notices ↔ `## Next` in CHANGELOG.md,
  with what it has to do.

## Constraints

- No runtime dependencies: plain ES modules that run unbundled in a browser. Shaders are WebGL 1, GLSL ES 1.0.
- Importing a module draws nothing and asks for no GPU.
- ascii, obsidian and carve share `engine` in `src/field.js` (GPU context, frames, sizes, slow machines): a change to how
  a backdrop lives belongs there, not in one of them.
- Each small module has a byte budget in `scripts/check.mjs`. `field.js` is the fullest, a few hundred bytes under
  its own: raise a budget on purpose, with the reason in the comment there, never to let drift through.

## Checks

- A behaviour change gets a check in `scripts/check/<area>.js` that fails before it.
- Each area has a page of its own, which runs on virtual time, and `requestAnimationFrame`, `ResizeObserver` and
  `IntersectionObserver` are replaced (a canvas is in view until a check adds it to `gone`): a backdrop's animation frames
  come only from `await frames(n)`, never from waiting. `frame(t)` on a backdrop draws at once.

## Releasing

docs/releasing.md has the steps. Nobody makes or pushes a tag by hand: `npm run release` has CI check `main` and then make tag and
release itself (v0.18.1 was tagged before its checks had passed, and had to be moved).
