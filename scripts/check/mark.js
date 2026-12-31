// The mark and the name.
import { check, context, frames, measuring, rgb, same, shots, sleep } from './page.js';
import * as mark from '../../src/mark.js';

const hue = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return h * 60; };
// The favicon, pixel by pixel: the cursor 8 × 16 at (4, 0), filled edge to edge and nothing round it; in its product's
// colours (many for ATEM); and favicon.svg the same picture as the canvas draws.
for (const [product, hues] of [['atem', null], ['ns', (h) => h >= 170 && h <= 235], ['orrery', (h) => h >= 330 || h <= 12], ['backoffice', (h) => h <= 45 || (h >= 170 && h <= 250)]]) {
  await check(`favicon pixels, ${product}`, async () => {
    const draw = (px) => { const cv = document.createElement('canvas'); cv.width = cv.height = px; mark.icon(cv.getContext('2d'), px, { product }); return cv; };
    for (const px of [16, 32, 48]) {
      const d = draw(px).getContext('2d').getImageData(0, 0, px, px).data, bins = new Set();
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const [r, g, b, a] = d.slice((y * px + x) * 4, (y * px + x) * 4 + 4), inCursor = x >= px / 4 && x < px * 3 / 4;
        if (inCursor !== (a === 255) || (!inCursor && a !== 0)) return `${px}: (${x}, ${y}) has alpha ${a}`;
        if (!inCursor) continue;
        const h = hue(r, g, b), strong = Math.max(r, g, b) - Math.min(r, g, b) > 30;
        if (h >= 0 && strong) { bins.add(Math.floor(h / 30)); if (hues && !hues(h)) return `${px}: (${x}, ${y}) is ${[r, g, b]} (hue ${h.toFixed(0)})`; }
      }
      if (!hues && bins.size < 4) return `${px}: only ${bins.size} hues`;
    }
    const svg = mark.faviconSvg(product);
    if (!svg.includes('<rect x="4" y="0" width="8" height="16" fill="url(#g)"/>')) return `favicon.svg: ${svg}`;
    const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', '<svg width="16" height="16" '));
    await img.decode();
    const cv = draw(48), sv = document.createElement('canvas'); sv.width = sv.height = 48;
    sv.getContext('2d').drawImage(img, 0, 0, 48, 48);
    shots[`favicon-${product}.png`] = cv.toDataURL('image/png').split(',')[1];
    shots[`favicon-${product}-svg.png`] = sv.toDataURL('image/png').split(',')[1];
    const p = cv.getContext('2d').getImageData(0, 0, 48, 48).data, q = sv.getContext('2d').getImageData(0, 0, 48, 48).data;
    let sum = 0, worst = 0;
    for (let i = 0; i < p.length; i++) { const e = Math.abs(p[i] - q[i]); sum += e; worst = Math.max(worst, e); }
    return sum / p.length < 2 && worst < 40 ? true : `favicon.svg is not the canvas's picture: mean ${(sum / p.length).toFixed(2)}, worst ${worst}`;
  });
}
// The cursor is filled, and a drawing of it never moves: the same picture however much time goes by.
await check('colour cursor fills and never moves', async () => {
  const draw = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 100; mark.icon(cv.getContext('2d'), 100, { mode: 'bleed' }); return cv; };
  const a = draw(); await sleep(400); const b = draw();
  const mid = [...a.getContext('2d').getImageData(50, 50, 1, 1).data];
  if (mid[0] + mid[1] + mid[2] < 60) return `the middle of the cursor is ${mid}`;
  return a.toDataURL() === b.toDataURL() ? true : 'the colour cursor moved';
});

