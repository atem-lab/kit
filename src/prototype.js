// Prototypes: three other ways to draw ATEM's field (field.js) than as glyphs. They are beside the backdrop
// (backdrop.js), not in its place: tried out, and free to change or go in any version.
//
//   obsidian   the field as the relief of a black, polished stone: only the ridges the light catches show, their
//              ends split into colours.
//   aura       the field many times enlarged and blurred: a few big, soft clouds of colour under a matt grain.
//   aurora     the aura stretched upward: curtains of light hanging from above, fine rays in them.
//
//   import { prototype } from '@atem-lab/kit/prototype.js';
//   const p = prototype(canvas, { look: 'obsidian' });               // the canvas is sized by CSS; it follows it
//   p.set({ look: 'aurora', brightness: 0.5 });                      // change any option later
//   p.setTint('#2de2e6', 0.82);                                      // lean to a colour, eased; setTint(null, 0) lets go
//   p.setDim(0.5);                                                   // how much shows, eased
//   p.stop();                                                        // stop drawing and free what it holds on the GPU
//
// Options (all optional; one set to undefined is its default):
//   look        'obsidian' | 'aura' | 'aurora'                                                         'obsidian'
//   theme       'dark' | 'light'                 dark: light on black; light: ink printed on paper           'dark'
//   background  the page under it                                                     dark '#000000', light '#f3f3f3'
//   colors      the ribbon the field's hue runs along, any CSS colours (a loop)                              STOPS
//   density     how much of the screen the forms cover (0.5 sparse … 2 dense)                                    1
//   scale       how big the forms are                                                                            1
//   speed       how fast it flows (0 holds still); its own clock starts 40 s in      obsidian 1, aura 0.3, aurora 1
//   brightness  how bright it is, as the eye takes it (0 … 1)                     obsidian 0.9, aura 0.55, aurora 0.6
//   grain       a matt grain over it, one speck per CSS px (0: none)                obsidian 0, aura 0.15, aurora 0.12
//   calm        the share of the top that fades out, so words above stay clear (0: none)                      0.14
//   dim         how much shows, 0 none … 1 all                                                                    1
//   detail      the share of the canvas px the field is drawn at (the rest is smoothed); the defaults are for a screen
//               of 2 canvas px per CSS px, one with fewer gets as many more   obsidian 0.5, aura 0.2, aurora 0.34
//   relief · polish · spread   obsidian: how steep the relief is · how small its highlights · how far their colours part
//                                                                                                    1.6 · 28 · 0.5
//   size        aura: how many times the field is enlarged                                                     3.5
//   stretch · rays   aurora: how far it is pulled upward (smaller: longer curtains) · how strong the rays   0.12 · 0.5
//   fps · clock · paused · onFrame · adapt   as the backdrop's                             30 · its own · false · none · true
//
// It holds up as the backdrop does in what a page meets every day: without WebGL the canvas shows the background and
// onFrame still runs (`webgl` says which); a lost GPU context is rebuilt when the browser gives it back; a canvas takes
// a new one after stop(); on a machine that can't keep up it draws at half the canvas px, then at most 12 times a
// second (`quality`). It does not let go of the GPU context of a canvas taken out of the page, as the backdrop does.
import { FIELD_GLSL, MAX_STOPS, STOPS, STOPS_LINEAR, fieldClock, hexLin, program, quad, stopsFrom } from './field.js';
import { THEMES } from './backdrop.js';

/** Each look's own defaults; an option left out, or undefined, takes them. */
export const LOOKS = {
  obsidian: { speed: 1, brightness: 0.9, grain: 0, detail: 0.5, relief: 1.6, polish: 28, spread: 0.5 },
  aura: { speed: 0.3, brightness: 0.55, grain: 0.15, detail: 0.2, size: 3.5 },
  aurora: { speed: 1, brightness: 0.6, grain: 0.12, detail: 0.34, stretch: 0.12, rays: 0.5 },
};
export const PROTOTYPE_DEFAULTS = {
  look: 'obsidian', theme: 'dark', colors: STOPS, density: 1, scale: 1, calm: 0.14, dim: 1,
  fps: 30, clock: null, paused: false, onFrame: null, adapt: true,
};

