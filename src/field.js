// The field: ATEM's flowing pattern, the one source for everything drawn from it. It is the *what* (at each point and
// moment: a colour, and how much ink); what draws it is apart: the ASCII backdrop prints it as glyphs (ascii.js),
// obsidian makes a stone's relief of it (obsidian.js), the colour cursor fills a rectangle with its colours (mark.js),
// and an app may draw it its own way (a shader of its own with FIELD_GLSL too). GLSL ES 1.0 (WebGL 1).
//
// Forms come in overlapping generations, about every 9 s: each is born, drifts with the flow, grows denser, then fades
// while the next rises elsewhere. Its hue follows the flow's folds along a ribbon of colours; now and then a wave is
// white.
//
// FIELD_GLSL defines `vec4 flow(vec2 p)`: rgb is the colour, a the ink (how heavy a glyph to print), at uTime; and
// `vec4 fieldFlow(vec2 p, float time)`, the same at any time. It needs these uniforms declared by the shader that
// includes it: float uTime; vec3 uStops[FIELD_STOPS]; vec3 uTint; float uTintMix. A float holds about seven digits, so a
// clock running for days is handed to it through fieldClock() (below).
// Optional, #defined before it: FIELD_DENSITY <float expr> widens (>1) or narrows (<1) the forms, 1 (the default) is
// exactly the original field; FIELD_STOPS <int> is the size of uStops (6), FIELD_STOP_COUNT <float expr> how many of
// them the ribbon runs through (all); FIELD_INK_ONLY (no value) for a shader that reads only the ink: where there is
// none, rgb is 0 and the colour isn't worked out. Its own names start with field / FIELD_, so they don't meet a
// shader's own. Where a generation has no body (most of the screen, in a sparse field) its strands aren't worked out:
// the result is the same, to the bit.

// The glyphs the backdrop prints, lightest to heaviest by the field's ink.
export const RAMP = ' .·:-=+*#%@';

export const STOPS = ['#2de2e6', '#3d7bff', '#ff3d9a', '#ff3d9a', '#ffd23f', '#2de2e6']; // cyan → blue → magenta (held) → yellow → cyan

// The two themes every backdrop has: the page under it and how heavy the field's ink is; weight is the ASCII glyphs'.
// Light prints ink on paper, where a small glyph leaves most of the cell empty: more ink and a bolder face read alike.
export const THEMES = {
  dark: { background: '#000000', ink: 1.4, weight: 500 },
  light: { background: '#f3f3f3', ink: 1.55, weight: 700 },
};

// A clock that has run for days as the field takes it: a float32 time steps by 1/16 s after a week, and the forms grow
// coarse. Every RESTART seconds the field starts again from RESTART seconds back, passing over in FADE seconds: `time`
// is where it is now, `fade` (1 → 0) how much of `prev` (the same moment before the restart) still shows. Before the
// first restart `time` is the clock itself, so nothing changes.
export const RESTART = 21600, FADE = 30;
export function fieldClock(t) {
  if (!(t >= RESTART)) return { time: t, prev: 0, fade: 0 };
  const time = t % RESTART; // exact, however big t is
  return time < FADE ? { time, prev: time + RESTART, fade: 1 - time / FADE } : { time, prev: 0, fade: 0 };
}

// The most stops the backdrop's shader takes (FIELD_STOPS there).
export const MAX_STOPS = 16;
// Any list of colours (at least one) as the shader's stops, in linear light: a closed loop through every one of them and
// back to the first, so each colour shows as itself. More than MAX_STOPS - 1 colours are sampled along the loop at
// MAX_STOPS even steps. The default ribbon is STOPS itself (six stops). The count is `length / 3`.
export function stopsFrom(colors = STOPS) {
  if (colors === STOPS || (colors.length === STOPS.length && colors.every((c, i) => typeof c === 'string' && c.toLowerCase() === STOPS[i]))) return STOPS_LINEAR;
  const frameLoop = [...colors].map(hexLin).filter(Boolean);
  if (!frameLoop.length) return STOPS_LINEAR;
  frameLoop.push(frameLoop[0]);
  if (frameLoop.length <= MAX_STOPS) return new Float32Array(frameLoop.flat());
  const out = [];
  for (let i = 0; i < MAX_STOPS; i++) {
    const x = (i / (MAX_STOPS - 1)) * (frameLoop.length - 1), k = Math.min(frameLoop.length - 2, Math.floor(x)), f = x - k;
    for (let c = 0; c < 3; c++) out.push(frameLoop[k][c] + (frameLoop[k + 1][c] - frameLoop[k][c]) * f);
  }
  return new Float32Array(out);
}

