# What changed, and what to do about it

One entry a version, newest first; it is also the release's notes. **Do this** is what an app has to change when it takes that
version, whatever version it comes from in between.

## v0.23.1

**Do this**

- `typeName`: nothing. If you gave `reduced: false` only so that it always writes, you can take it out.

**Bugs gone**

- The name's cursor writes under the system's reduced-motion setting too, as everything else here moves: only an app's own
  `reduced: true` makes it go there at once.

## v0.23.0

**Do this**

- An app that draws the agent itself (`drawAgent`, as the site's North Star page does) and lets `think` or `spin` change as it
  goes: keep the angle yourself and give it as `angle`. Each frame: `angle += dt * (0.3 + 1.4 * think)`. Without it the
  agent whirls whenever it starts or stops thinking, the more the longer the page has been open. `agent()` does it itself.
- `drawMolten`: `spin` is `angle` now (it always was an angle).
- `field.js` no longer exports `programs()`; nobody used it.
- A page whose pass goes to a link with a `#place`: nothing to do, but drop any code of your own that put it back.

**Bugs gone**

- The small files (`min.zip`) lost every colour past the sixth: a space was taken out of a shader. `src/` was right.
- Carve on a slow machine gives way with all it draws, not only the last step; a carve held still is drawn again once its face
  has loaded; a `background` of your own is the ground everywhere; at `dim` 0 and without WebGL it asks for no frames.
- Obsidian made paused shows its start (40 s), not the field's sparse first moment.
- A slow spell isn't for ever: full detail is tried again after ten seconds, a minute, six minutes …
- The pass: a link opened from the keyboard sweeps from the link, not from the corner; its `#place` arrives; a download and a
  place in the same page are the browser's; without `HEAD` in the page `reveal()` still ends.
- Errors: an odd character in a file's name, a long path or an odd version no longer costs the whole report; a short message no
  longer cuts a file's name in Firefox and Safari; `watch()` works in a worker.
- `--name-size` holds on phones 360 px wide and under.
- The agent: a canvas with no box (`display: none`) draws nothing.

**New**

- JetBrains Mono has Turkish and the rest of Latin Extended (ğ ş İ …), in a file of its own that only a page using them fetches.
- `living()` in `agent.js`: what `agent()` and `molten()` share, for an agent of your own.
- Carve works out its stone at half the detail where only the glyphs show.
- `name.css` and the other CSS come without their comments in the small files.
- A tag's download no longer holds `banners/`: 4.2 → 0.5 MB.
- For whoever changes the kit: this file; a page of docs per module; the checks by area (`npm run check -- carve`);
  `npm run name-css`; `npm run release`, which can make a tag only once the checks have passed.

## v0.22.0

**Do this**

- `mark.js`: take out `variant`, `on` and `plain` (there is one cursor per product, in its colours, and it doesn't blink), and
  `blinkOn()`. In `word()` give `base: 0.9 * m`, not `0.86 * m`, or the cursor's head is cut off.
- `name.css`: take out `data-cursor`, `data-plain` and `data-stacked`. Inside a product use the short name (`data-bare`,
  `nameHTML(product, { bare: true })`), outside it the long one.
- An own cursor blinking after the name: take it out, or let `typeName` write.

**New**: one cursor per product, that turns to ink, blinks and writes, and then takes its colour as a drop spreads in water
(`typeName`, `say()`, `drop.js`); 29 forms of the name are down to 7; new letter spacing.

## v0.21.1

`errors.js` leaves out the browser's harmless ResizeObserver notice.

## v0.21.0

**New**: `errors.js`, by which any app tells ATEM's server what broke, bare of anything personal.

## v0.20.0

**New**: the backoffice's mark (`backoffice`), which has no link preview: `og()` refuses it.

## v0.19.0

A backdrop or an agent out of view draws nothing and asks for no frames, unless it has `onFrame` or `onDrawn`. Molten comes back
after a lost GPU context. `whileSeen()` in `agent.js`.

Before that: the [releases](https://github.com/atem-lab/kit/releases) and the commits.
