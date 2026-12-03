import type { Theme } from './backdrop.js';
export type Look = 'obsidian' | 'aura' | 'aurora';
/** What a look sets of its own: its speed, brightness, grain, detail and the numbers only it has. */
export type LookDefaults = {
  speed: number; brightness: number; grain: number; detail: number;
  relief?: number; polish?: number; spread?: number; size?: number; stretch?: number; rays?: number;
};
/** Each look's own defaults; an option left out, or undefined, takes them. */
export const LOOKS: Record<Look, LookDefaults>;
export type PrototypeOptions = {
  /** obsidian: the field as the relief of a black, polished stone; aura: big soft clouds under a grain; aurora: curtains of light. Default 'obsidian'. */
  look?: Look;
  /** dark: light on black; light: ink printed on paper. Default 'dark'. */
  theme?: Theme;
  /** The page under it, any CSS colour. Default: the theme's ('#000000' / '#f3f3f3'). */
  background?: string;
  /** The ribbon the field's hue runs along, any CSS colours (a loop). Default: STOPS. */
  colors?: readonly string[];
  /** How much of the screen the forms cover: 0.5 sparse … 2 dense. Default 1. */
  density?: number;
  /** How big the forms are. Default 1. */
  scale?: number;
  /** How fast it flows; 0 holds still. Default: obsidian 1, aura 0.3, aurora 1. */
  speed?: number;
  /** How bright it is, as the eye takes it: 0 … 1. Default: obsidian 0.9, aura 0.55, aurora 0.6. */
  brightness?: number;
  /** A matt grain over it, one speck per CSS px; 0: none. Default: obsidian 0, aura 0.15, aurora 0.12. */
  grain?: number;
  /** The share of the top that fades out (0: none). Default 0.14. */
  calm?: number;
  /** How much shows: 0 none … 1 all. Default 1. */
  dim?: number;
  /** The share of the canvas px the field is drawn at, 0.05 … 1 (the rest is smoothed). Default, on a screen of 2 canvas px per CSS px (one with fewer gets as many more): obsidian 0.5, aura 0.2, aurora 0.34. */
  detail?: number;
  /** obsidian: how steep the relief is. Default 1.6. */
  relief?: number;
  /** obsidian: how small its highlights are (higher: smaller, sharper). Default 28. */
  polish?: number;
  /** obsidian: how far a highlight's colours part. Default 0.5. */
  spread?: number;
  /** aura: how many times the field is enlarged. Default 3.5. */
  size?: number;
  /** aurora: how far it is pulled upward (smaller: longer curtains). Default 0.12. */
  stretch?: number;
  /** aurora: how strong the rays in the curtains are, 0 … 1. Default 0.5. */
  rays?: number;
  /** Steps per second of the flow. Default 30. */
  fps?: number;
  /** The time in seconds, to drive it from outside. Default: its own clock. */
  clock?: (() => number) | null;
  /** true: hold still at the last frame; frame(t) moves it, set() and resizes redraw it. Default false. */
  paused?: boolean;
  /** Called every animation frame before drawing (also without WebGL), with dt in ms. */
  onFrame?: ((prototype: Prototype, dt: number) => void) | null;
  /** false: always at full detail. true: on a machine whose frames come too slow it draws at half the canvas px, then also less often. Default true. */
  adapt?: boolean;
};
export const PROTOTYPE_DEFAULTS: Required<Pick<PrototypeOptions, 'look' | 'theme' | 'colors' | 'density' | 'scale' | 'calm' | 'dim' | 'fps' | 'paused' | 'adapt'>> & { clock: null; onFrame: null };
export type Prototype = {
  set(options: PrototypeOptions): void;
  /** Lean the field to a colour, eased; amount 0..1, 1 when left out. null and 0 let go. */
  setTint(color: string | null, amount?: number): void;
  setDim(value: number): void;
  frame(t: number): void;
  readonly options: PrototypeOptions;
  /** Whether it draws with WebGL (false: the canvas shows the background). */
  readonly webgl: boolean;
  /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
  readonly quality: number;
  /** Stop drawing and free what it holds on the GPU; the canvas may get a new one after. */
  stop(): void;
};
/** A prototype backdrop: another way to draw the field than as glyphs. Beside the backdrop, not in its place; free to change or go in any version. */
export function prototype(canvas: HTMLCanvasElement, options?: PrototypeOptions): Prototype;
