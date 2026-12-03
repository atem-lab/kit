# @atem-lab/kit

ATEM's shared pieces, one source for atem-lab.com and every app.

| File | What |
|---|---|
| `src/field.js` | **The field**: ATEM's flowing pattern as one GLSL source (`flow(p)`: at each point and moment a colour and how much ink), its colours, WebGL helpers. The *what*, not how it's drawn. |
| `src/backdrop.js` | **The backdrop**: the field printed as ASCII glyphs (` .·:-=+*#%@`). Dark or light, colours, density and the rest adjustable, all with defaults. |
| `src/agent.js` | **The agent**: a turning sphere of ASCII dots with two eyes. `drawAgent` draws one frame from a state; `agent` lives by itself. Dark or light. |
| `src/mark.js` | **The mark**: the cursor icon (solid or colour), the name (`atem/North Star▮`), the link preview, the favicon SVG. |
| `src/tokens.js` · `src/tokens.css` | Colours, easings, the products (name, label, slug, colour, shades), the blink. |
| `src/name.css` | The name in HTML and CSS, with its blinking cursor. |
| `src/fonts.css` · `fonts/` | Michroma, JetBrains Mono, Inter, Geist Mono, Major Mono Display. The name and labels wait for their face; text shows at once in `'Inter Fallback'` (Arial, and Arial Bold from 600, with Inter's width and lines), so at regular and bold weights no line moves when Inter arrives (a light or very heavy one may by a word). |
| `scripts/icons.mjs` | `npm run icons [out]`: every product's favicons, touch and app icons, logo files (`logo.png`, `logo-light.png`: the name with the still colour cursor, on nothing) and link preview, drawn by `mark.js`. |
| `scripts/check.mjs` | `npm run check`: the kit checks itself in headless Chrome (below). |
| `demo.html` | `npm run demo`: every backdrop option live with its code, the agent's moods, every mark. |

Plain ES modules and CSS with TypeScript declarations, no build and no dependencies: they run as they are in a
browser and in a bundler.

## The backdrop

```js
import { backdrop } from '@atem-lab/kit/backdrop.js';

backdrop(canvas);                                    // the defaults: dark, the full ribbon of colours
const b = backdrop(canvas, { theme: 'light' });      // ink printed on paper
b.set({ density: 1.4, colors: ['#2de2e6', '#3d7bff'], speed: 0.5 });
b.setTint('#e8264f', 0.82);                          // lean toward a colour, eased; setTint(null, 0) lets go
b.setDim(0.5);                                       // how much shows, eased (set({ dim }) is at once)
b.setMask('revealing', 0.4);                         // cell by cell
b.frame(31);                                         // draw one frame at 31 s (with `paused: true`, nothing else)
b.stop();                                            // frees the GPU; the canvas may get a new backdrop
```

| Option | | Default |
|---|---|---|
| `theme` | `'dark'`: glyphs lit on black; `'light'`: ink printed on paper | `'dark'` |
| `background` | the page under it, any CSS colour | dark `#000000`, light `#f3f3f3` |
| `colors` | the ribbon the field's hue runs along: any CSS colours (`oklch()` too), each shown as itself, in a loop back to the first (more than 15 are sampled along it) | `STOPS`: cyan, blue, magenta (held), yellow |
| `density` | how much of the screen the forms cover, 0.5 sparse … 2 dense | 1 |
| `ink` | how heavy the glyphs print | dark 1.4, light 1.55 |
| `gain` · `saturation` | glyph brightness · 0 grey … 1 full colour | 1.4 · 1 |
| `speed` · `scale` | how fast it flows from now on (0 holds still where it is) · how big the forms are | 1 · 1 |
| `cell` | canvas px per glyph cell (the canvas has 1–2 px per CSS px, by the screen) | 9 |
| `calm` | the share of the top that fades out, so words above stay clear | 0.14 |
| `dim` | how much shows, 0 … 1 | 1 |
| `ramp` · `font` · `weight` | the glyphs, their face and weight | ` .·:-=+*#%@` · JetBrains Mono · dark 500, light 700 |
| `fps` · `clock` · `paused` | steps per second · a function giving seconds, to drive it from outside · hold the last frame (`frame(t)` moves it; `set()` and resizes redraw it) | 30 · its own · false |
| `field` | `false`: only empty cells (a mask still covers with them) | true |
| `transparent` | a canvas that shows the page through where a mask leaves it open (set at creation) | false |
| `onFrame` | called every animation frame before drawing, with `(backdrop, dt)`, with or without WebGL | none |
| `adapt` | `false`: always at full detail, however slow the frames come (see below) | true |

A **mask** hides or shows it cell by cell, each cell at its own random moment: `setMask('covering', p)` covers as `p`
goes 0 → 1, `'revealing'` uncovers, `'covered'` is all covered, `'off'` draws everything. An uncovered cell shows the
background; with `transparent: true` it lets the page through: North Star's loading curtain is the backdrop
dissolving into the page this way.

It gives way on a machine that can't keep up (no graphics card, so every pixel is the processor's work): when its
frames have come slower than 20 a second for two seconds it draws at half the canvas px (a quarter of the pixels, the
glyphs as big as before, softer), and if that is still too slow, at most 12 times a second. Once, after ten smooth
seconds, it tries one step finer again; slow a second time, it stays. `b.quality` says where it is (1, 0.5, 0.25);
`adapt: false` keeps it at full.

