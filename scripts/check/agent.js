// The agent, and molten.
import { away, check, context, frames, fresh, lit, read, same, shots, sleep } from './page.js';
import { drawAgent } from '../../src/agent.js';

// The agent, in each theme.
for (const theme of ['dark', 'light']) {
  await check(`agent draws, ${theme}`, () => {
    // It draws on a clear canvas, over whatever the page is: put it on the theme's background to look at it.
    const cv = document.createElement('canvas'); cv.width = cv.height = 310;
    drawAgent(cv.getContext('2d'), 310, 12, { theme, think: 0.5 });
    const page = document.createElement('canvas'); page.width = page.height = 310;
    const x = page.getContext('2d');
    x.fillStyle = theme === 'dark' ? '#000' : '#f3f3f3'; x.fillRect(0, 0, 310, 310); x.drawImage(cv, 0, 0);
    const { data, url } = read(page);
    shots[`agent-${theme}.png`] = url.split(',')[1];
    const share = away(data, theme === 'dark' ? [0, 0, 0] : [243, 243, 243]);
    return share > 0.05 && share < 0.8 ? true : `drawn on ${(share * 100).toFixed(1)}%`;
  });
}

// A living agent in a box that isn't square sits in its middle, round.
await check('agent: in a box that is not square', async () => {
  const { agent } = await import('../../src/agent.js');
  const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:300px;height:150px'; document.body.append(cv);
  const a = agent(cv, {}); await frames(3);
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  a.stop(); cv.remove();
  let x0 = cv.width, x1 = 0, y0 = cv.height, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0, h = y1 - y0, centre = (x0 + x1) / 2 / cv.width;
  return cv.width === 2 * cv.height && Math.abs(w - h) < h * 0.15 && Math.abs(centre - 0.5) < 0.05 ? true : `canvas ${cv.width}×${cv.height}, drawn ${w}×${h} at ${centre.toFixed(2)}`;
});

