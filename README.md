# @atem-lab/kit

ATEM's shared pieces, one source for atem-lab.com and every app.

| File | What |
|---|---|
| `src/field.js` | **The field**: ATEM's flowing pattern as one GLSL source (`flow(p)`: at each point and moment a colour and how much ink), its colours, WebGL helpers, and `engine`: what every backdrop is built of (the GPU context's comings and goings, the background, the tint and dim, keeping up on a slow machine). The *what*, not how it's drawn. |
| `src/ascii.js` | **The ASCII backdrop** (`ascii`): the field printed as glyphs (` .·:-=+*#%@`). Dark or light, colours, density and the rest adjustable, all with defaults. |
| `src/obsidian.js` | **The obsidian backdrop** (`obsidian`): the field as the relief of a black, polished stone; only the ridges the light catches show. The same handle as the ASCII one. |
| `src/carve.js` | **Carve** (`carve`): the field set in glyphs, made from the other two at once (obsidian's light, the ASCII forms); North Star's backdrop, and the sweep into it from the home page's obsidian. |
| `src/pass.js` | **The pass** (`leave`, `arrive`, `reveal`): going from one page to the next as one movement, the field's time and the click handed on, the new page opening behind the sweep (a view transition between pages). |
| `src/agent.js` | **The agent**: a turning sphere of ASCII dots with two eyes. `drawAgent` draws one frame from a state; `agent` lives by itself. Dark or light. |
| `src/errors.js` | **Errors** (`errors`): an app's own errors told to ATEM's server, bare of anything personal; one part for pages, servers and frameworks. |
| `src/mark.js` | **The mark**: the cursor in the product's colours (the favicon, the touch and app icons, the favicon SVG), the name (`ATEM▮` in Plus Jakarta Sans at 520, its letters spaced by hand: `ATEM_SPACING`, `ATEM_HTML` for name.css; for a product `ATEM | North Star▮`, the label in its own face, or that alone), the link preview. |
| `src/tokens.js` · `src/tokens.css` | Colours (the home page's paper and sheet too), the easing, the products (name, label, slug, colour, shades), the writing cursor's blink (in JS; `name.css` has it in CSS); the font stacks in CSS (`--atem-mono`, `--atem-sans`, `--atem-display`). |
| `src/name.css` | The name in HTML and CSS: its size `--name-size` (the mono size m; ATEM 1.04 m), whose it is (`data-of`), a product's name alone with `data-bare`; the cursor's pictures, and its ink and blink while it writes. |
| `src/name.js` | The name's inside written once for every page (`nameHTML(product, { bare })`), and its cursor writing: a product after ATEM, ATEM alone, or any words (`typeName(el).to('ns' \| null)`, `.say('Hello')`). |
| `src/drop.js` | How the writing cursor takes its colour: a drop spreading in water (`drop`, called by `typeName`; WebGL, or a plain soft drop without). |
| `src/fonts.css` · `fonts/` | JetBrains Mono, Inter, Geist Mono, Major Mono Display, Plus Jakarta Sans (the name: one variable file, weight 200–800, and one for Latin Extended), Mona Sans (the home page's face: one variable file with width 75–125 % and weight 200–900, and one for Latin Extended). The name and labels wait for their face; text shows at once in `'Inter Fallback'` (Arial, and Arial Bold from 600, with Inter's width and lines), so at regular and bold weights no line moves when Inter arrives (a light or very heavy one may by a word). |
| `scripts/icons.mjs` | `npm run icons [out]`: every product's favicons, touch and app icons, logo files (`logo.png`, `logo-light.png`: the name with the colour cursor, on nothing; `logo-on-black.png`, `logo-on-white.png`: the same on a ground, a quarter of its height round it) and link preview (none for the backoffice), drawn by `mark.js`. |
| `scripts/build.mjs` | `npm run build`: each module made small for pages to download, in `dist/min/src` (below). |
| `scripts/check.mjs` | `npm run check`: the kit checks itself in headless Chrome, the source and the small files (below). |
| `banners/` | **Banners**: obsidian at its soft, coloured best, for LinkedIn's covers (`linkedin-company.png` 4224 × 716, `linkedin-personal.png` 4752 × 1188, and `linkedin-personal-logo.png`: that one turned, with ATEM's logo). Chosen frames, kept as files (below). |
| `demo.html` | `npm run demo`: every ASCII backdrop option live with its code, obsidian, carve and its sweep, the agent's moods, every mark. |

Plain ES modules and CSS with TypeScript declarations, no dependencies: they run as they are in a browser and in a
bundler. The comments are for whoever reads `src/`; a page needn't download them, so `npm run build` makes each module
small in `dist/min/src` (esbuild, then the shaders' comments and indents, which esbuild doesn't read as code: 181 KB
→ 75 KB for the eleven). A release ships them as `min.zip`; atem-lab.com serves those. A bundler (North Star) imports
`src/` and makes it small itself.

## The ASCII backdrop

```js
import { ascii } from '@atem-lab/kit/ascii.js';

ascii(canvas);                                       // the defaults: dark, the full ribbon of colours
const b = ascii(canvas, { theme: 'light' });         // ink printed on paper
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
| `dim` | how much shows, 0 … 1 (at 0 the field isn't worked out and time passing draws nothing) | 1 |
| `ramp` · `font` · `weight` | the glyphs, their face and weight | ` .·:-=+*#%@` · JetBrains Mono · dark 500, light 700 |
| `fps` · `clock` · `paused` | steps per second · a function giving seconds, to drive it from outside · hold the last frame (`frame(t)` moves it; `set()` and resizes redraw it) | 30 · its own · false |
| `field` | `false`: only empty cells (a mask still covers with them) | true |
| `transparent` | a canvas that shows the page through where a mask leaves it open (set at creation) | false |
| `onFrame` | called every animation frame before drawing, with `(ascii, dt)`, with or without WebGL (while there is one, frames keep coming, out of view too) | none |
| `onDrawn` | called just after it has drawn a frame on its canvas, with `(backdrop)`: the canvas can be read then (while there is one, it draws out of view too) | none |
| `adapt` | `false`: always at full detail, however slow the frames come (see below) | true |

A **mask** hides or shows it cell by cell, each cell at its own random moment: `setMask('covering', p)` covers as `p`
goes 0 → 1, `'revealing'` uncovers, `'covered'` is all covered, `'off'` draws everything. An uncovered cell shows the
background; with `transparent: true` it lets the page through: North Star's loading curtain is the backdrop
dissolving into the page this way.

It gives way on a machine that can't keep up (no graphics card, so every pixel is the processor's work): when its
frames have come slower than 20 a second for two seconds it draws at half the canvas px (a quarter of the pixels, the
glyphs as big as before, softer), and if that is still too slow, at most 12 times a second. Once, after ten smooth
seconds, it tries one step finer again; slow a second time, it stays. A WebGL the browser draws in software (SwiftShader,
llvmpipe) is known at once: it starts at half the canvas px and never tries full. `b.quality` says where it is (1, 0.5,
0.25); `adapt: false` keeps it at full.

