import type { Theme } from './field.js';
/** A sweep's defaults: 1.4 s. Its edge is a clean circle (the wave): nothing drawn at the front. */
export const SWEEP: { duration: number };
/** How many of the field's seconds pass in a second at `live` (default 1): its own clock's pace (1.3 at 1, 0.57 at 0). An outside `clock` is used as it is: multiply its seconds by this for the same pace. */
export function pace(live?: number): number;
export type CarveOptions = {
  /** dark: glyphs on black; light: ink printed on paper. Default 'dark'. */
  theme?: Theme;
  /** A glyph's cell in CSS px. Default 9. */
  cell?: number;
  /** 0 … 1: from the home page's calm (obsidian's pace, few muted forms) to North Star's own life (twice the pace, denser, the field's own colours). Default 1. */
  live?: number;
  /** What shows: the glyphs, or the stone (the obsidian as on the home page). Default 'glyphs'. */
  face?: 'glyphs' | 'stone';
  /** The field's time to start at, in seconds. Default 40. */
  start?: number;
  /** How much shows: 0 none … 1 all. Default 1. */
  dim?: number;
  /** true: hold still; frame(t) draws a moment. Default false. */
  paused?: boolean;
  /** The field's time from outside, in seconds, used as it is (its own steps; times `pace()` for carve's own pace). Default: its own clock. */
  clock?: (() => number) | null;
  /** Called every animation frame before drawing, with or without WebGL (while there is one, frames keep coming, out of view too). */
  onFrame?: ((carve: Carve, dt: number) => void) | null;
  /** The page under it, any CSS colour. Default: the theme's. */
  background?: string;
  /** false: no field, only empty cells (a mask still covers with them). Default true. */
  field?: boolean;
  /** true: a canvas that shows the page through where a mask leaves it open. Set at creation. Default false. */
  transparent?: boolean;
  /** false: always at full detail, however slow the frames come. Default true. */
  adapt?: boolean;
  /** The glyphs' face, a font-family the page has loaded. Default 'JetBrains Mono'. */
  font?: string;
};
export type MaskMode = 'off' | 'covering' | 'revealing' | 'covered';
export type Carve = {
  /** Change any option. fresh: true (with start) starts the glyphs from that moment's own, not eased from the last ones shown: for a carve held paused and started later. */
  set(options: CarveOptions & { fresh?: boolean }): void;
  setDim(value: number): void;
  /** Hide or show it cell by cell (North Star's loading curtain): progress 0..1. */
  setMask(mode: MaskMode, progress?: number): void;
  frame(t: number): void;
  /** Sweep from a point (CSS px in the canvas) to the stone or the glyphs; kept when it is there. live follows the wave unless follow is false. */
  sweep(options?: { x?: number; y?: number; to?: 'glyphs' | 'stone'; duration?: number; follow?: boolean; step?: (k: number) => void }): Promise<void>;
  /** How far from (x, y) a sweep's front has reached when k of its time has gone (0..1), in CSS px. */
  front(x: number, y: number, k: number): number;
  /** The field's time now, in seconds (out of view too, where it draws nothing). */
  readonly time: number;
  readonly options: CarveOptions;
  /** Whether it draws with WebGL (false: the canvas shows the background). */
  readonly webgl: boolean;
  /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second (a machine that can't keep up). */
  readonly quality: number;
  /** Stop drawing and free what it holds on the GPU. */
  stop(): void;
};
/** Carve: the field set in glyphs from obsidian's light and the ASCII backdrop's forms; North Star's backdrop, and the sweep into it. */
export function carve(canvas: HTMLCanvasElement, options?: CarveOptions): Carve;