export const FIELD_GLSL = `
#ifndef FIELD_DENSITY
#define FIELD_DENSITY 1.0
#endif
#ifndef FIELD_STOPS
#define FIELD_STOPS 6
#endif
#ifndef FIELD_STOP_COUNT
#define FIELD_STOP_COUNT float(FIELD_STOPS)
#endif
const float FIELD_PI = 3.14159265;
const float FIELD_LIFE = 9.0;
// A float only holds about seven digits: past some thousands, sin() in the hash and fract() in the noise lose the
// pattern, and the field went blank after an hour or two. The noise's lattice repeats every 32768 cells and the
// generations' places every 32 generations (4.8 min), so neither grows. The first minutes are as they were; after, a
// generation may meet the lattice's seam, which is noise of the same kind.
float fieldHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 fieldWrap(vec2 i) { return i - 32768.0 * floor((i + 16384.0) / 32768.0); }
float fieldNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 a = fieldWrap(i), b = fieldWrap(i + 1.0);
  return mix(mix(fieldHash(a), fieldHash(vec2(b.x, a.y)), u.x), mix(fieldHash(vec2(a.x, b.y)), fieldHash(b), u.x), u.y);
}
const mat2 FIELD_ROT = mat2(0.8, -0.6, 0.6, 0.8);
float fieldFbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * fieldNoise(p); p = FIELD_ROT * p * 2.03; a *= 0.5; }
  return v;
}
float fieldGeneration(vec2 p, vec2 r, float seed, float age) {
  seed = mod(seed, 32.0);
  vec2 dir = normalize(vec2(fieldHash(vec2(seed, 1.3)) - 0.5, fieldHash(vec2(seed, 7.9)) - 0.5) + 1e-3);
  vec2 off = vec2(seed * 17.31, seed * 9.17) + dir * age * 0.35;
  vec2 w = FIELD_ROT * p + (r - 0.5) * 1.8 + off;
  float env = smoothstep(0.0, 0.55, age) * (1.0 - smoothstep(1.25, 2.0, age));
  float spread = (FIELD_DENSITY - 1.0) * 0.12;
  float body = smoothstep(0.4 - spread, 0.7 - spread, fieldFbm(w * vec2(0.6, 1.8) + 2.0 * r));
  if (env <= 0.0 || body <= 0.0) return 0.0; // no form here: the strands would be multiplied by 0
  float strands = fieldFbm(vec2(w.x * 0.7 + age * 0.4, w.y * 8.0));
  float shape = smoothstep(0.38 - spread, 0.78 - spread, strands) * body;
  float swell = 0.55 + 0.75 * sin(FIELD_PI * clamp(age / 2.0, 0.0, 1.0));
  return shape * env * swell;
}
// The ribbon: FIELD_STOP_COUNT stops (the first FIELD_STOP_COUNT of uStops), the last back at the first.
vec3 fieldRibbon(float x) {
  x = fract(x) * (FIELD_STOP_COUNT - 1.0);
  float k = floor(x), f = x - k;
  vec3 a = uStops[0], b = uStops[1];
  for (int i = 1; i < FIELD_STOPS - 1; i++) if (float(i) <= k) { a = uStops[i]; b = uStops[i + 1]; }
  return mix(a, b, f);
}
vec4 fieldFlow(vec2 p, float time) {
  float t = time * 0.09;
  vec2 q = vec2(fieldFbm(p * 1.2 + vec2(0.0, t)), fieldFbm(p * 1.2 + vec2(5.2, -t * 0.8)));
  vec2 r = vec2(fieldFbm(p * 1.1 + 3.0 * q + vec2(1.7 + t * 0.6, 9.2)), fieldFbm(p * 1.1 + 3.0 * q + vec2(8.3, 2.8 - t * 0.5)));
  float gen = time / FIELD_LIFE;
  float g = floor(gen);
  float ph = fract(gen);
  float older = fieldGeneration(p, r, g, ph + 1.0);
  float younger = fieldGeneration(p, r, g + 1.0, ph);
  float lum = clamp(max(older, younger), 0.0, 1.0);
#ifdef FIELD_INK_ONLY
  if (lum <= 0.0) return vec4(0.0); // no ink, and the colour isn't wanted
#endif
  vec3 hue = fieldRibbon(0.18 + q.x * 1.1 + r.y * 0.9 + lum * 0.35 - t * 0.25);
  float whiteOlder = step(fieldHash(vec2(mod(g, 32.0), 3.7)), 0.3) * step(2.0, g);
  float whiteYounger = step(fieldHash(vec2(mod(g + 1.0, 32.0), 3.7)), 0.3) * step(2.0, g + 1.0);
  float white = (whiteOlder * older + whiteYounger * younger) / (older + younger + 1e-4);
  white = max(white, smoothstep(0.7, 0.78, fieldFbm(p * 1.6 + r * 2.0 + vec2(7.0, 3.0) + t * 0.3)));
  hue = mix(hue, vec3(1.0), white);
  hue = mix(hue, uTint, uTintMix);
  return vec4(hue * (0.6 + 0.4 * lum), lum * mix(1.0, 0.8, white));
}
vec4 flow(vec2 p) { return fieldFlow(p, uTime); }`;

