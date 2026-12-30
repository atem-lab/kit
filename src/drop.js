// The name's cursor taking its colour: from ink, a drop of the product's colours falls in and spreads, its edge folding as
// in water, until the cursor is the still picture again; and back to ink, the same the other way, quick. name.js's
// typeName is what calls it.
//
//   const d = drop(el);       // el: a .name (name.css). No context yet
//   d.go(false); d.go(true);  // to ink (340 ms), to its colour (1700 ms); asked on the way, it turns from where it is
//   d.stop();                 // at rest at once
//
// At rest the cursor is name.css's alone (its picture, or plain ink while `data-typing`): a canvas stands in its place only
// while it moves, so whatever fails here, the cursor is right. One small WebGL context, made at the first go, draws for
// every name on the page. Without one, or while the browser has taken it, the drop spreads round and soft on a 2D canvas.
import { products, faviconSvg } from './mark.js';

const W = 160, H = 320, INK = 340;
const VS = 'attribute vec2 a; varying vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }';
const FS = `precision highp float;
varying vec2 v; uniform sampler2D tex; uniform float p, t; uniform vec3 ink;
float h(vec2 q) { q = fract(q * vec2(123.34, 345.45)); q += dot(q, q + 34.345); return fract(q.x * q.y); }
float n(vec2 q) {
  vec2 i = floor(q), f = fract(q); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 q) { return .8 * n(q) + .2 * n(q * 1.9 + 7.1); }
vec3 pic(vec2 u) { u = 1. - abs(1. - mod(u, 2.)); return texture2D(tex, u).rgb; }
// Towards the ink through light (or shade), never through grey: the bright channels go first, so the hue stays till the end.
vec3 lit(vec3 c, float k) { return mix(c * exp(-k * (1.6 - c)), 1. - (1. - c) * exp(-k * (.3 + 1.3 * c)), step(.5, ink.r)); }
void main() {
  // y: 0 at the foot. w: the water, its slow folds folded once more.
  vec2 q = vec2(v.x, v.y * 2.);
  vec2 w = vec2(fbm(q * 1.5 + vec2(0., t * .55)), fbm(q * 1.5 + vec2(5.2, -t * .5))) - .5;
  w = vec2(fbm(q * 1.3 + w * 2.2 + vec2(t * .35, 1.7)), fbm(q * 1.3 + w * 2.2 + vec2(8.3, t * .3))) - .5;
  vec3 c = pic(v + w * vec2(1.5, 1.) * smoothstep(0., 1., 1. - p));
  // The drop falls in below the middle and grows; its edge is a fold of the water, not a circle.
  float e = p * 1.95, d = length(q - vec2(.5, .8) + w * .95 * min(1., e * 1.2));
  c = lit(c, 14. * smoothstep(e - .42, e + .12, d));
  gl_FragColor = vec4(mix(ink, c, smoothstep(0., .03, p)), 1.);
}`;

// Each product's picture, the cursor alone (8 × 16 of the favicon), as an image.
let pics = null;
const pictures = () => (pics ||= Object.fromEntries(Object.keys(products).map((p) => {
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(faviconSvg(p).replace('viewBox="0 0 16 16"', `width="${W}" height="${H}" viewBox="4 0 8 16" preserveAspectRatio="none"`));
  return [p, img];
})));

// The page's one context: { gl, u, tex }, null until asked for and after a loss, false where there is none to be had.
let gpu = null;
function water() {
  if (gpu && gpu.gl.isContextLost()) gpu = null;
  if (gpu !== null) return;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) { gpu = false; return; }
  const pr = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
  gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); // not asked after here: that would wait for the compiler
  gpu = { gl, pr, u: null, tex: {} };
}
// A frame of the drop: the canvas to copy from, or null (no context, or it can't).
function spread(product, img, p, t, ink) {
  if (!gpu || gpu.gl.isContextLost()) return null;
  const { gl, pr, tex } = gpu;
  try {
    if (!gpu.u) {
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw 0;
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gpu.u = Object.fromEntries(['p', 't', 'ink'].map((k) => [k, gl.getUniformLocation(pr, k)]));
    }
    if (!tex[product]) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H);
      gl.bindTexture(gl.TEXTURE_2D, tex[product] = gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex[product]);
    gl.uniform1f(gpu.u.p, p); gl.uniform1f(gpu.u.t, t); gl.uniform3f(gpu.u.ink, ...ink.map((v) => v / 255));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return gl.isContextLost() ? null : gl.canvas;
  } catch { if (!gl.isContextLost()) gpu = false; return null; }
}

/** The cursor of a `.name` between its ink and its colour. spread: ms for the colour to spread. */
export function drop(el, { spread: long = 1700 } = {}) {
  let cv = null, x = null, p = 1, to = 1, raf = 0, last = 0, t = 0, ink = [255, 255, 255];
  pictures(); // small, and ready by the first go
  const rest = () => { cancelAnimationFrame(raf); raf = 0; p = to; if (cv) cv.remove(); delete el.dataset.drop; };
  const draw = () => {
    const key = products[el.dataset.of] ? el.dataset.of : 'atem', img = pictures()[key];
    if (!img.naturalWidth) return false; // not there yet: the cursor changes at once
    const w = cv.width, h = cv.height, e = 1 - (1 - p) ** 1.6, from = spread(key, img, e, t, ink);
    x.drawImage(from || img, 0, 0, w, h);
    if (!from) {
      const g = x.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w * 2.2 * e + 1), rgb = ink.join();
      g.addColorStop(0, `rgba(${rgb},${1 - Math.min(1, e * 6)})`); g.addColorStop(0.45, `rgba(${rgb},${1 - Math.min(1, e * 1.6)})`); g.addColorStop(1, `rgba(${rgb},${e < 1 ? 1 : 0})`);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
    return true;
  };
  const step = (now) => {
    const dt = Math.max(0, Math.min(50, now - last)); last = now; t += dt / 1000;
    p = to ? Math.min(1, p + dt / long) : Math.max(0, p - dt / INK);
    if (p === to || !draw()) rest(); else raf = requestAnimationFrame(step);
  };
  return {
    /** To its colour (true) or to ink (false). */
    go(colour) {
      if (to === +colour) return;
      to = +colour; water();
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'drop'; cv.setAttribute('aria-hidden', 'true'); x = cv.getContext('2d'); }
      if (!raf) { t = Math.random() * 20; el.append(cv); el.dataset.drop = ''; }
      // The size and the ink, once: name.css has the canvas in the cursor's own place. The ink through a pixel, whatever
      // way its colour is written (oklch, color()).
      const k = Math.min(3, devicePixelRatio || 1), css = getComputedStyle(cv);
      cv.width = 1; cv.height = 1; x.fillStyle = getComputedStyle(el).color; x.fillRect(0, 0, 1, 1); ink = [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      cv.width = Math.max(1, Math.round(parseFloat(css.width) * k)) || 1; cv.height = Math.max(1, Math.round(parseFloat(css.height) * k)) || 1;
      last = performance.now();
      if (!draw()) rest(); else if (!raf) raf = requestAnimationFrame(step);
    },
    /** At rest at once, where it was going. */
    stop: rest,
  };
}