// Three steps, each on a smaller picture than the next. What costs is the field itself, and the field is smooth: so
// it is worked out once, on a small picture (FIELD_FS: a, and b where a look needs a second reading); the look is made
// from that picture at `detail` of the canvas px (LOOK_FS), which is only reading a texture; the last step (SHOW_FS)
// brings it to every canvas px. uP holds the look's own numbers, uGrow how far the small picture reaches past the
// screen's edges (so a reading beside an edge finds the field there, not the edge repeated).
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
uniform vec4 uP;
uniform vec2 uGrow;
#define FIELD_DENSITY uDensity
#define FIELD_STOPS ${MAX_STOPS}
#define FIELD_STOP_COUNT uStopCount
${FIELD_GLSL}
// The field at a place of the screen (uv 0..1): its colour, and its ink as a share.
vec4 F(vec2 uv) {
  vec2 p = (uv - 0.5) * uAspect / uScale;
  vec4 w = flow(p);
  if (uFade > 0.0) w = mix(w, fieldFlow(p, uTimePrev), uFade); // passing over a restart (fieldClock)
  return vec4(w.rgb, clamp(w.a * uInk, 0.0, 1.0));
}
// Two places of the field laid softly over each other: enlarged or pulled long, one alone leaves the screen empty for
// minutes at a time.
vec4 two(vec2 z) {
  vec4 a = F(z), b = F((z - 0.5) * 0.6 + vec2(0.83, 0.21));
  a.a = smoothstep(0.0, 0.8, a.a); b.a = smoothstep(0.0, 0.8, b.a) * 0.7;
  float t = a.a + b.a;
  return vec4((a.rgb * a.a + b.rgb * b.a) / max(t, 1e-4), min(t, 1.0));
}
// A colour (linear light) and how much of it shows, kept as the eye takes it (x^1/2.2) so eight bits hold the dark end.
void put(vec3 c, float a) { gl_FragColor = vec4(clamp(c, 0.0, 1.0), pow(clamp(a, 0.0, 1.0), 1.0 / 2.2)); }
`;
const FIELD_FS = {
  obsidian: {
    // The ink as a height, in sixteen bits over two channels: a slope read from eight would come out in steps.
    // As many px as the look has: the field has ridges as fine as that, and fewer px break them into beads.
    a: `
void main() {
  float v = F((vUv - 0.5) * uGrow + 0.5).a * 65535.0, hi = floor(v / 256.0);
  gl_FragColor = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, 0.0, 1.0);
}`,
    // The colour, which changes slowly: a twelfth of the look's px each way.
    b: `void main() { gl_FragColor = vec4(clamp(F(vUv).rgb, 0.0, 1.0), 1.0); }`,
  },
  // The field (two places of it) enlarged uP.x times.
  aura: { a: `void main() { vec4 w = two((vUv - 0.5) * uGrow / uP.x + 0.5); put(w.rgb, w.a); }` },
  aurora: {
    // The field read along a line that barely rises: every form becomes a tall curtain. Few rows hold it.
    a: `
