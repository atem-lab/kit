// ATEM's mark: a terminal block cursor (a 1:2 cell), filled with the product's colours: all of the field's for ATEM, the
// product's shades for the others (tokens.js `ramp`). One picture, drawn by hand, wherever the cursor is: the favicon,
// the touch and app icons, and after the name. At rest it never moves; in HTML it writes (name.js's typeName).
//
//   import * as mark from '@atem-lab/kit/mark.js';
//   mark.icon(ctx, 32, { product: 'ns' });                       // a favicon: the cursor alone
//   mark.icon(ctx, 180, { product: 'atem', mode: 'bleed' });     // a touch icon
//   mark.word(ctx, { m: 48, base: 0.9 * 48, product: 'ns' });   // the name
// Text needs fonts.css loaded first (document.fonts.load).
import { colors, products } from './tokens.js';

export { products };

// ── The favicon: the colour cursor alone, with no ground under it, the whole height of its 16-px grid (8 × 16 at x 4,
// y 0), so a tab's own colour is its ground and the colours get every pixel there is. A frame of the field is mud at
// 16 px, so each is drawn by hand from the same colours and never moves: ATEM's a field of all of them (a ground from
// blue to magenta and three soft rounds: cyan, green, red), a product's one wave coming down in its ramp's shades. All
// in the grid's units.
const FAV = [4, 0, 8, 16];
// The red of ATEM's lower right corner (a yellow there went orange over the magenta).
const RED = '#ff1a1a';
// The low wave, at the cursor's foot: never so dark that the foot sinks into a black ground (at least 3 : 1 on it), which
// made the cursor look as if it stood above the letters' line.
const FOOT = { ns: '#1a4fe0', orrery: '#c21a44', backoffice: '#66738a' };
function favParts(product) {
  const ramp = products[product].ramp;
  // The backoffice's: the wave in black and white, its light edged with obsidian's ice blue and copper.
  if (product === 'backoffice') return { ground: [ramp[1], '#2b2a3a'], rounds: [], waves: [
    ['M2 17 C6 13 12 15 15 11', FOOT[product], 6, 1.4, 0.85],
    ['M1 2.6 C4 9.6 12 5.6 14 12.6', '#d98a4e', 3, 1, 0.75],
    ['M1 0.4 C4 7.4 12 3.4 14 10.4', ramp[2], 5, 1, 1],
    ['M1 1.4 C4 8 12 4.2 14 11', ramp[3], 2.6, 0.7, 1],
  ] };
  // rounds: [cx, cy, r, colour], fading out to r. waves: [path, colour, width, blur, opacity], blurred strokes.
  if (!ramp) return { ground: [colors.blue, colors.magenta], rounds: [[4, 1, 7, colors.cyan], [12, 15, 7, RED], [12, 5, 4, colors.green]], waves: [] };
  return { ground: [ramp[1], ramp[1]], rounds: [], waves: [
    ['M2 17 C6 13 12 15 15 11', FOOT[product], 5, 1.4, 0.7],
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
// The cursor: the favicon's 8 × 16 laid over a rectangle (1 : 2), whatever the context's scale is, so a file, a
// link preview, an icon and a tab all show the same cursor.
function favIn(ctx, x, y, w, h, product) {
  const [fx, fy, fw, fh] = FAV, m = ctx.getTransform();
  ctx.save();
  ctx.translate(x, y); ctx.scale(w / fw, h / fh); ctx.translate(-fx, -fy);
  fav(ctx, Math.hypot(m.a, m.b) * w / fw, product);
  ctx.restore();
}

/**
 * An icon, px device pixels square.
 *   mode 'fav':   the favicon: the cursor alone on nothing, 8×16 on its 16-px grid (x 4, y 0), its edges sharp at 16, 32
 *                 and 48.
 *   mode 'bleed': the same cursor, 62 % tall, on a full black square (iOS, Android and macOS round the corners
 *                 themselves), so a home screen shows what a tab shows.
 */
export function icon(ctx, px, { product = 'atem', mode = 'fav' } = {}) {
  const B = mode === 'fav' ? 16 : 100, k = px / B;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px); ctx.scale(k, k);
  if (mode === 'fav') { fav(ctx, k, product); ctx.restore(); return; }
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, B, B);
  // On whole device pixels, so its edges stay sharp at any size (180, 192, 512 …).
  const [x0, y0, x1, y1] = [34.5, 19, 65.5, 81].map((v) => Math.round(v * k) / k);
  favIn(ctx, x0, y0, x1 - x0, y1 - y0, product);
  ctx.restore();
}

// The name, as the site sets it: ATEM in Plus Jakarta Sans at 520, each letter spaced by hand; for a product, ATEM and an upright bar
// in the name's ink, then the product's label in its own face (in the name's ink too, or its `tone`); then the cursor.
// ATEM is 1.04 m in every name, so the cursor is one size in all of them: 0.43 × 0.86 of ATEM's size, taller than its
// capitals (0.745); the bar is as tall as the capitals. A product's label is set at the size whose capitals stand as tall
// as ATEM's (LABEL), on ATEM's baseline. So that a box 1.04 m tall with `base` at 0.9 m holds either, the whole cursor
// too, ATEM alone sits 0.14 m below `base`.
// Capitals: Plus Jakarta Sans 0.745 em, JetBrains Mono 0.741 em, Major Mono Display 0.711 em (of 0.9 m).
// The space after each letter, in em of ATEM's size: A's foot goes under T's arm, so at even distances the air between
// the two is a quarter less than between T and E; opened until the three look alike (chosen by eye, 2026-12-31).
// name.css says the same (.lab, .atem-a, .atem-t, .atem-e).
const ATEM = 'ATEM', ATEM_ALONE = 1.04, ALONE_CURSOR = { w: 0.43, h: 0.86 };
// A label's size in m: its capitals as tall as ATEM's (1.04 × 0.745 m).
const LABEL = { mono: (1.04 * 0.745) / 0.741, major: (1.04 * 0.745) / 0.711, lab: 1.04 };
// The cursor's seat after each face's last letter (M; r, y, e), in m: `gap` from the label's end, which with the room the
// letter itself leaves at its right looks alike in every name; `drop` under the baseline: M stands on it with both feet,
// a narrow or a round foot barely touches it, and beside one a cursor on the line seems to float. name.css: --gap, --drop.
const SEAT = { atem: [0.125, 0], mono: [0.108, 0.02], major: [0.028, 0.026], lab: [0.136, 0.016] };
export const ATEM_SPACING = Object.freeze([-0.12, -0.04, -0.04, -0.045]);
/** ATEM in HTML with its letters spaced as here (name.css): inside `.lab`, or with name.css's classes anywhere. */
export const ATEM_HTML = '<span class="atem-a">A</span><span class="atem-t">T</span><span class="atem-e">E</span>M';
const BAR = { gap: 0.32, w: 0.09, h: 1.04 * 0.745 };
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
  if (product === 'atem') return { atemW, labelX: atemW, cursorX: atemW + SEAT.atem[0] * m, width: atemW + SEAT.atem[0] * m + ALONE_CURSOR.w * s };
  const labelX = bare ? 0 : atemW + (2 * BAR.gap + BAR.w) * m;
  ctx.font = productFont(product, m);
  if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
  const cx = labelX + ctx.measureText(shown(product, typed)).width + SEAT[products[product].face][0] * m;
  return { atemW, labelX, cursorX: cx, width: cx + ALONE_CURSOR.w * s };
}
/** The name's width at mono size m. */
export const wordWidth = (ctx, { m, product = 'atem', bare = false, typed }) => layout(ctx, m, product, bare, typed).width;
/**
 * The name, its baseline at `base`. Returns its width. ATEM alone stands 0.14 m below `base`: a canvas `wordWidth` wide
 * and 1.04 m tall, with base 0.9 m, holds the name.
 * bare: a product's name alone (no ATEM, no bar). typed: only the label's first letters (0: the bar and the cursor).
 * light: dark letters, for a light ground.
 */
