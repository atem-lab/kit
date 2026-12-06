// Obsidian: ATEM's field (field.js) as the relief of a black, polished stone. Only the ridges the light catches show,
// their ends split into colours; leaning to a colour (setTint), the highlights take it whole from 0.8. A backdrop beside
// the ASCII one (backdrop.js, `ascii`), with the same handle.
//
//   import { obsidian } from '@atem-lab/kit/obsidian.js';
//   const o = obsidian(canvas);                      // the canvas is sized by CSS; it follows it
//   o.set({ speed: 0.3 });                           // change any option later
//   o.setTint('#e8264f', 0.82);                      // lean to a colour, eased; setTint(null, 0) lets go
//   o.setDim(0.5);                                   // how much shows, eased
//   o.time; o.at(t);                                 // the field's time now; go on from a time (see pass.js)
//   o.stop();                                        // stop drawing and free what it holds on the GPU
//
// Options (all optional; one set to undefined is its default):
//   theme       'dark' | 'light'                 dark: light on black; light: ink printed on paper           'dark'
//   background  the page under it                                                     dark '#000000', light '#f3f3f3'
//   colors      the ribbon the field's hue runs along, any CSS colours (a loop)                              STOPS
//   density     how much of the screen the forms cover (0.5 sparse … 2 dense)                                 0.39
//   scale       how big the forms are                                                                            1
//   speed       how fast it flows (0 holds still), not how often it steps; its own clock starts 40 s in        0.57
//   brightness  how bright it is, as the eye takes it (0 … 1)                                                 0.88
//   relief      how steep the stone is                                                                         0.8
//   polish      how small its highlights are (higher: finer, sharper)                                           11
//   spread      how far a highlight's colours part                                                             0.5
//   calm        the share of the top that fades out, so words above stay clear (0: none)                      0.14
//   dim         how much shows, 0 none … 1 all                                                                    1
//   detail      the share of the canvas px the field is drawn at (the rest is smoothed), said for a screen of 2
//               canvas px per CSS px (one with fewer gets as many more)                                          0.5
//   fps         steps per second of the page's time, whatever the speed                                         30
//   clock · paused · onFrame · adapt   as the ASCII backdrop's                          its own · false · none · true
//
// What it costs: the field, worked out once a frame on a picture of `detail` of the canvas px (where it has no form its
// strands and colour aren't worked out), and the stone made from it only where there is ink. Between steps (fps), and
// at dim 0 whatever the time, nothing is drawn: only a change draws.
//
// It holds up as the ASCII backdrop does in what a page meets every day: without WebGL the canvas shows the background
// and onFrame still runs (`webgl` says which); a lost GPU context is rebuilt when the browser gives it back; a canvas
// takes a new one after stop(), even after an ASCII backdrop; on a machine that can't keep up it draws at half the canvas
// px, then at most 12 times a second (`quality`); and a canvas stopped out of the page lets go of its context. All of
// that is field.js's `life`, which every backdrop is built of.
import { FIELD_GLSL, MAX_STOPS, PRINT_GLSL, STOPS, STOPS_LINEAR, THEMES, fieldClock, hexLin, life, program, quad, stopsFrom } from './field.js';

const { claim, ground, easing, pacer, sizeCanvas, num, same, defaulted, hook } = life;

/** Obsidian's own defaults; an option left out, or undefined, takes them. */
export const OBSIDIAN = { density: 0.39, speed: 0.57, brightness: 0.88, relief: 0.8, polish: 11, spread: 0.5, detail: 0.5, fps: 30 };
// What it shares with the ASCII backdrop.
const DEFAULTS = { theme: 'dark', colors: STOPS, scale: 1, calm: 0.14, dim: 1, clock: null, paused: false, onFrame: null, adapt: true };

