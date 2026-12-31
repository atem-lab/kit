# The mark and the name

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
With `reduced: true` it is there at once; the system's reduced-motion setting is never read. The colour is drawn on a small canvas
(`drop.js`) that is in the page only while it moves: at rest the cursor is CSS. All names share one WebGL context, made
the first time one writes; without WebGL, or once the browser has taken the context, the drop spreads round and soft on a
2D canvas, and the writing is the same.

The favicon is the cursor alone, with nothing under it: the whole height of its 16-px grid (8 × 16 at x 4, y 0), so a tab's own colour is its ground and the edges stay sharp at 16, 32 and 48 px. A frame of the field turns to mud that small, so each product's is drawn by hand from the same colours and holds still: ATEM's a field of all of them, a product's one wave in its own shades (`favParts` in `mark.js`; `faviconSvg` is the same picture). The touch and app icons are that same cursor, 62 % of the height, on a black square (iOS and Android need an opaque one; a see-through file is painted black by iOS anyway): `mode: 'bleed'`.

The cursor's pictures stand in `name.css` too, so that a page needs no script to show a name. After a change to a cursor's
colours, `npm run name-css` writes them anew (the checks fail while they are old).
