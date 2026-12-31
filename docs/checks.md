# Checks

`npm run check` (and CI, on every push). `npm run check -- source` runs only the checks on `src/`, with the fonts'
bytes and the pictures; `npm run check -- small` only those on the small files, with their bytes. A name of an area runs that area alone:
`npm run check -- carve`, or `npm run check -- source carve agent`. Each area is a file in `scripts/check/`, run on a page and
a clock of its own, three at a time; `errors.mjs` and `repo.mjs` need no browser. CI draws WebGL in
software, which is slow, so it runs the two parts at the same time, on a machine each.

- **Modules and types**: every module loads in a browser; each `.d.ts` declares the names its module exports. Their
  types are checked apart, by `npm run types` (CI runs it too): TypeScript reads every `.d.ts`, strictly,
  and `scripts/types.ts`, which uses each module as an app does and gives it options that must be refused.
- **The backdrop**: it draws in both themes and with options of its own, moves, density does what it says, and the
  field still shows after a day; after weeks it moves each step as in its first hours, and across a restart no more
  than usual. It starts again on a canvas after `stop()` (its background following the theme; one asked to be
  transparent on a canvas that was opaque stays opaque and says so), redraws while paused on `set()` and on a resize,
  keeps its place when the speed changes, takes `undefined` options as defaults, takes `setTint` without an amount,
  keeps `setDim` at 0 or above (and `set({ dim })` after it is at once), outlives an `onFrame` that throws, and gives way when its frames come slow (not with `adapt: false`), trying full detail again later each time. The same options set every frame, its colours given anew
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
- **Errors** (in plain Node, but for a real page's errors): a report always holds only what the server takes, whatever a file
  is called; every engine's stack gives the same places, our own code only; nothing of the message, even one that looks
  like a place; a page's error is told once, an extension's never; one from before the module loaded is told; a loop
  stays small, `guard()` throws on, a failing server harms nothing; the request has no cookie.
- **Colours**: each one given is a stop, the default ribbon given as colours is the default, any CSS colour reads
  right (named, `rgb()`, `hsl()`, `oklch`, `lab`, `color()`), and what isn't a colour is passed over; of ten, the last show too.
- **Obsidian**: it draws in both themes and moves; its module needs `field.js` and nothing else; tinted, its highlights
  take the colour whole; on a 2x screen it draws 2 canvas px per CSS px; made paused it shows its start; a canvas starts again after `stop()` and after an ASCII backdrop; brightness 0 and dim 0 show nothing and `undefined` is the default again; paused it redraws on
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
  they ease on; a set, a dim or a sweep wakes it, and it rests again; at the stone's face it doesn't work out the glyphs. Giving way, all its passes do; showing only glyphs, its stone is drawn at half the detail;
  held still it is drawn again once its face has loaded; a background of the page's own is its ground, light and dark; at
  dim 0 and without WebGL it rests. Obsidian's `time` says its clock and `at(t)` goes on from t.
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
- **The pass**: a modified click, another button or another site is left to the browser; so are a download and a place in the same page; from the keyboard it
  starts at the link's middle; the link's own `#place` is there on arrival; `arrive()` reads the
  address once and takes it out, and not a stale one or another hash; without `HEAD`, `reveal()` ends at the first frame.
- **A mask**: all covered draws every cell, half revealed about half; an open cell shows the background, or on a
  transparent canvas the page; with no field nothing is lit.
- **The fonts**: the name and labels wait for their face; Mona Sans fetches its Latin Extended file only for a letter
  it alone has (not for Kılıç or œuvre), and so do Plus Jakarta Sans and JetBrains Mono; and Inter's fallback has Inter's line height at every size
  and its width within 2 %, regular and bold (in CI, which installs Liberation Sans; a machine without Arial or a twin
  skips it).
- **The agent**: it draws in both themes and in a box that isn't square; an hour after it was made, a mood changes its pace
  and never whirls it; with no box it draws nothing.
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
  cursor size, its foot on the letters' line, the bar as tall as the capitals; a box 1.04 m tall holds the whole cursor; `--name-size` holds on the narrowest phones.
- **The writing**: ink and a blink (on 55 % of 0.8 s, the same in `tokens.js` and `name.css`), still while letters come and
  go, a blink, then the colour; sent elsewhere on the way it keeps one promise and takes back no more than it must;
  `stop()` stops it; with `reduced` it is there at once, and under the system's reduced motion it writes all the same. The colour's canvas is in the cursor's place, goes from ink to colour
  and leaves nothing behind, on one context for the page, none before a name writes; with the context lost, before or on
  the way, or no WebGL at all, the colour still spreads.
- **The demo**: `demo.html` loads without an error and draws every product's marks.
- **The repo**: one version everywhere, with its entry in the changelog; every module has its types, a budget, a line in the
  README and a way in; the docs' links lead somewhere; `name.css` holds the cursor's pictures as they are now; the small
  shaders say what `src/`'s do.

The pictures go to `dist/check/`, cleared each time `src/` is checked (CI keeps them as an artifact, `pictures`).