// The head of a shader that draws the field on a full-screen quad (the ASCII backdrop's and obsidian's): the uniforms
// the field needs and the ones it is placed by (uAspect, uScale; uInk is the theme's ink, for the shader to use), with
// up to MAX_STOPS stops, and `vec4 fieldAt(vec2 uv)`: the field at a place of the screen (uv 0..1), passing over a
// restart (fieldClock) as it comes. #define FIELD_INK_ONLY before it for a shader that reads only the ink. Its
// uniforms are set by fieldUniforms().
export const FIELD_HEAD = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uTimePrev;
uniform float uFade;
uniform vec2 uAspect;
uniform vec3 uStops[${MAX_STOPS}];
uniform float uStopCount;
uniform vec3 uTint;
uniform float uTintMix;
uniform float uDensity;
uniform float uScale;
uniform float uInk;
#define FIELD_DENSITY uDensity
#define FIELD_STOPS ${MAX_STOPS}
#define FIELD_STOP_COUNT uStopCount
${FIELD_GLSL}
vec4 fieldAt(vec2 uv) {
  vec2 p = (uv - 0.5) * uAspect / uScale;
  vec4 w = fieldFlow(p, uTime);
  if (uFade > 0.0) w = mix(w, fieldFlow(p, uTimePrev), uFade);
  return w;
}`;
// FIELD_HEAD's uniforms, on the program in use (`u` its uniforms by name): the field at t seconds on a canvas w × h,
// with stops (stopsFrom), the tint ({ rgb, mix }), density, scale and ink.
export function fieldUniforms(gl, u, { t, w, h, stops, tint, density, scale, ink }) {
  const clock = fieldClock(t);
  gl.uniform1f(u.uTime, clock.time);
  gl.uniform1f(u.uTimePrev, clock.prev);
  gl.uniform1f(u.uFade, clock.fade);
  gl.uniform2f(u.uAspect, w / h, 1);
  gl.uniform3fv(u.uStops, stops);
  gl.uniform1f(u.uStopCount, stops.length / 3);
  gl.uniform3fv(u.uTint, tint.rgb);
  gl.uniform1f(u.uTintMix, tint.mix);
  gl.uniform1f(u.uDensity, density);
  gl.uniform1f(u.uScale, scale);
  gl.uniform1f(u.uInk, ink);
}

export const QUAD_VS = `
attribute vec2 aPos;
varying vec2 vUv;
uniform vec2 uUvScale;
void main() { vUv = (aPos * 0.5 + 0.5) * uUvScale; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// Colours in linear light, as the field mixes them (three.js's Color does the same).
export const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
// Any CSS colour ('#2de2e6', '#fff', 'red', 'rgb(…)', 'oklch(…)', …) in linear light, or null (with a warning) when it
// is not one.
export function hexLin(c) {
  const v = srgb8(c);
  if (!v) { console.warn(`@atem-lab/kit: not a colour: ${c}`); return null; }
  return v.map((x) => lin(x / 255));
}
let probe;
// The colour as sRGB bytes. Hex is read as it is; anything else the browser paints on one pixel and gives back (a colour
// outside sRGB comes back clipped to it, its alpha dropped).
function srgb8(c) {
  if (typeof c !== 'string') return null;
  c = c.trim();
  if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + [...c.slice(1)].map((x) => x + x).join('');
  if (/^#[0-9a-f]{6}$/i.test(c)) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  if (typeof document === 'undefined') return null;
  if (typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('color', c)) return null;
  probe ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  if (!probe) return null;
  // An invalid colour leaves fillStyle as it was: one that paints two ways from two starts is not a colour.
  const paint = (start) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = start; probe.fillStyle = c; probe.fillRect(0, 0, 1, 1); return [...probe.getImageData(0, 0, 1, 1).data]; };
  const a = paint('#000000'), b = paint('#ffffff');
  if (a.some((x, i) => x !== b[i])) return null;
  if (!a[3]) return [0, 0, 0];
  return a.slice(0, 3);
}
export const toSrgb = (v) => { v = Math.min(1, Math.max(0, v)); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
export const STOPS_LINEAR = new Float32Array(STOPS.flatMap(hexLin));

// Compile and link a program from the quad vertex shader and a fragment shader; its uniforms by name. One that fails
// throws, and leaves nothing behind on the GPU.
export function program(gl, fs, vs = QUAD_VS) {
  const p = gl.createProgram();
  try {
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      try {
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'the shader did not compile (is the WebGL context lost?)');
        gl.attachShader(p, s);
      } finally {
        gl.deleteShader(s); // an attached one is freed with the program
      }
    }
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'the program did not link');
  } catch (e) {
    gl.deleteProgram(p);
    throw e;
  }
  return { p, u: uniforms(gl, p) };
}

// Several programs (program() each), all or none: one that fails throws, and those made before it are freed.
export function programs(gl, sources, vs = QUAD_VS) {
  const made = [];
  try {
    for (const fs of sources) made.push(program(gl, fs, vs));
  } catch (e) {
    for (const p of made) gl.deleteProgram(p.p);
    throw e;
  }
  return made;
}
// A program's uniforms by name.
function uniforms(gl, p) {
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return u;
}

