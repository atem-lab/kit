// The agent: a slowly turning sphere of ASCII dots with two eyes and no mouth. Light glyphs only, so the face reads.
// Two ways to use it:
//
//   drawAgent(ctx, size, t, state)   draw one frame into a size × size square: everything it shows is in `state`, so a
//                                    page can drive it from anything (a scroll, a script). Pure: no clock, no loop.
//   agent(canvas, options)           a living one in a canvas sized by CSS: it turns, blinks, glances around by itself,
//                                    and `set({ mood })` changes what it does. stop() ends it. Out of view it rests.
//
// state (all optional):
//   theme  'dark' | 'light'                                                  'dark'
//   colors { front, mid, back, accent, eye }: the near dots, the side, the far side, a highlight, the eyes   (theme's)
//   angle  how far it has turned, in radians. Give it when spin or think changes as it goes: worked out from t, the
//          whole of the time gone by would turn at the new pace at once                          t × (spin + think × 1.4)
//   spin   radians per second at rest                                                           0.3
//   think  0..1: spins faster, a band of accent runs across it, the eyes narrow                  0
//   talk   0..1: rings of accent run out from the eyes                                          0
//   eat    0..1: rings run round the rim, it swells a little                                    0
//   glad   true: the eyes are ^ arcs                                                            false
//   look   [x, y]: where the face looks, about −0.3 … 0.3                                       [0, 0]
//   blink  0..1: how open the eyes are (default: a blink every 4.1 s, narrowed while thinking)  auto
import { colors as tokenColors } from './tokens.js';

export const AGENT_GLYPHS = ' .·:-=+*';
export const AGENT_THEMES = {
  dark: { front: '#f2f2f2', mid: '#9a9a9a', back: '#4d4d4d', accent: tokenColors.cyan, eye: '#ffffff' },
  light: { front: '#111111', mid: '#5c5c5c', back: '#b8b8b8', accent: '#0095ad', eye: '#111111' },
};

// ── The sphere's parts, for anyone drawing an agent of their own (North Star's mascot builds its moods on these).

/** How far the sphere leans toward the viewer, in radians. */
export const AGENT_TILT = 0.38;
/** n points spread evenly on a unit sphere (a Fibonacci lattice), each [x, y, z]. */
export function lattice(n) {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
}
/** Turned by `spin` round the upright axis, then tilted toward the viewer: (x, y, z) → [x, y, z] as seen (z > 0 near). */
export function projector(spin, tilt = AGENT_TILT) {
  const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
  return (x, y, z) => {
    const x1 = x * cs + z * sn, z1 = -x * sn + z * cs;
    return [x1, y * ct - z1 * st, y * st + z1 * ct];
  };
}
/** How bright a dot is (0..1), as seen: lit from the upper left, in front; the far side dim. */
export const shade = (x, y, z) => (z < 0 ? 0.14 + (z + 1) * 0.14 : 0.3 + Math.max(0, x * -0.45 + y * 0.5 + z * 0.74) * 0.7);
/** The glyph for a brightness, as an index into `glyphs` (never the blank first one). */
export const glyphIndex = (b, n = AGENT_GLYPHS.length) => Math.min(n - 1, Math.max(1, Math.round(b * (n - 1))));
/** Whether a dot at (x, y) falls in the clear margin round an eye { x, y, rx, ry }, so the eyes read. */
export const nearEye = (x, y, e, kx = 1.6, ky = 1.4) => Math.hypot((x - e.x) / (e.rx * kx), (y - e.y) / (e.ry * ky)) < 1;

// The design's own units: a 1240 square, the sphere's radius 490, a glyph cell 40.
const UNIT = 1240, RADIUS = 490, GLYPH = 40, FONT = 33, EYE_UP = 24;
const POINTS = lattice(1100);

