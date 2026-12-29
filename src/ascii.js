// The ASCII backdrop: ATEM's field (field.js) printed as glyphs, for any page or app. The field is drawn at one texel
// per cell (9 device px by default), then each screen cell prints a glyph from a ramp by the field's ink, in its colour.
// Dark glows on black; light prints ink on paper. Everything has a default, so `ascii(canvas)` is the backdrop. One of
// three backdrops, beside obsidian (obsidian.js) and carve (carve.js).
//
//   import { ascii } from '@atem-lab/kit/ascii.js';
//   const field = ascii(canvas);                                     // the canvas is sized by CSS; it follows it
//   const field = ascii(canvas, { theme: 'light', density: 1.3, colors: ['#2de2e6', '#3d7bff'] });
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
//   onFrame     called every animation frame before drawing, with (backdrop, dt in ms), out of view too        none
//   onDrawn     called just after it has drawn a frame, with (backdrop): its canvas can be read then           none
//   adapt       false: always at full detail, however slow the frames come (see below)                        true
//
// A mask hides or shows the backdrop cell by cell, each cell at its own random moment: setMask('covering', p) covers
// as p goes 0 → 1, 'revealing' uncovers, 'covered' is all covered, 'off' (the default) draws everything. With
// `transparent`, a cell not covered lets the page through: a loading curtain that dissolves into the page; without it,
// the cell shows the background.
//
// Paused, or at dim 0, with nothing changed, nothing easing and no onFrame, it asks for no animation frames until a
// change (set, setTint, setDim, setMask) or a new size of its canvas.
// Out of view (its canvas scrolled away) it rests as well, unless it has an onFrame or an onDrawn; back in view it is
// where it would have been, with what changed meanwhile.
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
import { FIELD_HEAD, PRINT_GLSL, RAMP, STOPS, STOPS_LINEAR, THEMES, fieldUniforms, hexLin, engine, quad, stopsFrom, target, texture } from './field.js';

const { takeContext, canvasBackground, easing, slowMachine, sizeCanvas, num, same, defaulted, hook, frameClock, gpuResources, hosted: HOSTED } = engine;

export { RAMP, THEMES };
export const CELL = 9;
export const DEFAULTS = {
  theme: 'dark', colors: STOPS, density: 1, gain: 1.4, saturation: 1, speed: 1, scale: 1, cell: CELL, calm: 0.14, dim: 1,
  ramp: RAMP, font: 'JetBrains Mono', fps: 30, clock: null, paused: false, field: true, transparent: false, onFrame: null, onDrawn: null, adapt: true,
};
export const MASK_MODES = { off: 0, covering: 1, revealing: 2, covered: 3 };

const FIELD_FS = `${FIELD_HEAD}
uniform float uCalm;
void main() {
  vec4 wave = fieldAt(vUv);
  float calm = uCalm > 0.0 ? 1.0 - smoothstep(1.0 - uCalm, 1.0, vUv.y) : 1.0;
  gl_FragColor = vec4(wave.rgb * calm, clamp(wave.a * calm * uInk, 0.0, 1.0));
}`;

// The ASCII pass: a canvas px's glyph (GLYPH_GLSL: its colour as `col`, from `px`), then the mask. Inside carve, at its
// points, the shader carve's host makes from the same two (host.samplesShader): a point as the whole picture would read
// there, between the four px round it.
const ASCII_HEAD = `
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
${PRINT_GLSL}
float hash12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;
const GLYPH_GLSL = `  vec2 cell = floor(px / uCell);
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
    // Printed as ink on the paper (PRINT_GLSL).
    col = printed(c, min(pow(clamp(w * uGain, 0.0, 1.0) * glyph, 0.6) * uDim, 1.0), uPaper, uSaturation);
  } else {
    // Lit on the background (black by default: the glyphs alone).
    col = min(col + uPaper, vec3(1.0));
  }
