// Carve: the field set in glyphs, made from the other two backdrops at once: obsidian gives the light, the ASCII one the
// forms. Both draw on one clock, in carve's own GPU context, into pictures carve reads each step. North Star's
// backdrop, and the way into it from the home page's obsidian: a sweep from a point, the stone giving way to the glyphs
// cell by cell (or back).
//
//   import { carve } from '@atem-lab/kit/carve.js';
//   const c = carve(canvas);                         // the canvas is sized by CSS; it follows it
//   c.setDim(0.25);                                  // how much shows, eased
//   await c.sweep({ x, y, to: 'stone' });            // from a point (CSS px in the canvas), to the stone or the glyphs
//   c.front(x, y, 0.5);                              // how far the front is from (x, y) halfway through, in CSS px
//   c.time;                                          // the field's time now, to hand to the next page (see pass.js)
//   c.stop();                                        // stop drawing and free what it holds on the GPU
//
// Options (all optional; one set to undefined is its default):
//   theme       'dark' | 'light'                                                                             'dark'
//   cell        a glyph's cell in CSS px                                                                         9
//   live        0 … 1: how far from the home page's calm (0: obsidian's pace, few muted forms) to North Star's
//               own life (1: twice the pace, the forms denser, the field's own colours)                          1
//   face        what shows: 'glyphs' or 'stone' (the obsidian as it is on the home page)                   'glyphs'
//   start       the field's time to start at, in seconds (a page arriving from another hands it on)               40
//   dim         how much shows, 0 none … 1 all                                                                    1
//   paused      true: hold still; frame(t) draws a moment; settled, it asks for no frames                     false
//   clock       () => seconds: the field's time from outside, used as it is (its own steps); null: its own    null
//   onFrame     (carve, dt) => …, every animation frame before drawing (without WebGL, or out of view, too)   null
//   background  the page under it, any CSS colour; undefined: the theme's                                     theme's
//   field       false: no field, only empty cells (a mask still covers with them)                             true
//   transparent true: the page shows through where a mask leaves a cell open; set at creation                false
//   adapt       false: always at full detail, however slow the frames come                                    true
//   font        the glyphs' face, a font-family the page has loaded                              'JetBrains Mono'
//
// setMask(mode, progress): hide or show it cell by cell, as the ASCII backdrop does ('off' | 'covering' | 'revealing'
// | 'covered', progress 0..1): North Star's loading curtain, a copy of the backdrop over the page.
//
// set({ start, fresh: true }): the glyphs start from that moment's own, not eased on from the last ones shown (a carve
// made paused and started later; without fresh, as North Star's page does, they ease on).
//
// Each cell's value is the whole cell's light (not one bright reading), eased over time (a glyph grows . : - = and
// fades the same way, it never pops), then smoothed with its neighbours (a lone bright cell melts into the ones round
// it); the glyph rises on a ramp that stops at #, as bright as it is heavy, in the field's colour.
//
// Out of view it asks for no frames, unless it has an onFrame or a sweep to finish; back in view it is where it would have
// been, its glyphs that moment's own.
//
// What it costs: three pictures a step (obsidian and the ASCII backdrop, each into a picture of its own in carve's
// context, and the glyphs from them), 30 steps a second; one GPU context, nothing copied between contexts; the first two
// only at the points the cells read where the stone doesn't show (host.samples); in a sweep
// only the last of them is drawn again between steps (a 120 Hz screen draws the field 30 times a second still, and the
// wave 120). It holds up as the other backdrops do, built of the same parts (field.js's `engine`): without WebGL the
// canvas shows the background; a lost GPU context is rebuilt when it comes back; a canvas stopped out of the page lets go
// of its context, and any backdrop takes it back.
import { obsidian } from './obsidian.js';
import { ascii } from './ascii.js';
import { PRINT_GLSL, RAMP, THEMES, engine, quad, target, texture } from './field.js';

const { takeContext, canvasBackground, easing, slowMachine, sizeCanvas, cssBox, num, same, defaulted, hook, frameLoop, timeline, gpuResources, hosted } = engine;

