// The modules as a whole, the tokens, the fonts and the demo.
import { check, exports, read, same, sleep } from './page.js';
import { ascii } from '../../src/ascii.js';
import * as mark from '../../src/mark.js';

// Every module loads, and says what it exports.
for (const m of ['field', 'ascii', 'mark', 'name', 'drop', 'tokens', 'agent', 'molten', 'obsidian', 'carve', 'pass', 'errors']) {
  await check(`loads ${m}.js`, async () => { exports[m] = Object.keys(await import(`../../src/${m}.js`)).sort(); });
}

// The blink is written twice: tokens.js (`blink`, for canvases) and name.css (name-blink, so the name needs no
// tokens.css). They must say the same: on for the same share of the same period.
await check('blink: tokens.js and name.css say the same', async () => {
  const { blink, blinkOn } = await import('../../src/tokens.js');
  // A sheet read apart from the page, so tokens.css changes nothing here.
  const sheet = async (file) => { const s = new CSSStyleSheet(); s.replaceSync(await (await fetch(`../src/${file}`)).text()); return [...s.cssRules]; };
  // The share of the period a blink's keyframes are on: opacity 1 up to it, 0 from it on, with a hard turn.
  const share = (rules, name) => {
    const k = rules.find((r) => r instanceof CSSKeyframesRule && r.name === name);
    if (!k) return `no @keyframes ${name}`;
    const at = [...k.cssRules].flatMap((r) => r.keyText.split(',').map((p) => [parseFloat(p) / 100, r.style.opacity])).sort((a, b) => a[0] - b[0]);
    const off = at.findIndex(([, o]) => o === '0');
    if (off < 1 || at[0][0] !== 0 || at.at(-1)[0] !== 1 || at.some(([, o], i) => o !== (i < off ? '1' : '0'))) return `${name} is not on, then off: ${k.cssText}`;
    return at[off][0] - at[off - 1][0] <= 0.002 ? at[off][0] : `${name} fades from ${at[off - 1][0]} to ${at[off][0]}`;
  };
  const name = await sheet('name.css'), out = [];
  for (const [file, got] of [['name.css name-blink', share(name, 'name-blink')]]) {
    if (got !== blink.on) out.push(`${file}: on for ${got}, tokens.js says ${blink.on}`);
  }
  const cursor = name.find((r) => r.selectorText === '.name[data-typing="blink"]::after');
  if (!cursor) out.push('name.css has no blinking cursor');
  else {
    const st = cursor.style;
    if (st.animationName !== 'name-blink' || parseFloat(st.animationDuration) * 1000 !== blink.period || !st.animationDuration.endsWith('s') || st.animationDuration.endsWith('ms') || st.animationIterationCount !== 'infinite') out.push(`name.css: the cursor's animation is ${st.animation}, tokens.js says ${blink.period} ms`);
  }
  // blinkOn follows `blink`: on just before the share of the period, off from it on.
  const turn = blink.period * blink.on;
  if (!blinkOn(0) || !blinkOn(turn - 1) || blinkOn(turn) || blinkOn(blink.period - 1) || !blinkOn(blink.period)) out.push('blinkOn does not follow blink');
  return out.length ? out.join('; ') : true;
});

