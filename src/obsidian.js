// Obsidian: ATEM's field (field.js) as the relief of a black, polished stone. Only the ridges the light catches show,
// their ends split into colours; leaning to a colour (setTint), the highlights take it whole from 0.8. A backdrop beside
// the ASCII one (ascii.js), with the same handle.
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
//   calm        the share of the top that fades out, so words above stay clear (0: none)                      0.14
//   dim         how much shows, 0 none … 1 all                                                                    1
//   fps         steps per second of the page's time, whatever the speed                                         30
//   clock · paused · onFrame · onDrawn · adapt   as the ASCII backdrop's        its own · false · none · none · true
//
// What it costs: the field, worked out once a frame on a picture of DETAIL of the canvas px (where it has no form its
// strands and colour aren't worked out), and the stone made from it only where there is ink; each picture drawn again
// only when what it is drawn from changed (a tint easing doesn't redraw the height, a dim only the last step). Between
// steps (fps), and at dim 0 whatever the time, nothing is drawn: only a change draws; paused or at dim 0, settled, or
// out of view (without an onFrame or onDrawn), it asks for no frames at all.
//
// It holds up as the ASCII backdrop does in what a page meets every day: without WebGL the canvas shows the background
// and onFrame still runs (`webgl` says which); a lost GPU context is rebuilt when the browser gives it back; a canvas
// takes a new one after stop(), even after an ASCII backdrop; on a machine that can't keep up it draws at half the canvas
// px, then at most 12 times a second (`quality`); and a canvas stopped out of the page lets go of its context. All of
// that is field.js's `engine`, which every backdrop is built of.
import { FIELD_HEAD, PRINT_GLSL, STOPS, STOPS_LINEAR, THEMES, fieldUniforms, hexLin, engine, quad, stopsFrom, target, texture, toSrgb } from './field.js';

const { takeContext, canvasBackground, easing, slowMachine, sizeCanvas, num, same, defaulted, hook, frameClock, gpuResources, hosted: HOSTED } = engine;

/** Obsidian's own defaults; an option left out, or undefined, takes them. */
export const OBSIDIAN = { density: 0.39, speed: 0.57, brightness: 0.88, fps: 30 };
// The stone's own look, as it was chosen: how steep it is, how small its highlights (higher: finer, sharper), how far a
// highlight's colours part; and DETAIL, the share of the canvas px the field is drawn at (the rest is smoothed), said for
// a screen of 2 canvas px per CSS px (one with fewer gets as many more).
const RELIEF = 0.8, POLISH = 11, SPREAD = 0.5, DETAIL = 0.5;
// What it shares with the ASCII backdrop.
const DEFAULTS = { theme: 'dark', colors: STOPS, scale: 1, calm: 0.14, dim: 1, clock: null, paused: false, onFrame: null, onDrawn: null, adapt: true };

