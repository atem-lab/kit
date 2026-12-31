// The ASCII backdrop, and what every backdrop shares: contexts, frames, colours, giving way.
import { MIN, away, browser, check, context, frames, fresh, gone, lit, read, redrawn, rgb, same, shots, sleep, observers } from './page.js';
import { ascii, THEMES } from '../../src/ascii.js';
import { STOPS, hexLin, stopsFrom } from '../../src/field.js';

// The backdrop: a frame in each theme and with options of its own; glyphs drawn, the background around them.
async function backdropShot(name, options, t = 31) {
  const cv = document.createElement('canvas'); cv.className = 'b'; document.body.append(cv);
  const b = ascii(cv, { paused: true, ...options });
  await new Promise((r) => setTimeout(r, 50));
  b.frame(t);
  const { data, url } = read(cv);
  b.stop(); cv.remove();
  shots[`backdrop-${name}.png`] = url.split(',')[1];
  return { data, bg: rgb(options.background || THEMES[options.theme || 'dark'].background) };
}
for (const [name, options] of [['dark', {}], ['light', { theme: 'light' }], ['custom', { density: 1.6, scale: 1.5, colors: ['#e8264f', '#ffd23f'], cell: 12 }], ['light-custom', { theme: 'light', background: '#fffaf0', density: 0.7 }]]) {
  await check(`backdrop draws, ${name}`, async () => {
    const { data, bg } = await backdropShot(name, options);
    const share = away(data, bg);
    // Some glyphs, and the background round them (how many depends on the GPU: fewer on CI's software renderer).
    return share > MIN && share < 0.9 ? true : `glyphs on ${(share * 100).toFixed(2)}% of the picture`;
  });
}
await check('backdrop: the field moves', async () => {
  const a = (await backdropShot('t31', {}, 31)).data, b = (await backdropShot('t40', {}, 40)).data;
  return !same(a, b) ? true : 'the frames at 31 s and 40 s are the same';
});


// React mounts, unmounts and mounts again on the same canvas in development: a canvas takes a new backdrop after stop().
await check('backdrop: a canvas starts again after stop()', async () => {
  const cv = fresh();
  ascii(cv, { paused: true }).stop();
  const b = ascii(cv, { paused: true });
  b.frame(31);
  const share = lit(read(cv).data, [0, 0, 0]), webgl = b.webgl;
  b.stop(); cv.remove();
  return webgl && share > MIN ? true : `webgl ${webgl}, glyphs on ${share}`;
});
await check('backdrop: paused redraws on set() and on resize', async () => {
  const cv = fresh();
  const b = ascii(cv, { paused: true });
  b.frame(31); await frames();
  b.set({ theme: 'light' }); await frames(1);
  const d = read(cv).data, corner = [...d.slice(0, 3)];
  await frames(2);
  cv.style.width = '330px'; await frames(1);
  const after = lit(read(cv).data, rgb(THEMES.light.background));
  const width = cv.width;
  b.stop(); cv.remove();
  if (Math.abs(corner[0] - 243) > 2) return `the corner is ${corner} after set({ theme: 'light' })`;
  return width === 330 && after > MIN ? true : `after a resize to ${width}: glyphs on ${after}`;
});
await check('backdrop: a new speed goes on from where it is', async () => {
  const cv = fresh();
  const b = ascii(cv, { fps: 1000 });
  await frames(20);
  b.set({ speed: 0 }); await frames(1);
  const a = read(cv).data; await frames(10);
  const held = await redrawn(b, cv);
  b.frame(0); const zero = read(cv).data;
  b.stop(); cv.remove();
  if (!same(a, held)) return 'speed 0 does not hold still';
  return !same(held, zero) ? true : 'speed 0 went back to the first frame';
});
// A machine that can't keep up: time made to pass 100 ms a frame. After two such seconds the canvas has half its px,
// and told not to give way it is back at full.
await check('a software WebGL starts at half the canvas px and stays; a graphics card at full', async () => {
  const { engine } = await import('../../src/field.js');
  const gl = (renderer) => ({ RENDERER: 7937, getExtension: () => null, getParameter: () => renderer });
  const o = { adapt: true, paused: false };
  const soft = engine.slowMachine(gl('Google SwiftShader')), card = engine.slowMachine(gl('ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro)'));
  // Smooth frames for long enough that a slowed one would try full detail again.
  for (let at = 0; at < 30000; at += 16) { soft.drawn(at, true); soft.measure(16, o); }
  const none = engine.slowMachine(null);
  return soft.quality === 0.5 && card.quality === 1 && none.quality === 1 && engine.slowMachine(gl('llvmpipe (LLVM 15.0.7, 256 bits)')).quality === 0.5
    ? true : `software ${soft.quality}, a card ${card.quality}, none ${none.quality}`;
});

