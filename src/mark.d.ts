import type { ProductKey, Product } from './tokens.js';
export const products: Record<ProductKey, Product>;
type Ctx = CanvasRenderingContext2D;
export type IconOptions = {
  /** Whose mark. Default 'atem'. */
  product?: ProductKey;
  /**
   * fav: the favicon, the cursor alone on nothing, 8 × 16 on a 16-px grid (at x 4, y 0). bleed: a full black square with
   * the same cursor in its middle, 62 % tall (iOS, Android and macOS round the corners themselves). Default 'fav'.
   */
  mode?: 'fav' | 'bleed';
};
export type WordOptions = {
  /**
   * The mono size in px, which everything follows: ATEM is set at 1.04 m in every name (its capitals 0.775 m), and the
   * cursor, 0.43 × 0.86 of that, is one size whatever the product; a product's label is set so its capitals stand as
   * tall as ATEM's.
   */
  m: number;
  /** The left edge of the name. Default 0. */
  x?: number;
  /** The baseline's y (with a product; ATEM alone stands 0.14 m below it, so one box holds either). */
  base: number;
  /** Whose name: ATEM alone, or ATEM, an upright bar and the product's label, in the name's ink (Orrery's label in its red). Default 'atem'. */
  product?: ProductKey;
  /** true: a product's name alone, its label and cursor, no ATEM and no bar. No effect on 'atem'. Default false. */
  bare?: boolean;
  /** Only the label's first `typed` letters (0: ATEM, the bar and the cursor). Default: all of it. */
  typed?: number;
  /** true: dark letters (#111111), for a light ground; false: white ones. Default false. */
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
export function wordWidth(ctx: Ctx, options: { m: number; product?: ProductKey; bare?: boolean; typed?: number }): number;
/**
 * The name and its cursor, drawn over what is there (nothing is cleared). Returns its width. A canvas `wordWidth` wide
 * and 1.04 m tall, with base 0.9 m, holds it exactly. Its faces must be loaded first (fonts.css): Plus Jakarta Sans, and for a
 * product JetBrains Mono or Major Mono Display.
 */
export function word(ctx: Ctx, options: WordOptions): number;
/**
 * The link preview, filling W × H from the canvas's top left corner (designed at 1200 × 630): on black, the name and the address under it. Needs Geist Mono too. The backoffice is
 * nobody's to preview: it has none. product: default 'atem'.
 */
export function og(ctx: Ctx, W: number, H: number, product?: Exclude<ProductKey, 'backoffice'>): void;
/** The favicon as an SVG document (viewBox 0 0 16 16): the same picture `icon` draws in mode 'fav'. product: default 'atem'. */
export function faviconSvg(product?: ProductKey): string;
