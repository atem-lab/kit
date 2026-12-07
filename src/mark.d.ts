import type { ProductKey, Product } from './tokens.js';
export { blinkOn } from './tokens.js';
export const products: Record<ProductKey, Product>;
type Ctx = CanvasRenderingContext2D;
export type IconOptions = {
  /** Whose mark. Default 'atem'. */
  product?: ProductKey;
  /**
   * The cursor in mode 'bleed'. solid: the product's colour, 44 % of the height (it blinks: see `on`); fav: the favicon's
   * picture (all of the field's colours for ATEM, the product's shades for the others), never moving, 62 % of the
   * height, as the touch and app icons have it. Mode 'fav' draws the favicon whatever this is. Default 'solid'.
   */
  variant?: 'solid' | 'fav';
  /**
   * fav: the favicon, the colour cursor alone on nothing, 8 × 16 on a 16-px grid (at x 4, y 0), always the same
   * picture. bleed: a full black square with the cursor in its middle (iOS, Android and macOS round the corners
   * themselves). Default 'fav'.
   */
  mode?: 'fav' | 'bleed';
  /** false: the blink's off frame, the solid cursor left out. The colour cursor never blinks. Default true. */
  on?: boolean;
};
export type WordOptions = {
  /**
   * The mono size in px, which everything follows: the cursor is 0.52 m wide and 1.04 m tall; ATEM alone is set at
   * 1.04 m, the cursor standing on its baseline; with a product, at the size whose capitals match the label's.
   */
  m: number;
  /** The left edge of the name. Default 0. */
  x?: number;
  /** The baseline's y. The cursor's top is 0.86 m above it, its foot 0.18 m below. */
  base: number;
  /** Whose name: ATEM alone, or ATEM, an upright bar (both in the name's ink) and the product's label in its colour. Default 'atem'. */
  product?: ProductKey;
  /** The cursor after the name. solid: the product's colour; colour: the favicon's picture (the logo for files). Default 'solid'. */
  variant?: 'solid' | 'colour';
  /** false: the blink's off frame, the solid cursor left out. The colour cursor never blinks. Default true. */
  on?: boolean;
  /** true: dark letters (#111111), for a light ground; false: white ones. A product's own colour stays. Default false. */
  light?: boolean;
};
/**
 * An icon, px device pixels square, drawn from the canvas's top left corner whatever the context's transform is; what
 * was there is cleared first. With no options: ATEM's favicon.
 */
export function icon(ctx: Ctx, px: number, options?: IconOptions): void;
/** The space after each of ATEM's letters (A, T, E, M), in em of its size: name.css's .lab, .atem-a, .atem-t, .atem-e. */
export const ATEM_SPACING: readonly [number, number, number, number];
/** ATEM in HTML with its letters in name.css's spans: put it in a `.lab`, or anywhere name.css applies. */
export const ATEM_HTML: string;
/** The name's width in px at mono size m, its cursor included. The context's font and spacing stay as they were. */
export function wordWidth(ctx: Ctx, options: { m: number; product?: ProductKey }): number;
/**
 * The name and its cursor, drawn over what is there (nothing is cleared). Returns its width. A canvas `wordWidth` wide
 * and 1.04 m tall, with base 0.86 m, holds it exactly. Its faces must be loaded first (fonts.css): Plus Jakarta Sans, and for a
 * product JetBrains Mono or Major Mono Display.
 */
export function word(ctx: Ctx, options: WordOptions): number;
/**
 * The link preview, filling W × H from the canvas's top left corner (designed at 1200 × 630): on black, the name with
 * the colour cursor and the address under it. Needs Geist Mono too. product: default 'atem'.
 */
export function og(ctx: Ctx, W: number, H: number, product?: ProductKey): void;
/** The favicon as an SVG document (viewBox 0 0 16 16): the same picture `icon` draws in mode 'fav'. product: default 'atem'. */
export function faviconSvg(product?: ProductKey): string;
