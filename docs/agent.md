# The agent

```js
import { agent, drawAgent } from '@atem-lab/kit/agent.js';

const a = agent(canvas, { theme: 'dark' });          // turns, blinks, glances around
a.set({ mood: 'thinking' });                         // 'idle' | 'thinking' | 'talking' | 'glad'
drawAgent(ctx, 620, t, { think: 1, look: [-0.1, 0], theme: 'light' });   // one frame, everything from the state
```

A living one (`agent`, `molten`) asks for no frames while its canvas is out of view, and goes on 300 px before it comes
in, as it would be by then: a mood set meanwhile has been taken. `whileSeen(canvas, draw)` is that loop, for an agent of
your own; it gives back its `stop()`. `living(canvas, options, draw)` is the whole of what the two share: the steps, the
size, the moods eased, the glances. Thinking and talking ease in; `glad` is there at once.

A mood changes how fast it turns, not where it is. With `drawAgent` alone, give it `angle` (radians) when `spin` or `think`
changes as it goes, and add to it yourself each frame: left out it is `t × (spin + think × 1.4)`, so after an hour a small
change of `think` would whirl it round. Call `resetAgentGlyphs()` once JetBrains Mono has loaded (`agent()` does it itself).

The canvas is a picture to a screen reader: give it `role="img"` and an `aria-label`, or `aria-hidden="true"`.

An agent of its own (North Star's mascot, with its moods) builds on the same parts: `lattice(n)` (the dots),
`projector(spin, tilt)` (turned and tilted, as seen), `shade(x, y, z)` (how bright), `glyphIndex(b)` (which glyph) and
`nearEye(x, y, eye)` (the clear margin round an eye).
