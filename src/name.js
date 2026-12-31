// The name in HTML, with name.css: its inside, written once here for every page, and its cursor writing a product, or
// any words, after ATEM and taking them back.
//
//   import { nameHTML, typeName } from '@atem-lab/kit/name.js';
//   a.innerHTML = nameHTML('ns');                       // ATEM | North Star▮ (a.className 'name', a.dataset.of 'ns')
//   span.innerHTML = nameHTML('ns', { bare: true });    // North Star▮ alone (data-bare, role="img", aria-label)
//   const typer = typeName(a);                          // a: a .name with nameHTML('atem') or any product's inside
//   typer.to('ns'); typer.to('orrery'); typer.to(null); // types North Star, takes it back and types orrery; ATEM alone
//   typer.say('Hello');                                 // any words, in ATEM's face, with ATEM's cursor
//   await typer.to('ns');                               // when the cursor has its colour again
import { ATEM_HTML, products } from './mark.js';
import { drop } from './drop.js';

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

/**
 * Its times, in ms. lead: the cursor turns to ink and blinks before it writes; type: a letter; erase: a letter taken back;
 * tail: it blinks once more after the last; settle: its colour spreads through it again (drop.js).
 */
export const TYPING = Object.freeze({ lead: 900, type: 75, erase: 40, tail: 1000, settle: 1700 });

/**
 * The cursor of a `.name` writes, and an app says what: a product's label after ATEM, ATEM alone, or any words. It turns
 * to ink and blinks as a terminal's does, holds still while letters come and go (the bar first and last), blinks once more,
 * then takes the colour of what it wrote. Asked for something else on the way, it takes back what doesn't belong and
 * writes that; nobody waits for the colour before the next word. Every call gives a promise for the moment the cursor
 * is at rest where it was last sent.
 * reduced: true (or prefers-reduced-motion, if not given) goes there at once.
 */
export function typeName(el, { reduced, lead = TYPING.lead, type = TYPING.type, erase = TYPING.erase, tail = TYPING.tail, settle = TYPING.settle } = {}) {
  const out = el.querySelector('.of'), colour = drop(el, { spread: settle });
  let of = el.dataset.of || '', text = out.textContent, timer = 0, rests = false, arrive = null, done = Promise.resolve();
  const there = () => (el.dataset.of || '') === of && out.textContent === text;
  const next = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  const end = () => { clearTimeout(timer); timer = 0; if (arrive) arrive(); arrive = null; };
  const cursor = (v) => { if (v) el.dataset.typing = v; else delete el.dataset.typing; };
  const begin = () => { rests = false; cursor('blink'); colour.go(false); next(write, lead); };
  const write = () => {
    if (there()) { rests = true; cursor('blink'); return next(() => { cursor(''); colour.go(true); next(end, settle); }, tail); }
    cursor('still');
    const has = el.dataset.of || '', now = out.textContent;
    if (has && (has !== of || !text.startsWith(now))) {
      if (now) out.textContent = [...now].slice(0, -1).join(''); else delete el.dataset.of;
      next(write, erase);
    } else if (!has) { el.dataset.of = of; next(write, type * 2); }
    else { out.textContent = now + [...text.slice(now.length)][0]; next(write, type); }
  };
  const go = (k, words) => {
    of = k; text = words;
    if (reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (of) el.dataset.of = of; else delete el.dataset.of;
      out.textContent = text; cursor(''); colour.go(true); colour.stop(); end();
      return done;
    }
    if (there() && !timer) return done;
    if (!arrive) done = new Promise((r) => { arrive = r; });
    if (!timer || (rests && !there())) begin();
    return done;
  };
  return {
    to: (key) => (key && key !== 'atem' ? go(key, products[key].label) : go('', '')),
    say: (words) => (words ? go('say', words) : go('', '')),
    get done() { return done; },
    stop() { cursor(''); colour.go(true); colour.stop(); end(); },
  };
}