It asks for animation frames only while one could show something new: paused, or at `dim` 0, with nothing changed,
nothing easing and no `onFrame`, it asks for none until `set()`, `setTint()`, `setDim()`, `setMask()`, `at()` or a new
size of its canvas (a ResizeObserver; the size is measured then, never read each frame, which would lay the page out
each frame). The time it spends at dim 0 still flows.

Out of view it rests too: a backdrop whose canvas is scrolled away (an IntersectionObserver says so) draws nothing and
asks for no frames, and goes on 300 px before it comes back, so it is drawn before it is seen (a page that jumps
straight to it shows its last picture for a frame). What changed meanwhile (`set()`, a mask, a new size) is in its
first picture back, a tint or a dim has arrived, and the time it was away has flowed: it is at the moment it would have
been at, and `time` (obsidian's and carve's) says that moment all along, so a page can hand it on; `paused`, it holds.
`frame(t)` draws at once wherever it is. With a hook it goes on as if in view: `onFrame` is promised every frame, and
what `onDrawn` copies (or a `take()` in `onFrame`) may be seen somewhere else, as in molten; so give a backdrop one only
for as long as it is needed. A canvas that isn't in the page (a picture for something else) goes on as well, and so
does any where the browser has no IntersectionObserver, or hasn't said yet.

Its shaders don't hold the page up: where the browser can (`KHR_parallel_shader_compile`, most GPUs) they are compiled
side by side, out of the page's way, and asked each animation frame whether they are done; the first frame is drawn
then (the canvas shows its background till then, as before any first frame; `webgl` is false meanwhile). `frame(t)`
draws at once, waiting for them. Without it they are compiled as they always were, one by one.

It holds up when WebGL doesn't: without WebGL, or when its shaders can't compile, the canvas shows the background,
`onFrame` still runs and `b.webgl` is false; a GPU context the browser takes away is rebuilt when it comes back; and
after `stop()` the same canvas can take a new backdrop (React mounts twice in development). A stopped canvas lets go of
its GPU context as soon as it is out of the page, then or later (a browser keeps only so many, then takes the oldest,
which may be the one on screen), and gets it back when it has a new backdrop, however soon. An option set to
`undefined` is its default; an `onFrame` that throws has its error reported and the backdrop goes on. Its clock starts
again every 6 hours, passing over in 30 seconds, so it flows for weeks as in its first hours (a GPU's float steps by
1/16 s after a week).