// The colour cursor is the favicon's picture, in an icon and after the name: a file shows the cursor a tab shows.
for (const product of Object.keys(mark.products)) {
  await check(`colour cursor is the favicon's picture, ${product}`, () => {
    const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv.getContext('2d'); };
    const differs = (ctx, x, y, w, h, name) => {
      const f = canvas(h, h); mark.icon(f, h, { product });
      const p = ctx.getImageData(x, y, w, h).data, q = f.getImageData(h / 4, 0, w, h).data;
      let sum = 0;
      for (let i = 0; i < p.length; i++) sum += Math.abs(p[i] - q[i]);
      return sum / p.length < 2 ? '' : `${name}: mean ${(sum / p.length).toFixed(2)} off the favicon`;
    };
    const ic = canvas(200, 200); mark.icon(ic, 200, { product, mode: 'bleed' });
    // A cursor 26 × 52 px: 0.43 × 0.86 of ATEM's size (1.04 m in every name), standing on the baseline, 56.
    const alone = product === 'atem', m = 52 / (0.86 * 1.04), wd = canvas(900, 80), cx = mark.wordWidth(wd, { m, product }) - 26, x = Math.ceil(cx) - cx;
    // (56 less what each face's cursor stands under it).
    const down = { atem: 0, ns: 0.02, orrery: 0.026, backoffice: 0.016 }[product] * m;
    mark.word(wd, { m, x, base: (alone ? 56 - 0.14 * m : 56) - down, product });
    return differs(ic, 69, 38, 62, 124, 'icon') || differs(wd, Math.ceil(cx), 4, 26, 52, 'name') || true;
  });
}

// Each product's colour cursor in its own colours: all of them for ATEM, blues for North Star, reds for Orrery.
for (const [product, ok] of [['ns', (h) => h >= 170 && h <= 235], ['orrery', (h) => h >= 330 || h <= 12]]) {
  await check(`colour cursor in its shades, ${product}`, () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 100;
    mark.icon(cv.getContext('2d'), 100, { product, mode: 'bleed' });
    const d = cv.getContext('2d').getImageData(42, 31, 16, 38).data;
    shots[`colour-${product}.png`] = cv.toDataURL('image/png').split(',')[1];
    for (let i = 0; i < d.length; i += 4) {
      const h = hue(d[i], d[i + 1], d[i + 2]);
      if (h >= 0 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 30 && !ok(h)) return `a pixel ${[...d.slice(i, i + 3)]} (hue ${h.toFixed(0)})`;
    }
    return true;
  });
}
await check('colour cursor: ATEM\'s has many colours', () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 100;
  mark.icon(cv.getContext('2d'), 100, { mode: 'bleed' });
  const d = cv.getContext('2d').getImageData(40, 29, 20, 42).data, bins = new Set();
  for (let i = 0; i < d.length; i += 4) { const h = hue(d[i], d[i + 1], d[i + 2]); if (h >= 0) bins.add(Math.floor(h / 30)); }
  return bins.size >= 3 ? true : `only ${bins.size} hues`;
});
// A touch or app icon: the favicon's picture as the cursor (62 % tall), black everywhere else, its edges on whole pixels.
for (const product of Object.keys(mark.products)) {
  await check(`touch icon is the favicon's cursor on black, ${product}`, () => {
    for (const px of [180, 192]) {
      const cv = document.createElement('canvas'); cv.width = cv.height = px;
      mark.icon(cv.getContext('2d'), px, { product, mode: 'bleed' });
      if (px === 180) shots[`touch-${product}.png`] = cv.toDataURL('image/png').split(',')[1];
      const k = px / 100, x0 = Math.round(34.5 * k), y0 = Math.round(19 * k), x1 = Math.round(65.5 * k), y1 = Math.round(81 * k);
      const d = cv.getContext('2d').getImageData(0, 0, px, px).data, hues = new Set();
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const i = (y * px + x) * 4, inside = x >= x0 && x < x1 && y >= y0 && y < y1, sum = d[i] + d[i + 1] + d[i + 2];
        if (d[i + 3] !== 255) return `${px}: a see-through pixel at ${x}, ${y}`;
        if (!inside && sum) return `${px}: colour outside the cursor at ${x}, ${y}`;
        if (inside && sum < 60) return `${px}: the cursor is black at ${x}, ${y}`;
        if (inside) { const h = hue(d[i], d[i + 1], d[i + 2]); if (h >= 0) hues.add(Math.floor(h / 30)); }
      }
      if (product === 'atem' && hues.size < 3) return `${px}: ATEM's has only ${hues.size} hues`;
    }
    return true;
  });
}
await check('mark: measuring the name leaves the context as it was', () => {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '13px serif';
  const w = mark.wordWidth(ctx, { m: 40, product: 'ns' });
  return ctx.font === '13px serif' && w > 0 ? true : `font ${ctx.font}, width ${w}`;
});