// Fonts: the name and labels wait for their face; text shows at once in a fallback with Inter's lines.
await check('fonts: block for the name and labels, swap for text', () => {
  const want = { 'JetBrains Mono': 'block', 'Geist Mono': 'block', 'Major Mono Display': 'block', Inter: 'swap', 'Mona Sans': 'swap', 'Plus Jakarta Sans': 'block' };
  const got = {};
  for (const f of document.fonts) got[f.family.replace(/["']/g, '')] = f.display;
  const wrong = Object.entries(want).filter(([k, v]) => got[k] !== v).map(([k, v]) => `${k} ${got[k]} (not ${v})`);
  return wrong.length ? wrong.join('; ') : true;
});
// A letter the Latin file has (Turkish ı, French œ) is drawn from it: the Latin Extended file isn't fetched for it.
// In a page of its own, so no other check has fetched either file yet.
for (const [fam, wt] of [['Mona Sans', 900], ['Plus Jakarta Sans', 520], ['JetBrains Mono', 400]]) await check(`fonts: ${fam} fetches the Latin Extended file only for letters it alone has`, async () => {
  const frame = document.createElement('iframe');
  frame.srcdoc = `<link rel="stylesheet" href="${new URL('../src/fonts.css', location.href)}"><script>
    const files = () => [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === '${fam}').map((f) => f.status).join(' ');
    document.fonts.load('${wt} 20px "${fam}"', 'Atahan Kılıç, œuvre, Straße').then(() => { const a = files(); document.fonts.load('${wt} 20px "${fam}"', 'ş').then(() => parent.postMessage({ fonts: [a, files()] }, '*')); });
  <\/script>`;
  const got = new Promise((r) => addEventListener('message', function on(e) { if (e.data && e.data.fonts) { removeEventListener('message', on); r(e.data.fonts); } }));
  document.body.append(frame);
  const [latin, ext] = await got;
  frame.remove();
  if (latin !== 'loaded unloaded') return `Latin text left the two files ${latin} (not loaded unloaded)`;
  return ext === 'loaded loaded' ? true : `ş left them ${ext}`;
});
// Mona Sans is one variable face: its Latin and Latin Extended files both load, and its width and weight axes move.
await check('fonts: Mona Sans, both files and both axes', async () => {
  await document.fonts.load('900 20px "Mona Sans"', 'Aa');
  await document.fonts.load('900 20px "Mona Sans"', 'ş');
  const faces = [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === 'Mona Sans');
  const out = [];
  if (faces.length !== 2) out.push(`${faces.length} faces, not 2`);
  for (const f of faces) if (f.status !== 'loaded') out.push(`a face is ${f.status}`);
  const w = (stretch, weight) => { const d = document.createElement('span'); d.textContent = 'WHO WE ARE'; Object.assign(d.style, { fontFamily: '"Mona Sans", monospace', fontSize: '40px', fontStretch: stretch, fontWeight: weight, whiteSpace: 'nowrap', position: 'absolute' }); document.body.append(d); const r = d.getBoundingClientRect().width; d.remove(); return r; };
  if (!(w('75%', 900) < w('125%', 900) * 0.8)) out.push(`width axis: 75 % ${w('75%', 900).toFixed(0)} px, 125 % ${w('125%', 900).toFixed(0)} px`);
  if (!(w('100%', 200) < w('100%', 900) * 0.98)) out.push(`weight axis: 200 ${w('100%', 200).toFixed(0)} px, 900 ${w('100%', 900).toFixed(0)} px`);
  return out.length ? out.join('; ') : true;
});
await check('fonts: Inter Fallback keeps Inter\'s lines', async () => {
  const face = [...document.fonts].find((f) => f.family.replace(/["']/g, '') === 'Inter Fallback');
  if (!face) return 'no Inter Fallback face';
  await document.fonts.load('400 16px Inter');
  await document.fonts.load('700 16px Inter');
  // No Arial or a metric twin on this machine: nothing to measure (CI installs Liberation Sans, so there it fails).
  try { await document.fonts.load("700 16px 'Inter Fallback'"); await face.load(); } catch { return { skip: 'no Arial, Liberation Sans or Arimo here' }; }
  if (![...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Inter Fallback' && f.status === 'loaded')) return { skip: 'no Arial, Liberation Sans or Arimo here' };
  const box = (fam, size, width, text) => {
    const d = document.createElement('div'); d.textContent = text;
    Object.assign(d.style, { fontFamily: fam, fontSize: size + 'px', width: width ? width + 'px' : 'auto', lineHeight: 'normal', position: 'absolute', whiteSpace: width ? 'normal' : 'nowrap' });
    document.body.append(d); const r = d.getBoundingClientRect(); d.remove(); return r;
  };
  const out = [];
  for (const size of [10, 12, 14, 16, 20, 24, 32, 48, 72]) {
    const a = box("'Inter'", size, 0, 'Hxg'), b = box("'Inter Fallback'", size, 0, 'Hxg');
    if (a.height !== b.height) out.push(`${size}px: a line ${b.height}, Inter ${a.height}`);
  }
  const text = 'One workspace for your idea: its canvas, tasks and conversations, and an agent that knows all of it.';
  // Regular and bold (each has a face of its own): the same width within 2 %.
  for (const weight of [400, 700]) {
    const at = (fam) => { const d = document.createElement('span'); d.textContent = text; Object.assign(d.style, { fontFamily: fam, fontSize: '16px', fontWeight: weight, whiteSpace: 'nowrap', position: 'absolute' }); document.body.append(d); const w = d.getBoundingClientRect().width; d.remove(); return w; };
    const wi = at("'Inter'"), wf = at("'Inter Fallback'");
    if (Math.abs(wf / wi - 1) > 0.02) out.push(`at ${weight} a sentence ${wf.toFixed(0)} px wide, Inter ${wi.toFixed(0)}`);
  }
  return out.length ? out.join('; ') : true;
});

// tokens.css says what tokens.js says: each colour and ease, under --atem-<name> (and the CSS has none of its own).
await check('tokens: tokens.css and tokens.js say the same', async () => {
  const { colors, ease } = await import('../../src/tokens.js');
  const s = new CSSStyleSheet(); s.replaceSync(await (await fetch('../src/tokens.css')).text());
  const root = [...s.cssRules].find((r) => r.selectorText === ':root'), css = {};
  for (const p of root.style) if (p.startsWith('--atem-')) css[p.slice(7)] = root.style.getPropertyValue(p).trim();
  const js = { ...colors, ...Object.fromEntries(Object.entries(ease).map(([k, v]) => [`ease-${k}`, v])) };
  const norm = (v) => v.replace(/\s+/g, '').toLowerCase();
  const out = [];
  for (const [k, v] of Object.entries(js)) if (norm(css[k] || '') !== norm(v)) out.push(`${k}: tokens.js ${v}, tokens.css ${css[k]}`);
  const fonts = ['mono', 'sans', 'display'];
  for (const k of Object.keys(css)) if (!(k in js) && !fonts.includes(k)) out.push(`--atem-${k} is only in tokens.css`);
  for (const k of fonts) if (!css[k]) out.push(`no --atem-${k}`);
  return out.length ? out.join('; ') : true;
});

// The playground (demo.html, `npm run demo`) loads without an error and draws every product's marks.
await check('demo.html loads, without errors, with every mark', async () => {
  const html = await (await fetch('../demo.html')).text();
  const watch = `<base href="${new URL('../', location.href)}"><script>window.errors = []; addEventListener('error', (e) => errors.push(e.message || String(e))); addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));<\/script>`;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width: 1200px; height: 800px';
  frame.srcdoc = html.replace('<head>', '<head>' + watch);
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const w = frame.contentWindow, want = Object.keys(mark.products).length * 2;
  let marks = 0;
  for (let k = 0; k < 100 && (marks = w.document.querySelectorAll('#marks canvas.icon').length) < want; k++) await sleep(50);
  await sleep(200);
  const errors = [...w.errors];
  frame.remove();
  if (errors.length) return `errors: ${errors.join('; ')}`;
  return marks === want ? true : `${marks} icons drawn, not ${want}`;
});
// Turkish, Polish and Czech letters are the face's own, as wide as its others, not another font's put in.
await check('fonts: JetBrains Mono has the Latin Extended letters itself', async () => {
  const c = document.createElement('canvas').getContext('2d'), text = 'ğşıĞİŞẞąęłřů', out = [];
  await Promise.all([document.fonts.load('400 40px "JetBrains Mono"', 'a'), document.fonts.load('400 40px "JetBrains Mono"', text)]);
  const drawn = (ch, font) => { c.canvas.width = 60; c.canvas.height = 80; c.font = font; c.fillText(ch, 5, 55); return c.canvas.toDataURL(); };
  for (const ch of text) for (const other of ['serif', 'sans-serif', 'monospace']) if (drawn(ch, `400 40px "JetBrains Mono", ${other}`) === drawn(ch, `400 40px ${other}`)) out.push(`${ch} is ${other}'s`);
  return out.length ? out.join('; ') : true;
});
