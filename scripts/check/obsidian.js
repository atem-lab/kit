// Obsidian.
import { MIN, away, check, context, frames, fresh, gone, lit, queue, read, redrawn, rgb, same, shots, sleep } from './page.js';
import { ascii, THEMES } from '../../src/ascii.js';

// Obsidian: it draws in both themes, moves, and holds up as far as it says it does.
{
  const { obsidian } = await import('../../src/obsidian.js');
  // A frame, read back: `at` are the moments tried, the first that shows is the one returned.
  async function obsidianShot(name, options, at = [31, 64, 100, 140]) {
    const cv = fresh();
    const p = obsidian(cv, { paused: true, ...options });
    const bg = rgb(options.background || THEMES[options.theme || 'dark'].background);
    let data, url, share = 0, t = at[0];
    for (t of at) { p.frame(t); ({ data, url } = read(cv)); share = away(data, bg); if (share > MIN) break; }
    const webgl = p.webgl;
    p.stop(); cv.remove();
    if (name) shots[`obsidian-${name}.png`] = url.split(',')[1];
    return { data, share, t, webgl };
  }
  for (const theme of ['dark', 'light']) {
    await check(`obsidian draws, ${theme}`, async () => {
      const { share, webgl } = await obsidianShot(theme, { theme });
      return webgl && share > MIN ? true : `webgl ${webgl}, light on ${(share * 100).toFixed(2)}% of the picture`;
    });
  }
  await check('obsidian moves', async () => {
    const a = await obsidianShot('', {});
    const b = await obsidianShot('', {}, [a.t + 9]);
    return !same(a.data, b.data) ? true : `the frames at ${a.t} s and ${a.t + 9} s are the same`;
  });
  // The home page loads obsidian.js alone: it brings field.js and nothing else (not the ASCII backdrop's module).
  await check('obsidian: its module needs field.js and nothing else', async () => {
    const frame = document.createElement('iframe');
    frame.srcdoc = `<script type="module">import('${new URL('../src/obsidian.js', location.href)}').then(() => parent.postMessage('obsidian loaded', '*'));<\/script>`;
    const loaded = new Promise((r) => addEventListener('message', function on(e) { if (e.data === 'obsidian loaded') { removeEventListener('message', on); r(); } }));
    document.body.append(frame); await loaded;
    const files = frame.contentWindow.performance.getEntriesByType('resource').map((e) => e.name.split('/').pop()).sort();
    frame.remove();
    return files.join(', ') === 'field.js, obsidian.js' ? true : `it loads ${files.join(', ')}`;
  });
  await check('obsidian: leaning to a colour, its highlights take it whole', async () => {
    const cv = fresh();
    const o = obsidian(cv, { fps: 1000, speed: 0, clock: () => 64, calm: 0 });
    await frames(3);
    o.setTint('#ff0000', 0.82);
    await sleep(1200); await frames(3);
    const d = await redrawn(o, cv);
    o.stop(); cv.remove();
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    return r > 0 && r > g * 8 && r > b * 8 ? true : `tinted red at 0.82 it is ${[r, g, b]}`;
  });
  await check('obsidian: on a 2x screen it draws 2 canvas px per CSS px', async () => {
    const real = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 2 });
    try {
      const cv = fresh();
      const o = obsidian(cv, { adapt: false }); await frames(2);
      const px = cv.width / cv.clientWidth; o.stop(); cv.remove();
      return px === 2 ? true : `${px} canvas px per CSS px`;
    } finally { if (real) Object.defineProperty(window, 'devicePixelRatio', real); else delete window.devicePixelRatio; }
  });
  await check('obsidian: a canvas starts again after stop(), and after an ASCII backdrop', async () => {
    const cv = fresh();
    obsidian(cv, { paused: true }).stop();
    const p = obsidian(cv, { paused: true });
    p.frame(64);
    const share = lit(read(cv).data, [0, 0, 0]), webgl = p.webgl;
    p.stop();
    ascii(cv, { paused: true }).stop();
    const q = obsidian(cv, { paused: true });
    q.frame(64);
    const after = lit(read(cv).data, [0, 0, 0]), webglAfter = q.webgl;
    q.stop(); cv.remove();
    if (!(webgl && share > MIN)) return `after stop(): webgl ${webgl}, light on ${share}`;
    return webglAfter && after > MIN ? true : `after a backdrop: webgl ${webglAfter}, light on ${after}`;
  });
  await check('obsidian: brightness 0 and dim 0 show nothing; undefined is the default again', async () => {
    const cv = fresh();
    const p = obsidian(cv, { paused: true, brightness: 0 });
    p.frame(64); const dark = lit(read(cv).data, [0, 0, 0]);
    p.set({ brightness: undefined }); p.frame(64); const back = lit(read(cv).data, [0, 0, 0]);
    p.set({ dim: 0 }); p.frame(64); const dimmed = lit(read(cv).data, [0, 0, 0]);
    p.set({ dim: undefined }); p.frame(64); const again = lit(read(cv).data, [0, 0, 0]);
    p.stop(); cv.remove();
    return dark === 0 && dimmed === 0 && back > MIN && again > MIN ? true : `brightness 0: ${dark}, undefined: ${back}, dim 0: ${dimmed}, undefined: ${again}`;
  });
  await check('obsidian: paused redraws on set() and on a resize', async () => {
    const cv = fresh();
    const p = obsidian(cv, { paused: true });
    p.frame(64); await frames();
    p.set({ theme: 'light' }); await frames(1);
    const corner = [...read(cv).data.slice(0, 3)];
    await frames(2);
    cv.style.width = '330px'; await frames(1);
    const after = lit(read(cv).data, rgb(THEMES.light.background)), width = cv.width;
    p.stop(); cv.remove();
    // Paper, or paper with a breath of ink on it (the top row is where the calm ends; how much is left there depends on
    // the renderer's rounding): light, where the dark theme's corner was black.
    if (corner[0] < 215) return `the corner is ${corner} after set({ theme: 'light' })`;
    return width === 330 && after > MIN ? true : `after a resize to ${width}: light on ${after}`;
  });
  await check('obsidian: setTint leans to a colour, setDim eases and stays at 0 or above', async () => {
    const cv = fresh();
    const p = obsidian(cv, { fps: 1000, speed: 0, clock: () => 64 });
    await frames(3);
    const mean = (d) => { let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } return [r, g, b]; };
    const before = mean(await redrawn(p, cv));
    p.setTint('#ff0000');
    await sleep(900); await frames(3);
    const red = mean(await redrawn(p, cv));
    p.setDim(-3); await sleep(900); await frames(3);
    const gone = lit(await redrawn(p, cv), [0, 0, 0]), dim = p.options.dim;
    p.stop(); cv.remove();
    if (!(before[0] + before[1] + before[2] > 0)) return 'nothing drawn to tint';
    if (!(red[0] > red[1] * 3 && red[0] > red[2] * 3)) return `tinted red it is ${red}, before ${before}`;
    return dim === 0 && gone === 0 ? true : `setDim(-3): dim ${dim}, light on ${gone}`;
  });
  await check('obsidian: without WebGL, the background and onFrame', async () => {
    const cv = fresh(); cv.getContext('2d'); // a canvas that can't have WebGL any more
    let n = 0;
    const p = obsidian(cv, { theme: 'light', onFrame: () => n++ });
    await frames(4);
    const bg = cv.style.background, webgl = p.webgl;
    p.stop(); cv.remove();
    return !webgl && n >= 3 && /243/.test(getComputedStyle(Object.assign(document.createElement('i'), { style: `color: ${bg}` })).color || bg) ? true : `webgl ${webgl}, onFrame ${n}, background ${bg}`;
  });
  await check('obsidian: outlives an onFrame that throws', async () => {
    const cv = fresh();
    let n = 0;
    const quiet = (e) => e.preventDefault();
    addEventListener('error', quiet);
    const p = obsidian(cv, { onFrame: () => { n++; throw new Error('a hook that throws'); } });
    await frames(4); await sleep(20);
    removeEventListener('error', quiet);
    p.stop(); cv.remove();
    return n >= 3 ? true : `onFrame ran ${n} times`;
  });
  // Counts the draws a backdrop makes on its canvas's context while `run` runs.
  const counting = async (cv, run) => {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' }), draw = gl.drawArrays;
    let n = 0;
    gl.drawArrays = function (...a) { n++; return draw.apply(this, a); };
    try { await run(); } finally { gl.drawArrays = draw; }
    return n;
  };
  await check('obsidian: a slow flow steps as often as a fast one (speed slows the flow, not the frames)', async () => {
    // A second of a 120 Hz screen, at fps 30: as many frames drawn at speed 0.1 as at 1.
    const drawn = async (speed) => {
      const cv = fresh();
      const p = obsidian(cv, { fps: 30, speed });
      await frames(2);
      const real = performance.now;
      let fake = real.call(performance);
      const n = await counting(cv, async () => { performance.now = () => (fake += 1000 / 120); try { await frames(120); } finally { performance.now = real; } });
      p.stop(); cv.remove();
      return n / 4; // four passes a frame: the height, the colour, the stone, the screen
    };
    const fast = await drawn(1), slow = await drawn(0.1);
    return fast >= 25 && Math.abs(slow - fast) <= 2 ? true : `${fast} frames a second at speed 1, ${slow} at 0.1`;
  });
  await check('obsidian: the same options every frame draw nothing new', async () => {
    const cv = fresh();
    const o = obsidian(cv, { clock: () => 70, onFrame: (ob) => ob.set({ fps: 0, density: 0.39, dim: 1, theme: 'dark', colors: ['#ff0000', '#00ff88'] }) });
    await frames(3);
    const n = await counting(cv, () => frames(6));
    o.stop(); cv.remove();
    return n === 0 ? true : `${n} draws in 6 frames`;
  });
  // Which pass a draw is: the programs' fragment shaders, as they are given (the field's height is the one that reads
  // only the ink, FIELD_INK_ONLY), and whether it draws into a picture of its own or onto the canvas.
  const passes = async (cv, run) => {
    const P = WebGLRenderingContext.prototype, real = { src: P.shaderSource, att: P.attachShader, draw: P.drawArrays };
    const sources = new WeakMap(), programs = new WeakMap();
    P.shaderSource = function (sh, src) { sources.set(sh, src); return real.src.call(this, sh, src); };
    P.attachShader = function (p, sh) { if (/gl_FragColor/.test(sources.get(sh) || '')) programs.set(p, sources.get(sh)); return real.att.call(this, p, sh); };
    const n = { all: 0, height: 0, offscreen: 0 };
    P.drawArrays = function (...a) {
      if (this.canvas === cv) {
        n.all++;
        if ((programs.get(this.getParameter(this.CURRENT_PROGRAM)) || '').includes('#define FIELD_INK_ONLY')) n.height++;
        if (this.getParameter(this.FRAMEBUFFER_BINDING)) n.offscreen++;
      }
      return real.draw.apply(this, a);
    };
    try { await run(n); } finally { Object.assign(P, { shaderSource: real.src, attachShader: real.att, drawArrays: real.draw }); }
    return n;
  };
  // A second of a 120 Hz screen, frame by frame.
  // (on a clock of its own: performance.now() stands still between frames, where `run` is.)
  const second = async () => { for (let k = 0; k < 120; k++) { fake.at += 1000 / 120; await frames(1); } };
  const fake = { at: 0 };
  const faked = async (run) => {
    const real = performance.now;
    fake.at = real.call(performance);
    performance.now = () => fake.at;
    try { return await run(); } finally { performance.now = real; }
  };
  await check('obsidian: at rest it draws fps × its four passes a second; a tint easing draws the height no more often', async () => {
    const cv = fresh();
    let p, rest, easing;
    await faked(() => passes(cv, async (n) => {
      p = obsidian(cv, { fps: 30, adapt: false }); await frames(3);
      const at = { ...n }; await second(); rest = { all: n.all - at.all, height: n.height - at.height };
      const then = { ...n }; p.setTint('#ff0000', 0.82); await second(); easing = { all: n.all - then.all, height: n.height - then.height };
    }));
    p.stop(); cv.remove();
    // At rest, 30 moments of 4 draws (and the first frames'); easing, the colour, the stone and the screen every frame,
    // the height only at a new moment.
    if (Math.abs(rest.height - 30) > 4 || Math.abs(rest.all - 4 * rest.height) > 2) return `at rest: ${rest.all} draws, ${rest.height} of the height`;
    return easing.height <= 31 && easing.all > rest.all ? true : `a tint easing: ${easing.all} draws, ${easing.height} of the height (at rest ${rest.height})`;
  });
  await check('obsidian: a dim easing draws only the last step', async () => {
    const cv = fresh();
    const p = obsidian(cv, { paused: true });
    p.frame(64); await frames(3);
    const n = await passes(cv, async () => { p.setDim(0.5); await frames(10); });
    p.stop(); cv.remove();
    return n.all >= 5 && n.offscreen === 0 ? true : `${n.all} draws in 10 frames of a dim easing, ${n.offscreen} of them the field or the stone`;
  });
  await check('backdrop: at rest it draws fps × its two passes a second', async () => {
    const cv = fresh();
    let b, n0;
    await faked(async () => { b = ascii(cv, { fps: 30, adapt: false }); await frames(3); n0 = await passes(cv, second); });
    b.stop(); cv.remove();
    return Math.abs(n0.all - 60) <= 4 && n0.offscreen * 2 === n0.all ? true : `${n0.all} draws a second, ${n0.offscreen} of the field`;
  });
  // Paused, or at dim 0, with nothing changing: no frame is asked for at all; a change, a dim, a tint or a new size
  // asks again, and draws.
  for (const [name, make] of [['obsidian', obsidian], ['ascii', ascii]]) {
    await check(`${name}: paused and settled, or at dim 0, it asks for no frames; a change wakes it`, async () => {
      const before = queue.size, out = [];
      const cv = fresh(), b = make(cv, { paused: true });
      await frames(3);
      if (queue.size !== before) out.push(`paused: ${queue.size - before} frames asked for`);
      const woke = async (what, f) => { f(); const asked = queue.size - before; const n = await counting(cv, () => frames(1)); if (asked !== 1 || !n) out.push(`${what}: asked ${asked}, ${n} draws`); await sleep(1500); await frames(3); if (queue.size !== before) out.push(`after ${what}: still asking`); };
      await woke('set()', () => b.set({ calm: 0.2 }));
      await woke('setTint()', () => b.setTint('#ff0000', 0.5));
      await woke('setDim()', () => b.setDim(0.5));
      if (b.setMask) await woke('setMask()', () => b.setMask('covering', 0.5));
      if (b.at) await woke('at()', () => b.at(90));
      cv.style.width = '330px'; const n = await counting(cv, () => frames(1));
      if (!n || queue.size !== before) out.push(`a resize: ${n} draws, ${queue.size - before} frames asked`);
      b.set({ paused: false }); b.setDim(0); await frames(60);
      if (queue.size !== before) out.push(`at dim 0: ${queue.size - before} frames asked for`);
      b.set({ onFrame: () => {} }); await frames(2);
      if (queue.size !== before + 1) out.push(`with onFrame: ${queue.size - before} frames asked for, not 1`);
      b.stop(); cv.remove();
      return out.length ? out.join('; ') : true;
    });
  }
  await check('obsidian: gives way when its frames come slow, and not when told not to', async () => {
    const cv = fresh();
    const p = obsidian(cv, { fps: 1000 });
    await frames(2);
    const full = cv.width, real = performance.now;
    let fake = real.call(performance);
    performance.now = () => (fake += 100);
    let half, coarse, sparse, back;
    try {
      for (let k = 0; k < 60 && p.quality === 1; k++) await frames(1);
      await frames(1); half = cv.width; coarse = p.quality;
      for (let k = 0; k < 60 && p.quality === 0.5; k++) await frames(1);
      sparse = p.quality;
      p.set({ adapt: false }); await frames(3); back = cv.width;
    } finally { performance.now = real; }
    p.stop(); cv.remove();
    return coarse === 0.5 && half === Math.round(full / 2) && sparse === 0.25 && back === full ? true : `quality ${coarse} then ${sparse}, width ${full} → ${half} → ${back}`;
  });
  // At dim 0 the screen is the background whatever the time: time passing draws nothing, and nothing of the field is
  // worked out; a dim above 0 draws again. The same for the ASCII backdrop, its mask still drawn.
  for (const [name, make, passes] of [['obsidian', (cv) => obsidian(cv, { fps: 1000 }), 4], ['ascii', (cv) => ascii(cv, { fps: 1000 }), 2]]) {
    await check(`${name}: at dim 0 time passing draws nothing, and the background shows`, async () => {
      const cv = fresh(), b = make(cv);
      await frames(3);
      b.setDim(0); await sleep(1500); await frames(3);
      const idle = await counting(cv, () => frames(10));
      const bg = await redrawn(b, cv), shown = lit(bg, [0, 0, 0]);
      const once = await counting(cv, () => b.frame(80)); // a frame asked for at dim 0: the screen alone
      let mask = 0;
      if (b.setMask) mask = await counting(cv, async () => { b.setMask('revealing', 0.5); await frames(2); });
      b.setDim(1); await sleep(400);
      const back = await counting(cv, () => frames(3));
      b.stop(); cv.remove();
      if (idle) return `${idle} draws in 10 frames at dim 0`;
      if (shown) return `at dim 0 ${shown} of the picture is not the background`;
      if (once !== 1) return `a frame at dim 0 made ${once} draws, not 1 (the screen alone)`;
      if (b.setMask && mask !== 1) return `a mask at dim 0 made ${mask} draws, not 1`;
      return back >= passes ? true : `back at dim 1: ${back} draws in 3 frames`;
    });
  }
  for (const [name, make] of [['obsidian', obsidian], ['ascii', ascii]]) {
    await check(`${name}: no depth buffer`, () => {
      const cv = fresh(), b = make(cv, { paused: true });
      const depth = cv.getContext('webgl').getContextAttributes().depth;
      b.stop(); cv.remove();
      return depth === false ? true : `the context has depth: ${depth}`;
    });
  }

  // A moment at which each shows plenty (the ASCII field is sparse at 64 s, obsidian's stone empty at 31 s).
  const when = (b) => (b === obsidian ? 64 : 31);
  // Both backdrops live on a canvas the same way: a canvas out of the page lets go of its GPU context, and whichever
  // backdrop comes next to it gets it back, as either kind.
  for (const [name, make] of [['obsidian', obsidian], ['ascii', ascii]]) {
    await check(`${name}: a removed canvas lets go of its context; stopped in the page it keeps it`, async () => {
      const cv = fresh(), gl = cv.getContext('webgl');
      const a = make(cv, { paused: true });
      await frames(1);
      cv.remove(); a.stop(); await sleep(20);
      const released = gl.isContextLost();
      document.body.append(cv);
      const b = make(cv, { paused: true });
      await sleep(50); await frames(3);
      b.frame(when(make));
      const share = lit(read(cv).data, [0, 0, 0]), webgl = b.webgl;
      b.stop(); await sleep(20);
      const kept = !gl.isContextLost();
      cv.remove(); await sleep(50);
      const later = gl.isContextLost(); // taken out after it stopped: let go then
      return released && webgl && share > MIN && kept && later ? true : `released ${released}, back: webgl ${webgl}, drawn on ${share}; kept in the page ${kept}, let go once out ${later}`;
    });
  }
  for (const [first, then, a, b] of [['ascii', 'obsidian', ascii, obsidian], ['obsidian', 'ascii', obsidian, ascii]]) {
    await check(`${then} on a canvas whose ${first} let go of its context draws`, async () => {
      const cv = fresh();
      const one = a(cv, { paused: true });
      await frames(1);
      cv.remove(); one.stop(); await sleep(20);
      document.body.append(cv);
      const two = b(cv, { paused: true });
      await sleep(50); await frames(3);
      two.frame(when(b));
      const share = lit(read(cv).data, [0, 0, 0]), webgl = two.webgl;
      two.stop(); cv.remove();
      return webgl && share > MIN ? true : `webgl ${webgl}, drawn on ${share}`;
    });
    await check(`${then} after ${first}: the background follows the theme`, async () => {
      const cv = fresh(); cv.getContext('2d'); // no WebGL: the background is all there is
      a(cv, {}).stop();
      const two = b(cv, { theme: 'light' });
      const light = cv.style.background;
      two.set({ theme: 'dark' });
      const dark = cv.style.background;
      two.stop(); cv.remove();
      return /243/.test(light) && /\b0, 0, 0\b|#000/.test(dark) ? true : `light ${light}, dark ${dark}`;
    });
  }
  // A shader that doesn't compile: the backdrop shows the background, and what it had made on the GPU is freed.
  for (const [name, make] of [['obsidian', obsidian], ['ascii', ascii]]) {
    await check(`${name}: a shader that fails frees what was made`, async () => {
      const P = WebGLRenderingContext.prototype, real = { get: P.getShaderParameter, cp: P.createProgram, dp: P.deleteProgram, cs: P.createShader, ds: P.deleteShader };
      let fragments = 0, programs = 0, shaders = 0;
      P.getShaderParameter = function (s, what) { if (what === this.COMPILE_STATUS && this.getShaderSource(s).includes('gl_FragColor') && ++fragments === 2) return false; return real.get.call(this, s, what); };
      P.createProgram = function () { programs++; return real.cp.call(this); };
      P.deleteProgram = function (p) { if (p) programs--; return real.dp.call(this, p); };
      P.createShader = function (t) { shaders++; return real.cs.call(this, t); };
      P.deleteShader = function (s) { if (s) shaders--; return real.ds.call(this, s); };
      const warn = console.warn; console.warn = () => {};
      let b, cv;
      try { cv = fresh(); b = make(cv, { paused: true }); }
      finally { Object.assign(P, { getShaderParameter: real.get, createProgram: real.cp, deleteProgram: real.dp, createShader: real.cs, deleteShader: real.ds }); console.warn = warn; }
      const webgl = b.webgl;
      b.stop(); cv.remove();
      return !webgl && programs === 0 && shaders === 0 ? true : `webgl ${webgl}; left on the GPU: ${programs} programs, ${shaders} shaders`;
    });
  }
  await check('obsidian: made paused, it shows the moment time says (its start, not the empty first second)', async () => {
    const cv = fresh(), o = obsidian(cv, { paused: true }); await frames(3);
    const time = o.time; o.set({ calm: 0.2 }); await frames(1); const got = read(cv).data;
    o.frame(40); const want = read(cv).data; o.stop(); cv.remove();
    return time === 40 && same(got, want) ? true : `time ${time}; the picture ${same(got, want) ? 'is' : 'is not'} that moment's`;
  });
}