// Three steps, each on a smaller picture than the next. What costs is the field itself, and the field is smooth: so it
// is worked out once, on small pictures (FIELD_FS: the height and the colour); the stone is made from them at
// DETAIL of the canvas px (LIGHT_FS), which is only reading textures; the last step (SCREEN_FS) brings it to every canvas
// px. uGrow is how far the height reaches past the screen's edges (so a reading beside an edge finds the field there,
// not the edge repeated).
const HEAD = `${FIELD_HEAD}
uniform vec2 uGrow;
// The field at a place of the screen (uv 0..1): its colour, and its ink as a share.
vec4 F(vec2 uv) {
  vec4 w = fieldAt(uv);
  return vec4(w.rgb, clamp(w.a * uInk, 0.0, 1.0));
}
`;
const FIELD_FS = {
  // The ink as a height, in sixteen bits over two channels: a slope read from eight would come out in steps. As many px
  // as the stone has: the field has ridges as fine as that, and fewer px break them into beads. Only the ink is read,
  // so the field skips its colour where there is none (FIELD_INK_ONLY).
  height: `#define FIELD_INK_ONLY
${HEAD}
void main() {
  float v = F((vUv - 0.5) * uGrow + 0.5).a * 65535.0, hi = floor(v / 256.0);
  gl_FragColor = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, 0.0, 1.0);
}`,
  // The colour, which changes slowly: a twelfth of the stone's px each way.
  colour: `${HEAD}
void main() { gl_FragColor = vec4(clamp(F(vUv).rgb, 0.0, 1.0), 1.0); }`,
};
const FIELDS = Object.keys(FIELD_FS), PICTURES = [...FIELDS, 'light'];
// Where the slope of the height turns a light toward the eye, a highlight: one per colour, each from a light a little
// aside of the last, so a highlight's ends part into colours. Flat ground gives none. The slope is taken between three
// readings of the height, which is why the height is worked out once a px and not three times. uP: relief, polish,
// spread.
const LIGHT_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uHeight;
uniform sampler2D uColour;
uniform vec2 uHeightSize;
uniform vec2 uGrow;
uniform vec2 uAspect;
uniform vec3 uP;
uniform vec3 uTint;
uniform float uTintMix;
// The weights of a smooth curve through four neighbours (a cubic B-spline).
vec4 bs(float f) { float g = 1.0 - f; return vec4(g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f) / 6.0; }
float height(vec2 ij) { vec4 t = texture2D(uHeight, (ij + 0.5) / uHeightSize); return (t.r * 65280.0 + t.g * 255.0) / 65535.0; }
// The height at a place of the screen: a smooth surface through the sixteen heights round it.
float high(vec2 uv) {
  vec2 q = ((uv - 0.5) / uGrow + 0.5) * uHeightSize - 0.5, i = floor(q), f = q - i;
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
  c *= mix(vec3(1.0), texture2D(uColour, vUv).rgb * 1.5, 0.55) * smoothstep(0.0, 0.12, a);
  // Leaning to a colour, the highlights take it whole from a lean of 0.8: as bright as they were, in that colour.
  c = mix(c, uTint / max(uTint.r, max(uTint.g, max(uTint.b, 1e-4))) * max(c.r, max(c.g, c.b)), min(1.0, uTintMix * 1.25));
  float top = max(c.r, max(c.g, c.b));
  // A colour (linear light) and how much of it shows, kept as the eye takes it (x^1/2.2) so eight bits hold the dark end.
  gl_FragColor = vec4(clamp(c / max(top, 1e-4), 0.0, 1.0), pow(clamp(top, 0.0, 1.0), 1.0 / 2.2));
}`;
// The last step, at every canvas px: the stone smoothed up, how bright, then lit on the background (dark) or printed on
// it as ink (light), as the ASCII backdrop does. at(uv): a place's colour, in sRGB; inside carve at its points (uSamples),
// a point as the whole picture would read there: between the four px round it.
const SCREEN_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform vec2 uRes;
uniform float uSamples;
uniform float uBright;
uniform float uCalm;
uniform float uDim;
uniform float uGain;
uniform float uLight;
uniform vec3 uPaper;
uniform vec3 uGround;
${PRINT_GLSL}
vec3 at(vec2 uv) {
  vec4 t = texture2D(uScene, uv);
  // No highlight here (most of the screen): on the dark theme, the background as it is below (uGround: the paper in
  // sRGB, worked out once a frame rather than once a px).
  if (t.a == 0.0 && uLight < 0.5) return uGround;
  vec3 c = t.rgb;
  float calm = uCalm > 0.0 ? 1.0 - smoothstep(1.0 - uCalm, 1.0, uv.y) : 1.0;
  float a = clamp(pow(t.a, 2.2) * uBright * calm, 0.0, 1.0);
  vec3 col;
  if (uLight > 0.5) {
    col = printed(c, min(pow(clamp(a * uGain, 0.0, 1.0), 0.6) * uDim, 1.0), uPaper, 1.0);
  } else {
    col = min(min(c * uGain, vec3(1.0)) * a * pow(uDim, 2.2) + uPaper, vec3(1.0));
  }
  return toSrgb(col);
}
void main() {
  if (uSamples < 0.5) { gl_FragColor = vec4(at(vUv), 1.0); return; }
  vec2 q = vUv * uRes - 0.5, b = floor(q), f = q - b, lo = vec2(0.5), hi = uRes - 0.5;
  vec3 c = mix(mix(at(clamp(b + 0.5, lo, hi) / uRes), at(clamp(b + vec2(1.5, 0.5), lo, hi) / uRes), f.x),
               mix(at(clamp(b + vec2(0.5, 1.5), lo, hi) / uRes), at(clamp(b + 1.5, lo, hi) / uRes), f.x), f.y);
  gl_FragColor = vec4(c, 1.0);
}`;

