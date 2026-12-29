// Molten: the agent in obsidian, ATEM's skin of it. The same agent as agent.js (its size in the square, its eyes, its
// moods), its body a perfectly round black mirror: the whole surface flows in soft bands that bend the light (they
// never change the outline, nothing rises from a flat ground), the light parts into three colours where it glints, as
// obsidian's highlights do, and the rim has a faint sheen of the field's colours. Given a picture of the world round
// it (the page's own backdrop), that is what it mirrors.
//
//   drawMolten(ctx, size, t, state)   one frame into a size × size square, as drawAgent does; everything it shows is in
//                                     `state` (its flow and turn too, else from t). Drawn with WebGL into a canvas of
//                                     its own (one for the page), then onto ctx; without WebGL, or while its context
//                                     is lost, it draws agent.js's.
//   molten(canvas, options)           a living one in a canvas sized by CSS, as agent() is: it turns, blinks, glances,
//                                     flows faster as it thinks; set({ mood, world, ... }) changes it; stop() ends it.
//
// state (all optional; as drawAgent's, and):
//   theme   'dark' | 'light' ('light': a black stone on paper, its shadow under it)                 'dark'
//   think · talk · eat (0..1) · glad · look · blink                                                 as drawAgent's
//   amp     how loud the voice is now, 0..1, while it talks (default: a voice that isn't there)      speech(t)
//   flow    how far its bands have flowed; spin: how far it has turned (radians)              t + 40 · t × 0.3
//   world   a picture of what is round it (a canvas, an image, or a mirror()): a sphere map          none
//   worldStamp  when the picture is the same as at the last call, the same value (it isn't sent again); undefined:
//               sent every call
import { PRINT_GLSL, STOPS_LINEAR, hexLin, program, quad, texture } from './field.js';
import { colors as tokenColors } from './tokens.js';
import { drawAgent } from './agent.js';

