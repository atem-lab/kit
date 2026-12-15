// The name in HTML, with name.css: its inside, written once here for every page, and its cursor typing a product after
// ATEM and taking it back.
//
//   import { nameHTML, typeName } from '@atem-lab/kit/name.js';
//   a.innerHTML = nameHTML('ns');                       // ATEM | North Star▮ (a.className 'name', a.dataset.of 'ns')
//   span.innerHTML = nameHTML('ns', { bare: true });    // North Star▮ alone (data-bare)
//   data-plain: the label white, the cursor cyan; data-cursor="colour": the favicon's cursor, still
//   const typer = typeName(a);                          // a: a .name with nameHTML('atem') or any product's inside
//   typer.to('ns'); typer.to('orrery'); typer.to(null); // types North Star, takes it back and types orrery; ATEM alone
import { ATEM_HTML, products } from './mark.js';

/**
 * A name's inside, for an element of class `name` with data-of set to the product (none for ATEM): ATEM in its spans,
 * the bar and the label, all aria-hidden (the element carries the aria-label). bare: the label alone (data-bare).
 * Every name has every part, so a typer can turn ATEM's into a product's.
 */
export function nameHTML(product = 'atem', { bare = false } = {}) {
  const label = products[product].label || '';
  return (bare ? '' : `<span class="lab" aria-hidden="true">${ATEM_HTML}</span><span class="slash" aria-hidden="true"></span>`)
    + `<span class="of" aria-hidden="true">${label}</span>`;
}

/** How fast it types: a letter every 70 ms, taken back every 35 ms (atem-lab.com's bar, 2026-12). */
export const TYPING = Object.freeze({ type: 70, erase: 35 });

/**
 * The cursor of a `.name` types a product's label after ATEM and takes it back: the bar comes first and goes last, one
 * letter a step; asked for another product mid-word, it takes back what it typed, then types the new one. `to(key)`
 * says where to go (null: ATEM alone) and may be called at any time; `done` is a promise for the moment it gets there.
 * reduced: true (or prefers-reduced-motion, if not given) goes there at once. While it types, data-typing holds the
 * cursor still.
 */
export function typeName(el, { reduced, type = TYPING.type, erase = TYPING.erase } = {}) {
  const out = el.querySelector('.of');
  let want = el.dataset.of || '', timer = 0, arrive = null, done = Promise.resolve();
  const still = () => reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  const label = (k) => products[k].label;
  const settle = () => { timer = 0; delete el.dataset.typing; if (arrive) { arrive(); arrive = null; } };
  const step = () => {
    const has = el.dataset.of || '', text = out.textContent;
    if (has && has !== want) { if (text) out.textContent = text.slice(0, -1); else delete el.dataset.of; }
    else if (!has && want) el.dataset.of = want;
    else if (has && text.length < label(has).length) out.textContent = label(has).slice(0, text.length + 1);
    else return settle();
    el.dataset.typing = '';
    timer = setTimeout(step, el.dataset.of && el.dataset.of !== want ? erase : type);
  };
  return {
    to(key) {
      want = key && key !== 'atem' ? key : '';
      if (still()) {
        clearTimeout(timer); timer = 0;
        if (want) el.dataset.of = want; else delete el.dataset.of;
        out.textContent = want ? label(want) : '';
        settle(); done = Promise.resolve(); return done;
      }
      if (!arrive) done = new Promise((r) => { arrive = r; });
      if (!timer) step();
      return done;
    },
    get done() { return done; },
    stop() { clearTimeout(timer); settle(); },
  };
}