// Molten, in each theme: round, its eyes white, its body dark (a stone, not a glow).
for (const theme of ['dark', 'light']) {
  await check(`molten draws, ${theme}`, async () => {
    const { drawMolten } = await import('../../src/molten.js');
    const cv = document.createElement('canvas'); cv.width = cv.height = 310;
    drawMolten(cv.getContext('2d'), 310, 12, { theme, look: [0, 0] });
    const page = document.createElement('canvas'); page.width = page.height = 310;
    const x = page.getContext('2d');
    x.fillStyle = theme === 'dark' ? '#000' : '#f3f3f3'; x.fillRect(0, 0, 310, 310); x.drawImage(cv, 0, 0);
    const { data, url } = read(page);
    shots[`molten-${theme}.png`] = url.split(',')[1];
    const at = (px, py) => { const i = (py * 310 + px) * 4; return [data[i], data[i + 1], data[i + 2]]; };
    // The left eye (x 0.5 − 0.3 × 0.395, a little above the middle) white; the body under the eyes dark; a corner the page.
    const eye = at(Math.round(155 - 0.3 * 0.3952 * 310), Math.round(155 - 0.049 * 0.3952 * 310));
    const body = at(155, Math.round(155 + 0.5 * 0.3952 * 310));
    const corner = at(4, 4), paper = theme === 'dark' ? 0 : 243;
    const ok = eye.every((v) => v > 230) && Math.max(...body) < 120 && corner.every((v) => Math.abs(v - paper) < 4);
    return ok ? true : `eye ${eye}, body ${body}, corner ${corner}`;
  });
}
// It mirrors the world it is given, and the same picture isn't sent again while the stamp holds.
await check('molten: mirrors its world, and keeps a picture while worldStamp holds', async () => {
  const { drawMolten } = await import('../../src/molten.js');
  const draw = (state) => { const c = document.createElement('canvas'); c.width = c.height = 200; drawMolten(c.getContext('2d'), 200, 3, state); return c.getContext('2d').getImageData(0, 0, 200, 200).data; };
  const world = document.createElement('canvas'); world.width = 64; world.height = 40;
  const wx = world.getContext('2d'); wx.fillStyle = '#ffffff'; wx.fillRect(0, 0, 64, 40);
  const bare = draw({}), lit = draw({ world, worldStamp: 1 });
  let brighter = 0; for (let i = 0; i < bare.length; i += 4) brighter += lit[i] - bare[i];
  const protos = [WebGLRenderingContext.prototype, window.WebGL2RenderingContext && WebGL2RenderingContext.prototype].filter(Boolean);
  const was = protos.map((p) => p.texImage2D); let sent = 0;
  protos.forEach((p, i) => { p.texImage2D = function (...a) { if (a.at(-1) === world) sent++; return was[i].apply(this, a); }; });
  try { draw({ world, worldStamp: 1 }); draw({ world, worldStamp: 1 }); draw({ world, worldStamp: 2 }); } finally { protos.forEach((p, i) => { p.texImage2D = was[i]; }); }
  return brighter > 200 * 200 * 2 && sent === 1 ? true : `a white world brightened it by ${brighter}; sent ${sent} times for stamps 1, 1, 2`;
});
// A molten.js of its own, loaded apart from the page's (which the other checks draw with), its context caught at its first
// draw. draw(state, t) gives the picture; glyphs(state, t) the agent's that stands in for it.
const apart = async (name) => {
  const { drawMolten } = await import(`../../src/molten.js?${name}`);
  const pixels = (f, state, t = 3) => { const c = document.createElement('canvas'); c.width = c.height = 200; f(c.getContext('2d'), 200, t, state); return c.getContext('2d').getImageData(0, 0, 200, 200).data; };
  const E = HTMLCanvasElement.prototype, get = E.getContext, gls = [];
  let ext = null;
  E.getContext = function (kind, ...a) { const gl = get.call(this, kind, ...a); if (kind === 'webgl' && gl && !gls.includes(gl)) { gls.push(gl); ext = gl.getExtension('WEBGL_lose_context'); } return gl; };
  return {
    gls, draw: (state, t) => pixels(drawMolten, state, t), glyphs: (state, t) => pixels(drawAgent, state, t),
    lose: () => ext.loseContext(), restore: async () => { ext.restoreContext(); await sleep(50); },
    // Its context is let go (Chrome keeps 16 a page).
    end() { E.getContext = get; if (ext && !gls[0].isContextLost()) ext.loseContext(); },
  };
};
// A lost context takes the stone with it: the glyph agent is drawn till it is back, then the stone again, its world too.
await check('molten: a lost GPU context draws the glyph agent, and the stone and its world when it comes back', async () => {
  const world = document.createElement('canvas'); world.width = 64; world.height = 40;
  const wx = world.getContext('2d'); wx.fillStyle = '#ffffff'; wx.fillRect(0, 0, 64, 40);
  const state = { world, worldStamp: 1 }, m = await apart('lost');
  try {
    const bare = m.draw({}), before = m.draw(state), glyphs = m.glyphs(state);
    if (!m.gls.length) return 'no WebGL to test with';
    if (same(before, glyphs) || same(before, bare)) return 'the stone was not drawn, or not its world';
    m.lose(); const at = m.draw(state);          // before the browser has said it is lost
    await sleep(50); const meanwhile = m.draw(state);
    await m.restore(); const after = m.draw(state);
    const out = [];
    if (!same(at, glyphs)) out.push(`just lost: not the glyph agent (drawn on ${away(at, [0, 0, 0])})`);
    if (!same(meanwhile, glyphs)) out.push(`lost: not the glyph agent (drawn on ${away(meanwhile, [0, 0, 0])})`);
    if (!same(after, before)) out.push(`back: ${same(after, glyphs) ? 'still the glyph agent' : same(after, bare) ? 'without its world' : `another picture (drawn on ${away(after, [0, 0, 0])})`}`);
    if (m.gls.length !== 1) out.push(`${m.gls.length} WebGL contexts`);
    return out.length ? out.join('; ') : true;
  } finally { m.end(); }
});
// Standing in for the stone, the glyph agent is turned as far as the stone was, however long the page has been open. (An
// open eye, and think under 0.3, where no bands run: only the angle depends on t.)
await check('molten: the glyph agent in its place stands at the angle asked for, at any t', async () => {
  const m = await apart('angle'), state = { think: 0.2, blink: 1, look: [0, 0] }, angle = 1.2, out = [];
  try {
    m.draw({});
    if (!m.gls.length) return 'no WebGL to test with';
    const want = m.glyphs({ ...state, angle }, 1);
    if (same(want, m.glyphs({ ...state, angle: angle + 0.05 }, 1))) return 'a turn does not show';
    m.lose(); await sleep(50);
    for (const t of [0, 7, 5000]) if (!same(m.draw({ ...state, angle }, t), want)) out.push(`t ${t}: another angle`);
    if (!same(m.draw(state, 7), m.glyphs({ ...state, angle: 7 * 0.3 }, 7))) out.push('no angle given: not the stone\'s own');
  } finally { m.end(); }
  return out.length ? out.join('; ') : true;
});
// A mood changes how fast it turns from then on, never where it is: however long the page has been open, no step of a
// living one turns more than its fastest pace (1.7 rad a second), and out of view it comes to the same angle.
await check('agent: a mood never whirls it, however long the page has been open', async () => {
  const { living } = await import('../../src/agent.js'), real = performance.now, seen = [], cv = fresh();
  let now = real.call(performance); performance.now = () => now;
  let one;
  const at = [];
  try {
    one = living(cv, {}, (ctx, size, n) => { seen.push(n.angle); at.push(n.t); });
    const run = async (n, ms) => { for (let k = 0; k < n; k++) { now += ms; await frames(1, 0); } };
    await run(1, 40); now += 3600e3; await run(1, 40); // an hour open
    const from = seen.length;
    one.set({ mood: 'thinking' }); await run(40, 40); one.set({ mood: 'idle' }); await run(40, 40);
    const fast = Math.max(...seen.slice(from).map((a, k) => (a - seen[from + k - 1]) / (at[from + k] - at[from + k - 1])));
    const back = Math.min(...seen.slice(from).map((a, k) => a - seen[from + k - 1]));
    return fast < 1.71 && fast > 1.3 && back > 0 ? true : `the fastest ${fast.toFixed(2)} rad a second, the slowest step ${back.toFixed(3)}`;
  } finally { performance.now = real; if (one) one.stop(); cv.remove(); }
});
await check('agent: with no box it draws nothing, and draws again once it has one', async () => {
  const { living } = await import('../../src/agent.js'), cv = fresh(); let n = 0;
  cv.style.display = 'none';
  const one = living(cv, { fps: 1000 }, () => { n++; });
  await frames(4); const none = n; cv.style.display = ''; await frames(4); one.stop(); cv.remove();
  return none === 0 && n > 0 ? true : `${none} drawn without a box, ${n} with`;
});
// Lost while its shader compiles, or its picture is being drawn, is no failure: nothing is reported, and it draws once
// the context is back. A shader that can't compile is one: said once, the glyph agent from then on.
await check('molten: a context lost as it builds or draws is not a failure; a shader that can\'t compile is, said once', async () => {
  const P = WebGLRenderingContext.prototype, out = [], errors = [];
  const quiet = (e) => { errors.push(e.message); e.preventDefault(); };
  addEventListener('error', quiet);
  try {
    for (const k of ['compileShader', 'linkProgram', 'getActiveUniform', 'drawArrays']) {
      const m = await apart(k), real = P[k], glyphs = m.glyphs({});
      try {
        P[k] = function (...a) { P[k] = real; m.lose(); return real.apply(this, a); };
        if (!same(m.draw({}), glyphs)) out.push(`lost at ${k}: not the glyph agent`);
        await sleep(50); await m.restore();
        const back = m.draw({});
        if (same(back, glyphs) || away(back, [0, 0, 0]) < 0.01) out.push(`lost at ${k}: no stone once back`);
      } finally { P[k] = real; m.end(); }
    }
    if (errors.length) out.push(`reported: ${errors.join(', ')}`);
    errors.length = 0;
    const m = await apart('broken'), real = P.shaderSource, glyphs = m.glyphs({});
    P.shaderSource = function (s, src) { return real.call(this, s, `${src}\nnot GLSL`); };
    try { for (let k = 0; k < 2; k++) if (!same(m.draw({}), glyphs)) out.push('a broken shader: not the glyph agent'); } finally { P.shaderSource = real; m.end(); }
    await sleep(50);
    if (errors.length !== 1) out.push(`a broken shader reported ${errors.length} times`);
  } finally { removeEventListener('error', quiet); }
  return out.length ? out.join('; ') : true;
});
// A mirror of a backdrop: taken in its onFrame hook it holds the picture (the canvas itself reads back blank later).
await check('molten: mirror() copies a backdrop as it draws', async () => {
  const { mirror } = await import('../../src/molten.js'), { obsidian } = await import('../../src/obsidian.js');
  const w = mirror(64, 40), cv = fresh(), o = obsidian(cv, { onFrame: () => w.take(cv) });
  await frames(4); o.stop(); cv.remove();
  const d = w.canvas.getContext('2d').getImageData(0, 0, 64, 40).data;
  let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
  return w.stamp >= 1 && (lit > 0 || !o.webgl) ? true : `stamp ${w.stamp}, lit ${lit} of ${64 * 40}`;
});
// From onDrawn (just after the backdrop drew) the mirror copies on the GPU: nothing is read back to the processor.
await check('molten: mirror().copy() from onDrawn copies a backdrop, reading nothing back', async () => {
  const { mirror } = await import('../../src/molten.js'), { obsidian } = await import('../../src/obsidian.js');
  const P = CanvasRenderingContext2D.prototype, get = P.getImageData;
  let reads = 0, w, o, cv;
  P.getImageData = function (...a) { reads++; return get.apply(this, a); };
  try {
    w = mirror(64, 40); cv = fresh(); o = obsidian(cv, { onDrawn: () => w.copy(cv) });
    await frames(4);
  } finally { P.getImageData = get; }
  o.stop(); cv.remove();
  const d = w.canvas.getContext('2d').getImageData(0, 0, 64, 40).data;
  let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
  return w.stamp >= 1 && reads === 0 && (lit > 0 || !o.webgl) ? true : `stamp ${w.stamp}, ${reads} reads back, lit ${lit} of ${64 * 40}`;
});
// A living one in a box that isn't square sits in its middle, round, and takes a mood.
await check('molten: in a box that is not square', async () => {
  const { molten } = await import('../../src/molten.js');
  const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:300px;height:150px'; document.body.append(cv);
  const m = molten(cv, { mood: 'thinking' }); await frames(3);
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  m.set({ mood: 'glad' }); m.stop(); cv.remove();
  let x0 = cv.width, x1 = 0, y0 = cv.height, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0, h = y1 - y0, centre = (x0 + x1) / 2 / cv.width;
  return cv.width === 2 * cv.height && Math.abs(w - h) < h * 0.1 && Math.abs(centre - 0.5) < 0.03 ? true : `canvas ${cv.width}×${cv.height}, drawn ${w}×${h} at ${centre.toFixed(2)}`;
});
