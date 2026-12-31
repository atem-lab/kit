# Carve

The field set in glyphs, made from the other two backdrops at once: obsidian gives the light, the ASCII one the forms.
Both draw on one clock in carve's own GPU context, each into a picture of its own, and carve reads those pictures each
step as they are (one context, not three, and nothing copied from a canvas to the GPU: it was 37 MB a step on a
2880 × 1626 canvas, 1.1 GB a second; where the stone doesn't show, the glyphs' face with no sweep, those two pictures
are only the sixteen points a cell reads, the stone's worked out at half its detail (the glyphs it gives look the same): at full detail that was a step of 3.8 ms, down from 4.5, on an M1 Pro at that size): a cell's value is the whole cell's light, eased over time (a glyph grows `. : - =` and fades the same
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
`pace(live)` the field's seconds a second, 1.3 at `live` 1) · `onFrame(carve, dt)` · `background` (the ground between the glyphs and under the stone) · `field` (false: empty cells) · `transparent` (at creation) with `setMask(mode, progress)` · `font` · `adapt` (false: never gives way; on a
slow machine it draws at half the canvas px, then less often, `quality` says which; the two it is drawn from give way with it). A set() of the same values redraws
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
again with it), a canvas out of the page. At `dim` 0, and without WebGL, it asks for no frames either. Its programs (its own and the two backdrops', eight) are compiled side by
side as theirs are. Out of view it rests as they do, and a sweep asked for there, or under way as it leaves, still runs to
its end; back in view its glyphs start from the moment it is at, not eased on from the last ones seen. A sweep asked for before its programs are done waits for them (its time starts with its first frame), and
a carve made paused on a hover is built and has drawn its first frame by the time it is started.
