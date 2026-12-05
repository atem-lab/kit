// The ASCII backdrop: ATEM's field (field.js) printed as glyphs, for any page or app. The field is drawn at one texel
// per cell (9 device px by default), then each screen cell prints a glyph from a ramp by the field's ink, in its colour.
// Dark glows on black; light prints ink on paper. Everything has a default, so `backdrop(canvas)` is the backdrop.
// Its name is ascii, beside obsidian (obsidian.js): `ascii` and `backdrop` are the same function.
//
//   import { backdrop } from '@atem-lab/kit/backdrop.js';             // or: import { ascii } …
//   const field = backdrop(canvas);                                  // the canvas is sized by CSS; it follows it
//   const field = backdrop(canvas, { theme: 'light', density: 1.3, colors: ['#2de2e6', '#3d7bff'] });
//   field.set({ theme: 'dark' });                                    // change any option later
//   field.setTint('#2de2e6', 0.82);                                  // lean to a colour, eased; setTint(null, 0) lets go
//   field.setDim(0.5);                                               // how much shows, 0..1 (more than 1: stronger)
//   field.stop();                                                    // stop drawing and free what it holds on the GPU
//
// Options (all optional):
//   theme       'dark' | 'light'                 dark: glyphs lit on black; light: ink printed on paper      'dark'
//   background  the page under it                                                     dark '#000000', light '#f3f3f3'
//   colors      the ribbon the field's hue runs along, any CSS colours, each a stop (a loop)        STOPS (cyan, blue, …)
//   density     how much of the screen the forms cover (0.5 sparse … 2 dense)                                    1
//   ink         how heavy the glyphs print                                                     dark 1.4, light 1.55
//   gain        brightness of the glyphs                                                                        1.4
//   saturation  0 grey … 1 full colour                                                                            1
//   speed       how fast it flows (0 holds still)                                                                 1
//   scale       how big the forms are (2: twice as big)                                                           1
//   cell        canvas px per glyph cell (the canvas has 1–2 px per CSS px, by the screen)                        9
//   calm        the share of the top that fades out, so words above stay clear (0: none)                      0.14
//   dim         how much shows, 0 none … 1 all (at 0 the field isn't worked out: time passing draws nothing)      1
//   ramp        the glyphs, lightest to heaviest                                                      ' .·:-=+*#%@'
//   font        the glyphs' face                                                                  'JetBrains Mono'
//   weight      the glyphs' weight                                                                 dark 500, light 700
//   fps         steps per second of the flow                                                                     30
//   clock       a function giving the time in seconds, to drive it from outside; used as it is      (its own clock)
//   paused      true: hold still at the last frame; frame(t) moves it, set() and resizes redraw it          false
//   field       false: no field, only empty cells (a mask still covers with them)                              true
//   transparent true: a canvas that shows the page through where a mask leaves it open                       false
//   onFrame     called every animation frame before drawing, with (backdrop, dt in ms)                         none
//   adapt       false: always at full detail, however slow the frames come (see below)                        true
//
// A mask hides or shows the backdrop cell by cell, each cell at its own random moment: setMask('covering', p) covers
// as p goes 0 → 1, 'revealing' uncovers, 'covered' is all covered, 'off' (the default) draws everything. With
// `transparent`, a cell not covered lets the page through: a loading curtain that dissolves into the page; without it,
// the cell shows the background.
//
// It gives way on a machine that can't keep up (no graphics card: every pixel is the processor's work): when its
// frames have come slower than 20 a second for two seconds it draws at half the canvas px (a quarter of the pixels,
// the glyphs as big as before, softer), and if that is still too slow, at most 12 times a second. Once, after ten
// smooth seconds, it tries one step finer again; slow a second time, it stays. `quality` says where it is.
//
// It survives what WebGL can do to it: without WebGL, or if its shaders fail, the canvas shows the background and
// onFrame still runs (`webgl` says which); a lost GPU context is rebuilt when the browser gives it back; a canvas may
// get a new backdrop after stop() (React mounts twice in development); and a canvas stopped out of the page lets go of
// its context. An option set to undefined is its default.
import { FIELD_GLSL, MAX_STOPS, RAMP, STOPS, STOPS_LINEAR, THEMES, fieldClock, hexLin, program, quad, stopsFrom } from './field.js';

