// ATEM's mark: a terminal block cursor (a 1:2 cell). Every product has two:
//   solid  — the cursor in the product's colour, blinking (white ATEM, cyan North Star, red Orrery);
//   colour — the cursor filled with the field's colours (field.js), never blinking: all of them for ATEM, the product's
//            shades for the others (tokens.js `ramp`); flowing, or, held (`still`) for print and files, the favicon's
//            picture: the one drawn by hand from the same colours.
//
//   import * as mark from '@atem-lab/kit/mark.js';
//   mark.icon(ctx, 32, { product: 'ns' });                                    // a favicon: the cursor alone, in colour
//   mark.icon(ctx, 180, { product: 'atem', variant: 'colour', mode: 'bleed' });
//   function frame(t) { mark.step(); ...draw with on: blinkOn(t)...; requestAnimationFrame(frame); }
// Text needs fonts.css loaded first (document.fonts.load).
import { FIELD_GLSL, STOPS_LINEAR, fieldClock, toSrgb, program, quad } from './field.js';
import { colors, products, blinkOn } from './tokens.js';

export { products, blinkOn };

// ── The field on a 96×96 grid over 1.5 units, read back so any canvas can take a window of it. One per product, each
// started at its own moment. Made on first use, so importing the mark costs no WebGL context.
let made = null;
const field = () => (made ||= makeField());
function makeField() {
  const GW = 96, GH = 96, SW = 36, SH = 72, FPS = 30, GAIN = 1.4;
  const api = { tick: 0, step: () => false, get: () => null };
  if (typeof document === 'undefined') return api;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const gl = cv.getContext('webgl', { antialias: false });
  if (!gl) return api;
  // A lost context reads back black: the next use starts afresh on a canvas of its own.
  cv.addEventListener('webglcontextlost', () => { if (made === api) made = null; });
  let prog;
  try {
    prog = program(gl, `precision highp float;
varying vec2 vUv; uniform float uTime; uniform float uTimePrev; uniform float uFade; uniform vec3 uStops[6]; uniform vec3 uTint; uniform float uTintMix;
${FIELD_GLSL}
void main() {
  vec2 p = (vUv - 0.5) * 1.5;
  vec3 c = flow(p).rgb;
  if (uFade > 0.0) c = mix(c, fieldFlow(p, uTimePrev).rgb, uFade);
  gl_FragColor = vec4(c, 1.0);
}`);
  } catch { return api; }
  gl.useProgram(prog.p);
  quad(gl);
  gl.uniform2f(prog.u.uUvScale, 1, 1);
  gl.uniform3fv(prog.u.uStops, STOPS_LINEAR);
  gl.uniform3fv(prog.u.uTint, [1, 1, 1]);
  gl.uniform1f(prog.u.uTintMix, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, GW, GH);

  const SEEDS = { atem: 14, ns: 51, orrery: 88 };
  const fields = new Map();
  let ft = -1;
  const start = performance.now();

  function render(f, t) {
    const clock = fieldClock(t);
    gl.uniform1f(prog.u.uTime, clock.time);
    gl.uniform1f(prog.u.uTimePrev, clock.prev);
    gl.uniform1f(prog.u.uFade, clock.fade);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, f.data);
    // The window: the place with the most different colours; re-chosen every 2.5 s, moved to only when the current
    // place has gone dull, and glided to.
    const colourful = (wx, wy) => {
      const bins = new Set(); let light = 0;
      for (let y = wy; y < wy + SH; y += 6) for (let x = wx; x < wx + SW; x += 6) {
        const i = (y * GW + x) * 4, [h, s, v] = hsv(f.data[i], f.data[i + 1], f.data[i + 2]);
        if (s > 0.25) bins.add(Math.floor(h * 12)); light += v;
      }
      return bins.size + light / 400;
    };
    const now = performance.now();
    if (f.tx < 0 || now - f.chosenAt > 2500) {
      let best = -1, bx = 0, by = 0;
      for (let y = 0; y <= GH - SH; y += 6) for (let x = 0; x <= GW - SW; x += 6) { const n = colourful(x, y); if (n > best) { best = n; bx = x; by = y; } }
      if (f.tx < 0) { f.wx = bx; f.wy = by; }
      if (f.tx < 0 || colourful(Math.round(f.wx), Math.round(f.wy)) < best * 0.7) { f.tx = bx; f.ty = by; }
      f.chosenAt = now;
    }
    f.wx += (f.tx - f.wx) * 0.04; f.wy += (f.ty - f.wy) * 0.04;
  }
  api.get = (product) => {
    let f = fields.get(product);
    if (!f) {
      f = { data: new Uint8Array(GW * GH * 4), wx: 0, wy: 0, tx: -1, ty: -1, chosenAt: 0, seed: SEEDS[product] || 0 };
      fields.set(product, f);
      render(f, f.seed + Math.max(0, ft));
    }
    f.used = true;
    return f;
  };
  api.step = () => {
    const t = Math.floor(((performance.now() - start) / 1000) * FPS) / FPS;
    if (t === ft) return false;
    ft = t; api.tick++;
    for (const f of fields.values()) { if (f.used) render(f, f.seed + t); f.used = false; }
    return true;
  };
  // u, v in 0..1 across the window (v from the top) → sRGB 0..1, pushed to full brightness
  api.sample = (f, u, v) => {
    const x = Math.min(GW - 1, Math.floor(f.wx + u * SW)), y = Math.min(GH - 1, Math.max(0, Math.floor(f.wy + SH - 1 - v * SH)));
    const i = (y * GW + x) * 4, d = f.data;
    let r = toSrgb(d[i] / 255 * GAIN), g = toSrgb(d[i + 1] / 255 * GAIN), b = toSrgb(d[i + 2] / 255 * GAIN);
    const mx = Math.max(r, g, b, 0.05); r /= mx; g /= mx; b /= mx;
    const l = (r + g + b) / 3; r = l + (r - l) * 1.15; g = l + (g - l) * 1.15; b = l + (b - l) * 1.15;
    return [Math.min(1, Math.max(0, r)), Math.min(1, Math.max(0, g)), Math.min(1, Math.max(0, b))];
  };
  return api;
}

