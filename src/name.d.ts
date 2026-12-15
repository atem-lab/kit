import type { ProductKey } from './tokens.js';
/**
 * A name's inside, for an element of class `name` (name.css) with data-of set to the product (none for ATEM): ATEM in
 * its spans, the bar and the label, each aria-hidden (the element carries the aria-label). bare: the label alone, for
 * an element with data-bare. Default 'atem'.
 */
export function nameHTML(product?: ProductKey, options?: { bare?: boolean }): string;
/** How fast typeName types: ms a letter, and ms a letter taken back. */
export const TYPING: Readonly<{ type: number; erase: number }>;
export type NameTyper = {
  /** Go to a product's name (its label typed after ATEM) or, with null or 'atem', to ATEM alone. Resolves when there. */
  to(product: ProductKey | null): Promise<void>;
  /** Resolves when it is where it was last sent. */
  readonly done: Promise<void>;
  /** Stops where it is. */
  stop(): void;
};
/**
 * The cursor of a `.name` (written by nameHTML, any product) types a product's label after ATEM and takes it back, one
 * letter a step, the bar first and last; sent elsewhere mid-word, it takes back what it typed first. reduced: go at
 * once (default: the browser's prefers-reduced-motion). type, erase: ms a step (default TYPING).
 */
export function typeName(el: Element & { dataset: DOMStringMap }, options?: { reduced?: boolean; type?: number; erase?: number }): NameTyper;