export { RAMP, THEMES };
export const CELL = 9;
export const DEFAULTS = {
  theme: 'dark', colors: STOPS, density: 1, gain: 1.4, saturation: 1, speed: 1, scale: 1, cell: CELL, calm: 0.14, dim: 1,
  ramp: RAMP, font: 'JetBrains Mono', fps: 30, clock: null, paused: false, field: true, transparent: false, onFrame: null, adapt: true,
};
export const MASK_MODES = { off: 0, covering: 1, revealing: 2, covered: 3 };

const FIELD_FS = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uTimePrev;
uniform float uFade;
uniform vec2 uAspect;
uniform vec3 uStops[${MAX_STOPS}];
uniform float uStopCount;
uniform float uInk;
uniform vec3 uTint;
uniform float uTintMix;
uniform float uDensity;
uniform float uScale;
uniform float uCalm;
#define FIELD_DENSITY uDensity
#define FIELD_STOPS ${MAX_STOPS}
#define FIELD_STOP_COUNT uStopCount
${FIELD_GLSL}
void main() {
  vec2 p = (vUv - 0.5) * uAspect / uScale;
  vec4 wave = flow(p);
  if (uFade > 0.0) wave = mix(wave, fieldFlow(p, uTimePrev), uFade); // passing over a restart (fieldClock)
  float calm = uCalm > 0.0 ? 1.0 - smoothstep(1.0 - uCalm, 1.0, vUv.y) : 1.0;
  gl_FragColor = vec4(wave.rgb * calm, clamp(wave.a * calm * uInk, 0.0, 1.0));
}`;

const ASCII_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform vec2 uGrid;
uniform vec2 uResolution;
uniform sampler2D uGlyphs;
uniform float uCount;
uniform float uCell;
uniform float uSaturation;
uniform float uGain;
uniform float uDim;
uniform float uLight;
uniform vec3 uPaper;
uniform float uMaskMode;
uniform float uOpaque;
uniform float uProgress;
// The light pass's own display curve (2.2), as North Star's print has always used it.
vec3 display(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
float hash12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(vec3(0.0031308), c));
}
void main() {
  vec2 px = vUv * uResolution;
  vec2 cell = floor(px / uCell);
  vec4 texel = texture2D(uScene, (cell + 0.5) / uGrid);
  vec3 c = texel.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float w = texel.a;
  float idx = floor(clamp(w * uGain, 0.0, 0.999) * uCount);
  vec2 local = fract(px / uCell);
  float glyph = texture2D(uGlyphs, vec2((idx + local.x) / uCount, local.y)).r;
  // Dim scales what the eye sees: the glyph is clipped to full first, then dimmed in display terms (x 2.2).
  vec3 col = min(mix(vec3(l), c, uSaturation) * uGain * glyph, vec3(1.0)) * pow(uDim, 2.2);
  if (uLight > 0.5) {
    // Printed: brightness becomes ink coverage over the paper, and the colour keeps its hue but darkens; blended in
    // display space, so the ink's darkness on screen matches a glyph's brightness in dark.
    float peak = max(c.r, max(c.g, c.b));
    float chroma = peak > 1e-3 ? (peak - min(c.r, min(c.g, c.b))) / peak : 0.0;
    vec3 ink = mix(vec3(0.015), c / max(peak, 1e-3) * 0.95, chroma * uSaturation);
    float cover = min(pow(clamp(w * uGain, 0.0, 1.0) * glyph, 0.6) * uDim, 1.0);
    col = pow(mix(display(uPaper), display(ink), display(vec3(cover)).r), vec3(2.2));
  } else {
    // Lit on the background (black by default: the glyphs alone).
    col = min(col + uPaper, vec3(1.0));
  }
  float alpha = 1.0;
  if (uMaskMode > 0.5) {
    // Each cell flips at its own random moment, so it builds in no particular order.
    float d = hash12(cell);
    float covered = uMaskMode < 1.5 ? step(d, uProgress) : uMaskMode < 2.5 ? step(uProgress, d) : 1.0;
    if (uOpaque > 0.5) col = mix(uPaper, col, covered); // an open cell shows the background
    else { alpha = covered; col *= covered; }            // or the page through (premultiplied)
  }
  gl_FragColor = vec4(toSrgb(col), alpha);
}`;

