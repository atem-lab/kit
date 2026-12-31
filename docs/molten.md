# Molten: the agent in obsidian

No page uses it yet, so its options may still change.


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