// Three steps, each on a smaller picture than the next. What costs is the field itself, and the field is smooth: so it
// is worked out once, on small pictures (FIELD_FS: the height, a, and the colour, b); the stone is made from them at
// `detail` of the canvas px (LOOK_FS), which is only reading textures; the last step (SHOW_FS) brings it to every canvas
// px. uGrow is how far the height reaches past the screen's edges (so a reading beside an edge finds the field there,
// not the edge repeated).
const HEAD = `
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
uniform vec2 uGrow;
#define FIELD_DENSITY uDensity
#define FIELD_STOPS ${MAX_STOPS}
#define FIELD_STOP_COUNT uStopCount
${FIELD_GLSL}
// The field at a place of the screen (uv 0..1): its colour, and its ink as a share.
vec4 F(vec2 uv) {
  vec2 p = (uv - 0.5) * uAspect / uScale;
  vec4 w = fieldFlow(p, uTime);
  if (uFade > 0.0) w = mix(w, fieldFlow(p, uTimePrev), uFade); // passing over a restart (fieldClock)
  return vec4(w.rgb, clamp(w.a * uInk, 0.0, 1.0));
}
`;
const FIELD_FS = {
  // The ink as a height, in sixteen bits over two channels: a slope read from eight would come out in steps. As many px
  // as the stone has: the field has ridges as fine as that, and fewer px break them into beads. Only the ink is read,
  // so the field skips its colour where there is none (FIELD_INK_ONLY).
  a: `#define FIELD_INK_ONLY
${HEAD}
void main() {
  float v = F((vUv - 0.5) * uGrow + 0.5).a * 65535.0, hi = floor(v / 256.0);
  gl_FragColor = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, 0.0, 1.0);
}`,
  // The colour, which changes slowly: a twelfth of the stone's px each way.
  b: `${HEAD}
void main() { gl_FragColor = vec4(clamp(F(vUv).rgb, 0.0, 1.0), 1.0); }`,
};
const FIELDS = Object.keys(FIELD_FS);
// Where the slope of the height turns a light toward the eye, a highlight: one per colour, each from a light a little
// aside of the last, so a highlight's ends part into colours. Flat ground gives none. The slope is taken between three
// readings of the height, which is why the height is worked out once a px and not three times. uP: relief, polish,
// spread.
const LOOK_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform vec2 uSizeA;
uniform vec2 uGrow;
uniform vec2 uAspect;
uniform vec3 uP;
uniform vec3 uTint;
uniform float uTintMix;
// The weights of a smooth curve through four neighbours (a cubic B-spline).
vec4 bs(float f) { float g = 1.0 - f; return vec4(g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f) / 6.0; }
float height(vec2 ij) { vec4 t = texture2D(uA, (ij + 0.5) / uSizeA); return (t.r * 65280.0 + t.g * 255.0) / 65535.0; }
// The height at a place of the screen: a smooth surface through the sixteen heights round it.
float high(vec2 uv) {
  vec2 q = ((uv - 0.5) / uGrow + 0.5) * uSizeA - 0.5, i = floor(q), f = q - i;
  vec4 wx = bs(f.x), wy = bs(f.y);
  float a = 0.0;
  for (int m = 0; m < 4; m++) for (int n = 0; n < 4; n++) a += wx[m] * wy[n] * height(i + vec2(float(m), float(n)) - 1.0);
  return a;
}
void main() {
  float e = 0.004, a = high(vUv);
  // No ink round here (most of the screen): the highlight would be multiplied by smoothstep(0, 0.12, a), which is 0, so
  // the slope isn't read. The same picture, to the bit.
  if (a <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec2 g = vec2(high(vUv + vec2(e / uAspect.x, 0.0)) - a, high(vUv + vec2(0.0, e)) - a) / e * uP.x * 0.05;
  vec3 n = normalize(vec3(-g, 1.0)), c = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    vec3 H = normalize(normalize(vec3(-0.5 + (float(k) - 1.0) * uP.z * 0.3, 0.6, 0.6)) + vec3(0.0, 0.0, 1.0));
    float s = max(pow(max(dot(n, H), 0.0), uP.y) - pow(H.z, uP.y), 0.0) * 2.5;
    if (k == 0) c.r = s; else if (k == 1) c.g = s; else c.b = s;
  }
  c *= mix(vec3(1.0), texture2D(uB, vUv).rgb * 1.5, 0.55) * smoothstep(0.0, 0.12, a);
  // Leaning to a colour, the highlights take it whole from a lean of 0.8: as bright as they were, in that colour.
  c = mix(c, uTint / max(uTint.r, max(uTint.g, max(uTint.b, 1e-4))) * max(c.r, max(c.g, c.b)), min(1.0, uTintMix * 1.25));
  float top = max(c.r, max(c.g, c.b));
  // A colour (linear light) and how much of it shows, kept as the eye takes it (x^1/2.2) so eight bits hold the dark end.
  gl_FragColor = vec4(clamp(c / max(top, 1e-4), 0.0, 1.0), pow(clamp(top, 0.0, 1.0), 1.0 / 2.2));
}`;
// The last step, at every canvas px: the stone smoothed up, how bright, then lit on the background (dark) or printed on
// it as ink (light), as the ASCII backdrop does.
const SHOW_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform float uBright;
uniform float uCalm;
uniform float uDim;
uniform float uGain;
uniform float uLight;
uniform vec3 uPaper;
${PRINT_GLSL}
void main() {
  vec4 t = texture2D(uScene, vUv);
  // No highlight here (most of the screen): on the dark theme, the background as it is below. The same, to the bit.
  if (t.a == 0.0 && uLight < 0.5) { gl_FragColor = vec4(toSrgb(min(uPaper, vec3(1.0))), 1.0); return; }
  vec3 c = t.rgb;
  float calm = uCalm > 0.0 ? 1.0 - smoothstep(1.0 - uCalm, 1.0, vUv.y) : 1.0;
  float a = clamp(pow(t.a, 2.2) * uBright * calm, 0.0, 1.0);
  vec3 col;
  if (uLight > 0.5) {
    col = printed(c, min(pow(clamp(a * uGain, 0.0, 1.0), 0.6) * uDim, 1.0), uPaper, 1.0);
  } else {
    col = min(min(c * uGain, vec3(1.0)) * a * pow(uDim, 2.2) + uPaper, vec3(1.0));
  }
  gl_FragColor = vec4(toSrgb(col), 1.0);
}`;

