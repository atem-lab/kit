// ATEM's mark: a terminal block cursor (a 1:2 cell). Every product has two:
//   solid  — the cursor in the product's colour, blinking (white ATEM, cyan North Star, red Orrery);
//   colour — the cursor filled with the product's colours, never moving: the favicon's picture, drawn by hand (all of
//            the field's colours for ATEM, the product's shades for the others, tokens.js `ramp`).
//
//   import * as mark from '@atem-lab/kit/mark.js';
//   mark.icon(ctx, 32, { product: 'ns' });                                    // a favicon: the cursor alone, in colour
//   mark.icon(ctx, 180, { product: 'atem', variant: 'colour', mode: 'bleed' });
//   function frame(t) { ...draw the solid one with on: blinkOn(t)...; requestAnimationFrame(frame); }
// Text needs fonts.css loaded first (document.fonts.load).
import { colors, products, blinkOn } from './tokens.js';

export { products, blinkOn };

// The colour cursor: the favicon's picture laid over the rectangle, so a file, a link preview, an icon and a tab all
// show the same cursor. It never moves: the one cursor that does anything is the solid one, which blinks.
export function wash(ctx, x, y, w, h, product = 'atem') { favIn(ctx, x, y, w, h, product); }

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
// The favicon's 8 × 16 laid over a rectangle (1 : 2), whatever the context's scale is.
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
 * variant 'colour' is the favicon's picture too, at the cursor's usual 44 %.
 * on: false draws the blink's off frame (solid only; the colour cursor never blinks).
 */
export function icon(ctx, px, { product = 'atem', variant = 'solid', mode = 'fav', on = true } = {}) {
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
  else if (variant === 'colour') wash(ctx, x, y, w, h, product);
  else if (on) { ctx.fillStyle = products[product].ink; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}

// The name, as the site sets it: ATEM in Mona Sans at its heaviest and widest; for a product, ATEM and an upright bar
// in the name's ink, then the product's label in its own face and colour; then the cursor, 0.52 × 1.04 of the mono size m. Alone, ATEM is as tall
// as the cursor (1.04 m) and the cursor stands on its baseline, as the home page's slab does; so that a box 1.04 m tall
// with `base` at 0.86 m holds either, ATEM alone sits 0.18 m below `base`. With a product ATEM shares the label's
// baseline, at the size whose capitals stand as tall as the label's.
// Capitals: Mona Sans 0.729 em, JetBrains Mono 0.741 em, Major Mono Display 0.711 em (of 0.9 m).
const ATEM = 'ATEM', ATEM_ALONE = 1.04, ATEM_WITH = { mono: 0.741 / 0.729, major: (0.9 * 0.711) / 0.729 }, ATEM_TRACK = -0.04;
const BAR = { gap: 0.32, w: 0.09 }, ATEM_LEFT = 0.007; // the A's foot reaches 0.007 em left of the pen: started that far in
const atemFont = (s) => `900 expanded ${s}px "Mona Sans"`;
const atemSize = (m, product) => (product === 'atem' ? ATEM_ALONE : ATEM_WITH[products[product].face]) * m;
const productFont = (p, m) => (products[p].face === 'major' ? `400 ${0.9 * m}px "Major Mono Display"` : `400 ${m}px "JetBrains Mono"`);
const productSpacing = (p, m) => (products[p].face === 'major' ? '0px' : `${-0.045 * m}px`);
// Measured in the context's own state, put back after (its font and spacing stay the caller's).
function layout(ctx, m, product) {
  ctx.save();
  try { return measure(ctx, m, product); } finally { ctx.restore(); }
}
function measure(ctx, m, product) {
  const s = atemSize(m, product);
  ctx.font = atemFont(s);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${ATEM_TRACK * s}px`;
  const atemW = ctx.measureText(ATEM).width + ATEM_LEFT * s;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  let cx = atemW;
  if (product === 'atem') return { atemW, cursorX: cx + 0.12 * s, width: cx + 0.12 * s + 0.52 * m };
  cx += (2 * BAR.gap + BAR.w) * m;
  ctx.font = productFont(product, m);
  if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
  cx += ctx.measureText(products[product].label).width;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  cx += 0.06 * m;
  return { atemW, cursorX: cx, width: cx + 0.52 * m };
}
/** The name's width at mono size m. */
export const wordWidth = (ctx, { m, product = 'atem' }) => layout(ctx, m, product).width;
/**
 * The name, its baseline at `base`. Returns its width. The cursor's top is 0.86 m above the baseline and its foot
 * 0.18 m below: a canvas `wordWidth` wide and 1.04 m tall, with base 0.86 m, holds the name exactly.
 * variant 'colour' is the logo for files: the favicon's cursor after the name.
 */
export function word(ctx, { m, x = 0, base, product = 'atem', variant = 'solid', on = true, light = false }) {
  const L = layout(ctx, m, product), P = products[product];
  const ink = light ? '#111111' : '#ffffff', toneInk = product === 'atem' ? ink : P.ink;
  ctx.save();
  const s = atemSize(m, product);
  ctx.font = atemFont(s);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${ATEM_TRACK * s}px`;
  ctx.fillStyle = ink;
  ctx.fillText(ATEM, x + ATEM_LEFT * s, product === 'atem' ? base + 0.18 * m : base);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  if (product !== 'atem') {
    // The bar: upright, as tall as the cursor, in ATEM's ink; the product's colour starts after it.
    ctx.fillRect(x + L.atemW + BAR.gap * m, base - 0.86 * m, BAR.w * m, 1.04 * m);
    ctx.font = productFont(product, m);
    if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
    ctx.fillStyle = toneInk; ctx.fillText(P.label, x + L.atemW + (2 * BAR.gap + BAR.w) * m, base);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  const cx = x + L.cursorX, top = base - 0.86 * m, w = 0.52 * m, h = 1.04 * m;
  if (variant === 'colour') wash(ctx, cx, top, w, h, product);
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
