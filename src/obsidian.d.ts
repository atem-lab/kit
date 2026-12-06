import type { Theme } from './field.js';
/** Obsidian's own defaults: density 0.39, speed 0.57, brightness 0.88, relief 0.8, polish 11, spread 0.5, detail 0.5, fps 30. */
export const OBSIDIAN: {
  density: number; speed: number; brightness: number; relief: number; polish: number; spread: number; detail: number; fps: number;
};
export type ObsidianOptions = {
  /** dark: light on black; light: ink printed on paper. Default 'dark'. */
  theme?: Theme;
  /** The page under it, any CSS colour. Default: the theme's ('#000000' / '#f3f3f3'). */
  background?: string;
  /** The ribbon the field's hue runs along, any CSS colours (a loop). Default: STOPS. */
  colors?: readonly string[];
  /** How much of the screen the forms cover: 0.5 sparse … 2 dense. Default 0.39. */
  density?: number;
  /** How big the forms are. Default 1. */
  scale?: number;
  /** How fast it flows (not how often it steps); 0 holds still. Default 0.57. */
  speed?: number;
  /** How bright it is, as the eye takes it: 0 … 1. Default 0.88. */
  brightness?: number;
  /** How steep the stone is. Default 0.8. */
  relief?: number;
  /** How small its highlights are (higher: finer, sharper). Default 11. */
  polish?: number;
  /** How far a highlight's colours part. Default 0.5. */
  spread?: number;
  /** The share of the top that fades out (0: none). Default 0.14. */
  calm?: number;
  /** How much shows: 0 none … 1 all. Default 1. */
  dim?: number;
  /** The share of the canvas px the field is drawn at, 0.05 … 1 (the rest is smoothed). Default 0.5 on a screen of 2 canvas px per CSS px; one with fewer gets as many more. */
  detail?: number;
  /** Steps per second of the page's time, whatever the speed. Default 30. */
  fps?: number;
  /** The time in seconds, to drive it from outside. Default: its own clock. */
  clock?: (() => number) | null;
  /** true: hold still at the last frame; frame(t) moves it, set() and resizes redraw it. Default false. */
  paused?: boolean;
  /** Called every animation frame before drawing (also without WebGL), with dt in ms. */
  onFrame?: ((obsidian: Obsidian, dt: number) => void) | null;
  /** Called just after it has drawn a frame on its canvas (the canvas can be read then, as molten's mirror copy() does). */
  onDrawn?: ((obsidian: Obsidian) => void) | null;
  /** false: always at full detail. true: on a machine whose frames come too slow it draws at half the canvas px, then also less often. Default true. */
  adapt?: boolean;
};
export type Obsidian = {
  set(options: ObsidianOptions): void;
  /** Lean the field to a colour, eased; amount 0..1, 1 when left out. null and 0 let go. The highlights take it whole from 0.8. */
  setTint(color: string | null, amount?: number): void;
  setDim(value: number): void;
  frame(t: number): void;
  /** The field's time now, in seconds (to hand to another page or backdrop). */
  readonly time: number;
  /** Its own clock goes on from t seconds (as another page or backdrop left the field). */
  at(t: number): void;
  readonly options: ObsidianOptions;
  /** Whether it draws with WebGL (false: the canvas shows the background). */
  readonly webgl: boolean;
  /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
  readonly quality: number;
  /** Stop drawing and free what it holds on the GPU; the canvas may get a new one after. */
  stop(): void;
};
/** The obsidian backdrop: the field as the relief of a black, polished stone. Beside the ASCII one (backdrop.js). */
export function obsidian(canvas: HTMLCanvasElement, options?: ObsidianOptions): Obsidian;
