// The field: ATEM's flowing pattern, the one source for everything drawn from it. It is the *what* (at each point and
// moment: a colour, and how much ink); what draws it is apart: the ASCII backdrop prints it as glyphs (backdrop.js),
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
  const loop = [...colors].map(hexLin).filter(Boolean);
  if (!loop.length) return STOPS_LINEAR;
  loop.push(loop[0]);
  if (loop.length <= MAX_STOPS) return new Float32Array(loop.flat());
  const out = [];
  for (let i = 0; i < MAX_STOPS; i++) {
    const x = (i / (MAX_STOPS - 1)) * (loop.length - 1), k = Math.min(loop.length - 2, Math.floor(x)), f = x - k;
    for (let c = 0; c < 3; c++) out.push(loop[k][c] + (loop[k + 1][c] - loop[k][c]) * f);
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

// Compile and link a program from the quad vertex shader and a fragment shader; its uniforms by name.
export function program(gl, fs, vs = QUAD_VS) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'the shader did not compile (is the WebGL context lost?)');
    gl.attachShader(p, s);
    gl.deleteShader(s); // freed with the program
  }
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'the program did not link');
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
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