function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, mx ? d / mx : 0, mx];
}

/** Advance the flowing fields to now; call once per animation frame. True when they moved. */
export const step = () => (made ? made.step() : false);
/** Counts the fields' frames: redraw a flowing colour cursor when it changes. */
export const tick = () => (made ? made.tick : 0);

// A product's shades: the field's hue picks a place along the product's ramp (pale where the field is white).
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const RAMPS = {};
for (const k in products) if (products[k].ramp) RAMPS[k] = products[k].ramp.map(hex);
function tone(ramp, r, g, b) {
  const [h, s, v] = hsv(r, g, b);
  let t = 1 - Math.abs(2 * h - 1);
  t = t * s + 0.72 * (1 - s);
  t = Math.min(0.999, Math.max(0, t)) * (ramp.length - 1);
  const i = Math.floor(t), f = t - i, a = ramp[i], c = ramp[i + 1];
  const k = 0.85 + 0.15 * v;
  return [(a[0] + (c[0] - a[0]) * f) * k, (a[1] + (c[1] - a[1]) * f) * k, (a[2] + (c[2] - a[2]) * f) * k];
}

// The colour cursor: the window's colours as one smooth wash across the whole rectangle. A still one is the favicon's
// picture, so a file, a link preview and a tab all show the same cursor.
let washCv, washCtx, washImg;
export function wash(ctx, x, y, w, h, product = 'atem', still = false) {
  if (still) { favIn(ctx, x, y, w, h, product); return; }
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const f = field().get(product);
  if (!f) { ctx.fillStyle = products[product].ink; ctx.fillRect(x, y, w, h); ctx.restore(); return; }
  if (!washCv) { washCv = document.createElement('canvas'); washCv.width = 12; washCv.height = 24; washCtx = washCv.getContext('2d'); washImg = washCtx.createImageData(12, 24); }
  const ramp = RAMPS[product];
  for (let j = 0; j < 24; j++) for (let i = 0; i < 12; i++) {
    let c = field().sample(f, (i + 0.5) / 12, (j + 0.5) / 24);
    if (ramp) c = tone(ramp, c[0], c[1], c[2]);
    const q = (j * 12 + i) * 4;
    washImg.data[q] = c[0] * 255; washImg.data[q + 1] = c[1] * 255; washImg.data[q + 2] = c[2] * 255; washImg.data[q + 3] = 255;
  }
  washCtx.putImageData(washImg, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(washCv, 0.5, 0.5, 11, 23, x, y, w, h);
  ctx.restore();
}

// ── The favicon: the colour cursor alone, with no ground under it, the whole height of its 16-px grid (8 × 16 at x 4,
// y 0), so a tab's own colour is its ground and the colours get every pixel there is. A frame of the field is mud at
// 16 px, so each is drawn by hand from the same colours and never moves: ATEM's a field of all of them (a ground from
// blue to magenta and three soft rounds), a product's one wave coming down in its ramp's shades. All in the grid's units.
const FAV = [4, 0, 8, 16];
function favParts(product) {
  const ramp = products[product].ramp;
  // rounds: [cx, cy, r, colour], fading out to r. waves: [path, colour, width, blur, opacity], blurred strokes.
  if (!ramp) return { ground: [colors.blue, colors.magenta], rounds: [[4, 1, 7, colors.cyan], [12, 15, 7, colors.yellow], [12, 5, 4, colors.green]], waves: [] };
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
 *                 16, 32 and 48. Always this one picture: `variant`, `still` and `on` change nothing.
 *   mode 'bleed': a full black square (iOS, Android and macOS round the corners themselves), the cursor 44 % tall.
 *                 variant 'fav' is the favicon's picture as the cursor, 62 % tall, so a home screen shows what a tab shows.
 * variant 'colour' with still: true is the favicon's picture too, at the cursor's usual 44 %.
 * on: false draws the blink's off frame (solid only; the colour cursor never blinks).
 */
export function icon(ctx, px, { product = 'atem', variant = 'solid', still = false, mode = 'fav', on = true } = {}) {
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
  else if (variant === 'colour') wash(ctx, x, y, w, h, product, still);
  else if (on) { ctx.fillStyle = products[product].ink; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}

// The name, as the site sets it: ATEM in Mona Sans at its heaviest and widest; for a product, ATEM in grey, an upright
// bar and the product's label in its own face; then the cursor, 0.52 × 1.04 of the mono size m. Alone, ATEM is as tall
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
 * variant 'colour' with still: true is the logo for files: the favicon's cursor after the name.
 */
export function word(ctx, { m, x = 0, base, product = 'atem', variant = 'solid', still = false, on = true, light = false }) {
  const L = layout(ctx, m, product), P = products[product];
  const ink = light ? '#111111' : '#ffffff', toneInk = product === 'atem' ? ink : P.ink;
  ctx.save();
  const s = atemSize(m, product);
  ctx.font = atemFont(s);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${ATEM_TRACK * s}px`;
  ctx.fillStyle = product === 'atem' ? ink : '#8a8a8a';
  ctx.fillText(ATEM, x + ATEM_LEFT * s, product === 'atem' ? base + 0.18 * m : base);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  if (product !== 'atem') {
    // The bar: upright, as tall as the cursor, in the product's colour.
    ctx.fillStyle = toneInk; ctx.fillRect(x + L.atemW + BAR.gap * m, base - 0.86 * m, BAR.w * m, 1.04 * m);
    ctx.font = productFont(product, m);
    if ('letterSpacing' in ctx) ctx.letterSpacing = productSpacing(product, m);
    ctx.fillStyle = toneInk; ctx.fillText(P.label, x + L.atemW + (2 * BAR.gap + BAR.w) * m, base);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  const cx = x + L.cursorX, top = base - 0.86 * m, w = 0.52 * m, h = 1.04 * m;
  if (variant === 'colour') wash(ctx, cx, top, w, h, product, still);
  else if (on) { ctx.fillStyle = toneInk; ctx.fillRect(cx, top, w, h); }
  ctx.restore();
  return L.width;
}

/** The link preview, drawn into W × H (designed at 1200 × 630): the name with the still colour cursor. */
export function og(ctx, W, H, product = 'atem') {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.scale(W / 1200, H / 630);
  const m = product === 'atem' ? 170 : 104;
  word(ctx, { m, x: 100, base: product === 'atem' ? 360 : 345, product, variant: 'colour', still: true });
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