const FS = `
precision highp float;
uniform vec2 uRes;
uniform float uFlow, uSpin, uTime, uBlink, uThink, uTalk, uAmp, uGlad, uEat, uLight, uHasWorld;
uniform vec2 uLook;
uniform vec3 uPaper, uAccent, uWarm;
uniform vec3 uStops[6];
uniform sampler2D uWorld;
#define TILT 0.38
${PRINT_GLSL}
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec3 ribbon(float x) {
  x = fract(x) * 5.0; float k = floor(x), f = x - k;
  vec3 a = uStops[0], b = uStops[1];
  for (int i = 1; i < 5; i++) if (float(i) <= k) { a = uStops[i]; b = uStops[i + 1]; }
  return mix(a, b, f);
}
// Seen (x right, y up, z toward the eye) to the sphere's own frame: agent.js's projector, undone.
vec3 toObj(vec3 s) {
  float ct = cos(TILT), st = sin(TILT);
  float y = s.y * ct + s.z * st, z1 = -s.y * st + s.z * ct;
  float cs = cos(uSpin), sn = sin(uSpin);
  return vec3(s.x * cs - z1 * sn, y, s.x * sn + z1 * cs);
}
// The place in the agent's units: the sphere's radius 1 (agent.js's 490 of 1240), y up.
vec2 Q() { return (gl_FragCoord.xy - 0.5 * uRes) / (uRes.x * 0.3952); }
float PX() { return 1.0 / (uRes.x * 0.3952); }
float sdBox(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// agent.js's face: two rounded cursor blocks, ^ when glad; the distance to the nearer eye (negative inside).
float eyes(vec2 q) {
  float d = 1e9;
  for (int s = 0; s < 2; s++) {
    float sg = s == 0 ? -1.0 : 1.0;
    vec2 c = vec2(sg * 0.3 + uLook.x, -uLook.y + 0.049);
    float rx = 0.125, ry = 0.215 * (1.0 + uEat * 0.12);
    vec2 p = q - c;
    float h = ry * max(uBlink, 0.05);
    float open = sdBox(p, vec2(rx, h), min(rx, h) * 0.64);
    float glad = min(sdSeg(p, vec2(-1.05 * rx, -0.35 * ry), vec2(0.0, 0.45 * ry)), sdSeg(p, vec2(0.0, 0.45 * ry), vec2(1.05 * rx, -0.35 * ry))) - 0.0375;
    d = min(d, mix(open, glad, step(0.5, uGlad)));
  }
  return d;
}
// A room to mirror when no picture is given: dark, one soft window up left (where obsidian's light comes from), a small
// one right; on paper, a bright room.
vec3 studio(vec3 r) {
  vec3 K = normalize(vec3(-0.55, 0.55, 0.63)), X = normalize(cross(vec3(0.0, 1.0, 0.0), K)), Y = cross(K, X);
  float kd = dot(r, K);
  vec2 w = vec2(dot(r, X), dot(r, Y)) / max(kd, 0.05);
  float box = kd > 0.0 ? 1.0 - smoothstep(-0.06, 0.06, sdBox(w, vec2(0.36, 0.24), 0.12)) : 0.0;
  float kick = smoothstep(0.988, 0.995, dot(r, normalize(vec3(0.7, 0.18, 0.69))));
  float sky = smoothstep(-0.35, 1.0, r.y);
  if (uLight > 0.5) return uPaper * (0.42 + 0.5 * sky) + vec3(2.6) * box + vec3(0.8) * kick;
  return vec3(0.003) + vec3(0.06) * sky * sky + vec3(7.0) * box + vec3(2.0) * kick + vec3(0.05) * smoothstep(0.22, 0.0, abs(r.y + 0.08));
}
// What it mirrors in a direction: the picture as a sphere map, a little of the studio's light over it.
vec3 world(vec3 r) {
  vec3 st = studio(r);
  if (uHasWorld < 0.5) return st * 0.42;
  float k = 2.0 * sqrt(r.x * r.x + r.y * r.y + (r.z + 1.0) * (r.z + 1.0));
  vec2 uv = r.xy / k + 0.5;
  vec3 b = texture2D(uWorld, vec2(uv.x, 1.0 - uv.y)).rgb;
  return st * 0.16 + b * b * 2.6;
}
// The bands: a sine across the flowing, warped height, so every place is on some slope of one, never on a plateau.
float bands(vec3 o, out float hue) {
  vec3 W = vec3(n3(o * 1.1 + vec3(0.0, uFlow * 0.05, 0.0)), n3(o * 1.1 + vec3(5.2, -uFlow * 0.04, 1.3)), n3(o * 1.1 + vec3(2.1, 4.4, uFlow * 0.045))) - 0.5;
  vec3 w = o + W * 1.2;
  hue = W.x * 1.8 + W.z * 1.1 + uFlow * 0.01;
  return 0.5 + 0.35 * sin(w.y * 13.0 + (W.x + W.z) * 7.0 + uFlow * 0.25) + 0.15 * sin(w.x * 3.0 - w.z * 2.0 + W.y * 3.0 - uFlow * 0.18);
}
// The height the light sees: the bands, the voice's rings from the face, reading's ripples.
float hgt(vec3 d) {
  float hue, h = bands(toObj(d), hue) * (1.0 + 0.4 * uThink);
  h += uTalk * uAmp * 1.4 * pow(max(0.0, sin(length(d.xy - vec2(uLook.x, -uLook.y)) * 7.0 - uTime * 6.0)), 2.0) * max(d.z, 0.0);
  h += uEat * 0.8 * sin(length(d.xy) * 11.0 + uTime * 7.0);
  return h;
}
vec3 shade(vec3 n0) {
  vec3 T1 = normalize(cross(n0, vec3(0.0, 1.0, 0.001))), T2 = cross(n0, T1);
  float e = 0.012;
  float g1 = (hgt(normalize(n0 + T1 * e)) - hgt(normalize(n0 - T1 * e))) / (2.0 * e);
  float g2 = (hgt(normalize(n0 + T2 * e)) - hgt(normalize(n0 - T2 * e))) / (2.0 * e);
  vec3 n = normalize(n0 - (g1 * T1 + g2 * T2) * 0.03);
  float ndv = max(n0.z, 0.0);
  float F = 0.04 + 0.96 * pow(1.0 - max(n.z, 0.0), 5.0);
  vec3 col = vec3(0.003) + (0.05 + F) * world(reflect(vec3(0.0, 0.0, -1.0), n));
  // Volume: a little light bounced up from below.
  col += vec3(0.010, 0.012, 0.018) * smoothstep(0.1, -0.9, n0.y) * (1.0 - ndv * 0.6);
  float hue, h = bands(toObj(n0), hue);
  vec3 tint = mix(ribbon(hue), uAccent, uThink * 0.7);
  tint = mix(tint, uWarm, uGlad * 0.45);
  col += tint * pow(1.0 - ndv, 5.0) * (uLight > 0.5 ? 0.12 : 0.2);
  // Three lights a little apart: the glints part into colours.
  vec3 g = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    vec3 H = normalize(normalize(vec3(-0.5 + (float(k) - 1.0) * 0.14, 0.6, 0.6)) + vec3(0.0, 0.0, 1.0));
    float s = pow(max(dot(n, H), 0.0), 90.0) * 1.8;
    if (k == 0) g.r = s; else if (k == 1) g.g = s; else g.b = s;
  }
  return col + g;
}
vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }
void main() {
  vec2 q = Q(); float px = PX();
  // On paper, its soft shadow under it.
  float shA = uLight > 0.5 ? 0.30 * exp(-pow(length((q - vec2(0.05, -1.1)) / vec2(0.82, 0.1)), 2.0) * 1.6) : 0.0;
  vec4 sh = vec4(0.0, 0.0, 0.0, shA);
  float R = 1.0 + 0.012 * sin(uTime * 1.8) + uTalk * uAmp * 0.02 + uEat * 0.02 * sin(uTime * 5.0);
  vec2 u = q / R; float r = length(u);
  float a = clamp((1.0 - r) * R / px + 0.5, 0.0, 1.0);
  vec3 col = vec3(0.0);
  if (a > 0.0) { vec2 uc = r > 0.999 ? u / r * 0.999 : u; col = shade(vec3(uc, sqrt(max(0.0, 1.0 - dot(uc, uc))))); }
  float de = eyes(q);
  col += vec3(1.0) * exp(-max(de, 0.0) / 0.05) * 0.12 * a;
  float ea = clamp(0.5 - de / px, 0.0, 1.0);
  col = mix(col, vec3(1.05), ea); a = max(a, ea);
  gl_FragColor = over(vec4(toSrgb(col) * a, a), sh);
}`;