// A zoomed page (90 %: 1.8 screen px a CSS px) or a box a fraction of a CSS px wide: the canvas takes the screen px the
// browser says it covers, not its CSS box times the px ratio rounded (a px short, stretched by the browser into noise).
await check('backdrop: the canvas takes the screen px the browser says it covers', async () => {
  const cv = fresh();
  const b = ascii(cv);
  await frames(2);
  const ob = [...observers].find((o) => o.boxes.has(cv));
  ob.cb([{ target: cv, contentRect: { width: 1200.44, height: 700.3 }, devicePixelContentBoxSize: [{ inlineSize: 2161, blockSize: 1261 }] }], ob);
  await frames(1);
  const got = `${cv.width}x${cv.height}`;
  b.stop();
  return got === '2161x1261' ? true : got;
});

await check('backdrop: gives way when its frames come slow, and not when told not to', async () => {
  const cv = fresh();
  const b = ascii(cv, { fps: 1000 });
  await frames(2);
  const full = cv.width, real = performance.now;
  let fake = real.call(performance);
  performance.now = () => (fake += 100);
  let half, coarse, sparse, back;
  try {
    // Frame by frame: the first step down halves the canvas, the second only draws less often.
    for (let k = 0; k < 60 && b.quality === 1; k++) await frames(1);
    await frames(1); half = cv.width; coarse = b.quality;
    for (let k = 0; k < 60 && b.quality === 0.5; k++) await frames(1);
    sparse = b.quality;
    b.set({ adapt: false }); await frames(3); back = cv.width;
  } finally { performance.now = real; }
  const steady = ascii(fresh(), {}); await frames(40);
  const kept = steady.quality;
  b.stop(); cv.remove(); steady.stop();
  if (kept !== 1) return `at an ordinary pace its quality went to ${kept}`;
  if (half !== Math.round(full / 2) || coarse !== 0.5) return `slow: ${full} px wide became ${half}, quality ${coarse}`;
  if (sparse !== 0.25) return `still slow: quality ${sparse}`;
  return back === full ? true : `adapt: false left it ${back} px wide (full: ${full})`;
});
await check('colours: any CSS colour, and what isn\'t one', () => {
  const s = [...stopsFrom(['#fff', 'red', 'rgb(0, 0, 255)', 'hsl(120 100% 50%)'])];
  if (!s.every(Number.isFinite)) return `stops ${s}`;
  if (Math.abs(hexLin('#fff')[0] - 1) > 1e-6 || Math.abs(hexLin('red')[0] - 1) > 1e-6 || hexLin('red')[1] !== 0) return 'short and named colours';
  const warn = console.warn; console.warn = () => {};
  const bad = hexLin('nope'), mixed = [...stopsFrom(['nope', '#2de2e6'])];
  console.warn = warn;
  return bad === null && mixed.every(Number.isFinite) ? true : `nope → ${bad}; with nope: ${mixed}`;
});
await check('backdrop: setTint without an amount', async () => {
  const cv = fresh();
  const b = ascii(cv, {});
  b.setTint('#e8264f'); await frames(50);
  const share = lit(await redrawn(b, cv), [0, 0, 0]);
  b.stop(); cv.remove();
  return share > MIN ? true : `glyphs on ${share} after setTint(colour)`;
});
await check('backdrop: an open cell shows the background (not transparent)', async () => {
  const cv = fresh();
  const b = ascii(cv, { theme: 'light', paused: true });
  b.setMask('revealing', 0.5); b.frame(31);
  const d = read(cv).data;
  b.stop(); cv.remove();
  let black = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 30) black++;
  return black / (d.length / 4) < 0.01 ? true : `${((black / (d.length / 4)) * 100).toFixed(1)}% black`;
});
await check('backdrop: a lost GPU context comes back', async () => {
  const cv = fresh();
  const b = ascii(cv, {});
  await frames();
  const ext = cv.getContext('webgl').getExtension('WEBGL_lose_context');
  if (!ext) return 'no WEBGL_lose_context to test with';
  ext.loseContext(); await frames(2);
  const gone = b.webgl;
  ext.restoreContext(); await sleep(50); await frames(3);
  const share = lit(await redrawn(b, cv), [0, 0, 0]), back = b.webgl;
  b.stop(); cv.remove();
  return !gone && back && share > MIN ? true : `lost: webgl ${gone}; back: webgl ${back}, glyphs on ${share}`;
});
await check('backdrop: without WebGL, the background and onFrame', async () => {
  const cv = fresh(); cv.getContext('2d'); // a canvas that can't have WebGL any more
  let n = 0;
  const b = ascii(cv, { theme: 'light', onFrame: () => n++ });
  await frames(4);
  const bg = cv.style.background, webgl = b.webgl;
  b.stop(); cv.remove();
  return !webgl && n >= 3 && /243/.test(getComputedStyle(Object.assign(document.createElement('i'), { style: `color: ${bg}` })).color || bg) ? true : `webgl ${b.webgl}, onFrame ${n}, background ${bg}`;
});
await check('backdrop: density widens the forms', async () => {
  const sparse = away((await backdropShot('sparse', { density: 0.6 })).data, [0, 0, 0]);
  const dense = away((await backdropShot('dense', { density: 1.8 })).data, [0, 0, 0]);
  return dense > sparse ? true : `density 1.8 covers ${dense}, 0.6 covers ${sparse}`;
});

