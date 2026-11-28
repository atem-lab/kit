// The agent: a slowly turning sphere of ASCII dots with two eyes and no mouth. Light glyphs only, so the face reads.
// Two ways to use it:
//
//   drawAgent(ctx, size, t, state)   draw one frame into a size × size square: everything it shows is in `state`, so a
//                                    page can drive it from anything (a scroll, a script). Pure: no clock, no loop.
//   agent(canvas, options)           a living one in a canvas sized by CSS: it turns, blinks, glances around by itself,
//                                    and `set({ mood })` changes what it does. stop() ends it.
//
// state (all optional):
//   theme  'dark' | 'light'                                                  'dark'
//   colors { front, mid, back, accent, eye }: the near dots, the side, the far side, a highlight, the eyes   (theme's)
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

const TILT = 0.38;
// The design's own units: a 1240 square, the sphere's radius 490, a glyph cell 40.
const UNIT = 1240, RADIUS = 490, GLYPH = 40, FONT = 33, EYE_UP = 24;

// Evenly spread points on a unit sphere (a Fibonacci lattice).
const POINTS = Array.from({ length: 1100 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 1100, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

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
  const a = t * (spin + think * 1.4), pulse = 1 + eat * 0.02 * Math.sin(t * 5);
  const eyes = [-1, 1].map((s) => ({ x: mid + (s * 0.3 + lx) * R, y: mid + ly * R - EYE_UP * k, rx: R * 0.125, ry: R * 0.215 }));
  ctx.clearRect(0, 0, size, size);
  for (const [px, py, pz] of POINTS) {
    const X = px * Math.cos(a) + pz * Math.sin(a), Z0 = -px * Math.sin(a) + pz * Math.cos(a);
    const Y = py * Math.cos(TILT) - Z0 * Math.sin(TILT), Z = py * Math.sin(TILT) + Z0 * Math.cos(TILT);
    const sx = mid + X * R * pulse, sy = mid - Y * R * pulse;
    // No dots where the eyes are, on the near side.
    if (Z > 0 && eyes.some((e) => Math.hypot((sx - e.x) / (e.rx * 1.6), (sy - e.y) / (e.ry * 1.4)) < 1)) continue;
    const rim = Math.hypot(X, Y);
    const wave = Math.max(eat * Math.max(0, Math.sin(rim * 9 + t * 7)) ** 6, talk * Math.max(0, Math.sin(Math.hypot(X - lx, Y + ly) * 8 - t * 6)) ** 6);
    const b = Z < 0 ? 0.14 + (Z + 1) * 0.14 : 0.3 + 0.7 * Math.max(0, X * -0.45 + Y * 0.5 + Z * 0.74);
    const row = (think > 0.3 && Math.abs(Math.sin(Y * 3 - t * 5)) < 0.22) || (wave > 0.4 && Z > -0.3) ? 3 : Z < 0 ? 2 : b > 0.72 ? 0 : 1;
    const col = Math.min(7, Math.max(1, Math.round(b * 7)));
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
 * A living agent in a canvas (sized by CSS). options: theme, colors, fps (30).
 * set({ mood: 'idle' | 'thinking' | 'talking' | 'glad', theme, colors, look }) changes it; moods ease in.
 */
export function agent(canvas, options = {}) {
  let o = { theme: 'dark', fps: 30, mood: 'idle', ...options };
  const ctx = canvas.getContext('2d');
  const eased = { think: 0, talk: 0, eat: 0 };
  let raf = 0, last = -1, stopped = false;
  const start = performance.now();
  if (document.fonts) document.fonts.load("700 33px 'JetBrains Mono'").then(resetAgentGlyphs);
  function tick() {
    if (stopped) return;
    const t = (performance.now() - start) / 1000, step = Math.floor(t * o.fps);
    if (step !== last) {
      last = step;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.max(1, Math.round(Math.min(canvas.clientWidth, canvas.clientHeight) * dpr));
      if (canvas.width !== size || canvas.height !== size) { canvas.width = size; canvas.height = size; }
      const goal = { think: o.mood === 'thinking' ? 1 : 0, talk: o.mood === 'talking' ? 1 : 0, eat: 0 };
      for (const key in eased) eased[key] += (goal[key] - eased[key]) * 0.12;
      // Left alone it glances around now and then.
      const look = o.look || [Math.sin(t * 0.7) * 0.12 * (1 - eased.think), Math.cos(t * 0.5) * 0.05];
      drawAgent(ctx, size, t, { theme: o.theme, colors: o.colors, think: eased.think, talk: eased.talk, eat: eased.eat, glad: o.mood === 'glad', look });
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  return {
    set(next) { o = { ...o, ...next }; },
    stop() { stopped = true; cancelAnimationFrame(raf); },
  };
}