const ACCENT = { dark: tokenColors.cyan, light: '#0095ad' }, WARM = { dark: '#ffd23f', light: '#e00070' };
const PAPER = { dark: '#000000', light: '#f3f3f3' };
const MAX = 720;

// The page's one renderer: a canvas and a WebGL context of its own, made at the first draw; null where there is no WebGL
// (or its shader doesn't compile, said once). What it holds on the GPU (`held`: the program, the quad, the world's
// picture and which one was sent) is built by the draw that finds none: the first, and the next after a lost context
// came back. renderer() gives null while the context is lost, and nothing then is kept or taken for a failure.
let gpu;
function renderer() {
  if (gpu === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = MAX;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    const made = gpu = gl && { canvas, gl, held: null };
    // Kept from its default, the browser gives the context back when it can.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); made.held = null; });
  }
  if (!gpu || gpu.gl.isContextLost()) return null;
  if (!gpu.held) {
    const { gl } = gpu;
    try {
      const P = program(gl, FS);
      quad(gl);
      const tex = texture(gl);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      gpu.held = { P, tex, sent: { world: null, stamp: NaN } };
    } catch (e) {
      if (!gl.isContextLost()) { gpu = null; setTimeout(() => { throw e; }); }
      return null;
    }
  }
  return gpu;
}
// A colour in linear light, worked out once.
const lin = new Map(), L = (hex) => lin.get(hex) || (lin.set(hex, new Float32Array(hexLin(hex))), lin.get(hex));

