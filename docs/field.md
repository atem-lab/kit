# The field, and what every backdrop is built of

`src/field.js` is what the backdrops share; a page seldom imports it itself. How a backdrop lives (rests, a slow
machine, a lost GPU context) is told in [ascii.md](ascii.md): it is `engine`'s work, the same for all three.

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
