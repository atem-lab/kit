# The pass

Going from one page to the next as one movement: the page left puts the click and the field's time in the next page's
address (after `#atem-pass=`, never sent to a server; nothing is kept in the browser), and the page arriving takes it out
at once, takes the field on from that time and sweeps from that point; where the browser moves between pages with a view
transition (Chrome, Edge, Safari 18.2), the page left shows outside the front and the new page opens within it.

```js
// The page left, on a link's click (a modified click, another button, another site, a download or a place in this same page is left to the browser):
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
one (a type it gives its transitions is taken away for the sweep's); without view transitions between pages the page just loads, and still sweeps.

A link opened from the keyboard has no point of its own: the sweep starts from the link's middle. A link's own `#place`
goes along and is put back by `arrive()`, which scrolls to it. In a page without `HEAD`, `reveal()` resolves with `null`
after the first frame: the browser's event has been and gone.
