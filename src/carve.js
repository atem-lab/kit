// Carve: the field set in glyphs, made from the other two backdrops at once: obsidian gives the light, the ASCII one the
// forms. Both draw on one clock, out of sight, and carve reads them each step. North Star's backdrop, and the way into it
// from the home page's obsidian: a sweep from a point, the stone giving way to the glyphs cell by cell (or back).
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
//   square      a sweep's square at its edge, in CSS px: finer than the glyphs on a narrow screen, so a phone
//               gets as many as a wide one (from half a cell at 500 px wide and less to a whole cell at 1000)    auto
//   live        0 … 1: how far from the home page's calm (0: obsidian's pace, few muted forms) to North Star's
//               own life (1: twice the pace, the forms denser, the field's own colours)                          1
//   face        what shows: 'glyphs' or 'stone' (the obsidian as it is on the home page)                   'glyphs'
//   start       the field's time to start at, in seconds (a page arriving from another hands it on)               40
//   dim         how much shows, 0 none … 1 all                                                                    1
//   paused      true: hold still; frame(t) draws a moment                                                     false
//
// Each cell's value is the whole cell's light (not one bright reading), eased over time (a glyph grows . : - = and
// fades the same way, it never pops), then smoothed with its neighbours (a lone bright cell melts into the ones round
// it); the glyph rises on a ramp that stops at #, as bright as it is heavy, in the field's colour.
//
// What it costs: three pictures a step (obsidian and the ASCII backdrop, out of sight, and the glyphs from them), 30
// steps a second; in a sweep only the last of them is drawn again between steps (a 120 Hz screen draws the field 30
// times a second still, and the wave 120). It holds up as the other backdrops do, built of the same parts (field.js's `life`): without WebGL the
// canvas shows the background; a lost GPU context is rebuilt when it comes back; a canvas stopped out of the page lets go
// of its context, and any backdrop takes it back.
import { obsidian } from './obsidian.js';
import { backdrop } from './backdrop.js';
import { PRINT_GLSL, RAMP, THEMES, hexLin, life, program, quad } from './field.js';

const { claim, ground, easing, sizeCanvas, num, defaulted } = life;