// Programs made side by side, on a context that can (KHR_parallel_shader_compile, `ext`): each compiled and linked now,
// but nothing asked of them (asking whether a shader compiled waits for the compiler, which is what blocked the page)
// until the driver says all are done (done(), which doesn't wait). finish() then gives them as programs() does: one
// that failed throws, and none is left on the GPU; asked before they are done it waits for them. cancel() frees them
// once they are done.
// list: [fragment shader, vertex shader (QUAD_VS when left out)] each.
function compiling(gl, list, ext) {
  const jobs = list.map(([fs, vs = QUAD_VS]) => {
    const p = gl.createProgram(), shaders = [];
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      shaders.push(s);
    }
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    return { p, shaders };
  });
  // Its shaders (an attached one is freed with its program), and the programs too if they aren't to be kept: once.
  let freed = false;
  const free = (programs) => {
    if (freed) return;
    freed = true;
    for (const j of jobs) {
      for (const s of j.shaders) gl.deleteShader(s);
      if (programs) gl.deleteProgram(j.p);
    }
  };
  return {
    done: () => jobs.every((j) => gl.getProgramParameter(j.p, ext.COMPLETION_STATUS_KHR)),
    finish() {
      let made = null;
      try {
        made = jobs.map(({ p, shaders }) => {
          for (const s of shaders) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'the shader did not compile (is the WebGL context lost?)');
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'the program did not link');
          return { p, u: uniforms(gl, p) };
        });
        return made;
      } finally {
        free(!made);
      }
    },
    // Freed once the driver is done with them: deleting a program it is still linking leaves the browser asking after it
    // (a GL error logged each frame for a while, as when React makes and stops a backdrop at once in development).
    cancel() {
      const later = () => {
        if (freed || gl.isContextLost()) return;
        if (jobs.every((j) => gl.getProgramParameter(j.p, ext.COMPLETION_STATUS_KHR))) free(true);
        else requestAnimationFrame(later);
      };
      later();
    },
  };
}

// A texture read clamped at its edges, blended (smooth) or not; bound to TEXTURE_2D of the active unit.
export function texture(gl, smooth = true) {
  const t = gl.createTexture(), filter = smooth ? gl.LINEAR : gl.NEAREST;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
// A picture to draw into: the texture made w × h (its old content gone), drawn into through the framebuffer.
export function target(gl, t, fbo, w, h) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// A full-screen quad in attribute 0; returns its buffer.
export function quad(gl) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return buffer;
}

// ── What a backdrop lives by on its canvas: the ASCII one (ascii.js) and obsidian (obsidian.js) are both built of
// these, so they behave alike. Not needed to use either; an app drawing the field its own way may use them too.

// GLSL: the light theme's display curve, linear light to sRGB, and printing a colour on paper as ink.
export const PRINT_GLSL = `
// The light pass's own display curve (2.2), as North Star's print has always used it.
vec3 display(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(vec3(0.0031308), c));
}
// Printed: brightness becomes ink coverage (cover, 0..1) over the paper, and the colour keeps its hue but darkens
// (saturation 0: grey ink); blended in display space, so the ink's darkness on screen matches a glyph's brightness in
// dark.
vec3 printed(vec3 c, float cover, vec3 paper, float saturation) {
  float peak = max(c.r, max(c.g, c.b));
  float chroma = peak > 1e-3 ? (peak - min(c.r, min(c.g, c.b))) / peak : 0.0;
  vec3 ink = mix(vec3(0.015), c / max(peak, 1e-3) * 0.95, chroma * saturation);
  return pow(mix(display(paper), display(ink), display(vec3(cover)).r), vec3(2.2));
}`;

// Which backdrop holds each canvas; the canvases whose GPU context a backdrop let go of (to take it back), and whether
// that context had alpha; the canvas backgrounds a backdrop set (so the next one, of either kind, keeps them up to date).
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

