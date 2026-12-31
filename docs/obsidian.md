# Obsidian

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
each step, not less often. Its own clock starts 40 s in (the field's first moments are nearly empty); made paused, that is the moment it shows. There is no mask,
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