void main() {
  vec2 uv = (vUv - 0.5) * uGrow + 0.5;
  vec4 w = two(vec2((uv.x - 0.5) / 1.5 + 0.5, 0.45 + (uv.y - 0.5) * uP.x));
  put(w.rgb, w.a);
}`,
    // The rays: the field along one line, three times as fast across. One row.
    b: `void main() { float r = smoothstep(0.1, 0.8, F(vec2(vUv.x * 3.4 - 0.2, 0.3)).a); gl_FragColor = vec4(r, r, r, 1.0); }`,
  },
};
const LOOK_HEAD = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform vec2 uSizeA;
uniform vec2 uGrow;
uniform vec2 uAspect;
uniform float uSec;
uniform vec4 uP;
void put(vec3 c, float a) { gl_FragColor = vec4(clamp(c, 0.0, 1.0), pow(clamp(a, 0.0, 1.0), 1.0 / 2.2)); }
// The weights of a smooth curve through four neighbours (a cubic B-spline).
vec4 bs(float f) { float g = 1.0 - f; return vec4(g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f) / 6.0; }
`;
const LOOK_FS = {
  // Where the slope of the height turns a light toward the eye, a highlight: one per colour, each from a light a little
  // aside of the last, so a highlight's ends part into colours. Flat ground gives none. The slope is taken between three
  // readings of the height, which is why the height is worked out once a px and not three times.
  obsidian: `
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
  vec2 g = vec2(high(vUv + vec2(e / uAspect.x, 0.0)) - a, high(vUv + vec2(0.0, e)) - a) / e * uP.x * 0.05;
  vec3 n = normalize(vec3(-g, 1.0)), c = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    vec3 H = normalize(normalize(vec3(-0.5 + (float(k) - 1.0) * uP.z * 0.3, 0.6, 0.6)) + vec3(0.0, 0.0, 1.0));
    float s = max(pow(max(dot(n, H), 0.0), uP.y) - pow(H.z, uP.y), 0.0) * 2.5;
    if (k == 0) c.r = s; else if (k == 1) c.g = s; else c.b = s;
  }
  c *= mix(vec3(1.0), texture2D(uB, vUv).rgb * 1.5, 0.55) * smoothstep(0.0, 0.12, a);
  float top = max(c.r, max(c.g, c.b));
  put(c / max(top, 1e-4), top);
}`,
  // Blurred over five places, each read smoothly (the B-spline, from four readings the GPU blends).
  aura: `
vec4 at(vec2 uv) {
  vec2 q = uv * uSizeA - 0.5, i = floor(q), f = q - i;
  vec4 wx = bs(f.x), wy = bs(f.y);
  vec2 g0 = vec2(wx.x + wx.y, wy.x + wy.y), g1 = 1.0 - g0;
  vec2 h0 = (i - 0.5 + vec2(wx.y, wy.y) / g0) / uSizeA, h1 = (i + 1.5 + vec2(wx.w, wy.w) / g1) / uSizeA;
  vec4 v = g0.y * (g0.x * texture2D(uA, h0) + g1.x * texture2D(uA, vec2(h1.x, h0.y)))
         + g1.y * (g0.x * texture2D(uA, vec2(h0.x, h1.y)) + g1.x * texture2D(uA, h1));
  return vec4(v.rgb, pow(v.a, 2.2));
}
void main() {
  vec2 t = (vUv - 0.5) / uGrow + 0.5, x = vec2(0.08 / uAspect.x, 0.0) / uGrow, y = vec2(0.0, 0.08) / uGrow;
  vec4 w = at(t) * 0.4 + (at(t + x) + at(t - x) + at(t + y) + at(t - y)) * 0.15;
  put(w.rgb, w.a);
}`,
  // The curtains sway, the rays with them; they hang between a tenth from the bottom and the top.
  aurora: `
void main() {
  float sway = 0.03 * sin(vUv.y * 5.0 + uSec * 0.3);
  vec4 w = texture2D(uA, vec2((vUv.x + sway * 1.5 - 0.5) / uGrow.x + 0.5, vUv.y));
  float rays = 1.0 - uP.y + uP.y * texture2D(uB, vec2((vUv.x * 3.0 + sway * 4.0 + 0.2) / 3.4, 0.5)).r * 1.6;
  float m = smoothstep(0.08, 0.5, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
  put(w.rgb, pow(w.a, 2.2) * rays * m);
}`,
};
// The small pictures of each look, from the look's own size (w × h) and the widest the GPU takes: how far each reaches
// past the screen, its size, and whether the GPU blends its readings (the packed height is read as it is).
const FIELDS = {
  obsidian: (w, h) => ({ grow: [1.02, 1.02], a: [w, h, false], b: [Math.ceil(w / 12), Math.ceil(h / 12), true] }),
  aura: (w, h) => ({ grow: [1.25, 1.25], a: [Math.ceil(w / 3.2), Math.ceil(h / 3.2), true] }),
  aurora: (w, h, max) => ({ grow: [1.1, 1], a: [Math.ceil(w * 1.1), Math.ceil(h / 6), true], b: [Math.min(max, Math.ceil(w * 3.4)), 2, true] }),
};

