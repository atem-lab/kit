# The ASCII backdrop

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
glyphs as big as before, softer), and if that is still too slow, at most 12 times a second. After ten smooth seconds it tries one step finer again; each time that proves too much the next try waits six times as long (a minute, six), so a page's own busy spell passes and a slow machine is left alone. A WebGL the browser draws in software (SwiftShader,
llvmpipe) is known at once: it starts at half the canvas px and never tries full. `b.quality` says where it is (1, 0.5,
0.25); `adapt: false` keeps it at full.

It asks for animation frames only while one could show something new: paused, or at `dim` 0, with nothing changed,
nothing easing and no `onFrame`, it asks for none until `set()`, `setTint()`, `setDim()`, `setMask()` (obsidian's and carve's `at()` too) or a new size of its canvas (a ResizeObserver; the size is measured then, never read each frame, which would lay the page out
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
