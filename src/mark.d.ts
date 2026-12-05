import type { ProductKey, Product } from './tokens.js';
export { blinkOn } from './tokens.js';
export const products: Record<ProductKey, Product>;
type Ctx = CanvasRenderingContext2D;
export type IconOptions = {
  /** Whose mark. Default 'atem'. */
  product?: ProductKey;
  /**
   * The cursor in mode 'bleed'. solid: the product's colour; colour: filled with the field's colours (all of them for
   * ATEM, the product's shades for the others); fav: the favicon's picture, bigger (62 % of the height, the others
   * 44 %), as the touch and app icons have it. Mode 'fav' draws the favicon whatever this is. Default 'solid'.
   */
  variant?: 'solid' | 'colour' | 'fav';
  /** With variant 'colour': true holds still, as the favicon's picture; false flows (see step). Default false. */
  still?: boolean;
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
  /** The cursor after the name. solid: the product's colour; colour: filled with the field's colours. Default 'solid'. */
  variant?: 'solid' | 'colour';
  /** With variant 'colour': true holds still, as the favicon's picture (the logo for files); false flows (see step). Default false. */
  still?: boolean;
  /** false: the blink's off frame, the solid cursor left out. The colour cursor never blinks. Default true. */
  on?: boolean;
  /** true: dark letters (#111111), for a light ground; false: white ones. A product's own colour stays. Default false. */
  light?: boolean;
};
/**
 * Advance the flowing colour cursors to now; call once per animation frame. True when they moved (they step 30 times a
 * second). Before a flowing colour cursor has been drawn there is nothing to move: false, and no WebGL context is made.
 */
export function step(): boolean;
/** Counts the steps of the flowing colour cursors (0 before one is drawn): redraw a flowing one when it changes. */
export function tick(): number;
/**
 * The colour cursor's fill in the rectangle x, y, w, h (the cursor is 1 : 2): the field's colours as one smooth wash,
 * all of them for ATEM, the product's shades for the others; with still, the favicon's picture laid over the
 * rectangle. Without WebGL a flowing one is the product's colour, flat. product: default 'atem'; still: default false.
 */
export function wash(ctx: Ctx, x: number, y: number, w: number, h: number, product?: ProductKey, still?: boolean): void;
/**
 * An icon, px device pixels square, drawn from the canvas's top left corner whatever the context's transform is; what
 * was there is cleared first. With no options: ATEM's favicon.
 */
export function icon(ctx: Ctx, px: number, options?: IconOptions): void;
/** The name's width in px at mono size m, its cursor included. The context's font and spacing stay as they were. */
export function wordWidth(ctx: Ctx, options: { m: number; product?: ProductKey }): number;
/**
 * The name and its cursor, drawn over what is there (nothing is cleared). Returns its width. A canvas `wordWidth` wide
 * and 1.04 m tall, with base 0.86 m, holds it exactly. Its faces must be loaded first (fonts.css): Mona Sans, and for a
 * product JetBrains Mono or Major Mono Display.
 */
export function word(ctx: Ctx, options: WordOptions): number;
/**
 * The link preview, filling W × H from the canvas's top left corner (designed at 1200 × 630): on black, the name with
 * the still colour cursor and the address under it. Needs Geist Mono too. product: default 'atem'.
 */
export function og(ctx: Ctx, W: number, H: number, product?: ProductKey): void;
/** The favicon as an SVG document (viewBox 0 0 16 16): the same picture `icon` draws in mode 'fav'. product: default 'atem'. */
export function faviconSvg(product?: ProductKey): string;