// The second pass, at every canvas px: the first one smoothed up, the grain, how bright, then lit on the background
// (dark) or printed on it as ink (light), as the backdrop does.
const SHOW_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform vec2 uResolution;
uniform float uUnit;
uniform float uGrain;
uniform float uBright;
uniform float uCalm;
uniform float uDim;
uniform float uGain;
uniform float uLight;
uniform vec3 uPaper;
float hash12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 display(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(vec3(0.0031308), c));
}
void main() {
  vec4 t = texture2D(uScene, vUv);
  vec3 c = t.rgb;
  float calm = uCalm > 0.0 ? 1.0 - smoothstep(1.0 - uCalm, 1.0, vUv.y) : 1.0;
  // The grain holds still: one speck per CSS px, the same every frame.
  float n = hash12(floor(vUv * uResolution / uUnit)) - 0.5;
  float a = clamp(pow(t.a, 2.2) * uBright * calm * (1.0 + n * uGrain * 2.0), 0.0, 1.0);
  vec3 col;
  if (uLight > 0.5) {
    float peak = max(c.r, max(c.g, c.b));
    float chroma = peak > 1e-3 ? (peak - min(c.r, min(c.g, c.b))) / peak : 0.0;
    vec3 ink = mix(vec3(0.015), c / max(peak, 1e-3) * 0.95, chroma);
    float cover = min(pow(clamp(a * uGain, 0.0, 1.0), 0.6) * uDim, 1.0);
    col = pow(mix(display(uPaper), display(ink), display(vec3(cover)).r), vec3(2.2));
  } else {
    col = min(min(c * uGain, vec3(1.0)) * a * pow(uDim, 2.2) + uPaper, vec3(1.0));
  }
  gl_FragColor = vec4(toSrgb(col), 1.0);
}`;

const GAIN = 1.4;
// Its own clock starts here, in seconds: the field's first moments are nearly empty, and a slow look would stay so long.
const START = 40;
// The background a prototype set on a canvas (so one after stop() keeps it up to date; a page's own is left alone).
const painted = new WeakMap();

export function prototype(canvas, options = {}) {
  options = options || {};
  let o = { ...PROTOTYPE_DEFAULTS }, look = LOOKS.obsidian, theme = THEMES.dark, stops = STOPS_LINEAR, paper = hexLin(theme.background);
  let dirty = true, stopped = false, gpu = null;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const bgNow = canvas.style.background, ownBackground = !bgNow || bgNow === painted.get(canvas);

  // Everything on the GPU, built at the start and again when a lost context comes back. A look's program is made the
  // first time the look is drawn.
  function build() {
    gpu = null;
    if (!gl || gl.isContextLost()) return;
    try {
      gpu = { looks: {}, show: program(gl, SHOW_FS), buffer: quad(gl), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), grow: [1, 1] };
      for (const k of ['a', 'b', 'look']) gpu[k] = { texture: gl.createTexture(), fbo: gl.createFramebuffer(), w: 0, h: 0, smooth: null };
      lookProgram();
    } catch (e) {
      free();
      console.warn('@atem-lab/kit: the prototype could not draw, the background shows instead.', e);
      return;
    }
    dirty = true;
  }
  // A look's programs: its small pictures (a, and b where it has one) and the look made from them.
  function lookProgram() {
    if (gpu.looks[o.look]) return gpu.looks[o.look];
    const made = {};
    try {
      for (const k in FIELD_FS[o.look]) made[k] = program(gl, HEAD + FIELD_FS[o.look][k]);
      made.look = program(gl, LOOK_HEAD + LOOK_FS[o.look]);
    } catch (e) { for (const k in made) gl.deleteProgram(made[k].p); throw e; }
    return (gpu.looks[o.look] = made);
  }
  function free() {
    if (!gpu || gl.isContextLost()) { gpu = null; return; }
    for (const l in gpu.looks) for (const k in gpu.looks[l]) gl.deleteProgram(gpu.looks[l][k].p);
    if (gpu.show) gl.deleteProgram(gpu.show.p);
    gl.deleteBuffer(gpu.buffer);
    for (const k of ['a', 'b', 'look']) if (gpu[k]) { gl.deleteTexture(gpu[k].texture); gl.deleteFramebuffer(gpu[k].fbo); }
    gpu = null;
  }
  const lost = (e) => { e.preventDefault(); gpu = null; };
  const restored = () => { if (!stopped) build(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  const num = (v, min, fallback) => (Number.isFinite(v) ? Math.max(min, v) : fallback);
  // An option of the look's own: the one given, or the look's.
  const own = (k) => (Number.isFinite(o[k]) ? Math.max(0, o[k]) : look[k]);
  function apply(next, first = false) {
    next = { ...next };
    for (const k in next) if (next[k] === undefined && k in PROTOTYPE_DEFAULTS) next[k] = PROTOTYPE_DEFAULTS[k];
    const before = o;
    o = { ...o, ...next };
    const clamped = { fps: 1, scale: 0.01, density: 0, dim: 0, calm: 0 };
    for (const k in clamped) o[k] = num(o[k], clamped[k], PROTOTYPE_DEFAULTS[k]);
    if (!(o.look in LOOKS)) o.look = PROTOTYPE_DEFAULTS.look;
    look = LOOKS[o.look];
    theme = THEMES[o.theme] || THEMES.dark;
    if (first || 'background' in next || 'theme' in next) {
      const bg = o.background && hexLin(o.background) ? o.background : theme.background;
      paper = hexLin(bg);
      if (ownBackground) { canvas.style.background = bg; painted.set(canvas, canvas.style.background); }
    }
    if (first || 'colors' in next) stops = stopsFrom(Array.isArray(o.colors) && o.colors.length ? o.colors : STOPS);
    if ('dim' in next) dim.target = dim.value = o.dim;
    // A look's program is made when the look is first chosen; one that can't be made leaves the look it had.
    if (gpu && o.look !== before.look) {
      try { lookProgram(); } catch (e) { console.warn(`@atem-lab/kit: the look ${o.look} could not be made.`, e); o.look = before.look; look = LOOKS[o.look]; }
    }
    dirty = true;
  }

  // The canvas follows its CSS box at 1–2 canvas px per CSS px (half of that on a machine that can't keep up); the
  // look's target is `detail` of it.
  let level = 0;
  const fine = () => (level ? 0.5 : 1);
  const unit = () => Math.min(Math.max(window.devicePixelRatio || 1, 1), 2) * fine();
  function resize() {
    const dpr = unit();
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
    if (!gpu) return;
    // A look's own detail is said for a screen of 2 canvas px per CSS px: one with fewer draws as many CSS px' worth.
    const detail = Math.min(1, Math.max(0.05, Number.isFinite(o.detail) ? o.detail : (look.detail * 2 * fine()) / dpr));
    const c = Math.max(2, Math.ceil(w * detail)), r = Math.max(2, Math.ceil(h * detail));
    const fields = FIELDS[o.look](c, r, gpu.max);
    gpu.grow = fields.grow;
    fit(gpu.look, c, r, true);
    fit(gpu.a, ...fields.a);
    if (fields.b) fit(gpu.b, ...fields.b);
  }
  // A picture to draw into, of this size, its readings blended or not.
  function fit(t, w, h, smooth) {
    w = Math.max(2, Math.min(gpu.max, w)); h = Math.max(2, Math.min(gpu.max, h));
    if (t.w === w && t.h === h && t.smooth === smooth) return;
    t.w = w; t.h = h; t.smooth = smooth;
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

  const tint = { rgb: [1, 1, 1], to: [1, 1, 1], mix: 0, target: 0 };
  const dim = { value: 1, target: 1 };
  function render(t) {
    if (!gpu) return;
    const w = canvas.width, h = canvas.height, light = o.theme === 'light';
    const made = lookProgram(), show = gpu.show, clock = fieldClock(t);
    const numbers = o.look === 'obsidian' ? [own('relief'), Math.max(1, own('polish')), own('spread'), 0]
      : o.look === 'aura' ? [Math.max(0.1, own('size')), 0, 0, 0]
      : [Math.max(0.01, own('stretch')), Math.min(1, own('rays')), 0, 0];
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // The field, on its small pictures.
    for (const k of ['a', 'b']) {
      if (!made[k]) continue;
      const { p, u } = made[k];
      gl.bindFramebuffer(gl.FRAMEBUFFER, gpu[k].fbo);
      gl.viewport(0, 0, gpu[k].w, gpu[k].h);
      gl.useProgram(p);
      gl.uniform2f(u.uUvScale, 1, 1);
      gl.uniform1f(u.uTime, clock.time);
      gl.uniform1f(u.uTimePrev, clock.prev);
      gl.uniform1f(u.uFade, clock.fade);
      gl.uniform2f(u.uAspect, w / h, 1);
      gl.uniform3fv(u.uStops, stops);
      gl.uniform1f(u.uStopCount, stops.length / 3);
      gl.uniform3fv(u.uTint, tint.rgb);
      gl.uniform1f(u.uTintMix, tint.mix);
      gl.uniform1f(u.uDensity, o.density);
      gl.uniform1f(u.uScale, o.scale);
      gl.uniform1f(u.uInk, theme.ink);
      gl.uniform4f(u.uP, ...numbers);
      gl.uniform2f(u.uGrow, ...gpu.grow);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // The look, from them.
    {
      const { p, u } = made.look;
      gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.look.fbo);
      gl.viewport(0, 0, gpu.look.w, gpu.look.h);
      gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, gpu.b.texture);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, gpu.a.texture);
      gl.uniform1i(u.uA, 0);
      gl.uniform1i(u.uB, 1);
      gl.uniform2f(u.uUvScale, 1, 1);
      gl.uniform2f(u.uSizeA, gpu.a.w, gpu.a.h);
      gl.uniform2f(u.uGrow, ...gpu.grow);
      gl.uniform2f(u.uAspect, w / h, 1);
      gl.uniform1f(u.uSec, clock.time);
      gl.uniform4f(u.uP, ...numbers);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(show.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.look.texture);
    gl.uniform1i(show.u.uScene, 0);
    gl.uniform2f(show.u.uUvScale, 1, 1);
    gl.uniform2f(show.u.uResolution, w, h);
    gl.uniform1f(show.u.uUnit, unit());
    gl.uniform1f(show.u.uGrain, own('grain'));
    gl.uniform1f(show.u.uBright, Math.pow(Math.min(1, own('brightness')), 2.2));
    gl.uniform1f(show.u.uCalm, o.calm);
    gl.uniform1f(show.u.uDim, dim.value);
    gl.uniform1f(show.u.uGain, GAIN);
    gl.uniform1f(show.u.uLight, light ? 1 : 0);
    gl.uniform3fv(show.u.uPaper, paper);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  apply(options, true);
  build();

  // The tint and the dim move toward their targets by time (a ~160 ms constant), as the backdrop's do.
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
  // Its own clock runs by speed as it goes and steps at fps; an outside clock is used as it is; paused, it holds the
  // last frame. Keeping up is the backdrop's way: frames slower than SLOW_MS on average over WINDOW_MS make it one level
  // coarser (1: half the canvas px; 2: also at most SPARSE_FPS draws a second); one try back after CALM_MS of smooth ones.
  const SLOW_MS = 50, SMOOTH_MS = 20, WINDOW_MS = 2000, CALM_MS = 10000, SPARSE_FPS = 12;
  let flowed = START, last = 0, raf = 0, drew = false, drawnAt = 0, sum = 0, count = 0, calm = 0, tried = false;
  function keepUp(dt) {
    const counts = drew && dt < 1000 && !document.hidden && o.adapt && !o.paused;
    drew = false;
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
    if (typeof o.onFrame === 'function') try { o.onFrame(api, dt); } catch (e) { setTimeout(() => { throw e; }); }
    if (stopped) return;
    ease(at);
    const speed = Number.isFinite(o.speed) ? Math.max(0, o.speed) : look.speed;
    if (!o.paused) flowed += (dt / 1000) * speed;
    const outside = typeof o.clock === 'function' ? o.clock() : NaN;
    const t = o.paused ? last : Number.isFinite(outside) ? outside : Math.floor(flowed * o.fps) / o.fps;
    if ((t !== last || dirty) && (level < 2 || at - drawnAt >= 1000 / SPARSE_FPS)) { last = t; dirty = false; drew = !!gpu; drawnAt = at; render(t); }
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
    get options() { return { ...o }; },
    /** Whether it draws with WebGL (false: the canvas shows the background). */
    get webgl() { return !!gpu; },
    /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
    get quality() { return level === 2 ? 0.25 : fine(); },
    /** Stop drawing and free what it holds on the GPU. The canvas may get a new one after. */
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      free();
    },
  };
  return api;
}
