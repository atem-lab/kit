# @atem-lab/kit

ATEM's shared pieces, one source for atem-lab.com and every app.

| File | What |
|---|---|
| `src/field.js` | **The field**: ATEM's flowing pattern as one GLSL source (`flow(p)`: at each point and moment a colour and how much ink), its colours, WebGL helpers. The *what*, not how it's drawn. |
| `src/backdrop.js` | **The ASCII backdrop** (`ascii`, also `backdrop`): the field printed as glyphs (` .·:-=+*#%@`). Dark or light, colours, density and the rest adjustable, all with defaults. |
| `src/obsidian.js` | **The obsidian backdrop** (`obsidian`): the field as the relief of a black, polished stone; only the ridges the light catches show. The same handle as the ASCII one. |
| `src/prototype.js` | **Prototypes**: looks being tried out (`aura`). Beside the backdrops, not in their place; free to change or go. |
| `src/looks.js` | The engine behind obsidian and the prototypes: the field worked out once on a small picture, the look made from it. |
| `src/agent.js` | **The agent**: a turning sphere of ASCII dots with two eyes. `drawAgent` draws one frame from a state; `agent` lives by itself. Dark or light. |
| `src/mark.js` | **The mark**: the cursor icon (solid or colour), the name (`atem/North Star▮`), the link preview, the favicon SVG. |
| `src/tokens.js` · `src/tokens.css` | Colours, easings, the products (name, label, slug, colour, shades), the blink. |
| `src/name.css` | The name in HTML and CSS, with its blinking cursor. |
| `src/fonts.css` · `fonts/` | Michroma, JetBrains Mono, Inter, Geist Mono, Major Mono Display, Mona Sans (the home page's face: one variable file with width 75–125 % and weight 200–900, and one for Latin Extended). The name and labels wait for their face; text shows at once in `'Inter Fallback'` (Arial, and Arial Bold from 600, with Inter's width and lines), so at regular and bold weights no line moves when Inter arrives (a light or very heavy one may by a word). |
| `scripts/icons.mjs` | `npm run icons [out]`: every product's favicons, touch and app icons, logo files (`logo.png`, `logo-light.png`: the name with the still colour cursor, on nothing) and link preview, drawn by `mark.js`. |
| `scripts/check.mjs` | `npm run check`: the kit checks itself in headless Chrome (below). |
| `demo.html` | `npm run demo`: every ASCII backdrop option live with its code, obsidian, the prototypes, the agent's moods, every mark. |

Plain ES modules and CSS with TypeScript declarations, no build and no dependencies: they run as they are in a
browser and in a bundler.

## The ASCII backdrop

Its name is `ascii`; `backdrop` is the same function (the name it had first).

```js
import { backdrop } from '@atem-lab/kit/backdrop.js';   // or { ascii }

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

## Obsidian

The field as the relief of a black, polished stone: only the ridges the light catches show, their ends split into
colours. A backdrop beside the ASCII one, with the same handle; leaning to a colour, its highlights take it whole from
0.8 (a product's row, say: the stone turns that colour).

```js
import { obsidian } from '@atem-lab/kit/obsidian.js';

const o = obsidian(canvas);                          // the defaults below
o.set({ speed: 0.3 });  o.setTint('#e8264f', 0.82);  o.setDim(0.5);  o.frame(31);  o.stop();
```

Its own defaults (`OBSIDIAN`): `density` 0.39 · `speed` 0.57 · `brightness` 0.88 · `relief` 0.8 · `polish` 11 ·
`spread` 0.5 · `fps` 30 · `grain` 0 · `detail` 0.5. `relief` is how steep the stone is, `polish` how small its
highlights (higher: finer, sharper), `spread` how far their colours part.

## Prototypes

Looks being tried out behind a page or an app. They are beside the backdrops, which stay what they are; a prototype
may change or go in any version, so a page that uses one says which version it is on.

```js
import { prototype } from '@atem-lab/kit/prototype.js';

