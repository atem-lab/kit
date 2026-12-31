// Pass: going from one page to another as one movement. The page left says where the click was and the field's time
// (in the next page's address, after #atem-pass=; nothing is kept in the browser);
// the page arriving takes the field on from that time and sweeps from that point (carve.js), and, where the browser
// moves between pages with a view transition, shows the page left outside the wave's front, so the new page opens
// behind the wave and the old one goes ahead of it.
//
//   // the page left (a link's click):
//   import { leave } from '@atem-lab/kit/pass.js';
//   link.addEventListener('click', (e) => leave(e, { time: field.time }));
//
//   // the page arriving:
//   import { arrive, reveal } from '@atem-lab/kit/pass.js';
//   const from = arrive();                           // { x, y, time } when it came by leave(), or null
//   if (from) { const c = carve(canvas, { start: from.time, face: 'stone', live: 0 });
//               reveal({ duration: SWEEP.duration, radius: (k) => c.front(from.x, from.y, k), ...from })
//                 .then((r) => c.sweep({ x: from.x, y: from.y, to: 'glyphs', step: r && r.seek })); }
// (step: the reveal goes on with the sweep's frames, so a slow frame holds both and neither runs ahead.)
//
// Both pages need CSS, and a classic script in their <head> (HEAD below: a module runs too late for the browser's
// event). The script keeps the transition the browser starts and holds the new page hidden (up to 4 s, and 4 s again from
// arrive()) until reveal() takes over; the CSS turns on transitions between pages and the browser's own cross-fade and
// resizing off for this move (its type, atem-pass; the page's other moves keep theirs). Put it after any rule of the
// page's own for transitions between pages, and give the page's own types only to a move without #atem-pass= in the
// address (else its slide, say, runs until this module has loaded):
//   @view-transition { navigation: auto; }
//   html:active-view-transition-type(atem-pass)::view-transition-group(root) { animation: none; }
//   html:active-view-transition-type(atem-pass)::view-transition-old(root),
//   html:active-view-transition-type(atem-pass)::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
// A move between them not made by leave() (the back button, a typed address) is left to the page: its own transition,
// if it has one. A browser without view transitions between pages (Firefox today) just loads the page, which still sweeps.

// What the page left says goes in the next page's address, after #atem-pass= (never sent to a server, and nothing kept
// in the browser), and the page arriving takes it out at once: x, y, the window's width and height, the field's time, and
// when (ms), each a number; then the link's own #place, if it had one.
const KEY = 'atem-pass', FRESH_MS = 10000;
/** The classic script each page has in its <head>, before anything else (as it is: it is not run from here). */
export const HEAD = "addEventListener('pagereveal',function(e){var v=e.viewTransition;window.atemReveal=v||null;if(v&&location.hash.indexOf('#atem-pass=')===0){v.types&&v.types.add('atem-pass');v.ready.then(function(){window.atemHold=document.documentElement.animate([{clipPath:'circle(0px at 50% 50%)'},{clipPath:'circle(0px at 50% 50%)'}],{duration:4000,pseudoElement:'::view-transition-new(root)'})},function(){})}},{once:true})";
// The browser's own cross-fade off, and its resizing of the page (a phone's address bar shown again on the new page),
// for this move only (its type, atem-pass); the page's other moves keep theirs.
const STYLE = 'html:active-view-transition-type(atem-pass)::view-transition-group(root){animation:none}html:active-view-transition-type(atem-pass)::view-transition-old(root),html:active-view-transition-type(atem-pass)::view-transition-new(root){animation:none;mix-blend-mode:normal}';

// The rule above, in the page (it should be in the page's CSS too, for a transition starting before this module runs).
function addStyle() {
  if (typeof document === 'undefined' || document.getElementById('atem-pass')) return;
  const s = document.createElement('style');
  s.id = 'atem-pass'; s.textContent = STYLE;
  document.head.append(s);
}

if (typeof window !== 'undefined') addStyle();

/**
 * Leave by a link's click: keep where it was and the field's time for the next page, then go there. A click that opens
 * elsewhere (a modifier key, another button, a target) is left to the browser. href: where to (the link's own when left
 * out); time: the field's time (seconds).
 */
