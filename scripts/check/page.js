// Every check the kit can make of itself in a browser; scripts/check.mjs reads the result. Each check is a name and
// either true or a reason; `shots` are pictures to look at (CI keeps them).
export const results = {}, shots = {}, exports = {};
// Headless Chrome on virtual time runs almost no animation frames: the checks run them, one by one (`frames`).
export const queue = new Map(); let ids = 0;
window.requestAnimationFrame = (cb) => { queue.set(++ids, cb); return ids; };
window.cancelAnimationFrame = (id) => queue.delete(id);
// Nor does it lay the page out between frames, so ResizeObserver is driven by `frames` too: after a frame's callbacks,
// each observer is told of the boxes whose size is new since it was last told (the first time, all), as a browser does.
export const observers = new Set();
// (the browser's own measuring isn't a page's layout read: `layoutReads` doesn't count it)
export let browser = false;
export const measuring = (f) => { browser = true; try { return f(); } finally { browser = false; } };
// Counts the reads of a canvas's CSS box (each lays the page out if it changed) while `run` runs.
export const layoutReads = async (run) => {
  const E = Element.prototype, real = {};
  let n = 0;
  for (const k of ['clientWidth', 'clientHeight']) {
    real[k] = Object.getOwnPropertyDescriptor(E, k);
    Object.defineProperty(E, k, { configurable: true, get() { if (!browser && this instanceof HTMLCanvasElement) n++; return real[k].get.call(this); } });
  }
  try { await run(); } finally { for (const k in real) Object.defineProperty(E, k, real[k]); }
  return n;
};
window.ResizeObserver = class {
  constructor(cb) { this.cb = cb; this.boxes = new Map(); }
  observe(el) { this.boxes.set(el, null); observers.add(this); }
  unobserve(el) { this.boxes.delete(el); }
  disconnect() { this.boxes.clear(); observers.delete(this); }
};
// And IntersectionObserver, driven the same way after those: here a canvas in the page is in view wherever it sits, until
// a check scrolls it `gone`; one out of the page, or with no box, isn't. Its observer is told when that is new (the
// first time, always), as a browser does, so a check's other canvases rest for nothing.
export const sights = new Set(), gone = new Set();
window.IntersectionObserver = class {
  constructor(cb) { this.cb = cb; this.of = new Map(); }
  observe(el) { this.of.set(el, null); sights.add(this); }
  unobserve(el) { this.of.delete(el); }
  disconnect() { this.of.clear(); sights.delete(this); }
};
export const frames = async (n = 3, ms = 17) => {
  for (let k = 0; k < n; k++) {
    await new Promise((r) => setTimeout(r, ms));
    const due = [...queue.values()]; queue.clear();
    for (const cb of due) cb(performance.now());
    for (const ob of [...observers]) {
      const told = [];
      for (const [el, was] of ob.boxes) { const size = measuring(() => `${el.clientWidth}x${el.clientHeight}`); if (size !== was) { ob.boxes.set(el, size); told.push({ target: el }); } }
      if (told.length) ob.cb(told, ob);
    }
    for (const ob of [...sights]) {
      const told = [];
      for (const [target, was] of ob.of) {
        const boundingClientRect = measuring(() => target.getBoundingClientRect()), isIntersecting = boundingClientRect.width > 0 && !gone.has(target);
        if (isIntersecting !== was) { ob.of.set(target, isIntersecting); told.push({ target, isIntersecting, boundingClientRect }); }
      }
      if (told.length) ob.cb(told, ob);
    }
  }
};

// The GPU's compiler works in real time, which a page on virtual time doesn't wait for: here a backdrop's programs are
// made one by one, as on a context without KHR_parallel_shader_compile (CI's SwiftShader has none), except where a check
// gives a context the extension itself (`parallel`: what getExtension gives, or null).
export const context = { parallel: null };
{
  const P = WebGLRenderingContext.prototype, get = P.getExtension;
  P.getExtension = function (name) { return name === 'KHR_parallel_shader_compile' ? (context.parallel ? context.parallel(this, get.call(this, name)) : null) : get.call(this, name); };
}

// Every context here says it is a graphics card, so the checks of giving way start from full detail wherever they run
// (CI draws in SwiftShader, which a backdrop knows and starts at half for). Starting at half on a software one has its
// own check, on stand-in contexts.
for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
  const get = P.getParameter;
  P.getParameter = function (p) { return p === 0x1f01 || p === 0x9246 ? 'check: a graphics card' : get.call(this, p); };
}

export const check = async (name, fn) => { document.getElementById('out').textContent = 'pending at ' + name; try { const r = await fn(); results[name] = r === undefined ? true : r; } catch (e) { results[name] = String(e && e.stack || e); } };

// Read a canvas back: the share of pixels away from a colour, and the picture.
export const read = (cv) => {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const x = c.getContext('2d'); x.drawImage(cv, 0, 0);
  return { data: x.getImageData(0, 0, c.width, c.height).data, url: c.toDataURL('image/png') };
};
export const away = (data, [r, g, b], by = 24) => {
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) > by) n++;
  return n / (data.length / 4);
};
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Glyphs on at least this share of a picture: the field covers about 2 % of these frames (a sparse one less), on a GPU
// and on SwiftShader; a field gone blank covers none.
export const MIN = 0.002;

export const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// A fresh canvas in the page, and a wait of some animation frames.
export const fresh = () => { const cv = document.createElement('canvas'); cv.className = 'b'; document.body.append(cv); return cv; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const lit = (data, bg) => away(data, bg);
// A WebGL canvas can be read only in the frame it was drawn in (after that the browser may clear it, as SwiftShader
// does): make it draw once more, with nothing changed that shows, and read it then.
export const redrawn = async (b, cv) => { b.set({ onFrame: () => {} }); await frames(1); return read(cv).data; };