It holds up when WebGL doesn't: without WebGL, or when its shaders can't compile, the canvas shows the background,
`onFrame` still runs and `b.webgl` is false; a GPU context the browser takes away is rebuilt when it comes back; and
after `stop()` the same canvas can take a new backdrop (React mounts twice in development). A stopped canvas lets go of
its GPU context as soon as it is out of the page, then or later (a browser keeps only so many, then takes the oldest,
which may be the one on screen), and gets it back when it has a new backdrop, however soon. An option set to
`undefined` is its default; an `onFrame` that throws has its error reported and the backdrop goes on. Its clock starts
again every 6 hours, passing over in 30 seconds, so it flows for weeks as in its first hours (a GPU's float steps by
1/16 s after a week).

The field (`field.js`) is apart from the backdrop because it is drawn in more than one way: as glyphs here, as a
colour wash inside the colour cursor (`mark.js`), and by any app that draws it its own way (`FIELD_GLSL` is the one source:
it needs the uniforms `uTime`, `uStops[FIELD_STOPS]`, `uTint`, `uTintMix`; `#define`s before it can set `FIELD_DENSITY`,
`FIELD_STOPS` (6) and `FIELD_STOP_COUNT`; its own names start with `field` or `FIELD_`). `flow(p)` is the field at
`uTime`, `fieldFlow(p, time)` at any time; a clock that runs for hours goes through `fieldClock(t)`, which gives the
time to draw and, for 30 s after each restart, the time before it to mix in.

## The agent

```js
import { agent, drawAgent } from '@atem-lab/kit/agent.js';

const a = agent(canvas, { theme: 'dark' });          // turns, blinks, glances around
a.set({ mood: 'thinking' });                         // 'idle' | 'thinking' | 'talking' | 'glad'
drawAgent(ctx, 620, t, { think: 1, look: [-0.1, 0], theme: 'light' });   // one frame, everything from the state
```