// One atlas per set of colours and cell size: rows front, mid, back, accent; columns the glyphs.
const atlases = new Map();
function atlas(c, cell) {
  const key = `${c.front}|${c.mid}|${c.back}|${c.accent}|${cell}`;
  let a = atlases.get(key);
  if (a) return a;
  a = document.createElement('canvas');
  a.width = cell * AGENT_GLYPHS.length; a.height = cell * 4;
  const x = a.getContext('2d');
  x.font = `700 ${Math.round((cell * FONT) / GLYPH)}px 'JetBrains Mono', monospace`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  [c.front, c.mid, c.back, c.accent].forEach((col, r) => {
    x.fillStyle = col;
    [...AGENT_GLYPHS].forEach((g, i) => x.fillText(g, i * cell + cell / 2, r * cell + cell / 2 + cell / 40));
  });
  if (atlases.size > 16) atlases.clear();
  atlases.set(key, a);
  return a;
}
/** Forget the drawn glyphs, e.g. once the font has loaded. */
export const resetAgentGlyphs = () => atlases.clear();

export function drawAgent(ctx, size, t, state = {}) {
  const { theme = 'dark', spin = 0.3, think = 0, talk = 0, eat = 0, glad = false, look = [0, 0] } = state;
  const c = { ...(AGENT_THEMES[theme] || AGENT_THEMES.dark), ...(state.colors || {}) };
  const k = size / UNIT, R = RADIUS * k, mid = size / 2, cell = Math.max(4, Math.round(GLYPH * k));
  const A = atlas(c, cell);
  const [lx, ly] = look;
  const blink = state.blink ?? (t % 4.1 < 0.12 ? 0.12 : 1 - think * 0.45);
  const a = state.angle ?? t * (spin + think * 1.4), pulse = 1 + eat * 0.02 * Math.sin(t * 5);
  const eyes = [-1, 1].map((s) => ({ x: mid + (s * 0.3 + lx) * R, y: mid + ly * R - EYE_UP * k, rx: R * 0.125, ry: R * 0.215 }));
  ctx.clearRect(0, 0, size, size);
  const seen = projector(a);
  for (const [px, py, pz] of POINTS) {
    const [X, Y, Z] = seen(px, py, pz);
    const sx = mid + X * R * pulse, sy = mid - Y * R * pulse;
    // No dots where the eyes are, on the near side.
    if (Z > 0 && eyes.some((e) => nearEye(sx, sy, e))) continue;
    const rim = Math.hypot(X, Y);
    const wave = Math.max(eat * Math.max(0, Math.sin(rim * 9 + t * 7)) ** 6, talk * Math.max(0, Math.sin(Math.hypot(X - lx, Y + ly) * 8 - t * 6)) ** 6);
    const b = shade(X, Y, Z);
    const row = (think > 0.3 && Math.abs(Math.sin(Y * 3 - t * 5)) < 0.22) || (wave > 0.4 && Z > -0.3) ? 3 : Z < 0 ? 2 : b > 0.72 ? 0 : 1;
    const col = glyphIndex(b);
    ctx.drawImage(A, col * cell, row * cell, cell, cell, sx - cell / 2, sy - cell / 2, cell, cell);
  }
  ctx.fillStyle = ctx.strokeStyle = c.eye; ctx.lineCap = ctx.lineJoin = 'round';
  for (const e of eyes) {
    if (glad) {
      ctx.lineWidth = R * 0.075; ctx.beginPath();
      ctx.moveTo(e.x - e.rx * 1.05, e.y + e.ry * 0.35); ctx.lineTo(e.x, e.y - e.ry * 0.45); ctx.lineTo(e.x + e.rx * 1.05, e.y + e.ry * 0.35);
      ctx.stroke(); continue;
    }
    const h = e.ry * 2 * blink * (1 + eat * 0.12);
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(e.x - e.rx, e.y - h / 2, e.rx * 2, h, Math.min(e.rx, h / 2) * 0.64) : ctx.rect(e.x - e.rx, e.y - h / 2, e.rx * 2, h);
    ctx.fill();
  }
}

