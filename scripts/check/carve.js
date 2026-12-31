// Carve.
import { MIN, away, check, context, frames, fresh, gone, lit, queue, read, rgb, same, shots, sleep } from './page.js';
import { ascii, THEMES } from '../../src/ascii.js';

// Carve: glyphs in both themes; its stone is obsidian's to the pixel (so a page hands the field on without a seam);
// a sweep ends where it said; the front reaches every corner; stop() takes away what it put in the page.
{
  const { carve } = await import('../../src/carve.js');
  const { obsidian } = await import('../../src/obsidian.js');
  const until = async (f, n = 200) => { for (let k = 0; k < n && !f(); k++) await frames(1); return f(); };
  for (const theme of ['dark', 'light']) {
    await check(`carve draws glyphs, ${theme}`, async () => {
      const cv = fresh(), c = carve(cv, { theme, paused: true });
      let share = 0, url = '';
      for (const t of [31, 64, 100, 140]) { c.frame(t); const r = read(cv); share = away(r.data, rgb(THEMES[theme].background)); url = r.url; if (share > MIN) break; }
      const webgl = c.webgl; c.stop(); cv.remove();
      shots[`carve-${theme}.png`] = url.split(',')[1];
      return webgl && share > MIN ? true : `webgl ${webgl}, glyphs on ${(share * 100).toFixed(2)}% of the picture`;
    });
  }
  await check('carve: its stone is the obsidian backdrop, pixel for pixel', async () => {
    const a = fresh(), b = fresh();
    const c = carve(a, { face: 'stone', paused: true }), o = obsidian(b, { paused: true });
    c.frame(64); const x = read(a).data; o.frame(64); const y = read(b).data;
    c.stop(); o.stop(); a.remove(); b.remove();
    let worst = 0;
    for (let i = 0; i < x.length; i++) worst = Math.max(worst, Math.abs(x[i] - y[i]));
    return away(y, [0, 0, 0]) > MIN && worst <= 1 ? true : `differs by up to ${worst} (light on ${(away(y, [0, 0, 0]) * 100).toFixed(2)}%)`;
  });
  await check('carve: a sweep ends at its face, with live followed', async () => {
    const cv = fresh(), c = carve(cv, { face: 'stone', live: 0 });
    let kept = false;
    c.sweep({ x: 10, y: 10, to: 'glyphs', duration: 0.1 }).then(() => (kept = true));
    await until(() => kept);
    const one = c.options;
    kept = false;
    c.sweep({ to: 'stone', duration: 0.1 }).then(() => (kept = true));
    await until(() => kept);
    const two = c.options; c.stop(); cv.remove();
    return one.face === 'glyphs' && one.live === 1 && two.face === 'stone' && two.live === 0 ? true : `after the sweeps: ${one.face} ${one.live}, ${two.face} ${two.live}`;
  });
  // Nothing drawn at a sweep's edge (the user, 2026-12-06): no squares, no cyan ring; the wave, a clean circle, is the default.
  await check('carve: a sweep\'s edge is the wave alone; no other edge, no squares', async () => {
    const { SWEEP } = await import('../../src/carve.js');
    const src = await (await fetch('../src/carve.js')).text();
    const cv = fresh(), c = carve(cv), opts = c.options; c.stop(); cv.remove();
    const left = ['edge' in SWEEP && 'SWEEP.edge', 'square' in opts && 'a square option', /'melt'|uEdgeMode|EDGES/.test(src) && 'the melt edge'].filter(Boolean);
    return left.length ? `still: ${left.join(', ')}` : true;
  });
  // An outside clock is used as it is; pace() is what carve's own clock runs at, so a page can keep it (North Star, 2026-12-14).
  await check('carve: pace() is the pace of its own clock', async () => {
    const { pace } = await import('../../src/carve.js');
    const cv = fresh(), c = carve(cv), real = performance.now;
    let fake = real.call(performance), a, b;
    try {
      performance.now = () => fake;
      const second = async () => { for (let k = 0; k < 60; k++) { fake += 1000 / 60; await frames(1); } };
      await second(); a = c.time; await second(); await second(); b = c.time;
    } finally { performance.now = real; c.stop(); cv.remove(); }
    const rate = (b - a) / 2, want = pace(1), ends = Math.abs(pace(1) - 1.3) < 1e-9 && Math.abs(pace(0) - 0.57) < 1e-9;
    return ends && Math.abs(rate - want) < 0.05 ? true : `own clock ${rate.toFixed(3)} a second, pace() ${want}, pace(0) ${pace(0)}`;
  });
  await check('carve: a sweep draws no colour of its own at its front (no cyan ring)', async () => {
    const src = await (await fetch('../src/carve.js')).text();
    const own = ['#2de2e6', '#0095ad', 'uEdge;', 'ring ='].filter((x) => src.includes(x));
    return own.length ? `carve.js still has ${own.join(', ')}` : true;
  });
  // Per px work that is the same for every px: at the stone's face carve doesn't work out the glyphs, and obsidian's
  // background is in sRGB once a frame, not once a px.
  await check('carve and obsidian: no per-px work that is the same for every px', async () => {
    const c = await (await fetch('../src/carve.js')).text(), o = await (await fetch('../src/obsidian.js')).text();
    const out = [];
    if (!/if \(uMode > 1\.5\) col = texture2D\(uStone[^;]*;\s*else if \(uField > 0\.5\) col = glyphAt\(/.test(c)) out.push('carve works out the glyphs at the stone\'s face');
    if (o.includes('toSrgb(min(uPaper')) out.push('obsidian works out its background in sRGB once a px');
    return out.length ? out.join('; ') : true;
  });
  await check('carve: the front reaches the farthest corner by the end', async () => {
    const cv = fresh(), c = carve(cv);
    const W = cv.clientWidth, H = cv.clientHeight, r = c.front(5, 5, 1), r0 = c.front(5, 5, 0);
    c.stop(); cv.remove();
    return r >= Math.hypot(W - 5, H - 5) && r0 < r / 10 ? true : `radius ${r0} → ${r} for a corner ${Math.hypot(W - 5, H - 5)} away`;
  });
  await check('carve: its clock starts where it is told, and it puts no canvas of its own in the page', async () => {
    const before = document.querySelectorAll('canvas').length;
    const cv = fresh(), c = carve(cv, { start: 500 });
    await frames(3);
    const t = c.time, inside = document.querySelectorAll('canvas').length;
    c.stop(); cv.remove();
    const after = document.querySelectorAll('canvas').length;
    return t >= 500 && t < 501 && inside === before + 1 && after === before ? true : `time ${t}; canvases ${before} → ${inside} → ${after}`;
  });
  await check('carve: a canvas goes on after it, and it after obsidian', async () => {
    const cv = fresh();
    const o = obsidian(cv, { paused: true }); o.frame(64); o.stop();
    const c = carve(cv, { paused: true }); let share = 0;
    for (const t of [31, 64, 100]) { c.frame(t); share = away(read(cv).data, [0, 0, 0]); if (share > MIN) break; }
    const ok1 = c.webgl && share > MIN; c.stop();
    const o2 = obsidian(cv, { paused: true }); o2.frame(64); const ok2 = o2.webgl && away(read(cv).data, [0, 0, 0]) > MIN; o2.stop(); cv.remove();
    return ok1 && ok2 ? true : `carve after obsidian ${ok1}, obsidian after carve ${ok2}`;
  });
  await check('carve: a sweep tells step its share each frame and 1 at its end; a slow frame slows it, never skips', async () => {
    const cv = fresh(), c = carve(cv, { face: 'stone', live: 0 });
    await frames(2);
    const told = []; let kept = false;
    c.sweep({ x: 10, y: 10, to: 'glyphs', duration: 1, step: (k) => told.push(k) }).then(() => (kept = true));
    await frames(3);
    const before = told.at(-1) ?? 0; await sleep(400); // no frame for 400 ms (frames are pumped by hand here)
    await frames(1);
    const jump = told.at(-1) - before;
    c.sweep({ to: 'stone', duration: 5 }); // the first gives way: told 1
    await until(() => kept);
    c.stop(); cv.remove();
    const rising = told.every((k, i) => i === 0 || k >= told[i - 1]);
    return rising && told.at(-1) === 1 && jump > 0 && jump <= 0.06 ? true : `told ${told.map((k) => k.toFixed(3)).join(' ')}; the slow frame moved it ${jump}`;
  });
  await check('carve: between the field\'s steps a sweep draws only the glyphs again', async () => {
    const cv = fresh(), c = carve(cv, { face: 'stone', paused: true });
    await frames(3);
    let draws = 0;
    const P = WebGLRenderingContext.prototype, was = P.drawArrays;
    P.drawArrays = function (...a) { draws++; return was.apply(this, a); };
    let drawn = 0;
    try { c.sweep({ x: 10, y: 10, duration: 0.5, step: () => drawn++ }); await frames(6); } finally { P.drawArrays = was; }
    const told = drawn; // (stop() ends the sweep: told 1 then, with nothing drawn)
    c.stop(); cv.remove();
    drawn = told;
    return drawn >= 4 && draws === drawn ? true : `${drawn} frames of the sweep drew ${draws} times (one each: the glyphs)`;
  });
  // Obsidian and the ASCII backdrop draw in carve's own context, into pictures carve reads as they are: one WebGL
  // context, not three, and nothing copied from a canvas to the GPU at a step (it was 37 MB a step at 2880 × 1626).
  await check('carve: one WebGL context; a step copies no canvas to the GPU', async () => {
    const C = HTMLCanvasElement.prototype, get = C.getContext, contexts = new Set();
    C.getContext = function (kind, ...a) { if (/webgl/.test(kind)) contexts.add(this); return get.call(this, kind, ...a); };
    const protos = [WebGLRenderingContext.prototype, window.WebGL2RenderingContext && WebGL2RenderingContext.prototype].filter(Boolean);
    const was = protos.map((p) => p.texImage2D);
    let uploads = 0, cv, c, share = 0;
    protos.forEach((p, i) => { p.texImage2D = function (...a) { if (a.at(-1) instanceof HTMLCanvasElement) uploads++; return was[i].apply(this, a); }; });
    try {
      cv = fresh(); c = carve(cv, { start: 64 });
      for (let k = 0; k < 20 && share <= MIN; k++) { await frames(1); share = away(read(cv).data, [0, 0, 0]); }
      uploads = 0; // the glyphs' own picture (a 2D canvas) is uploaded once, at the start
      await frames(10);
    } finally { C.getContext = get; protos.forEach((p, i) => { p.texImage2D = was[i]; }); }
    const n = contexts.size; c.stop(); cv.remove();
    return n === 1 && uploads === 0 && share > MIN ? true : `${n} WebGL contexts; ${uploads} canvases copied to the GPU in 10 frames; glyphs on ${(share * 100).toFixed(2)}%`;
  });
  // A lost context takes what all three held; when it comes back, carve and the two it is drawn from are built again.
  await check('carve: a lost GPU context comes back, the two it is drawn from with it', async () => {
    const cv = fresh(), c = carve(cv, { paused: true });
    c.frame(64);
    const before = read(cv).data;
    const ext = cv.getContext('webgl').getExtension('WEBGL_lose_context');
    if (!ext) { c.stop(); cv.remove(); return 'no WEBGL_lose_context to test with'; }
    ext.loseContext(); await frames(2);
    const gone = c.webgl;
    ext.restoreContext(); await sleep(50); await frames(3);
    const back = c.webgl;
    c.frame(64); const after = read(cv).data;
    c.stop(); cv.remove();
    return !gone && back && away(after, [0, 0, 0]) > MIN && same(before, after) ? true : `lost: webgl ${gone}; back: webgl ${back}, the same picture ${same(before, after)}, glyphs on ${away(after, [0, 0, 0])}`;
  });
  // The site makes carve paused on hover and starts it on a click: held paused it asks for no frames (nor do the two it
  // is drawn from), it is built by then (starting compiles nothing), and started fresh at a moment it shows that
  // moment's glyphs, not the last ones easing out. Without fresh (North Star's page) the glyphs ease on as before.
  await check('carve: held paused it asks for no frames and is ready; set({ start, fresh }) starts from that moment', async () => {
    const before = queue.size, out = [];
    const P = WebGLRenderingContext.prototype, compile = P.compileShader;
    let compiled = 0;
    const shot = async (run) => {
      const real = performance.now, at = real.call(performance);
      performance.now = () => at; // standing still: the clock doesn't move past `start`
      try { return await run(); } finally { performance.now = real; }
    };
    const a = fresh(), b = fresh(), c = fresh();
    const one = carve(a, { paused: true, start: 40 }), two = carve(b, { paused: true, start: 100 }), three = carve(c, { paused: true, start: 40 });
    await frames(4);
    if (queue.size !== before) out.push(`held paused: ${queue.size - before} frames asked for`);
    P.compileShader = function (...x) { compiled++; return compile.apply(this, x); };
    let x, y, z;
    try {
      await shot(async () => {
        one.set({ paused: false, start: 100, fresh: true }); three.set({ paused: false, start: 100 });
        await frames(1); x = read(a).data; z = read(c).data;
      });
    } finally { P.compileShader = compile; }
    two.frame(100); y = read(b).data;
    for (const k of [one, two, three]) k.stop();
    a.remove(); b.remove(); c.remove();
    if (compiled) out.push(`starting compiled ${compiled} shaders`);
    if (!same(x, y)) out.push('started fresh at 100 it is not the picture of a carve started at 100');
    if (same(z, y)) out.push('started without fresh it did not ease on from its last glyphs');
    if (away(y, [0, 0, 0]) <= MIN) out.push('nothing drawn');
    return out.length ? out.join('; ') : true;
  });
  // Programs made side by side (KHR_parallel_shader_compile, given here as a driver that is done when `done` says):
  // making a backdrop asks nothing of them till the driver says they are done (asking waits for the compiler, which
  // blocked the page 20–60 ms); till then the canvas shows its background, then the first frame is drawn. `early`: what
  // was asked of a program or shader before that.
  const sideBySide = async (run) => {
    const P = WebGLRenderingContext.prototype, real = { sp: P.getShaderParameter, pp: P.getProgramParameter, au: P.getActiveUniform }, DONE = 0x91B1;
    const s = { done: false, polled: 0, early: [] };
    context.parallel = () => ({ COMPLETION_STATUS_KHR: DONE });
    P.getProgramParameter = function (p, what) { if (what === DONE) { s.polled++; return s.done; } if (!s.done) s.early.push(`program ${what}`); return real.pp.call(this, p, what); };
    P.getShaderParameter = function (sh, what) { if (!s.done) s.early.push(`shader ${what}`); return real.sp.call(this, sh, what); };
    P.getActiveUniform = function (...a) { if (!s.done) s.early.push('uniform'); return real.au.apply(this, a); };
    try { return await run(s); } finally { context.parallel = null; Object.assign(P, { getShaderParameter: real.sp, getProgramParameter: real.pp, getActiveUniform: real.au }); }
  };
  for (const [name, make, t] of [['obsidian', obsidian, 64], ['ascii', ascii, 31]]) {
    await check(`${name}: its programs made side by side, nothing is asked of them till they are done; then it draws`, () => sideBySide(async (s) => {
      const cv = fresh(), out = [];
      let shown = -1;
      const b = make(cv, { clock: () => t, onDrawn: () => { shown = away(read(cv).data, [0, 0, 0]); } });
      if (s.early.length) out.push(`making it asked ${[...new Set(s.early)].join(', ')}`);
      await frames(3);
      if (b.webgl || shown >= 0) out.push('it drew before its programs were done');
      if (!s.polled) out.push('the driver was never asked whether they are done');
      s.done = true;
      for (let k = 0; k < 5 && shown < 0; k++) await frames(1);
      if (!b.webgl || !(shown > MIN)) out.push(`once done: webgl ${b.webgl}, drawn on ${shown}`);
      b.stop(); cv.remove();
      return out.length ? out.join('; ') : true;
    }));
  }
  await check('carve: its programs made side by side, nothing is asked of them till they are done; held paused it is ready by its start, a sweep waits for them, frame(t) draws at once', () => sideBySide(async (s) => {
    const out = [], before = queue.size;
    const P = WebGLRenderingContext.prototype, compile = P.compileShader;
    // Held paused (the site makes it so on hover): ready once they are done, and it rests; started, it compiles nothing.
    const a = fresh(), one = carve(a, { paused: true, start: 40 });
    if (s.early.length) out.push(`making it asked ${[...new Set(s.early)].join(', ')}`);
    await frames(3);
    if (one.webgl) out.push('it was built before its programs were done');
    s.done = true;
    await frames(4);
    if (!one.webgl || queue.size !== before) out.push(`held paused, once done: webgl ${one.webgl}, ${queue.size - before} frames asked`);
    let compiled = 0;
    P.compileShader = function (...x) { compiled++; return compile.apply(this, x); };
    try { one.set({ paused: false, start: 100, fresh: true }); await frames(1); } finally { P.compileShader = compile; }
    const started = away(read(a).data, [0, 0, 0]);
    one.stop(); a.remove();
    if (compiled || !(started > MIN)) out.push(`started: ${compiled} shaders compiled, glyphs on ${started}`);
    // A sweep asked for at once waits for them: its time starts when it can be drawn, and it ends at its face.
    s.done = false;
    const b = fresh(), two = carve(b, { face: 'stone', live: 0 }), told = [];
    let kept = false;
    two.sweep({ x: 10, y: 10, to: 'glyphs', duration: 0.1, step: (k) => told.push(k) }).then(() => (kept = true));
    await frames(5);
    if (told.length || kept) out.push(`the sweep went on before it could be drawn: told ${told.join(' ')}`);
    s.done = true;
    for (let k = 0; k < 60 && !kept; k++) await frames(1);
    const o2 = two.options; two.stop(); b.remove();
    if (!kept || !(told[0] < 0.5) || told.at(-1) !== 1 || o2.face !== 'glyphs' || o2.live !== 1) out.push(`the sweep: kept ${kept}, told ${told.map((k) => k.toFixed(2)).join(' ')}, face ${o2.face}, live ${o2.live}`);
    // frame(t) draws now: it waits for the compiler.
    s.done = false;
    const c = fresh(), three = carve(c, { paused: true });
    three.frame(64);
    const now = away(read(c).data, [0, 0, 0]);
    three.stop(); c.remove();
    if (!(now > MIN)) out.push(`frame(64) at once drew glyphs on ${now}`);
    return out.length ? out.join('; ') : true;
  }));
  await check('backdrops: a shader that fails, made side by side, frees what was made', () => sideBySide(async (s) => {
    const P = WebGLRenderingContext.prototype, real = { get: P.getShaderParameter, cp: P.createProgram, dp: P.deleteProgram, cs: P.createShader, ds: P.deleteShader };
    let fragments = 0, programs = 0, shaders = 0;
    P.getShaderParameter = function (sh, what) { if (what === this.COMPILE_STATUS && this.getShaderSource(sh).includes('gl_FragColor') && ++fragments === 2) return false; return real.get.call(this, sh, what); };
    P.createProgram = function () { programs++; return real.cp.call(this); };
    P.deleteProgram = function (p) { if (p) programs--; return real.dp.call(this, p); };
    P.createShader = function (t) { shaders++; return real.cs.call(this, t); };
    P.deleteShader = function (sh) { if (sh) shaders--; return real.ds.call(this, sh); };
    const warn = console.warn; console.warn = () => {};
    const out = [];
    try {
      for (const [name, make] of [['obsidian', obsidian], ['ascii', ascii], ['carve', carve]]) {
        fragments = programs = shaders = 0; s.done = false;
        const cv = fresh(), b = make(cv, { paused: true });
        s.done = true; await frames(3);
        if (b.webgl || programs || shaders) out.push(`${name}: webgl ${b.webgl}; left on the GPU: ${programs} programs, ${shaders} shaders`);
        b.stop(); cv.remove();
      }
    } finally { Object.assign(P, { getShaderParameter: real.get, createProgram: real.cp, deleteProgram: real.dp, createShader: real.cs, deleteShader: real.ds }); console.warn = warn; }
    return out.length ? out.join('; ') : true;
  }));
  await check('carve: paused, a set, a dim or a sweep wakes it, and it rests again', async () => {
    const before = queue.size, out = [];
    const cv = fresh(), c = carve(cv, { paused: true, face: 'stone' });
    await frames(4);
    const woke = async (what, f) => { f(); if (queue.size !== before + 1) out.push(`${what}: ${queue.size - before} frames asked`); for (let k = 0; k < 150 && queue.size !== before; k++) await frames(1); if (queue.size !== before) out.push(`after ${what}: still asking`); };
    await woke('set()', () => c.set({ cell: 10 }));
    await woke('setDim()', () => c.setDim(0.5));
    await woke('sweep()', () => c.sweep({ x: 5, y: 5, duration: 0.1 }));
    c.stop(); cv.remove();
    return out.length ? out.join('; ') : true;
  });
  // The site reads time at once after set({ start }) or at(t) (the North Star opening measured the field's pace from it):
  // it must say the new moment before a frame is drawn, not the last frame's (paused, that was seconds old).
  await check('carve: time says a new start at once, paused or not, before a frame is drawn', async () => {
    const cv = fresh(), c = carve(cv, { paused: true, start: 40 }), out = [];
    await frames(4);
    c.set({ start: 70 }); if (c.time !== 70) out.push(`paused, set({ start: 70 }): time ${c.time}`);
    c.set({ paused: false, start: 100, fresh: true }); if (c.time !== 100) out.push(`started at 100: time ${c.time}`);
    await frames(3); const t = c.time;
    if (!(t >= 100 && t < 101)) out.push(`after 3 frames: time ${t}`);
    c.stop(); cv.remove();
    return out.length ? out.join('; ') : true;
  });
  await check('obsidian: at(t) says t at once, before a frame is drawn, paused or not', async () => {
    const out = [];
    for (const paused of [false, true]) {
      const cv = fresh(), o = obsidian(cv, { paused });
      await frames(3);
      o.at(321); if (o.time !== 321) out.push(`${paused ? 'paused' : 'running'}: time ${o.time} right after at(321)`);
      o.stop(); cv.remove();
    }
    return out.length ? out.join('; ') : true;
  });
  // What North Star asks of its backdrop, carve has as the ASCII backdrop has it: an outside clock, onFrame, a mask on a
  // transparent canvas (the loading curtain), no field, the page's background, giving way on a slow machine.
  await check('carve: an outside clock is its time; onFrame comes each frame, without WebGL too', async () => {
    const cv = fresh();
    let n = 0;
    const c = carve(cv, { clock: () => 123.4, onFrame: () => n++ });
    await frames(6);
    const t = c.time, seen = n;
    c.stop(); cv.remove();
    const flat = fresh(); flat.getContext('2d');
    let m = 0;
    const d = carve(flat, { theme: 'light', onFrame: () => m++ });
    await frames(4);
    const webgl = d.webgl, bg = flat.style.background;
    d.stop(); flat.remove();
    if (t !== 123.4 || seen < 4) return `time ${t}, onFrame ${seen}`;
    return !webgl && m >= 3 && bg ? true : `without WebGL: webgl ${webgl}, onFrame ${m}, background ${bg}`;
  });
  await check('carve: mask and transparency, no field, and an open cell shows the background', async () => {
    const cv = document.createElement('canvas'); cv.className = 'b'; document.body.append(cv);
    const c = carve(cv, { paused: true, transparent: true });
    await new Promise((r) => setTimeout(r, 50));
    const alpha = () => { c.frame(31); const d = read(cv).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (d.length / 4); };
    c.setMask('covered'); const all = alpha();
    c.setMask('revealing', 0.5); const half = alpha();
    c.setMask('off'); c.set({ field: false }); const empty = read((c.frame(31), cv)).data;
    c.stop(); cv.remove();
    let lit = 0; for (let i = 0; i < empty.length; i += 4) if (empty[i] + empty[i + 1] + empty[i + 2] > 0) lit++;
    const op = fresh(), o = carve(op, { theme: 'light', paused: true });
    o.setMask('revealing', 0.5); o.frame(31);
    const d = read(op).data;
    o.stop(); op.remove();
    let black = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 30) black++;
    if (all < 0.99) return `covered shows ${all}`;
    if (half < 0.35 || half > 0.65) return `half revealed shows ${half}`;
    if (lit) return `no field still lit ${lit} pixels`;
    return black / (d.length / 4) < 0.01 ? true : `opaque, half revealed: ${((black / (d.length / 4)) * 100).toFixed(1)}% black`;
  });
  await check('carve: the same options every frame redraw nothing; a dim draws only the glyphs again', async () => {
    const cv = fresh(), c = carve(cv, { paused: true });
    await frames(3);
    const gl = cv.getContext('webgl'), draw = gl.drawArrays.bind(gl);
    let n = 0; gl.drawArrays = (...a) => { n++; return draw(...a); };
    c.set({ dim: 1, theme: 'dark' }); await frames(3); const same = n;
    n = 0; c.set({ dim: 0.5 }); await frames(3); const dim = n;
    gl.drawArrays = draw; c.stop(); cv.remove();
    return same === 0 && dim === 1 ? true : `the same options drew ${same} times; a dim ${dim} (the glyphs alone: 1)`;
  });
  await check('carve: gives way when its frames come slow, and not when told not to', async () => {
    const cv = fresh();
    const c = carve(cv, {});
    await frames(2);
    const full = cv.width, real = performance.now;
    let fake = real.call(performance);
    performance.now = () => (fake += 100);
    let half, coarse, sparse, back;
    try {
      for (let k = 0; k < 60 && c.quality === 1; k++) await frames(1);
      await frames(1); half = cv.width; coarse = c.quality;
      for (let k = 0; k < 60 && c.quality === 0.5; k++) await frames(1);
      sparse = c.quality;
      c.set({ adapt: false }); await frames(3); back = cv.width;
    } finally { performance.now = real; }
    c.stop(); cv.remove();
    if (half !== Math.round(full / 2) || coarse !== 0.5) return `slow: ${full} px wide became ${half}, quality ${coarse}`;
    if (sparse !== 0.25) return `still slow: quality ${sparse}`;
    return back === full ? true : `adapt: false left it ${back} px wide (full: ${full})`;
  });
  // React makes a backdrop and stops it at once in development: its programs, still being compiled, are freed once the
  // driver is done with them (one deleted while linking leaves the browser logging a GL error each frame for a while).
  // Its paper is the theme's background as the page has it (#f3f3f3 in light; given in linear light, read as it is).
  await check('carve: an empty cell is the page\'s own background, light and dark, and one given', async () => {
    const out = [];
    for (const [theme, background, want] of [['light', undefined, 243], ['dark', undefined, 0], ['light', '#ffffff', 255]]) {
      const cv = fresh(), c = carve(cv, { theme, background, paused: true, field: false });
      c.frame(31);
      const d = read(cv).data;
      c.stop(); cv.remove();
      const got = d[4 * (Math.floor(d.length / 8))];
      if (Math.abs(got - want) > 1) out.push(`${theme}${background ? ' ' + background : ''}: ${got}, not ${want}`);
    }
    return out.length ? out.join('; ') : true;
  });
  await check('a backdrop stopped at once deletes no program still compiling, and frees them all once done', () => sideBySide(async (s) => {
    const out = [], P = WebGLRenderingContext.prototype, del = P.deleteProgram, made = P.createProgram;
    for (const [name, make] of [['ascii', ascii], ['obsidian', obsidian], ['carve', carve]]) {
      s.done = false;
      let n = 0, early = 0, freed = 0;
      P.createProgram = function () { n++; return made.call(this); };
      P.deleteProgram = function (p) { freed++; if (!s.done) early++; return del.call(this, p); };
      try {
        const cv = fresh();
        make(cv).stop();
        await frames(3);
        s.done = true;
        for (let k = 0; k < 10 && freed < n; k++) await frames(1);
        cv.remove();
      } finally { P.deleteProgram = del; P.createProgram = made; }
      if (early || freed !== n) out.push(`${name}: ${early} deleted while compiling, ${freed} of ${n} freed`);
    }
    return out.length ? out.join('; ') : true;
  }));
  await check('obsidian: time says its clock, at(t) goes on from t', async () => {
    const cv = fresh(), o = obsidian(cv);
    await frames(3);
    o.at(321); await frames(3);
    const t = o.time; o.stop(); cv.remove();
    return t >= 321 && t < 322 ? true : `time ${t} after at(321)`;
  });
  // The px drawn a step, over all of its passes.
  const px = async (cv, run) => {
    const gl = cv.getContext('webgl'), view = gl.viewport.bind(gl), draw = gl.drawArrays.bind(gl); let at = 0, n = 0;
    gl.viewport = (x, y, w, h) => { at = w * h; view(x, y, w, h); }; gl.drawArrays = (...a) => { n += at; draw(...a); };
    try { await run(); } finally { delete gl.viewport; delete gl.drawArrays; }
    return n;
  };
  await check('carve: giving way, all of its passes do; showing only glyphs, its stone is drawn at half the detail', async () => {
    const cv = fresh(); cv.style.width = '900px'; cv.style.height = '600px';
    const c = carve(cv, { paused: true }); await frames(2);
    const step = (t) => px(cv, () => c.frame(t));
    await step(31); const glyphs = await step(32); c.set({ face: 'stone' }); await step(33); const stone = await step(34);
    c.set({ face: 'glyphs', paused: false }); await step(35);
    const real = performance.now; let now = real.call(performance), slow; performance.now = () => (now += 100);
    try { for (let k = 0; k < 80 && c.quality === 1; k++) await frames(1, 0); c.set({ paused: true }); await step(36); slow = await step(37); } finally { performance.now = real; }
    const q = c.quality; c.stop(); cv.remove();
    // Shown, the canvas itself is the most of it: what is left of a glyph step is under two thirds of a stone's.
    return q < 1 && slow < glyphs * 0.4 && glyphs < stone * 0.67 ? true : `a step's px: glyphs ${glyphs}, stone ${stone}, glyphs at quality ${q} ${slow}`;
  });
  await check('carve: held still, it is drawn again once its face has loaded', async () => {
    const real = document.fonts.load; let loaded; document.fonts.load = function (f) { return /40px/.test(f) ? new Promise((r) => { loaded = r; }) : real.call(document.fonts, f); };
    const cv = fresh(); let c;
    try { c = carve(cv, { paused: true }); } finally { document.fonts.load = real; }
    await frames(4);
    const none = await px(cv, () => frames(3)), then = await px(cv, async () => { loaded(); await sleep(5); await frames(3); });
    c.stop(); cv.remove();
    return none === 0 && then > 0 ? true : `at rest ${none} px, once loaded ${then}`;
  });
  await check('carve: a background of the page\'s own is the ground between the glyphs and under the stone', async () => {
    const out = [];
    for (const [theme, background] of [['light', '#ffffff'], ['light', '#fffaf0'], ['dark', '#203040']]) for (const face of ['glyphs', 'stone']) {
      const cv = fresh(), c = carve(cv, { theme, background, paused: true, face });
      let share = 1, dark = 0; const [r, g, b] = rgb(background);
      for (const t of [31, 64]) { c.frame(t); const d = read(cv).data; share = Math.min(share, away(d, [r, g, b])); for (let i = 0; i < d.length; i += 4) if (theme === 'dark' && d[i + 2] < b - 12) dark++; }
      shots[`carve-on-${background.slice(1)}-${face}.png`] = read(cv).url.split(',')[1];
      c.stop(); cv.remove();
      if (face === 'glyphs' && !(share > MIN && share < 0.35)) out.push(`${theme} ${background}: glyphs on ${(share * 100).toFixed(1)}%`);
      if (face === 'glyphs' && dark) out.push(`${background}: ${dark} px darker than it`);
      if (face === 'stone' && share > 0.97) out.push(`${theme} ${background}: the stone does not stand on it`);
    }
    return out.length ? out.join('; ') : true;
  });
  await check('carve: at dim 0, and without WebGL, it rests; shown again, it draws that moment', async () => {
    const before = queue.size, cv = fresh(), c = carve(cv, { dim: 0 }); await frames(4);
    const dim = queue.size - before; c.setDim(1); await frames(3); const again = queue.size - before, share = away(read(cv).data, [0, 0, 0]); c.stop(); cv.remove();
    const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); };
    let none; const bare = fresh();
    try { const n = carve(bare, {}); await frames(4); none = queue.size - before; n.stop(); } finally { HTMLCanvasElement.prototype.getContext = get; bare.remove(); }
    return dim === 0 && again === 1 && none === 0 ? true : `frames asked for: at dim 0 ${dim}, shown again ${again}, without WebGL ${none} (${share})`;
  });
}