`;
const ASCII_FS = `${ASCII_HEAD}void main() {
  vec2 px = vUv * uResolution;
${GLYPH_GLSL}  float alpha = 1.0;
  if (uMaskMode > 0.5) {
    // Each cell flips at its own random moment, so it builds in no particular order.
    float d = hash12(cell);
    float covered = uMaskMode < 1.5 ? step(d, uProgress) : uMaskMode < 2.5 ? step(uProgress, d) : 1.0;
    if (uOpaque > 0.5) col = mix(uPaper, col, covered); // an open cell shows the background
    else { alpha = covered; col *= covered; }            // or the page through (premultiplied)
  }
  gl_FragColor = vec4(toSrgb(col), alpha);
}`;


export function ascii(canvas, options = {}) {
  options = options || {};
  // Inside carve (options[engine.hosted]: its room, field.js): drawn into a picture of its own (`picture`) in carve's
  // context, at the size carve gives (host.size()), only when carve asks (frame); built, freed and rebuilt with carve.
  const host = options[HOSTED] || null;
  let o = { ...DEFAULTS }, theme = THEMES.dark, stops = STOPS_LINEAR, paper = hexLin(theme.background), weight = theme.weight;
  let stopped = false, frames = null;
  const touch = () => { if (frames) frames.touch(); };
  // No depth buffer: nothing is drawn in depth, and one the canvas's size is memory the browser clears every frame.
  const context = host ? null : takeContext(canvas, { antialias: false, alpha: !!options.transparent, premultipliedAlpha: true, depth: false, powerPreference: 'low-power' });
  const { gl, alpha } = host ? { gl: host.gl, alpha: false } : context;
  // A canvas keeps the context it was first given: one made without alpha can't show the page through.
  const transparent = !!options.transparent && alpha;
  if (options.transparent && !alpha) console.warn('@atem-lab/kit: this canvas had an ASCII backdrop without `transparent` before; it stays opaque.');
  const paint = host ? (_, th) => hexLin(th.background) : canvasBackground(canvas, transparent), eased = easing(), { tint, dim } = eased, slow = slowMachine(gl);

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
    const gpu = resources && resources.gpu;
    if (!gpu) return;
    gl.bindTexture(gl.TEXTURE_2D, gpu.atlas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    touch();
  }
  // The face is drawn once it has loaded (a face not loaded yet draws in the fallback).
  function loadFont() {
    if (!document.fonts) return;
    const font = o.font, w = weight;
    document.fonts.load(`${w} 48px "${font}"`).then(() => { if (!stopped && o.font === font && weight === w) drawAtlas(); }, () => {});
  }

  // Everything on the GPU, built at the start and again when a lost context comes back.
  // Inside carve, the glyphs are drawn into a picture of its own too.
  let resources = null;
  const build = ([field, glyphs, samples]) => {
    const gpu = { field, glyphs, samples, buffer: quad(gl), atlas: texture(gl), target: texture(gl, false), fbo: gl.createFramebuffer() };
    if (host) gpu.out = { texture: texture(gl), fbo: gl.createFramebuffer(), w: 0, h: 0 };
    return gpu;
  };
  const free = (gpu) => {
    gl.deleteProgram(gpu.field.p); gl.deleteProgram(gpu.glyphs.p); if (gpu.samples) gl.deleteProgram(gpu.samples.p);
    gl.deleteBuffer(gpu.buffer); gl.deleteTexture(gpu.atlas); gl.deleteTexture(gpu.target); gl.deleteFramebuffer(gpu.fbo);
    if (gpu.out) { gl.deleteTexture(gpu.out.texture); gl.deleteFramebuffer(gpu.out.fbo); }
  };
  const built = () => {
    cols = rows = cellNow = 0;
    uploadAtlas();
    touch();
  };
  const SHADERS = host ? [FIELD_FS, ASCII_FS, host.samplesShader(ASCII_HEAD, GLYPH_GLSL)] : [FIELD_FS, ASCII_FS];
  resources = host ? host.adopt(SHADERS, build, free, built) : gpuResources(canvas, context, 'the ASCII backdrop', build, free, built, () => SHADERS.map((fs) => [fs]));

  function apply(next, first = false) {
    // An option set to undefined is its default.
    next = defaulted(next, DEFAULTS);
    // Nothing new (a caller may set the same values every frame): nothing to redraw. A dim eased by setDim isn't there yet.
    const clamped = { fps: 1, scale: 0.01, cell: 2, speed: 0, density: 0, dim: 0, gain: 0, saturation: 0, calm: 0 };
    const unchanged = (k) => same(k in clamped ? num(next[k], clamped[k], DEFAULTS[k]) : next[k], o[k]) && (k !== 'dim' || eased.dimIs(o.dim));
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
    if (first || 'background' in next || 'theme' in next) paper = paint(o.background, theme);
    if (first || 'colors' in next) stops = stopsFrom(Array.isArray(o.colors) && o.colors.length ? o.colors : STOPS);
    const w = o.weight || theme.weight;
    if (first || w !== weight || o.ramp !== before.ramp || o.font !== before.font) {
      const face = first || w !== weight || o.font !== before.font;
      weight = w; drawAtlas();
      if (face) loadFont();
    }
    if ('dim' in next) eased.dimAt(o.dim);
    touch();
  }

  // The canvas follows its CSS box at 1–2 canvas px per CSS px; the box is measured when its size changes, never read
  // each frame (field.js's cssBox and frameLoop).
  // On a machine that can't keep up (field.js's slowMachine) at half of that, a cell half as many canvas px: the same glyphs
  // at the same size on screen, from a quarter of the pixels.
  let cols = 0, rows = 0, cellNow = 0, size = { w: 1, h: 1 };
  const cellPx = () => Math.max(1, o.cell * slow.fine);
  function resize() {
    const { w, h, changed } = host ? host.size() : sizeCanvas(canvas, slow.fine);
    size = { w, h };
    if (changed) touch();
    const gpu = resources.gpu;
    if (!gpu) return;
    // Inside carve: the canvas's size, or only carve's points (host.samples).
    if (gpu.out) {
      const pts = host.samples, ow = pts ? pts.w : w, oh = pts ? pts.h : h;
      if (gpu.out.w !== ow || gpu.out.h !== oh) { gpu.out.w = ow; gpu.out.h = oh; target(gl, gpu.out.texture, gpu.out.fbo, ow, oh); }
    }
    // The field's target: one texel per cell.
    const cell = cellPx(), c = Math.ceil(w / cell), r = Math.ceil(h / cell);
    if (c !== cols || r !== rows || cell !== cellNow) {
      cols = c; rows = r; cellNow = cell;
      target(gl, gpu.target, gpu.fbo, cols, rows);
      touch();
    }
  }

  const mask = { mode: 0, progress: 0 };
  // Whether the last frame was drawn at dim 0: then every glyph is multiplied by 0, and the screen is the background
  // (and the mask) whatever the time.
  let blank = false;
  function render(t) {
    const gpu = resources.gpu;
    if (!gpu) return;
    const { field } = gpu;
    const { w, h } = size, light = o.theme === 'light';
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
      fieldUniforms(gl, field.u, { t, w, h, stops, tint, density: o.density, scale: o.scale, ink: o.ink ?? theme.ink });
      gl.uniform1f(field.u.uCalm, o.calm);
      if (o.field) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.out ? gpu.out.fbo : null);
    // At carve's points, a px a point (host.samplesShader).
    const pts = host && host.samples, pass = pts ? gpu.samples : gpu.glyphs;
    gl.viewport(0, 0, pts ? pts.w : w, pts ? pts.h : h);
    gl.useProgram(pass.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.target);
    gl.uniform1i(pass.u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gpu.atlas);
    gl.uniform1i(pass.u.uGlyphs, 1);
    gl.uniform2f(pass.u.uUvScale, pts ? pts.uv[0] : 1, pts ? pts.uv[1] : 1);
    gl.uniform2f(pass.u.uGrid, cols, rows);
    gl.uniform2f(pass.u.uResolution, w, h);
    gl.uniform1f(pass.u.uCount, o.ramp.length);
    gl.uniform1f(pass.u.uCell, cellNow);
    gl.uniform1f(pass.u.uSaturation, o.saturation);
    gl.uniform1f(pass.u.uGain, o.gain);
    gl.uniform1f(pass.u.uDim, dim.value);
    gl.uniform1f(pass.u.uLight, light ? 1 : 0);
    gl.uniform3fv(pass.u.uPaper, paper);
    gl.uniform1f(pass.u.uMaskMode, mask.mode);
    gl.uniform1f(pass.u.uOpaque, transparent ? 0 : 1);
    gl.uniform1f(pass.u.uProgress, mask.progress);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (typeof o.onDrawn === 'function') hook(o.onDrawn, api);
  }

  apply(options, true);
  resources.make();

  // Its own clock runs by speed as it goes, so a new speed changes how fast from now on, not where it is; it steps at
  // fps. An outside clock is used as it is (it keeps its own steps). Paused, it holds the last frame.
  const spec = {
    options: () => o, slow, eased, resize, render, api: null, start: 0,
    speed: () => o.speed,
    moment: (flowed) => Math.floor(flowed * o.fps) / o.fps,
    still: () => blank && dim.value === 0,
    onGpu: () => !!resources.gpu,
  };
  // Inside carve it has no frames of its own: it draws when carve asks.
  frames = host ? { touch() {}, wake() {}, draw(t) { resize(); render(t); }, last: 0, flowed: 0, stop() {} } : frameClock(canvas, spec);

  const api = {
    /** Change any option; the rest keep theirs. */
    set(next) { apply(next || {}); },
    /** Lean the field to a colour (amount 0..1, eased; 1 when left out); null and 0 let go. */
    setTint(color, amount) { eased.tintTo(color, amount); frames.wake(); },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { const v = eased.dimTo(value); if (v !== null) o.dim = v; frames.wake(); },
    /** Draw the frame at t seconds now (for a still, a test, or an outside loop with `paused`). */
    frame(t) { if (!Number.isFinite(t)) return; resources.ready(); frames.draw(t); },
    /** Hide or show it cell by cell: 'off' | 'covering' | 'revealing' | 'covered', progress 0..1. */
    setMask(mode, progress = 0) {
      const m = MASK_MODES[mode] ?? 0;
      progress = Number.isFinite(progress) ? progress : 0;
      if (m !== mask.mode || progress !== mask.progress) { mask.mode = m; mask.progress = progress; touch(); }
    },
    get options() { return { ...o }; },
    /** Whether it draws with WebGL (false: the canvas shows the background). */
    get webgl() { return !!resources.gpu; },
    /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second (a machine that can't keep up). */
    get quality() { return slow.quality; },
    /** Stop drawing and free what it holds on the GPU. The canvas may get a new backdrop after. */
    stop() {
      if (stopped) return;
      stopped = true;
      frames.stop();
      resources.stop();
    },
  };
  spec.api = api;
  // Inside carve: the picture it drew into (GL's way up: its first row is the bottom), or null before it is built.
  if (host) Object.defineProperty(api, 'picture', { get: () => (resources.gpu ? resources.gpu.out.texture : null) });
  return api;
}
