// Backdrops and agents out of view, and no layout read a frame.
import { away, browser, check, frames, fresh, gone, layoutReads, observers, queue, read, sights } from './page.js';
import { ascii } from '../../src/ascii.js';

// Drawing every frame reads no canvas's CSS box (which would lay the page out each frame): it is measured when the
// browser says the size changed. A resize is still followed.
await check('backdrops: no layout read a frame; a new size is still drawn', async () => {
  const { obsidian } = await import('../../src/obsidian.js'), { carve } = await import('../../src/carve.js');
  const out = [];
  for (const [name, make] of [['obsidian', (cv) => obsidian(cv, { fps: 1000 })], ['ascii', (cv) => ascii(cv, { fps: 1000 })], ['carve', (cv) => carve(cv)]]) {
    const cv = fresh(), b = make(cv);
    await frames(3);
    const n = await layoutReads(() => frames(20));
    cv.style.width = '340px'; await frames(2);
    const width = cv.width;
    b.stop(); cv.remove();
    if (n) out.push(`${name}: ${n} reads in 20 frames`);
    if (width !== 340 * Math.min(Math.max(devicePixelRatio, 1), 2)) out.push(`${name}: ${width} px wide after a resize to 340`);
  }
  return out.length ? out.join('; ') : true;
});