const p = prototype(canvas, { look: 'aura' });       // the one there is now (PROTOTYPES)
p.setTint('#2de2e6', 0.82);  p.setDim(0.5);  p.frame(31);  p.stop();   // as the backdrops'
```

| Look | What | Its own options |
|---|---|---|
| `aura` | the field many times enlarged and blurred: a few big, soft clouds of colour under a matt grain, dark between them. When the screen goes nearly dark it brings in another, wider place of the field over a few seconds, so it never goes out; while the screen is full it does nothing | `size` 3.5 · `lift` 1 (0: it may go dark) |

## Obsidian and the prototypes alike

Both are drawn by `looks.js`. Each takes `theme`, `background`, `colors`, `density`, `scale`, `calm`, `dim`, `fps`,
`clock`, `paused`, `onFrame` and `adapt` as the ASCII backdrop does, and `density`, `speed`, `brightness` (as the eye
takes it, 0 … 1), `grain` (one speck per CSS px, holding still), `detail` and `fps` with defaults of its own (`LOOKS`).
`speed` is how fast the flow goes, not how often it steps: the steps come `fps` times a second of the page's time
(obsidian 30, aura 60), so a slow flow moves less each step, not less often. The field itself is what costs, and it is
smooth: it is worked out once on a small picture, the look is made from that at `detail` of the canvas px, and the
last step smooths it up to every canvas px (the aura, with nothing finer than a CSS px, has 1 canvas px per CSS px
and leaves that step to the browser). Where the field has no form its strands aren't worked out, and obsidian's height
skips the field's colour. On a 2560 × 1322 screen at 2x a frame of obsidian takes about 7 ms of the GPU's time, of the
aura 2 ms.
Its own clock starts 40 s in (the field's first moments are nearly empty). There is no mask, no glyph option and no
`transparent`.

They hold up as the ASCII backdrop does in what a page meets every day: without WebGL the canvas shows the background
and `onFrame` still runs; a lost GPU context is rebuilt when it comes back; a canvas takes a new one after `stop()`, or
after another backdrop; a machine that can't keep up gets half the canvas px, then fewer draws (`quality`). They do
not let go of the GPU context of a canvas taken out of the page, as the ASCII backdrop does: a page that makes and
drops many of them should keep one canvas.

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

```js
import * as mark from '@atem-lab/kit/mark.js';      // products: 'atem', 'ns' (North Star), 'orrery'

// The name needs its faces first (fonts.css): Michroma; JetBrains Mono for North Star, Major Mono Display for Orrery.
await Promise.all(['400 20px Michroma', '400 20px "JetBrains Mono"'].map((f) => document.fonts.load(f)));

mark.icon(ctx, 32, { product: 'ns' });               // a favicon on a 32 × 32 canvas: the colour cursor alone
mark.icon(ctx, 180, { product: 'ns', variant: 'fav', mode: 'bleed' });   // a touch icon: that cursor on a black square
link.href = 'data:image/svg+xml,' + encodeURIComponent(mark.faviconSvg('ns'));   // the favicon as SVG

// A still logo on a canvas that holds it exactly: the name, then the favicon's cursor.
const m = 48;                                        // the mono size in px; the cursor is 0.52 m × 1.04 m
canvas.width = Math.ceil(mark.wordWidth(ctx, { m, product: 'ns' }));
canvas.height = Math.ceil(1.04 * m);
mark.word(ctx, { m, base: 0.86 * m, product: 'ns', variant: 'colour', still: true });   // light: true for dark letters

await document.fonts.load('500 20px "Geist Mono"');  // the link preview's address
mark.og(ctx, 1200, 630, 'ns');                       // the link preview, on a 1200 × 630 canvas

