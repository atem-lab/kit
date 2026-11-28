// The ASCII backdrop: ATEM's field (field.js) printed as glyphs, for any page or app. The field is drawn at one texel
// per cell (9 device px by default), then each screen cell prints a glyph from a ramp by the field's ink, in its colour.
// Dark glows on black; light prints ink on paper. Everything has a default, so `backdrop(canvas)` is the backdrop.
//
//   import { backdrop } from '@atem-lab/kit/backdrop.js';
//   const field = backdrop(canvas);                                  // the canvas is sized by CSS; it follows it
//   const field = backdrop(canvas, { theme: 'light', density: 1.3, colors: ['#2de2e6', '#3d7bff'] });
//   field.set({ theme: 'dark' });                                    // change any option later
//   field.setTint('#2de2e6', 0.82);                                  // lean to a colour, eased; setTint(null, 0) lets go
//   field.setDim(0.5);                                               // how much shows, 0..1 (more than 1: stronger)
//   field.stop();                                                    // stop drawing and let go of the GPU
//
// Options (all optional):
//   theme       'dark' | 'light'                 dark: glyphs lit on black; light: ink printed on paper      'dark'
//   background  the page under it                                                     dark '#000000', light '#f3f3f3'
//   colors      the ribbon the field's hue runs along, any number of colours (a loop)  STOPS (cyan, blue, magenta, yellow)
//   density     how much of the screen the forms cover (0.5 sparse … 2 dense)                                    1
//   ink         how heavy the glyphs print                                                     dark 1.4, light 1.55
//   gain        brightness of the glyphs                                                                        1.4
//   saturation  0 grey … 1 full colour                                                                            1
//   speed       how fast it flows (0 holds still)                                                                 1
//   scale       how big the forms are (2: twice as big)                                                           1
//   cell        device px per glyph cell                                                                          9
//   calm        the share of the top that fades out, so words above stay clear (0: none)                      0.14
//   dim         how much shows, 0 none … 1 all                                                                    1
//   ramp        the glyphs, lightest to heaviest                                                      ' .·:-=+*#%@'
//   font        the glyphs' face                                                                  'JetBrains Mono'
//   weight      the glyphs' weight                                                                 dark 500, light 700
//   fps         steps per second of the flow                                                                     30
//   clock       a function giving the time in seconds, to drive it from outside; used as it is      (its own clock)
//   paused      true: draw only on frame(t) or set()                                                          false
//   field       false: no field, only empty cells (a mask still covers with them)                              true
//   transparent true: a canvas that shows the page through where a mask leaves it open                       false
//   onFrame     called every animation frame before drawing, with (backdrop, dt in ms)                         none
//
// A mask hides or shows the backdrop cell by cell, each cell at its own random moment: setMask('covering', p) covers
// as p goes 0 → 1, 'revealing' uncovers, 'covered' is all covered, 'off' (the default) draws everything. With
// `transparent`, a cell not covered lets the page through: a loading curtain that dissolves into the page.
import { FIELD_GLSL, RAMP, STOPS, hexLin, program, quad, stopsFrom } from './field.js';

export { RAMP };
export const CELL = 9;
export const THEMES = {
  dark: { background: '#000000', ink: 1.4, weight: 500 },
  // Light prints ink on paper, where a small glyph leaves most of the cell empty: more ink and a bolder face read alike.
  light: { background: '#f3f3f3', ink: 1.55, weight: 700 },
};
export const DEFAULTS = {
  theme: 'dark', colors: STOPS, density: 1, gain: 1.4, saturation: 1, speed: 1, scale: 1, cell: CELL, calm: 0.14, dim: 1,
  ramp: RAMP, font: 'JetBrains Mono', fps: 30, clock: null, paused: false, field: true, transparent: false, onFrame: null,
};
export const MASK_MODES = { off: 0, covering: 1, revealing: 2, covered: 3 };

