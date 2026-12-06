import type { Theme } from './field.js';
export { RAMP, THEMES } from './field.js';
export type { Theme } from './field.js';
export const CELL: number;
export type BackdropOptions = {
  /** dark: glyphs lit on black; light: ink printed on paper. Default 'dark'. */
  theme?: Theme;
  /** The page under it, any CSS colour. Default: the theme's ('#000000' / '#f3f3f3'). */
  background?: string;
  /** The ribbon the field's hue runs along, any CSS colours (a loop). Default: STOPS. */
  colors?: readonly string[];
  /** How much of the screen the forms cover: 0.5 sparse … 2 dense. Default 1. */
  density?: number;
  /** How heavy the glyphs print. Default: dark 1.4, light 1.55. */
  ink?: number;
  /** Brightness of the glyphs. Default 1.4. */
  gain?: number;
  /** 0 grey … 1 full colour. Default 1. */
  saturation?: number;
  /** How fast it flows; 0 holds still. Default 1. */
  speed?: number;
  /** How big the forms are. Default 1. */
  scale?: number;
  /** Canvas px per glyph cell (the canvas has 1–2 px per CSS px). Default 9. */
  cell?: number;
  /** The share of the top that fades out (0: none). Default 0.14. */
  calm?: number;
  /** How much shows: 0 none … 1 all. Default 1. */
  dim?: number;
  /** The glyphs, lightest to heaviest. Default RAMP. */
  ramp?: string;
  /** The glyphs' face. Default 'JetBrains Mono'. */
  font?: string;
  /** The glyphs' weight. Default: dark 500, light 700. */
  weight?: number;
  /** Steps per second of the flow. Default 30. */
  fps?: number;
  /** The time in seconds, to drive it from outside. Default: its own clock. */
  clock?: (() => number) | null;
  /** true: hold still at the last frame; frame(t) moves it, set() and resizes redraw it. Default false. */
  paused?: boolean;
  /** false: no field, only empty cells (a mask still covers with them). Default true. */
  field?: boolean;
  /** true: a canvas that shows the page through where a mask leaves it open. Set at creation (a canvas that had an opaque backdrop stays opaque). Default false. */
  transparent?: boolean;
  /** Called every animation frame before drawing (also without WebGL), with dt in ms. */
  onFrame?: ((backdrop: Backdrop, dt: number) => void) | null;
  /** Called just after it has drawn a frame on its canvas (the canvas can be read then, as molten's mirror copy() does). */
  onDrawn?: ((backdrop: Backdrop) => void) | null;
  /** false: always at full detail. true: on a machine whose frames come too slow it draws at half the canvas px, then also less often. Default true. */
  adapt?: boolean;
};
export type MaskMode = 'off' | 'covering' | 'revealing' | 'covered';
export const MASK_MODES: Record<MaskMode, number>;
export const DEFAULTS: Required<Omit<BackdropOptions, 'background' | 'ink' | 'weight' | 'onFrame' | 'onDrawn' | 'clock'>> & { clock: null; onFrame: null; onDrawn: null };
export type Backdrop = {
  set(options: BackdropOptions): void;
  /** Lean the field to a colour, eased; amount 0..1, 1 when left out. null and 0 let go. */
  setTint(color: string | null, amount?: number): void;
  setDim(value: number): void;
  setMask(mode: MaskMode, progress?: number): void;
  frame(t: number): void;
  readonly options: BackdropOptions;
  /** Whether it draws with WebGL (false: the canvas shows the background). */
  readonly webgl: boolean;
  /** How fine it draws: 1 full, 0.5 at half the canvas px, 0.25 also at most 12 times a second. */
  readonly quality: number;
  /** Stop drawing and free what it holds on the GPU; the canvas may get a new backdrop after. */
  stop(): void;
};
export function backdrop(canvas: HTMLCanvasElement, options?: BackdropOptions): Backdrop;
/** The ASCII backdrop by its name, beside obsidian: the same function as backdrop. */
export const ascii: typeof backdrop;