The field (`field.js`) is apart from the backdrop because it is drawn in more than one way: as glyphs here, as a stone
(`obsidian.js`), and by any app that draws it its own way
(`FIELD_GLSL` is the one source: it needs the uniforms `uTime`, `uStops[FIELD_STOPS]`, `uTint`, `uTintMix`; `#define`s
before it can set `FIELD_DENSITY`, `FIELD_STOPS` (6) and `FIELD_STOP_COUNT`, and `FIELD_INK_ONLY` for a shader that
reads only the ink; its own names start with `field` or `FIELD_`). `flow(p)` is the field at `uTime`,
`fieldFlow(p, time)` at any time; a clock that runs for hours goes through `fieldClock(t)`, which gives the time to draw
and, for 30 s after each restart, the time before it to mix in. The two themes (`THEMES`: the page under it, how heavy
the ink, the glyphs' weight) are in `field.js` too, and `ascii.js` gives them on. So is `PRINT_GLSL` (the light
theme's ink on paper, and linear light to sRGB), which the backdrops print with, and `engine`, the parts they are all built
of, so they live alike on a canvas.

## Obsidian

The field as the relief of a black, polished stone: only the ridges the light catches show, their ends split into
colours. A backdrop beside the ASCII one, with the same handle; leaning to a colour, its highlights take it whole from
0.8 (a product's row, say: the stone turns that colour).

```js
import { obsidian } from '@atem-lab/kit/obsidian.js';

const o = obsidian(canvas);                          // the defaults below
o.set({ speed: 0.3 });  o.setTint('#e8264f', 0.82);  o.setDim(0.5);  o.frame(31);  o.stop();
o.time;  o.at(120);                                  // the field's time now; its clock goes on from 120 s
```

It takes `theme`, `background`, `colors`, `scale`, `calm`, `dim`, `clock`, `paused`, `onFrame`, `onDrawn` and `adapt` as the ASCII
backdrop does, and has defaults of its own (`OBSIDIAN`): `density` 0.39 · `speed` 0.57 · `brightness` 0.88 (as the eye
takes it, 0 … 1) · `fps` 30. The stone's own look (how steep it is, how small its highlights, how far their colours
part) is fixed, as it was chosen. `speed` is how fast
the flow goes, not how often it steps: the steps come `fps` times a second of the page's time, so a slow flow moves less
each step, not less often. Its own clock starts 40 s in (the field's first moments are nearly empty). There is no mask,
no glyph option and no `transparent`.

The field itself is what costs, and it is smooth: it is worked out once a step, on a picture of half the canvas
px each way (said for a screen of 2 canvas px per CSS px), as a height, and its colour on one a twelfth of that each way; the
stone is made from them, and the last step smooths it up to every canvas px. Where the field has no form its strands
and colour aren't worked out, and where there is no ink neither is the stone's slope, nor on the dark theme the last
step's light (the same picture, to the bit). On a 2560 × 1322 canvas (2x) a frame takes about 2.7 ms of an M1 Pro's GPU, more than half of it the field's
height. Each of its pictures is drawn again only when what it is drawn from has changed: a tint easing redraws the
colour, the stone and the screen but not the height (the tint doesn't go into it), a dim only the screen. Between steps
nothing is drawn, at `dim` 0 nothing is drawn as time passes, and paused, at dim 0 or out of view it asks for no frames at all. `obsidian.js` needs `field.js`
and nothing else.

It holds up as the ASCII backdrop does, being built of the same parts (`engine` in `field.js`): without WebGL the
canvas shows the background and `onFrame` still runs; a lost GPU context is rebuilt when it comes back; a canvas takes
a new one after `stop()`, or after an ASCII backdrop (and an ASCII backdrop after it), the background it set following
the theme; a canvas stopped out of the page lets go of its GPU context, and the next backdrop on it takes it back; a
machine that can't keep up gets half the canvas px, then fewer draws (`quality`).

## Carve

The field set in glyphs, made from the other two backdrops at once: obsidian gives the light, the ASCII one the forms.
Both draw on one clock in carve's own GPU context, each into a picture of its own, and carve reads those pictures each
step as they are (one context, not three, and nothing copied from a canvas to the GPU: it was 37 MB a step on a
2880 × 1626 canvas, 1.1 GB a second; where the stone doesn't show, the glyphs' face with no sweep, those two pictures
are only the sixteen points a cell reads, each as the whole picture would read there: a step 4.5 → 3.8 ms on an M1
Pro at that size): a cell's value is the whole cell's light, eased over time (a glyph grows `. : - =` and fades the same
way, it never pops) and smoothed with its neighbours (a lone bright cell melts into the ones round it); the glyph rises
on a ramp that stops at `#`, as bright as it is heavy, in the field's colour.

```js
import { carve, SWEEP } from '@atem-lab/kit/carve.js';

const c = carve(canvas);                             // North Star's: live 1, glyphs
await c.sweep({ x, y, to: 'stone' });                // from a point, to the stone (obsidian as the home page has it) or back
c.front(x, y, 0.5);                                  // how far the front is from (x, y) halfway through, in CSS px
c.setDim(0.25);  c.time;  c.stop();
```

Options: `theme` (dark, light) · `cell` 9 (CSS px) · `live` 1 · `face` `'glyphs'` or `'stone'` · `start` 40 (the
field's time to start at) · `dim` 1 · `paused`, and as the ASCII backdrop has them (what North Star's backdrop and its
loading curtain need): `clock` (the time from outside, used as it is: `() => seconds() * pace()` keeps carve's own pace,
`pace(live)` the field's seconds a second, 1.3 at `live` 1) · `onFrame(carve, dt)` · `background` · `field` (false: empty
cells) · `transparent` (at creation) with `setMask(mode, progress)` · `font` · `adapt` (false: never gives way; on a
slow machine it draws at half the canvas px, then less often, `quality` says which). A set() of the same values redraws
nothing, and a dim alone only the glyphs. `set({ start, fresh: true })` starts the glyphs from that moment's
own rather than easing on from the last ones shown: for a carve made paused (on a hover, say) and started later
(`set({ paused: false, start: field.time, fresh: true })`); paused, it has drawn its first frame and asks for no frames,
built and ready, so it starts at once. `live` runs from the home page's calm (0: obsidian's pace, few muted
forms) to North Star's own life (1: about twice the pace, the forms denser, the field's own colours); a sweep takes it
along with the wave (to 0 going to the stone, to 1 to the glyphs), so the change hides in it. A sweep (`SWEEP`) takes
1.4 s, fast out and settling, from the point out in a circle; its edge is a clean circle with nothing drawn at the front. A sweep moves by the frames it draws, at most 50 ms of its time a frame, so a slow frame slows it and never skips
it; between the field's steps only the glyphs are drawn again. `step(k)` is told each frame where it is, and 1 at its
end however it ends (replaced, stopped, no GPU): hand it the pass's `seek` and the new page opens with the wave. Its stone is obsidian's to the pixel, so a page can hand the field to an obsidian backdrop (or
take it from one) without a seam. It costs three pictures a step (the two backdrops and the glyphs, all in its one WebGL context), 30 steps a second.
It holds up as the others do, built of the same `engine`: no WebGL, a lost context (the two it is drawn from are built
again with it), a canvas out of the page. Its programs (its own and the two backdrops', eight) are compiled side by
side as theirs are. Out of view it rests as they do, and a sweep asked for there, or under way as it leaves, still runs to
its end; back in view its glyphs start from the moment it is at, not eased on from the last ones seen. A sweep asked for before its programs are done waits for them (its time starts with its first frame), and
a carve made paused on a hover is built and has drawn its first frame by the time it is started.

## The pass

Going from one page to the next as one movement: the page left puts the click and the field's time in the next page's
address (after `#atem-pass=`, never sent to a server; nothing is kept in the browser), and the page arriving takes it out
at once, takes the field on from that time and sweeps from that point; where the browser moves between pages with a view
transition (Chrome, Edge, Safari 18.2), the page left shows outside the front and the new page opens within it.

```js
// The page left, on a link's click (a modified click, another button or another site is left to the browser):
link.addEventListener('click', (e) => leave(e, { time: field.time }));

// The page arriving (before anything reads location.hash):
const from = arrive();                               // { x, y, time } once, when it came by leave(); else null
if (from) {
  const c = carve(canvas, { start: from.time, face: 'stone', live: 0 });
  // the sweep starts with the reveal, so the page opens behind the wave
  reveal({ ...from, duration: SWEEP.duration, radius: (k) => c.front(from.x, from.y, k) })
    .then((r) => c.sweep({ x: from.x, y: from.y, to: 'glyphs', step: r && r.seek }));   // the page keeps step with the wave
}
```

Both pages need, in their CSS, `@view-transition { navigation: auto; }` and, for this move only (its view transition
type is `atem-pass`), the browser's resizing of the page off (a phone's address bar, shown again on the new page, changes
the page's height):
`html:active-view-transition-type(atem-pass)::view-transition-group(root) { animation: none; }`;
its cross-fade off:
`html:active-view-transition-type(atem-pass)::view-transition-old(root), html:active-view-transition-type(atem-pass)::view-transition-new(root) { animation: none; mix-blend-mode: normal; }`;
and in their
`<head>`, before anything else, the classic script `HEAD` (pasted as it is: a module runs too late for the browser's
event); it keeps the transition and holds the new page hidden, up to 4 s (4 s again from `arrive()`), until `reveal()`
takes over. Put the `atem-pass` rules after the page's own transition rules, and give a `#atem-pass=` move none of the
page's own types. `reveal()` resolves with `{ seek }`: `seek(k)` holds the new page's circle at k of its time (1 ends
it); told nothing for 250 ms, it goes on by the clock.
A move not made by `leave()` (the back button, a typed address) is left to the page and its own transition, if it has
one (a type it gives its transitions is taken away for the sweep's); without view transitions between pages the page
just loads, and still sweeps.

## Errors

`src/errors.js` tells ATEM's server when one of our apps breaks, with everything personal left out before it leaves:
the kind of error (`TypeError`), where in our own code (`/app.js:3:7`, the five innermost places), the version, and the
page if the app has declared it. Never the message, an address, a person or a number for one; nothing is stored in the
browser. Errors of code that isn't ours (a browser extension's) aren't told, nor the browser's harmless
"ResizeObserver loop" notice. The same error is told once a minute at
most, and 20 different ones. It draws nothing, needs no other module, and loads in Node too.

```js
import { errors } from '@atem-lab/kit/errors.js';
const { watch, report, guard } = errors({ app: 'atem-lab.com', version: 'a1b2c3d', page: () => location.pathname });
```

- **A page**: `watch()` hears every error and rejected promise nobody caught; what it gives back ends it. To hear those
  before the module has loaded, put `<script>` + `EARLY` + `</script>` first in the `<head>`.
- **A server**: `export const handler = guard(work)` tells of what `work` throws and throws it on. Give it
  `own: ['/var/task/']` (the folder our code lies in). In a long-running Node process,
  `process.on('uncaughtExceptionMonitor', report)` hears the last one, though the process may end before it is told.
- **A framework** that catches errors itself: hand it `report`. React: `createRoot(el, { onUncaughtError: report,
  onCaughtError: report })`; Vue: `app.config.errorHandler = report`; Hono: `app.onError(async (e, c) => { await
  report(e); … })`.
- **Anything else** (no JavaScript, another language): `POST https://api.atem-lab.com/error/<app>` with the body
  `{"v":1,"where":"server","kind":"ValueError","at":[{"file":"/jobs/sum.py","line":3,"col":0}],"version":"a1b2c3d","page":""}`.
- **Another place to send to**: `to` is another server, `send: (report) => …` any other way.

An app is known to the server once it stands in the backoffice's `server/apps.ts`; its privacy text says so first. A
page with a Content-Security-Policy allows `https://api.atem-lab.com` in `connect-src`.

## The agent

```js
import { agent, drawAgent } from '@atem-lab/kit/agent.js';

const a = agent(canvas, { theme: 'dark' });          // turns, blinks, glances around
a.set({ mood: 'thinking' });                         // 'idle' | 'thinking' | 'talking' | 'glad'
drawAgent(ctx, 620, t, { think: 1, look: [-0.1, 0], theme: 'light' });   // one frame, everything from the state
```

A living one (`agent`, `molten`) asks for no frames while its canvas is out of view, and goes on 300 px before it comes
in, as it would be by then: a mood set meanwhile has been taken. `whileSeen(canvas, draw)` is that loop, for an agent of
your own; it gives back its `stop()`.

An agent of its own (North Star's mascot, with its moods) builds on the same parts: `lattice(n)` (the dots),
`projector(spin, tilt)` (turned and tilted, as seen), `shade(x, y, z)` (how bright), `glyphIndex(b)` (which glyph) and
`nearEye(x, y, eye)` (the clear margin round an eye).

### Molten: the agent in obsidian

The same agent (its size, eyes and moods) as a perfectly round black mirror: its whole surface flows in soft bands
that bend the light (they never change the outline), the light parts into three colours where it glints, and the rim
has a faint sheen of the field's colours. It is the agent's skin for ATEM's pages, as the glyph sphere is North
Star's: each takes the look of its page's backdrop. Given a picture of the world round it, that is what it mirrors.

```js
import { molten, drawMolten, mirror } from '@atem-lab/kit/molten.js';

const w = mirror();                                   // a small copy of the backdrop, taken each time it draws
obsidian(bg, { onDrawn: () => w.copy(bg) });
const m = molten(canvas, { world: w });               // a living one, mirroring it
m.set({ mood: 'talking' });                           // as agent()'s; its bands flow faster as it thinks
drawMolten(ctx, 620, t, { glad: true, world: picture, worldStamp: frameNo });   // one frame
```

It draws with WebGL into one canvas of its own (one for the page) and then onto yours; without WebGL it draws the glyph
agent. So it does while the browser has taken the canvas's context (a lost one: the GPU was reset, or the page held too
many): the glyph agent stands in, and once the context is back the next frame is the stone again, its world with it,
whatever its stamp. A picture sent once is kept while `worldStamp` stays the same (a mirror's own stamp counts its
copies). A backdrop can't be mirrored by its canvas at any moment: a WebGL canvas reads back blank once its frame is on
screen, so `mirror()`'s `copy()` is called from the backdrop's `onDrawn` hook, just after it has drawn, and copies on
the GPU (nothing read back). `take()` is for an `onFrame` hook (before it draws): it copies at the end of that frame's
task, reading the copy back to see whether the backdrop drew. With either hook the backdrop goes on drawing out of view,
so a molten in view keeps its world. The ASCII backdrop and obsidian have both hooks; carve not
yet, so a mirror of it keeps its last copy.

## The mark

A terminal block cursor, one cell: 1 wide, 2 tall, filled with the product's colours: all of the field's for ATEM, shades
of blue for North Star, of red for Orrery, and for the backoffice, ATEM's own tool, black and white with obsidian's ice
blue and copper at the light's edges. There is one per product and one picture of it, the favicon's, wherever it is: a
tab, an icon, a file, a link preview, after the name. Its foot is never so dark that it sinks into a black ground.

A mark is one of three:

- **long**, `ATEM | North Star▮`: outside the product (the site, a door, a sign-in form, files). ATEM's own is `ATEM▮`.
- **short**, `North Star▮` (`bare`): inside the product, where ATEM is said already.
- **the cursor alone**: icons.

Each label keeps its product's face (JetBrains Mono, Major Mono Display, Plus Jakarta Sans) and is written in the name's
ink, white or dark; only Orrery's is in its red. The cursor is one size in every name and stands on the letters' line,
fitted to each face's last letter (`SEAT` in `mark.js`, `--gap` and `--drop` in `name.css`).

```js
import * as mark from '@atem-lab/kit/mark.js';      // products: 'atem', 'ns' (North Star), 'orrery', 'backoffice'

// The name needs its faces first (fonts.css): Plus Jakarta Sans; JetBrains Mono for North Star, Major Mono Display for Orrery.
await Promise.all(['520 20px "Plus Jakarta Sans"', '400 20px "JetBrains Mono"'].map((f) => document.fonts.load(f)));

mark.icon(ctx, 32, { product: 'ns' });               // a favicon on a 32 × 32 canvas: the cursor alone
mark.icon(ctx, 180, { product: 'ns', mode: 'bleed' });   // a touch icon: that cursor on a black square
link.href = 'data:image/svg+xml,' + encodeURIComponent(mark.faviconSvg('ns'));   // the favicon as SVG

// A logo on a canvas that holds it exactly: the name, then its cursor.
const m = 48;                                        // the mono size in px; the cursor is about 0.45 m × 0.89 m
canvas.width = Math.ceil(mark.wordWidth(ctx, { m, product: 'ns' }));
canvas.height = Math.ceil(1.04 * m);
mark.word(ctx, { m, base: 0.9 * m, product: 'ns' });   // light: true for dark letters; bare: true for the short one

await document.fonts.load('500 20px "Geist Mono"');  // the link preview's address
mark.og(ctx, 1200, 630, 'ns');                       // the link preview, on a 1200 × 630 canvas
```

On a page the name is HTML (`name.css`), and its cursor can write:

```js
import { nameHTML, typeName } from '@atem-lab/kit/name.js';

a.className = 'name';                                // <a class="name" aria-label="ATEM">
a.innerHTML = nameHTML('atem');                      // or a.dataset.of = 'ns' with nameHTML('ns')
const typer = typeName(a);
await typer.to('ns');                                // ATEM | North Star▮
await typer.say('Hello');                            // any words, in ATEM's face, with ATEM's cursor
await typer.to(null);                                // ATEM▮
```

At rest the cursor never moves. Asked for something, it turns to ink (white, or dark on a light ground) and blinks as a
terminal's does (900 ms), holds still while letters come (75 ms each) or go (40 ms), blinks once more (a second), and then
the product's colour spreads through it as a drop does in water (1.7 s); back to ATEM the same. The times are options
(`TYPING`). Asked for something else on the way, it takes back only what doesn't belong and goes there, without waiting for
the colour; every call's promise resolves once the cursor is at rest where it was last sent. `stop()` ends it where it is.
Under prefers-reduced-motion, or with `reduced: true`, it is there at once. The colour is drawn on a small canvas
(`drop.js`) that is in the page only while it moves: at rest the cursor is CSS. All names share one WebGL context, made
the first time one writes; without WebGL, or once the browser has taken the context, the drop spreads round and soft on a
2D canvas, and the writing is the same.

The favicon is the cursor alone, with nothing under it: the whole height of its 16-px grid (8 × 16 at x 4, y 0), so a tab's own colour is its ground and the edges stay sharp at 16, 32 and 48 px. A frame of the field turns to mud that small, so each product's is drawn by hand from the same colours and holds still: ATEM's a field of all of them, a product's one wave in its own shades (`favParts` in `mark.js`; `faviconSvg` is the same picture). The touch and app icons are that same cursor, 62 % of the height, on a black square (iOS and Android need an opaque one; a see-through file is painted black by iOS anyway): `mode: 'bleed'`.

## Banners

Two frames of obsidian chosen by eye (and one of them with the logo) (2026-12-10) for LinkedIn's covers, kept as they were drawn rather than drawn
again: a frame of the field depends on the GPU, so a file is the only way to keep the one chosen. Both are the same
recipe at two sizes:

- `linkedin-company.png`: a company page's cover (1128 × 191), drawn at 2112 × 358 CSS px, 2 canvas px each → 4224 × 716.
- `linkedin-personal.png`: a personal profile's cover (1584 × 396), drawn at 2376 × 594 CSS px → 4752 × 1188.
- `linkedin-personal-logo.png`: the same turned 180° (its calm side to the lower right) and ATEM's logo (`logo.png`,
  trimmed to its ink) set there: 15 % of the width, its right and bottom edges 11 % of the height in.

The recipe: `obsidian(canvas, { theme: 'dark', calm: 0, density: 0.6, scale: 1.5, brightness: 0.95, adapt: false })`
at the field's time 40 (`at(40)`), with the stone's colour taken further than obsidian takes it: in its stone shader the
field's colour is mixed in at 0.7 (obsidian: 0.55), then the highlight's saturation × 1.3 and its light × 1.1. Those
three are not options of `obsidian.js`; they were changed in a copy for these files.

## Rules

- One cursor per product, in its colours. At rest it holds still; it moves only to write.
- A name is written in the page's ink; only Orrery's label has a colour of its own (`tone` in `tokens.js`).
- Defaults work alone: `ascii(canvas)` and `agent(canvas)` need nothing else.
- Importing costs nothing: a module draws nothing and asks for no GPU until it is called.
- The backdrops and agents move by default and don't read the system's reduced-motion setting: an app whose own setting
  turns motion off holds a backdrop with `paused: true` (`agent()` and `molten()` have no `paused`: show a frame with
  `drawAgent` or `drawMolten` instead).
- Fonts load from the same origin as the page: no third party sees a visit.

## Using it

**An app with a bundler** (North Star): a tagged version from GitHub.

```sh
npm install github:atem-lab/kit#v0.22.0
```

**A static site** (atem-lab.com): a copy of a tagged version in a folder of its own, served from the site itself.

```sh
scripts/kit.sh v0.22.0        # in the site's repo: fetches the tag into /kit/v0.22.0/
```

```html
<link rel="stylesheet" href="/kit/v0.22.0/src/fonts.css">
<script type="module">
  import { obsidian } from '/kit/v0.22.0/src/obsidian.js';   // or { ascii } from …/ascii.js
  obsidian(document.querySelector('canvas.field'));
</script>
```

One folder per version: the modules import each other without a version, so a cached file of one version can never
meet another version's.

## Changing it

1. Change it here; look at it with `npm run demo`, and run `npm run check`.
2. Raise the version with `npm version 0.22.0 --no-git-tag-version` (in `package.json` and `package-lock.json` both; it
   neither commits nor tags), commit, and push `main`: `git push origin main`. CI checks it again; wait until it has
   passed.
3. Then tag that commit and push the tag: `git tag v0.22.0 && git push origin v0.22.0`. CI checks the tag too, and makes
   it a release with every product's icons (`icons.zip`) and the small modules (`min.zip`).
4. Once CI has made the release, move each place that uses it to the new tag, with its icons in the same step: in
   North Star `npm run atem-kit -- v0.22.0`, on atem-lab.com `scripts/kit.sh v0.22.0` (it also points the pages at the
   new folder; the folder they had stays for one release, for pages a browser has cached, and older ones no page asks
   for are removed).

## Checks

`npm run check` (and CI, on every push). `npm run check -- source` runs only the checks on `src/`, with the fonts'
bytes and the pictures; `npm run check -- small` only those on the small files, with their bytes. CI draws WebGL in
software, which is slow, so it runs the two parts at the same time, on a machine each.

- **Modules and types**: every module loads in a browser; each `.d.ts` declares the names its module exports. Their
  types are checked apart, by `npm run types` (CI runs it too): TypeScript reads every `.d.ts`, strictly,
  and `scripts/types.ts`, which uses each module as an app does and gives it options that must be refused.
- **The backdrop**: it draws in both themes and with options of its own, moves, density does what it says, and the
  field still shows after a day; after weeks it moves each step as in its first hours, and across a restart no more
  than usual. It starts again on a canvas after `stop()` (its background following the theme; one asked to be
  transparent on a canvas that was opaque stays opaque and says so), redraws while paused on `set()` and on a resize,
  keeps its place when the speed changes, takes `undefined` options as defaults, takes `setTint` without an amount,
  keeps `setDim` at 0 or above (and `set({ dim })` after it is at once), outlives an `onFrame` that throws, and gives
  way when its frames come slow (not with `adapt: false`). The same options set every frame, its colours given anew
  among them, draw nothing new; at dim 0 time passing draws nothing (a frame asked for, or a mask, draws the screen
  alone) and the background shows. It has no depth buffer. At rest it draws fps × its two passes a second; paused and
  settled, or at dim 0, it asks for no frames, and a change, a tint, a dim, a mask or a resize wakes it.
- **The GPU context**: it survives a lost context and works without WebGL (the background, and `onFrame` still runs).
  It lets go of the context of a canvas taken out of the page, at once or later, and takes it back however soon the
  canvas returns (moved in one go, back a moment after, or a backdrop stopped before its context came back); a
  context the browser took and gave back to a canvas out of the page is let go; twenty canvases come and go and the
  first still draws. Obsidian lets go and takes back the same way, and either backdrop draws on a canvas whose other
  kind let go of its context, its background following the theme. A shader that doesn't compile leaves nothing on the
  GPU. Programs compiled side by side (the extension given by the check, as a driver done when it says): making
  obsidian, the ASCII backdrop or carve asks nothing of them (no compile or link status, no uniforms) till the driver
  is done, nothing is drawn till then, and the first frame is drawn after; a carve held paused is ready by its start
  and starting it compiles nothing; a sweep asked for at once waits for them; `frame(t)` draws at once; a shader that
  fails still leaves nothing on the GPU. (Elsewhere in the checks, on virtual time, programs are compiled one by one,
  as without the extension.)
- **Errors**: every engine's stack gives the same places, our own code only; nothing of the message, even one that looks
  like a place; a page's error is told once, an extension's never; one from before the module loaded is told; a loop
  stays small, `guard()` throws on, a failing server harms nothing; the request has no cookie.
- **Colours**: each one given is a stop, the default ribbon given as colours is the default, any CSS colour reads
  right (named, `rgb()`, `hsl()`, `oklch`, `lab`, `color()`), and what isn't a colour is passed over.
- **Obsidian**: it draws in both themes and moves; its module needs `field.js` and nothing else; tinted, its highlights
  take the colour whole; on a 2x screen it draws 2 canvas px per CSS px; a canvas starts again after `stop()` and after
  an ASCII backdrop; brightness 0 and dim 0 show nothing and `undefined` is the default again; paused it redraws on
  `set()` and on a resize; `setTint` leans to a colour and `setDim` stays at 0 or above; without WebGL the background
  and `onFrame`; it outlives an `onFrame` that throws; a slow flow steps as often as a fast one; the same options set
  every frame draw nothing new; it gives way when its frames come slow; at dim 0 time passing draws nothing; it has no
  depth buffer. At rest it draws fps × its four passes a second, and a tint easing draws its height no more often; a
  dim easing draws only the last step; paused and settled, or at dim 0, it asks for no frames, and a change wakes it.
- **Carve**: it draws glyphs in both themes; its stone is obsidian's to the pixel; a sweep ends at its face, `live`
  following; the front reaches the farthest corner by the end; its clock starts at `start`, and it puts no canvas of
  its own in the page; it has one WebGL context, and a step copies no canvas to the GPU; a lost context comes back
  with the two it is drawn from, the same picture; a canvas takes it after obsidian, and obsidian after it. Held paused it asks for no frames (nor do the two it is drawn
  from) and starting it compiles nothing; `set({ start, fresh: true })` shows that moment's glyphs, and without `fresh`
  they ease on; a set, a dim or a sweep wakes it, and it rests again; at the stone's face it doesn't work out the
  glyphs. Obsidian's `time` says its clock and `at(t)` goes on from t.
- **Every frame**: no backdrop reads its canvas's CSS box in a frame (a layout read), and a resize is still drawn.
  A mirror copied from `onDrawn` reads nothing back.
- **Out of view** (IntersectionObserver is the page's own here, as ResizeObserver is: a canvas is in view until a check
  scrolls it away): each backdrop, the agent and molten ask for no frames and draw nothing, and go on when they are
  back; a canvas not in the page, or a browser without IntersectionObserver, goes on as ever; `stop()` leaves no
  observer, nor does a canvas mounted twice. A backdrop's first picture back is that moment's, with every change made
  meanwhile, and none of them asked for a frame; `time` flows (at a new speed from when it was set), paused it holds; a
  hook keeps it going, a mirror with it; `frame(t)` draws at once; shown from `display: none` it is drawn in that frame;
  short absences don't count as slow frames. A carve's sweep comes to its end.
- **Bytes**: each small module and all the fonts within a budget (`check.mjs`).
- **The small files**: every check again on `dist/min/src`, named `min: …`.
- **The pass**: a modified click, another button or another site is left to the browser; `arrive()` reads the
  address once and takes it out, and not a stale one or another hash.
- **A mask**: all covered draws every cell, half revealed about half; an open cell shows the background, or on a
  transparent canvas the page; with no field nothing is lit.
- **The fonts**: the name and labels wait for their face; Mona Sans fetches its Latin Extended file only for a letter
  it alone has (not for Kılıç or œuvre); and Inter's fallback has Inter's line height at every size
  and its width within 2 %, regular and bold (in CI, which installs Liberation Sans; a machine without Arial or a twin
  skips it).
- **The agent**: it draws in both themes and in a box that isn't square.
- **Molten**: it draws in both themes and in a box that isn't square, mirrors its world, and isn't sent the same picture
  again while its stamp holds. Its context lost, the glyph agent is drawn, to the pixel, from that very frame; back, the
  same stone and world as before, on the same one context. The glyph agent stands at the angle asked for, however late.
  Lost while it builds or draws, nothing is reported; a shader that doesn't compile is reported once, and the glyph
  agent drawn from then on.
- **The mark**: the products are `atem`, `ns`, `orrery` and `backoffice`, and `name.css` gives each its face, ink and still
  cursor by that key; `tokens.css` says the same colours and easing as `tokens.js`. Every product's favicon is right to
  the pixel, edge to edge, in its own colours, and its SVG the same picture. The cursor is that picture in an icon, after
  the name and in `name.css`, in its product's shades (blues, reds, many colours for ATEM). A touch icon is it on black
  and nothing else, its edges sharp at 180 and 192 px. Measuring the name leaves the canvas's font as it was.
- **The name**: `name.css` and `mark.js` set it alike: each letter's place, the width whole, bare and half typed, one
  cursor size, its foot on the letters' line, the bar as tall as the capitals; a box 1.04 m tall holds the whole cursor.
- **The writing**: ink and a blink (on 55 % of 0.8 s, the same in `tokens.js` and `name.css`), still while letters come and
  go, a blink, then the colour; sent elsewhere on the way it keeps one promise and takes back no more than it must;
  `stop()` stops it; reduced, it is there at once. The colour's canvas is in the cursor's place, goes from ink to colour
  and leaves nothing behind, on one context for the page, none before a name writes; with the context lost, before or on
  the way, or no WebGL at all, the colour still spreads.
- **The demo**: `demo.html` loads without an error and draws every product's marks.

The pictures go to `dist/check/`, cleared each time `src/` is checked (CI keeps them as an artifact, `pictures`).

## Licence

All rights reserved: see [LICENSE](LICENSE). The code is public to be read, not to be used. The fonts keep their own
licences (SIL Open Font License 1.1).