// A mask: fully covered draws every cell, half revealed lets about half the page through, a transparent canvas with no
// field is empty cells over the page.
await check('backdrop mask and transparency', async () => {
  const cv = document.createElement('canvas'); cv.className = 'b'; document.body.append(cv);
  const b = ascii(cv, { paused: true, transparent: true });
  await new Promise((r) => setTimeout(r, 50));
  const alpha = () => { b.frame(31); const d = read(cv).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (d.length / 4); };
  b.setMask('covered'); const all = alpha();
  b.setMask('revealing', 0.5); const half = alpha();
  b.setMask('off'); b.set({ field: false }); const empty = read((b.frame(31), cv)).data;
  b.stop(); cv.remove();
  let lit = 0; for (let i = 0; i < empty.length; i += 4) if (empty[i] + empty[i + 1] + empty[i + 2] > 0) lit++;
  if (all < 0.99) return `covered shows ${all}`;
  if (half < 0.35 || half > 0.65) return `half revealed shows ${half}`;
  return lit === 0 ? true : `no field still lit ${lit} pixels`;
});

// Colours: every one given shows as itself; modern CSS colours are read right.
await check('colours: each colour given is a stop of its own', () => {
  const s = stopsFrom(['#ff0000', '#0000ff']);
  if (s.length !== 9) return `${s.length / 3} stops for two colours`;
  if (Math.abs(s[3]) > 1e-6 || Math.abs(s[5] - 1) > 1e-6) return `the second stop is ${[...s.slice(3, 6)]}`;
  const ten = stopsFrom(Array.from({ length: 10 }, (_, i) => `hsl(${i * 36} 100% 50%)`));
  return ten.length === 33 ? true : `${ten.length / 3} stops for ten colours`;
});
await check('colours: oklch, lab, color()', () => {
  const near = (a, b) => a && a.every((v, i) => Math.abs(v - b[i]) < 0.02);
  const white = hexLin('oklch(1 0 0)'), red = hexLin('color(srgb 1 0 0)'), black = hexLin('lab(0 0 0)'), blue = hexLin('oklch(0.452 0.313 264.05)');
  if (!near(white, [1, 1, 1])) return `oklch(1 0 0) → ${white}`;
  if (!near(red, [1, 0, 0])) return `color(srgb 1 0 0) → ${red}`;
  if (!near(black, [0, 0, 0])) return `lab(0 0 0) → ${black}`;
  return near(blue, [0, 0, 1]) ? true : `oklch blue → ${blue}`;
});