// On a page: the solid cursor blinks; with variant: 'colour' it flows and never blinks.
function frame(t) {
  mark.step();                                       // moves the flowing colours, once per frame
  ctx.clearRect(0, 0, canvas.width, canvas.height);  // word() draws over what is there
  mark.word(ctx, { m, base: 0.86 * m, product: 'ns', on: mark.blinkOn(t) });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

`mark.tick()` goes up each time the flowing colours have moved: a page with many marks redraws a flowing one only
then, a solid one when `blinkOn(t)` turns, a still one once (`demo.html` does).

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
npm install github:atem-lab/kit#v0.7.0
```

**A static site** (atem-lab.com): a copy of a tagged version in a folder of its own, served from the site itself.

```sh
scripts/kit.sh v0.7.0        # in the site's repo: fetches the tag into /kit/v0.7.0/
```

```html
<link rel="stylesheet" href="/kit/v0.7.0/src/fonts.css">
<script type="module">
  import { obsidian } from '/kit/v0.7.0/src/obsidian.js';   // or { ascii } from …/backdrop.js
  obsidian(document.querySelector('canvas.field'));
</script>
```

One folder per version: the modules import each other without a version, so a cached file of one version can never
meet another version's.

## Changing it

1. Change it here; look at it with `npm run demo`, and run `npm run check`.
2. Raise `version` in `package.json`, commit, and tag it: `git tag v0.7.0 && git push origin main v0.7.0`.
   CI checks it again, and a tag gets a release with every product's icons (`icons.zip`).
3. Once CI has made the release, move each place that uses it to the new tag, with its icons in the same step: in
   North Star `npm run atem-kit -- v0.7.0`, on atem-lab.com `scripts/kit.sh v0.7.0` (it also points the pages at the
   new folder; the folder they had stays for one release, for pages a browser has cached, and older ones no page asks
   for are removed).

## Checks

`npm run check` (and CI, on every push):

- **Modules and types**: every module loads in a browser; each `.d.ts` declares the names its module exports (the
  names, not their types).
- **The backdrop**: it draws in both themes and with options of its own, moves, density does what it says, and the
  field still shows after a day; after weeks it moves each step as in its first hours, and across a restart no more
  than usual. It starts again on a canvas after `stop()` (its background following the theme; one asked to be
  transparent on a canvas that was opaque stays opaque and says so), redraws while paused on `set()` and on a resize,
  keeps its place when the speed changes, takes `undefined` options as defaults, takes `setTint` without an amount,
  keeps `setDim` at 0 or above (and `set({ dim })` after it is at once), outlives an `onFrame` that throws, and gives
  way when its frames come slow (not with `adapt: false`). The same options set every frame, its colours given anew
  among them, draw nothing new.
- **The GPU context**: it survives a lost context and works without WebGL (the background, and `onFrame` still runs).
  It lets go of the context of a canvas taken out of the page, at once or later, and takes it back however soon the
  canvas returns (moved in one go, back a moment after, or a backdrop stopped before its context came back); a
  context the browser took and gave back to a canvas out of the page is let go; twenty canvases come and go and the
  first still draws.
- **Colours**: each one given is a stop, the default ribbon given as colours is the default, any CSS colour reads
  right (named, `rgb()`, `hsl()`, `oklch`, `lab`, `color()`), and what isn't a colour is passed over.
- **Obsidian and the prototypes**: each look draws in both themes and moves; `obsidian()` draws only obsidian and
  `prototype()` only aura, whatever look is asked for; tinted, obsidian's highlights take the colour whole; out of a
  nearly dark screen the aura lifts, slowly, and with `lift: 0` it stays dark; `set({ look })` changes what is drawn
  and an unknown look is the default; a canvas starts again after `stop()` and after a backdrop; brightness 0 and dim 0
  show nothing and `undefined` is the default again; paused it redraws on `set()` and on a resize; `setTint` leans to a
  colour and `setDim` stays at 0 or above; without WebGL the background and `onFrame`; it outlives an `onFrame` that
  throws; a slow flow steps as often as a fast one; on a 2x screen the aura draws 1 canvas px per CSS px and obsidian 2;
  it gives way when its frames come slow.
- **A mask**: all covered draws every cell, half revealed about half; an open cell shows the background, or on a
  transparent canvas the page; with no field nothing is lit.
- **The fonts**: the name and labels wait for their face, and Inter's fallback has Inter's line height at every size
  and its width within 2 %, regular and bold (in CI, which installs Liberation Sans; a machine without Arial or a twin
  skips it).
- **The agent**: it draws in both themes and in a box that isn't square.
- **The mark**: the products are `atem`, `ns` and `orrery`, and `name.css` gives each its colour and face by that key;
  the blink says the same in `tokens.js`, `tokens.css` and `name.css` (on 55 % of 1.1 s). Every product's favicon is
  right to the pixel, edge to edge, in its own colours, and its SVG the same picture. Each colour cursor is in its own
  shades (blues, reds, many colours for ATEM); a still one is the favicon's picture (in an icon and after the name)
  and holds still while a flowing one moves. Bleed icons are sharp at 180 and 192 px; a touch icon is the favicon's
  cursor on black and nothing else. Measuring the name leaves the canvas's font as it was.

The pictures go to `dist/check/` (CI keeps them as an artifact). `npm run icons` stops rather than draw colour cursors
without WebGL.

## Licence

All rights reserved: see [LICENSE](LICENSE). The code is public to be read, not to be used. The fonts keep their own
licences (SIL Open Font License 1.1).