// A canvas's WebGL context for a backdrop. A context a backdrop let go of is asked back (its webglcontextrestored
// comes later: call `restored()` then). `release()`, at stop(): a canvas taken out of the page keeps its GPU context
// until it is collected, and a browser keeps only so many (16 in Chrome) before it takes the oldest, maybe the one still
// on screen; so one no longer in the page lets go of its context now, and one still in it once it leaves, unless a new
// backdrop took it meanwhile (React's development remount keeps it in the page). `alpha`: whether the context has it
// (a canvas keeps the context it was first given).
function takeContext(canvas, attributes) {
  const gone = released.get(canvas);
  const gl = canvas.getContext('webgl', attributes);
  const alpha = gone ? gone.alpha : gl ? !!(gl.getContextAttributes() || { alpha: true }).alpha : true;
  unwait(canvas);
  let back = null;
  if (gone) { released.delete(canvas); if (gl && gl.isContextLost()) { back = gone; revive(gone); } }
  const context = {
    gl, alpha,
    restored() { back = null; },
    release() {
      if (owners.get(canvas) === context) owners.delete(canvas);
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
  owners.set(canvas, context);
  return context;
}

// The page under a backdrop. The canvas's own background shows where nothing is drawn (without WebGL, before the first
// frame, through an open cell): only one a backdrop set is kept up to date, a page's own is left alone; a transparent
// backdrop clears one a backdrop set. Returns paint(background, theme): the background given, or the theme's (one that
// isn't a colour is the theme's too, with a warning), set on the canvas and given back in linear light.
function canvasBackground(canvas, transparent = false) {
  const now = canvas.style.background, mine = !!now && now === painted.get(canvas);
  if (transparent && mine) { canvas.style.background = ''; painted.delete(canvas); }
  const own = !transparent && (!now || mine);
  return (background, theme) => {
    const bg = background && hexLin(background) ? background : theme.background;
    if (own) { canvas.style.background = bg; painted.set(canvas, canvas.style.background); }
    return hexLin(bg);
  };
}

// The tint and the dim, each moving toward its target by time (a ~160 ms constant: most of the way in ~0.7 s).
function easing() {
  const tint = { rgb: [1, 1, 1], to: [1, 1, 1], mix: 0, target: 0 }, dim = { value: 1, target: 1 };
  let at0 = performance.now();
  return {
    tint, dim,
    /** One step to `at` (ms): whether anything moved. */
    step(at) {
      const k = 1 - Math.exp(-(at - at0) / 160), rgb = tint.rgb, to = tint.to;
      at0 = at;
      let moved = false;
      if (tint.mix !== tint.target || rgb[0] !== to[0] || rgb[1] !== to[1] || rgb[2] !== to[2]) {
        tint.mix += (tint.target - tint.mix) * k;
        for (let i = 0; i < 3; i++) rgb[i] += (to[i] - rgb[i]) * k;
        if (Math.abs(tint.mix - tint.target) < 0.002) tint.mix = tint.target;
        if (rgb.every((v, i) => Math.abs(v - to[i]) < 0.002)) for (let i = 0; i < 3; i++) rgb[i] = to[i];
        moved = true;
      }
      if (dim.value !== dim.target) {
        dim.value += (dim.target - dim.value) * k;
        if (Math.abs(dim.value - dim.target) < 0.002) dim.value = dim.target;
        moved = true;
      }
      return moved;
    },
    /** Lean to a colour (amount 0..1; 1 when left out); null and 0 let go. */
    tintTo(color, amount) {
      const to = color ? hexLin(color) : null;
      if (to) tint.to = to;
      tint.target = Number.isFinite(amount) ? amount : to ? 1 : 0;
    },
    /** Ease the dim to a value (0 or above), given back; null for one that isn't a number. */
    dimTo(value) { if (!Number.isFinite(value)) return null; dim.target = Math.max(0, value); return dim.target; },
    /** The dim at a value at once. */
    dimAt(value) { dim.target = dim.value = value; },
    /** Whether the dim is at a value and staying there. */
    dimIs(value) { return dim.value === value && dim.target === value; },
    /** Whether the tint or the dim is still on its way. */
    get moving() {
      const rgb = tint.rgb, to = tint.to;
      return tint.mix !== tint.target || rgb[0] !== to[0] || rgb[1] !== to[1] || rgb[2] !== to[2] || dim.value !== dim.target;
    },
    /** The next step counts from `at` (ms): after a rest, the time nothing moved in isn't a step. */
    from(at) { at0 = at; },
  };
}

// Keeping up on a machine that can't (no graphics card: every pixel is the processor's work). The time between frames
// counts only after a frame that drew and while the page is seen (a hidden tab or a stalled one, over a second, says
// nothing about drawing). SLOW_MS on average over WINDOW_MS is too slow: one level coarser (1: half the canvas px; 2:
// also at most SPARSE_FPS draws a second). One try back, after CALM_MS of frames under SMOOTH_MS; too slow again after
// it and the level stays.
const SLOW_MS = 50, SMOOTH_MS = 20, WINDOW_MS = 2000, CALM_MS = 10000, SPARSE_FPS = 12;
// A WebGL drawn by the processor, not a graphics card (Chrome's SwiftShader, Mesa's llvmpipe, Windows' basic
// renderer): its frames are several times dearer, and its first ones stall the page while the shaders compile.
const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software|basic render/i;
function softwareGl(gl) {
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return SOFTWARE_GL.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

// `gl`: on a software one it starts at half the canvas px and stays there (never tries full detail), rather than
// measuring its way down while the page can't answer.
function slowMachine(gl) {
  const soft = softwareGl(gl);
  let level = soft ? 1 : 0, drew = false, drawnAt = 0, sum = 0, count = 0, calm = 0, tried = soft;
  return {
    /** The share of the canvas px drawn: 1, or 0.5 on a slow machine. */
    get fine() { return level ? 0.5 : 1; },
    /** 1 full, 0.5 at half the canvas px, 0.25 also at most SPARSE_FPS times a second. */
    get quality() { return level === 2 ? 0.25 : level ? 0.5 : 1; },
    /** A frame's time since the last (ms), with the options (adapt, paused): whether the level changed. */
    measure(dt, o) {
      const counts = drew && dt < 1000 && !document.hidden && o.adapt && !o.paused;
      drew = false;
      let changed = false;
      // Told not to give way: back to full detail, and what was measured is forgotten.
      if (!o.adapt && (level || sum)) { changed = !!level; level = 0; sum = count = calm = 0; tried = false; }
      if (!counts) return changed;
      sum += dt; count++;
      if (sum < WINDOW_MS) return false;
      const mean = sum / count;
      sum = count = 0;
      if (mean > SLOW_MS) { calm = 0; if (level < 2) { level++; return true; } }
      else if (mean < SMOOTH_MS && level && !tried) { calm += WINDOW_MS; if (calm >= CALM_MS) { tried = true; calm = 0; level--; return true; } }
      else calm = 0;
      return false;
    },
    /** Whether a frame may draw now (level 2 draws at most SPARSE_FPS a second). */
    may(at) { return level < 2 || at - drawnAt >= 1000 / SPARSE_FPS; },
    /** A frame drew at `at`; onGpu: with WebGL (only those say how fast drawing is). */
    drawn(at, onGpu) { drew = onGpu; drawnAt = at; },
    /** The frames rested: the time till the next says nothing about drawing. */
    rested() { drew = false; },
  };
}

// A canvas's CSS box as last measured where the page was laid out anyway: when the browser told of a new size (loop's
// ResizeObserver) or the window changed. Reading it from the canvas each frame would make the browser lay the page out
// each frame. Told by the ResizeObserver it is the box as laid out (a fraction of a CSS px kept) and, where the browser
// says it, the screen px it covers (dw, dh).
const boxes = new WeakMap();
// The canvas's CSS box: the one measured, else read now.
function cssBox(canvas) { return boxes.get(canvas) || { w: canvas.clientWidth, h: canvas.clientHeight }; }

// The canvas follows its CSS box at 1–2 canvas px per CSS px, times `fine`. Where the browser has said the screen px
// the canvas covers, it takes exactly those: a box a fraction of a CSS px wide, or a zoomed page (90 %: 1.8 px a CSS
// px), would otherwise give a canvas a px short of its place, stretched by the browser to fit it, every glyph blurred
// a little differently into noise.
function sizeCanvas(canvas, fine) {
  const b = cssBox(canvas), k = b.dh > 0 && b.dw / b.w;
  const exact = k >= 1 && k <= 2, dpr = (exact ? k : Math.min(Math.max(window.devicePixelRatio || 1, 1), 2)) * fine;
  const w = Math.max(1, Math.round(exact ? b.dw * fine : b.w * dpr)), h = Math.max(1, Math.round(exact ? b.dh * fine : b.h * dpr));
  const changed = canvas.width !== w || canvas.height !== h;
  if (changed) { canvas.width = w; canvas.height = h; }
  return { dpr, w, h, changed };
}

// Options: a number at least `min`, else the fallback; two values the same (arrays by their items); the options given,
// one set to undefined being its default.
const num = (v, min, fallback) => (Number.isFinite(v) ? Math.max(min, v) : fallback);
const same = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));
function defaulted(next, defaults) {
  next = { ...next };
  for (const k in next) if (next[k] === undefined && k in defaults) next[k] = defaults[k];
  return next;
}
// A hook that throws doesn't stop a backdrop: its error is reported, and the next frame comes.
function hook(f, ...args) { try { f(...args); } catch (e) { setTimeout(() => { throw e; }); } }

// The animation frames a backdrop draws in, asked of the browser only while it wants them: frame(at) runs in each (at:
// performance.now()) and says whether to go on (true) or rest (false); wake() asks for frames again. A new size of the
// canvas (or the window, or the screen's px per CSS px) is measured then, told to resized(), and a resting loop runs a
// frame there and then: the browser tells it after its layout and before it paints, so the new size is drawn in the
// frame that shows it. Waking it while it runs does nothing; stop() ends it.
// Out of view (`away`: the browser's IntersectionObserver has said so, of a canvas in the page) no frame is asked for,
// woken or not, unless followed() says someone goes by its frames all the same. It goes on by itself NEAR the view, so
// it is drawn before it is seen. Before the browser has said anything, or where it can't, it runs.
const NEAR = '300px';
function frameLoop(canvas, frame, resized = () => {}, followed = () => false) {
  let raf = 0, stopped = false, watch = null, screen = null, seen = null, out = false;
  const away = () => out && canvas.isConnected && !followed();
  const wake = () => { if (!raf && !stopped && !away()) raf = requestAnimationFrame(run); };
  const run = () => { raf = 0; if (!stopped && frame(performance.now())) wake(); };
  // Where the canvas is, asked anew (the browser says it once, then only when it changes); till it answers, in view.
  const look = () => { out = false; seen.disconnect(); seen.observe(canvas); };
  const sized = (entries) => {
    if (stopped) return;
    const was = boxes.get(canvas);
    // From the ResizeObserver (it watches this canvas alone): the box as laid out and its screen px; from the window's
    // own events, which come before it, the CSS box only when nothing has been told yet (the observer follows).
    const told = entries && entries[0], r = told && told.contentRect, dev = told && told.devicePixelContentBoxSize;
    if (told || (watch && !was)) boxes.set(canvas, r ? { w: r.width, h: r.height, dw: dev ? dev[0].inlineSize : 0, dh: dev ? dev[0].blockSize : 0 } : { w: canvas.clientWidth, h: canvas.clientHeight });
    const now = boxes.get(canvas);
    resized();
    // One that had no box (display: none, or not in the page) may have come straight into view: drawn now. Any other
    // out of view is drawn in its new size when it comes back.
    if (out && !(was && was.w && was.h)) look();
    if (away()) return;
    // A new box is drawn now, in the frame that shows it (this frame's own has already run, on the old one); a resting
    // loop draws whatever changed.
    if (raf && (!was || !now || was.w !== now.w || was.h !== now.h)) { cancelAnimationFrame(raf); raf = 0; }
    if (!raf) run();
  };
  // A screen with other px per CSS px (the window moved to another, or zoomed): asked again for the new one each time.
  const dense = () => {
    if (screen) screen.removeEventListener('change', dense);
    if (stopped || typeof matchMedia === 'undefined') return;
    if (screen) sized();
    screen = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    screen.addEventListener('change', dense);
  };
  if (typeof ResizeObserver !== 'undefined') {
    watch = new ResizeObserver(sized);
    // Its device px where the browser says them (a new screen's px per CSS px is a new size), else its CSS box.
    try { watch.observe(canvas, { box: 'device-pixel-content-box' }); } catch { watch.observe(canvas); }
  }
  if (typeof IntersectionObserver !== 'undefined') {
    // (scrollMargin: the same inside a scrolling box, where the browser knows it)
    seen = new IntersectionObserver((told) => { out = !told[told.length - 1].isIntersecting; if (!out) wake(); }, { rootMargin: NEAR, scrollMargin: NEAR });
    look();
  }
  addEventListener('resize', sized);
  dense();
  raf = requestAnimationFrame(run);
  return {
    wake,
    /** Whether a frame is asked for. */
    get waiting() { return !!raf; },
    /** Whether it is out of view, and rests for it. */
    get away() { return away(); },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf); raf = 0;
      if (watch) watch.disconnect();
      if (seen) seen.disconnect();
      boxes.delete(canvas);
      removeEventListener('resize', sized);
      if (screen) screen.removeEventListener('change', dense);
    },
  };
}