// The field after hours: a float's precision once emptied it after an hour or two.
await check('backdrop: the field still shows after a day', async () => {
  for (const t of [7200, 86400]) {
    let sum = 0;
    for (let k = 0; k < 6; k++) sum += away((await backdropShot(`t${t}`, {}, t + k * 13)).data, [0, 0, 0]);
    if (sum / 6 < MIN) return `at ${t / 3600} h glyphs on ${((sum / 6) * 100).toFixed(2)}%`;
  }
  return true;
});

// Options that aren't given right fall back; a hook that throws doesn't stop it.
await check('backdrop: an option set to undefined is its default', async () => {
  const cv = fresh();
  const b = ascii(cv, { paused: true, gain: undefined, theme: undefined, speed: undefined, colors: undefined });
  b.frame(31);
  const share = lit(read(cv).data, [0, 0, 0]), o = b.options;
  b.set({ dim: undefined, cell: undefined });
  const o2 = b.options;
  b.stop(); cv.remove();
  if (o.gain !== 1.4 || o.theme !== 'dark' || o.speed !== 1 || o2.dim !== 1 || o2.cell !== 9) return `options ${JSON.stringify(o2)}`;
  return share > MIN && share < 0.5 ? true : `glyphs on ${share}`;
});
await check('backdrop: setDim below 0 is 0, and set({ dim }) after it is at once', async () => {
  const cv = fresh();
  const b = ascii(cv, { paused: true });
  b.setDim(-1); await frames(60);
  const none = lit(await redrawn(b, cv), [0, 0, 0]);
  b.setDim(0.2); b.set({ dim: 1 }); b.frame(31);
  const all = lit(read(cv).data, [0, 0, 0]);
  b.setDim(0.3); b.set({ dim: 0.3 }); b.frame(31);
  const at = b.options.dim;
  b.stop(); cv.remove();
  if (none !== 0) return `setDim(-1) shows ${none}`;
  return all > MIN && at === 0.3 ? true : `set({ dim: 1 }) shows ${all}; dim ${at}`;
});
await check('backdrop: an onFrame that throws does not stop it', async () => {
  const cv = fresh();
  let n = 0;
  const onerror = window.onerror; window.onerror = () => true;
  const b = ascii(cv, { onFrame: () => { n++; throw new Error('a hook\'s own bug'); } });
  await frames(5); await sleep(20);
  window.onerror = onerror;
  b.stop(); cv.remove();
  return n >= 4 ? true : `onFrame ran ${n} times`;
});

// After stop(): a new backdrop's background follows its theme; one that wants to be transparent on an opaque context
// stays opaque.
await check('backdrop: after stop(), the background follows the theme', async () => {
  const cv = fresh(); cv.getContext('2d'); // no WebGL: the background is all there is
  ascii(cv, {}).stop();
  const b = ascii(cv, { theme: 'light' });
  const bg = cv.style.background;
  b.set({ theme: 'dark' });
  const dark = cv.style.background;
  b.stop(); cv.remove();
  return /243/.test(bg) && /\b0, 0, 0\b|#000/.test(dark) ? true : `light ${bg}, dark ${dark}`;
});
await check('backdrop: transparent after an opaque one stays opaque', async () => {
  const cv = fresh();
  ascii(cv, { paused: true }).stop();
  const warn = console.warn; let warned = false; console.warn = () => { warned = true; };
  const b = ascii(cv, { paused: true, transparent: true });
  console.warn = warn;
  b.setMask('revealing', 0.5); b.frame(31);
  const d = read(cv).data;
  b.stop(); cv.remove();
  let open = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) open++;
  return warned && open === 0 ? true : `warned ${warned}, ${open} pixels see through`;
});

