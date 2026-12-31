# @atem-lab/kit

ATEM's shared pieces, one source for atem-lab.com and every app. Plain ES modules and CSS with TypeScript declarations, no
dependencies: they run as they are in a browser and in a bundler. What changed, and what to do about it: [CHANGELOG.md](CHANGELOG.md).

## What is in it

### Backdrops

| File | What |
|---|---|
| `src/ascii.js` | **The ASCII backdrop** (`ascii`): the field printed as glyphs (` .·:-=+*#%@`). Dark or light, colours, density and the rest adjustable, all with defaults. [More](docs/ascii.md) |
| `src/obsidian.js` | **The obsidian backdrop** (`obsidian`): the field as the relief of a black, polished stone; only the ridges the light catches show. The same handle as the ASCII one. [More](docs/obsidian.md) |
| `src/carve.js` | **Carve** (`carve`): the field set in glyphs, made from the other two at once (obsidian's light, the ASCII forms); North Star's backdrop, and the sweep into it from the home page's obsidian. [More](docs/carve.md) |
| `src/field.js` | **The field**: ATEM's flowing pattern as one GLSL source (`flow(p)`: at each point and moment a colour and how much ink), its colours, WebGL helpers, and `engine`: what every backdrop is built of (the GPU context's comings and goings, the background, the tint and dim, keeping up on a slow machine). The *what*, not how it's drawn. [More](docs/field.md) |
| `src/pass.js` | **The pass** (`leave`, `arrive`, `reveal`): going from one page to the next as one movement, the field's time and the click handed on, the new page opening behind the sweep (a view transition between pages). [More](docs/pass.md) |

### The agent

| File | What |
|---|---|
| `src/agent.js` | **The agent**: a turning sphere of ASCII dots with two eyes. `drawAgent` draws one frame from a state; `agent` lives by itself. Dark or light. [More](docs/agent.md) |
| `src/molten.js` | **Molten**: the same agent as a black mirror. No page uses it yet, so it may still change. [More](docs/molten.md) |

### The mark

| File | What |
|---|---|
| `src/mark.js` | **The mark**: the cursor in the product's colours (the favicon, the touch and app icons, the favicon SVG), the name (`ATEM▮` in Plus Jakarta Sans at 520, its letters spaced by hand: `ATEM_SPACING`, `ATEM_HTML` for name.css; for a product `ATEM | North Star▮`, the label in its own face, or that alone), the link preview. [More](docs/mark.md) |
| `src/name.css` | The name in HTML and CSS: its size `--name-size` (the mono size m; ATEM 1.04 m), whose it is (`data-of`), a product's name alone with `data-bare`; the cursor's pictures, and its ink and blink while it writes. |
| `src/name.js` | The name's inside written once for every page (`nameHTML(product, { bare })`), and its cursor writing: a product after ATEM, ATEM alone, or any words (`typeName(el).to('ns' \| null)`, `.say('Hello')`). |
| `src/drop.js` | How the writing cursor takes its colour: a drop spreading in water (`drop`, called by `typeName`; WebGL, or a plain soft drop without). |

### Colours and fonts