// Out of view: a canvas scrolled away (`gone`, told as a browser tells it) rests, and comes back as it would be by then.
{
  const { obsidian } = await import('../../src/obsidian.js'), { carve } = await import('../../src/carve.js');
  const { agent } = await import('../../src/agent.js'), { molten, mirror } = await import('../../src/molten.js');
  const backdrops = [['obsidian', obsidian], ['ascii', ascii], ['carve', carve]], living = [['agent', agent], ['molten', molten]];
  // What is drawn on a canvas while `run` runs (WebGL's draws, or an agent's pictures).
  const drawn = async (cv, run) => {
    let n = 0;
    const G = WebGLRenderingContext.prototype, C = CanvasRenderingContext2D.prototype, real = [G.drawArrays, C.drawImage];
    G.drawArrays = function (...a) { if (this.canvas === cv) n++; return real[0].apply(this, a); };
    C.drawImage = function (...a) { if (this.canvas === cv) n++; return real[1].apply(this, a); };
    try { await run(); } finally { [G.drawArrays, C.drawImage] = real; }
    return n;
  };
  // Each on a clock moved by hand (`pass` ms, so its frames needn't wait), on a canvas of its own; `asked()`: the frames it has asked for.
  let now = 0;
  const pass = (ms) => { now += ms; };
  const steps = async (n, ms = 20) => { for (let k = 0; k < n; k++) { pass(ms); await frames(1, 0); } };
  const leave = async (cv) => { gone.add(cv); await steps(2); };
  const back = async (cv) => { gone.delete(cv); await steps(1); };
  const away = (name, make, options, run) => check(name, async () => {
    const real = performance.now, before = queue.size, watching = sights.size, cv = fresh(), out = [];
    now = real.call(performance); performance.now = () => now;
    let b = null;
    try {
      b = make(cv, options);
      await run({ b, cv, out, asked: () => queue.size - before });
      b.stop();
      if (sights.size !== watching) out.push('after stop() it still watches where its canvas is');
    } finally { performance.now = real; if (b) b.stop(); gone.delete(cv); cv.remove(); }
    return out.length ? out.join('; ') : true;
  });
  // The picture of a backdrop held at t, with these options (and its canvas this wide).
  const still = async (make, options, t, width, then = async () => {}) => {
    const cv = fresh(); if (width) cv.style.width = width;
    const b = make(cv, { ...options, paused: true });
    await then(b); b.frame(t);
    const { data } = read(cv); b.stop(); cv.remove();
    return data;
  };
  // The share of px two pictures differ in.
  const apart = (a, b) => { if (a.length !== b.length) return 1; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n / (a.length / 4); };

  for (const [name, make] of [...backdrops, ...living]) {
    await away(`${name}: out of view it asks for no frames and draws nothing; back in view it goes on`, make, {}, async ({ cv, out, asked }) => {
      await steps(4); await leave(cv);
      if (asked()) out.push(`out of view: ${asked()} frames asked for`);
      let n = await drawn(cv, () => steps(20));
      if (n || asked()) out.push(`out of view: ${n} draws in 20 frames`);
      await back(cv);
      n = await drawn(cv, () => steps(1, 40));
      if (!n) out.push('back in view: the first frame drew nothing');
      if (asked() !== 1) out.push(`back in view: ${asked()} frames asked for, not 1`);
    });
    await away(`${name}: a canvas not in the page goes on drawing, as before the browser has said where one is`, make, {}, async ({ b, cv, out, asked }) => {
      const loose = document.createElement('canvas'); loose.width = 300; loose.height = 150;
      const c = make(loose);
      try {
        await steps(4);
        const n = await drawn(loose, () => steps(6, 40));
        if (!n || asked() !== 2) out.push(`not in the page: ${n} draws, ${asked()} frames asked for by the two`);
      } finally { c.stop(); }
    });
    await away(`${name}: without IntersectionObserver it draws wherever it is`, (cv, o) => {
      const was = window.IntersectionObserver;
      window.IntersectionObserver = undefined;
      try { return make(cv, o); } finally { window.IntersectionObserver = was; }
    }, {}, async ({ cv, out }) => {
      await steps(3); await leave(cv);
      if (!(await drawn(cv, () => steps(6, 40)))) out.push('it drew nothing');
    });
    await away(`${name}: stop() out of view, and a canvas mounted twice, leave nothing behind`, make, {}, async ({ b, cv, out, asked }) => {
      b.stop();
      const c = make(cv), one = sights.size;
      await steps(3); await leave(cv); c.stop();
      if (asked()) out.push(`stopped: ${asked()} frames asked for`);
      await back(cv); await steps(2);
      if (asked()) out.push(`stopped and in view again: ${asked()} frames asked for`);
      // (the checks' own other observers aside, one while it lives, none after)
      if (one - sights.size !== 1) out.push(`${one - sights.size} observers for a canvas mounted twice, not 1`);
    });
  }

  for (const [name, make] of backdrops) {
    // Where its field is after `s` seconds, from the start (carve's and obsidian's say so themselves).
    const speed = { obsidian: 0.57, ascii: 1, carve: 1.3 }[name];
    await away(`${name}: back in view its first frame is the moment it would be at, the time away in its clock`, make, {}, async ({ b, cv, out }) => {
      await steps(4); const t0 = now, before = b.time;
      await leave(cv); pass(60000);
      if (b.time !== undefined && Math.abs(b.time - before - (speed * (now - t0)) / 1000) > 0.1) out.push(`time out of view: ${b.time}, ${(now - t0) / 1000} s after ${before}`);
      await back(cv);
      let first = null; const n = await drawn(cv, async () => { await steps(1, 40); first = read(cv).data; });
      if (!n) out.push('nothing drawn on the way back');
      // ascii doesn't say its time: its clock ran from 0 with the page's, in steps of 1/30 s.
      const t = b.time ?? Math.floor(((now - t0 + 80) / 1000) * 30) / 30;
      let best = 1;
      for (const at of b.time === undefined ? [t - 1 / 30, t, t + 1 / 30] : [t]) best = Math.min(best, apart(first, await still(make, name === 'carve' ? { start: at } : {}, at)));
      if (best > 0.002) out.push(`its first picture is ${(best * 100).toFixed(2)}% apart from that moment's`);
      if (b.time !== undefined && Math.abs(t - before - (speed * (now - t0)) / 1000) > 0.1) out.push(`time back in view: ${t}, not ${before + (speed * (now - t0)) / 1000}`);
    });
    await away(`${name}: what changes out of view asks for no frames, and is there in the first frame back`, make, {}, async ({ b, cv, out, asked }) => {
      await steps(4); await leave(cv);
      const n = await drawn(cv, async () => {
        for (let k = 0; k < 5; k++) { b.set({ theme: 'light' }); b.setDim(0.5 + k / 100); if (b.setTint) b.setTint('#ff0000', 0.9); if (b.setMask) b.setMask('covering', k / 10); if (asked()) out.push(`a change asked for ${asked()} frames`); await steps(1); }
        if (b.setMask) b.setMask('off');
        cv.style.width = '330px'; await steps(3);
        dispatchEvent(new Event('resize')); await steps(2);
      });
      if (n || asked()) out.push(`out of view: ${n} draws, ${asked()} frames asked for`);
      pass(3000); await back(cv); await steps(1, 40);
      const first = read(cv).data;
      if (cv.width !== 330) out.push(`${cv.width} px wide after a resize to 330`);
      const settle = async (c) => { if (c.setTint) c.setTint('#ff0000', 0.9); await steps(3, 2000); };
      const t = b.time ?? (() => { b.set({ paused: true }); return null; })();
      if (t !== null) { const by = apart(first, await still(make, { theme: 'light', dim: 0.54, ...(name === 'carve' ? { start: t } : {}) }, t, '330px', settle)); if (by > 0.002) out.push(`the first picture back is ${(by * 100).toFixed(2)}% apart from the one asked for`); }
      else if (Math.abs(first[0] - 243) > 2) out.push(`the corner is ${first.slice(0, 3)}, not the light theme's`);
    });
    await away(`${name}: with a hook it goes on out of view, and rests once the hook is gone`, make, {}, async ({ b, cv, out, asked }) => {
      let told = 0;
      await steps(3); await leave(cv);
      const hooks = name === 'carve' ? ['onFrame'] : ['onFrame', 'onDrawn'];
      for (const hook of hooks) {
        told = 0; b.set({ [hook]: () => told++ });
        const n = await drawn(cv, () => steps(10, 40));
        if (told < 9 || !n) out.push(`${hook}: told ${told} times in 10 frames, ${n} draws`);
        b.set({ [hook]: null }); await steps(2);
        if (asked()) out.push(`${hook} gone: still asking`);
      }
      if (name === 'carve') return;
      // molten's world: a backdrop out of view goes on being mirrored.
      const w = mirror(64, 40); b.set({ onDrawn: () => w.copy(cv) }); await steps(6, 40);
      if (w.stamp < 5) out.push(`mirrored ${w.stamp} times in 6 frames`);
    });
    await away(`${name}: frame(t) out of view draws at once and asks for nothing; paused it stays paused`, make, { paused: true }, async ({ b, cv, out, asked }) => {
      await steps(4); await leave(cv);
      const n = await drawn(cv, async () => b.frame(64));
      if (!n || asked()) out.push(`frame(64): ${n} draws, ${asked()} frames asked for`);
      pass(30000);
      const m = await drawn(cv, async () => { await back(cv); await steps(3); });
      if (m || asked()) out.push(`paused, back in view: ${m} draws, ${asked()} frames asked for`);
      if (b.time !== undefined && b.time !== 64) out.push(`paused, time went from 64 to ${b.time}`);
      // Held while it is out of view: from that moment on, not from the last one seen.
      b.set({ paused: false }); await steps(2, 40); await leave(cv);
      pass(30000); b.set({ paused: true }); const held = b.time;
      pass(30000); await back(cv); await steps(2, 40);
      if (b.time !== held) out.push(`held at ${held} out of view, back at ${b.time}`);
      b.set({ paused: false }); await steps(1, 40);
      if (held !== undefined && !(b.time - held < 0.2)) out.push(`started again it went from ${held} to ${b.time}`);
    });
    await away(`${name}: shown again from display: none it is drawn in that very frame`, make, {}, async ({ cv, out, asked }) => {
      await steps(3); await leave(cv);
      cv.style.display = 'none'; await steps(3, 40);
      gone.delete(cv); cv.style.display = '';
      const n = await drawn(cv, () => steps(1, 40));
      if (!n) out.push('the frame that shows it drew nothing');
      await steps(1);
      if (asked() !== 1) out.push(`${asked()} frames asked for after, not 1`);
      await leave(cv); if (asked()) out.push('out of view again: still asking');
    });
    await away(`${name}: the time out of view is no slow frame`, make, {}, async ({ b, cv, out }) => {
      await steps(4, 16);
      for (let k = 0; k < 12; k++) { gone.add(cv); await steps(2, 16); pass(300); gone.delete(cv); await steps(3, 16); }
      if (b.quality !== 1) out.push(`quality ${b.quality} after 12 short absences`);
    });
  }
  await away('obsidian: a new speed, at(t) or a clock out of view counts from then', obsidian, { speed: 1 }, async ({ b, cv, out }) => {
    const near = (what, want) => { if (!(Math.abs(b.time - want) < 0.05)) out.push(`${what}: ${b.time}, not ${want}`); };
    await steps(3); await leave(cv);
    b.at(100); near('at(100)', 100); pass(10000); near('10 s on', 110);
    b.set({ speed: 0 }); pass(10000); near('held by speed 0', 110);
    b.set({ speed: 2 }); pass(10000); near('10 s at speed 2', 130);
    await back(cv); await steps(1); near('back in view', 130.08);
    await leave(cv); b.set({ clock: () => 7 }); near('a clock from outside', 7);
  });
  await away('carve: a sweep out of view comes to its end, asked for there or under way', carve, { face: 'stone', live: 0 }, async ({ b, cv, out, asked }) => {
    await steps(3); await leave(cv);
    for (const [to, live] of [['glyphs', 1], ['stone', 0]]) {
      let kept = false, last = 0;
      if (to === 'stone') { await back(cv); await steps(2); }
      b.sweep({ x: 10, y: 10, to, duration: 0.4, step: (k) => (last = k) }).then(() => (kept = true));
      if (to === 'stone') { await steps(3); await leave(cv); if (kept) out.push('the sweep ended before it was out of view'); }
      for (let k = 0; k < 60 && !kept; k++) await steps(1);
      const o = b.options;
      if (!kept || last !== 1 || o.face !== to || o.live !== live) out.push(`to ${to}: kept ${kept}, step told ${last}, face ${o.face}, live ${o.live}`);
      await steps(2); if (asked()) out.push(`after the sweep to ${to}: still asking`);
    }
  });
  await away('carve: set({ start }) out of view goes on from there', carve, {}, async ({ b, cv, out }) => {
    await steps(3); await leave(cv); pass(20000);
    b.set({ start: 200 }); if (Math.abs(b.time - 200) > 0.001) out.push(`time ${b.time} right after`);
    pass(10000); await back(cv); await steps(1);
    if (Math.abs(b.time - 213) > 0.1) out.push(`time ${b.time} 10 s after, not 213`);
  });
  await away('agent: back in view it is as one that never left, its mood taken', agent, {}, async ({ b, cv, out, asked }) => {
    const other = fresh(), twin = agent(other);
    try {
      await steps(4); await leave(cv);
      for (const x of [b, twin]) x.set({ mood: 'thinking' });
      if (asked() !== 1) out.push(`a mood set out of view: ${asked()} frames asked for by the two, not 1`);
      await steps(80, 40); await back(cv); await steps(1, 40);
      const by = apart(read(cv).data, read(other).data);
      if (by > 0.01) out.push(`${(by * 100).toFixed(2)}% apart from one always in view`);
    } finally { twin.stop(); other.remove(); }
  });
}