// A backdrop's time and its rests, in which no frame comes (frameClock's and carve's). `flowed`: where its own clock is,
// in the field's seconds; `last`: the moment last drawn. A rest holds nothing up: its own clock flows on (paused, it
// holds), counted in one go when the rest is over, however long it was (carve's frames count 250 ms at most), and `now`
// says where the field is meanwhile. Out of view what eases has arrived by the return, too; at rest in view nothing
// was easing, and what woke it starts from there.
function timeline(start, last, options, speed, eased, slow) {
  let at = performance.now(), rest = null;
  const line = {
    flowed: start, last,
    /** The time the options' clock gives (NaN without one). */
    outside: (o) => (typeof o.clock === 'function' ? o.clock() : NaN),
    get now() {
      if (!rest || rest.paused) return line.last;
      const t = line.outside(rest);
      return Number.isFinite(t) ? t : line.flowed + ((performance.now() - at) / 1000) * rest.speed;
    },
    /** A frame at `now` (ms): the time since the last. */
    frame(now) { const gap = now - at; at = now; return gap; },
    /** No frames from here on (the time till the next says nothing about drawing): false, for the loop. */
    rest(away) { const { paused, clock } = options(); rest = { paused, clock, speed: speed(), away }; slow.rested(); return false; },
    /** The rest is over, or, out of view still (`away`), goes on with the options as they are now: whether the field
     * moved on unseen meanwhile. */
    over(away) {
      if (!rest) return false;
      const was = rest, t = line.now, moved = t !== line.last, gap = line.frame(performance.now());
      if (!was.paused) line.flowed += (gap / 1000) * was.speed;
      if (away) { line.last = t; line.rest(away); } else { if (!was.away) eased.from(at); rest = null; }
      return moved && was.away;
    },
  };
  return line;
}