const GAIN = 1.4;
// Its own clock starts here, in seconds: the field's first moments are nearly empty, and a slow flow would stay so long.
const START = 40;

const SHADERS = [FIELD_FS.height, FIELD_FS.colour, LIGHT_FS, SCREEN_FS];

export function obsidian(canvas, options = {}) {
  options = options || {};
  // Inside carve (options[engine.hosted]: its room, field.js): drawn into a picture of its own (`picture`) in carve's
  // context, at the size carve gives (host.size()), only when carve asks (frame); built, freed and rebuilt with carve.
  const host = options[HOSTED] || null;
  let o = { ...DEFAULTS }, theme = THEMES.dark, stops = STOPS_LINEAR, paper = hexLin(theme.background);
  // No depth buffer: nothing is drawn in depth, and one the canvas's size is memory the browser clears every frame.
  const context = host ? null : takeContext(canvas, { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' }), gl = host ? host.gl : context.gl;
  const paint = host ? host.paint : canvasBackground(canvas), eased = easing(), { tint, dim } = eased, slow = host ? host.slow : slowMachine(gl);

  // Everything on the GPU, built at the start (once its programs are made) and again when a lost context comes back: a
  // program for each step, and a picture for each step but the last (inside carve, the last too).
  const build = ([height, colour, light, screen]) => {
    const gpu = { height, colour, light, screen, buffer: quad(gl), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), grow: 1.02 };
    for (const k of PICTURES) Object.assign(gpu[k], { texture: texture(gl, k !== 'height'), fbo: gl.createFramebuffer(), w: 0, h: 0, drawn: null, n: 0 });
    if (host) gpu.out = { texture: texture(gl), fbo: gl.createFramebuffer(), w: 0, h: 0 };
    return gpu;
  };
  const free = (gpu) => {
    for (const k of ['height', 'colour', 'light', 'screen']) gl.deleteProgram(gpu[k].p);
    for (const k of PICTURES) { gl.deleteTexture(gpu[k].texture); gl.deleteFramebuffer(gpu[k].fbo); }
    if (gpu.out) { gl.deleteTexture(gpu.out.texture); gl.deleteFramebuffer(gpu.out.fbo); }
    gl.deleteBuffer(gpu.buffer);
  };
  const resources = host ? host.adopt(SHADERS, build, free, () => touch()) : gpuResources(canvas, context, 'obsidian', build, free, () => touch(), () => SHADERS.map((fs) => [fs]));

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
    touch();
  }

  // The canvas follows its CSS box at 1–2 canvas px per CSS px (half of that on a machine that can't keep up); the
  // stone is DETAIL of it.
  let size = { w: 1, h: 1 };
  function resize() {
    const { dpr, w, h, changed } = host ? host.size() : sizeCanvas(canvas, slow.fine);
    size = { w, h };
    if (changed) touch();
    const gpu = resources.gpu;
    if (!gpu) return;
    // Inside carve its picture is the canvas's size, or only the points carve reads (host.samples).
    const pts = host && host.samples;
    if (gpu.out) {
      const ow = pts ? pts.w : w, oh = pts ? pts.h : h;
      if (gpu.out.w !== ow || gpu.out.h !== oh) { gpu.out.w = ow; gpu.out.h = oh; target(gl, gpu.out.texture, gpu.out.fbo, ow, oh); }
    }
    // The detail is said for a screen of 2 canvas px per CSS px: one with fewer draws as many CSS px' worth.
    // At carve's points, sixteen a cell, half as many px of stone give the same glyphs.
    const detail = Math.min(1, Math.max(0.05, (DETAIL * 2 * slow.fine) / dpr)) * (pts ? 0.5 : 1);
    const c = Math.max(2, Math.ceil(w * detail)), r = Math.max(2, Math.ceil(h * detail));
    fit(gpu, gpu.light, c, r);
    fit(gpu, gpu.height, c, r); // the packed height is read as it is, not blended
    fit(gpu, gpu.colour, Math.ceil(c / 12), Math.ceil(r / 12));
  }
  // A picture to draw into, of this size (what it held is gone).
  function fit(gpu, t, w, h) {
    w = Math.max(2, Math.min(gpu.max, w)); h = Math.max(2, Math.min(gpu.max, h));
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h; t.drawn = null;
    target(gl, t.texture, t.fbo, w, h);
    touch();
  }
  // Whether a picture is to be drawn again: what it is drawn from (`from`) isn't what it holds. It is remembered.
  const again = (t, from) => { if (t.drawn && same(t.drawn, from)) return false; t.drawn = from; t.n++; return true; };

  // Whether the last frame was drawn at dim 0: then the screen is the background whatever the time.
  let blank = false;
  function render(t) {
    const gpu = resources.gpu;
    if (!gpu) return;
    const { w, h } = size;
    // At carve's points (inside it, host.samples) the last step is drawn only there, a px a point (uUvScale puts it there).
    const pts = host && host.samples, uv = pts ? pts.uv : [1, 1];
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // At dim 0 the last step multiplies the stone by 0: it isn't worked out.
    blank = dim.value === 0;
    if (!blank) {
      // The field, on its small pictures; each drawn again only when what it is drawn from has changed (a tint easing
      // changes the colour and the stone, never the height; a dim, only the last step). The height is the ink alone:
      // the colours and the tint don't go into it.
      const field = { t, w, h, stops, tint, density: own('density'), scale: o.scale, ink: theme.ink }, grow = gpu.grow;
      const inputs = {
        height: [t, w / h, field.density, o.scale, theme.ink, grow, gpu.height.w, gpu.height.h],
        colour: [t, w / h, stops, tint.rgb[0], tint.rgb[1], tint.rgb[2], tint.mix, field.density, o.scale, gpu.colour.w, gpu.colour.h],
      };
      for (const k of FIELDS) {
        const f = gpu[k], u = f.u;
        if (!again(f, inputs[k])) continue;
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
        gl.viewport(0, 0, f.w, f.h);
        gl.useProgram(f.p);
        gl.uniform2f(u.uUvScale, 1, 1);
        fieldUniforms(gl, u, field);
        gl.uniform2f(u.uGrow, grow, grow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // The stone, from them.
      const light = gpu.light, u = light.u;
      if (again(light, [gpu.height.n, gpu.colour.n, light.w, light.h, w / h, tint.rgb[0], tint.rgb[1], tint.rgb[2], tint.mix])) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, light.fbo);
        gl.viewport(0, 0, light.w, light.h);
        gl.useProgram(light.p);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, gpu.colour.texture);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, gpu.height.texture);
        gl.uniform1i(u.uHeight, 0);
        gl.uniform1i(u.uColour, 1);
        gl.uniform2f(u.uUvScale, 1, 1);
        gl.uniform2f(u.uHeightSize, gpu.height.w, gpu.height.h);
        gl.uniform2f(u.uGrow, grow, grow);
        gl.uniform2f(u.uAspect, w / h, 1);
        gl.uniform3f(u.uP, RELIEF, POLISH, SPREAD);
        gl.uniform3fv(u.uTint, tint.rgb);
        gl.uniform1f(u.uTintMix, tint.mix);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    const screen = gpu.screen, u = screen.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.out ? gpu.out.fbo : null);
    gl.viewport(0, 0, pts ? pts.w : w, pts ? pts.h : h);
    gl.useProgram(screen.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.light.texture);
    gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uUvScale, uv[0], uv[1]);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uSamples, pts ? 1 : 0);
    gl.uniform1f(u.uBright, Math.pow(Math.min(1, own('brightness')), 2.2));
    gl.uniform1f(u.uCalm, o.calm);
    gl.uniform1f(u.uDim, dim.value);
    gl.uniform1f(u.uGain, GAIN);
    gl.uniform1f(u.uLight, o.theme === 'light' ? 1 : 0);
    gl.uniform3fv(u.uPaper, paper);
    gl.uniform3f(u.uGround, toSrgb(paper[0]), toSrgb(paper[1]), toSrgb(paper[2]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (typeof o.onDrawn === 'function') hook(o.onDrawn, api);
  }

  // Its own clock runs by speed as it goes and steps fps times a second of the page's time; an outside clock is used as
  // it is; paused, it holds the last frame. The steps are taken in the page's time, fps a second whatever the speed (a
  // slow flow moves less each step, not less often); a step is due a little early (0.9 of a period), so on a screen of
  // 120 or 60 Hz they come evenly.
  let stepped = START, steppedAt = -Infinity, frames = null;
  function touch() { if (frames) frames.touch(); }
  apply(options, true);
  resources.make();
  const spec = {
    options: () => o, slow, eased, resize, render, api: null, start: START,
    speed: () => own('speed'),
    moment(flowed, at) {
      const fps = o.fps || OBSIDIAN.fps;
      if (at - steppedAt >= 900 / fps) { steppedAt = at; stepped = flowed; }
      return stepped;
    },
    // A new moment draws nothing at dim 0: the screen is the background whatever the moment.
    still: () => blank && dim.value === 0,
    onGpu: () => !!resources.gpu,
  };
  // Inside carve it has no frames of its own: it draws when carve asks.
  let drawn = 0;
  frames = host ? { touch() {}, wake() {}, draw(t) { resize(); drawn = t; render(t); }, seek(t) { drawn = t; }, get last() { return drawn; }, flowed: START, stop() {} } : frameClock(canvas, spec);

  const api = {
    /** Change any option; the rest keep theirs. */
    set(next) { apply(next || {}); },
    /** Lean the field to a colour (amount 0..1, eased; 1 when left out); null and 0 let go. */
    setTint(color, amount) { eased.tintTo(color, amount); frames.wake(); },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { const v = eased.dimTo(value); if (v !== null) o.dim = v; frames.wake(); },
    /** Draw the frame at t seconds now (for a still, a test, or an outside loop with `paused`). */
    frame(t) { if (!Number.isFinite(t)) return; resources.ready(); frames.draw(t); },
    /** The field's time now, in seconds (to hand to another page or backdrop). */
    get time() { return frames.last || stepped; },
    /** Its own clock goes on from t seconds (as another page or backdrop left the field); time says t at once. */
    at(t) { if (!Number.isFinite(t)) return; stepped = t; steppedAt = performance.now(); frames.seek(t); },
    get options() { return { ...o }; },
    /** Whether it draws with WebGL (false: the canvas shows the background). */
    get webgl() { return !!resources.gpu; },
    /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
    get quality() { return slow.quality; },
    /** Stop drawing and free what it holds on the GPU. The canvas may get a new one after. */
    stop() { frames.stop(); resources.stop(); },
  };
  spec.api = api;
  // Inside carve: the picture it drew into (GL's way up: its first row is the bottom), or null before it is built.
  if (host) Object.defineProperty(api, 'picture', { get: () => (resources.gpu ? resources.gpu.out.texture : null) });
  return api;
}
