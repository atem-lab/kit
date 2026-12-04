import type { Theme } from './backdrop.js';
export type Look = 'obsidian' | 'aura';
/** What a look sets of its own: its density, speed, brightness, grain, detail, fps and the numbers only it has. */
export type LookDefaults = {
  density: number; speed: number; brightness: number; grain: number; detail: number; fps: number;
  relief?: number; polish?: number; spread?: number; size?: number; lift?: number;
};
/** Each look's own defaults; an option left out, or undefined, takes them. */
export const LOOKS: Record<Look, LookDefaults>;
export type LookOptions = {
  /** Which look, of those the module offers (prototype(): 'aura'); any other is its default. */
  look?: Look;
  /** dark: light on black; light: ink printed on paper. Default 'dark'. */
  theme?: Theme;
  /** The page under it, any CSS colour. Default: the theme's ('#000000' / '#f3f3f3'). */
  background?: string;
  /** The ribbon the field's hue runs along, any CSS colours (a loop). Default: STOPS. */
  colors?: readonly string[];
  /** How much of the screen the forms cover: 0.5 sparse … 2 dense. Default: obsidian 0.39, aura 1. */
  density?: number;
  /** How big the forms are. Default 1. */
  scale?: number;
  /** How fast it flows (not how often it steps); 0 holds still. Default: obsidian 0.57, aura 0.3. */
  speed?: number;
  /** How bright it is, as the eye takes it: 0 … 1. Default: obsidian 0.88, aura 0.55. */
  brightness?: number;
  /** A matt grain over it, one speck per CSS px; 0: none. Default: obsidian 0, aura 0.15. */
  grain?: number;
  /** The share of the top that fades out (0: none). Default 0.14. */
  calm?: number;
  /** How much shows: 0 none … 1 all. Default 1. */
  dim?: number;
  /** The share of the canvas px the field is drawn at, 0.05 … 1 (the rest is smoothed). Default, on a screen of 2 canvas px per CSS px (one with fewer gets as many more): obsidian 0.5, aura 0.2. */
  detail?: number;
  /** obsidian: how steep the relief is. Default 0.8. */
  relief?: number;
  /** obsidian: how small its highlights are (higher: smaller, sharper). Default 11. */
  polish?: number;
  /** obsidian: how far a highlight's colours part. Default 0.5. */
  spread?: number;
  /** aura: how many times the field is enlarged. Default 3.5. */
  size?: number;
  /** aura: how far it rises out of a dark screen, 0 … 1 (0: not at all). Default 1. */
  lift?: number;
  /** Steps per second of the page's time, whatever the speed. Default: obsidian 30, aura 60. */
  fps?: number;
  /** The time in seconds, to drive it from outside. Default: its own clock. */
  clock?: (() => number) | null;
  /** true: hold still at the last frame; frame(t) moves it, set() and resizes redraw it. Default false. */
  paused?: boolean;
  /** Called every animation frame before drawing (also without WebGL), with dt in ms. */
  onFrame?: ((look: LookHandle, dt: number) => void) | null;
  /** false: always at full detail. true: on a machine whose frames come too slow it draws at half the canvas px, then also less often. Default true. */
  adapt?: boolean;
};
export const LOOK_DEFAULTS: Required<Pick<LookOptions, 'theme' | 'colors' | 'scale' | 'calm' | 'dim' | 'paused' | 'adapt'>> & { clock: null; onFrame: null };
export type LookHandle = {
  set(options: LookOptions): void;
  /** Lean the field to a colour, eased; amount 0..1, 1 when left out. null and 0 let go. Obsidian's highlights take it whole from 0.8. */
  setTint(color: string | null, amount?: number): void;
  setDim(value: number): void;
  frame(t: number): void;
  readonly options: LookOptions;
  /** Whether it draws with WebGL (false: the canvas shows the background). */
  readonly webgl: boolean;
  /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
  readonly quality: number;
  /** aura: how far it is lifted out of a dark screen now, and the share of the screen its field covered when last read. */
  readonly lift: { value: number; cover: number | undefined };
  /** Stop drawing and free what it holds on the GPU; the canvas may get a new one after. */
  stop(): void;
};
/** A look on a canvas, of those given (the first is the default). The engine behind obsidian() and prototype(). */
export function look(canvas: HTMLCanvasElement, options?: LookOptions, looks?: readonly Look[]): LookHandle;