// A name of nameHTML's in the page, its faces loaded: name(product, { bare, m }).
const names = async () => {
  await Promise.all(['520 40px "Plus Jakarta Sans"', '400 40px "JetBrains Mono"', '400 40px "Major Mono Display"'].map((f) => document.fonts.load(f)));
  const { nameHTML, typeName } = await import('../../src/name.js');
  return { typeName, name: (p, { bare = false, m = 40 } = {}) => {
    const a = document.createElement('span'); a.className = 'name'; a.style.cssText = `position:absolute;left:0;top:0;--name-size:${m}px`;
    if (p !== 'atem') a.dataset.of = p; if (bare) a.dataset.bare = '';
    a.innerHTML = nameHTML(p, { bare }); document.body.append(a); return a;
  } };
};
// The products' keys, and the name in HTML (name.css, here without tokens.css, as a page may load it): every product
// with a label has its rule under its key, so its label and cursor are in the product's own colour and face.
await check('products: atem, ns, orrery, backoffice, and name.css knows each by its key', async () => {
  const keys = Object.keys(mark.products).join(', ');
  if (keys !== 'atem, ns, orrery, backoffice') return `the products are ${keys}`;
  const out = [], { name } = await names();
  for (const [key, P] of Object.entries(mark.products)) {
    const a = name(key), after = getComputedStyle(a, '::after'), ink = getComputedStyle(a).color;
    if (after.animationName !== 'none' || !after.backgroundImage.startsWith('url(')) out.push(`${key}: at rest its cursor should be its picture, still, and is ${after.backgroundImage.slice(0, 30)}, animation ${after.animationName}`);
    if (P.label) {
      const of = getComputedStyle(a.querySelector('.of')), face = { major: 'Major Mono Display', mono: 'JetBrains Mono', lab: 'Plus Jakarta Sans' }[P.face];
      // The label is written in the name's ink; only Orrery's is in its red.
      const want = key === 'orrery' ? 'rgb(232, 38, 79)' : ink;
      if (of.color !== want) out.push(`${key}: the label is ${of.color}, not ${want}`);
      if (!of.fontFamily.replace(/["']/g, '').startsWith(face)) out.push(`${key}: the label is in ${of.fontFamily}, not ${face}`);
    }
    a.remove();
  }
  return out.length ? out.join('; ') : true;
});
// ATEM in HTML (name.css, the letters in ATEM_HTML's spans) and on a canvas (mark.js) are the same: in Plus Jakarta
// Sans at 520, each letter where the other has it, the cursor as far along, for each product; and name.css's spacing
// is ATEM_SPACING.
await check('name: name.css and mark.js set ATEM alike', async () => {
  await Promise.all(['520 40px "Plus Jakarta Sans"', '400 40px "JetBrains Mono"', '400 40px "Major Mono Display"'].map((f) => document.fonts.load(f)));
  const out = [], m = 40;
  const sheet = new CSSStyleSheet(); sheet.replaceSync(await (await fetch('../src/name.css')).text());
  const rule = (sel) => [...sheet.cssRules].find((r) => r.selectorText === sel);
  const lab = rule('.name .lab');
  if (!lab || lab.style.fontWeight !== '520' || !lab.style.fontFamily.startsWith("'Plus Jakarta Sans'") && !lab.style.fontFamily.startsWith('"Plus Jakarta Sans"')) out.push(`.name .lab is ${lab && lab.style.font}`);
  const track = parseFloat(lab.style.letterSpacing);
  if (Math.abs(track - mark.ATEM_SPACING[3]) > 1e-9) out.push(`.lab's spacing ${track}, ATEM_SPACING says ${mark.ATEM_SPACING[3]}`);
  ['.atem-a', '.atem-t', '.atem-e'].forEach((sel, i) => { const r = rule(sel), v = r && parseFloat(r.style.letterSpacing); if (Math.abs(v - mark.ATEM_SPACING[i]) > 1e-9) out.push(`${sel} ${v}, ATEM_SPACING says ${mark.ATEM_SPACING[i]}`); });
  for (const [key, P] of Object.entries(mark.products)) {
    const a = document.createElement('a'); a.className = 'name'; a.style.cssText = `position:absolute;left:0;top:0;font-size:${m}px`;
    if (P.label) a.dataset.of = key;
    a.innerHTML = `<span class="lab">${mark.ATEM_HTML}</span><span class="slash"></span>` + (P.label ? '<span class="of"></span>' : '');
    if (P.label) a.lastChild.textContent = P.label;
    document.body.append(a);
    const x0 = a.getBoundingClientRect().left, text = a.querySelector('.lab'), xs = [];
    const w = document.createTreeWalker(text, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 1); xs.push(r.getBoundingClientRect().left - x0); }
    const html = a.getBoundingClientRect().width;
    a.remove();
    const ctx = document.createElement('canvas').getContext('2d'), cw = mark.wordWidth(ctx, { m, product: key });
    if (Math.abs(html - cw) > 1) out.push(`${key}: ${html.toFixed(2)} px in HTML, ${cw.toFixed(2)} on a canvas`);
    // Each letter where the other has it: HTML's places against mark.js's, from the same measures.
    const g = document.createElement('canvas').getContext('2d'), s = 1.04 * m;
    g.font = `520 ${s}px "Plus Jakarta Sans"`;
    let add = 0;
    'ATEM'.split('').forEach((ch, i) => { const x = add; add += g.measureText(ch).width + mark.ATEM_SPACING[i] * s; if (Math.abs(x - xs[i]) > 0.75) out.push(`${key}: ${ch} at ${xs[i].toFixed(2)} px in HTML, ${x.toFixed(2)} on a canvas`); });
  }
  return out.length ? out.join('; ') : true;
});
// name.js writes the name and types it; the cursor is one size in every name, the bare ones too; HTML and canvas agree
// on a bare name's and a half-typed name's width; --name-size sizes it.
await check('name: one cursor size, bare and typed names alike in HTML and on a canvas', async () => {
  await Promise.all(['520 40px "Plus Jakarta Sans"', '400 40px "JetBrains Mono"', '400 40px "Major Mono Display"'].map((f) => document.fonts.load(f)));
  const { nameHTML } = await import('../../src/name.js');
  const out = [], m = 40, ctx = document.createElement('canvas').getContext('2d');
  const make = (p, opt = {}, typed) => {
    const a = document.createElement('span'); a.className = 'name'; a.style.cssText = `position:absolute;left:0;top:0;--name-size:${m}px`;
    if (p !== 'atem') a.dataset.of = p; if (opt.bare) a.dataset.bare = '';
    a.innerHTML = nameHTML(p, opt);
    if (typed != null) a.querySelector('.of').textContent = mark.products[p].label.slice(0, typed);
    document.body.append(a); return a;
  };
  const sizes = new Set();
  for (const p of ['atem', 'ns', 'orrery', 'backoffice']) for (const bare of p === 'atem' ? [false] : [false, true]) for (const typed of p === 'atem' || bare ? [undefined] : [undefined, 0, 3]) {
    const a = make(p, { bare }, typed), c = getComputedStyle(a, '::after');
    sizes.add(`${parseFloat(c.width).toFixed(2)}×${parseFloat(c.height).toFixed(2)}`);
    const html = a.getBoundingClientRect().width, cw = mark.wordWidth(ctx, { m, product: p, bare, typed });
    if (Math.abs(html - cw) > 1) out.push(`${p}${bare ? ' bare' : ''}${typed != null ? ` typed ${typed}` : ''}: ${html.toFixed(2)} px in HTML, ${cw.toFixed(2)} on a canvas`);
    if (bare && (getComputedStyle(a.querySelector('.of')).display === 'none' || a.querySelector('.lab'))) out.push(`${p} bare: not the label alone`);
    a.remove();
  }
  if (sizes.size !== 1) out.push(`the cursor has ${sizes.size} sizes: ${[...sizes].join(', ')}`);
  if (Math.abs(parseFloat([...sizes][0]) - 0.4472 * m) > 0.05) out.push(`the cursor is ${[...sizes][0]}, not ${(0.4472 * m).toFixed(2)} wide at --name-size ${m}px`);
  return out.length ? out.join('; ') : true;
});
// name.css's cursor is faviconSvg's picture for each product.
await check('name: the cursor is the favicon', async () => {
  const out = [], css = await (await fetch('../src/name.css')).text();
  for (const [sel, p] of [['.name', 'atem'], ['.name[data-of=ns]', 'ns'], ['.name[data-of=orrery]', 'orrery'], ['.name[data-of=backoffice]', 'backoffice']]) {
    const want = encodeURIComponent(mark.faviconSvg(p).replace('viewBox="0 0 16 16"', 'viewBox="4 0 8 16" preserveAspectRatio="none"')).replace(/'/g, '%27');
    if (!css.split('\n').includes(`${sel} { --cursor: url("data:image/svg+xml,${want}"); }`)) out.push(`${p}: name.css's cursor is not faviconSvg('${p}')`);
  }
  return out.length ? out.join('; ') : true;
});
// The cursor stands on the letters' line in every name, a hair under it beside a narrow foot, in HTML where the canvas
// has it; the bar is as tall as ATEM's capitals.
await check('name: the cursor stands on the letters\' line, the bar as tall as the capitals', async () => {
  const { name } = await names(), out = [], m = 100;
  for (const [p, down] of [['atem', 0], ['ns', 2], ['orrery', 2.6], ['backoffice', 1.6]]) {
    const a = name(p, { m }), foot = document.createElement('i'); foot.style.cssText = 'display:inline-block;width:0;height:0';
    a.querySelector('.lab').append(foot); // an empty inline block stands on the baseline
    const line = foot.getBoundingClientRect().bottom; foot.remove();
    // The cursor's own box: an element of the same class as drop.js's canvas has its place and size.
    const c = document.createElement('i'); c.className = 'drop'; a.dataset.drop = ''; a.append(c);
    const box = c.getBoundingClientRect(), bar = a.querySelector('.slash').getBoundingClientRect();
    if (Math.abs(box.bottom - line - down) > 0.6) out.push(`${p}: the cursor's foot is ${(box.bottom - line).toFixed(2)} px under the line, not ${down}`);
    if (p !== 'atem' && (Math.abs(bar.bottom - line) > 0.6 || Math.abs(bar.height - 77.48) > 0.6)) out.push(`${p}: the bar is ${bar.height.toFixed(2)} tall, ${(bar.bottom - line).toFixed(2)} under the line`);
    a.remove();
    // And on a canvas: the lowest row in the cursor's columns.
    const h = Math.ceil(1.04 * m), cv = document.createElement('canvas'), w = Math.ceil(mark.wordWidth(cv.getContext('2d'), { m, product: p })); cv.width = w; cv.height = h + 20;
    const x = cv.getContext('2d'); mark.word(x, { m, base: 90, product: p });
    const d = x.getImageData(w - 25, 0, 1, h + 20).data; let low = -1, top = -1;
    for (let y = 0; y < h + 20; y++) if (d[y * 4 + 3] > 127) { if (top < 0) top = y; low = y + 1; }
    const base = p === 'atem' ? 104 : 90;
    if (Math.abs(low - base - down) > 0.6) out.push(`${p}: on a canvas ${low - base} px under it, not ${down}`);
    // A box 1.04 m tall holds the whole cursor (its head was cut in the logo files up to v0.21.1).
    const x2 = d[3]; if (x2 > 250 || low - top < 88) out.push(`${p}: the box cuts the cursor: ${low - top} px of it, alpha ${x2} in the first row`);
  }
  return out.length ? out.join('; ') : true;
});
// typeName: ink and a blink, still while letters come, a blink, then the colour; and back.
await check('name: typeName types a product after ATEM and takes it back', async () => {
  const { name, typeName } = await names(), a = name('atem'), out = [], of = a.querySelector('.of'), seen = [];
  const quick = { reduced: false, lead: 4, type: 1, erase: 1, tail: 4, settle: 4 }, t = typeName(a, quick);
  const watch = new MutationObserver(() => { const s = `${a.dataset.typing || '-'}|${a.dataset.of || '-'}|${of.textContent}`; if (s !== seen.at(-1)) seen.push(s); });
  watch.observe(a, { attributes: true, subtree: true, childList: true, characterData: true });
  const at = (k, words) => { if ((a.dataset.of || '') !== k || of.textContent !== words || 'typing' in a.dataset) out.push(`not at ${k || 'atem'} "${words}": ${a.dataset.of}, "${of.textContent}", ${a.dataset.typing}`); };
  await sleep(50); const going = t.to('ns'), inked = 'drop' in a.dataset; await going; at('ns', 'North Star');
  for (const s of ['blink|-|', 'still|ns|', 'still|ns|Nor', 'blink|ns|North Star', '-|ns|North Star']) if (!seen.includes(s)) out.push(`it never was ${s}`);
  if (seen.some((s) => /^-\|ns\|.{0,9}$/.test(s))) out.push('the cursor had its colour mid-word');
  await t.to('orrery'); at('orrery', 'orrery');
  if (!inked) out.push('its first turn to ink had no canvas');
  if (!seen.includes('still|-|')) out.push('it did not take North Star back to ATEM first');
  await t.say('Hi 👋'); at('say', 'Hi 👋');
  if (seen.some((s) => /[\ud800-\udbff]$/.test(s))) out.push('it typed half a letter');
  await t.say('Hi there'); at('say', 'Hi there');
  if (seen.filter((s) => s === 'still|say|').length !== 1) out.push('it took back more than it had to');
  await t.to(null); at('', '');
  // Sent elsewhere on the way, and in the rest after: one promise, kept at the last place asked for.
  const first = t.to('ns'); await sleep(8); const second = t.to('backoffice'); await Promise.all([first, second]); at('backoffice', 'Backoffice');
  if (first !== second) out.push('a second wish on the way has a promise of its own');
  // stop: there and then, the promise kept, nothing typed after.
  const cut = t.to('ns'); await sleep(8); t.stop(); await cut; const was = of.textContent; await sleep(30);
  if (of.textContent !== was || 'typing' in a.dataset || 'drop' in a.dataset) out.push('stop() did not stop it');
  await t.to('ns'); at('ns', 'North Star');
  const r = typeName(a, { reduced: true }); r.to('orrery'); at('orrery', 'orrery');
  watch.disconnect(); a.remove();
  return out.length ? out.join('; ') : true;
});
// Motion is on unless an app says otherwise: the system's reduced-motion setting is never read.
await check('name: typeName writes under prefers-reduced-motion too', async () => {
  const { name, typeName } = await names(), a = name('atem'), had = window.matchMedia;
  window.matchMedia = (q) => (/reduced-motion/.test(q) ? { matches: /reduce\)/.test(q), media: q, addEventListener() {}, removeEventListener() {} } : had.call(window, q));
  try {
    const t = typeName(a, { lead: 4, type: 1, erase: 1, tail: 4, settle: 4 }), going = t.to('ns');
    const wrote = a.dataset.typing === 'blink' && !a.dataset.of;
    await going;
    return wrote && a.dataset.of === 'ns' ? true : 'it went there at once';
  } finally { window.matchMedia = had; a.remove(); }
});
// The cursor's drop: a canvas in the cursor's own place only while it moves, from ink to the product's colours and back;
// without WebGL, or with its context taken, too; and one context for the page, asked for only when a name first writes.
{
  const load = async (own) => (await import(`../../src/drop.js?${own}`)).drop; // a module of its own: no context yet
  const pixels = (cv) => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let white = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) white++; return white / n; };
  // The way to ink and back on `a`, the canvas looked at half way: { mid, end }, the share of it still in ink.
  const run = async (drop, a, name) => {
    const d = drop(a, { spread: 400 }); d.go(false); await sleep(50); d.go(true);
    d.stop(); d.go(false); await frames(9, 45);
    if ('drop' in a.dataset || a.querySelector('canvas')) return 'the canvas stays in the name at rest in ink';
    d.go(true); await frames(2);
    const cv = a.querySelector('canvas'); if (!cv) return 'no canvas while the colour spreads';
    const cur = cv.getBoundingClientRect(), start = pixels(cv);
    if (Math.abs(cur.height - 0.8944 * 40) > 0.1 || getComputedStyle(a, '::after').visibility !== 'hidden') return `the canvas is ${cur.height} px tall over a cursor ${getComputedStyle(a, '::after').visibility}`;
    await frames(6); const mid = pixels(cv);
    if (name) shots[name] = cv.toDataURL('image/png').split(',')[1];
    await frames(13); const end = pixels(cv);
    await frames(6, 45);
    if ('drop' in a.dataset || a.querySelector('canvas')) return 'the canvas stays in the name at rest in colour';
    return start > 0.6 && mid < start && end < 0.1 ? true : `in ink: ${start.toFixed(2)} at first, ${mid.toFixed(2)} on the way, ${end.toFixed(2)} at the end`;
  };
  const P = HTMLCanvasElement.prototype, get = P.getContext;
  await check('drop: the colour spreads from ink, in WebGL, and leaves nothing behind', async () => {
    const { name } = await names(), drop = await load('shared'), made = [];
    P.getContext = function (k, ...r) { const g = get.call(this, k, ...r); if (k === 'webgl') made.push(g); return g; };
    try {
      const a = name('ns'), b = name('orrery'), idle = drop(b); if (made.length) return 'a context before any name moved';
      const one = await run(drop, a, 'drop-ns.png'), two = one === true ? await run(drop, b, 'drop-orrery.png') : true; idle.stop();
      if (one !== true || two !== true) return `${one}; ${two}`;
      if (made.length !== 1) return `${made.length} contexts for two names`;
      // Taken by the browser: the next one draws all the same, on a context made anew, and nothing is thrown.
      if (!made[0]) return { skip: 'no WebGL' };
      made[0].getExtension('WEBGL_lose_context').loseContext(); await sleep(20);
      const again = await run(drop, a); a.remove(); b.remove();
      return again !== true ? `after a lost context: ${again}` : made.length === 2 ? true : `${made.length} contexts after a loss`;
    } finally { P.getContext = get; }
  });
  await check('drop: lost on the way, and without WebGL, the colour spreads all the same', async () => {
    const { name } = await names(), a = name('ns'); let gl = null;
    P.getContext = function (k, ...r) { const g = get.call(this, k, ...r); if (k === 'webgl') gl = g; return g; };
    try {
      const e = (await load('lost'))(a, { spread: 400 });
      e.go(false); await sleep(50); e.stop(); e.go(true); await frames(3);
      if (!gl) return { skip: 'no WebGL' };
      gl.getExtension('WEBGL_lose_context').loseContext(); await frames(2);
      const cv = a.querySelector('canvas'); if (!cv) return 'the canvas went with its context';
      await frames(8); const mid = pixels(cv); await frames(7, 45);
      if (mid > 0.7 || 'drop' in a.dataset) return `after the loss ${mid.toFixed(2)} in ink, ${'drop' in a.dataset ? 'never at rest' : 'at rest'}`;
      P.getContext = function (k, ...r) { return k === 'webgl' ? null : get.call(this, k, ...r); };
      const f = (await load('none'))(a, { spread: 400 });
      f.go(false); await sleep(50); f.stop(); f.go(true); await frames(8);
      const plain = a.querySelector('canvas'); if (!plain) return 'without WebGL no canvas';
      const half = pixels(plain); shots['drop-no-webgl.png'] = plain.toDataURL('image/png').split(',')[1];
      f.stop();
      return half > 0.02 && half < 0.9 && !a.querySelector('canvas') ? true : `without WebGL ${half.toFixed(2)} in ink half way`;
    } finally { P.getContext = get; a.remove(); }
  });
}

await check('name: --name-size holds on the narrowest phones', async () => {
  const f = document.createElement('iframe'); f.style.cssText = 'width:340px;height:200px'; document.body.append(f);
  const d = f.contentDocument, css = d.createElement('style'); css.textContent = await (await fetch('../src/name.css')).text(); d.head.append(css);
  d.body.innerHTML = '<a class="name">x</a><a class="name" style="--name-size: 31px">x</a>';
  const got = [...d.querySelectorAll('a')].map((a) => f.contentWindow.getComputedStyle(a).fontSize).join(); f.remove();
  return got === '20px,31px' ? true : `20px by itself and 31px asked for, got ${got}`;
});