const FIELD_FS = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uAspect;
uniform vec3 uStops[6];
uniform float uInk;
uniform vec3 uTint;
uniform float uTintMix;
uniform float uDensity;
uniform float uScale;
uniform float uCalm;
#define FIELD_DENSITY uDensity
${FIELD_GLSL}
void main() {
  vec2 p = (vUv - 0.5) * uAspect / uScale;
  vec4 wave = flow(p);
  float calm = uCalm > 0.0 ? smoothstep(1.0, 1.0 - uCalm, vUv.y) : 1.0;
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
    alpha = covered;
    col *= covered; // premultiplied
  }
  gl_FragColor = vec4(toSrgb(col), alpha);
}`;

export function backdrop(canvas, options = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: !!options.transparent, premultipliedAlpha: true, powerPreference: 'low-power' });
  const none = { set() {}, setTint() {}, setDim() {}, setMask() {}, frame() {}, stop() {}, get options() { return { ...DEFAULTS, ...options }; } };
  // Without WebGL the page shows the background alone.
  if (!options.transparent) canvas.style.background ||= options.background || (THEMES[options.theme] || THEMES.dark).background;
  if (!gl) return none;
  canvas.style.background = '';

  const DEFAULTS_SEEN = { ...DEFAULTS };
  let o = DEFAULTS_SEEN;
  let theme = THEMES.dark, stops = stopsFrom(STOPS), paper = hexLin(THEMES.dark.background), weight = theme.weight;
  const field = program(gl, FIELD_FS);
  const ascii = program(gl, ASCII_FS);
  quad(gl);

  // Glyph atlas: white glyphs on black, one 64 px square each.
  const atlasCanvas = document.createElement('canvas');
  const atlas = gl.createTexture();
  let dirty = true;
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
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    dirty = true;
  }

  function apply(next) {
    const before = o;
    // Nothing new (a caller may set the same values every frame): nothing to redraw.
    if (before !== DEFAULTS_SEEN && Object.keys(next).every((k) => next[k] === before[k])) return;
    o = { ...o, ...next };
    theme = THEMES[o.theme] || THEMES.dark;
    // A background given stays; without one, the theme's.
    if (before === DEFAULTS_SEEN || 'background' in next || 'theme' in next) paper = hexLin(o.background || theme.background);
    if (before === DEFAULTS_SEEN || 'colors' in next) stops = stopsFrom(o.colors && o.colors.length ? o.colors : STOPS);
    const w = o.weight || theme.weight;
    if (w !== weight || o.ramp !== before.ramp || o.font !== before.font) { weight = w; drawAtlas(); }
    if ('dim' in next) dim.target = dim.value = o.dim;
    dirty = true;
  }

  // The field's target: one texel per cell.
  const target = gl.createTexture();
  const fbo = gl.createFramebuffer();
  let cols = 0, rows = 0, cellNow = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
    const c = Math.ceil(w / o.cell), r = Math.ceil(h / o.cell);
    if (c !== cols || r !== rows || o.cell !== cellNow) {
      cols = c; rows = r; cellNow = o.cell;
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      dirty = true;
    }
  }

  const tint = { rgb: [1, 1, 1], to: [1, 1, 1], mix: 0, target: 0 };
  const dim = { value: 1, target: 1 };
  const mask = { mode: 0, progress: 0 };
  function render(t) {
    const w = canvas.width, h = canvas.height, light = o.theme === 'light';
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(field.p);
    gl.uniform2f(field.u.uUvScale, (cols * o.cell) / w, (rows * o.cell) / h);
    gl.uniform1f(field.u.uTime, t);
    gl.uniform2f(field.u.uAspect, w / h, 1);
    gl.uniform3fv(field.u.uStops, stops);
    gl.uniform1f(field.u.uInk, o.ink ?? theme.ink);
    gl.uniform3fv(field.u.uTint, tint.rgb);
    gl.uniform1f(field.u.uTintMix, tint.mix);
    gl.uniform1f(field.u.uDensity, o.density);
    gl.uniform1f(field.u.uScale, o.scale);
    gl.uniform1f(field.u.uCalm, o.calm);
    if (o.field) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(ascii.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.uniform1i(ascii.u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.uniform1i(ascii.u.uGlyphs, 1);
    gl.uniform2f(ascii.u.uUvScale, 1, 1);
    gl.uniform2f(ascii.u.uGrid, cols, rows);
    gl.uniform2f(ascii.u.uResolution, w, h);
    gl.uniform1f(ascii.u.uCount, o.ramp.length);
    gl.uniform1f(ascii.u.uCell, o.cell);
    gl.uniform1f(ascii.u.uSaturation, o.saturation);
    gl.uniform1f(ascii.u.uGain, o.gain);
    gl.uniform1f(ascii.u.uDim, dim.value);
    gl.uniform1f(ascii.u.uLight, light ? 1 : 0);
    gl.uniform3fv(ascii.u.uPaper, paper);
    gl.uniform1f(ascii.u.uMaskMode, mask.mode);
    gl.uniform1f(ascii.u.uProgress, mask.progress);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  apply(options);
  drawAtlas();
  if (document.fonts) document.fonts.load(`${weight} 48px "${o.font}"`).then(drawAtlas);

  // The tint and the dim move toward their targets by time (a ~160 ms constant: most of the way in ~0.7 s).
  let easedAt = performance.now();
  const start = performance.now();
  let last = -1, raf = 0, stopped = false;
  // An outside clock is used as it is (it keeps its own steps); its own steps at fps.
  const now = () => (o.clock ? o.clock() : Math.floor(((performance.now() - start) / 1000) * o.speed * o.fps) / o.fps);
  let frameAt = performance.now();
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
  function tick() {
    if (stopped) return;
    resize();
    const at = performance.now();
    if (o.onFrame) o.onFrame(api, at - frameAt);
    frameAt = at;
    if (stopped) return;
    ease(at);
    const t = now();
    if (!o.paused && (t !== last || dirty)) { last = t; dirty = false; render(t); }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  const api = {
    /** Change any option; the rest keep theirs. */
    set(next) { apply(next); },
    /** Lean the field to a colour (amount 0..1, eased); null and 0 let go. */
    setTint(hex, amount) { if (hex) tint.to = hexLin(hex); tint.target = amount; },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { dim.target = value; o.dim = value; },
    /** Draw the frame at t seconds now (for a still, a test, or an outside loop with `paused`). */
    frame(t) { resize(); render(t); },
    /** Hide or show it cell by cell: 'off' | 'covering' | 'revealing' | 'covered', progress 0..1. */
    setMask(mode, progress = 0) {
      const m = MASK_MODES[mode] ?? 0;
      if (m !== mask.mode || progress !== mask.progress) { mask.mode = m; mask.progress = progress; dirty = true; }
    },
    get options() { return { ...o }; },
    /** Stop drawing and give the GPU context back. */
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  return api;
}