const GAIN = 1.4;
// Its own clock starts here, in seconds: the field's first moments are nearly empty, and a slow flow would stay so long.
const START = 40;

export function obsidian(canvas, options = {}) {
  options = options || {};
  let o = { ...DEFAULTS }, theme = THEMES.dark, stops = STOPS_LINEAR, paper = hexLin(theme.background);
  let dirty = true, stopped = false, gpu = null;
  // No depth buffer: nothing is drawn in depth, and one the canvas's size is memory the browser clears every frame.
  const hold = claim(canvas, { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' }), gl = hold.gl;
  const paint = ground(canvas), eased = easing(), { tint, dim } = eased, pace = pacer();

  // Everything on the GPU, built at the start and again when a lost context comes back: a program for each step, and
  // a picture for each step but the last.
  function build() {
    gpu = null;
    if (!gl || gl.isContextLost()) return;
    const made = [];
    try {
      const make = (fs) => { const p = program(gl, fs); made.push(p); return p; };
      gpu = { a: make(FIELD_FS.a), b: make(FIELD_FS.b), look: make(LOOK_FS), show: make(SHOW_FS), buffer: quad(gl), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), grow: 1.02 };
      for (const k of ['a', 'b', 'look']) Object.assign(gpu[k], { texture: gl.createTexture(), fbo: gl.createFramebuffer(), w: 0, h: 0 });
    } catch (e) {
      for (const p of made) gl.deleteProgram(p.p);
      gpu = null;
      console.warn('@atem-lab/kit: obsidian could not draw, the background shows instead.', e);
      return;
    }
    dirty = true;
  }
  function free() {
    if (!gpu || gl.isContextLost()) { gpu = null; return; }
    for (const k of ['a', 'b', 'look', 'show']) gl.deleteProgram(gpu[k].p);
    for (const k of ['a', 'b', 'look']) { gl.deleteTexture(gpu[k].texture); gl.deleteFramebuffer(gpu[k].fbo); }
    gl.deleteBuffer(gpu.buffer);
    gpu = null;
  }
  const lost = (e) => { e.preventDefault(); gpu = null; };
  const restored = () => { hold.restored(); if (!stopped) build(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  // An option of obsidian's own: the one given, or its default.
  const own = (k) => num(o[k], 0, OBSIDIAN[k]);
  function apply(next, first = false) {
    next = defaulted(next, DEFAULTS);
    const n = { ...o, ...next }, clamped = { scale: 0.01, dim: 0, calm: 0 };
    for (const k in clamped) n[k] = num(n[k], clamped[k], DEFAULTS[k]);
    if (Number.isFinite(n.fps)) n.fps = Math.max(1, n.fps); else delete n.fps;
    // Nothing new (a page may set the same values every frame): nothing to redraw. A dim eased by setDim isn't there yet.
    const unchanged = (k) => same(n[k], o[k]) && (k !== 'dim' || eased.dimIs(o.dim));
    if (!first && Object.keys(next).every(unchanged)) return;
    o = n;
    theme = THEMES[o.theme] || THEMES.dark;
    if (first || 'background' in next || 'theme' in next) paper = paint(o.background, theme);
    if (first || 'colors' in next) stops = stopsFrom(Array.isArray(o.colors) && o.colors.length ? o.colors : STOPS);
    if ('dim' in next) eased.dimAt(o.dim);
    dirty = true;
  }

  // The canvas follows its CSS box at 1–2 canvas px per CSS px (half of that on a machine that can't keep up); the
  // stone is `detail` of it.
  function resize() {
    const { dpr, w, h, changed } = sizeCanvas(canvas, pace.fine);
    if (changed) dirty = true;
    if (!gpu) return;
    // The detail is said for a screen of 2 canvas px per CSS px: one with fewer draws as many CSS px' worth.
    const detail = Math.min(1, Math.max(0.05, Number.isFinite(o.detail) ? o.detail : (OBSIDIAN.detail * 2 * pace.fine) / dpr));
    const c = Math.max(2, Math.ceil(w * detail)), r = Math.max(2, Math.ceil(h * detail));
    fit(gpu.look, c, r, true);
    fit(gpu.a, c, r, false); // the packed height is read as it is, not blended
    fit(gpu.b, Math.ceil(c / 12), Math.ceil(r / 12), true);
  }
  // A picture to draw into, of this size, its readings blended or not.
  function fit(t, w, h, smooth) {
    w = Math.max(2, Math.min(gpu.max, w)); h = Math.max(2, Math.min(gpu.max, h));
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    dirty = true;
  }

  // Whether the last frame was drawn at dim 0: then the screen is the background whatever the time.
  let blank = false;
  function render(t) {
    if (!gpu) return;
    const w = canvas.width, h = canvas.height;
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // At dim 0 the last step multiplies the stone by 0: it isn't worked out.
    blank = dim.value === 0;
    if (!blank) {
      const clock = fieldClock(t);
      // The field, on its small pictures.
      for (const k of FIELDS) {
        const f = gpu[k], u = f.u;
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
        gl.viewport(0, 0, f.w, f.h);
        gl.useProgram(f.p);
        gl.uniform2f(u.uUvScale, 1, 1);
        gl.uniform1f(u.uTime, clock.time);
        gl.uniform1f(u.uTimePrev, clock.prev);
        gl.uniform1f(u.uFade, clock.fade);
        gl.uniform2f(u.uAspect, w / h, 1);
        gl.uniform3fv(u.uStops, stops);
        gl.uniform1f(u.uStopCount, stops.length / 3);
        gl.uniform3fv(u.uTint, tint.rgb);
        gl.uniform1f(u.uTintMix, tint.mix);
        gl.uniform1f(u.uDensity, own('density'));
        gl.uniform1f(u.uScale, o.scale);
        gl.uniform1f(u.uInk, theme.ink);
        gl.uniform2f(u.uGrow, gpu.grow, gpu.grow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // The stone, from them.
      const look = gpu.look, u = look.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, look.fbo);
      gl.viewport(0, 0, look.w, look.h);
      gl.useProgram(look.p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, gpu.b.texture);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, gpu.a.texture);
      gl.uniform1i(u.uA, 0);
      gl.uniform1i(u.uB, 1);
      gl.uniform2f(u.uUvScale, 1, 1);
      gl.uniform2f(u.uSizeA, gpu.a.w, gpu.a.h);
      gl.uniform2f(u.uGrow, gpu.grow, gpu.grow);
      gl.uniform2f(u.uAspect, w / h, 1);
      gl.uniform3f(u.uP, own('relief'), Math.max(1, own('polish')), own('spread'));
      gl.uniform3fv(u.uTint, tint.rgb);
      gl.uniform1f(u.uTintMix, tint.mix);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const show = gpu.show, u = show.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(show.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.look.texture);
    gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uUvScale, 1, 1);
    gl.uniform1f(u.uBright, Math.pow(Math.min(1, own('brightness')), 2.2));
    gl.uniform1f(u.uCalm, o.calm);
    gl.uniform1f(u.uDim, dim.value);
    gl.uniform1f(u.uGain, GAIN);
    gl.uniform1f(u.uLight, o.theme === 'light' ? 1 : 0);
    gl.uniform3fv(u.uPaper, paper);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  apply(options, true);
  build();

  // Its own clock runs by speed as it goes and steps fps times a second of the page's time; an outside clock is used as
  // it is; paused, it holds the last frame.
  let frameAt = performance.now(), flowed = START, stepped = START, steppedAt = -Infinity, last = 0, raf = 0;
  function tick() {
    if (stopped) return;
    const at = performance.now(), dt = at - frameAt;
    frameAt = at;
    if (pace.measure(dt, o)) dirty = true;
    resize();
    if (typeof o.onFrame === 'function') hook(o.onFrame, api, dt);
    if (stopped) return;
    if (eased.step(at)) dirty = true;
    if (!o.paused) flowed += (dt / 1000) * own('speed');
    const outside = typeof o.clock === 'function' ? o.clock() : NaN;
    // The steps are taken in the page's time, fps a second whatever the speed (a slow flow moves less each step, not
    // less often); a step is due a little early (0.9 of a period), so on a screen of 120 or 60 Hz they come evenly.
    const fps = o.fps || OBSIDIAN.fps;
    if (at - steppedAt >= 900 / fps) { steppedAt = at; stepped = flowed; }
    const t = o.paused ? last : Number.isFinite(outside) ? outside : stepped;
    // A new moment draws, unless the screen is the background whatever the moment (dim 0); a change always does.
    const due = dirty || (t !== last && !(blank && dim.value === 0));
    if (due && pace.may(at)) { last = t; dirty = false; pace.drawn(at, !!gpu); render(t); }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  const api = {
    /** Change any option; the rest keep theirs. */
    set(next) { apply(next || {}); },
    /** Lean the field to a colour (amount 0..1, eased; 1 when left out); null and 0 let go. */
    setTint(color, amount) { eased.tintTo(color, amount); },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { const v = eased.dimTo(value); if (v !== null) o.dim = v; },
    /** Draw the frame at t seconds now (for a still, a test, or an outside loop with `paused`). */
    frame(t) { if (!Number.isFinite(t)) return; resize(); last = t; dirty = false; render(t); },
    /** The field's time now, in seconds (to hand to another page or backdrop). */
    get time() { return last || stepped; },
    /** Its own clock goes on from t seconds (as another page or backdrop left the field). */
    at(t) { if (!Number.isFinite(t)) return; flowed = stepped = t; steppedAt = performance.now(); dirty = true; },
    get options() { return { ...o }; },
    /** Whether it draws with WebGL (false: the canvas shows the background). */
    get webgl() { return !!gpu; },
    /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
    get quality() { return pace.quality; },
    /** Stop drawing and free what it holds on the GPU. The canvas may get a new one after. */
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      free();
      hold.release();
    },
  };
  return api;
}
