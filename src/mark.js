// ATEM's mark: a terminal block cursor (a 1:2 cell). Every product has two:
//   solid  — the cursor in the product's colour, blinking (white ATEM, cyan North Star, red Orrery;
//            the backoffice has none: it is `still`, always the colour one);
//   colour — the cursor filled with the product's colours, never moving: the favicon's picture, drawn by hand (all of
//            the field's colours for ATEM, the product's shades for the others, tokens.js `ramp`): the favicon, the
//            touch and app icons (variant 'fav'), and the logo for files (word's variant 'colour').
//
//   import * as mark from '@atem-lab/kit/mark.js';
//   mark.icon(ctx, 32, { product: 'ns' });                                    // a favicon: the cursor alone, in colour
//   mark.icon(ctx, 180, { product: 'atem', variant: 'fav', mode: 'bleed' });   // a touch icon
//   function frame(t) { ...draw the solid one with on: blinkOn(t)...; requestAnimationFrame(frame); }
// Text needs fonts.css loaded first (document.fonts.load).
import { colors, products, blinkOn } from './tokens.js';

export { products, blinkOn };

// ── The favicon: the colour cursor alone, with no ground under it, the whole height of its 16-px grid (8 × 16 at x 4,
// y 0), so a tab's own colour is its ground and the colours get every pixel there is. A frame of the field is mud at
// 16 px, so each is drawn by hand from the same colours and never moves: ATEM's a field of all of them (a ground from
// blue to magenta and three soft rounds: cyan, green, red), a product's one wave coming down in its ramp's shades. All
// in the grid's units.
const FAV = [4, 0, 8, 16];
// The red of ATEM's lower right corner (a yellow there went orange over the magenta).
const RED = '#ff1a1a';
function favParts(product) {
  const ramp = products[product].ramp;
  // The backoffice's: the wave in black and white, its light edged with obsidian's ice blue and copper.
  if (product === 'backoffice') return { ground: [ramp[1], '#2b2a3a'], rounds: [], waves: [
    ['M2 17 C6 13 12 15 15 11', ramp[0], 6, 1.4, 0.85],
    ['M1 2.6 C4 9.6 12 5.6 14 12.6', '#d98a4e', 3, 1, 0.75],
    ['M1 0.4 C4 7.4 12 3.4 14 10.4', ramp[2], 5, 1, 1],
    ['M1 1.4 C4 8 12 4.2 14 11', ramp[3], 2.6, 0.7, 1],
  ] };
  // rounds: [cx, cy, r, colour], fading out to r. waves: [path, colour, width, blur, opacity], blurred strokes.
  if (!ramp) return { ground: [colors.blue, colors.magenta], rounds: [[4, 1, 7, colors.cyan], [12, 15, 7, RED], [12, 5, 4, colors.green]], waves: [] };
  return { ground: [ramp[1], ramp[1]], rounds: [], waves: [
    ['M2 17 C6 13 12 15 15 11', ramp[0], 5, 1.4, 0.7],
    ['M1 -1 C4 6 12 2 14 9', ramp[2], 7, 1.3, 1],
    ['M2 0 C5 5 11 2 13 7', ramp[3], 1.4, 0.6, 0.8],
  ] };
}
// On a context scaled so one unit is one grid pixel (k device pixels). The waves' blur is the context's `filter`
// (Chrome and Firefox, and so the icons the kit's scripts draw); where a browser has none they come out unblurred.
function fav(ctx, k, product) {
  const [x, y, w, h] = FAV, P = favParts(product);
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, P.ground[0]); g.addColorStop(1, P.ground[1]);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  for (const [cx, cy, r, c] of P.rounds) {
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, c); rg.addColorStop(1, c + '00');
    ctx.fillStyle = rg; ctx.fillRect(x, y, w, h);
  }
  ctx.lineCap = 'round';
  for (const [d, c, lw, blur, a] of P.waves) {
    ctx.filter = `blur(${blur * k}px)`; ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.stroke(new Path2D(d));
  }
}
// The colour cursor: the favicon's 8 × 16 laid over a rectangle (1 : 2), whatever the context's scale is, so a file, a
// link preview, an icon and a tab all show the same cursor. It never moves: the one that does anything is the solid one.
function favIn(ctx, x, y, w, h, product) {
  const [fx, fy, fw, fh] = FAV, m = ctx.getTransform();
  ctx.save();
  ctx.translate(x, y); ctx.scale(w / fw, h / fh); ctx.translate(-fx, -fy);
  fav(ctx, Math.hypot(m.a, m.b) * w / fw, product);
  ctx.restore();
}

/**
 * An icon, px device pixels square.
 *   mode 'fav':   the favicon: the colour cursor alone on nothing, 8×16 on its 16-px grid (x 4, y 0), its edges sharp at
 *                 16, 32 and 48. Always this one picture: `variant` and `on` change nothing.
 *   mode 'bleed': a full black square (iOS, Android and macOS round the corners themselves), the cursor 44 % tall.
 *                 variant 'fav' is the favicon's picture as the cursor, 62 % tall, so a home screen shows what a tab shows.
 * on: false draws the blink's off frame (solid only; the colour cursor never blinks).
 */
