import type { ProductKey } from './tokens.js';
/**
 * A name's inside, for an element of class `name` (name.css) with data-of set to the product (none for ATEM): ATEM in
 * its spans, the bar and the label, each aria-hidden (the element carries the aria-label). bare: the label alone, for
 * an element with data-bare. Default 'atem'.
 */
export function nameHTML(product?: ProductKey, options?: { bare?: boolean }): string;
/** typeName's times in ms: the blink before it writes, a letter, a letter taken back, the blink after, the colour spreading. */
export const TYPING: Readonly<{ lead: number; type: number; erase: number; tail: number; settle: number }>;
export type NameTyper = {
  /** Go to a product's name (its label typed after ATEM) or, with null or 'atem', to ATEM alone. Resolves at rest there, the cursor in its colour. */
  to(product: ProductKey | null): Promise<void>;
  /** Type any words after ATEM, in ATEM's face and with its cursor; '' goes to ATEM alone. Resolves as `to` does. */
  say(words: string): Promise<void>;
  /** Resolves when it is where it was last sent. */
  readonly done: Promise<void>;
  /** Stops where it is, the cursor in its colour; the promise resolves. */
  stop(): void;
};
/**
 * The cursor of a `.name` (written by nameHTML, any product) writes: it turns to ink and blinks, types or takes back a
 * letter a step (the bar first and last), blinks, and takes the colour of what it wrote. Sent elsewhere on the way, it goes
 * there. reduced: go at once (default false; the browser's prefers-reduced-motion is never read). The rest: ms (default TYPING).
 */
export function typeName(el: Element & { dataset: DOMStringMap }, options?: { reduced?: boolean; lead?: number; type?: number; erase?: number; tail?: number; settle?: number }): NameTyper;