// A canvas taken out of the page lets go of its GPU context (a browser keeps only so many); put back with a new
// backdrop, it draws again. One kept in the page (React's development remount) keeps it.
await check('backdrop: a removed canvas lets go of its context, and gets it back', async () => {
  const cv = fresh();
  const gl = cv.getContext('webgl');
  const a = ascii(cv, { paused: true });
  await frames(1);
  cv.remove(); a.stop(); await sleep(20);
  const released = gl.isContextLost();
  document.body.append(cv);
  const b = ascii(cv, { paused: true });
  await sleep(50); await frames(3);
  b.frame(31);
  const share = lit(read(cv).data, [0, 0, 0]), webgl = b.webgl;
  b.stop(); await sleep(20);
  const kept = !gl.isContextLost(); // stopped in the page: kept
  cv.remove();
  return released && webgl && share > MIN && kept ? true : `released ${released}, back: webgl ${webgl}, glyphs on ${share}; kept in the page ${kept}`;
});
await check('backdrop: twenty canvases come and go, the first still draws', async () => {
  const main = fresh();
  const m = ascii(main, { paused: true });
  for (let i = 0; i < 20; i++) {
    const cv = fresh();
    const b = ascii(cv, { paused: true }); b.frame(31);
    cv.remove(); b.stop();
  }
  await sleep(50);
  m.frame(31);
  const share = lit(read(main).data, [0, 0, 0]), webgl = m.webgl;
  m.stop(); main.remove();
  return webgl && share > MIN ? true : `webgl ${webgl}, glyphs on ${share}`;
});

// The context comes back however soon a canvas returns: moved in one go, or put back a moment after it left.
await check('backdrop: a canvas moved, or back at once, draws', async () => {
  const out = [];
  for (const how of ['moved', 'back at once']) {
    const cv = fresh(), gl = cv.getContext('webgl');
    const a = ascii(cv, { paused: true });
    await frames(1);
    let b;
    if (how === 'moved') { cv.remove(); a.stop(); document.body.append(cv); b = ascii(cv, { paused: true }); }
    else {
      a.stop(); queueMicrotask(() => cv.remove());
      b = await new Promise((r) => setTimeout(() => { document.body.append(cv); r(ascii(cv, { paused: true })); }));
    }
    await sleep(100); await frames(3);
    b.frame(31);
    const share = lit(read(cv).data, [0, 0, 0]);
    if (!(b.webgl && share > MIN && !gl.isContextLost())) out.push(`${how}: webgl ${b.webgl}, lost ${gl.isContextLost()}, glyphs on ${share}`);
    b.stop(); cv.remove();
  }
  return out.length ? out.join('; ') : true;
});
await check('backdrop: stopped in the page and taken out later, it lets go', async () => {
  const cv = fresh(), gl = cv.getContext('webgl');
  const a = ascii(cv, { paused: true });
  await frames(1);
  a.stop(); await sleep(50);
  const kept = !gl.isContextLost();
  cv.remove(); await sleep(50);
  return kept && gl.isContextLost() ? true : `kept in the page ${kept}, let go after ${gl.isContextLost()}`;
});
await check('backdrop: one stopped before its context came back lets it go again', async () => {
  const cv = fresh(), gl = cv.getContext('webgl');
  const a = ascii(cv, { paused: true });
  await frames(1);
  cv.remove(); a.stop();
  const b = ascii(cv, { paused: true }); b.stop(); // out of the page, the context on its way back
  await sleep(150);
  const lost = gl.isContextLost();
  document.body.append(cv);
  const c = ascii(cv, { paused: true });
  await sleep(100); await frames(3);
  c.frame(31);
  const share = lit(read(cv).data, [0, 0, 0]), webgl = c.webgl;
  c.stop(); cv.remove();
  return lost && webgl && share > MIN ? true : `let go ${lost}; back: webgl ${webgl}, glyphs on ${share}`;
});

await check('backdrop: a context the browser took, back after the canvas left, is let go', async () => {
  const cv = fresh(), gl = cv.getContext('webgl'), ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) return { skip: 'no WEBGL_lose_context' };
  const a = ascii(cv, { paused: true });
  await frames(1);
  ext.loseContext(); await sleep(50);           // the browser takes it (the backdrop waits for it back)
  a.stop(); cv.remove(); await sleep(20);
  ext.restoreContext(); await sleep(100);        // it comes back to a canvas out of the page
  return gl.isContextLost() ? true : 'the context came back to a canvas out of the page and was kept';
});