export function icon(ctx, px, { product = 'atem', variant = 'solid', mode = 'fav', on = true } = {}) {
  if (products[product].still) variant = 'fav';
  const B = mode === 'fav' ? 16 : 100, k = px / B;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px); ctx.scale(k, k);
  if (mode === 'fav') { fav(ctx, k, product); ctx.restore(); return; }
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, B, B);
  // On whole device pixels, so its edges stay sharp at any size (180, 192, 512 …).
  // The favicon's cursor is bigger (62 % tall): a home screen draws the icon small, and its colours need the room.
  const [l, t, r, b] = variant === 'fav' ? [34.5, 19, 65.5, 81] : [39, 28, 61, 72];
  const x0 = Math.round(l * k), y0 = Math.round(t * k), x1 = Math.round(r * k), y1 = Math.round(b * k);
  const [x, y, w, h] = [x0 / k, y0 / k, (x1 - x0) / k, (y1 - y0) / k];
  if (variant === 'fav') favIn(ctx, x, y, w, h, product);
  else if (on) { ctx.fillStyle = products[product].ink; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}

// The name, as the site sets it: ATEM in Plus Jakarta Sans at 520, each letter spaced by hand; for a product, ATEM and an upright bar
// in the name's ink, then the product's label in its own face and colour; then the cursor. ATEM is 1.04 m in every name,
// so the cursor is one size in all of them: 0.43 × 0.86 of ATEM's size (a little taller than its capitals, 0.745),
// standing on the baseline, as the home page's slab does; the bar is as tall and stands there too. A product's label is
// set at the size whose capitals stand as tall as ATEM's (LABEL), on ATEM's baseline, the cursor 0.06 m after it (GAP). So
// that a box 1.04 m tall with `base` at 0.86 m holds either, ATEM alone sits 0.18 m below `base`.
// Capitals: Plus Jakarta Sans 0.745 em, JetBrains Mono 0.741 em, Major Mono Display 0.711 em (of 0.9 m).
// The space after each letter, in em of ATEM's size: the name's -0.045, and A–T -0.110, T–E +0.015, E–M -0.010 more
// (chosen by eye on the home page, 2026-12-07). name.css says the same (.lab, .atem-a, .atem-t, .atem-e).
const ATEM = 'ATEM', ATEM_ALONE = 1.04, ALONE_CURSOR = { w: 0.43, h: 0.86 };
// A label's size in m: its capitals as tall as ATEM's (1.04 × 0.745 m).
const LABEL = { mono: (1.04 * 0.745) / 0.741, major: (1.04 * 0.745) / 0.711, lab: 1.04 };
// From a label to its cursor, in m: a label in ATEM's own face stands nearer to it, so it gets more.
const GAP = { mono: 0.06, major: 0.06, lab: 0.177 };
export const ATEM_SPACING = Object.freeze([-0.155, -0.03, -0.055, -0.045]);
/** ATEM in HTML with its letters spaced as here (name.css): inside `.lab`, or with name.css's classes anywhere. */
export const ATEM_HTML = '<span class="atem-a">A</span><span class="atem-t">T</span><span class="atem-e">E</span>M';
const BAR = { gap: 0.32, w: 0.09 };
const atemFont = (s) => `520 ${s}px "Plus Jakarta Sans"`;
// Where each letter of ATEM starts, and the width with the space after M, at size s, in the context's font (set to
// atemFont(s), letter spacing 0): each letter's own advance and the spacing after it, no kerning (name.css turns it
// off: the spacing is all of it).
function atemPlaces(ctx, s) {
  const xs = []; let x = 0;
  for (let i = 0; i < ATEM.length; i++) { xs.push(x); x += ctx.measureText(ATEM[i]).width + ATEM_SPACING[i] * s; }
  return { xs, width: x };
}
const atemSize = (m) => ATEM_ALONE * m;
const FACE = { mono: '"JetBrains Mono"', major: '"Major Mono Display"', lab: '"Plus Jakarta Sans"' };
const productFont = (p, m, f = products[p].face) => `${f === 'lab' ? 520 : 400} ${LABEL[f] * m}px ${FACE[f]}`;
const productSpacing = (p, m, f = products[p].face) => (f === 'major' ? '0px' : `${-0.045 * LABEL[f] * m}px`);
// The label as far as it is typed: all of it, or its first `typed` letters (name.js types it after ATEM one at a time).
const shown = (product, typed) => (typed == null ? products[product].label : products[product].label.slice(0, Math.max(0, typed)));
// Measured in the context's own state, put back after (its font and spacing stay the caller's). bare: the product's
// name alone, no ATEM and no bar.
function layout(ctx, m, product, bare, typed) {
  ctx.save();
  try { return measure(ctx, m, product, bare, typed); } finally { ctx.restore(); }
}
function measure(ctx, m, product, bare, typed) {
  const s = atemSize(m);
  let atemW = 0;
  if (!bare || product === 'atem') {
    ctx.font = atemFont(s);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    atemW = atemPlaces(ctx, s).width;
  }
  if (product === 'atem') return { atemW, labelX: atemW, cursorX: atemW + 0.12 * s, width: atemW + (0.12 + ALONE_CURSOR.w) * s };
  const labelX = bare ? 0 : atemW + (2 * BAR.gap + BAR.w) * m;
  ctx.font = productFont(product, m);
  if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
  const cx = labelX + ctx.measureText(shown(product, typed)).width + GAP[products[product].face] * m;
  return { atemW, labelX, cursorX: cx, width: cx + ALONE_CURSOR.w * s };
}
/** The name's width at mono size m. */
export const wordWidth = (ctx, { m, product = 'atem', bare = false, typed }) => layout(ctx, m, product, bare, typed).width;
/**
 * The name, its baseline at `base`. Returns its width. The cursor and the bar stand on the name's baseline; ATEM alone
 * stands 0.18 m below `base`: a canvas `wordWidth` wide and 1.04 m tall, with base 0.86 m, holds the name.
 * bare: a product's name alone (no ATEM, no bar). typed: only the label's first letters (0: the bar and the cursor).
 * plain: the label in the name's ink, only the cursor in the product's colour.
 * variant 'colour' is the logo for files: the favicon's cursor after the name.
 */