/**
 * A small copy of a backdrop for molten to mirror. Best from the backdrop's onDrawn hook, which runs just after it has
 * drawn: copy() takes the picture then, on the GPU, nothing read back:
 *   const w = mirror(); obsidian(bg, { onDrawn: () => w.copy(bg) }); molten(orb, { world: w });
 * take() is for a hook that runs before the backdrop draws (onFrame): a WebGL canvas (every backdrop's) reads back blank
 * once its frame is on screen, so take() waits for the end of that frame's task (a microtask: after the backdrop has
 * drawn, before the screen shows it), and a frame the backdrop didn't draw again (blank, which it reads back to see)
 * leaves the last copy as it was:
 *   obsidian(bg, { onFrame: () => w.take(bg) });
 */
export function mirror(width = 320, height = 200) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const x = canvas.getContext('2d');
  let queued = false, sx = null;
  const m = {
    canvas, stamp: 0,
    copy(source) {
      x.clearRect(0, 0, width, height);
      try { x.drawImage(source, 0, 0, width, height); } catch { return; }
      m.stamp++;
    },
    take(source) {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (!sx) { const scratch = Object.assign(document.createElement('canvas'), { width, height }); sx = scratch.getContext('2d', { willReadFrequently: true }); }
        sx.clearRect(0, 0, width, height);
        try { sx.drawImage(source, 0, 0, width, height); } catch { return; }
        const d = sx.getImageData(0, 0, width, height).data;
        let seen = false;
        for (let i = 3; i < d.length; i += 64) if (d[i] && (d[i - 1] || d[i - 2] || d[i - 3])) { seen = true; break; }
        if (!seen) return;
        x.clearRect(0, 0, width, height); x.drawImage(sx.canvas, 0, 0); m.stamp++;
      });
    },
  };
  return m;
}

/** A voice that isn't there: syllables in words, words in phrases (0..1). */
export function speech(t) {
  const n = (x) => 0.5 + 0.5 * Math.sin(x) * Math.sin(x * 0.73 + 1.3);
  const syll = Math.pow(Math.abs(Math.sin(t * 9.5 + 1.7 * Math.sin(t * 2.3))), 1.4);
  const word = n(t * 2.1) > 0.32 ? 1 : 0.08;
  return Math.min(1, syll * word * (0.55 + 0.6 * n(t * 5.3)));
}

// The glyph agent in the stone's place, turned as far as the stone is: here spin is an angle, drawAgent's is a rate (it
// turns by t × (spin + think × 1.4)). At t = 0 no rate gives an angle: it is drawn as drawAgent has it then, unturned.
const standIn = (ctx, size, t, state) => drawAgent(ctx, size, t, t && state.spin != null ? { ...state, spin: state.spin / t - (state.think || 0) * 1.4 } : state);