// The host its two parts draw in (obsidian and the ASCII backdrop, made with the option [engine.hosted]: host): no canvas
// of their own, no frames, no lifecycle. Their programs are made with carve's (host.shaders(), after carve's own, in its
// keep), built (host.build(made)), freed (host.free()) and built again with carve's when a lost context comes back;
// host.adopt() is what a part keeps instead of gpuResources(). host.size() is the canvas's size, host.paint() its
// background, host.slow how far it gives way (measured on carve's own frames);
// host.samples, when set, the points carve reads ({ w, h, uv }: 4 × 4 a cell, uv the share of the screen they cover):
// then a part draws its last picture only there, a px a point. samplesShader(head, glyph): the ASCII backdrop's shader for
// them, from its head and its glyph (its colour as `col`, from `px`): a point as the whole picture would read there.
function makeHost(gl, slow, paint) {
  const parts = [];
  return {
    gl, slow, paint,
    samples: null,
    samplesShader: (head, glyph) => `${head}vec3 at(vec2 px) {
${glyph}  return toSrgb(col);
}
void main() {
  vec2 q = vUv * uResolution - 0.5, b = floor(q), f = q - b, lo = vec2(0.5), hi = uResolution - 0.5;
  gl_FragColor = vec4(mix(mix(at(clamp(b + 0.5, lo, hi)), at(clamp(b + vec2(1.5, 0.5), lo, hi)), f.x),
                          mix(at(clamp(b + vec2(0.5, 1.5), lo, hi)), at(clamp(b + 1.5, lo, hi)), f.x), f.y), 1.0);
}`,
    adopt(sources, build, free, built = () => {}) {
      const part = { sources, gpu: null, build, free, built };
      parts.push(part);
      return { get gpu() { return part.gpu; }, get pending() { return false; }, make() {}, ready: () => !!part.gpu, stop() {} };
    },
    shaders: () => parts.flatMap((p) => p.sources.map((fs) => [fs])),
    build(made) {
      let i = 0;
      for (const p of parts) { p.gpu = p.build(made.slice(i, (i += p.sources.length))); p.built(p.gpu); }
    },
    free() { for (const p of parts) { if (p.gpu) p.free(p.gpu); p.gpu = null; } },
    /** The context was lost: what the parts held is gone with it. */
    drop() { for (const p of parts) p.gpu = null; },
  };
}

const DEFAULTS = {
  theme: 'dark', cell: 9, live: 1, face: 'glyphs', start: 40, dim: 1, paused: false,
  clock: null, onFrame: null, background: undefined, field: true, transparent: false, adapt: true, font: 'JetBrains Mono',
};
const MASK_MODES = { off: 0, covering: 1, revealing: 2, covered: 3 };
// What a set() of each option redraws: the field and the glyphs (a new picture), or nothing (it is read each frame).
const READ_EACH_FRAME = ['clock', 'onFrame', 'adapt', 'paused', 'transparent'];
// The two ends of `live`: the home page's calm and North Star's own life. speed: the field's clock; density: the ASCII
// forms'; body, shine: how much the forms and the light weigh; low: where a glyph starts; gain: its brightness; vivid:
// how much of the colour's grey is taken out (toward the field's own hue).
const CALM = { speed: 0.57, density: 1, body: 2.6, shine: 1.5, low: 0.06, gain: 1, vivid: 0 };
const LIVE = { speed: 1.3, density: 1.55, body: 6, shine: 1.5, low: 0.018, gain: 1.45, vivid: 1 };
/** A sweep's defaults: 1.4 s. Its edge is a clean circle (the wave): nothing drawn at the front. */
export const SWEEP = { duration: 1.4 };
const FPS = 30;
// A sweep goes on by the frames it is drawn in, at most this much of its time each (ms): a slow frame slows it a moment
// rather than makes it jump (the page's reveal keeps step, see pass.js).
const SWEEP_STEP = 50;
// The sweep's pace: fast out, settling (k: the share of its time gone, 0..1).
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 2.2);