// Which backdrop each canvas has; the canvases whose GPU context the kit let go of (to take it back), and whether that
// context had alpha; the canvas backgrounds the kit set (so a backdrop after stop() keeps them up to date).
const owners = new WeakMap(), released = new WeakMap(), painted = new WeakMap();
// A context given back comes back only after the browser has said it is lost (webglcontextlost, a moment later), so a
// record keeps whether it has (`lost`), whether a backdrop wants it back (`want`), and whether it was asked (`asked`).
function revive(rec) {
  rec.want = true;
  if (rec.lost && !rec.asked) { rec.asked = true; rec.ext.restoreContext(); }
}
// Stopped canvases still in the page, each let go of once it leaves it (a watch on the page while there are any).
const waiting = new Map();
let watcher = null;
function wait(canvas, release) {
  waiting.set(canvas, release);
  if (watcher || typeof MutationObserver === 'undefined') return;
  watcher = new MutationObserver(() => { for (const f of [...waiting.values()]) f(); });
  watcher.observe(document, { childList: true, subtree: true });
}
function unwait(canvas) {
  waiting.delete(canvas);
  if (!waiting.size && watcher) { watcher.disconnect(); watcher = null; }
}

export function backdrop(canvas, options = {}) {
  options = options || {};
  let o = { ...DEFAULTS }, theme = THEMES.dark, stops = STOPS_LINEAR, paper = hexLin(theme.background), weight = theme.weight;
  let dirty = true, stopped = false, gpu = null;
  const gone = released.get(canvas);
  // No depth buffer: nothing is drawn in depth, and one the canvas's size is memory the browser clears every frame.
  const gl = canvas.getContext('webgl', { antialias: false, alpha: !!options.transparent, premultipliedAlpha: true, depth: false, powerPreference: 'low-power' });
  // A canvas keeps the context it was first given: one made without alpha can't show the page through.
  const alpha = gone ? gone.alpha : gl ? !!(gl.getContextAttributes() || { alpha: true }).alpha : true;
  const transparent = !!options.transparent && alpha;
  if (options.transparent && !alpha) console.warn('@atem-lab/kit: this canvas had a backdrop without `transparent` before; it stays opaque.');
  // The canvas's own background shows where nothing is drawn: without WebGL, or before the first frame. Only one the kit
  // set is kept up to date; a page's own is left alone.
  const bgNow = canvas.style.background, mine = !!bgNow && bgNow === painted.get(canvas);
  if (transparent && mine) { canvas.style.background = ''; painted.delete(canvas); }
  const ownBackground = !transparent && (!bgNow || mine);

  // Glyph atlas: white glyphs on black, one 64 px square each, drawn on a 2D canvas and uploaded.
  const atlasCanvas = document.createElement('canvas');
  function drawAtlas() {
    const size = 64;
    atlasCanvas.width = size * o.ramp.length;
    atlasCanvas.height = size;
    const ctx = atlasCanvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, atlasCanvas.width, size);
    ctx.fillStyle = '#fff';
    ctx.font = `${weight} ${size * 0.8}px "${o.font}", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < o.ramp.length; i++) ctx.fillText(o.ramp[i], i * size + size / 2, size / 2 + size * 0.04);
    uploadAtlas();
  }
  function uploadAtlas() {
    if (!gpu) return;
    gl.bindTexture(gl.TEXTURE_2D, gpu.atlas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    dirty = true;
  }
  // The face is drawn once it has loaded (a face not loaded yet draws in the fallback).
  function loadFont() {
    if (!document.fonts) return;
    const font = o.font, w = weight;
    document.fonts.load(`${w} 48px "${font}"`).then(() => { if (!stopped && o.font === font && weight === w) drawAtlas(); }, () => {});
  }

  // Everything on the GPU, built at the start and again when a lost context comes back.
  function build() {
    gpu = null;
    if (!gl || gl.isContextLost()) return;
    try {
      const field = program(gl, FIELD_FS), ascii = program(gl, ASCII_FS);
      gpu = { field, ascii, buffer: quad(gl), atlas: gl.createTexture(), target: gl.createTexture(), fbo: gl.createFramebuffer() };
    } catch (e) {
      console.warn('@atem-lab/kit: the backdrop could not draw, the background shows instead.', e);
      return;
    }
    cols = rows = cellNow = 0;
    uploadAtlas();
    dirty = true;
  }
  function free() {
    if (!gpu || gl.isContextLost()) { gpu = null; return; }
    gl.deleteProgram(gpu.field.p); gl.deleteProgram(gpu.ascii.p);
    gl.deleteBuffer(gpu.buffer); gl.deleteTexture(gpu.atlas); gl.deleteTexture(gpu.target); gl.deleteFramebuffer(gpu.fbo);
    gpu = null;
  }
  const lost = (e) => { e.preventDefault(); gpu = null; };
  const restored = () => { back = null; if (!stopped) build(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  // A context the kit let go of comes back (its webglcontextrestored builds everything again).
  unwait(canvas);
  let back = null;
  if (gone) { released.delete(canvas); if (gl && gl.isContextLost()) { back = gone; revive(gone); } }

  const num = (v, min, fallback) => (Number.isFinite(v) ? Math.max(min, v) : fallback);
  function apply(next, first = false) {
    // An option set to undefined is its default.
    next = { ...next };
    for (const k in next) if (next[k] === undefined && k in DEFAULTS) next[k] = DEFAULTS[k];
    // Nothing new (a caller may set the same values every frame): nothing to redraw. A dim eased by setDim isn't there yet.
    const clamped = { fps: 1, scale: 0.01, cell: 2, speed: 0, density: 0, dim: 0, gain: 0, saturation: 0, calm: 0 };
    const same = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));
    const unchanged = (k) => same(k in clamped ? num(next[k], clamped[k], DEFAULTS[k]) : next[k], o[k]) && (k !== 'dim' || (dim.value === o.dim && dim.target === o.dim));
    if (!first && Object.keys(next).every(unchanged)) return;
    const before = o;
    o = { ...o, ...next };
    for (const k in clamped) o[k] = num(o[k], clamped[k], DEFAULTS[k]);
    if (o.ink != null && !Number.isFinite(o.ink)) o.ink = undefined;
    if (o.weight != null && !Number.isFinite(o.weight)) o.weight = undefined;
    if (typeof o.ramp !== 'string' || !o.ramp.length) o.ramp = RAMP;
    if (typeof o.font !== 'string' || !o.font) o.font = DEFAULTS.font;
    theme = THEMES[o.theme] || THEMES.dark;
    // A background given stays; without one, the theme's. One that isn't a colour is the theme's too (with a warning).
    if (first || 'background' in next || 'theme' in next) {
      const bg = o.background && hexLin(o.background) ? o.background : theme.background;
      paper = hexLin(bg);
      if (ownBackground) { canvas.style.background = bg; painted.set(canvas, canvas.style.background); }
    }
    if (first || 'colors' in next) stops = stopsFrom(Array.isArray(o.colors) && o.colors.length ? o.colors : STOPS);
    const w = o.weight || theme.weight;
    if (first || w !== weight || o.ramp !== before.ramp || o.font !== before.font) {
      const face = first || w !== weight || o.font !== before.font;
      weight = w; drawAtlas();
      if (face) loadFont();
    }
    if ('dim' in next) dim.target = dim.value = o.dim;
    dirty = true;
  }

  // The canvas follows its CSS box at 1–2 canvas px per CSS px, measured each frame (the layout a frame needs anyway).
  // On a machine that can't keep up (`level`, below) at half of that, a cell half as many canvas px: the same glyphs
  // at the same size on screen, from a quarter of the pixels.
  let cols = 0, rows = 0, cellNow = 0, level = 0;
  const fine = () => (level ? 0.5 : 1), cellPx = () => Math.max(1, o.cell * fine());
  function resize() {
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2) * fine();
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
    if (!gpu) return;
    // The field's target: one texel per cell.
    const cell = cellPx(), c = Math.ceil(w / cell), r = Math.ceil(h / cell);
    if (c !== cols || r !== rows || cell !== cellNow) {
      cols = c; rows = r; cellNow = cell;
      gl.bindTexture(gl.TEXTURE_2D, gpu.target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gpu.target, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      dirty = true;
    }
  }

  const tint = { rgb: [1, 1, 1], to: [1, 1, 1], mix: 0, target: 0 };
  const dim = { value: 1, target: 1 };
  const mask = { mode: 0, progress: 0 };
  // Whether the last frame was drawn at dim 0: then every glyph is multiplied by 0, and the screen is the background
  // (and the mask) whatever the time.
  let blank = false;
  function render(t) {
    if (!gpu) return;
    const { field, ascii } = gpu;
    const w = canvas.width, h = canvas.height, light = o.theme === 'light';
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // At dim 0 the field isn't worked out: nothing of it would show.
    blank = dim.value === 0;
    if (!blank) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.fbo);
      gl.viewport(0, 0, cols, rows);
      gl.useProgram(field.p);
      gl.uniform2f(field.u.uUvScale, (cols * cellNow) / w, (rows * cellNow) / h);
      const clock = fieldClock(t);
      gl.uniform1f(field.u.uTime, clock.time);
      gl.uniform1f(field.u.uTimePrev, clock.prev);
      gl.uniform1f(field.u.uFade, clock.fade);
      gl.uniform2f(field.u.uAspect, w / h, 1);
      gl.uniform3fv(field.u.uStops, stops);
      gl.uniform1f(field.u.uStopCount, stops.length / 3);
      gl.uniform1f(field.u.uInk, o.ink ?? theme.ink);
      gl.uniform3fv(field.u.uTint, tint.rgb);
      gl.uniform1f(field.u.uTintMix, tint.mix);
      gl.uniform1f(field.u.uDensity, o.density);
      gl.uniform1f(field.u.uScale, o.scale);
      gl.uniform1f(field.u.uCalm, o.calm);
      if (o.field) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(ascii.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.target);
    gl.uniform1i(ascii.u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gpu.atlas);
    gl.uniform1i(ascii.u.uGlyphs, 1);
    gl.uniform2f(ascii.u.uUvScale, 1, 1);
    gl.uniform2f(ascii.u.uGrid, cols, rows);
    gl.uniform2f(ascii.u.uResolution, w, h);
    gl.uniform1f(ascii.u.uCount, o.ramp.length);
    gl.uniform1f(ascii.u.uCell, cellNow);
    gl.uniform1f(ascii.u.uSaturation, o.saturation);
    gl.uniform1f(ascii.u.uGain, o.gain);
    gl.uniform1f(ascii.u.uDim, dim.value);
    gl.uniform1f(ascii.u.uLight, light ? 1 : 0);
    gl.uniform3fv(ascii.u.uPaper, paper);
    gl.uniform1f(ascii.u.uMaskMode, mask.mode);
    gl.uniform1f(ascii.u.uOpaque, transparent ? 0 : 1);
    gl.uniform1f(ascii.u.uProgress, mask.progress);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  apply(options, true);
  build();

  // The tint and the dim move toward their targets by time (a ~160 ms constant: most of the way in ~0.7 s).
  let easedAt = performance.now(), frameAt = easedAt;
  function ease(at) {
    const k = 1 - Math.exp(-(at - easedAt) / 160);
    easedAt = at;
    if (tint.mix !== tint.target || tint.rgb.some((v, i) => v !== tint.to[i])) {
      tint.mix += (tint.target - tint.mix) * k;
      tint.rgb = tint.rgb.map((v, i) => v + (tint.to[i] - v) * k);
      if (Math.abs(tint.mix - tint.target) < 0.002) tint.mix = tint.target;
      if (tint.rgb.every((v, i) => Math.abs(v - tint.to[i]) < 0.002)) tint.rgb = tint.to.slice();
      dirty = true;
    }
    if (dim.value !== dim.target) {
      dim.value += (dim.target - dim.value) * k;
      if (Math.abs(dim.value - dim.target) < 0.002) dim.value = dim.target;
      dirty = true;
    }
  }
  // Its own clock runs by speed as it goes, so a new speed changes how fast from now on, not where it is; it steps at
  // fps. An outside clock is used as it is (it keeps its own steps). Paused, it holds the last frame.
  let flowed = 0, last = 0, raf = 0;
  // Keeping up: the time between frames, taken only after a frame that drew and while the page is seen (a hidden tab
  // or a stalled one, over a second, says nothing about drawing). SLOW_MS on average over WINDOW_MS is too slow: one
  // level coarser (1: half the canvas px; 2: also at most SPARSE_FPS draws a second). One try back, after CALM_MS of
  // frames under SMOOTH_MS; too slow again after it and the level stays.
  const SLOW_MS = 50, SMOOTH_MS = 20, WINDOW_MS = 2000, CALM_MS = 10000, SPARSE_FPS = 12;
  let drew = false, drawnAt = 0, sum = 0, count = 0, calm = 0, tried = false;
  function keepUp(dt) {
    const counts = drew && dt < 1000 && !document.hidden && o.adapt && !o.paused;
    drew = false;
    // Told not to give way: back to full detail, and what was measured is forgotten.
    if (!o.adapt && (level || sum)) { if (level) dirty = true; level = 0; sum = count = calm = 0; tried = false; }
    if (!counts) return;
    sum += dt; count++;
    if (sum < WINDOW_MS) return;
    const mean = sum / count;
    sum = count = 0;
    if (mean > SLOW_MS) { calm = 0; if (level < 2) { level++; dirty = true; } }
    else if (mean < SMOOTH_MS && level && !tried) { calm += WINDOW_MS; if (calm >= CALM_MS) { tried = true; calm = 0; level--; dirty = true; } }
    else calm = 0;
  }
  function tick() {
    if (stopped) return;
    const at = performance.now(), dt = at - frameAt;
    frameAt = at;
    keepUp(dt);
    resize();
    // A hook that throws doesn't stop the backdrop: its error is reported, and the next frame comes.
    if (typeof o.onFrame === 'function') try { o.onFrame(api, dt); } catch (e) { setTimeout(() => { throw e; }); }
    if (stopped) return;
    ease(at);
    if (!o.paused) flowed += (dt / 1000) * o.speed;
    const outside = typeof o.clock === 'function' ? o.clock() : NaN;
    const t = o.paused ? last : Number.isFinite(outside) ? outside : Math.floor(flowed * o.fps) / o.fps;
    // A new moment draws, unless the screen is the background whatever the moment (dim 0); a change always does.
    const due = dirty || (t !== last && !(blank && dim.value === 0));
    if (due && (level < 2 || at - drawnAt >= 1000 / SPARSE_FPS)) { last = t; dirty = false; drew = !!gpu; drawnAt = at; render(t); }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  const api = {
    /** Change any option; the rest keep theirs. */
    set(next) { apply(next || {}); },
    /** Lean the field to a colour (amount 0..1, eased; 1 when left out); null and 0 let go. */
    setTint(color, amount) {
      const to = color ? hexLin(color) : null;
      if (to) tint.to = to;
      tint.target = Number.isFinite(amount) ? amount : to ? 1 : 0;
    },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { if (Number.isFinite(value)) { value = Math.max(0, value); dim.target = value; o.dim = value; } },
    /** Draw the frame at t seconds now (for a still, a test, or an outside loop with `paused`). */
    frame(t) { if (!Number.isFinite(t)) return; resize(); last = t; dirty = false; render(t); },
    /** Hide or show it cell by cell: 'off' | 'covering' | 'revealing' | 'covered', progress 0..1. */
    setMask(mode, progress = 0) {
      const m = MASK_MODES[mode] ?? 0;
      progress = Number.isFinite(progress) ? progress : 0;
      if (m !== mask.mode || progress !== mask.progress) { mask.mode = m; mask.progress = progress; dirty = true; }
    },
    get options() { return { ...o }; },
    /** Whether it draws with WebGL (false: the canvas shows the background). */
    get webgl() { return !!gpu; },
    /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second (a machine that can't keep up). */
    get quality() { return level === 2 ? 0.25 : fine(); },
    /** Stop drawing and free what it holds on the GPU. The canvas may get a new backdrop after. */
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      free();
      if (owners.get(canvas) === api) owners.delete(canvas);
      // A canvas taken out of the page keeps its GPU context until it is collected, and a browser keeps only so many
      // (16 in Chrome) before it takes the oldest, maybe the one still on screen. So a canvas no longer in the page lets
      // go of its context now, unless a new backdrop took it meanwhile (React's development remount keeps it in the page).
      const release = () => {
        if (owners.has(canvas) || released.has(canvas) || !gl) return unwait(canvas);
        if (canvas.isConnected) return wait(canvas, release);
        unwait(canvas);
        if (gl.isContextLost()) {
          // Taken back for this backdrop and not yet here: not asked yet, it stays let go of. Asked, or taken by the
          // browser (which gives it back, the backdrop having said it wants it): let go of again when it comes.
          if (back && !back.asked) { back.want = false; released.set(canvas, back); }
          else canvas.addEventListener('webglcontextrestored', release, { once: true });
          return;
        }
        const ext = gl.getExtension('WEBGL_lose_context');
        if (!ext) return;
        const rec = { ext, alpha, lost: false, want: false, asked: false };
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault(); // so it can come back
          rec.lost = true;
          // A backdrop that came meanwhile asks once the browser allows it (after this event).
          if (rec.want) setTimeout(() => { if (rec.want) revive(rec); });
        }, { once: true });
        released.set(canvas, rec);
        ext.loseContext();
      };
      release();
    },
  };
  owners.set(canvas, api);
  return api;
}

/** The ASCII backdrop by its name, beside obsidian: the same function as backdrop. */
export const ascii = backdrop;