/**
 * The frames of a living one (agent, molten): draw() in each, none asked for while its canvas is out of view. It goes
 * on by itself 300 px before the canvas comes in. A canvas with no box (not in the page, or display: none) goes on, as
 * does any before the browser has said where it is, or where it can't say. Returns stop().
 */
export function whileSeen(canvas, draw) {
  let raf = 0, away = false, stopped = false, seen = null;
  const ask = () => { if (!raf && !away && !stopped) raf = requestAnimationFrame(run); };
  const run = () => { raf = 0; if (away) return; draw(); ask(); };
  if (typeof IntersectionObserver !== 'undefined') {
    seen = new IntersectionObserver((told) => {
      const e = told[told.length - 1];
      away = !e.isIntersecting && e.boundingClientRect.width > 0;
      ask();
    }, { rootMargin: '300px', scrollMargin: '300px' });
    seen.observe(canvas);
  }
  ask();
  return () => { stopped = true; cancelAnimationFrame(raf); if (seen) seen.disconnect(); };
}

/**
 * What a living one is (agent, molten), whatever draws it: `fps` steps a second in a canvas sized by CSS (it sits in
 * the middle, as big as the box's shorter side; in the page with no box, display: none, nothing is drawn), its moods eased, its glances. draw(ctx,
 * size, now, options) draws a step: now { t, think, talk, angle, flow, glad, look }. The turn and the flow are the
 * time gone by, faster while it thinks or talks, so a mood changes how fast it turns from now on, not where it is.
 */
export function living(canvas, options, draw) {
  const o = { theme: 'dark', fps: 30, mood: 'idle', ...options };
  const ctx = canvas.getContext('2d'), start = performance.now(), RATE = -30 * Math.log(0.88);
  let last = -1, at = 0, think = 0, talk = 0, thought = 0, talked = 0;
  const stop = whileSeen(canvas, () => {
    const fps = Number.isFinite(o.fps) ? Math.max(1, o.fps) : 30;
    const t = (performance.now() - start) / 1000, step = Math.floor(t * fps);
    if (step === last || (canvas.isConnected && !canvas.clientWidth)) return;
    last = step;
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // Moods ease by time (12 % a 30th of a second), whatever the fps; one set out of view has arrived by the return.
    // thought, talked: the seconds spent in each, summed exactly over the step, so the steps' length doesn't show.
    const dt = t - at, k = 1 - Math.exp(-RATE * dt), thinks = o.mood === 'thinking' ? 1 : 0, talks = o.mood === 'talking' ? 1 : 0;
    at = t;
    thought += thinks * dt + ((think - thinks) * k) / RATE; talked += talks * dt + ((talk - talks) * k) / RATE;
    think += (thinks - think) * k; talk += (talks - talk) * k;
    // Left alone it glances around now and then.
    const look = o.look || [Math.sin(t * 0.7) * 0.12 * (1 - think), Math.cos(t * 0.5) * 0.05], size = Math.min(w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.translate(Math.round((w - size) / 2), Math.round((h - size) / 2));
    draw(ctx, size, { t, think, talk, angle: t * 0.3 + thought * 1.4, flow: 40 + t + thought * 2.5 + talked * 0.6, glad: o.mood === 'glad', look }, o);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  });
  return {
    // (undefined leaves an option as it is; a world, molten's, can be let go of so)
    set(next) { for (const k in next || {}) if (next[k] !== undefined || k === 'world') o[k] = next[k]; },
    stop,
  };
}

/**
 * A living agent in a canvas (sized by CSS). options: theme, colors, fps (30).
 * set({ mood: 'idle' | 'thinking' | 'talking' | 'glad', theme, colors, look, fps }) changes it; thinking and talking
 * ease in, glad is there at once. Out of view it asks for no frames; it comes back as it would be by then.
 */
export function agent(canvas, options = {}) {
  if (document.fonts) document.fonts.load("700 33px 'JetBrains Mono'").then(resetAgentGlyphs, () => {});
  return living(canvas, options, (ctx, size, now, o) => drawAgent(ctx, size, now.t, { ...now, theme: o.theme, colors: o.colors }));
}