export function word(ctx, { m, x = 0, base, product = 'atem', bare = false, typed, light = false }) {
  const L = layout(ctx, m, product, bare, typed), P = products[product], ink = light ? '#111111' : '#ffffff';
  ctx.save();
  const s = atemSize(m), y = product === 'atem' ? base + 0.14 * m : base, h = ALONE_CURSOR.h * s;
  if (!bare || product === 'atem') {
    ctx.font = atemFont(s);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = ink;
    atemPlaces(ctx, s).xs.forEach((ax, i) => ctx.fillText(ATEM[i], x + ax, y));
    // The bar: upright, as tall as the capitals, in ATEM's ink.
    if (product !== 'atem') ctx.fillRect(x + L.atemW + BAR.gap * m, y - BAR.h * m, BAR.w * m, BAR.h * m);
  }
  if (product !== 'atem') {
    ctx.font = productFont(product, m);
    if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
    ctx.fillStyle = P.tone || ink; ctx.fillText(shown(product, typed), x + L.labelX, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  favIn(ctx, x + L.cursorX, y - h + SEAT[P.face || 'atem'][1] * m, ALONE_CURSOR.w * s, h, product);
  ctx.restore();
  return L.width;
}

/** The link preview, drawn into W × H (designed at 1200 × 630): the name. */
export function og(ctx, W, H, product = 'atem') {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.scale(W / 1200, H / 630);
  const m = product === 'atem' ? 170 : 104;
  word(ctx, { m, x: 100, base: product === 'atem' ? 367 : 345, product });
  ctx.font = '500 26px "Geist Mono"'; if ('letterSpacing' in ctx) ctx.letterSpacing = '2.6px';
  ctx.fillStyle = '#8a8a8a';
  ctx.fillText(product === 'atem' ? 'ATEM-LAB.COM' : `ATEM-LAB.COM/${products[product].slug.toUpperCase()}`, 100, 548);
  if (product === 'atem') {
    ctx.textAlign = 'right';
    ctx.fillStyle = products.ns.tone || '#ffffff'; ctx.fillText('NORTH STAR', 910, 548);
    ctx.fillStyle = products.orrery.tone || '#ffffff'; ctx.fillText('ORRERY', 1100, 548);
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