| File | What |
|---|---|
| `src/tokens.js` · `src/tokens.css` | Colours (the home page's paper and sheet too), the easing, the products (name, label, slug, colour, shades), the writing cursor's blink (in JS; `name.css` has it in CSS); the font stacks in CSS (`--atem-mono`, `--atem-sans`, `--atem-display`). |
| `src/fonts.css` · `fonts/` | JetBrains Mono, Inter, Geist Mono, Major Mono Display, Plus Jakarta Sans (the name: one variable file, weight 200–800, and one for Latin Extended), Mona Sans (the home page's face: one variable file with width 75–125 % and weight 200–900, and one for Latin Extended). The name and labels wait for their face; text shows at once in `'Inter Fallback'` (Arial, and Arial Bold from 600, with Inter's width and lines), so at regular and bold weights no line moves when Inter arrives (a light or very heavy one may by a word). |

Which letters a face has: JetBrains Mono, Plus Jakarta Sans and Mona Sans have Latin and Latin Extended (Turkish, Polish,
Czech …; the second file is fetched only when a page uses one of its letters). Inter, Geist Mono and Major Mono Display have
Western European Latin only: ğ, ş, İ come from the next face in the stack.

### On its own

| File | What |
|---|---|
| `src/errors.js` | **Errors** (`errors`): an app's own errors told to ATEM's server, bare of anything personal; one part for pages, servers and frameworks. [More](docs/errors.md) |

### Tools and files

| File | What |
|---|---|
| `scripts/icons.mjs` | `npm run icons [out]`: every product's favicons, touch and app icons, logo files (`logo.png`, `logo-light.png`: the name with the colour cursor, on nothing; `logo-on-black.png`, `logo-on-white.png`: the same on a ground, a quarter of its height round it) and link preview (none for the backoffice), drawn by `mark.js`. |
| `scripts/build.mjs` | `npm run build`: each module made small for pages to download, in `dist/min/src`. |
| `scripts/check.mjs` | `npm run check`: the kit checks itself, the source and the small files. [More](docs/checks.md) |
| `scripts/name-css.mjs` | `npm run name-css`: writes the cursor's pictures into `name.css`, as `mark.js` draws them. |
| `banners/` | **Banners**: two chosen frames of obsidian for LinkedIn's covers, kept as files. [More](docs/banners.md) |
| `demo.html` | `npm run demo`: every ASCII backdrop option live with its code, obsidian, carve and its sweep, the agent's moods, every mark. |

The comments are for whoever reads `src/`; a page needn't download them, so `npm run build` makes each module small (esbuild,
then the shaders' comments and indents, which esbuild doesn't read as code: 191 KB → 79 KB for the twelve). A release ships
them as `min.zip`; atem-lab.com serves those. A bundler (North Star) imports `src/` and makes it small itself.

## In short

```js
import { ascii } from '@atem-lab/kit/ascii.js';         // or obsidian, carve
import { agent } from '@atem-lab/kit/agent.js';
import { nameHTML } from '@atem-lab/kit/name.js';       // with name.css and fonts.css

const b = ascii(canvas, { theme: 'light' });            // every option has a default
b.set({ density: 1.4 });  b.setDim(0.5);  b.stop();
agent(other).set({ mood: 'thinking' });
a.className = 'name';  a.innerHTML = nameHTML('atem');
```

## Rules

- One cursor per product, in its colours. At rest it holds still; it moves only to write.
- A name is written in the page's ink; only Orrery's label has a colour of its own (`tone` in `tokens.js`).
- Defaults work alone: `ascii(canvas)` and `agent(canvas)` need nothing else.
- Importing costs nothing: a module draws nothing and asks for no GPU until it is called.
- The backdrops, the agents and the name's cursor move by default and don't read the system's reduced-motion setting: an app whose own setting
  turns motion off holds a backdrop with `paused: true` (`agent()` and `molten()` have no `paused`: show a frame with
  `drawAgent` or `drawMolten` instead).
- Fonts load from the same origin as the page: no third party sees a visit.

## Using it

**An app with a bundler** (North Star): a tagged version from GitHub.

```sh
npm install github:atem-lab/kit#v0.23.1
```

**A static site** (atem-lab.com): a copy of a tagged version in a folder of its own, served from the site itself.

```sh
scripts/kit.sh v0.23.1        # in the site's repo: fetches the tag into /kit/v0.23.1/
```

```html
<link rel="stylesheet" href="/kit/v0.23.1/src/fonts.css">
<script type="module">
  import { obsidian } from '/kit/v0.23.1/src/obsidian.js';   // or { ascii } from …/ascii.js
  obsidian(document.querySelector('canvas.field'));
</script>
```

One folder per version: the modules import each other without a version, so a cached file of one version can never
meet another version's.

## Changing it

`npm run demo` to look, `npm run check` to be sure ([what it checks](docs/checks.md)), a line in the changelog; how a version
comes out: [docs/releasing.md](docs/releasing.md).

## Licence

All rights reserved: see [LICENSE](LICENSE). The code is public to be read, not to be used. The fonts keep their own
licences (SIL Open Font License 1.1).
