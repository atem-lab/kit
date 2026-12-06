import type { Theme } from './field.js';
/** A sweep's defaults: 1.4 s, its edge a clean circle (the wave): nothing drawn at the front. */
export const SWEEP: { duration: number; edge: CarveEdge };
export type CarveEdge = 'wave' | 'melt';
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
};
export type Carve = {
  /** Change any option. fresh: true (with start) starts the glyphs from that moment's own, not eased from the last ones shown: for a carve held paused and started later. */
  set(options: CarveOptions & { fresh?: boolean }): void;
  setDim(value: number): void;
  frame(t: number): void;
  /** Sweep from a point (CSS px in the canvas) to the stone or the glyphs; kept when it is there. live follows the wave unless follow is false. */
  sweep(options?: { x?: number; y?: number; to?: 'glyphs' | 'stone'; duration?: number; edge?: CarveEdge; follow?: boolean; step?: (k: number) => void }): Promise<void>;
  /** How far from (x, y) a sweep's front has reached when k of its time has gone (0..1), in CSS px. */
  front(x: number, y: number, k: number): number;
  /** The field's time now, in seconds. */
  readonly time: number;
  readonly options: CarveOptions;
  /** Whether it draws with WebGL (false: the canvas shows the background). */
  readonly webgl: boolean;
  /** Stop drawing and free what it holds on the GPU. */
  stop(): void;
};
/** Carve: the field set in glyphs from obsidian's light and the ASCII backdrop's forms; North Star's backdrop, and the sweep into it. */
export function carve(canvas: HTMLCanvasElement, options?: CarveOptions): Carve;