An agent of its own (North Star's mascot, with its moods) builds on the same parts: `lattice(n)` (the dots),
`projector(spin, tilt)` (turned and tilted, as seen), `shade(x, y, z)` (how bright), `glyphIndex(b)` (which glyph) and
`nearEye(x, y, eye)` (the clear margin round an eye).

## The mark

A terminal block cursor, one cell: 1 wide, 2 tall. Every product has two:

- **solid**: the cursor in the product's colour, blinking (on 55 % of 1.1 s). ATEM white `#ffffff`, North Star cyan `#2de2e6`, Orrery red `#e8264f`.
- **colour**: the cursor filled with the field's colours, **never blinking**: all of them for ATEM, shades of blue for North Star, shades of red for Orrery. It flows on screens; `still: true`, for print, files and link previews, is the favicon's picture (below), so a file shows the cursor a tab shows.

The favicon is the colour cursor alone, with nothing under it: the whole height of its 16-px grid (8 × 16 at x 4, y 0), so a tab's own colour is its ground and the edges stay sharp at 16, 32 and 48 px. A frame of the field turns to mud that small, so each product's is drawn by hand from the same colours and holds still: ATEM's a field of all of them, a product's one wave in its own shades (`favParts` in `mark.js`; `faviconSvg` is the same picture). The touch and app icons are that same cursor, 62 % of the height, on a black square (iOS and Android need an opaque one; a see-through file is painted black by iOS anyway): `variant: 'fav'` with `mode: 'bleed'`.

## Rules

- One colour per product, the one in `tokens.js`.
- The colour cursor never blinks: the field is its motion.
- Defaults work alone: `backdrop(canvas)` and `agent(canvas)` need nothing else.
- Importing costs nothing: `mark.js` makes its WebGL context the first time a colour cursor is drawn.
- Fonts load from the same origin as the page: no third party sees a visit.

## Using it

**An app with a bundler** (North Star): a tagged version from GitHub.

```sh
npm install github:atem-lab/kit#v0.5.9
```

**A static site** (atem-lab.com): a copy of a tagged version in a folder of its own, served from the site itself.

```sh
scripts/kit.sh v0.5.9        # in the site's repo: fetches the tag into /kit/v0.5.9/
```

```html
<link rel="stylesheet" href="/kit/v0.5.9/src/fonts.css">
<script type="module">
  import { backdrop } from '/kit/v0.5.9/src/backdrop.js';
  backdrop(document.querySelector('canvas.field'));
</script>
```

One folder per version: the modules import each other without a version, so a cached file of one version can never
meet another version's.

## Changing it

1. Change it here; look at it with `npm run demo`, and run `npm run check`.
2. Raise `version` in `package.json`, commit, and tag it: `git tag v0.5.9 && git push origin main v0.5.9`.
   CI checks it again, and a tag gets a release with every product's icons (`icons.zip`).
3. Once CI has made the release, move each place that uses it to the new tag, with its icons in the same step: in
   North Star `npm run atem-kit -- v0.5.9`, on atem-lab.com `scripts/kit.sh v0.5.9` (it also points the pages at the
   new folder and removes the old one).

## Checks

`npm run check` (and CI, on every push): every module loads in a browser; each `.d.ts` declares the names its module
exports (the names, not their types); the backdrop draws in both themes and with options of its own, moves, density
does what it says, and the field still shows after a day; it starts again on a canvas after `stop()` (its background
following the theme), redraws while paused, keeps its place when the speed changes, takes `undefined` options as
defaults, clamps the dim, outlives an `onFrame` that throws, gives way when its frames come slow (and not with `adapt: false`), survives a lost GPU context, works without WebGL, lets go
of the context of a canvas taken out of the page, at once or later, and takes it back however soon it returns (moved
in one go, or a backdrop stopped before its context came back), twenty canvases come and go and the first still draws;
the same options set every frame draw nothing new; after weeks it moves each step as in its first hours, and across a
restart no more than usual; colours: each one given is a stop, the default ribbon given as colours is the default, any
CSS colour reads right (`oklch`, `lab`, `color()`); a mask shows the background or the page;
the fonts: the name and labels wait for their face, and Inter's fallback has Inter's line height at every size and its width within 2 %, regular and bold (in CI, which installs Liberation Sans; a machine without Arial or a twin skips it); a context the browser took and gave back to a canvas out of the page is let go; colours given anew each frame draw nothing new; the agent draws in both themes and in a box that isn't square; every product's favicon is right to the pixel, edge to
edge, in its own colours, and its SVG the same picture; each colour cursor is in its own shades (blues, reds, many colours for ATEM), a still one is the favicon's picture (in an icon and after the name) and holds still while a
flowing one moves; bleed icons are sharp at 180 and 192 px. The pictures go to `dist/check/` (CI keeps them as an
artifact). `npm run icons` stops rather than draw colour cursors without WebGL.

## Licence

All rights reserved: see [LICENSE](LICENSE). The code is public to be read, not to be used. The fonts keep their own
licences (SIL Open Font License 1.1).