export function word(ctx, { m, x = 0, base, product = 'atem', bare = false, typed, plain = false, variant = 'solid', on = true, light = false }) {
  const L = layout(ctx, m, product, bare, typed), P = products[product];
  const ink = light ? '#111111' : '#ffffff', toneInk = product === 'atem' || P.still ? ink : P.ink;
  ctx.save();
  const s = atemSize(m), y = product === 'atem' ? base + 0.18 * m : base, h = ALONE_CURSOR.h * s;
  if (!bare || product === 'atem') {
    ctx.font = atemFont(s);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = ink;
    atemPlaces(ctx, s).xs.forEach((ax, i) => ctx.fillText(ATEM[i], x + ax, y));
    // The bar: upright, as tall as the cursor, in ATEM's ink; the product's colour starts after it.
    if (product !== 'atem') ctx.fillRect(x + L.atemW + BAR.gap * m, y - h, BAR.w * m, h);
  }
  if (product !== 'atem') {
    ctx.font = productFont(product, m);
    if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
    ctx.fillStyle = plain ? ink : toneInk; ctx.fillText(shown(product, typed), x + L.labelX, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  const cx = x + L.cursorX, w = ALONE_CURSOR.w * s, top = y - h;
  if (variant === 'colour' || P.still) favIn(ctx, cx, top, w, h, product);
  else if (on) { ctx.fillStyle = toneInk; ctx.fillRect(cx, top, w, h); }
  ctx.restore();
  return L.width;
}

/** The link preview, drawn into W × H (designed at 1200 × 630): the name with the colour cursor. */
export function og(ctx, W, H, product = 'atem') {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.scale(W / 1200, H / 630);
  const m = product === 'atem' ? 170 : 104;
  word(ctx, { m, x: 100, base: product === 'atem' ? 360 : 345, product, variant: 'colour' });
  ctx.font = '500 26px "Geist Mono"'; if ('letterSpacing' in ctx) ctx.letterSpacing = '2.6px';
  ctx.fillStyle = '#8a8a8a';
  ctx.fillText(product === 'atem' ? 'ATEM-LAB.COM' : `ATEM-LAB.COM/${products[product].slug.toUpperCase()}`, 100, 548);
  if (product === 'atem') {
    ctx.textAlign = 'right';
    ctx.fillStyle = products.ns.ink; ctx.fillText('NORTH STAR', 910, 548);
    ctx.fillStyle = products.orrery.ink; ctx.fillText('ORRERY', 1100, 548);
  }
  ctx.restore();
}

/** The favicon as SVG, for a product: the same picture `icon` draws in mode 'fav'. */
export function faviconSvg(product = 'atem') {
  const [x, y, w, h] = FAV, P = favParts(product), box = `x="${x}" y="${y}" width="${w}" height="${h}"`;
  const defs = `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}"><stop offset="0" stop-color="${P.ground[0]}"/><stop offset="1" stop-color="${P.ground[1]}"/></linearGradient>`
    + P.rounds.map(([cx, cy, r, c], i) => `<radialGradient id="r${i}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')
    + P.waves.map((v, i) => `<filter id="f${i}" filterUnits="userSpaceOnUse" x="-12" y="-12" width="40" height="40"><feGaussianBlur stdDeviation="${v[3]}"/></filter>`).join('')
    + (P.waves.length ? `<clipPath id="c"><rect ${box}/></clipPath>` : '');
  const waves = P.waves.map(([d, c, lw, , a], i) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${lw}" stroke-linecap="round" opacity="${a}" filter="url(#f${i})"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><defs>${defs}</defs><rect ${box} fill="url(#g)"/>`
    + P.rounds.map((_, i) => `<rect ${box} fill="url(#r${i})"/>`).join('')
    + (waves ? `<g clip-path="url(#c)">${waves}</g>` : '') + '</svg>';
}