export function leave(event, { href, time } = {}) {
  const a = event && event.target && event.target.closest ? event.target.closest('a') : null;
  if (event && (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return false;
  if (a && ((a.target && a.target !== '_self') || a.hasAttribute('download'))) return false;
  const to = new URL(href || (a && a.href) || location.href, location.href);
  // (a place in this same page is the browser's to go to)
  if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return false;
  if (event) event.preventDefault();
  // A link opened from the keyboard has no point of its own (detail 0): the middle of the link.
  const box = a && event.detail === 0 && a.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : event ? event.clientX : innerWidth / 2, y = box ? box.top + box.height / 2 : event ? event.clientY : innerHeight / 2;
  const place = encodeURIComponent(to.hash.slice(1));
  to.hash = `${KEY}=${[x, y, innerWidth, innerHeight, Number.isFinite(time) ? time : '', Date.now()].map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)).join(',')}${place && ',' + place}`;
  location.assign(to.href);
  return true;
}

/**
 * Whether this page came by leave(): { x, y, time } (the click in this page's CSS px, the field's time or null), or null.
 * Read once (it is taken out of the address): call it before anything reads location.hash. A page not arriving this
 * way is left to the page (its own transition between pages, if it has one).
 */
export function arrive() {
  let record = null;
  const m = location.hash.match(new RegExp(`^#${KEY}=([^&]*)$`));
  if (m) {
    // Out of the address at once (a reload, a copied link or the back button opens the page as usual).
    // The link's own #place is put back, and gone to (the browser saw another).
    const said = m[1].split(','), plain = (s) => { try { return decodeURIComponent(s); } catch { return s; } }, place = plain(said[6] || '');
    history.replaceState(history.state, '', location.pathname + location.search + (place && '#' + place));
    const to = place && document.getElementById(plain(place));
    if (to) to.scrollIntoView();
    const [x, y, w, h, time, at] = said.map((v) => (v === '' ? NaN : Number(v)));
    record = { x, y, w, h, time, at };
  }
  const ok = record && Number.isFinite(record.at) && Math.abs(Date.now() - record.at) < FRESH_MS && Number.isFinite(record.x) && Number.isFinite(record.y);
  // A stale one lets go of the hold the <head> script put on the page (if it did).
  if (!ok) { if (record) revealed().then((vt) => vt && vt.ready.then(unhold, () => {})); return null; }
  // The browser's transition is this move's from now (no cross-fade, no type of the page's own), and the new page stays
  // hidden until reveal() runs: 4 s from now (the page is running; a slow phone may have taken most of the <head>
  // script's 4 s to get here).
  revealed().then((vt) => { if (vt) { own(vt); vt.ready.then(() => { if (window.atemHold) window.atemHold.currentTime = 0; else window.atemHold = hide(); }, () => {}); } });
  // The same point of the window if it changed size meanwhile.
  const sx = record.w ? innerWidth / record.w : 1, sy = record.h ? innerHeight / record.h : 1;
  return { x: record.x * sx, y: record.y * sy, time: Number.isFinite(record.time) ? record.time : null };
}

// The browser's transition to this page: its pagereveal may come before this module runs (the <head> script kept it)
// or after (a module usually runs first); a browser without the event has none.
function revealed() {
  if (window.atemReveal !== undefined || !('onpagereveal' in window)) return Promise.resolve(window.atemReveal || null);
  // It comes before the page's first frame: once that frame runs, it has been and gone, unkept (no HEAD in this page).
  return new Promise((r) => {
    addEventListener('pagereveal', (e) => r(e.viewTransition || null), { once: true });
    requestAnimationFrame(() => r(null));
  });
}
// The new page hidden (a circle of nothing) for up to 4 s, as the <head> script does when it runs first.
function hide() { return document.documentElement.animate([{ clipPath: 'circle(0px at 50% 50%)' }, { clipPath: 'circle(0px at 50% 50%)' }], { duration: 4000, pseudoElement: '::view-transition-new(root)' }); }
// This move is the sweep's: a type the page gives its own transitions (a slide, say) is taken away, and its own given.
function own(vt) { addStyle(); if (vt.types && vt.types.clear) { vt.types.clear(); vt.types.add('atem-pass'); } }
// The hold on the new page, let go once the reveal runs.
function unhold() { if (window.atemHold) { window.atemHold.cancel(); window.atemHold = null; } }

/**
 * The page left shows outside the wave, the new page within it: the browser's transition runs `duration` seconds, the
 * new page clipped to a circle round (x, y) whose radius, when k of the time has gone (0..1), is radius(k) in CSS px
 * (carve's front(x, y, k)). A promise kept as it starts (start the sweep then, so the two keep step), with { seek }:
 * seek(k) puts the reveal at k of its time (1: done), for the sweep to call each frame it draws (carve's sweep({ step })),
 * so the two go on together however the frames come; told nothing for a quarter of a second, it goes on by the clock from
 * where it is. Without a transition, kept at once with nothing (the page is simply there).
 */
export function reveal({ x, y, duration, radius }) {
  return revealed().then((vt) => {
    window.atemReveal = null;
    if (!vt) { unhold(); return; }
    return run(vt, { x, y, duration, radius });
  });
}
function run(vt, { x, y, duration, radius }) {
  own(vt);
  const n = 24, frames = [];
  for (let i = 0; i <= n; i++) frames.push({ clipPath: `circle(${radius(i / n).toFixed(1)}px at ${x}px ${y}px)`, offset: i / n });
  return vt.ready.then(() => {
    const ms = duration * 1000, anim = document.documentElement.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-new(root)' });
    unhold();
    let watch = 0;
    const seek = (k) => {
      clearTimeout(watch);
      if (anim.playState === 'finished') return;
      if (!(k < 1)) { anim.finish(); return; }
      anim.pause(); anim.currentTime = Math.max(0, k) * ms;
      watch = setTimeout(() => anim.play(), 250);
    };
    return { seek };
  }, () => {});
}