const DEFAULTS = { theme: 'dark', cell: 9, square: undefined, live: 1, face: 'glyphs', start: 40, dim: 1, paused: false };
// The two ends of `live`: the home page's calm and North Star's own life. speed: the field's clock; density: the ASCII
// forms'; body, shine: how much the forms and the light weigh; low: where a glyph starts; gain: its brightness; vivid:
// how much of the colour's grey is taken out (toward the field's own hue).
const CALM = { speed: 0.57, density: 1, body: 2.6, shine: 1.5, low: 0.06, gain: 1, vivid: 0 };
const LIVE = { speed: 1.3, density: 1.55, body: 6, shine: 1.5, low: 0.018, gain: 1.45, vivid: 1 };
/** A sweep's defaults: 1.4 s, the cyan cells at its edge. */
export const SWEEP = { duration: 1.4, edge: 'squares' };
const EDGES = { squares: 0, wave: 1, melt: 2 };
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
// How much of the field is here: on black its strongest channel (blue and magenta are as present as white, though the
// eye takes them darker); on paper the ink's darkness.
float amount(vec3 c) { float p = lum(lin(uPaper)); return uLight > 0.5 ? clamp((p - lum(c)) / max(p, 1e-3), 0.0, 1.0) : max(c.r, max(c.g, c.b)); }
`;
// One texel a cell: its colour (rgb) and value (a), eased from the last step's.
const CELL_FS = `${HEAD}
uniform sampler2D uObs, uAsc, uPrev;
uniform float uKeep, uBody, uShine, uVivid;
void main() {
  vec2 base = floor(gl_FragCoord.xy) * uCell;
  float sl = 0.0, ml = 0.0, sa = 0.0; vec3 cl = vec3(0.0), ca = vec3(0.0);
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
    vec2 uv = (base + (vec2(float(i), float(j)) + 0.5) * 0.25 * uCell) / uRes;
    vec3 o = lin(texture2D(uObs, uv).rgb), s = lin(texture2D(uAsc, uv).rgb);
    float a = amount(o), b = amount(s);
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
uniform sampler2D uCells, uObs, uGlyphs;
uniform float uMode, uProg, uInv, uLow, uGain, uEdgeMode, uDim, uSquare;
uniform vec2 uOrigin;
uniform vec3 uEdge;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y); }
vec4 cellAt(vec2 c) { return texture2D(uCells, (c + 0.5) / uGrid); }
void main() {
  vec2 p = gl_FragCoord.xy, cell = floor(p / uCell), f = fract(p / uCell);
  vec4 c0 = cellAt(cell);
  // Smoothed with the eight round it (1 2 1 / 2 4 2 / 1 2 1): a lone bright cell becomes a quarter of itself.
  float s = c0.a * 4.0;
  s += (cellAt(cell + vec2(1.0, 0.0)).a + cellAt(cell - vec2(1.0, 0.0)).a + cellAt(cell + vec2(0.0, 1.0)).a + cellAt(cell - vec2(0.0, 1.0)).a) * 2.0;
  s += cellAt(cell + vec2(1.0, 1.0)).a + cellAt(cell - vec2(1.0, 1.0)).a + cellAt(cell + vec2(1.0, -1.0)).a + cellAt(cell + vec2(-1.0, 1.0)).a;
  float v = smoothstep(uLow, 0.75, s / 16.0);
  // The stone as obsidian draws it (so it is the home page's to the pixel).
  vec3 hue = c0.rgb * c0.rgb, stone = texture2D(uObs, p / uRes).rgb;
  float ring = 0.0, k = 1.0;
  if (uMode > 0.5) {
    // How far the front has to go to this cell (or square, finer, for the squares' edge): 0 … 1 from the point to the
    // farthest corner, its line wavering a little.
    float size = uEdgeMode < 0.5 ? uSquare : uCell;
    vec2 unit = floor(p / size), cc = (unit + 0.5) * size / uRes, asp = vec2(uRes.x / uRes.y, 1.0), d = (cc - uOrigin) * asp;
    float far = max(max(length(uOrigin * asp), length((vec2(1.0, 0.0) - uOrigin) * asp)), max(length((vec2(0.0, 1.0) - uOrigin) * asp), length((vec2(1.0) - uOrigin) * asp)));
    float th = length(d) / far;
    th += (vn(vec2(atan(d.y, d.x) * 2.2, 3.0)) - 0.5) * 0.05 * smoothstep(0.0, 0.2, th);
    th += (vn(cc * asp * 9.0) - 0.5) * 0.035;
    // k > 0: the glyphs' side (behind the front; ahead of it, going back to the stone).
    if (uEdgeMode < 0.5) k = uProg * 1.12 - (th * 0.92 + hash(unit) * 0.08);
    else k = uProg * 1.32 - (th + 0.04);
    if (uInv > 0.5) k = -k + (uEdgeMode < 0.5 ? 0.012 : 0.0);
    if (uEdgeMode > 0.5 && uEdgeMode < 1.5 && k > 0.0) {
      // Wave: a ring of glyphs, at its heaviest at the front, settling into the field behind it.
      ring = exp(-k / 0.06) + 0.35 * exp(-pow((k - 0.14) / 0.035, 2.0));
      v = max(v, min(ring, 1.0) * 0.98);
      hue = mix(hue, mix(uEdge, vec3(1.0), 0.25), min(ring, 1.0) * 0.8);
    }
    if (uEdgeMode > 1.5 && k > 0.0 && k < 0.16) {
      // Melt: the stone itself is set in glyphs first (its light, its colour), then turns into the field.
      float t = smoothstep(0.0, 0.16, k), sa = 0.0; vec3 sc = vec3(0.0);
      for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { vec3 o = lin(texture2D(uObs, (cell + (vec2(float(i), float(j)) + 0.5) / 3.0) * uCell / uRes).rgb); float a = amount(o); sa = max(sa, a); sc += o * a; }
      vec3 sh = sc / max(max(sc.r, max(sc.g, sc.b)), 1e-4);
      v = mix(clamp(sa * 2.2, 0.0, 1.0), v, t);
      hue = mix(sh * sh, hue, t);
    }
  }
  float idx = v < 0.015 ? 0.0 : 1.0 + floor(pow(v, 0.85) * 7.99);
  float g = idx < 0.5 ? 0.0 : texture2D(uGlyphs, vec2((idx + f.x) / 11.0, 1.0 - f.y)).a;
  vec3 paper = lin(uPaper);
  vec3 carved = uLight > 0.5 ? printed(hue, g * (0.28 + 0.67 * v), paper, 1.0) : hue * g * (0.3 + 0.7 * v) * uGain * (1.0 + min(ring, 1.0) * 0.6);
  vec3 col = toSrgb(carved);
  if (uMode > 1.5) col = stone;
  else if (uMode > 0.5) {
    if (uEdgeMode < 0.5) col = k > 0.012 ? col : k > 0.0 ? toSrgb(uEdge) : stone;
    else if (k <= 0.0) col = stone * (1.0 - 0.9 * exp(k / (uEdgeMode < 1.5 ? 0.05 : 0.03)));
    // (ahead of the front the stone darkens, so the glyphs come out of the dark rather than cut the stone)
  }
  gl_FragColor = vec4(mix(toSrgb(paper), col, uDim), 1.0);
}`;
const VS = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';

/** Where `live` puts each setting, between the home page's calm and North Star's life. */
const settings = (live) => { const e = live * live * (3 - 2 * live), r = {}; for (const k in CALM) r[k] = CALM[k] + (LIVE[k] - CALM[k]) * e; return r; };

export function carve(canvas, options = {}) {
  const o = { ...DEFAULTS };
  const apply = (next) => {
    Object.assign(o, defaulted(next, DEFAULTS));
    if (o.theme !== 'light') o.theme = 'dark';
    o.cell = num(o.cell, 3, DEFAULTS.cell);
    o.square = num(o.square, 2, undefined);
    o.live = Math.min(1, num(o.live, 0, DEFAULTS.live));
    if (o.face !== 'stone') o.face = 'glyphs';
    o.dim = num(o.dim, 0, DEFAULTS.dim);
  };
  apply(options);
  const hold = claim(canvas, { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  const gl = hold.gl, paint = ground(canvas), eased = easing();
  eased.dimAt(o.dim);
  let paper = paint(null, THEMES[o.theme]);

  // Obsidian and the ASCII backdrop, drawn out of sight at the canvas's size (still in the page: a canvas out of it lets go
  // of its GPU context), only once carve itself can draw.
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1;overflow:hidden';
  const stoneCanvas = document.createElement('canvas'), asciiCanvas = document.createElement('canvas');
  for (const c of [stoneCanvas, asciiCanvas]) { c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; box.append(c); }
  let stone = null, ascii = null;
  const sources = () => {
    if (stone || stopped) return;
    document.body.append(box);
    stone = obsidian(stoneCanvas, { theme: o.theme, paused: true, adapt: false });
    ascii = backdrop(asciiCanvas, { theme: o.theme, paused: true, adapt: false });
  };

  let gpu = null, stopped = false;
  function build() {
    if (!gl || gl.isContextLost()) return;
    let cells = null;
    try {
      cells = program(gl, CELL_FS, VS);
      const show = program(gl, SHOW_FS, VS);
      const tex = (filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
      gpu = { cells, show, buffer: quad(gl), obs: tex(gl.LINEAR), asc: tex(gl.LINEAR), glyphs: tex(gl.LINEAR), grid: [0, 1].map(() => ({ t: tex(gl.NEAREST), f: gl.createFramebuffer() })), gw: 0, gh: 0, cur: 0, fresh: true };
      glyphs();
      sources();
    } catch (e) {
      // Nothing left on the GPU: the first program, if the second failed.
      console.warn('@atem-lab/kit carve:', e);
      if (cells && !gpu) gl.deleteProgram(cells.p);
      free();
    }
  }
  function free() {
    if (!gpu || !gl) { gpu = null; return; }
    if (!gl.isContextLost()) {
      for (const p of [gpu.cells, gpu.show]) if (p) gl.deleteProgram(p.p);
      gl.deleteBuffer(gpu.buffer);
      for (const t of [gpu.obs, gpu.asc, gpu.glyphs]) gl.deleteTexture(t);
      for (const g of gpu.grid) { gl.deleteTexture(g.t); gl.deleteFramebuffer(g.f); }
    }
    gpu = null;
  }
  // The glyphs, white on clear, one 64 px square each: JetBrains Mono at weight 600 (the light theme's own, bolder).
  function glyphs() {
    if (!gpu) return;
    const size = 64, c = document.createElement('canvas'); c.width = size * RAMP.length; c.height = size;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.font = `${o.theme === 'light' ? THEMES.light.weight : 600} ${size * 0.78}px "JetBrains Mono", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...RAMP].forEach((g, i) => x.fillText(g, i * size + size / 2, size / 2 + 2));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, gpu.glyphs); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  if (document.fonts) document.fonts.load(`600 40px "JetBrains Mono"`).then(() => { if (!stopped) glyphs(); }, () => {});
  const lost = (e) => { e.preventDefault(); gpu = null; };
  const restored = () => { hold.restored(); build(); dirty = whole = true; };
  if (gl) { canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', restored); build(); }

  // The sweep under way (its origin, 0..1 of the canvas with y up; where to; its edge and time; live from and to), and how
  // far it has gone (eased).
  let sweep = null, progress = 0;
  // render(t, whole): the field at t, all three pictures when it is a new moment (or whole, or the canvas changed size),
  // else only the glyphs again from the last (a sweep's wave between the field's steps).
  function render(t, whole) {
    sizeCanvas(canvas, 1);
    box.style.width = canvas.clientWidth + 'px'; box.style.height = canvas.clientHeight + 'px';
    if (!gpu || !stone) return;
    const s = settings(o.live), w = canvas.width, h = canvas.height, dpr = w / Math.max(1, canvas.clientWidth), cpx = o.cell * dpr;
    const gw = Math.ceil(w / cpx), gh = Math.ceil(h / cpx);
    const common = (u) => { gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uGrid, gw, gh); gl.uniform1f(u.uCell, cpx); gl.uniform1f(u.uLight, o.theme === 'light' ? 1 : 0); gl.uniform3fv(u.uPaper, paper); };
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.buffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (whole || t !== gpu.at || w !== gpu.w || h !== gpu.h || gw !== gpu.gw || gh !== gpu.gh) { gpu.at = t; gpu.w = w; gpu.h = h; field(t, s, w, h, gw, gh, common); }
    show(s, w, h, cpx, dpr, common);
  }
  // The field at t: obsidian and the ASCII backdrop drawn out of sight, and the cells from them, eased from the last step's.
  function field(t, s, w, h, gw, gh, common) {
    ascii.set({ density: s.density });
    stone.frame(t); ascii.frame(t);
    if (gw !== gpu.gw || gh !== gpu.gh) {
      gpu.gw = gw; gpu.gh = gh; gpu.fresh = true;
      for (const g of gpu.grid) { gl.bindTexture(gl.TEXTURE_2D, g.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.t, 0); }
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gpu.obs); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stoneCanvas);
    gl.bindTexture(gl.TEXTURE_2D, gpu.asc); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, asciiCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const next = 1 - gpu.cur, c = gpu.cells, u = c.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.grid[next].f); gl.viewport(0, 0, gw, gh); gl.useProgram(c.p); common(u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpu.obs); gl.uniform1i(u.uObs, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gpu.asc); gl.uniform1i(u.uAsc, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gpu.grid[gpu.cur].t); gl.uniform1i(u.uPrev, 2);
    gl.uniform1f(u.uKeep, gpu.fresh ? 0 : 0.8); gl.uniform1f(u.uBody, s.body); gl.uniform1f(u.uShine, s.shine); gl.uniform1f(u.uVivid, s.vivid);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gpu.fresh = false; gpu.cur = next;
  }
  // The glyphs (and in a sweep, the stone ahead of its front).
  function show(s, w, h, cpx, dpr, common) {
    const v = gpu.show, x = v.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(v.p); common(x);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpu.grid[gpu.cur].t); gl.uniform1i(x.uCells, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gpu.obs); gl.uniform1i(x.uObs, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gpu.glyphs); gl.uniform1i(x.uGlyphs, 2);
    gl.uniform1f(x.uMode, sweep ? 1 : o.face === 'stone' ? 2 : 0);
    gl.uniform1f(x.uProg, progress); gl.uniform1f(x.uInv, sweep && sweep.to === 'stone' ? 1 : 0);
    gl.uniform2f(x.uOrigin, sweep ? sweep.origin[0] : 0.5, sweep ? sweep.origin[1] : 0.5);
    gl.uniform1f(x.uEdgeMode, sweep ? EDGES[sweep.edge] : 0);
    const cw = canvas.clientWidth, square = o.square ?? o.cell * Math.min(1, Math.max(0.5, cw / 1000));
    gl.uniform1f(x.uSquare, Math.max(1, Math.round(square * dpr)));
    gl.uniform1f(x.uLow, s.low); gl.uniform1f(x.uGain, s.gain); gl.uniform1f(x.uDim, eased.dim.value);
    gl.uniform3fv(x.uEdge, hexLin(o.theme === 'light' ? '#0095ad' : '#2de2e6'));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Its own clock runs at the pace `live` gives; it steps 30 times a second of the page's time.
  let frameAt = performance.now(), flowed = num(o.start, 0, DEFAULTS.start), stepped = flowed, steppedAt = -Infinity, last = flowed, dirty = true, whole = true, raf = 0;
  function tick() {
    if (stopped) return;
    const now = performance.now(), dt = Math.min(250, now - frameAt);
    frameAt = now;
    if (sweep) {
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
    if (!o.paused) flowed += (dt / 1000) * settings(o.live).speed;
    if (now - steppedAt >= 900 / FPS) { steppedAt = now; stepped = flowed; }
    const t = o.paused ? last : stepped;
    if (dirty || t !== last) { last = t; dirty = false; render(t, whole); whole = false; }
    raf = requestAnimationFrame(tick);
  }
  // The sweep under way ends (at its face; its step told it is all the way).
  function end() { const s = sweep; if (!s) return; sweep = null; o.face = s.to; s.step(1); s.done(); }
  raf = requestAnimationFrame(tick);

  const api = {
    /** Change any option; the rest keep theirs. */
    set(next) {
      const before = o.theme;
      apply(next || {});
      if (next && 'start' in next) { flowed = stepped = num(o.start, 0, DEFAULTS.start); }
      if (o.theme !== before) { paper = paint(null, THEMES[o.theme]); if (stone) { stone.set({ theme: o.theme }); ascii.set({ theme: o.theme }); } glyphs(); }
      if (next && 'dim' in next) eased.dimAt(o.dim);
      dirty = whole = true;
    },
    /** How much shows, eased: 0 none, 1 all. */
    setDim(value) { const v = eased.dimTo(value); if (v !== null) o.dim = v; },
    /** Draw the moment t (seconds) now. */
    frame(t) { if (!Number.isFinite(t)) return; last = t; dirty = false; render(t, true); },
    /**
     * Sweep from a point (x, y: CSS px in the canvas) to the stone or the glyphs: a promise kept when it is there.
     * duration (s) and edge ('squares' | 'wave' | 'melt') as SWEEP; live follows the wave to 0 (stone) or 1 (glyphs)
     * unless follow is false. A sweep under way gives way to a new one (its promise is kept then). step(k), if given, is
     * told the share of its time gone (0..1) each frame it is drawn in, and 1 at its end however it ends: a page's reveal
     * keeps step with it so (pass.js's seek).
     */
    sweep({ x, y, to = 'glyphs', duration = SWEEP.duration, edge = SWEEP.edge, follow = true, step } = {}) {
      end();
      const told = typeof step === 'function' ? step : () => {};
      to = to === 'stone' ? 'stone' : 'glyphs';
      const W = Math.max(1, canvas.clientWidth), H = Math.max(1, canvas.clientHeight);
      const px = Number.isFinite(x) ? x : W / 2, py = Number.isFinite(y) ? y : H / 2;
      return new Promise((done) => {
        if (!gpu) { o.face = to; if (follow) o.live = to === 'stone' ? 0 : 1; told(1); done(); return; }
        progress = 0;
        sweep = { origin: [px / W, 1 - py / H], to, edge: edge in EDGES ? edge : SWEEP.edge, duration: num(duration, 0.05, SWEEP.duration), gone: 0, last: null, follow, from: o.live, goal: to === 'stone' ? 0 : 1, step: told, done };
        dirty = true;
      });
    },
    /**
     * How far from (x, y) a sweep's front has reached when k of its time has gone (0..1), in CSS px: all the glyphs
     * are within it. For a page's own reveal to keep step with the wave (see pass.js).
     */
    front(x, y, k) {
      const W = canvas.clientWidth, H = canvas.clientHeight;
      const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
      return Math.max(0, (ease(k) * 1.12 / 0.92 + 0.05) * far);
    },
    /** The field's time now, in seconds (to hand to another page, as `start`). */
    get time() { return last; },
    get options() { return { ...o }; },
    /** Whether it draws with WebGL (false: the canvas shows the background). */
    get webgl() { return !!gpu; },
    /** Stop drawing and free what it holds on the GPU. The canvas may get a new backdrop after. */
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      end();
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      free();
      if (stone) { stone.stop(); ascii.stop(); }
      box.remove();
      hold.release();
    },
  };
  return api;
}