const HEAD = `
precision highp float;
uniform vec2 uRes, uGrid;
uniform float uCell, uLight;
uniform vec3 uPaper;
${PRINT_GLSL}
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
// How much of the field is here, over the background: on a dark one its strongest channel (blue and magenta are as
// present as white, though the eye takes them darker); on paper the ink's darkness.
float amount(vec3 c) { float p = lum(uPaper); return uLight > 0.5 ? clamp((p - lum(c)) / max(p, 1e-3), 0.0, 1.0) : max(c.r - uPaper.r, max(c.g - uPaper.g, max(c.b - uPaper.b, 0.0))); }
`;
// One texel a cell: its colour (rgb) and value (a), eased from the last step's.
const CELL_FS = `${HEAD}
uniform sampler2D uStone, uForms, uPrev;
uniform float uKeep, uBody, uShine, uVivid, uSamples;
void main() {
  vec2 base = floor(gl_FragCoord.xy) * uCell;
  float sl = 0.0, ml = 0.0, sa = 0.0; vec3 cl = vec3(0.0), ca = vec3(0.0);
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
    // Sixteen points of the cell: on pictures of the whole canvas, or (uSamples) pictures of only these points, a texel each.
    vec2 ij = vec2(float(i), float(j)) + 0.5;
    vec2 uv = uSamples > 0.5 ? (floor(gl_FragCoord.xy) * 4.0 + ij) / (uGrid * 4.0) : (base + ij * 0.25 * uCell) / uRes;
    vec3 o = lin(texture2D(uStone, uv).rgb), s = lin(texture2D(uForms, uv).rgb);
    float a = amount(o), b = amount(s);
    if (uLight < 0.5) { o = max(o - uPaper, 0.0); s = max(s - uPaper, 0.0); }
    sl += a; ml = max(ml, a); cl += o * a;
    sa += b; ca += s * b;
  }
  float light = sl / 16.0 * 0.65 + ml * 0.35, body = sa / 16.0;
  float L = clamp(body * uBody + light * uShine, 0.0, 1.0);
  vec3 c = cl * mix(0.9, 0.3, uVivid) + ca * mix(1.6, 2.4, uVivid);
  c = max(c - min(c.r, min(c.g, c.b)) * 0.75 * uVivid, 0.0);
  vec3 hue = c / max(max(c.r, max(c.g, c.b)), 1e-4);
  gl_FragColor = mix(vec4(sqrt(hue), L), texture2D(uPrev, gl_FragCoord.xy / uGrid), uKeep);
}`;
// Every canvas px: the cell's glyph; in a sweep, the stone ahead of its front.
const SHOW_FS = `${HEAD}
uniform sampler2D uCells, uStone, uGlyphs;
uniform float uMode, uProg, uInv, uLow, uGain, uDim, uField, uMaskMode, uOpaque, uProgress;
uniform vec2 uOrigin;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y); }
vec4 cellAt(vec2 c) { return texture2D(uCells, (c + 0.5) / uGrid); }
// The glyph of this px's cell (in a sweep, the stone ahead of its front), in sRGB.
vec3 glyphAt(vec2 p, vec2 cell, vec2 f) {
  vec4 c0 = cellAt(cell);
  // Smoothed with the eight round it (1 2 1 / 2 4 2 / 1 2 1): a lone bright cell becomes a quarter of itself.
  float s = c0.a * 4.0;
  s += (cellAt(cell + vec2(1.0, 0.0)).a + cellAt(cell - vec2(1.0, 0.0)).a + cellAt(cell + vec2(0.0, 1.0)).a + cellAt(cell - vec2(0.0, 1.0)).a) * 2.0;
  s += cellAt(cell + vec2(1.0, 1.0)).a + cellAt(cell - vec2(1.0, 1.0)).a + cellAt(cell + vec2(1.0, -1.0)).a + cellAt(cell + vec2(-1.0, 1.0)).a;
  float v = smoothstep(uLow, 0.75, s / 16.0);
  vec3 hue = c0.rgb * c0.rgb;
  float k = 1.0;
  if (uMode > 0.5) {
    // How far the front has to go to this cell: 0 … 1 from the point to the farthest corner, its line wavering a little.
    vec2 cc = (cell + 0.5) * uCell / uRes, asp = vec2(uRes.x / uRes.y, 1.0), d = (cc - uOrigin) * asp;
    float far = max(max(length(uOrigin * asp), length((vec2(1.0, 0.0) - uOrigin) * asp)), max(length((vec2(0.0, 1.0) - uOrigin) * asp), length((vec2(1.0) - uOrigin) * asp)));
    float th = length(d) / far;
    th += (vn(vec2(atan(d.y, d.x) * 2.2, 3.0)) - 0.5) * 0.05 * smoothstep(0.0, 0.2, th);
    th += (vn(cc * asp * 9.0) - 0.5) * 0.035;
    // k > 0: the glyphs' side (behind the front; ahead of it, going back to the stone).
    k = uProg * 1.32 - (th + 0.04);
    if (uInv > 0.5) k = -k;
  }
  float idx = v < 0.015 ? 0.0 : 1.0 + floor(pow(v, 0.85) * 7.99);
  float g = idx < 0.5 ? 0.0 : texture2D(uGlyphs, vec2((idx + f.x) / 11.0, 1.0 - f.y)).a;
  vec3 paper = uPaper;
  vec3 carved = uLight > 0.5 ? printed(hue, g * (0.28 + 0.67 * v), paper, 1.0) : paper + hue * g * (0.3 + 0.7 * v) * uGain;
  vec3 col = toSrgb(carved);
  // In a sweep, ahead of its front, the stone as obsidian draws it (the home page's to the pixel), darkening toward the
  // front so the glyphs come out of the dark rather than cut the stone.
  if (uMode > 0.5 && k <= 0.0) col = texture2D(uStone, p / uRes).rgb * (1.0 - 0.9 * exp(k / 0.05));
  return col;
}
void main() {
  vec2 p = gl_FragCoord.xy, cell = floor(p / uCell), f = fract(p / uCell);
  vec3 paper = toSrgb(uPaper), col = paper;
  // At the stone's face only the stone shows: the glyphs aren't worked out; with no field, only the paper.
  if (uMode > 1.5) col = texture2D(uStone, p / uRes).rgb;
  else if (uField > 0.5) col = glyphAt(p, cell, f);
  col = mix(paper, col, uDim);
  float alpha = 1.0;
  if (uMaskMode > 0.5) {
    // Each cell flips at its own random moment, so it builds in no particular order.
    float d = hash(cell + 0.37);
    float covered = uMaskMode < 1.5 ? step(d, uProgress) : uMaskMode < 2.5 ? step(uProgress, d) : 1.0;
    if (uOpaque > 0.5) col = mix(paper, col, covered); // an open cell shows the background
    else { alpha = covered; col *= covered; }          // or the page through (premultiplied)
  }
  gl_FragColor = vec4(col, alpha);
}`;
const VS = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';