// A float32 clock steps by 1/16 s after a week: the field restarts every 6 h, passing over in 30 s.
await check('backdrop: after weeks it flows as in its first hours', async () => {
  const { RESTART, FADE, fieldClock } = await import('../../src/field.js');
  const cv = fresh();
  const b = ascii(cv, { paused: true });
  const at = (t) => { b.frame(t); return read(cv).data; };
  const changed = (x, y) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 24) n++; return n / (x.length / 4); };
  const step = 1 / 30, out = [];
  // Over six moments 13 s apart: how much of the picture a step changes, and how much has glyphs.
  const around = (t0) => {
    let d = 0, share = 0;
    for (let k = 0; k < 6; k++) { const t = t0 + k * 13, x = at(t); d += changed(x, at(t + step)); share += lit(x, [0, 0, 0]); }
    return { d: d / 6, share: share / 6 };
  };
  const usual = around(1000);
  if (!(usual.d > 0)) out.push('no change from one step to the next at 1000 s');
  for (const t of [RESTART - 0.5 * step, 7 * 86400 + 100, 30 * 86400 + 100, RESTART * 9 + 1]) {
    const { d, share } = around(t);
    if (d < usual.d / 4 || d > usual.d * 4 + 0.002 || share < MIN) out.push(`at ${(t / 3600).toFixed(2)} h: a step changes ${d}, usual ${usual.d}; glyphs on ${share}`);
  }
  // Across a restart a step changes no more than usual.
  const across = changed(at(RESTART * 3 - step), at(RESTART * 3));
  if (across > usual.d * 4 + 0.002) out.push(`across a restart a step changes ${across}, usual ${usual.d}`);
  const before = fieldClock(RESTART - 1), early = fieldClock(1234.5);
  if (early.time !== 1234.5 || early.fade !== 0 || before.time !== RESTART - 1) out.push('fieldClock changes the first hours');
  for (const t of [1e15, 1e20, Number.MAX_VALUE]) { const c = fieldClock(t); if (!(c.time >= 0 && c.time < RESTART && c.fade >= 0 && c.fade <= 1)) out.push(`fieldClock(${t}) gives ${JSON.stringify(c)}`); }
  b.stop(); cv.remove();
  return out.length ? out.join('; ') : true;
});
await check('colours: the default ribbon given as colours is the default', () => {
  const a = stopsFrom([...STOPS].map((c) => c.toUpperCase())), b = stopsFrom();
  return a.length === b.length && a.every((v, i) => v === b[i]) ? true : `${a.length / 3} stops, not ${b.length / 3}`;
});
await check('backdrop: the same options every frame draw nothing new', async () => {
  const cv = fresh(), gl = cv.getContext('webgl');
  let draws = 0;
  const draw = gl.drawArrays;
  gl.drawArrays = function (...args) { draws++; return draw.apply(this, args); };
  const b = ascii(cv, { clock: () => 5, onFrame: (bd) => bd.set({ fps: 0, density: 1, dim: 1, colors: ['#ff0000', '#00ff88'] }) });
  await frames(3); draws = 0;
  await frames(6);
  b.stop(); cv.remove(); gl.drawArrays = draw;
  return draws === 0 ? true : `${draws} draws in 6 frames`;
});

// More colours than the six of the field's own: every one of them shows (the small files once lost all past the sixth).
await check('colours: ten given, the last of them show too', async () => {
  const cv = fresh(), b = ascii(cv, { paused: true, density: 2, colors: [...Array(6).fill('#ff0000'), ...Array(4).fill('#00ff00')] });
  let green = 0;
  for (const t of [31, 64, 100, 140]) { b.frame(t); const d = read(cv).data; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 60 && d[i + 1] > d[i]) green++; }
  b.stop(); cv.remove();
  return green > 50 ? true : `${green} green pixels`;
});
// A slow spell isn't for ever: after a try back that failed it tries again, later each time.
await check('backdrop: full detail is tried again after each slow spell, later each time', async () => {
  const { engine } = await import('../../src/field.js'), slow = engine.slowMachine(null), o = { adapt: true }, waits = [];
  // Frames of `ms` until the detail is `goal`: how long it took, in seconds.
  const until = (ms, goal) => { let gone = 0; while (slow.quality !== goal && gone < 1e6) { slow.drawn(0, true); slow.measure(ms, o); gone += ms; } return gone / 1000; };
  until(100, 0.5);
  for (let k = 0; k < 3; k++) { waits.push(Math.round(until(10, 1))); until(100, 0.5); }
  return waits.join() === '10,60,360' ? true : `tried again after ${waits} s`;
});
