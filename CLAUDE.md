# For coding agents

`@atem-lab/kit`: ATEM's shared backdrops, agent, mark, tokens and fonts. [README.md](README.md) says what each file is
and does; read the section of whatever you change. This file is only what is easy to miss.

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
- `SWIFTSHADER=1 npm run check`: with WebGL in software, as CI has it. About 3 minutes; the normal run takes about 20 s.
- `npm run types`: type-checks the `.d.ts` files (`check` compares only the names they declare).
- `npm run icons [out]`: every product's icons, logos and link preview.

`check` and `icons` need Chrome; `CHROME=/path/to/chrome` when it isn't in a usual place.

## What changes together

- `src/tokens.js` ↔ `src/tokens.css`; `blink` in `tokens.js` ↔ `name-blink` in `src/name.css`.
- `src/mark.js` ↔ `src/name.css`: ATEM's letter spacing, the cursor's seat after each face (`SEAT`; `--gap`, `--drop`), and its
  pictures (`faviconSvg`'s, inlined there).
- Each `src/*.js` ↔ its `.d.ts`.
- `package.json` ↔ `package-lock.json`: the same version (README "Changing it" has the command that raises both).
- `STYLE` and `HEAD` in `src/pass.js` ↔ its opening comment, README "The pass", and the consumers' pages, which hold
  copies of both.
- Behaviour or an option ↔ the README; a new check ↔ its "Checks" section.

## Constraints

- No runtime dependencies: plain ES modules that run unbundled in a browser. Shaders are WebGL 1, GLSL ES 1.0.
- Importing a module draws nothing and asks for no GPU.
- ascii, obsidian and carve share `engine` in `src/field.js` (GPU context, frames, sizes, slow machines): a change to how
  a backdrop lives belongs there, not in one of them.
- Each small module has a byte budget in `scripts/check.mjs`. `field.js` is at 17,918 of 18,000, so nearly any addition
  goes over: raise a budget on purpose, with the reason in the comment there, never to let drift through.

## Checks

- A behaviour change gets a check in `scripts/check.html` that fails before it.
- The page runs on virtual time, and `requestAnimationFrame`, `ResizeObserver` and `IntersectionObserver` are replaced (a canvas is in view
  until a check adds it to `gone`): a backdrop's
  animation frames come only from `await frames(n)`, never from waiting. `frame(t)` on a backdrop draws at once.

## Releasing

README "Changing it" has the steps. Push `main`, wait for green CI, and only then tag: v0.18.1 was tagged before CI had
passed, CI failed, and the tag had to be moved.