/** Where `live` puts each setting, between the home page's calm and North Star's life. */
const settings = (live) => { const e = live * live * (3 - 2 * live), r = {}; for (const k in CALM) r[k] = CALM[k] + (LIVE[k] - CALM[k]) * e; return r; };
/** How many of the field's seconds pass in a second at `live` (1 by default): its own clock's pace. An outside clock
 * (`clock`) is used as it is, so a page that gives one and wants carve's own pace multiplies its seconds by this. */
export const pace = (live = 1) => settings(live).speed;

export function carve(canvas, options = {}) {
  const o = { ...DEFAULTS };
  const apply = (next) => {
    Object.assign(o, defaulted(next, DEFAULTS));
    if (o.theme !== 'light') o.theme = 'dark';
    o.cell = num(o.cell, 3, DEFAULTS.cell);
    o.live = Math.min(1, num(o.live, 0, DEFAULTS.live));
    if (o.face !== 'stone') o.face = 'glyphs';
    o.dim = num(o.dim, 0, DEFAULTS.dim);
    o.field = o.field !== false;
    o.adapt = o.adapt !== false;
    if (typeof o.font !== 'string' || !o.font) o.font = DEFAULTS.font;
  };
  apply(options);
  // A canvas keeps the context it was first given: one made without alpha can't show the page through.
  const context = takeContext(canvas, { antialias: false, alpha: !!o.transparent, depth: false, stencil: false, premultipliedAlpha: true });
  const gl = context.gl, transparent = !!o.transparent && context.alpha;
  if (o.transparent && !context.alpha) console.warn('@atem-lab/kit: this canvas had a backdrop without `transparent` before; it stays opaque.');
  const paint = canvasBackground(canvas, transparent), eased = easing(), slow = slowMachine(gl);
  eased.dimAt(o.dim);
  let paper = paint(o.background, THEMES[o.theme]);
  const mask = { mode: 0, progress: 0 };

  // Obsidian and the ASCII backdrop, drawn in carve's context into pictures of their own (carve's host), at the
  // canvas's size, only when carve asks (frame). Their programs are made with carve's, and built, freed and rebuilt with
  // what carve holds.
  const host = makeHost(gl, slow, () => paper);
  let size = { w: 1, h: 1, dpr: 1, changed: false }, stopped = false;
  host.size = () => size;
  const stone = obsidian(null, { theme: o.theme, background: o.background, paused: true, adapt: false, [hosted]: host });
  const forms = ascii(null, { theme: o.theme, background: o.background, paused: true, adapt: false, [hosted]: host });

  // Everything on the GPU, built at the start (once the programs are made, side by side where the context can) and
  // again when a lost context comes back.
  const resources = gpuResources(canvas, context, 'carve', ([cells, show, ...theirs]) => {
    const gpu = { cells, show, buffer: quad(gl), glyphs: texture(gl), grid: [0, 1].map(() => ({ t: texture(gl, false), f: gl.createFramebuffer() })), gw: 0, gh: 0, cur: 0, fresh: true };
    host.build(theirs);
    return gpu;
  }, (gpu) => {
    for (const p of [gpu.cells, gpu.show]) gl.deleteProgram(p.p);
    gl.deleteBuffer(gpu.buffer);
    gl.deleteTexture(gpu.glyphs);
    for (const g of gpu.grid) { gl.deleteTexture(g.t); gl.deleteFramebuffer(g.f); }
    host.free();
  }, () => { glyphs(); dirty = whole = true; if (frames) frames.wake(); }, () => [[CELL_FS, VS], [SHOW_FS, VS], ...host.shaders()]);
  canvas.addEventListener('webglcontextlost', host.drop);
  // The glyphs, white on clear, one 64 px square each: its face (JetBrains Mono) at weight 600 (the light theme's own, bolder).
  function glyphs() {
    const gpu = resources.gpu;
    if (!gpu) return;
    const size = 64, c = document.createElement('canvas'); c.width = size * RAMP.length; c.height = size;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.font = `${weight()} ${size * 0.78}px "${o.font}", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...RAMP].forEach((g, i) => x.fillText(g, i * size + size / 2, size / 2 + 2));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, gpu.glyphs); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  const weight = () => (o.theme === 'light' ? THEMES.light.weight : 600);
  // The face is drawn once it has loaded (till then in the fallback).
  function loadFont() {
    if (!document.fonts) return;
    const font = o.font;
    document.fonts.load(`${weight()} 40px "${font}"`).then(() => { if (!stopped && o.font === font) { glyphs(); dirty = true; wake(); } }, () => {});
  }
  loadFont();

  // The sweep under way (its origin, 0..1 of the canvas with y up; where to; its time; live from and to), and how
  // far it has gone (eased).
  let sweep = null, progress = 0;
  // render(t, whole): the field at t, all three pictures when it is a new moment (or whole, or the canvas changed size),
  // else only the glyphs again from the last (a sweep's wave between the field's steps).
  function render(t, whole) {
    size = sizeCanvas(canvas, slow.fine);
    const gpu = resources.gpu;
    if (!gpu) return;
    // (the canvas px per CSS px as the canvas's CSS box, measured on a resize, gives it)
    // A cell is a whole number of canvas px, so every glyph falls on the px alike (at 1.8 px a CSS px, 16 rather than 16.2).
    const s = settings(o.live), w = canvas.width, h = canvas.height, dpr = w / Math.max(1, cssBox(canvas).w), cpx = Math.max(1, Math.round(o.cell * dpr));
    const gw = Math.ceil(w / cpx), gh = Math.ceil(h / cpx);
    const common = (u) => { gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uGrid, gw, gh); gl.uniform1f(u.uCell, cpx); gl.uniform1f(u.uLight, o.theme === 'light' ? 1 : 0); gl.uniform3fv(u.uPaper, paper); };
    // Where the stone doesn't show (the glyphs' face, no sweep) its two parts draw only the points the cells read; where it
    // does, over the whole canvas (the stone is read at every px).
    const samples = !sweep && o.face === 'glyphs';
    // With no field (and no stone to show) there is nothing to work out: only the paper and the mask.
    if (o.field || o.face === 'stone' || sweep) if (whole || t !== gpu.at || w !== gpu.w || h !== gpu.h || gw !== gpu.gw || gh !== gpu.gh || samples !== gpu.samples) {
      gpu.at = t; gpu.w = w; gpu.h = h; gpu.samples = samples;
      host.samples = samples ? { w: gw * 4, h: gh * 4, uv: [(gw * cpx) / w, (gh * cpx) / h] } : null;
      field(gpu, t, s, gw, gh, common);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    show(gpu, s, w, h, common);
  }
  // The field at t: obsidian and the ASCII backdrop drawn into their pictures, and the cells from them (read as they are:
  // a picture drawn in this context is GL's way up, as the canvases were once flipped on their way here), eased from the
  // last step's (unless fresh: then they start from it).
  function field(gpu, t, s, gw, gh, common) {
    forms.set({ density: s.density });
    stone.frame(t); forms.frame(t);
    if (gw !== gpu.gw || gh !== gpu.gh) {
      gpu.gw = gw; gpu.gh = gh; gpu.fresh = true;
      for (const g of gpu.grid) target(gl, g.t, g.f, gw, gh);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const next = 1 - gpu.cur, c = gpu.cells, u = c.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.grid[next].f); gl.viewport(0, 0, gw, gh); gl.useProgram(c.p); common(u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, stone.picture); gl.uniform1i(u.uStone, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, forms.picture); gl.uniform1i(u.uForms, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gpu.grid[gpu.cur].t); gl.uniform1i(u.uPrev, 2);
    gl.uniform1f(u.uKeep, gpu.fresh ? 0 : 0.8); gl.uniform1f(u.uBody, s.body); gl.uniform1f(u.uShine, s.shine); gl.uniform1f(u.uVivid, s.vivid);
    gl.uniform1f(u.uSamples, host.samples ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gpu.fresh = false; gpu.cur = next;
  }
  // The glyphs (and in a sweep, the stone ahead of its front).
  function show(gpu, s, w, h, common) {
    const v = gpu.show, x = v.u, origin = sweep ? sweep.origin : [0.5, 0.5];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(v.p); common(x);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpu.grid[gpu.cur].t); gl.uniform1i(x.uCells, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stone.picture); gl.uniform1i(x.uStone, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gpu.glyphs); gl.uniform1i(x.uGlyphs, 2);
    gl.uniform1f(x.uMode, sweep ? 1 : o.face === 'stone' ? 2 : 0);
    gl.uniform1f(x.uProg, progress); gl.uniform1f(x.uInv, sweep && sweep.to === 'stone' ? 1 : 0);
    gl.uniform2f(x.uOrigin, origin[0], origin[1]);
    gl.uniform1f(x.uLow, s.low); gl.uniform1f(x.uGain, s.gain); gl.uniform1f(x.uDim, eased.dim.value);
    gl.uniform1f(x.uField, o.field ? 1 : 0); gl.uniform1f(x.uMaskMode, mask.mode); gl.uniform1f(x.uProgress, mask.progress);
    gl.uniform1f(x.uOpaque, transparent ? 0 : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Its own clock runs at the pace `live` gives; it steps 30 times a second of the page's time; an outside clock is used
  // as it is. Paused, with no sweep, no onFrame and nothing changed or easing, nothing can come of a frame: no frames are
  // asked for till a change or a new size; nor out of view, with no sweep and no onFrame. On a machine that can't keep up (field.js's slowMachine) it draws at half the
  // canvas px (the same cells on screen), then less often.
  // At dim 0, once drawn so, a new moment changes nothing: it rests too, as it does without WebGL.
  let stepped = num(o.start, 0, DEFAULTS.start), steppedAt = -Infinity, dirty = true, whole = true, blank = false;
  const line = timeline(stepped, stepped, () => o, () => settings(o.live).speed, eased, slow);
  const frames = frameLoop(canvas, (now) => {
    if (stopped) return false;
    woke();
    const gap = line.frame(now), dt = Math.min(250, gap);
    if (slow.measure(gap, o)) dirty = whole = true;
    if (typeof o.onFrame === 'function') hook(o.onFrame, api, dt);
    if (stopped) return false;
    // A sweep waits for what it draws with (its programs still being made); with nothing to draw with, it is there.
    if (sweep && !resources.gpu && !resources.pending) end(true);
    if (sweep && resources.gpu) {
      // Its time goes on by the frame, a slow one counting no more than SWEEP_STEP (from its first frame, so the time
      // it took to start is not counted either).
      if (sweep.last !== null) sweep.gone += Math.min(SWEEP_STEP, now - sweep.last);
      sweep.last = now;
      const k = Math.min(1, sweep.gone / 1000 / sweep.duration);
      progress = ease(k);
      // The calm or the life comes with the wave, so its change hides in it.
      if (sweep.follow) o.live = sweep.from + (sweep.goal - sweep.from) * progress;
      dirty = true;
      if (k >= 1) end(); else sweep.step(k);
    }
    if (eased.step(now)) dirty = true;
    if (!o.paused) line.flowed += (dt / 1000) * settings(o.live).speed;
    if (now - steppedAt >= 900 / FPS) { steppedAt = now; stepped = line.flowed; }
    const given = line.outside(o), t = o.paused ? line.last : Number.isFinite(given) ? given : stepped;
    const none = eased.dim.value === 0;
    if ((dirty || (t !== line.last && !(blank && none))) && slow.may(now)) {
      // Out of nothing, the glyphs are this moment's own, not eased on from those before it.
      if (blank && !none && resources.gpu) { resources.gpu.fresh = true; whole = true; }
      line.last = t; dirty = false; blank = none && !!resources.gpu; render(t, whole); whole = false; slow.drawn(now, !!resources.gpu);
    }
    const { away } = frames;
    if (stopped || (!away && (sweep || dirty || eased.moving || typeof o.onFrame === 'function' || !(o.paused || (blank && none) || !resources.gpu)))) return true;
    return line.rest(away);
  }, () => { dirty = true; woke(); }, () => !!(sweep || o.onFrame));
  // A rest is over (or goes on, out of view). The field having moved on unseen, its glyphs start from the moment they
  // come back at, not eased on from the last ones shown.
  function woke() { if (line.over(frames.away)) { dirty = true; if (resources.gpu) resources.gpu.fresh = true; } }
  const wake = () => { woke(); frames.wake(); };
  resources.make();
  // The sweep under way ends (at its face; its step told it is all the way).
  function end(follow = false) { const s = sweep; if (!s) return; sweep = null; o.face = s.to; if (follow && s.follow) o.live = s.goal; s.step(1); s.done(); }

  const api = {
    /** Change any option; the rest keep theirs. fresh: true with start: the glyphs start from that moment's own, not
     * eased from the last ones shown (a carve held paused, started later). */
    set(next) {
      const { fresh, ...rest } = next || {};
      const before = { ...o };
      apply(rest);
      // What changed: a caller may set the same values every frame (North Star sets its dim so), which redraws nothing;
      // a dim alone draws the glyphs again, not the field.
      const changed = Object.keys(rest).filter((k) => k in DEFAULTS && !same(o[k], before[k]));
      // A new start is the moment now: time says it at once (not the last frame's, which held paused may be long gone),
      // and held paused it is the one drawn.
      if ('start' in rest) { woke(); line.flowed = stepped = line.last = num(o.start, 0, DEFAULTS.start); }
      if (fresh && resources.gpu) resources.gpu.fresh = true;
      if (o.font !== before.font || o.theme !== before.theme) { glyphs(); loadFont(); }
      if (changed.includes('theme') || changed.includes('background')) {
        paper = paint(o.background, THEMES[o.theme]);
        for (const part of [stone, forms]) part.set({ theme: o.theme, background: o.background });
      }
      if ('dim' in rest && !eased.dimIs(o.dim)) { eased.dimAt(o.dim); dirty = true; }
      if ('start' in rest || fresh || changed.some((k) => k !== 'dim' && !READ_EACH_FRAME.includes(k))) dirty = whole = true;
      if (changed.length || dirty) wake();
    },
    /** Hide or show it cell by cell: 'off' | 'covering' | 'revealing' | 'covered', progress 0..1. */
    setMask(mode, progress = 0) {
      const m = MASK_MODES[mode] ?? 0;
      progress = Number.isFinite(progress) ? progress : 0;
      if (m !== mask.mode || progress !== mask.progress) { mask.mode = m; mask.progress = progress; dirty = true; wake(); }
    },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { const v = eased.dimTo(value); if (v !== null) o.dim = v; wake(); },
    /** Draw the moment t (seconds) now. */
    frame(t) { if (!Number.isFinite(t)) return; resources.ready(); line.last = t; dirty = false; render(t, true); },
    /**
     * Sweep from a point (x, y: CSS px in the canvas) to the stone or the glyphs: a promise kept when it is there.
     * duration (s) as SWEEP; live follows the wave to 0 (stone) or 1 (glyphs)
     * unless follow is false. A sweep under way gives way to a new one (its promise is kept then). step(k), if given, is
     * told the share of its time gone (0..1) each frame it is drawn in, and 1 at its end however it ends: a page's reveal
     * keeps step with it so (pass.js's seek).
     */
    sweep({ x, y, to = 'glyphs', duration = SWEEP.duration, follow = true, step } = {}) {
      end();
      const told = typeof step === 'function' ? step : () => {};
      to = to === 'stone' ? 'stone' : 'glyphs';
      const W = Math.max(1, canvas.clientWidth), H = Math.max(1, canvas.clientHeight);
      const px = Number.isFinite(x) ? x : W / 2, py = Number.isFinite(y) ? y : H / 2;
      return new Promise((done) => {
        if (!resources.gpu && !resources.pending) { o.face = to; if (follow) o.live = to === 'stone' ? 0 : 1; told(1); done(); return; }
        progress = 0;
        sweep = { origin: [px / W, 1 - py / H], to, duration: num(duration, 0.05, SWEEP.duration), gone: 0, last: null, follow, from: o.live, goal: to === 'stone' ? 0 : 1, step: told, done };
        dirty = true;
        wake();
      });
    },
    /**
     * How far from (x, y) a sweep's front has reached when k of its time has gone (0..1), in CSS px: all the glyphs
     * are within it. For a page's own reveal to keep step with the wave (see pass.js).
     */
    front(x, y, k) {
      const W = canvas.clientWidth, H = canvas.clientHeight;
      const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
      // The wave's front (k > 0 where uProg * 1.32 > th + 0.04), a little ahead for its wavering line.
      return Math.max(0, (ease(k) * 1.32 - 0.04 + 0.03) * far);
    },
    /** The field's time now, in seconds (to hand to another page, as `start`). */
    get time() { return line.now; },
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
      end();
      canvas.removeEventListener('webglcontextlost', host.drop);
      resources.stop();
      stone.stop(); forms.stop();
    },
  };
  return api;
}