// The frames of a backdrop on its own clock (ascii, obsidian), which they share. Each frame: the pacer measures, the
// canvas follows its box (b.resize), onFrame runs, the tint and dim ease, its own clock runs by speed (b.speed();
// paused, it holds; b.moment(flowed, at) is the moment it shows), an outside clock is used as it is, and a new moment
// or a change (touch) draws (b.render). A new moment draws nothing when the screen is the background whatever the
// moment (b.still(): at dim 0). Paused, still or without WebGL (b.onGpu()), with nothing changed, nothing easing and no
// onFrame, nothing can come of a frame: it rests until a change (touch, wake) or a new size; the time it rested at dim 0
// still flows. Out of view it rests too, unless it has a hook: onFrame is promised every frame, and onDrawn's (or a
// mirror's take() in onFrame) shows the picture somewhere else, so with either it goes on drawing. What changes
// meanwhile is drawn when it comes back, and the time it was away has flowed.
// b: { options(), pace, eased, resize(), speed(), moment(flowed, at), render(t), still(), onGpu(), api, start }.
function frameClock(canvas, b) {
  const { slow, eased } = b;
  const line = timeline(b.start, 0, b.options, b.speed, eased, slow);
  let dirty = true, stopped = false, ticking = false;
  const woke = () => { if (line.over(frames.away)) dirty = true; };
  const frames = frameLoop(canvas, (at) => {
    ticking = true;
    try { return tick(at); } finally { ticking = false; }
  }, woke, () => { const o = b.options(); return !!(o.onFrame || o.onDrawn); });
  function tick(at) {
    if (stopped) return false;
    woke();
    const dt = line.frame(at);
    let o = b.options();
    if (slow.measure(dt, o)) dirty = true;
    b.resize();
    if (typeof o.onFrame === 'function') hook(o.onFrame, b.api, dt);
    if (stopped) return false;
    o = b.options();
    if (eased.step(at)) dirty = true;
    if (!o.paused) line.flowed += (dt / 1000) * b.speed();
    const given = line.outside(o), own = b.moment(line.flowed, at);
    const t = o.paused ? line.last : Number.isFinite(given) ? given : own;
    // A new moment draws, unless the screen is the background whatever the moment (dim 0); a change always does.
    const due = dirty || (t !== line.last && !b.still());
    if (due && slow.may(at)) { line.last = t; dirty = false; slow.drawn(at, b.onGpu()); b.render(t); }
    const { away } = frames;
    if (!away && (dirty || eased.moving || typeof o.onFrame === 'function' || !(o.paused || b.still() || !b.onGpu()))) return true;
    return line.rest(away);
  }
  const wake = () => { woke(); frames.wake(); };
  return {
    /** Something changed: the next frame draws (one under way sees it itself). */
    touch() { dirty = true; if (!ticking) wake(); },
    /** Something may change (a tint, a dim, an option): frames come again. */
    wake,
    /** Draw the moment t now. */
    draw(t) { b.resize(); line.last = t; dirty = false; b.render(t); },
    /** Go on from the moment t: it is the moment now (time says it at once, paused it is the one drawn), and the next
     * frame draws it. */
    seek(t) { woke(); line.flowed = line.last = t; dirty = true; if (!ticking) wake(); },
    /** The field's time now: the moment last drawn, or, resting, where its clock has come to since. */
    get last() { return line.now; },
    get flowed() { return line.flowed; },
    set flowed(t) { line.flowed = t; },
    get waiting() { return frames.waiting; },
    stop() { stopped = true; frames.stop(); },
  };
}