export function drawMolten(ctx, size, t, state = {}) {
  const R = renderer();
  if (!R) return standIn(ctx, size, t, state);
  const { gl, held: { P, tex, sent } } = R, u = P.u;
  const theme = state.theme === 'light' ? 'light' : 'dark';
  const px = Math.max(16, Math.min(MAX, Math.round(size)));
  const blink = state.blink ?? (t % 4.1 < 0.12 ? 0.12 : 1 - (state.think || 0) * 0.45);
  gl.viewport(0, 0, px, px);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(P.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  const mirrored = state.world && state.world.canvas instanceof HTMLCanvasElement && 'stamp' in state.world;
  const world = (mirrored ? state.world.canvas : state.world) || null;
  if (mirrored) state = { ...state, worldStamp: state.world.stamp };
  if (world && (world !== sent.world || state.worldStamp === undefined || state.worldStamp !== sent.stamp)) {
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, world); sent.world = world; sent.stamp = state.worldStamp; } catch { sent.world = null; }
  }
  const f = (k, v) => u[k] && gl.uniform1f(u[k], v);
  gl.uniform2f(u.uRes, px, px);
  f('uFlow', state.flow ?? t + 40); f('uSpin', state.spin ?? t * 0.3); f('uTime', t); f('uBlink', blink);
  f('uThink', state.think || 0); f('uTalk', state.talk || 0); f('uAmp', state.amp ?? speech(t)); f('uGlad', state.glad ? 1 : 0);
  f('uEat', state.eat || 0); f('uLight', theme === 'light' ? 1 : 0); f('uHasWorld', world && sent.world ? 1 : 0);
  u.uWorld && gl.uniform1i(u.uWorld, 0);
  u.uLook && gl.uniform2f(u.uLook, state.look?.[0] || 0, state.look?.[1] || 0);
  u.uPaper && gl.uniform3fv(u.uPaper, L(PAPER[theme]));
  u.uAccent && gl.uniform3fv(u.uAccent, L(ACCENT[theme]));
  u.uWarm && gl.uniform3fv(u.uWarm, L(WARM[theme]));
  u.uStops && gl.uniform3fv(u.uStops, STOPS_LINEAR);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (gl.isContextLost()) return standIn(ctx, size, t, state); // lost while it drew: the canvas is blank
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(R.canvas, 0, MAX - px, px, px, 0, 0, size, size);
}

/**
 * A living molten agent in a canvas (sized by CSS). options: theme, world, fps (30).
 * set({ mood: 'idle' | 'thinking' | 'talking' | 'glad', theme, world, look, fps }) changes it; moods ease in, and its
 * bands flow faster while it thinks or talks. A `world` canvas is read again every frame.
 */
export function molten(canvas, options = {}) {
  let o = { theme: 'dark', fps: 30, mood: 'idle', ...options };
  const ctx = canvas.getContext('2d');
  const eased = { think: 0, talk: 0 };
  let raf = 0, last = -1, at = 0, flow = 40, spin = 0, stopped = false, frame = 0;
  const start = performance.now();
  function tick() {
    if (stopped) return;
    const fps = Number.isFinite(o.fps) ? Math.max(1, o.fps) : 30;
    const t = (performance.now() - start) / 1000, step = Math.floor(t * fps);
    if (step !== last) {
      last = step;
      const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const size = Math.min(w, h), dt = Math.min(1, t - at);
      at = t;
      const k = 1 - Math.pow(0.88, dt * 30);
      const goal = { think: o.mood === 'thinking' ? 1 : 0, talk: o.mood === 'talking' ? 1 : 0 };
      for (const key in eased) eased[key] += (goal[key] - eased[key]) * k;
      flow += dt * (1 + eased.think * 2.5 + eased.talk * 0.6);
      spin += dt * (0.3 + eased.think * 1.4);
      const look = o.look || [Math.sin(t * 0.7) * 0.12 * (1 - eased.think), Math.cos(t * 0.5) * 0.05];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(Math.round((w - size) / 2), Math.round((h - size) / 2));
      drawMolten(ctx, size, t, { theme: o.theme, think: eased.think, talk: eased.talk, glad: o.mood === 'glad', look, flow, spin, world: o.world, worldStamp: o.world && 'stamp' in o.world ? undefined : o.world ? ++frame : undefined });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  return {
    set(next) { for (const k in next || {}) if (next[k] !== undefined || k === 'world') o[k] = next[k]; },
    stop() { stopped = true; cancelAnimationFrame(raf); },
  };
}