// What a backdrop holds on the GPU: made by build() now and again when a lost context comes back (one that throws
// leaves nothing, with a warning that the background shows instead: `what` could not draw), freed by free(gpu) at
// stop() while the context is there, which also lets go of the canvas (hold.release()). built() is told each time.
// shaders(), if given, lists the programs it needs ([fragment shader, vertex shader] each), and build(made) is given
// them made. On a context that can make them side by side (KHR_parallel_shader_compile) they are, out of the page's
// way: the page goes on while the driver compiles, asked each animation frame whether it is done, and build() comes
// then (the canvas shows its background till then, as before any first frame); ready() makes it now, waiting for the
// compiler (to draw a frame at once). Without it they are made at once, one by one, as programs() makes them.
function gpuResources(canvas, context, what, build, free, built = () => {}, shaders = null) {
  const gl = context.gl;
  let gpu = null, stopped = false, job = null, poll = 0;
  const failed = (e) => { gpu = null; console.warn(`@atem-lab/kit: ${what} could not draw, the background shows instead.`, e); };
  const cancel = () => { if (poll) cancelAnimationFrame(poll); poll = 0; if (job && !gl.isContextLost()) job.cancel(); job = null; };
  // The programs made (all of them, or none: one that fails throws), then the rest built from them.
  const finish = (made) => {
    try { gpu = build(made); } catch (e) {
      if (made && !gl.isContextLost()) for (const m of made) gl.deleteProgram(m.p);
      return failed(e);
    }
    built(gpu);
  };
  const ask = () => {
    poll = 0;
    if (!job || stopped || gl.isContextLost()) return;
    if (!job.done()) { poll = requestAnimationFrame(ask); return; }
    ready();
  };
  // Done compiling, or made to be: the programs (waiting for them if they aren't yet), and the rest.
  function ready() {
    if (!job) return !!gpu;
    const j = job;
    job = null;
    if (poll) cancelAnimationFrame(poll);
    poll = 0;
    let made;
    try { made = j.finish(); } catch (e) { failed(e); return false; }
    finish(made);
    return !!gpu;
  }
  const make = () => {
    cancel();
    gpu = null;
    if (!gl || gl.isContextLost() || stopped) return;
    const list = shaders ? shaders() : null;
    const ext = list && list.length ? gl.getExtension('KHR_parallel_shader_compile') : null;
    if (ext) {
      try { job = compiling(gl, list, ext); } catch (e) { job = null; return failed(e); }
      poll = requestAnimationFrame(ask);
      return;
    }
    let made;
    if (list) {
      made = [];
      try { for (const [fs, vs] of list) made.push(program(gl, fs, vs)); } catch (e) {
        for (const m of made) gl.deleteProgram(m.p);
        return failed(e);
      }
    }
    finish(made);
  };
  const lost = (e) => { e.preventDefault(); gpu = null; job = null; if (poll) cancelAnimationFrame(poll); poll = 0; };
  const restored = () => { context.restored(); make(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return {
    get gpu() { return gpu; },
    /** Whether its programs are being made (side by side) and it isn't built yet. */
    get pending() { return !!job; },
    make,
    ready,
    stop() {
      if (stopped) return;
      stopped = true;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      cancel();
      if (gpu && !gl.isContextLost()) free(gpu);
      gpu = null;
      context.release();
    },
  };
}

// The option key a part drawn inside another's context is given its room under (carve's obsidian and ASCII backdrop,
// inside it; the room itself is carve's).
const hosted = Symbol('hosted');

/** The parts the backdrops are built of (ascii, obsidian, carve; see above). */
export const engine = { takeContext, canvasBackground, easing, slowMachine, sizeCanvas, cssBox, num, same, defaulted, hook, frameLoop, timeline, frameClock, gpuResources, hosted };
